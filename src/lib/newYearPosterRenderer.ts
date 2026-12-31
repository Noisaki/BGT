import type { EvalGame, TranslationProject } from './types';
import type { ThaiModHubGame } from './thaiModHubCatalog';
import { findFallbackGameCover } from './rules';

export type PosterThemeId = 'midnight_gold' | 'frosty_winter' | 'neon_cyber' | 'emerald_bgt';
export type PosterLayoutId = 'grid' | 'showcase' | 'bento';
export type PosterAspectId = '1:1' | '4:5' | '16:9' | '9:16';

export interface PosterAspectPreset {
  id: PosterAspectId;
  label: string;
  desc: string;
  width: number;
  height: number;
}

export const POSTER_ASPECT_PRESETS: PosterAspectPreset[] = [
  { id: '1:1', label: '1:1 จัตุรัส', desc: 'Facebook / IG (1080×1080)', width: 1080, height: 1080 },
  { id: '4:5', label: '4:5 แนวตั้ง', desc: 'ฟีดเพจ / มือถือ (1080×1350)', width: 1080, height: 1350 },
  { id: '16:9', label: '16:9 แนวนอน', desc: 'ปกเพจ / X / Discord (1920×1080)', width: 1920, height: 1080 },
  { id: '9:16', label: '9:16 สตอรี่', desc: 'Story / Reels (1080×1920)', width: 1080, height: 1920 },
];

export interface PosterTheme {
  id: PosterThemeId;
  name: string;
  subtitle: string;
  swatch: [string, string, string];
  bgTop: string;
  bgMid: string;
  bgBottom: string;
  accent: string;
  accentSoft: string;
  accentAlt: string;
  border: string;
  cardBg: string;
  cardBorder: string;
  textPrimary: string;
  textSecondary: string;
  badgeBg: string;
  badgeText: string;
  fireworkColors: string[];
  confettiColors: string[];
  glowColor: string;
  garlandColors: string[];
}

export const POSTER_THEMES: PosterTheme[] = [
  {
    id: 'midnight_gold',
    name: 'Midnight Gold 2027',
    subtitle: 'น้ำเงินกรมท่าเข้ม-ทองหรูหรา + พลุทอง',
    swatch: ['#09122B', '#D4A843', '#FFF3C4'],
    bgTop: '#060B1D',
    bgMid: '#0D1938',
    bgBottom: '#18142C',
    accent: '#F5C451',
    accentSoft: '#FDE68A',
    accentAlt: '#E2A03F',
    border: 'rgba(245, 196, 81, 0.72)',
    cardBg: 'rgba(13, 22, 48, 0.88)',
    cardBorder: 'rgba(245, 196, 81, 0.45)',
    textPrimary: '#FFFDF5',
    textSecondary: '#CBD5E1',
    badgeBg: 'rgba(245, 196, 81, 0.94)',
    badgeText: '#1A1202',
    fireworkColors: ['#FDE68A', '#F5C451', '#FFFFFF', '#FBBF24', '#FCA5A5'],
    confettiColors: ['#F5C451', '#FEF08A', '#FFFFFF', '#FB923C', '#60A5FA'],
    glowColor: 'rgba(245, 196, 81, 0.35)',
    garlandColors: ['#FDE047', '#F59E0B', '#FFFBEB', '#FCD34D'],
  },
  {
    id: 'frosty_winter',
    name: 'Frosty Winter Night',
    subtitle: 'ฟ้าน้ำแข็ง-ขาว-เขียวสน + หิมะโปรยปราย',
    swatch: ['#0B2436', '#7DD3FC', '#166534'],
    bgTop: '#071724',
    bgMid: '#0D2B3E',
    bgBottom: '#0B2E26',
    accent: '#7DD3FC',
    accentSoft: '#E0F2FE',
    accentAlt: '#34D399',
    border: 'rgba(125, 211, 252, 0.65)',
    cardBg: 'rgba(10, 31, 46, 0.86)',
    cardBorder: 'rgba(186, 230, 253, 0.42)',
    textPrimary: '#F8FAFC',
    textSecondary: '#BAE6FD',
    badgeBg: 'rgba(224, 242, 254, 0.94)',
    badgeText: '#082F49',
    fireworkColors: ['#E0F2FE', '#7DD3FC', '#6EE7B7', '#FFFFFF', '#A5F3FC'],
    confettiColors: ['#E0F2FE', '#7DD3FC', '#34D399', '#FFFFFF', '#FDA4AF'],
    glowColor: 'rgba(125, 211, 252, 0.30)',
    garlandColors: ['#E0F2FE', '#7DD3FC', '#34D399', '#FDE047'],
  },
  {
    id: 'neon_cyber',
    name: 'Neon Cyber Party',
    subtitle: 'ม่วง-น้ำเงินนีออน-ชมพู + โบเก้ไฟปีใหม่',
    swatch: ['#1E0B3B', '#38BDF8', '#F472B6'],
    bgTop: '#0D0620',
    bgMid: '#1C0E40',
    bgBottom: '#0E1B3A',
    accent: '#F472B6',
    accentSoft: '#FBCFE8',
    accentAlt: '#38BDF8',
    border: 'rgba(244, 114, 182, 0.72)',
    cardBg: 'rgba(22, 12, 48, 0.88)',
    cardBorder: 'rgba(56, 189, 248, 0.48)',
    textPrimary: '#FFFFFF',
    textSecondary: '#E2D9F3',
    badgeBg: 'rgba(244, 114, 182, 0.95)',
    badgeText: '#1F0516',
    fireworkColors: ['#F472B6', '#38BDF8', '#C084FC', '#FDE047', '#FFFFFF'],
    confettiColors: ['#F472B6', '#38BDF8', '#A855F7', '#2DD4BF', '#FDE047'],
    glowColor: 'rgba(244, 114, 182, 0.35)',
    garlandColors: ['#F472B6', '#38BDF8', '#C084FC', '#FDE047'],
  },
  {
    id: 'emerald_bgt',
    name: 'Emerald BGT Classic',
    subtitle: 'ดำอมเขียวตามสีแบรนด์ Ben Translator + ขอบทอง',
    swatch: ['#042119', '#10B981', '#F5C451'],
    bgTop: '#03130F',
    bgMid: '#072A21',
    bgBottom: '#0B1A16',
    accent: '#34D399',
    accentSoft: '#FDE68A',
    accentAlt: '#F5C451',
    border: 'rgba(245, 196, 81, 0.68)',
    cardBg: 'rgba(6, 30, 24, 0.9)',
    cardBorder: 'rgba(52, 211, 153, 0.44)',
    textPrimary: '#F8FFF9',
    textSecondary: '#BBF7D0',
    badgeBg: 'rgba(52, 211, 153, 0.95)',
    badgeText: '#022C22',
    fireworkColors: ['#34D399', '#FDE68A', '#F5C451', '#6EE7B7', '#FFFFFF'],
    confettiColors: ['#34D399', '#F5C451', '#FEF08A', '#10B981', '#FFFFFF'],
    glowColor: 'rgba(52, 211, 153, 0.32)',
    garlandColors: ['#F5C451', '#34D399', '#FEF08A', '#6EE7B7'],
  },
];

