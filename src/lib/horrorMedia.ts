/**
 * Zero-404 automatic media resolver for optional horror audio & image assets.
 * Scans the build/dev manifest injected by vite.config.ts (__BGT_AVAILABLE_IMAGES__)
 * so users can simply drop matching files into /images/ and they activate automatically
 * without editing code or causing 404 console errors when absent.
 */

function getAvailableFilesSet(): Set<string> {
  try {
    if (typeof __BGT_AVAILABLE_IMAGES__ !== 'undefined' && Array.isArray(__BGT_AVAILABLE_IMAGES__)) {
      return new Set(__BGT_AVAILABLE_IMAGES__.map((f) => String(f)));
    }
  } catch {
    // ignore outside Vite runtime (e.g., node unit tests)
  }
  return new Set();
}

const AVAILABLE_FILES = getAvailableFilesSet();

export function resolveAvailableMedia(candidates: readonly string[]): string | null {
  for (const relPath of candidates) {
    const fileName = relPath.replace(/^images\//, '');
    if (AVAILABLE_FILES.has(fileName)) {
      return relPath;
    }
  }
  return null;
}

export const HORROR_AUDIO_SLOTS = {
  /** Ambient drone loop for the Search 666 / Archive intrusion path */
  droneSearch: ['images/horror_drone_search.mp3', 'images/horror_drone.mp3', 'images/curse_bgm.mp3'],
  /** Ambient drone loop for the Reload > 5 / Tape Rot path */
  droneReload: ['images/horror_drone_reload.mp3', 'images/horror_drone.mp3', 'images/curse_bgm2.mp3'],
  /** Optional slow heartbeat loop (Stage 3–4, especially Reload path) */
  heartbeat: ['images/horror_heartbeat.mp3'],
  /** Optional short analog static burst */
  staticTick: ['images/horror_static.mp3'],
  /** Optional short tape-tear / glitch SFX */
  glitch: ['images/horror_glitch.mp3'],
  /** Optional eerie low whisper accent (played rarely on tab/account bypass detection) */
  whisper: ['images/horror_whisper.mp3'],
  /** Optional calm recovery tone played after sealing Archive #000 */
  recover: ['images/horror_recover.mp3'],
} as const;

export const HORROR_IMAGE_SLOTS = {
  /** Cold dark CRT/archive surveillance backdrop for Search 666 path (16:9 dark low-contrast) */
  bgSearch: [
    'images/horror_bg_search.webp',
    'images/horror_bg_search.jpg',
    'images/horror_bg_search.png',
  ],
  /** Decaying crimson/black VHS tape-rot backdrop for Reload > 5 path (16:9 dark) */
  bgReload: [
    'images/horror_bg_reload.webp',
    'images/horror_bg_reload.jpg',
    'images/horror_bg_reload.png',
  ],
  /** Transparent analog frame/grain overlay for Stage 3–4 */
  frameGlitch: [
    'images/horror_frame_glitch.webp',
    'images/horror_frame_glitch.png',
  ],
  /** Optional PROTO-AI corrupted sprites (falls back to eerie CSS filter on normal sprites) */
  protoCorruptIdle: ['images/proto_corrupt_idle.webp', 'images/proto_corrupt_idle.png'],
  protoCorruptTalk: ['images/proto_corrupt_talk.webp', 'images/proto_corrupt_talk.png'],
  protoCorruptBlink: ['images/proto_corrupt_blink.webp', 'images/proto_corrupt_blink.png'],
} as const;

export function getResolvedHorrorAudio(slot: keyof typeof HORROR_AUDIO_SLOTS): string | null {
  return resolveAvailableMedia(HORROR_AUDIO_SLOTS[slot]);
}

export function getResolvedHorrorImage(slot: keyof typeof HORROR_IMAGE_SLOTS): string | null {
  return resolveAvailableMedia(HORROR_IMAGE_SLOTS[slot]);
}
