import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  CheckSquare,
  ClipboardCopy,
  Download,
  GripVertical,
  ImagePlus,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Palette,
  Pencil,
  RotateCcw,
  Sparkles,
  Square,
  Type,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { isVerifiedVoteAdmin } from '../lib/rules';
import {
  POSTER_ASPECT_PRESETS,
  POSTER_THEMES,
  buildMergedPosterProjects,
  type PosterAspectId,
  type PosterAspectPreset,
  type PosterEffects,
  type PosterLayoutId,
  type PosterProjectItem,
  type PosterTheme,
  type PosterThemeId,
} from '../lib/newYearPosterRenderer';

type StudioTab = 'projects' | 'theme' | 'copy';

interface CleanPosterCopy {
  eyebrow: string;
  headlineTop: string;
  headlineBottom: string;
  subtitle: string;
  showStats: boolean;
  statsTemplate: string; // {count} replaced with selected count, {total} with deduplicated total
  brandName: string;
  brandUrl: string;
  fontScale: number; // 0.85 to 1.2
  showCornerBadge: boolean; // Single clean badge on top-right of image (e.g. version)
  showCardMeta: boolean; // Genre / short status line in bottom strip
  showCardStatusText: boolean; // Quiet status inline in bottom strip (never overlapping title)
}

interface ExportStatus {
  kind: 'idle' | 'working' | 'success' | 'error';
  message: string;
}

const DEFAULT_EFFECTS: PosterEffects = {
  fireworks: true,
  snowflakes: true,
  sparkles: true,
  goldGlowBorder: true,
  garlandLights: false, // Clean & luxury default: garland off
  intensity: 28, // Subtle 20–35% corner decoration
};

const DEFAULT_COPY: CleanPosterCopy = {
  eyebrow: 'HAPPY NEW YEAR 2027',
  headlineTop: 'สวัสดีปีใหม่ 2570 🎉',
  headlineBottom: 'รวมเกมแปลไทยจาก Ben Translator',
  subtitle: 'ขอบคุณทุกการสนับสนุนตลอดปี 2026 ปีหน้ามีเกมสนุกๆ รออยู่เพียบ',
  showStats: true,
  statsTemplate: 'คัดสรร {count} เกมเด่น  ·  รวมคลัง {total} โปรเจกต์  ·  สมาชิก Discord 987 คน  ·  เล่นฟรี 100%',
  brandName: 'Ben Translator • Thai Mod Hub',
  brandUrl: 'bgt-duz.pages.dev',
  fontScale: 1,
  showCornerBadge: true,
  showCardMeta: true,
  showCardStatusText: true,
};

const FEATURED_PRIORITY_KEYS: readonly string[] = [
  'after class',
  'arcane shop',
  'tavern of spear',
  'flaming flagon',
  'the smoke room',
  'promises to keep',
];

const LAYOUT_OPTIONS: { id: PosterLayoutId; label: string; desc: string }[] = [
  { id: 'grid', label: 'Grid 16:10', desc: 'ตารางสมมาตร 2×3 / 3×2' },
  { id: 'showcase', label: 'Showcase', desc: 'เกมเด่น 1 + การ์ดด้านล่าง' },
  { id: 'bento', label: 'Bento', desc: 'โมเดิร์นหลากหลายขนาด' },
];