export interface PosterEffects {
  fireworks: boolean;
  snowflakes: boolean;
  sparkles: boolean;
  goldGlowBorder: boolean;
  garlandLights: boolean;
  intensity: number; // 0 to 100
}

export interface PosterCopy {
  eyebrow: string;
  headline: string;
  subtitle: string;
  showStats: boolean;
  statsTemplate: string; // {count} replaced dynamically
  brandName: string;
  brandUrl: string;
  fontScale: number; // 0.8 to 1.25
  showCardStatus: boolean;
  showCardVersion: boolean;
  showCardTag: boolean;
}

export interface PosterProjectItem {
  id: string;
  title: string;
  version: string;
  status: string;
  tag: string;
  coverUrl: string;
  localCoverDataUrl?: string;
  selected: boolean;
  sourceLabel: string;
  corsFailed?: boolean;
}

export interface RenderPosterOptions {
  projects: PosterProjectItem[];
  theme: PosterTheme;
  layout: PosterLayoutId;
  aspect: PosterAspectPreset;
  effects: PosterEffects;
  copy: PosterCopy;
  logoUrl?: string;
  pixelRatio?: number;
}

export interface RenderPosterResult {
  corsFailedTitles: string[];
}

export const DEFAULT_POSTER_FALLBACK_PROJECTS: PosterProjectItem[] = [
  {
    id: 'after-class',
    title: 'After Class',
    version: 'v0.19',
    status: 'พร้อมติดตั้ง 100%',
    tag: 'Visual Novel',
    coverUrl: './images/afterclass.jpg',
    selected: true,
    sourceLabel: 'BGT',
  },
  {
    id: 'arcane-shop',
    title: 'Arcane Shop',
    version: 'Thai Patch',
    status: 'อัปเดตล่าสุด',
    tag: 'RPG / Fantasy',
    coverUrl: '',
    selected: true,
    sourceLabel: 'BGT',
  },
  {
    id: 'tavern-of-spear',
    title: 'Tavern of Spear',
    version: 'v0.39f',
    status: 'พร้อมติดตั้ง 100%',
    tag: 'RPG / VN',
    coverUrl: './images/tavern.jpg',
    selected: true,
    sourceLabel: 'BGT',
  },
  {
    id: 'flaming-flagon',
    title: 'Flaming Flagon',
    version: 'v1.12.0',
    status: 'อัปเดตล่าสุด',
    tag: 'Visual Novel',
    coverUrl: './images/flagon.jpg',
    selected: true,
    sourceLabel: 'BGT',
  },
  {
    id: 'the-smoke-room-holiday-specials',
    title: 'The Smoke Room – Holiday Specials',
    version: 'Holiday Ver.',
    status: 'พร้อมติดตั้ง 100%',
    tag: 'Visual Novel',
    coverUrl: './images/smokeroom.jpg',
    selected: true,
    sourceLabel: 'BGT',
  },
  {
    id: 'promises-to-keep',
    title: 'Promises to Keep',
    version: 'Thai Ver.',
    status: 'พร้อมติดตั้ง 100%',
    tag: 'Visual Novel',
    coverUrl: './images/promises.jpg',
    selected: true,
    sourceLabel: 'BGT',
  },
  {
    id: 'temptations-ballad',
    title: "Temptation's Ballad",
    version: 'v0.2.9',
    status: 'กำลังรออัปเดต',
    tag: 'Visual Novel',
    coverUrl: './images/temptation.jpg',
    selected: true,
    sourceLabel: 'BGT',
  },
  {
    id: 'arches',
    title: 'Arches',
    version: 'v1.0',
    status: 'พร้อมติดตั้ง 100%',
    tag: 'Visual Novel',
    coverUrl: './images/arches.jpg',
    selected: true,
    sourceLabel: 'BGT',
  },
  {
    id: 'echo',
    title: 'Echo',
    version: 'v1.01',
    status: 'พร้อมติดตั้ง 100%',
    tag: 'Visual Novel',
    coverUrl: './images/echo.jpg',
    selected: false,
    sourceLabel: 'BGT',
  },
  {
    id: '2-hours',
    title: '2 Hours',
    version: 'Thai Ver.',
    status: 'พร้อมติดตั้ง 100%',
    tag: 'Visual Novel',
    coverUrl: './images/2hours.jpg',
    selected: false,
    sourceLabel: 'BGT',
  },
  {
    id: 'repeat',
    title: 'Repeat',
    version: 'Thai Ver.',
    status: 'พร้อมติดตั้ง 100%',
    tag: 'Visual Novel',
    coverUrl: './images/repeat.jpg',
    selected: false,
    sourceLabel: 'BGT',
  },
  {
    id: 'do-not-kill-me-jacob-extra',
    title: 'Do Not Kill Me Jacob!! Extra',
    version: 'Thai Ver.',
    status: 'พร้อมติดตั้ง 100%',
    tag: 'Visual Novel',
    coverUrl: './images/jacob.jpg',
    selected: false,
    sourceLabel: 'BGT',
  },
  {
    id: 'grove',
    title: 'Grove',
    version: 'Thai Ver.',
    status: 'กำลังรออัปเดต',
    tag: 'RPG',
    coverUrl: './images/grove.jpg',
    selected: false,
    sourceLabel: 'BGT',
  },
];

