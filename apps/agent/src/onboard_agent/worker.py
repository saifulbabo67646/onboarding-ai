"""LiveKit worker: one presenter per meeting.

For every dispatched room it provisions a private sandbox desktop, shares its
screen into the meeting, joins with a voice, and lets the director present
the owner's goal to whoever joined.

Dispatch metadata (JSON), set by the web app::

    {
      "session_id": "...",
      "brief": { "goal": "...", "mode": "product_demo", "start_url": "...", ... },
      "voice": { "tts_voice": "<elevenlabs voice id>", "stt_language": "en" },
      "callback_url": "https://web/api/sessions/<id>/events"
    }
"""

from __future__ import annotations

import asyncio
import json
import logging
import os

from livekit import rtc
from livekit.agents import AgentServer, AgentSession, JobContext, cli
from livekit.agents.voice import room_io
from livekit.plugins import deepgram, elevenlabs
from onboard_director import DemoBrief, Director, DirectorConfig, ModelBackend
from onboard_sandbox import provider_from_env

from .avatar import AvatarBridge
from .listening import ListeningConfig, has_words
from .reporter import EventReporter
from .screen_share import ScreenShare
from .voice import LiveKitNarrator, PresenterAgent

logger = logging.getLogger("onboard.agent")

AGENT_NAME = os.environ.get("AGENT_NAME", "onboarding-agent")
# Seconds between the presenter's last word and hanging up.
HANG_UP_DELAY = float(os.environ.get("HANG_UP_DELAY", "1.5"))

server = AgentServer()


def _director_backend() -> ModelBackend:
    """DIRECTOR_MODEL plus optional DIRECTOR_BASE_URL / DIRECTOR_API_KEY / DIRECTOR_NATIVE
    for Anthropic-compatible providers (see onboard_director.backend)."""
    return ModelBackend.from_env("DIRECTOR", default_model="claude-opus-5-5")


def _director_config(backend: ModelBackend) -> DirectorConfig:
    return DirectorConfig(
        model=backend.model,
        effort=os.environ.get("DIRECTOR_EFFORT", "medium"),
        fallbacks=os.environ.get("DIRECTOR_FALLBACKS", "1") != "0",
        native=backend.is_native,
    )


def _voice_session(voice: dict, listening: ListeningConfig) -> AgentSession:
    tts_kwargs = {}
    if voice.get("tts_voice") or os.environ.get("ELEVEN_VOICE_ID"):
        tts_kwargs["voice_id"] = voice.get("tts_voice") or os.environ["ELEVEN_VOICE_ID"]
    return AgentSession(
        stt=deepgram.STT(model="nova-3", language=voice.get("stt_language", "en")),
        tts=elevenlabs.TTS(**tts_kwargs),
        vad=listening.vad(),
        turn_handling=listening.turn_handling(),
    )


async def _bounded(step, seconds: float, what: str) -> None:
    """Run one shutdown step without letting it hang or raise."""
    try:
        await asyncio.wait_for(step, seconds)
    except Exception as e:  # noqa: BLE001 - shutdown must carry on
        logger.warning("could not %s: %r", what, e)


def _human_participants(room: rtc.Room) -> list[rtc.RemoteParticipant]:
    return [
        p for p in room.remote_participants.values() if p.kind != rtc.ParticipantKind.PARTICIPANT_KIND_AGENT
    ]


_PASSIVE_TOOLS = {"say", "listen", "end_demo", "type_secret"}
_PASSIVE_COMPUTER = {"screenshot", "zoom", "wait", "mouse_move", "cursor_position"}


def _is_hands_on(data: dict) -> bool:
    tool = data.get("tool")
    if tool in _PASSIVE_TOOLS:
        return False
    if tool == "computer":
        return (data.get("input") or {}).get("action") not in _PASSIVE_COMPUTER
    return True


def _events(reporter: EventReporter, avatar: AvatarBridge | None):
    """Director events go to the dashboard; "thinking" only drives the avatar's face."""

    docked = False

    def emit(kind: str, data: dict) -> None:
        nonlocal docked
        if kind == "thinking":
            if avatar:
                avatar.thinking(bool(data.get("on")))
            return
        # The avatar greets face to face first; the first real hands-on action (a click,
        # typing, pointing, opening a page) moves her aside so the shared screen leads.
        if kind == "action" and avatar and not docked and _is_hands_on(data):
            docked = True
            avatar.cue("dock")
        reporter.emit(kind, data)

    return emit


