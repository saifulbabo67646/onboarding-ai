'use client';

import { useRoomContext } from '@livekit/components-react';
import { useEffect, useRef, useState } from 'react';
import styles from './DemoRoom.module.css';

/**
 * The presenter's face: a Perxona 3D avatar that speaks the presenter's ElevenLabs voice.
 *
 * The worker sends every spoken line as a WAV file on the `perxona.line` byte stream and
 * cues (interrupt, listening, thinking) on the `perxona` text topic. Once the avatar is
 * ready, `onActive(true)` tells the room to stop playing the raw LiveKit audio, so the
 * voice comes out of the avatar's mouth only. If anything fails, the room keeps the
 * normal audio and the call works as before.
 */

type Config =
  | { enabled: false }
  | {
      enabled: true;
      presenterUrl: string;
      connectKey: string;
      avatarId: string;
      sceneId: string;
      personality: string;
    };

type Result = { success: boolean; code?: string; message?: string };

interface Presenter extends HTMLElement {
  resumeAudioPlayback(): Promise<void>;
  initializeWithConnectKey(key: string, target: Record<string, unknown>): Promise<void>;
  presentWithAudio(
    audio: ArrayBuffer,
    content: string,
    options?: { emotion?: string; intensity?: string },
  ): Promise<Result>;
  interruptPresentation(): void;
  setListening(on: boolean): void;
  setThinking(on: boolean): void;
  updateCameraAngle(angle: 'fullbody' | 'halfbody'): void;
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1']);
const ALLOWED_PRESENTER_HOSTS = new Set(['cdn.perxona.ai', ...LOCAL_HOSTS]);
let engine: Promise<void> | null = null;

function loadEngine(presenterUrl: string): Promise<void> {
  // The engine runs with this page's full rights: only Perxona's CDN, over https.
  const url = new URL(presenterUrl, document.baseURI);
  const local = LOCAL_HOSTS.has(url.hostname) && url.protocol === 'http:';
  if (!ALLOWED_PRESENTER_HOSTS.has(url.hostname) || (url.protocol !== 'https:' && !local)) {
    return Promise.reject(new Error(`Refusing the presenter engine from ${url.host}`));
  }
  engine ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.type = 'module';
    script.src = url.href;
    script.onload = () => resolve();
    script.onerror = () => {
      engine = null;
      reject(new Error('Presenter engine failed to load'));
    };
    document.head.append(script);
  });
  return engine;
}

/** Last resort when the avatar refuses a line: still let the visitor hear it. */
function playPlain(audio: ArrayBuffer) {
  const el = new Audio(URL.createObjectURL(new Blob([audio], { type: 'audio/wav' })));
  el.onended = () => URL.revokeObjectURL(el.src);
  void el.play().catch(() => undefined);
}

// ── One avatar element per page, created on the join page ─────────────────────────────
// Browsers only let audio start inside a click. The visitor's click on "Join" happens
// before the room exists, so the element is created early (hidden) and the Join click
// unlocks its audio. The element is never moved in the DOM afterwards (that could reset
// its 3D stage): the room lays it over its own placeholder with fixed positioning.

type Shared = { el: Presenter; config: Extract<Config, { enabled: true }> };
let shared: Promise<Shared | null> | null = null;
let sharedEl: Presenter | null = null;
let unlocked = false;

/** Call when the join page mounts: loads the engine and creates the hidden element. */
export function prewarmAvatar(): Promise<Shared | null> {
  shared ??= (async () => {
    try {
      const config = (await fetch('/api/perxona/config').then((r) => r.json())) as Config;
      if (!config.enabled) return null;
      await loadEngine(config.presenterUrl);
      await customElements.whenDefined('sv-presenter');
      const el = document.createElement('sv-presenter') as Presenter;
      el.className = styles.avatarFloating;
      el.style.visibility = 'hidden';
      document.body.append(el);
      sharedEl = el;
      return { el, config };
    } catch (e) {
      console.warn('[perxona] avatar unavailable:', e);
      shared = null;
      return null;
    }
  })();
  return shared;
}

/** Call synchronously at the top of a click handler (the Join button). */
export function unlockAvatarAudio(): void {
  if (!sharedEl || unlocked) return;
  sharedEl
    .resumeAudioPlayback()
    .then(() => {
      unlocked = true;
    })
    .catch(() => undefined);
}