function normalizeKey(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\[(?:vn|rpg|slg|adv)\]/gi, '')
    .replace(/\(thai\s*ver\.?\)/gi, '')
    .replace(/['’–—-]/g, ' ')
    .replace(/[^a-z0-9\u0E00-\u0E7F]+/g, ' ')
    .trim();
}

function cleanDisplayTitle(raw: string): string {
  return raw
    .replace(/^\[(?:VN|RPG|SLG|ADV)\]\s*/i, '')
    .replace(/\s*\(Thai Ver\.?\)\s*$/i, '')
    .trim();
}

function mapStatusLabel(status: string, progress?: number): string {
  if (typeof progress === 'number') {
    if (progress >= 100) return 'พร้อมติดตั้ง 100%';
    if (progress >= 70) return `แปลแล้ว ${Math.round(progress)}%`;
    if (progress > 0) return `กำลังแปล ${Math.round(progress)}%`;
  }
  switch (status) {
    case 'released':
    case 'done':
    case 'ready':
      return 'พร้อมติดตั้ง 100%';
    case 'updating':
    case 'updated':
      return 'อัปเดตล่าสุด';
    case 'paused':
    case 'waiting':
    case 'planned':
      return 'กำลังรออัปเดต';
    case 'translating':
      return 'กำลังแปลภาษาไทย';
    default:
      return status || 'พร้อมติดตั้ง';
  }
}

export function buildMergedPosterProjects(params: {
  catalogGames: ThaiModHubGame[];
  firebaseProjects: TranslationProject[];
  evalGames: EvalGame[];
}): PosterProjectItem[] {
  const byKey = new Map<string, PosterProjectItem>();

  // 1) Seed mandatory & bundled fallback projects first so all 5 headline games always appear
  for (const item of DEFAULT_POSTER_FALLBACK_PROJECTS) {
    byKey.set(normalizeKey(item.title), { ...item });
  }

  // 2) Enrich / append live Thai Mod Hub catalog items (if loaded)
  for (const g of params.catalogGames) {
    const cleanTitle = cleanDisplayTitle(g.name);
    const key = normalizeKey(cleanTitle);
    if (!key) continue;
    const localFallback = findFallbackGameCover(cleanTitle);
    const existing = byKey.get(key);
    const coverCandidate = g.bannerUrl || g.iconUrl || (localFallback ? `./${localFallback}` : '');
    const versionText = g.version
      ? g.version.toLowerCase().startsWith('v')
        ? g.version
        : `v${g.version}`
      : existing?.version || 'Latest';
    const statusText = g.isNewUpdate ? 'อัปเดตล่าสุด' : g.status || existing?.status || 'พร้อมติดตั้ง 100%';
    if (existing) {
      byKey.set(key, {
        ...existing,
        title: cleanTitle,
        version: versionText,
        status: statusText,
        tag: g.category || existing.tag,
        coverUrl: existing.coverUrl || coverCandidate,
        sourceLabel: 'Mod Hub',
      });
    } else {
      byKey.set(key, {
        id: g.id || key.replace(/\s+/g, '-'),
        title: cleanTitle,
        version: versionText,
        status: statusText,
        tag: g.category || 'Visual Novel',
        coverUrl: coverCandidate,
        selected: true,
        sourceLabel: 'Mod Hub',
      });
    }
  }

  // 3) Enrich / append Firebase projects (if connected & populated)
  for (const p of params.firebaseProjects) {
    if (p.hidden) continue;
    const cleanTitle = cleanDisplayTitle(p.title);
    const key = normalizeKey(cleanTitle);
    if (!key) continue;
    const localFallback = findFallbackGameCover(cleanTitle);
    const existing = byKey.get(key);
    const coverCandidate = p.cover || (localFallback ? `./${localFallback}` : '');
    const statusText = mapStatusLabel(p.status, p.progress);
    if (existing) {
      byKey.set(key, {
        ...existing,
        title: cleanTitle,
        status: statusText,
        tag: p.genre || existing.tag,
        coverUrl: existing.coverUrl || coverCandidate,
        sourceLabel: existing.sourceLabel === 'Mod Hub' ? 'Mod Hub • DB' : 'Firebase',
      });
    } else {
      byKey.set(key, {
        id: p.id || key.replace(/\s+/g, '-'),
        title: cleanTitle,
        version: 'Thai Ver.',
        status: statusText,
        tag: p.genre || 'Visual Novel',
        coverUrl: coverCandidate,
        selected: true,
        sourceLabel: 'Firebase',
      });
    }
  }

  // 4) Include any remaining bundled evalGames not yet listed
  for (const e of params.evalGames) {
    const cleanTitle = cleanDisplayTitle(e.name);
    const key = normalizeKey(cleanTitle);
    if (!key || byKey.has(key)) continue;
    byKey.set(key, {
      id: key.replace(/\s+/g, '-'),
      title: cleanTitle,
      version: 'Thai Ver.',
      status: 'พร้อมติดตั้ง 100%',
      tag: e.tag || 'VN',
      coverUrl: e.img ? (e.img.startsWith('./') || e.img.startsWith('http') ? e.img : `./${e.img}`) : '',
      selected: false,
      sourceLabel: 'BGT',
    });
  }

  return Array.from(byKey.values());
}

// Deterministic pseudo-random generator so preview & exported PNG match identically
function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

interface ImageLoadOutcome {
  img: HTMLImageElement | null;
  corsFailed: boolean;
}

const imageCache = new Map<string, Promise<ImageLoadOutcome>>();

function isSameOriginOrData(url: string): boolean {
  if (!url) return true;
  if (url.startsWith('data:') || url.startsWith('blob:')) return true;
  if (url.startsWith('./') || url.startsWith('/')) return true;
  try {
    const parsed = new URL(url, window.location.href);
    return parsed.origin === window.location.origin;
  } catch {
    return false;
  }
}

export function clearPosterImageCache(url?: string): void {
  if (url) {
    imageCache.delete(url);
  } else {
    imageCache.clear();
  }
}

function loadSafeImage(rawUrl: string): Promise<ImageLoadOutcome> {
  const url = (rawUrl || '').trim();
  if (!url) return Promise.resolve({ img: null, corsFailed: false });

  const cached = imageCache.get(url);
  if (cached) return cached;

  const sameOrigin = isSameOriginOrData(url);
  const promise = new Promise<ImageLoadOutcome>((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    if (!sameOrigin) {
      img.crossOrigin = 'anonymous';
      img.referrerPolicy = 'no-referrer';
    }
    const timer = window.setTimeout(() => {
      resolve({ img: null, corsFailed: !sameOrigin });
    }, 8000);

    img.onload = () => {
      window.clearTimeout(timer);
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        resolve({ img, corsFailed: false });
      } else {
        resolve({ img: null, corsFailed: !sameOrigin });
      }
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve({ img: null, corsFailed: !sameOrigin });
    };
    img.src = url;
  });

  imageCache.set(url, promise);
  return promise;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  const ir = img.naturalWidth / img.naturalHeight;
  const br = w / h;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (ir > br) {
    sw = img.naturalHeight * br;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / br;
    sy = (img.naturalHeight - sh) * 0.3; // bias slightly upward to keep faces framed nicely
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2
): string[] {
  const trimmed = (text || '').trim();
  if (!trimmed) return [];
  const words = trimmed.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  const pushCharWrap = (chunk: string) => {
    let part = '';
    for (const ch of Array.from(chunk)) {
      const test = part + ch;
      if (ctx.measureText(test).width > maxWidth && part) {
        lines.push(part);
        part = ch;
        if (lines.length >= maxLines) return '';
      } else {
        part = test;
      }
    }
    return part;
  };

  for (const word of words) {
    if (lines.length >= maxLines) break;
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else if (!current) {
      current = pushCharWrap(word);
    } else {
      lines.push(current);
      if (lines.length >= maxLines) {
        current = '';
        break;
      }
      if (ctx.measureText(word).width <= maxWidth) {
        current = word;
      } else {
        current = pushCharWrap(word);
      }
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length > maxLines) {
    lines.length = maxLines;
  }
  return lines;
}

function drawFireworkBurst(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  color: string,
  rays: number,
  alpha: number
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius * 1.15);
  glow.addColorStop(0, color);
  glow.addColorStop(0.28, `${color}55`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 1.15, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < rays; i++) {
    const angle = (Math.PI * 2 * i) / rays;
    const len = radius * (i % 2 === 0 ? 1 : 0.72);
    const ex = cx + Math.cos(angle) * len;
    const ey = cy + Math.sin(angle) * len;
    const grad = ctx.createLinearGradient(cx, cy, ex, ey);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.35, color);
    grad.addColorStop(1, `${color}00`);
    ctx.strokeStyle = grad;
    ctx.lineWidth = i % 2 === 0 ? 2.6 : 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * radius * 0.12, cy + Math.sin(angle) * radius * 0.12);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    // Bright tip sparkle
    ctx.fillStyle = '#FFFFFF';
    ctx.globalAlpha = alpha * 0.9;
    ctx.beginPath();
    ctx.arc(ex, ey, i % 2 === 0 ? 2.6 : 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = alpha;
  }
  ctx.restore();
}