@server.rtc_session(agent_name=AGENT_NAME)
async def entrypoint(ctx: JobContext) -> None:
    meta = json.loads(ctx.job.metadata or "{}")
    brief = DemoBrief.from_dict(meta.get("brief") or {})
    session_id = meta.get("session_id") or ctx.room.name
    reporter = EventReporter(meta.get("callback_url"), os.environ.get("AGENT_CALLBACK_SECRET"))
    reporter.start()
    reporter.emit("status", {"state": "starting"})

    await ctx.connect()
    lease = await provider_from_env().acquire(session_id, start_url=brief.opening_url)
    sandbox = lease.client()
    share: ScreenShare | None = None

    async def cleanup(reason: str = "") -> None:
        # LiveKit kills the job process a few seconds into shutdown, so report the end
        # first, free the sandbox (a whole desktop, possibly signed in) next, and bound
        # every step that talks to a room that may already be gone.
        reporter.emit("status", {"state": "ended", "reason": reason})
        if share:
            await _bounded(share.stop(), 2, "stop the screen share")
        await _bounded(sandbox.close(), 1, "close the sandbox client")
        await _bounded(lease.release(), 5, "release the sandbox")
        await reporter.close(timeout=2)

    ctx.add_shutdown_callback(cleanup)

    health = await sandbox.health()
    share = ScreenShare(sandbox, tuple(health["size"]))
    await share.start(ctx.room.local_participant)

    avatar = AvatarBridge(ctx.room) if os.environ.get("PERXONA_AVATAR", "1") != "0" else None
    agent = PresenterAgent(avatar)
    listening = ListeningConfig.from_env()
    session = _voice_session(meta.get("voice") or {}, listening)
    await session.start(
        agent=agent,
        room=ctx.room,
        room_options=room_io.RoomOptions(
            audio_input=room_io.AudioInputOptions(
                noise_cancellation=listening.noise_canceller(os.environ.get("LIVEKIT_URL", ""))
            )
        ),
    )

    participant = await ctx.wait_for_participant()
    brief.audience_name = brief.audience_name or participant.name or None
    reporter.emit("status", {"state": "joined", "audience": brief.audience_name})

    backend = _director_backend()
    director = Director(
        brief,
        sandbox,
        LiveKitNarrator(session, avatar),
        client=backend.client(),
        config=_director_config(backend),
        on_event=_events(reporter, avatar),
    )
    agent.attach(director)

    # Freeze the mouse only once real words are heard (not on breaths or noise),
    # and let it move again as soon as the visitor stops talking.
    @session.on("user_input_transcribed")
    def _on_transcript(ev) -> None:
        if has_words(ev.transcript, listening.interrupt_min_words):
            asyncio.ensure_future(director.audience_speaking(True))
            if avatar:
                avatar.listening(True)

    @session.on("user_state_changed")
    def _on_user_state(ev) -> None:
        if ev.new_state != "speaking":
            asyncio.ensure_future(director.audience_speaking(False))
            if avatar:
                avatar.listening(False)

    @ctx.room.on("participant_disconnected")
    def _on_left(_: rtc.RemoteParticipant) -> None:
        if not _human_participants(ctx.room):
            logger.info("audience left, stopping")
            director.stop()

    try:
        summary = await director.run()
        reporter.emit("summary", {"summary": summary})
    except Exception:
        logger.exception("director crashed")
        reporter.emit("error", {"message": "director crashed"})
        if _human_participants(ctx.room):
            await LiveKitNarrator(session, avatar).say(
                "Sorry, I've run into a technical problem and need to end our session here. "
                "Thanks so much for your time!"
            ).wait()
    await hang_up(ctx)


async def hang_up(ctx: JobContext) -> None:
    """End the call for everyone, like a presenter clicking "End meeting".

    Deleting the room disconnects the visitor too, so they see the end screen
    instead of sitting alone in an empty call.
    """
    await asyncio.sleep(HANG_UP_DELAY)  # let the goodbye land before the line goes quiet
    try:
        await ctx.delete_room()
    except Exception as e:  # noqa: BLE001 - fall back to just leaving
        logger.warning("could not close the room, leaving instead: %s", e)
    ctx.shutdown(reason="presentation finished")


def main() -> None:
    try:
        from dotenv import find_dotenv, load_dotenv

        load_dotenv(find_dotenv(usecwd=True))
    except ImportError:  # pragma: no cover
        pass
    logging.basicConfig(level=os.environ.get("LOG_LEVEL", "INFO"))
    cli.run_app(server)


if __name__ == "__main__":
    main()
