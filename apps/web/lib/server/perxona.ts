import 'server-only';

/**
 * Perxona Connect: the 3D avatar that gives the presenter a face in the meeting room.
 *
 * Only the PUBLISHABLE key reaches the browser (that is what it is for); the presenter's
 * voice stays ElevenLabs, played through the avatar with `presentWithAudio`, so no Perxona
 * voice is needed. Avatar and scene come from PERXONA_AVATAR_ID / PERXONA_SCENE_ID, or the
 * first ones in the account's catalog.
 */

export type PerxonaConfig =
  | { enabled: false }
  | {
      enabled: true;
      presenterUrl: string;
      connectKey: string;
      avatarId: string;
      sceneId: string;
      personality: 'Casual' | 'Energetic' | 'Professional';
    };

const API_BASE = (process.env.PERXONA_API_BASE_URL || 'https://console.perxona.ai/asia').replace(/\/$/, '');
const PRESENTER_URL =
  process.env.PERXONA_PRESENTER_URL ||
  'https://cdn.perxona.ai/asia/prod/connect/latest/widget/entry/presenter.js';

let cached: { at: number; value: PerxonaConfig } | null = null;

async function firstId(path: string, key: string, idField: string): Promise<string | undefined> {
  const res = await fetch(`${API_BASE}/api/v1/connect${path}`, {
    headers: { 'X-Connect-Key': key },
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Perxona ${path}: HTTP ${res.status}`);
  const page = (await res.json()) as { items?: Record<string, unknown>[] };
  const item = page.items?.[0];
  return item ? String(item[idField] ?? item.id ?? '') || undefined : undefined;
}

export async function perxonaConfig(): Promise<PerxonaConfig> {
  const key = process.env.PERXONA_CONNECT_PUBLISHABLE_KEY;
  if (!key || process.env.PERXONA_AVATAR === '0') return { enabled: false };
  if (cached && Date.now() - cached.at < 10 * 60_000) return cached.value;

  let avatarId = process.env.PERXONA_AVATAR_ID;
  let sceneId = process.env.PERXONA_SCENE_ID;
  try {
    [avatarId, sceneId] = await Promise.all([
      avatarId || firstId('/assets/avatars', key, 'avatar_id'),
      sceneId || firstId('/assets/scenes', key, 'scene_id'),
    ]);
  } catch (e) {
    console.warn('[perxona] catalog lookup failed:', e);
    return { enabled: false };
  }
  if (!avatarId || !sceneId) {
    console.warn('[perxona] no avatar or scene in the catalog; set PERXONA_AVATAR_ID and PERXONA_SCENE_ID');
    return { enabled: false };
  }
  const p = process.env.PERXONA_PERSONALITY;
  const personality = p === 'Energetic' || p === 'Professional' ? p : 'Casual';
  const value: PerxonaConfig = {
    enabled: true,
    presenterUrl: PRESENTER_URL,
    connectKey: key,
    avatarId,
    sceneId,
    personality,
  };
  cached = { at: Date.now(), value };
  return value;
}