function drawSnowflake(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  alpha: number
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(1, r * 0.16);
  ctx.lineCap = 'round';
  ctx.translate(x, y);
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.62);
    ctx.lineTo(-r * 0.25, -r * 0.8);
    ctx.moveTo(0, -r * 0.62);
    ctx.lineTo(r * 0.25, -r * 0.8);
    ctx.stroke();
    ctx.rotate(Math.PI / 3);
  }
  ctx.restore();
}

function drawSparkleStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
  alpha: number
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? size : size * 0.24;
    const a = (Math.PI * i) / 4;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawGarlandLights(
  ctx: CanvasRenderingContext2D,
  w: number,
  colors: string[],
  intensity: number
): void {
  ctx.save();
  const drop = Math.round(Math.min(w * 0.048, 62));
  const swags = Math.max(4, Math.round(w / 240));
  const segW = w / swags;

  // Hanging wire
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (let i = 0; i < swags; i++) {
    const x0 = i * segW;
    const x1 = x0 + segW;
    const mx = (x0 + x1) / 2;
    if (i === 0) ctx.moveTo(x0, 12);
    ctx.quadraticCurveTo(mx, 12 + drop * 1.45, x1, 12);
  }
  ctx.stroke();

  // Glowing bulbs along the curve
  const bulbsPerSwag = 6;
  const alphaBoost = 0.45 + 0.55 * intensity;
  for (let i = 0; i < swags; i++) {
    const x0 = i * segW;
    const x1 = x0 + segW;
    const mx = (x0 + x1) / 2;
    const cy = 12 + drop * 1.45;
    for (let j = 1; j < bulbsPerSwag; j++) {
      const t = j / bulbsPerSwag;
      const bx = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * mx + t * t * x1;
      const by = (1 - t) * (1 - t) * 12 + 2 * (1 - t) * t * cy + t * t * 12;
      const col = colors[(i * bulbsPerSwag + j) % colors.length];

      const glow = ctx.createRadialGradient(bx, by + 6, 0, bx, by + 6, 28);
      glow.addColorStop(0, `${col}dd`);
      glow.addColorStop(0.4, `${col}55`);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = alphaBoost;
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(bx, by + 6, 28, 0, Math.PI * 2);
      ctx.fill();

      // Bulb body
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(bx, by + 6, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(bx, by + 6, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

interface CardSlot {
  x: number;
  y: number;
  w: number;
  h: number;
  featured?: boolean;
}

function computeCardSlots(
  count: number,
  layout: PosterLayoutId,
  areaX: number,
  areaY: number,
  areaW: number,
  areaH: number,
  gap: number
): CardSlot[] {
  if (count <= 0) return [];

  if (layout === 'showcase' && count >= 2) {
    const heroH = Math.round(areaH * (count <= 3 ? 0.56 : 0.48));
    const subCount = count - 1;
    const subCols = areaW > areaH ? Math.min(subCount, 4) : subCount <= 2 ? subCount : subCount <= 4 ? 2 : 3;
    const subRows = Math.ceil(subCount / subCols);
    const subAreaY = areaY + heroH + gap;
    const subAreaH = areaH - heroH - gap;
    const cellW = (areaW - gap * (subCols - 1)) / subCols;
    const cellH = (subAreaH - gap * (subRows - 1)) / subRows;

    const slots: CardSlot[] = [{ x: areaX, y: areaY, w: areaW, h: heroH, featured: true }];
    for (let i = 0; i < subCount; i++) {
      const r = Math.floor(i / subCols);
      const c = i % subCols;
      const itemsInRow = r === subRows - 1 ? subCount - r * subCols : subCols;
      const rowOffset =
        itemsInRow < subCols ? ((subCols - itemsInRow) * (cellW + gap)) / 2 : 0;
      slots.push({
        x: areaX + rowOffset + c * (cellW + gap),
        y: subAreaY + r * (cellH + gap),
        w: cellW,
        h: cellH,
      });
    }
    return slots;
  }

  if (layout === 'bento' && count >= 3) {
    // Modern asymmetric bento grid tailored for landscape vs portrait/square
    if (areaW / areaH > 1.25) {
      // Wide landscape 16:9: Left hero spans full height, right side packs remaining
      const leftW = Math.round(areaW * 0.42);
      const rightX = areaX + leftW + gap;
      const rightW = areaW - leftW - gap;
      const rest = count - 1;
      const cols = rest <= 2 ? 1 : rest <= 4 ? 2 : 3;
      const rows = Math.ceil(rest / cols);
      const cw = (rightW - gap * (cols - 1)) / cols;
      const ch = (areaH - gap * (rows - 1)) / rows;
      const slots: CardSlot[] = [{ x: areaX, y: areaY, w: leftW, h: areaH, featured: true }];
      for (let i = 0; i < rest; i++) {
        const r = Math.floor(i / cols);
        const c = i % cols;
        const itemsInRow = r === rows - 1 ? rest - r * cols : cols;
        const spanW = itemsInRow === 1 && cols > 1 ? rightW : cw;
        slots.push({
          x: rightX + (itemsInRow === 1 && cols > 1 ? 0 : c * (cw + gap)),
          y: areaY + r * (ch + gap),
          w: spanW,
          h: ch,
        });
      }
      return slots;
    }

    // Square / Portrait: Top row splits 62% / 38% for first 2 items, remaining below
    if (count === 5) {
      const topH = Math.round(areaH * 0.44);
      const botH = areaH - topH - gap;
      const topLeftW = Math.round(areaW * 0.6);
      const topRightW = areaW - topLeftW - gap;
      const botW = (areaW - gap * 2) / 3;
      return [
        { x: areaX, y: areaY, w: topLeftW, h: topH, featured: true },
        { x: areaX + topLeftW + gap, y: areaY, w: topRightW, h: topH },
        { x: areaX, y: areaY + topH + gap, w: botW, h: botH },
        { x: areaX + botW + gap, y: areaY + topH + gap, w: botW, h: botH },
        { x: areaX + (botW + gap) * 2, y: areaY + topH + gap, w: botW, h: botH },
      ];
    }

    const topH = Math.round(areaH * 0.42);
    const botH = areaH - topH - gap;
    const topLeftW = Math.round(areaW * 0.58);
    const topRightW = areaW - topLeftW - gap;
    const rest = count - 2;
    const cols = rest <= 2 ? rest : rest <= 4 ? 2 : rest <= 6 ? 3 : 4;
    const rows = Math.ceil(rest / cols);
    const cw = (areaW - gap * (cols - 1)) / cols;
    const ch = (botH - gap * (rows - 1)) / rows;
    const slots: CardSlot[] = [
      { x: areaX, y: areaY, w: topLeftW, h: topH, featured: true },
      { x: areaX + topLeftW + gap, y: areaY, w: topRightW, h: topH },
    ];
    for (let i = 0; i < rest; i++) {
      const r = Math.floor(i / cols);
      const c = i % cols;
      const itemsInRow = r === rows - 1 ? rest - r * cols : cols;
      const rowOffset = itemsInRow < cols ? ((cols - itemsInRow) * (cw + gap)) / 2 : 0;
      slots.push({
        x: areaX + rowOffset + c * (cw + gap),
        y: areaY + topH + gap + r * (ch + gap),
        w: cw,
        h: ch,
      });
    }
    return slots;
  }

  // Symmetric auto Grid
  let cols = 2;
  if (areaW / areaH > 1.35) {
    cols = count <= 2 ? count : count <= 4 ? 2 : count <= 6 ? 3 : count <= 8 ? 4 : 5;
  } else if (areaH / areaW > 1.45) {
    cols = count === 1 ? 1 : count <= 4 ? 1 : 2;
    if (count === 5 || count === 6) cols = 2;
  } else {
    cols = count === 1 ? 1 : count <= 4 ? 2 : count <= 9 ? 3 : 4;
  }
  const rows = Math.ceil(count / cols);
  const cellW = (areaW - gap * (cols - 1)) / cols;
  const cellH = (areaH - gap * (rows - 1)) / rows;

  const slots: CardSlot[] = [];
  for (let i = 0; i < count; i++) {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const itemsInRow = r === rows - 1 ? count - r * cols : cols;
    const rowOffset = itemsInRow < cols ? ((cols - itemsInRow) * (cellW + gap)) / 2 : 0;
    slots.push({
      x: areaX + rowOffset + c * (cellW + gap),
      y: areaY + r * (cellH + gap),
      w: cellW,
      h: cellH,
    });
  }
  return slots;
}

function drawGameFallbackArtwork(
  ctx: CanvasRenderingContext2D,
  item: PosterProjectItem,
  slot: CardSlot,
  theme: PosterTheme,
  index: number
): void {
  const palettes = [
    ['#1e1b4b', '#312e81', '#0f172a'],
    ['#064e3b', '#065f46', '#042f2e'],
    ['#4c1d95', '#6d28d9', '#1e1b4b'],
    ['#7c2d12', '#9a3412', '#1c1917'],
    ['#0c4a6e', '#075985', '#0f172a'],
  ];
  const pal = palettes[index % palettes.length];
  const grad = ctx.createLinearGradient(slot.x, slot.y, slot.x + slot.w, slot.y + slot.h);
  grad.addColorStop(0, pal[0]);
  grad.addColorStop(0.5, pal[1]);
  grad.addColorStop(1, pal[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(slot.x, slot.y, slot.w, slot.h);

  // Subtle decorative emblem ring
  const cx = slot.x + slot.w * 0.5;
  const cy = slot.y + slot.h * 0.42;
  const ringR = Math.min(slot.w, slot.h) * 0.22;
  ctx.save();
  const aura = ctx.createRadialGradient(cx, cy, 4, cx, cy, ringR * 1.9);
  aura.addColorStop(0, `${theme.accent}66`);
  aura.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(cx, cy, ringR * 1.9, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = `${theme.accent}aa`;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
  ctx.stroke();

  // Initials monogram
  const initials = item.title
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');
  ctx.fillStyle = theme.textPrimary;
  ctx.font = `700 ${Math.round(ringR * 0.85)}px "Kanit", "Prompt", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(initials || 'BG', cx, cy + 2);
  ctx.restore();
}

export async function renderNewYearPoster(
  canvas: HTMLCanvasElement,
  options: RenderPosterOptions
): Promise<RenderPosterResult> {
  const { aspect, theme, layout, effects, copy } = options;
  const selectedProjects = options.projects.filter((p) => p.selected);

  // Wait for Google Fonts (Prompt / Kanit) if available
  try {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
  } catch {
    // proceed with system fallback
  }

  const ratio = options.pixelRatio && options.pixelRatio > 0 ? options.pixelRatio : 1;
  canvas.width = Math.round(aspect.width * ratio);
  canvas.height = Math.round(aspect.height * ratio);
  const ctx = canvas.getContext('2d');
  if (!ctx) return { corsFailedTitles: [] };
  if (ratio !== 1) {
    ctx.scale(ratio, ratio);
  }

  const W = aspect.width;
  const H = aspect.height;
  const rng = createRng(20270101 + theme.id.length * 131 + W);
  const fxPower = Math.max(0, Math.min(1, effects.intensity / 100));

  // Preload images in parallel safely
  const logoPromise = loadSafeImage(options.logoUrl || './images/logo.png');
  const projectImgPromises = selectedProjects.map((p) =>
    loadSafeImage(p.localCoverDataUrl || p.coverUrl)
  );
  const [logoOutcome, ...imgOutcomes] = await Promise.all([logoPromise, ...projectImgPromises]);

  const corsFailedTitles: string[] = [];
  selectedProjects.forEach((p, idx) => {
    const out = imgOutcomes[idx];
    const usedUrl = p.localCoverDataUrl || p.coverUrl;
    if (usedUrl && out?.corsFailed) {
      corsFailedTitles.push(p.title);
    }
  });

  // 1. Background gradient
  const bgGrad = ctx.createLinearGradient(0, 0, W * 0.4, H);
  bgGrad.addColorStop(0, theme.bgTop);
  bgGrad.addColorStop(0.5, theme.bgMid);
  bgGrad.addColorStop(1, theme.bgBottom);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // 2. Ambient radial glow pools
  const topGlow = ctx.createRadialGradient(W * 0.5, H * 0.08, 10, W * 0.5, H * 0.08, Math.max(W, H) * 0.55);
  topGlow.addColorStop(0, theme.glowColor);
  topGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = topGlow;
  ctx.fillRect(0, 0, W, H);

  const sideGlow = ctx.createRadialGradient(W * 0.88, H * 0.85, 10, W * 0.88, H * 0.85, Math.max(W, H) * 0.42);
  sideGlow.addColorStop(0, `${theme.accentAlt}2e`);
  sideGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sideGlow;
  ctx.fillRect(0, 0, W, H);

  // Bokeh orbs for Neon Cyber / festive depth
  const orbCount = theme.id === 'neon_cyber' ? 14 : 7;
  for (let i = 0; i < orbCount; i++) {
    const ox = rng() * W;
    const oy = rng() * H;
    const or = (40 + rng() * 110) * (W / 1080);
    const col = theme.fireworkColors[i % theme.fireworkColors.length];
    const og = ctx.createRadialGradient(ox, oy, 0, ox, oy, or);
    og.addColorStop(0, `${col}22`);
    og.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = og;
    ctx.beginPath();
    ctx.arc(ox, oy, or, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. Fireworks layer (behind header & card grid edges)
  if (effects.fireworks && fxPower > 0) {
    const burstPoints = [
      { x: 0.14, y: 0.12, r: 105 },
      { x: 0.86, y: 0.11, r: 118 },
      { x: 0.08, y: 0.42, r: 78 },
      { x: 0.92, y: 0.36, r: 85 },
      { x: 0.28, y: 0.07, r: 72 },
      { x: 0.72, y: 0.09, r: 68 },
      { x: 0.88, y: 0.88, r: 95 },
      { x: 0.12, y: 0.88, r: 88 },
    ];
    burstPoints.forEach((bp, i) => {
      const col = theme.fireworkColors[i % theme.fireworkColors.length];
      drawFireworkBurst(
        ctx,
        bp.x * W,
        bp.y * H,
        bp.r * (Math.min(W, H) / 1080) * (0.72 + fxPower * 0.42),
        col,
        i % 2 === 0 ? 16 : 12,
        0.22 + fxPower * 0.56
      );
    });
  }

  // 4. Snowflakes layer (background)
  if (effects.snowflakes && fxPower > 0) {
    const flakeCount = Math.round(18 + fxPower * 44);
    for (let i = 0; i < flakeCount; i++) {
      const fx = rng() * W;
      const fy = rng() * H;
      const fr = (4 + rng() * 11) * (Math.min(W, H) / 1080);
      if (i % 3 === 0) {
        drawSnowflake(ctx, fx, fy, fr, 0.18 + rng() * 0.42 * fxPower);
      } else {
        ctx.save();
        ctx.globalAlpha = 0.22 + rng() * 0.5 * fxPower;
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(fx, fy, fr * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  // 5. Outer festive frame / Gold Glow Border
  const padX = Math.round(W * 0.055);
  const padTop = Math.round(effects.garlandLights ? Math.max(H * 0.075, 86) : Math.max(H * 0.052, 56));
  const padBottom = Math.round(Math.max(H * 0.042, 46));

  if (effects.goldGlowBorder) {
    const frameInset = Math.round(Math.min(W, H) * 0.022);
    ctx.save();
    ctx.shadowColor = theme.accent;
    ctx.shadowBlur = 18 * fxPower + 6;
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 3.2;
    drawRoundedRect(ctx, frameInset, frameInset, W - frameInset * 2, H - frameInset * 2, 26);
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = `${theme.accentSoft}55`;
    ctx.lineWidth = 1.2;
    drawRoundedRect(
      ctx,
      frameInset + 10,
      frameInset + 10,
      W - (frameInset + 10) * 2,
      H - (frameInset + 10) * 2,
      20
    );
    ctx.stroke();
    ctx.restore();
  }

  // 6. Garland fairy lights across top
  if (effects.garlandLights && fxPower > 0) {
    drawGarlandLights(ctx, W, theme.garlandColors, fxPower);
  }

  // 7. Header Copy Block
  const isWide = W / H > 1.3;
  const isTall = H / W > 1.35;
  const fontScale = copy.fontScale || 1;
  let cursorY = padTop;

  // Eyebrow badge text
  if (copy.eyebrow.trim()) {
    const eyebrowSize = Math.round((isWide ? 24 : 23) * fontScale);
    ctx.font = `700 ${eyebrowSize}px "JetBrains Mono", "Kanit", sans-serif`;
    const eyebrowText = copy.eyebrow.trim();
    const tw = ctx.measureText(eyebrowText).width;
    const bx = W / 2 - tw / 2 - 22;
    const bh = eyebrowSize + 18;
    ctx.save();
    ctx.fillStyle = `${theme.accent}24`;
    ctx.strokeStyle = `${theme.accent}aa`;
    ctx.lineWidth = 1.8;
    drawRoundedRect(ctx, bx, cursorY, tw + 44, bh, bh / 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = theme.accentSoft;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(eyebrowText, W / 2, cursorY + bh / 2 + 1);
    ctx.restore();
    cursorY += bh + (isTall ? 26 : 18);
  }

  // Main Headline
  const baseHeadline = isWide ? 54 : isTall ? 60 : 50;
  const headlineSize = Math.round(baseHeadline * fontScale);
  ctx.save();
  ctx.font = `800 ${headlineSize}px "Kanit", "Prompt", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 20;
  ctx.shadowOffsetY = 5;
  const headLines = wrapText(ctx, copy.headline, W - padX * 2.1, isWide ? 1 : 2);
  headLines.forEach((line) => {
    const lineGrad = ctx.createLinearGradient(W * 0.2, cursorY, W * 0.8, cursorY + headlineSize);
    lineGrad.addColorStop(0, theme.textPrimary);
    lineGrad.addColorStop(0.5, theme.accentSoft);
    lineGrad.addColorStop(1, theme.textPrimary);
    ctx.fillStyle = lineGrad;
    ctx.fillText(line, W / 2, cursorY);
    cursorY += Math.round(headlineSize * 1.18);
  });
  ctx.restore();
  cursorY += 8;

  // Subtitle / Blessing
  if (copy.subtitle.trim()) {
    const subSize = Math.round((isWide ? 24 : isTall ? 28 : 23) * fontScale);
    ctx.save();
    ctx.font = `400 ${subSize}px "Prompt", sans-serif`;
    ctx.fillStyle = theme.textSecondary;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const subLines = wrapText(ctx, copy.subtitle.trim(), W - padX * 2.2, 2);
    subLines.forEach((line) => {
      ctx.fillText(line, W / 2, cursorY);
      cursorY += Math.round(subSize * 1.38);
    });
    ctx.restore();
    cursorY += 8;
  }

  // Stats summary strip (unboxed typographic row)
  if (copy.showStats && copy.statsTemplate.trim()) {
    const statsText = copy.statsTemplate.replace('{count}', String(selectedProjects.length));
    const statSize = Math.round((isWide ? 20 : 21) * fontScale);
    ctx.save();
    ctx.font = `600 ${statSize}px "Prompt", sans-serif`;
    ctx.fillStyle = theme.accentSoft;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(statsText, W / 2, cursorY + 4);
    ctx.restore();
    cursorY += statSize + 18;
  }

  // Divider line with center diamond
  ctx.save();
  const divY = cursorY + 4;
  const divHalf = Math.min(W * 0.36, 360);
  const dGrad = ctx.createLinearGradient(W / 2 - divHalf, divY, W / 2 + divHalf, divY);
  dGrad.addColorStop(0, 'rgba(255,255,255,0)');
  dGrad.addColorStop(0.5, theme.border);
  dGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.strokeStyle = dGrad;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W / 2 - divHalf, divY);
  ctx.lineTo(W / 2 + divHalf, divY);
  ctx.stroke();
  drawSparkleStar(ctx, W / 2, divY, 10, theme.accentSoft, 0.95);
  ctx.restore();
  cursorY += isWide ? 22 : 28;

  // 8. Reserve Footer Branding area
  const footerH = isWide ? 72 : 84;
  const gridAreaX = padX;
  const gridAreaY = cursorY;
  const gridAreaW = W - padX * 2;
  const gridAreaH = Math.max(160, H - padBottom - footerH - gridAreaY);
  const cardGap = Math.round(selectedProjects.length > 6 ? 16 : isWide ? 20 : 22);

  // 9. Draw Project Cards
  if (selectedProjects.length === 0) {
    ctx.save();
    ctx.strokeStyle = theme.cardBorder;
    ctx.setLineDash([10, 8]);
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, gridAreaX, gridAreaY, gridAreaW, gridAreaH, 22);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = theme.textSecondary;
    ctx.font = '600 28px "Kanit", "Prompt", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('กรุณาติ๊กเลือกโปรเจกต์เกมอย่างน้อย 1 เกมจากแผงด้านซ้าย', W / 2, gridAreaY + gridAreaH / 2);
    ctx.restore();
  } else {
    const slots = computeCardSlots(
      selectedProjects.length,
      layout,
      gridAreaX,
      gridAreaY,
      gridAreaW,
      gridAreaH,
      cardGap
    );

    selectedProjects.forEach((item, idx) => {
      const slot = slots[idx];
      if (!slot) return;
      const cardR = Math.round(Math.min(22, Math.min(slot.w, slot.h) * 0.08));
      const outcome = imgOutcomes[idx];

      // Outer subtle shadow
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.48)';
      ctx.shadowBlur = 22;
      ctx.shadowOffsetY = 10;
      ctx.fillStyle = theme.cardBg;
      drawRoundedRect(ctx, slot.x, slot.y, slot.w, slot.h, cardR);
      ctx.fill();
      ctx.restore();

      // Clip card artwork
      ctx.save();
      drawRoundedRect(ctx, slot.x, slot.y, slot.w, slot.h, cardR);
      ctx.clip();

      if (outcome?.img) {
        drawCoverImage(ctx, outcome.img, slot.x, slot.y, slot.w, slot.h);
      } else {
        drawGameFallbackArtwork(ctx, item, slot, theme, idx);
      }

      // Contrast scrim at bottom for readable game title
      const scrimH = Math.min(slot.h * 0.62, slot.featured ? 220 : 160);
      const scrim = ctx.createLinearGradient(0, slot.y + slot.h - scrimH, 0, slot.y + slot.h);
      scrim.addColorStop(0, 'rgba(3, 7, 18, 0)');
      scrim.addColorStop(0.55, 'rgba(3, 7, 18, 0.72)');
      scrim.addColorStop(1, 'rgba(3, 7, 18, 0.94)');
      ctx.fillStyle = scrim;
      ctx.fillRect(slot.x, slot.y + slot.h - scrimH, slot.w, scrimH);

      // Subtle top vignette if status/version badges shown
      if (copy.showCardStatus || copy.showCardVersion) {
        const topScrim = ctx.createLinearGradient(0, slot.y, 0, slot.y + 68);
        topScrim.addColorStop(0, 'rgba(0,0,0,0.45)');
        topScrim.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = topScrim;
        ctx.fillRect(slot.x, slot.y, slot.w, 68);
      }

      // Top-left status badge
      const compact = slot.w < 270 || slot.h < 180;
      const innerPad = compact ? 12 : slot.featured ? 22 : 16;

      if (copy.showCardStatus && item.status.trim()) {
        const badgeFs = compact ? 13 : slot.featured ? 18 : 15;
        ctx.font = `700 ${badgeFs}px "Prompt", sans-serif`;
        const bText = item.status.trim();
        const bw = ctx.measureText(bText).width + 20;
        const bh = badgeFs + 12;
        ctx.fillStyle = theme.badgeBg;
        drawRoundedRect(ctx, slot.x + innerPad, slot.y + innerPad, Math.min(bw, slot.w - innerPad * 2), bh, 999);
        ctx.fill();
        ctx.fillStyle = theme.badgeText;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(bText, slot.x + innerPad + 10, slot.y + innerPad + bh / 2 + 0.5, slot.w - innerPad * 2 - 20);
      }

      // Top-right version pill
      if (copy.showCardVersion && item.version.trim()) {
        const verFs = compact ? 12 : slot.featured ? 16 : 14;
        ctx.font = `700 ${verFs}px "JetBrains Mono", "Prompt", sans-serif`;
        const vText = item.version.trim();
        const vw = ctx.measureText(vText).width + 18;
        const vh = verFs + 11;
        const vx = slot.x + slot.w - innerPad - vw;
        if (vx > slot.x + innerPad + 60 || !copy.showCardStatus) {
          ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
          ctx.lineWidth = 1.2;
          drawRoundedRect(ctx, vx, slot.y + innerPad, vw, vh, 999);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FFFFFF';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(vText, vx + vw / 2, slot.y + innerPad + vh / 2 + 0.5);
        }
      }

      // Bottom title & tag
      const titleFs = Math.round(
        (slot.featured ? 36 : compact ? 20 : 25) * Math.min(1.12, fontScale)
      );
      const tagFs = compact ? 13 : slot.featured ? 18 : 15;
      let textBottomY = slot.y + slot.h - innerPad;

      if (copy.showCardTag && item.tag.trim()) {
        ctx.font = `500 ${tagFs}px "Prompt", sans-serif`;
        ctx.fillStyle = theme.accentSoft;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'bottom';
        ctx.fillText(item.tag.trim(), slot.x + innerPad, textBottomY, slot.w - innerPad * 2);
        textBottomY -= tagFs + 8;
      }

      ctx.font = `700 ${titleFs}px "Kanit", "Prompt", sans-serif`;
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      const maxTitleW = slot.w - innerPad * 2;
      const titleLines = wrapText(ctx, item.title, maxTitleW, compact ? 2 : 2);
      for (let li = titleLines.length - 1; li >= 0; li--) {
        ctx.fillText(titleLines[li], slot.x + innerPad, textBottomY, maxTitleW);
        textBottomY -= Math.round(titleFs * 1.12);
      }

      ctx.restore();

      // Card crisp border
      ctx.save();
      ctx.strokeStyle = slot.featured ? theme.border : theme.cardBorder;
      ctx.lineWidth = slot.featured ? 3 : 2;
      drawRoundedRect(ctx, slot.x, slot.y, slot.w, slot.h, cardR);
      ctx.stroke();
      ctx.restore();
    });
  }

  // 10. Foreground Sparkles & Confetti
  if (effects.sparkles && fxPower > 0) {
    const confCount = Math.round(22 + fxPower * 54);
    for (let i = 0; i < confCount; i++) {
      const cx = rng() * W;
      // Keep center cards mostly unobstructed — bias sparkles/confetti toward perimeter
      const edgeBias = rng();
      let cy = rng() * H;
      if (edgeBias < 0.72) {
        cy = rng() < 0.5 ? rng() * H * 0.24 : H - rng() * H * 0.16;
      }
      const col = theme.confettiColors[i % theme.confettiColors.length];
      if (i % 3 === 0) {
        drawSparkleStar(ctx, cx, cy, (7 + rng() * 14) * (Math.min(W, H) / 1080), col, 0.35 + fxPower * 0.55);
      } else {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rng() * Math.PI);
        ctx.globalAlpha = 0.28 + fxPower * 0.52;
        ctx.fillStyle = col;
        ctx.fillRect(-5, -2.2, 10 + rng() * 6, 4.4);
        ctx.restore();
      }
    }
  }

  // 11. Footer Branding Bar
  const footerCenterY = H - padBottom - footerH / 2 + 6;
  ctx.save();
  const fLineY = H - padBottom - footerH + 4;
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(padX, fLineY);
  ctx.lineTo(W - padX, fLineY);
  ctx.stroke();

  const logoSize = isWide ? 44 : 48;
  let brandLeftX = padX;
  if (logoOutcome?.img) {
    ctx.save();
    drawRoundedRect(ctx, padX, footerCenterY - logoSize / 2, logoSize, logoSize, 12);
    ctx.clip();
    drawCoverImage(ctx, logoOutcome.img, padX, footerCenterY - logoSize / 2, logoSize, logoSize);
    ctx.restore();
    brandLeftX = padX + logoSize + 14;
  }

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = theme.textPrimary;
  ctx.font = `700 ${isWide ? 24 : 25}px "Kanit", "Prompt", sans-serif`;
  ctx.fillText(copy.brandName || 'Ben Translator • Thai Mod Hub', brandLeftX, footerCenterY);

  if (copy.brandUrl.trim()) {
    ctx.textAlign = 'right';
    ctx.fillStyle = theme.accentSoft;
    ctx.font = `600 ${isWide ? 20 : 21}px "JetBrains Mono", "Prompt", sans-serif`;
    ctx.fillText(copy.brandUrl.trim(), W - padX, footerCenterY);
  }
  ctx.restore();

  return { corsFailedTitles };
}