// Normalize title aggressively to catch duplicates like:
// "the-smoke-room", "The Smoke Room", "The Smoke Room – Holiday Specials",
// "Repeat" vs "Repeat Visual Novel", "Tavern of Spear v0.39f (Thai Ver.)"
function normalizeDedupeKey(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .replace(/\[(?:vn|rpg|slg|adv|pc|mobile)\]/gi, ' ')
    .replace(/\(thai\s*ver\.?\)/gi, ' ')
    .replace(/\bthai\s*ver(?:sion)?\.?\b/gi, ' ')
    .replace(/\bvisual\s*novel\b/gi, ' ')
    .replace(/\bholiday\s*specials?\b/gi, ' ')
    .replace(/\bextra\b/gi, ' ')
    .replace(/\bv?\d+(?:\.\d+)+[a-z]?\b/gi, ' ')
    .replace(/['’"–—\-_:!?.,/]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanCardTitle(raw: string): string {
  return String(raw || '')
    .replace(/^\[(?:VN|RPG|SLG|ADV)\]\s*/i, '')
    .replace(/\s*\(Thai Ver\.?\)\s*$/i, '')
    .replace(/\s+Visual\s+Novel\s*$/i, '')
    .trim();
}

function isLocalPath(url: string): boolean {
  const s = (url || '').trim();
  return s.startsWith('./') || s.startsWith('/') || s.startsWith('data:') || s.startsWith('blob:');
}

function pickBetterProject(a: PosterProjectItem, b: PosterProjectItem): PosterProjectItem {
  // Prefer local bundled cover (immune to CORS) over remote URL or empty
  const aLocal = isLocalPath(a.coverUrl);
  const bLocal = isLocalPath(b.coverUrl);
  const bestCover = a.localCoverDataUrl
    ? a.localCoverDataUrl
    : b.localCoverDataUrl
      ? b.localCoverDataUrl
      : aLocal && a.coverUrl
        ? a.coverUrl
        : bLocal && b.coverUrl
          ? b.coverUrl
          : a.coverUrl || b.coverUrl;

  // Prefer cleaner shorter title without extra suffixes like "Visual Novel" or hyphens
  const titleA = cleanCardTitle(a.title);
  const titleB = cleanCardTitle(b.title);
  const bestTitle =
    titleA.includes('-') && !titleB.includes('-')
      ? titleB
      : titleB.includes('-') && !titleA.includes('-')
        ? titleA
        : titleA.length <= titleB.length
          ? titleA
          : titleB;

  const versionA = (a.version || '').trim();
  const versionB = (b.version || '').trim();
  const hasRealVersion = (v: string) => /\d/.test(v);
  const bestVersion =
    hasRealVersion(versionB) && !hasRealVersion(versionA) ? versionB : versionA || versionB || 'Thai Ver.';

  const bestStatus =
    a.status && a.status !== 'พร้อมติดตั้ง'
      ? a.status
      : b.status || a.status || 'พร้อมติดตั้ง 100%';

  return {
    ...a,
    title: bestTitle,
    version: bestVersion,
    status: bestStatus,
    tag: a.tag || b.tag || 'Visual Novel',
    coverUrl: bestCover,
    sourceLabel: a.sourceLabel === 'Mod Hub' || b.sourceLabel === 'Mod Hub' ? 'Mod Hub' : a.sourceLabel,
  };
}

function deduplicateAndSelectFeatured(rawItems: PosterProjectItem[]): PosterProjectItem[] {
  const map = new Map<string, PosterProjectItem>();
  for (const raw of rawItems) {
    const key = normalizeDedupeKey(raw.title || raw.id);
    if (!key) continue;
    const cleaned: PosterProjectItem = { ...raw, title: cleanCardTitle(raw.title) };
    const existing = map.get(key);
    if (existing) {
      map.set(key, pickBetterProject(existing, cleaned));
    } else {
      map.set(key, cleaned);
    }
  }

  const all = Array.from(map.entries());
  // Sort featured 6 games to top in exact curated order
  all.sort(([keyA], [keyB]) => {
    const idxA = FEATURED_PRIORITY_KEYS.indexOf(keyA);
    const idxB = FEATURED_PRIORITY_KEYS.indexOf(keyB);
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    return 0;
  });

  // Select ONLY top 6 featured games by default
  return all.map(([, item], index) => ({
    ...item,
    selected: index < 6,
  }));
}

function canBypassAdminForPreview(): boolean {
  if (typeof window === 'undefined') return false;
  const host = (window.location.hostname || '').toLowerCase();
  const isLocalHost = host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
  const isAiStudioDevPreview = host.startsWith('ais-dev-') && host.endsWith('.run.app');
  const hasNoClientEnv = !String(import.meta.env.VITE_IMAGE_UPLOAD_ENDPOINT || '').trim();
  return (isLocalHost && hasNoClientEnv) || isAiStudioDevPreview;
}

// ---------- Clean Luxury Canvas 2D Renderer (Self-Contained in this file) ----------

interface ImageOutcome {
  img: HTMLImageElement | null;
  corsFailed: boolean;
}

const posterImgCache = new Map<string, Promise<ImageOutcome>>();

function isSameOriginUrl(url: string): boolean {
  if (!url || isLocalPath(url)) return true;
  try {
    return new URL(url, window.location.href).origin === window.location.origin;
  } catch {
    return false;
  }
}

function loadImageSafe(rawUrl: string): Promise<ImageOutcome> {
  const url = (rawUrl || '').trim();
  if (!url) return Promise.resolve({ img: null, corsFailed: false });

  const cached = posterImgCache.get(url);
  if (cached) return cached;

  const sameOrigin = isSameOriginUrl(url);
  const p = new Promise<ImageOutcome>((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    if (!sameOrigin) {
      img.crossOrigin = 'anonymous';
      img.referrerPolicy = 'no-referrer';
    }
    const timer = window.setTimeout(() => resolve({ img: null, corsFailed: !sameOrigin }), 8000);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(
        img.naturalWidth > 0 && img.naturalHeight > 0
          ? { img, corsFailed: false }
          : { img: null, corsFailed: !sameOrigin }
      );
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve({ img: null, corsFailed: !sameOrigin });
    };
    img.src = url;
  });

  posterImgCache.set(url, p);
  return p;
}

function seededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawImgCover(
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
    // Center vertically with slight upward bias to protect character faces
    sy = (img.naturalHeight - sh) * 0.38;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  const s = (text || '').trim();
  if (!s) return '';
  if (ctx.measureText(s).width <= maxWidth) return s;
  const ell = '…';
  let out = s;
  while (out.length > 0 && ctx.measureText(out + ell).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return out.trimEnd() + ell;
}

function drawMinimalFirework(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  color: string,
  alpha: number
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
  glow.addColorStop(0, `${color}55`);
  glow.addColorStop(0.5, `${color}18`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();

  const rays = 12;
  for (let i = 0; i < rays; i++) {
    const a = (Math.PI * 2 * i) / rays;
    const rLen = radius * (i % 2 === 0 ? 0.92 : 0.6);
    const ex = cx + Math.cos(a) * rLen;
    const ey = cy + Math.sin(a) * rLen;
    const g = ctx.createLinearGradient(cx, cy, ex, ey);
    g.addColorStop(0, `${color}00`);
    g.addColorStop(0.35, color);
    g.addColorStop(1, `${color}00`);
    ctx.strokeStyle = g;
    ctx.lineWidth = i % 2 === 0 ? 1.8 : 1.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * radius * 0.16, cy + Math.sin(a) * radius * 0.16);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ex, ey, i % 2 === 0 ? 1.9 : 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  alpha: number
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 === 0 ? r : r * 0.2;
    const a = (Math.PI * i) / 4;
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawSubtleGarland(
  ctx: CanvasRenderingContext2D,
  w: number,
  inset: number,
  colors: string[],
  power: number
): void {
  ctx.save();
  const startX = inset + 24;
  const endX = w - inset - 24;
  const span = endX - startX;
  const swags = Math.max(3, Math.round(span / 280));
  const seg = span / swags;
  const topY = inset + 4;
  const drop = Math.min(28, w * 0.022);

  ctx.globalAlpha = 0.25 + power * 0.25;
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = 0; i < swags; i++) {
    const x0 = startX + i * seg;
    const x1 = x0 + seg;
    const mx = (x0 + x1) / 2;
    if (i === 0) ctx.moveTo(x0, topY);
    ctx.quadraticCurveTo(mx, topY + drop, x1, topY);
  }
  ctx.stroke();

  for (let i = 0; i < swags; i++) {
    const x0 = startX + i * seg;
    const x1 = x0 + seg;
    const mx = (x0 + x1) / 2;
    for (let j = 1; j <= 4; j++) {
      const t = j / 5;
      const bx = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * mx + t * t * x1;
      const by = (1 - t) * (1 - t) * topY + 2 * (1 - t) * t * (topY + drop) + t * t * topY;
      const col = colors[(i * 4 + j) % colors.length];
      ctx.globalAlpha = 0.16 + power * 0.3;
      const g = ctx.createRadialGradient(bx, by + 3, 0, bx, by + 3, 14);
      g.addColorStop(0, col);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(bx, by + 3, 14, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 0.45 + power * 0.35;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(bx, by + 3, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawCardFallback(
  ctx: CanvasRenderingContext2D,
  item: PosterProjectItem,
  x: number,
  y: number,
  w: number,
  h: number,
  theme: PosterTheme,
  idx: number
): void {
  const pals = [
    ['#10233d', '#1b3556'],
    ['#0b2e26', '#144c3f'],
    ['#2a194a', '#3f226b'],
    ['#3c2119', '#573022'],
    ['#102b3d', '#17405c'],
  ];
  const [c1, c2] = pals[idx % pals.length];
  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, c1);
  grad.addColorStop(1, c2);
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);

  const cx = x + w / 2;
  const cy = y + h / 2;
  const r = Math.min(w, h) * 0.22;
  ctx.save();
  ctx.strokeStyle = `${theme.accent}66`;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  const initials = item.title
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() || '')
    .join('');
  ctx.fillStyle = theme.accentSoft;
  ctx.font = `700 ${Math.round(r * 0.78)}px "Kanit", "Prompt", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(initials || 'BG', cx, cy + 1);
  ctx.restore();
}

interface CleanCardSlot {
  x: number;
  y: number;
  w: number;
  h: number;
  captionH: number;
  featured?: boolean;
}

// Guarantees spacious, non-overlapping 16:10-friendly horizontal cards with dedicated caption strip below image
function computeCleanCardSlots(
  count: number,
  layout: PosterLayoutId,
  areaX: number,
  areaY: number,
  areaW: number,
  areaH: number,
  gap: number
): CleanCardSlot[] {
  if (count <= 0) return [];
  const captionHBase = areaW > 1300 ? 74 : areaH > 1000 ? 78 : 66;
  const TARGET_IMG_RATIO = 16 / 10; // 1.6 horizontal cover ratio

  if (layout === 'showcase' && count >= 2) {
    const rest = count - 1;
    const subCols = areaW / areaH > 1.2 ? Math.min(rest, 4) : rest <= 2 ? rest : rest <= 4 ? 2 : 3;
    const subRows = Math.ceil(rest / subCols);
    const heroRatio = rest <= 3 ? 0.54 : 0.46;
    const heroH = Math.round(areaH * heroRatio);
    const subY = areaY + heroH + gap;
    const subH = areaH - heroH - gap;
    const cellW = (areaW - gap * (subCols - 1)) / subCols;
    const cellH = (subH - gap * (subRows - 1)) / subRows;
    const subCaptionH = Math.min(captionHBase, Math.max(48, Math.round(cellH * 0.3)));

    const slots: CleanCardSlot[] = [
      {
        x: areaX,
        y: areaY,
        w: areaW,
        h: heroH,
        captionH: Math.min(80, Math.round(heroH * 0.24)),
        featured: true,
      },
    ];
    for (let i = 0; i < rest; i++) {
      const r = Math.floor(i / subCols);
      const c = i % subCols;
      const inRow = r === subRows - 1 ? rest - r * subCols : subCols;
      const offset = inRow < subCols ? ((subCols - inRow) * (cellW + gap)) / 2 : 0;
      slots.push({
        x: areaX + offset + c * (cellW + gap),
        y: subY + r * (cellH + gap),
        w: cellW,
        h: cellH,
        captionH: subCaptionH,
      });
    }
    return slots;
  }

  if (layout === 'bento' && count >= 3) {
    if (areaW / areaH > 1.35) {
      // Wide 16:9 landscape Bento
      const leftW = Math.round(areaW * 0.42);
      const rightX = areaX + leftW + gap;
      const rightW = areaW - leftW - gap;
      const rest = count - 1;
      const cols = rest <= 2 ? 1 : rest <= 4 ? 2 : 3;
      const rows = Math.ceil(rest / cols);
      const cw = (rightW - gap * (cols - 1)) / cols;
      const ch = (areaH - gap * (rows - 1)) / rows;
      const subCaptionH = Math.min(68, Math.max(46, Math.round(ch * 0.28)));
      const slots: CleanCardSlot[] = [
        { x: areaX, y: areaY, w: leftW, h: areaH, captionH: 82, featured: true },
      ];
      for (let i = 0; i < rest; i++) {
        const r = Math.floor(i / cols);
        const c = i % cols;
        const inRow = r === rows - 1 ? rest - r * cols : cols;
        const spanW = inRow === 1 && cols > 1 ? rightW : cw;
        slots.push({
          x: rightX + (inRow === 1 && cols > 1 ? 0 : c * (cw + gap)),
          y: areaY + r * (ch + gap),
          w: spanW,
          h: ch,
          captionH: subCaptionH,
        });
      }
      return slots;
    }
    // Square / Portrait Bento: top row 2 featured cards, bottom row remainder
    const topH = Math.round(areaH * 0.42);
    const botH = areaH - topH - gap;
    const topLW = Math.round(areaW * 0.56);
    const topRW = areaW - topLW - gap;
    const rest = count - 2;
    const cols = rest <= 2 ? rest : rest <= 4 ? 2 : 3;
    const rows = Math.ceil(rest / cols);
    const cw = (areaW - gap * (cols - 1)) / cols;
    const ch = (botH - gap * (rows - 1)) / rows;
    const botCap = Math.min(68, Math.max(46, Math.round(ch * 0.3)));
    const slots: CleanCardSlot[] = [
      { x: areaX, y: areaY, w: topLW, h: topH, captionH: 74, featured: true },
      { x: areaX + topLW + gap, y: areaY, w: topRW, h: topH, captionH: 74 },
    ];
    for (let i = 0; i < rest; i++) {
      const r = Math.floor(i / cols);
      const c = i % cols;
      const inRow = r === rows - 1 ? rest - r * cols : cols;
      const offset = inRow < cols ? ((cols - inRow) * (cw + gap)) / 2 : 0;
      slots.push({
        x: areaX + offset + c * (cw + gap),
        y: areaY + topH + gap + r * (ch + gap),
        w: cw,
        h: ch,
        captionH: botCap,
      });
    }
    return slots;
  }

  // Clean symmetric 16:10 Grid (default!): 3×2 on 1:1 & 16:9, 2×3 on 4:5 & 9:16
  let cols = 3;
  if (count === 1) {
    cols = 1;
  } else if (count === 2) {
    cols = areaH / areaW > 1.3 ? 1 : 2;
  } else if (count <= 4) {
    cols = 2;
  } else if (areaH / areaW > 1.15) {
    // 4:5 or 9:16 portrait -> 2×3 feels spacious and readable
    cols = 2;
  } else {
    // 1:1 square or 16:9 landscape -> 3×2 matches horizontal 16:10 covers cleanly
    cols = count <= 6 ? 3 : count <= 9 ? 3 : 4;
  }

  const rows = Math.ceil(count / cols);
  const maxCellW = (areaW - gap * (cols - 1)) / cols;
  const maxCellH = (areaH - gap * (rows - 1)) / rows;

  // Enforce clean horizontal 16:10 image proportion + bottom caption strip
  const capH = Math.min(captionHBase, Math.max(46, Math.round(maxCellH * 0.28)));
  const naturalImgH = maxCellW / TARGET_IMG_RATIO;
  let cellW = maxCellW;
  let cellH = naturalImgH + capH;

  if (cellH > maxCellH) {
    cellH = maxCellH;
    const availImgH = Math.max(60, cellH - capH);
    // Keep image horizontal and avoid squeezing beyond ~2.1:1 or stretching tall
    cellW = Math.min(maxCellW, availImgH * 2.05);
  }

  const totalGridH = rows * cellH + gap * (rows - 1);
  const startY = areaY + (areaH - totalGridH) / 2;

  const slots: CleanCardSlot[] = [];
  for (let i = 0; i < count; i++) {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const inRow = r === rows - 1 ? count - r * cols : cols;
    const totalRowW = inRow * cellW + gap * (inRow - 1);
    const rowStartX = areaX + (areaW - totalRowW) / 2;
    slots.push({
      x: rowStartX + c * (cellW + gap),
      y: startY + r * (cellH + gap),
      w: cellW,
      h: cellH,
      captionH: capH,
    });
  }
  return slots;
}

async function renderCleanLuxuryPoster(
  canvas: HTMLCanvasElement,
  options: {
    projects: PosterProjectItem[];
    theme: PosterTheme;
    layout: PosterLayoutId;
    aspect: PosterAspectPreset;
    effects: PosterEffects;
    copy: CleanPosterCopy;
    totalDeduplicatedCount: number;
    pixelRatio?: number;
  }
): Promise<{ corsFailedTitles: string[] }> {
  const { aspect, theme, layout, effects, copy, totalDeduplicatedCount } = options;
  const selected = options.projects.filter((p) => p.selected);

  try {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
  } catch {
    // continue with fallback fonts
  }

  const ratio = options.pixelRatio && options.pixelRatio > 0 ? options.pixelRatio : 1;
  canvas.width = Math.round(aspect.width * ratio);
  canvas.height = Math.round(aspect.height * ratio);
  const ctx = canvas.getContext('2d');
  if (!ctx) return { corsFailedTitles: [] };
  if (ratio !== 1) ctx.scale(ratio, ratio);

  const W = aspect.width;
  const H = aspect.height;
  const isWide = W / H > 1.3;
  const isTall = H / W > 1.4;
  const rng = seededRng(202701 + theme.id.length * 97 + W);
  const fx = Math.max(0, Math.min(1, effects.intensity / 100));

  // Preload logo and selected cover images safely
  const [logoOut, ...imgOuts] = await Promise.all([
    loadImageSafe('./images/logo.png'),
    ...selected.map((p) => loadImageSafe(p.localCoverDataUrl || p.coverUrl)),
  ]);

  const corsFailedTitles: string[] = [];
  selected.forEach((p, idx) => {
    const used = p.localCoverDataUrl || p.coverUrl;
    if (used && imgOuts[idx]?.corsFailed) {
      corsFailedTitles.push(p.title);
    }
  });

  // 1. Calm Luxury Background
  const bg = ctx.createLinearGradient(0, 0, W * 0.25, H);
  bg.addColorStop(0, theme.bgTop);
  bg.addColorStop(0.55, theme.bgMid);
  bg.addColorStop(1, theme.bgBottom);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle corner/top radial ambient glow (keeps center dark & clean)
  const topAura = ctx.createRadialGradient(W * 0.5, 0, 10, W * 0.5, 0, Math.max(W, H) * 0.48);
  topAura.addColorStop(0, `${theme.accent}1f`);
  topAura.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = topAura;
  ctx.fillRect(0, 0, W, H);

  // 2. Corner-only Minimal Fireworks (20–35% opacity budget at default intensity)
  if (effects.fireworks && fx > 0) {
    const alpha = Math.min(0.45, 0.14 + fx * 0.42);
    const scale = Math.min(W, H) / 1080;
    const spots = [
      { x: 0.1, y: 0.11, r: 86 },
      { x: 0.9, y: 0.1, r: 92 },
      { x: 0.08, y: 0.9, r: 68 },
      { x: 0.92, y: 0.9, r: 72 },
    ];
    spots.forEach((sp, i) => {
      drawMinimalFirework(
        ctx,
        sp.x * W,
        sp.y * H,
        sp.r * scale,
        theme.fireworkColors[i % theme.fireworkColors.length],
        alpha
      );
    });
  }

  // 3. Soft Outer Snowflakes (restricted away from dense center cards)
  if (effects.snowflakes && fx > 0) {
    const count = Math.round(10 + fx * 28);
    for (let i = 0; i < count; i++) {
      let sx = rng() * W;
      let sy = rng() * H;
      // Push snowflakes mainly to outer frame perimeter so center stays clean
      if (sx > W * 0.16 && sx < W * 0.84 && sy > H * 0.24 && sy < H * 0.88) {
        sy = rng() < 0.5 ? rng() * H * 0.2 : H * 0.9 + rng() * H * 0.08;
      }
      ctx.save();
      ctx.globalAlpha = 0.12 + rng() * 0.24 * fx;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(sx, sy, (1.5 + rng() * 3) * (Math.min(W, H) / 1080), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // 4. Single Thin Hairline Gold Border (no double nested frame!)
  const borderInset = Math.round(Math.min(W, H) * 0.032);
  if (effects.goldGlowBorder) {
    ctx.save();
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 1.6;
    roundRect(ctx, borderInset, borderInset, W - borderInset * 2, H - borderInset * 2, 22);
    ctx.stroke();
    ctx.restore();
  }

  // 5. Optional Soft Garland Lights (OFF by default, never overlaps frame border)
  if (effects.garlandLights && fx > 0) {
    drawSubtleGarland(ctx, W, borderInset + 6, theme.garlandColors, fx);
  }

  // 6. Generous Breathing Room Metrics
  const padX = Math.round(W * (isWide ? 0.062 : 0.072));
  const padTop = Math.round(
    borderInset + (effects.garlandLights ? 52 : isWide ? 42 : isTall ? 72 : 48)
  );
  const padBottom = Math.round(borderInset + (isWide ? 24 : 30));

  // 7. Header Copy — Clean, Balanced 2-Line Structure
  const fScale = copy.fontScale || 1;
  let y = padTop;

  // Quiet unboxed eyebrow line (no gaudy bubble pill clutter)
  if (copy.eyebrow.trim()) {
    const ebSize = Math.round((isWide ? 19 : isTall ? 22 : 18) * fScale);
    ctx.save();
    ctx.font = `600 ${ebSize}px "JetBrains Mono", "Prompt", sans-serif`;
    ctx.fillStyle = theme.accentSoft;
    ctx.globalAlpha = 0.9;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(copy.eyebrow.trim().toUpperCase(), W / 2, y);
    ctx.restore();
    y += ebSize + (isWide ? 14 : 18);
  }

  // Line 1: Main festive greeting (large & crisp)
  if (copy.headlineTop.trim()) {
    const h1Size = Math.round((isWide ? 54 : isTall ? 64 : 52) * fScale);
    ctx.save();
    ctx.font = `800 ${h1Size}px "Kanit", "Prompt", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const g = ctx.createLinearGradient(W * 0.28, y, W * 0.72, y + h1Size);
    g.addColorStop(0, theme.textPrimary);
    g.addColorStop(0.5, theme.accentSoft);
    g.addColorStop(1, theme.textPrimary);
    ctx.fillStyle = g;
    ctx.fillText(truncateText(ctx, copy.headlineTop.trim(), W - padX * 2), W / 2, y);
    ctx.restore();
    y += Math.round(h1Size * 1.15);
  }

  // Line 2: Secondary brand headline (smaller, harmonious weight)
  if (copy.headlineBottom.trim()) {
    const h2Size = Math.round((isWide ? 31 : isTall ? 36 : 30) * fScale);
    ctx.save();
    ctx.font = `600 ${h2Size}px "Kanit", "Prompt", sans-serif`;
    ctx.fillStyle = theme.textPrimary;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(truncateText(ctx, copy.headlineBottom.trim(), W - padX * 2), W / 2, y);
    ctx.restore();
    y += Math.round(h2Size * 1.32);
  }

  // Quiet subtitle / New Year wish
  if (copy.subtitle.trim()) {
    const subSize = Math.round((isWide ? 20 : isTall ? 23 : 19) * fScale);
    ctx.save();
    ctx.font = `400 ${subSize}px "Prompt", sans-serif`;
    ctx.fillStyle = theme.textSecondary;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(truncateText(ctx, copy.subtitle.trim(), W - padX * 2), W / 2, y);
    ctx.restore();
    y += Math.round(subSize * 1.48);
  }

  // Stats line (auto-synced with deduplicated counts)
  if (copy.showStats && copy.statsTemplate.trim()) {
    const stats = copy.statsTemplate
      .replace(/\{count\}/g, String(selected.length))
      .replace(/\{total\}/g, String(totalDeduplicatedCount));
    const stSize = Math.round((isWide ? 17 : isTall ? 19 : 16) * fScale);
    ctx.save();
    ctx.font = `500 ${stSize}px "Prompt", sans-serif`;
    ctx.fillStyle = theme.accentSoft;
    ctx.globalAlpha = 0.88;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(truncateText(ctx, stats, W - padX * 2), W / 2, y);
    ctx.restore();
    y += stSize + (isWide ? 20 : 26);
  }

  // Subtle single hairline divider
  ctx.save();
  const half = Math.min(W * 0.24, 240);
  const dGrad = ctx.createLinearGradient(W / 2 - half, y, W / 2 + half, y);
  dGrad.addColorStop(0, 'rgba(255,255,255,0)');
  dGrad.addColorStop(0.5, theme.cardBorder);
  dGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.strokeStyle = dGrad;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(W / 2 - half, y);
  ctx.lineTo(W / 2 + half, y);
  ctx.stroke();
  drawFourPointStar(ctx, W / 2, y, 6, theme.accentSoft, 0.72);
  ctx.restore();
  y += isWide ? 26 : 34;

  // 8. Footer Reservation & Card Grid Bounds
  const footerH = isWide ? 60 : 68;
  const gridX = padX;
  const gridY = y;
  const gridW = W - padX * 2;
  const gridH = Math.max(180, H - padBottom - footerH - gridY - 14);
  const gap = Math.round(isWide ? 28 : selected.length <= 6 ? 26 : 18);

  if (selected.length === 0) {
    ctx.save();
    ctx.strokeStyle = theme.cardBorder;
    ctx.setLineDash([8, 8]);
    ctx.lineWidth = 1.5;
    roundRect(ctx, gridX, gridY, gridW, gridH, 16);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = theme.textSecondary;
    ctx.font = '500 24px "Kanit", "Prompt", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('กรุณาเลือกโปรเจกต์อย่างน้อย 1 เกมจากแผงด้านซ้าย', W / 2, gridY + gridH / 2);
    ctx.restore();
  } else {
    const slots = computeCleanCardSlots(selected.length, layout, gridX, gridY, gridW, gridH, gap);

    selected.forEach((item, idx) => {
      const slot = slots[idx];
      if (!slot) return;
      const cardR = 14;
      const imgH = Math.max(54, slot.h - slot.captionH);
      const outcome = imgOuts[idx];

      // Flat luxury single-elevation card container
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.34)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 8;
      ctx.fillStyle = theme.cardBg;
      roundRect(ctx, slot.x, slot.y, slot.w, slot.h, cardR);
      ctx.fill();
      ctx.restore();

      // Clip card contents cleanly
      ctx.save();
      roundRect(ctx, slot.x, slot.y, slot.w, slot.h, cardR);
      ctx.clip();

      // Zone A: Clean Image Cover (top zone, never covered by title or left badges!)
      if (outcome?.img) {
        drawImgCover(ctx, outcome.img, slot.x, slot.y, slot.w, imgH);
      } else {
        drawCardFallback(ctx, item, slot.x, slot.y, slot.w, imgH, theme, idx);
      }

      // Single clean badge in TOP-RIGHT corner ONLY (e.g. version)
      if (copy.showCornerBadge && item.version.trim()) {
        const badgeText = item.version.trim();
        const bFs = slot.w < 260 ? 11 : slot.featured ? 15 : 13;
        ctx.font = `700 ${bFs}px "JetBrains Mono", "Prompt", sans-serif`;
        const bPadX = 10;
        const bw = Math.min(slot.w - 20, ctx.measureText(badgeText).width + bPadX * 2);
        const bh = bFs + 10;
        const bx = slot.x + slot.w - 12 - bw;
        const by = slot.y + 12;

        ctx.fillStyle = 'rgba(5, 10, 20, 0.78)';
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.lineWidth = 1;
        roundRect(ctx, bx, by, bw, bh, 8);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#F8FAFC';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(truncateText(ctx, badgeText, bw - 10), bx + bw / 2, by + bh / 2 + 0.5);
      }

      // Crisp 1px divider between image zone and bottom caption zone
      const capY = slot.y + imgH;
      ctx.fillStyle = theme.cardBg;
      ctx.fillRect(slot.x, capY, slot.w, slot.captionH);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(slot.x, capY);
      ctx.lineTo(slot.x + slot.w, capY);
      ctx.stroke();

      // Zone B: Dedicated Bottom Text Strip (ZERO OVERLAP with image or badges!)
      const txPad = slot.w < 260 ? 12 : slot.featured ? 20 : 16;
      const maxTW = slot.w - txPad * 2;
      const titleFs = slot.w < 260 ? 15 : slot.featured ? 25 : isWide ? 21 : 19;
      const metaFs = slot.w < 260 ? 11 : slot.featured ? 15 : 13;

      const hasMetaLine =
        copy.showCardMeta && (item.tag.trim() || (copy.showCardStatusText && item.status.trim()));

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';

      if (hasMetaLine) {
        const titleCenterY = capY + slot.captionH * 0.37;
        const metaCenterY = capY + slot.captionH * 0.72;

        ctx.font = `700 ${titleFs}px "Kanit", "Prompt", sans-serif`;
        ctx.fillStyle = theme.textPrimary;
        ctx.fillText(truncateText(ctx, item.title, maxTW), slot.x + txPad, titleCenterY);

        const parts: string[] = [];
        if (item.tag.trim()) parts.push(item.tag.trim());
        if (copy.showCardStatusText && item.status.trim()) parts.push(item.status.trim());
        const metaText = parts.join('  ·  ');

        ctx.font = `400 ${metaFs}px "Prompt", sans-serif`;
        ctx.fillStyle = theme.textSecondary;
        ctx.fillText(truncateText(ctx, metaText, maxTW), slot.x + txPad, metaCenterY);
      } else {
        ctx.font = `700 ${titleFs}px "Kanit", "Prompt", sans-serif`;
        ctx.fillStyle = theme.textPrimary;
        ctx.fillText(truncateText(ctx, item.title, maxTW), slot.x + txPad, capY + slot.captionH / 2);
      }

      ctx.restore();

      // Subtle card hairline border
      ctx.save();
      ctx.strokeStyle = slot.featured ? theme.border : 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = slot.featured ? 1.8 : 1.1;
      roundRect(ctx, slot.x, slot.y, slot.w, slot.h, cardR);
      ctx.stroke();
      ctx.restore();
    });
  }

  // 9. Very Subtle Perimeter Sparkles (20–35% opacity budget at default)
  if (effects.sparkles && fx > 0) {
    const spCount = Math.round(8 + fx * 18);
    for (let i = 0; i < spCount; i++) {
      const px = rng() * W;
      const py = rng() < 0.5 ? rng() * Math.max(120, H * 0.16) : H - rng() * Math.max(100, H * 0.14);
      const col = theme.confettiColors[i % theme.confettiColors.length];
      drawFourPointStar(
        ctx,
        px,
        py,
        (4 + rng() * 7) * (Math.min(W, H) / 1080),
        col,
        Math.min(0.42, 0.14 + fx * 0.36)
      );
    }
  }

  // 10. Clean Minimal Footer Branding
  const fLineY = H - padBottom - footerH + 6;
  const fCenterY = fLineY + footerH / 2;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padX, fLineY);
  ctx.lineTo(W - padX, fLineY);
  ctx.stroke();

  const logoSize = isWide ? 36 : 40;
  let brandX = padX;
  if (logoOut?.img) {
    ctx.save();
    roundRect(ctx, padX, fCenterY - logoSize / 2, logoSize, logoSize, 10);
    ctx.clip();
    drawImgCover(ctx, logoOut.img, padX, fCenterY - logoSize / 2, logoSize, logoSize);
    ctx.restore();
    brandX = padX + logoSize + 12;
  }

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = theme.textPrimary;
  ctx.font = `600 ${isWide ? 21 : 22}px "Kanit", "Prompt", sans-serif`;
  ctx.fillText(copy.brandName.trim() || 'Ben Translator • Thai Mod Hub', brandX, fCenterY);

  if (copy.brandUrl.trim()) {
    ctx.textAlign = 'right';
    ctx.fillStyle = theme.accentSoft;
    ctx.font = `500 ${isWide ? 18 : 19}px "JetBrains Mono", "Prompt", sans-serif`;
    ctx.fillText(copy.brandUrl.trim(), W - padX, fCenterY);
  }
  ctx.restore();

  return { corsFailedTitles };
}

// ---------- Main Studio Component ----------

export function NewYearPosterStudio() {
  const {
    currentUser,
    projects: firebaseProjects,
    catalogGames,
    evalGames,
    loginGateOpen,
  } = useApp();

  const isAdmin = isVerifiedVoteAdmin(currentUser);
  const previewBypass = useMemo(() => canBypassAdminForPreview(), []);
  const canAccessStudio = isAdmin || previewBypass;

  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<StudioTab>('projects');
  const [themeId, setThemeId] = useState<PosterThemeId>('midnight_gold');
  const [layout, setLayout] = useState<PosterLayoutId>('grid');
  const [aspectId, setAspectId] = useState<PosterAspectId>('1:1');
  const [effects, setEffects] = useState<PosterEffects>(DEFAULT_EFFECTS);
  const [copy, setCopy] = useState<CleanPosterCopy>(DEFAULT_COPY);
  const [zoom, setZoom] = useState<number>(0); // 0 = auto-fit
  const [ultraHd, setUltraHd] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [corsFailedTitles, setCorsFailedTitles] = useState<string[]>([]);
  const [exportStatus, setExportStatus] = useState<ExportStatus>({ kind: 'idle', message: '' });
  const [previewRendering, setPreviewRendering] = useState(false);

  const [items, setItems] = useState<PosterProjectItem[]>(() =>
    deduplicateAndSelectFeatured(
      buildMergedPosterProjects({
        catalogGames: [],
        firebaseProjects: [],
        evalGames: [],
      })
    )
  );

  const hydratedKeysRef = useRef<Set<string>>(new Set());
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadTargetIdRef = useRef<string | null>(null);
  const statusTimerRef = useRef<number | null>(null);

  // Merge live data read-only and deduplicate automatically without wiping user edits/order
  useEffect(() => {
    const deduped = deduplicateAndSelectFeatured(
      buildMergedPosterProjects({
        catalogGames,
        firebaseProjects,
        evalGames,
      })
    );
    setItems((prev) => {
      if (prev.length === 0) return deduped;
      const existingByKey = new Map(
        prev.map((p) => [normalizeDedupeKey(p.title || p.id), p])
      );
      const next = prev.map((existing) => {
        const key = normalizeDedupeKey(existing.title || existing.id);
        const fresh = deduped.find((m) => normalizeDedupeKey(m.title || m.id) === key);
        if (!fresh) return existing;
        if (
          !existing.coverUrl &&
          fresh.coverUrl &&
          !hydratedKeysRef.current.has(`cover:${key}`)
        ) {
          hydratedKeysRef.current.add(`cover:${key}`);
          return { ...existing, coverUrl: fresh.coverUrl, sourceLabel: fresh.sourceLabel };
        }
        return existing;
      });
      for (const m of deduped) {
        const key = normalizeDedupeKey(m.title || m.id);
        if (!existingByKey.has(key) && !hydratedKeysRef.current.has(`added:${key}`)) {
          hydratedKeysRef.current.add(`added:${key}`);
          // Newly discovered live items start unchecked so default stays clean at 6 games
          next.push({ ...m, selected: false });
        }
      }
      return next;
    });
  }, [catalogGames, firebaseProjects, evalGames]);

  const activeTheme = useMemo(
    () => POSTER_THEMES.find((t) => t.id === themeId) || POSTER_THEMES[0],
    [themeId]
  );

  const activeAspect = useMemo(
    () => POSTER_ASPECT_PRESETS.find((a) => a.id === aspectId) || POSTER_ASPECT_PRESETS[0],
    [aspectId]
  );

  const selectedCount = useMemo(() => items.filter((i) => i.selected).length, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return items.map((item, idx) => ({ item, idx }));
    return items
      .map((item, idx) => ({ item, idx }))
      .filter(
        ({ item }) =>
          item.title.toLowerCase().includes(q) ||
          item.tag.toLowerCase().includes(q) ||
          item.status.toLowerCase().includes(q)
      );
  }, [items, searchQuery]);

  const showTimedStatus = useCallback((kind: ExportStatus['kind'], message: string, ms = 3600) => {
    if (statusTimerRef.current) {
      window.clearTimeout(statusTimerRef.current);
      statusTimerRef.current = null;
    }
    setExportStatus({ kind, message });
    if (ms > 0) {
      statusTimerRef.current = window.setTimeout(() => {
        setExportStatus({ kind: 'idle', message: '' });
      }, ms);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (statusTimerRef.current) window.clearTimeout(statusTimerRef.current);
    };
  }, []);

  // Immediately close Studio if admin permission is lost
  useEffect(() => {
    if (!canAccessStudio && open) setOpen(false);
  }, [canAccessStudio, open]);

  // Live preview render
  useEffect(() => {
    if (!open || !canAccessStudio) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const canvas = previewCanvasRef.current;
      if (!canvas) return;
      setPreviewRendering(true);
      try {
        const result = await renderCleanLuxuryPoster(canvas, {
          projects: items,
          theme: activeTheme,
          layout,
          aspect: activeAspect,
          effects,
          copy,
          totalDeduplicatedCount: items.length,
        });
        if (!cancelled) setCorsFailedTitles(result.corsFailedTitles);
      } catch {
        // fail silently in UI preview
      } finally {
        if (!cancelled) setPreviewRendering(false);
      }
    }, 60);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, canAccessStudio, items, activeTheme, layout, activeAspect, effects, copy]);

  // Lock background scroll and listen for Escape
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const toggleItemSelected = (id: string) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, selected: !it.selected } : it)));
  };

  const selectFeatured6 = () => {
    setItems((prev) =>
      prev.map((it) => {
        const key = normalizeDedupeKey(it.title || it.id);
        return { ...it, selected: FEATURED_PRIORITY_KEYS.includes(key) };
      })
    );
  };

  const selectAllItems = () => {
    setItems((prev) => prev.map((it) => ({ ...it, selected: true })));
  };

  const clearAllItems = () => {
    setItems((prev) => prev.map((it) => ({ ...it, selected: false })));
  };

  const moveItem = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= items.length || fromIdx === toIdx) return;
    setItems((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
  };

  const updateItemField = (
    id: string,
    field: 'title' | 'version' | 'status' | 'tag',
    value: string
  ) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, [field]: value } : it)));
  };

  const triggerCoverUpload = (id: string) => {
    uploadTargetIdRef.current = id;
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleCoverFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetId = uploadTargetIdRef.current;
    if (!file || !targetId) return;
    if (!file.type.startsWith('image/')) {
      showTimedStatus('error', 'กรุณาเลือกไฟล์รูปภาพ (JPG, PNG, WebP)', 4000);
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      showTimedStatus('error', 'ไฟล์รูปมีขนาดใหญ่เกิน 12 MB', 4000);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      posterImgCache.delete(dataUrl);
      setItems((prev) =>
        prev.map((it) =>
          it.id === targetId ? { ...it, localCoverDataUrl: dataUrl, corsFailed: false } : it
        )
      );
      showTimedStatus('success', 'อัปโหลดรูปปกแทนเรียบร้อยแล้ว', 2400);
    };
    reader.readAsDataURL(file);
  };

  const clearLocalCover = (id: string) => {
    setItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, localCoverDataUrl: undefined } : it))
    );
  };

  const handleResetAll = () => {
    setThemeId('midnight_gold');
    setLayout('grid');
    setAspectId('1:1');
    setEffects(DEFAULT_EFFECTS);
    setCopy(DEFAULT_COPY);
    setUltraHd(false);
    setZoom(0);
    selectFeatured6();
    showTimedStatus('success', 'คืนค่าเริ่มต้นแบบมินิมอลเรียบร้อยแล้ว', 2400);
  };

  const renderExportBlob = async (): Promise<{ blob: Blob; filename: string; failed: string[] }> => {
    const exportCanvas = document.createElement('canvas');
    const scale = ultraHd ? 2 : 1;
    const result = await renderCleanLuxuryPoster(exportCanvas, {
      projects: items,
      theme: activeTheme,
      layout,
      aspect: activeAspect,
      effects,
      copy,
      totalDeduplicatedCount: items.length,
      pixelRatio: scale,
    });

    const blob = await new Promise<Blob>((resolve, reject) => {
      try {
        exportCanvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('toBlob_failed'))),
          'image/png',
          1
        );
      } catch (err) {
        reject(err);
      }
    });

    const filename = `BGT-NewYear2027-${activeAspect.width * scale}x${activeAspect.height * scale}.png`;
    return { blob, filename, failed: result.corsFailedTitles };
  };

  const handleDownloadPng = async () => {
    setExportStatus({ kind: 'working', message: 'กำลังเรนเดอร์ภาพ...' });
    try {
      const { blob, filename, failed } = await renderExportBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);

      showTimedStatus(
        'success',
        failed.length > 0
          ? `บันทึกภาพเรียบร้อยแล้ว (มี ${failed.length} เกมติด CORS ใช้ภาพสำรองแทน)`
          : `บันทึกภาพเรียบร้อยแล้ว (${filename})`,
        4500
      );
    } catch {
      showTimedStatus('error', 'ไม่สามารถบันทึกภาพได้ ลองอัปโหลดรูปปกจากเครื่องแทนลิงก์ภายนอก', 5000);
    }
  };

  const handleCopyClipboard = async () => {
    if (
      typeof navigator === 'undefined' ||
      !navigator.clipboard ||
      typeof ClipboardItem === 'undefined'
    ) {
      showTimedStatus('error', 'เบราว์เซอร์นี้ไม่รองรับการคัดลอกรูปภาพลงคลิปบอร์ด', 3800);
      return;
    }
    setExportStatus({ kind: 'working', message: 'กำลังเตรียมรูปภาพ...' });
    try {
      const { blob } = await renderExportBlob();
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      showTimedStatus('success', 'คัดลอกลงคลิปบอร์ดเรียบร้อยแล้ว', 3400);
    } catch {
      showTimedStatus('error', 'คัดลอกไม่สำเร็จ กรุณาใช้ปุ่มบันทึกภาพ PNG แทน', 4000);
    }
  };

  const canvasDisplayStyle = useMemo<React.CSSProperties>(() => {
    if (zoom <= 0) {
      return {
        maxWidth: '100%',
        maxHeight: 'calc(100vh - 180px)',
        width: 'auto',
        height: 'auto',
      };
    }
    return {
      width: `${Math.round(activeAspect.width * zoom)}px`,
      height: `${Math.round(activeAspect.height * zoom)}px`,
      maxWidth: 'none',
    };
  }, [zoom, activeAspect]);

  const triggerPosClass = loginGateOpen
    ? 'bottom-5 right-5 z-[95]'
    : 'bottom-[88px] right-4 sm:bottom-[178px] sm:right-5 z-40';

  if (!canAccessStudio) return null;

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="hidden"
        onChange={handleCoverFileChange}
      />

      {/* Single temporary launcher button (Admin only on production, bypass on AI Studio preview) */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          title="เปิด BGT New Year Poster Studio (เครื่องมือชั่วคราว)"
          className={`fixed ${triggerPosClass} inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-slate-950 font-display font-bold text-xs sm:text-sm shadow-xl shadow-amber-950/35 border border-amber-200/80 hover:scale-[1.03] active:scale-[0.97] transition-transform cursor-pointer whitespace-nowrap`}
        >
          <span aria-hidden="true">🎉</span>
          <span>สร้างภาพปีใหม่ 2027</span>
        </button>
      )}

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="BGT New Year Poster Studio"
          className="fixed inset-0 z-[120] bg-slate-950 text-slate-100 flex flex-col overflow-hidden"
        >
          {/* Header */}
          <header className="shrink-0 h-16 px-4 sm:px-6 border-b border-slate-800 bg-slate-900/95 flex items-center justify-between gap-4">
            <div className="min-w-0 flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-amber-500/10 border border-amber-400/35 flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4 text-amber-300" />
              </div>
              <div className="min-w-0">
                <h1 className="font-display font-bold text-sm sm:text-base text-white truncate">
                  BGT New Year Poster Studio
                </h1>
                <p className="text-[11px] text-slate-400 truncate font-num">
                  ปีใหม่ 2570 · {activeAspect.width} × {activeAspect.height} px · เลือก {selectedCount}/{items.length} เกม (กรองซ้ำแล้ว)
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyClipboard}
                disabled={exportStatus.kind === 'working'}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                <ClipboardCopy className="w-3.5 h-3.5" />
                <span>คัดลอกภาพ</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadPng}
                disabled={exportStatus.kind === 'working'}
                className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold transition-all active:scale-[0.98] cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                <span className="hidden sm:inline">บันทึกภาพ PNG ความละเอียดสูง</span>
                <span className="sm:hidden">บันทึก PNG</span>
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="ปิดสตูดิโอ"
                className="p-2 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </header>

          {/* Body: 2-Pane Responsive Studio */}
          <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
            {/* Left Control Panel */}
            <aside className="w-full lg:w-[430px] xl:w-[460px] shrink-0 border-b lg:border-b-0 lg:border-r border-slate-800 bg-slate-900 flex flex-col max-h-[45vh] lg:max-h-none min-h-0">
              <div className="shrink-0 p-2.5 border-b border-slate-800 grid grid-cols-3 gap-1.5 bg-slate-950/40">
                <button
                  type="button"
                  onClick={() => setActiveTab('projects')}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                    activeTab === 'projects'
                      ? 'bg-slate-800 text-amber-300 border border-amber-400/35'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>โปรเจกต์ ({selectedCount})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('theme')}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                    activeTab === 'theme'
                      ? 'bg-slate-800 text-amber-300 border border-amber-400/35'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  <Palette className="w-3.5 h-3.5" />
                  <span>ธีม & เอฟเฟกต์</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('copy')}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                    activeTab === 'copy'
                      ? 'bg-slate-800 text-amber-300 border border-amber-400/35'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  <Type className="w-3.5 h-3.5" />
                  <span>ข้อความ & ขนาด</span>
                </button>
              </div>

              <div className="flex-1 overflow-y-auto bgt-scroll p-4 space-y-4">
                {activeTab === 'projects' && (
                  <>
                    <div className="space-y-2.5">
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="ค้นหาชื่อเกม / แนวเกม / สถานะ..."
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={selectFeatured6}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-amber-400/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-200 font-medium cursor-pointer"
                          >
                            <span>6 เกมเด่น</span>
                          </button>
                          <button
                            type="button"
                            onClick={selectAllItems}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium cursor-pointer"
                          >
                            <CheckSquare className="w-3.5 h-3.5 text-emerald-400" />
                            <span>ทั้งหมด</span>
                          </button>
                          <button
                            type="button"
                            onClick={clearAllItems}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium cursor-pointer"
                          >
                            <Square className="w-3.5 h-3.5" />
                            <span>ล้าง</span>
                          </button>
                        </div>
                        <span className="text-slate-400 font-num">
                          {selectedCount}/{items.length} เกม
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400">
                        กรองเกมซ้ำอัตโนมัติแล้ว · ลากหรือกดลูกศรเพื่อเรียงลำดับ · การแก้ไขไม่กระทบฐานข้อมูลจริง
                      </p>
                    </div>

                    <div className="space-y-2">
                      {filteredItems.map(({ item, idx }) => {
                        const isCors = corsFailedTitles.includes(item.title);
                        const isEditing = editingId === item.id;
                        const activeSrc = item.localCoverDataUrl || item.coverUrl;
                        return (
                          <div
                            key={item.id}
                            draggable={!searchQuery.trim()}
                            onDragStart={() => setDragIndex(idx)}
                            onDragOver={(e) => {
                              e.preventDefault();
                              if (dragIndex !== null && dragIndex !== idx) setDragOverIndex(idx);
                            }}
                            onDragLeave={() => setDragOverIndex((v) => (v === idx ? null : v))}
                            onDrop={(e) => {
                              e.preventDefault();
                              if (dragIndex !== null) moveItem(dragIndex, idx);
                              setDragIndex(null);
                              setDragOverIndex(null);
                            }}
                            onDragEnd={() => {
                              setDragIndex(null);
                              setDragOverIndex(null);
                            }}
                            className={`rounded-xl border p-2.5 transition-colors ${
                              dragOverIndex === idx
                                ? 'border-amber-400 bg-amber-500/10'
                                : item.selected
                                  ? 'border-slate-700 bg-slate-800/75'
                                  : 'border-slate-800 bg-slate-950/45 opacity-75'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              {!searchQuery.trim() && (
                                <span
                                  title="ลากเพื่อสลับลำดับ"
                                  className="text-slate-500 hover:text-slate-300 cursor-grab shrink-0"
                                >
                                  <GripVertical className="w-4 h-4" />
                                </span>
                              )}

                              <button
                                type="button"
                                onClick={() => toggleItemSelected(item.id)}
                                aria-label={item.selected ? 'นำออกจากโปสเตอร์' : 'เลือกขึ้นโปสเตอร์'}
                                className="shrink-0 text-amber-400 hover:text-amber-300 cursor-pointer"
                              >
                                {item.selected ? (
                                  <CheckSquare className="w-4 h-4" />
                                ) : (
                                  <Square className="w-4 h-4 text-slate-500" />
                                )}
                              </button>

                              <div className="w-16 aspect-[16/10] rounded-md overflow-hidden bg-slate-950 border border-slate-700 shrink-0 flex items-center justify-center">
                                {activeSrc ? (
                                  <img
                                    src={activeSrc}
                                    alt={item.title}
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover object-center"
                                  />
                                ) : (
                                  <span className="text-[9px] font-bold text-slate-500">NO IMG</span>
                                )}
                              </div>

                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-semibold text-white truncate">
                                  {item.title}
                                </div>
                                <div className="text-[11px] text-slate-400 truncate">
                                  {item.version} · {item.tag}
                                  {isCors && (
                                    <span className="text-rose-400 font-semibold"> · CORS</span>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center gap-0.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => moveItem(idx, idx - 1)}
                                  disabled={idx === 0}
                                  aria-label="เลื่อนขึ้น"
                                  className="p-1 rounded hover:bg-slate-700 text-slate-400 hover:text-white disabled:opacity-25 cursor-pointer"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => moveItem(idx, idx + 1)}
                                  disabled={idx === items.length - 1}
                                  aria-label="เลื่อนลง"
                                  className="p-1 rounded hover:bg-slate-700 text-slate-400 hover:text-white disabled:opacity-25 cursor-pointer"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => triggerCoverUpload(item.id)}
                                  title="อัปโหลดรูปปกจากเครื่อง"
                                  className="p-1 rounded hover:bg-slate-700 text-sky-400 hover:text-sky-300 cursor-pointer"
                                >
                                  <ImagePlus className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingId(isEditing ? null : item.id)}
                                  title="แก้ไขข้อความชั่วคราว"
                                  className={`p-1 rounded cursor-pointer ${
                                    isEditing
                                      ? 'bg-amber-400/20 text-amber-300'
                                      : 'hover:bg-slate-700 text-slate-400 hover:text-white'
                                  }`}
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            {isEditing && (
                              <div className="mt-2.5 pt-2.5 border-t border-slate-700/80 grid grid-cols-2 gap-2 text-xs">
                                <div className="col-span-2">
                                  <label className="block text-[10px] text-slate-400 mb-1">ชื่อเกม</label>
                                  <input
                                    type="text"
                                    value={item.title}
                                    onChange={(e) => updateItemField(item.id, 'title', e.target.value)}
                                    className="w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white focus:outline-none focus:border-amber-400"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[10px] text-slate-400 mb-1">
                                    ป้ายมุมขวาบน (เวอร์ชัน)
                                  </label>
                                  <input
                                    type="text"
                                    value={item.version}
                                    onChange={(e) => updateItemField(item.id, 'version', e.target.value)}
                                    className="w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white focus:outline-none focus:border-amber-400"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[10px] text-slate-400 mb-1">แนวเกม</label>
                                  <input
                                    type="text"
                                    value={item.tag}
                                    onChange={(e) => updateItemField(item.id, 'tag', e.target.value)}
                                    className="w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white focus:outline-none focus:border-amber-400"
                                  />
                                </div>
                                <div className="col-span-2">
                                  <label className="block text-[10px] text-slate-400 mb-1">สถานะ</label>
                                  <input
                                    type="text"
                                    value={item.status}
                                    onChange={(e) => updateItemField(item.id, 'status', e.target.value)}
                                    className="w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white focus:outline-none focus:border-amber-400"
                                  />
                                </div>
                                <div className="col-span-2 flex items-center justify-between gap-2 pt-1">
                                  <button
                                    type="button"
                                    onClick={() => triggerCoverUpload(item.id)}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-sky-500/15 border border-sky-400/35 text-sky-300 hover:bg-sky-500/25 cursor-pointer"
                                  >
                                    <ImagePlus className="w-3.5 h-3.5" />
                                    <span>อัปโหลดรูปปกจากเครื่อง</span>
                                  </button>
                                  {item.localCoverDataUrl && (
                                    <button
                                      type="button"
                                      onClick={() => clearLocalCover(item.id)}
                                      className="text-[11px] text-slate-400 hover:text-rose-300 cursor-pointer"
                                    >
                                      คืนค่ารูปเดิม
                                    </button>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}

                {activeTab === 'theme' && (
                  <div className="space-y-5">
                    <section className="space-y-2.5">
                      <h2 className="text-xs font-bold text-slate-200">ธีมฉลองปีใหม่ 2027</h2>
                      <div className="grid grid-cols-1 gap-2">
                        {POSTER_THEMES.map((t) => {
                          const active = t.id === themeId;
                          return (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => setThemeId(t.id)}
                              className={`w-full text-left rounded-xl border p-3 flex items-center justify-between gap-3 cursor-pointer ${
                                active
                                  ? 'border-amber-400 bg-amber-400/10'
                                  : 'border-slate-800 bg-slate-950/60 hover:border-slate-600'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-white flex items-center gap-1.5">
                                  <span>{t.name}</span>
                                  {active && <Check className="w-3.5 h-3.5 text-amber-400" />}
                                </div>
                                <div className="text-[11px] text-slate-400 mt-0.5">{t.subtitle}</div>
                              </div>
                              <div className="flex items-center -space-x-1 shrink-0">
                                {t.swatch.map((col, i) => (
                                  <span
                                    key={i}
                                    style={{ backgroundColor: col }}
                                    className="w-5 h-5 rounded-full border border-white/25"
                                  />
                                ))}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </section>

                    <section className="space-y-2.5">
                      <h2 className="text-xs font-bold text-slate-200">เลย์เอาต์การ์ดเกม</h2>
                      <div className="grid grid-cols-3 gap-2">
                        {LAYOUT_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setLayout(opt.id)}
                            className={`rounded-xl border p-2.5 text-left cursor-pointer ${
                              layout === opt.id
                                ? 'border-amber-400 bg-amber-400/10 text-amber-200'
                                : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-600'
                            }`}
                          >
                            <div className="text-xs font-bold truncate">{opt.label}</div>
                            <div className="text-[10px] text-slate-400 mt-0.5 leading-snug">
                              {opt.desc}
                            </div>
                          </button>
                        ))}
                      </div>
                    </section>

                    <section className="space-y-2.5">
                      <h2 className="text-xs font-bold text-slate-200">ขนาดภาพสำหรับโพสต์ลงเพจ</h2>
                      <div className="grid grid-cols-2 gap-2">
                        {POSTER_ASPECT_PRESETS.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => {
                              setAspectId(preset.id);
                              setZoom(0);
                            }}
                            className={`rounded-xl border p-2.5 text-left cursor-pointer ${
                              aspectId === preset.id
                                ? 'border-amber-400 bg-amber-400/10 text-amber-200'
                                : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-600'
                            }`}
                          >
                            <div className="text-xs font-bold">{preset.label}</div>
                            <div className="text-[10px] text-slate-400 mt-0.5 font-num">
                              {preset.desc}
                            </div>
                          </button>
                        ))}
                      </div>
                    </section>

                    <section className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h2 className="text-xs font-bold text-slate-200">เอฟเฟกต์ตกแต่ง (มินิมอล)</h2>
                        <span className="text-[11px] font-num text-amber-300">
                          ความเข้ม {effects.intensity}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={4}
                        value={effects.intensity}
                        onChange={(e) =>
                          setEffects((p) => ({ ...p, intensity: Number(e.target.value) }))
                        }
                        className="w-full accent-amber-400 cursor-pointer"
                      />
                      <div className="space-y-1.5">
                        {(
                          [
                            ['fireworks', 'พลุมุมขอบบางเบา (Fireworks)'],
                            ['snowflakes', 'เกล็ดหิมะขอบนอก (Snowflakes)'],
                            ['sparkles', 'ประกายดาวบางเบา (Sparkles)'],
                            ['goldGlowBorder', 'เส้นกรอบทองบางชั้นเดียว (Single Gold Frame)'],
                            ['garlandLights', 'แถบไฟเทศกาลด้านบนแบบจาง (Garland Lights)'],
                          ] as const
                        ).map(([k, label]) => (
                          <label
                            key={k}
                            className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs text-slate-200 cursor-pointer hover:border-slate-700"
                          >
                            <span>{label}</span>
                            <input
                              type="checkbox"
                              checked={effects[k]}
                              onChange={(e) =>
                                setEffects((p) => ({ ...p, [k]: e.target.checked }))
                              }
                              className="w-4 h-4 accent-amber-400 cursor-pointer"
                            />
                          </label>
                        ))}
                      </div>
                    </section>
                  </div>
                )}

                {activeTab === 'copy' && (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                        ป้ายหัวข้อเล็ก (Eyebrow)
                      </label>
                      <input
                        type="text"
                        value={copy.eyebrow}
                        onChange={(e) => setCopy((p) => ({ ...p, eyebrow: e.target.value }))}
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                        หัวข้อหลัก — บรรทัดบน (ตัวใหญ่เด่น)
                      </label>
                      <input
                        type="text"
                        value={copy.headlineTop}
                        onChange={(e) => setCopy((p) => ({ ...p, headlineTop: e.target.value }))}
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                        หัวข้อหลัก — บรรทัดล่าง (ขนาดรอง)
                      </label>
                      <input
                        type="text"
                        value={copy.headlineBottom}
                        onChange={(e) => setCopy((p) => ({ ...p, headlineBottom: e.target.value }))}
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                        คำบรรยาย / คำอวยพร
                      </label>
                      <textarea
                        rows={2}
                        value={copy.subtitle}
                        onChange={(e) => setCopy((p) => ({ ...p, subtitle: e.target.value }))}
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400 resize-none"
                      />
                    </div>

                    <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                      <label className="flex items-center justify-between text-xs font-semibold text-slate-200 cursor-pointer">
                        <span>แสดงแถบสรุปสถิติ</span>
                        <input
                          type="checkbox"
                          checked={copy.showStats}
                          onChange={(e) => setCopy((p) => ({ ...p, showStats: e.target.checked }))}
                          className="w-4 h-4 accent-amber-400 cursor-pointer"
                        />
                      </label>
                      <input
                        type="text"
                        value={copy.statsTemplate}
                        onChange={(e) => setCopy((p) => ({ ...p, statsTemplate: e.target.value }))}
                        className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                      />
                      <p className="text-[10px] text-slate-400">
                        ใช้ <code className="text-amber-300">{'{count}'}</code> = จำนวนเกมที่เลือก,{' '}
                        <code className="text-amber-300">{'{total}'}</code> = จำนวนทั้งหมดหลังกรองซ้ำ
                      </p>
                    </div>

                    <div className="grid grid-cols-1 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                          ชื่อท้ายภาพ (Branding)
                        </label>
                        <input
                          type="text"
                          value={copy.brandName}
                          onChange={(e) => setCopy((p) => ({ ...p, brandName: e.target.value }))}
                          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                          ลิงก์เพจ / เว็บไซต์
                        </label>
                        <input
                          type="text"
                          value={copy.brandUrl}
                          onChange={(e) => setCopy((p) => ({ ...p, brandUrl: e.target.value }))}
                          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white font-num focus:outline-none focus:border-amber-400"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-300">ขนาดฟอนต์หัวข้อ</span>
                        <span className="font-num text-amber-300">{Math.round(copy.fontScale * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0.85}
                        max={1.2}
                        step={0.05}
                        value={copy.fontScale}
                        onChange={(e) =>
                          setCopy((p) => ({ ...p, fontScale: Number(e.target.value) }))
                        }
                        className="w-full accent-amber-400 cursor-pointer"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <h3 className="text-xs font-semibold text-slate-300">รายละเอียดบนการ์ด (ไม่ทับชื่อเกม)</h3>
                      {(
                        [
                          ['showCornerBadge', 'แสดงป้ายสั้นมุมขวาบนของรูป (เวอร์ชัน)'],
                          ['showCardMeta', 'แสดงแนวเกมใต้ชื่อเกม'],
                          ['showCardStatusText', 'แสดงสถานะต่อท้ายแนวเกมแบบคลีน'],
                        ] as const
                      ).map(([k, label]) => (
                        <label
                          key={k}
                          className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs text-slate-200 cursor-pointer"
                        >
                          <span>{label}</span>
                          <input
                            type="checkbox"
                            checked={copy[k]}
                            onChange={(e) => setCopy((p) => ({ ...p, [k]: e.target.checked }))}
                            className="w-4 h-4 accent-amber-400 cursor-pointer"
                          />
                        </label>
                      ))}
                    </div>

                    <div className="pt-2 border-t border-slate-800 space-y-2">
                      <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs text-slate-200 cursor-pointer">
                        <span>
                          ส่งออก 2x Ultra HD ({activeAspect.width * 2}×{activeAspect.height * 2})
                        </span>
                        <input
                          type="checkbox"
                          checked={ultraHd}
                          onChange={(e) => setUltraHd(e.target.checked)}
                          className="w-4 h-4 accent-amber-400 cursor-pointer"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={handleResetAll}
                        className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>คืนค่าเริ่มต้นแบบมินิมอล</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </aside>

            {/* Right Live Preview Stage */}
            <section className="flex-1 min-w-0 min-h-0 flex flex-col bg-[#070b14] relative">
              {(corsFailedTitles.length > 0 || exportStatus.kind !== 'idle') && (
                <div className="shrink-0 px-4 py-2 border-b border-slate-800 flex flex-col gap-1.5 bg-slate-900/90">
                  {corsFailedTitles.length > 0 && (
                    <div className="flex items-start gap-2 text-xs text-amber-300">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                      <span>
                        รูปปกภายนอกของเกม <strong>{corsFailedTitles.join(', ')}</strong> ติด CORS — ใช้การ์ดสำรองแทนเพื่อไม่ให้ไฟล์เสีย กดปุ่ม{' '}
                        <strong>อัปโหลดรูปปกจากเครื่อง</strong> ในแท็บโปรเจกต์เพื่อแทนที่ได้ทันที
                      </span>
                    </div>
                  )}
                  {exportStatus.kind !== 'idle' && (
                    <div
                      className={`text-xs font-semibold ${
                        exportStatus.kind === 'error'
                          ? 'text-rose-400'
                          : exportStatus.kind === 'success'
                            ? 'text-emerald-400'
                            : 'text-sky-300'
                      }`}
                    >
                      {exportStatus.message}
                    </div>
                  )}
                </div>
              )}

              <div
                className="flex-1 min-h-0 overflow-auto bgt-scroll p-4 sm:p-8 flex items-center justify-center"
                style={{
                  backgroundImage:
                    'radial-gradient(circle at 1px 1px, rgba(148,163,184,0.12) 1px, transparent 0)',
                  backgroundSize: '24px 24px',
                }}
              >
                <div className="relative shadow-2xl shadow-black/75 rounded-md overflow-hidden">
                  <canvas
                    ref={previewCanvasRef}
                    style={canvasDisplayStyle}
                    className="block bg-slate-950"
                  />
                  {previewRendering && (
                    <div className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-md bg-slate-950/80 border border-slate-700 text-[10px] font-semibold text-amber-300">
                      กำลังอัปเดต...
                    </div>
                  )}
                </div>
              </div>

              <div className="shrink-0 h-12 px-4 border-t border-slate-800 bg-slate-900/95 flex items-center justify-between gap-3 text-xs">
                <span className="text-slate-400 font-num hidden sm:inline">
                  Output: {activeAspect.width * (ultraHd ? 2 : 1)} × {activeAspect.height * (ultraHd ? 2 : 1)} px
                </span>
                <div className="flex items-center gap-1.5 ml-auto">
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.max(0.25, (z <= 0 ? 0.55 : z) - 0.15))}
                    aria-label="ซูมออก"
                    className="p-1.5 rounded-md border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoom(0)}
                    className="px-2.5 py-1.5 rounded-md border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 font-num font-semibold cursor-pointer min-w-[68px]"
                  >
                    {zoom <= 0 ? (
                      <span className="inline-flex items-center gap-1">
                        <Minimize2 className="w-3 h-3" />
                        <span>พอดีจอ</span>
                      </span>
                    ) : (
                      `${Math.round(zoom * 100)}%`
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.min(1.5, (z <= 0 ? 0.55 : z) + 0.15))}
                    aria-label="ซูมเข้า"
                    className="p-1.5 rounded-md border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoom(1)}
                    title="ซูม 100%"
                    className="px-2.5 py-1.5 rounded-md border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-300 font-num cursor-pointer inline-flex items-center gap-1"
                  >
                    <Maximize2 className="w-3 h-3" />
                    <span>100%</span>
                  </button>
                </div>
              </div>
            </section>
          </div>
        </div>
      )}
    </>
  );
}
