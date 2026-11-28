"""Voice plumbing: LiveKit speech as the director's narrator, and the
audience's words routed to the director instead of a chat LLM.
"""

from __future__ import annotations

import logging

from collections.abc import AsyncIterable

from livekit.agents import Agent, AgentSession, ModelSettings, StopResponse, llm
from livekit.agents.voice import SpeechHandle
from onboard_director import Director

from .avatar import AvatarBridge

logger = logging.getLogger("onboard.agent.voice")


class _Speech:
    def __init__(self, handle: SpeechHandle) -> None:
        self.handle = handle

    async def wait(self) -> bool:
        await self.handle.wait_for_playout()
        return not self.handle.interrupted


class LiveKitNarrator:
    """Speaks through the session's TTS; the audience can barge in."""

    def __init__(self, session: AgentSession, avatar: AvatarBridge | None = None) -> None:
        self.session = session
        self.avatar = avatar

    def say(self, text: str, *, emotion: str | None = None, intensity: str | None = None) -> _Speech:
        if self.avatar:
            self.avatar.set_style(text, emotion, intensity)
        handle = self.session.say(text, allow_interruptions=True)
        if self.avatar:
            avatar = self.avatar

            def _done(h: SpeechHandle) -> None:
                if h.interrupted:
                    avatar.interrupt()

            handle.add_done_callback(_done)
        return _Speech(handle)


class PresenterAgent(Agent):
    """A voice agent with no chat model of its own: every user turn goes to the director."""

    def __init__(self, avatar: AvatarBridge | None = None) -> None:
        super().__init__(instructions="You are a live presenter. Replies are produced by the demo director.")
        self.director: Director | None = None
        self.avatar = avatar
        self._early: list[str] = []

    def attach(self, director: Director) -> None:
        self.director = director
        for text in self._early:
            director.hear(text)
        self._early.clear()

    async def on_user_turn_completed(self, turn_ctx: llm.ChatContext, new_message: llm.ChatMessage) -> None:
        text = new_message.text_content or ""
        if self.director:
            self.director.hear(text)
        elif text.strip():
            self._early.append(text)
        raise StopResponse()

    async def tts_node(self, text: AsyncIterable[str], model_settings: ModelSettings):
        """Same ElevenLabs voice; with an avatar bridge, each line is also sent to the face."""
        if self.avatar is None or self.session.tts is None:
            async for frame in Agent.default.tts_node(self, text, model_settings):
                yield frame
            return
        async for frame in self.avatar.speak(self.session.tts, text):
            yield frame