export function PerxonaAvatar({
  name,
  onActive,
}: {
  name: string;
  onActive: (active: boolean) => void;
}) {
  const room = useRoomContext();
  const host = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'needs-tap' | 'off'>('loading');
  const [mood, setMood] = useState<'Idle' | 'Listening' | 'Thinking' | 'Talking'>('Idle');
  // The call opens face to face (avatar centre stage, screen hidden). The worker's "dock"
  // cue, sent on the presenter's first hands-on action, reveals the screen share and sends
  // the avatar to the corner.
  const [docked, setDocked] = useState(false);
  const dockedRef = useRef(false);
  const presenterRef = useRef<Presenter | null>(null);

  // Full body while greeting face to face; half body (a "webcam" shot) in the corner.
  useEffect(() => {
    dockedRef.current = docked;
    if (state === 'ready' || state === 'needs-tap') {
      presenterRef.current?.updateCameraAngle(docked ? 'halfbody' : 'fullbody');
    }
  }, [docked, state]);

  // Fallback: reveal the screen after a while even if the cue never comes.
  useEffect(() => {
    if (state !== 'ready' || docked) return;
    const t = setTimeout(() => setDocked(true), 30_000);
    return () => clearTimeout(t);
  }, [state, docked]);

  useEffect(() => {
    let cancelled = false;
    let ready = false;
    let epoch = 0;
    let talking = false;
    let chain: Promise<unknown> = Promise.resolve();
    let el: Presenter | null = null;
    const cleanups: (() => void)[] = [];

    const off = () => {
      if (cancelled) return;
      setState('off');
      onActive(false);
    };

    // Any later click or key also unlocks audio, in case the Join click did not.
    const unlockOnGesture = () => {
      if (!el) return;
      void el
        .resumeAudioPlayback()
        .then(() => {
          unlocked = true;
          setState((cur) => (cur === 'needs-tap' ? 'ready' : cur));
        })
        .catch(() => undefined);
    };
    window.addEventListener('pointerdown', unlockOnGesture, true);
    window.addEventListener('keydown', unlockOnGesture, true);
    cleanups.push(() => {
      window.removeEventListener('pointerdown', unlockOnGesture, true);
      window.removeEventListener('keydown', unlockOnGesture, true);
    });

    // Lines and cues from the worker. Until the avatar is ready, lines are ignored here
    // because the room still plays the LiveKit audio.
    try {
      room.unregisterByteStreamHandler?.('perxona.line');
      room.unregisterTextStreamHandler?.('perxona');
    } catch {
      /* nothing registered yet */
    }
    room.registerByteStreamHandler('perxona.line', async (reader) => {
      const attrs = reader.info.attributes ?? {};
      const chunks = await reader.readAll();
      const lineEpoch = Number(attrs.epoch ?? 0);
      if (!ready || !el || lineEpoch < epoch) return;
      const size = chunks.reduce((n, c) => n + c.byteLength, 0);
      const audio = new Uint8Array(size);
      let at = 0;
      for (const c of chunks) {
        audio.set(c, at);
        at += c.byteLength;
      }
      const presenter = el;
      chain = chain.then(async () => {
        if (lineEpoch < epoch) return;
        presenter.setThinking(false);
        const options = attrs.emotion
          ? { emotion: attrs.emotion, intensity: attrs.intensity || 'neutral' }
          : undefined;
        const result = await presenter.presentWithAudio(audio.buffer, attrs.text ?? '', options);
        if (!result.success) {
          console.warn('[perxona] line not presented:', result.code, result.message);
          if (/audio context/i.test(result.message ?? '') && !cancelled) setState('needs-tap');
          playPlain(audio.buffer);
        }
      });
    });
    room.registerTextStreamHandler('perxona', async (reader) => {
      const cue = JSON.parse(await reader.readAll()) as {
        type: string;
        epoch: number;
        on?: boolean;
      };
      if (cue.type === 'dock') {
        if (!cancelled) setDocked(true);
        return;
      }
      if (!ready || !el) return;
      if (cue.type === 'interrupt') {
        epoch = Math.max(epoch, cue.epoch);
        el.interruptPresentation();
      } else if (cue.type === 'listening') {
        el.setListening(Boolean(cue.on));
      } else if (cue.type === 'thinking') {
        el.setThinking(Boolean(cue.on) && !talking);
      }
    });

    (async () => {
      const got = await prewarmAvatar();
      if (cancelled) return;
      if (!got) return off();
      el = got.el;
      presenterRef.current = el;
      const presenter = el;

      // Lay the element over the placeholder, following it as the layout changes.
      const place = () => {
        const r = host.current?.getBoundingClientRect();
        if (!r) return;
        Object.assign(presenter.style, {
          left: `${r.left}px`,
          top: `${r.top}px`,
          width: `${r.width}px`,
          height: `${r.height}px`,
          visibility: 'visible',
        });
      };
      const ro = new ResizeObserver(place);
      if (host.current) ro.observe(host.current);
      window.addEventListener('resize', place);
      place();
      cleanups.push(() => {
        ro.disconnect();
        window.removeEventListener('resize', place);
        presenter.style.visibility = 'hidden';
      });

      const onPerformance = (e: Event) => {
        const s = (e as CustomEvent).detail?.state;
        talking = s === 'Talking';
        if (s && !cancelled) setMood(s);
      };
      const onStatus = (e: Event) => {
        if ((e as CustomEvent).detail?.status === 'Failed') {
          console.warn('[perxona] presenter failed:', (e as CustomEvent).detail?.message);
          off();
        }
      };
      const onAudio = (e: Event) => {
        if (!cancelled && (e as CustomEvent).detail?.state === 'running') {
          unlocked = true;
          setState((cur) => (cur === 'needs-tap' ? 'ready' : cur));
        }
      };
      presenter.addEventListener('PERFORMANCE_STATE', onPerformance);
      presenter.addEventListener('PRESENTER_STATUS', onStatus);
      presenter.addEventListener('AUDIO_PLAYBACK_STATE', onAudio);
      cleanups.push(() => {
        presenter.removeEventListener('PERFORMANCE_STATE', onPerformance);
        presenter.removeEventListener('PRESENTER_STATUS', onStatus);
        presenter.removeEventListener('AUDIO_PLAYBACK_STATE', onAudio);
      });

      try {
        await presenter.resumeAudioPlayback().catch(() => undefined);
        await presenter.initializeWithConnectKey(got.config.connectKey, {
          avatarId: got.config.avatarId,
          sceneId: got.config.sceneId,
          personalityTrait: got.config.personality,
          // No voiceId: the voice is the presenter's own ElevenLabs audio (BYO TTS).
        });
        if (cancelled) return;
        presenter.updateCameraAngle(dockedRef.current ? 'halfbody' : 'fullbody');
        ready = true;
        setState(unlocked ? 'ready' : 'needs-tap');
        onActive(true);
      } catch (e) {
        console.warn('[perxona] avatar disabled:', e);
        off();
      }
    })();

    return () => {
      cancelled = true;
      ready = false;
      onActive(false);
      cleanups.forEach((fn) => fn());
      try {
        room.unregisterByteStreamHandler?.('perxona.line');
        room.unregisterTextStreamHandler?.('perxona');
      } catch {
        /* the room is going away */
      }
      presenterRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room]);

  if (state === 'off') return null;
  const intro = !docked;
  return (
    <>
      {/* Face to face: covers the (already shared) screen until the presenter shares it. */}
      <div className={styles.avatarBackdrop} data-hidden={!intro} aria-hidden />
      <div
        className={intro ? `${styles.avatar} ${styles.avatarIntro}` : styles.avatar}
        data-mood={mood}
      >
      <div ref={host} className={styles.avatarHost} />
      {state === 'loading' && <div className={styles.avatarLoading}>Waking up {name}…</div>}
      {state === 'needs-tap' && (
        <button
          className={styles.avatarLoading}
          onClick={() => void presenterRef.current?.resumeAudioPlayback()}
        >
          Tap to hear {name}
        </button>
      )}
      <div className={styles.avatarLabel}>
        <span className={styles.avatarDot} />
        {name}
        <span className={styles.avatarMood}>
          {mood === 'Thinking'
            ? 'thinking'
            : mood === 'Listening'
              ? 'listening'
              : mood === 'Talking'
                ? 'speaking'
                : 'live'}
        </span>
      </div>
      </div>
    </>
  );
}
