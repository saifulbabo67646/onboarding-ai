"""Bridge to a Perxona avatar in the visitor's browser.

The presenter keeps one voice: ElevenLabs. Each sentence it synthesizes is sent to the
room as a small WAV file on the ``perxona.line`` byte stream, and the browser hands it to
``<sv-presenter>.presentWithAudio`` so the 3D face lip-syncs, gestures and emotes with the
real voice. Cues such as interruptions, listening and thinking go on the ``perxona``
text topic as JSON.

When no browser shows an avatar, nothing changes: LiveKit still plays the same audio.
"""

from __future__ import annotations

import asyncio
import io
import itertools
import json
import logging
import re
import wave
from collections.abc import AsyncIterable

from livekit import rtc

logger = logging.getLogger("onboard.agent.avatar")

CUE_TOPIC = "perxona"
LINE_TOPIC = "perxona.line"

# Cut after sentence ends; long sentences also at a comma, so the face starts sooner.
_SENTENCE = re.compile(r"(?<=[.!?。！？])\s+")
_CLAUSE = re.compile(r"(?<=[,;:、，])\s+")
_LONG = 140


def split_lines(text: str) -> list[str]:
    """Split speech into short lines that each make sense on their own."""
    out: list[str] = []
    for sentence in _SENTENCE.split(text.strip()):
        sentence = sentence.strip()
        if not sentence:
            continue
        if len(sentence) <= _LONG:
            out.append(sentence)
            continue
        current = ""
        for clause in _CLAUSE.split(sentence):
            if current and len(current) + len(clause) > _LONG:
                out.append(current)
                current = clause
            else:
                current = f"{current} {clause}".strip()
        if current:
            out.append(current)
    return out


def frames_to_wav(frames: list[rtc.AudioFrame]) -> bytes:
    if not frames:
        return b""
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(frames[0].num_channels)
        w.setsampwidth(2)
        w.setframerate(frames[0].sample_rate)
        for f in frames:
            w.writeframes(bytes(f.data))
    return buf.getvalue()


class AvatarBridge:
    """Sends lines and cues to every browser in the room. Never raises."""

    def __init__(self, room: rtc.Room) -> None:
        self.room = room
        self.epoch = 0  # bumped on every interruption; stale lines are dropped by the browser
        self._seq = itertools.count()
        self._styles: dict[str, dict[str, str]] = {}
        self._listening = False
        self._send_lock = asyncio.Lock()  # FIFO, so lines arrive in the order they were spoken

    # -- style hints from the director -------------------------------------------------

    def set_style(self, text: str, emotion: str | None, intensity: str | None) -> None:
        if emotion:
            self._styles[text.strip()] = {"emotion": emotion, "intensity": intensity or "neutral"}
            if len(self._styles) > 32:
                self._styles.pop(next(iter(self._styles)))

    def take_style(self, text: str) -> dict[str, str]:
        return self._styles.pop(text.strip(), {})

    # -- cues --------------------------------------------------------------------------

    def cue(self, kind: str, **data) -> None:
        payload = json.dumps({"type": kind, "epoch": self.epoch, **data})
        asyncio.ensure_future(self._send_text(payload))

    async def _send_text(self, payload: str) -> None:
        try:
            await self.room.local_participant.send_text(payload, topic=CUE_TOPIC)
        except Exception as e:  # noqa: BLE001 - the avatar is a nice-to-have
            logger.debug("avatar cue not sent: %r", e)

    def interrupt(self) -> None:
        self.epoch += 1
        self.cue("interrupt")

    def listening(self, on: bool) -> None:
        if on != self._listening:
            self._listening = on
            self.cue("listening", on=on)

    def thinking(self, on: bool) -> None:
        self.cue("thinking", on=on)

    # -- lines -------------------------------------------------------------------------

    async def send_line(self, text: str, wav: bytes, style: dict[str, str], epoch: int) -> None:
        if not wav or epoch != self.epoch:
            return
        attrs = {"text": text, "seq": str(next(self._seq)), "epoch": str(epoch), **style}
        async with self._send_lock:
            await self._write_line(wav, attrs)

    async def _write_line(self, wav: bytes, attrs: dict[str, str]) -> None:
        try:
            writer = await self.room.local_participant.stream_bytes(
                "line.wav", total_size=len(wav), mime_type="audio/wav", topic=LINE_TOPIC, attributes=attrs
            )
            for i in range(0, len(wav), 15_000):
                await writer.write(wav[i : i + 15_000])
            await writer.aclose()
        except Exception as e:  # noqa: BLE001
            logger.warning("avatar line not sent: %r", e)

    async def speak(self, tts, text_stream: AsyncIterable[str]):
        """Synthesize ``text_stream`` line by line: yield frames for LiveKit, send each line's
        WAV to the avatar. The next line is synthesized while the current one plays."""
        text = "".join([chunk async for chunk in text_stream])
        style = self.take_style(text)
        lines = split_lines(text) or [text]
        epoch = self.epoch

        async def synth(line: str, q: asyncio.Queue) -> None:
            try:
                async with tts.synthesize(line) as stream:
                    async for ev in stream:
                        q.put_nowait(ev.frame)
            except Exception as e:  # noqa: BLE001
                logger.warning("tts failed for a line: %r", e)
            finally:
                q.put_nowait(None)

        queues = [asyncio.Queue() for _ in lines]
        tasks: list[asyncio.Task] = []

        def start(i: int) -> None:
            if i < len(lines) and len(tasks) == i:
                tasks.append(asyncio.create_task(synth(lines[i], queues[i])))

        start(0)
        try:
            for i, line in enumerate(lines):
                start(i + 1)  # look ahead one line
                frames: list[rtc.AudioFrame] = []
                while (frame := await queues[i].get()) is not None:
                    frames.append(frame)
                    yield frame
                # Emotion belongs to the first line; later lines let the Motion Director decide.
                asyncio.ensure_future(self.send_line(line, frames_to_wav(frames), style if i == 0 else {}, epoch))
        finally:
            for t in tasks:
                t.cancel()
