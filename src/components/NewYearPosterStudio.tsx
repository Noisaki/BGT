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
  clearPosterImageCache,
  renderNewYearPoster,
  type PosterAspectId,
  type PosterCopy,
  type PosterEffects,
  type PosterLayoutId,
  type PosterProjectItem,
  type PosterThemeId,
} from '../lib/newYearPosterRenderer';

type StudioTab = 'projects' | 'theme' | 'copy';
type ExportStatus = {
  kind: 'idle' | 'working' | 'success' | 'error';
  message: string;
};

const DEFAULT_EFFECTS: PosterEffects = {
  fireworks: true,
  snowflakes: true,
  sparkles: true,
  goldGlowBorder: true,
  garlandLights: true,
  intensity: 75,
};

const DEFAULT_COPY: PosterCopy = {
  eyebrow: 'HAPPY NEW YEAR 2027',
  headline: 'สวัสดีปีใหม่ 2570 🎉 รวมเกมแปลไทยจาก BGT',
  subtitle: 'ขอบคุณทุกการสนับสนุนตลอดปี 2026 ปีหน้ามีเกมสนุกๆ รออยู่เพียบ!',
  showStats: true,
  statsTemplate: 'ทั้งหมด {count} โปรเจกต์  |  สมาชิก Discord 987 คน  |  เล่นฟรี 100%',
  brandName: 'Ben Translator • Thai Mod Hub',
  brandUrl: 'bgt-duz.pages.dev',
  fontScale: 1,
  showCardStatus: true,
  showCardVersion: true,
  showCardTag: true,
};

const LAYOUT_OPTIONS: { id: PosterLayoutId; label: string; desc: string }[] = [
  { id: 'grid', label: 'Grid', desc: 'ตารางสมมาตรอัตโนมัติ' },
  { id: 'showcase', label: 'Showcase', desc: 'เกมเด่นใหญ่ 1 + ด้านล่าง' },
  { id: 'bento', label: 'Collage Bento', desc: 'โมเดิร์นหลากหลายขนาด' },
];

function canBypassAdminForPreview(): boolean {
  if (typeof window === 'undefined') return false;
  const host = (window.location.hostname || '').toLowerCase();
  const isLocalHost = host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
  const isAiStudioDevPreview = host.startsWith('ais-dev-') && host.endsWith('.run.app');
  const hasNoClientEnv = !String(import.meta.env.VITE_IMAGE_UPLOAD_ENDPOINT || '').trim();
  return (isLocalHost && hasNoClientEnv) || isAiStudioDevPreview;
}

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
  const [layout, setLayout] = useState<PosterLayoutId>('bento');
  const [aspectId, setAspectId] = useState<PosterAspectId>('1:1');
  const [effects, setEffects] = useState<PosterEffects>(DEFAULT_EFFECTS);
  const [copy, setCopy] = useState<PosterCopy>(DEFAULT_COPY);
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
    buildMergedPosterProjects({
      catalogGames: [],
      firebaseProjects: [],
      evalGames: [],
    })
  );
  const hydratedKeysRef = useRef<Set<string>>(new Set());
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadTargetIdRef = useRef<string | null>(null);
  const statusTimerRef = useRef<number | null>(null);

  // Merge live data read-only when available without overwriting user's local edits/order
  useEffect(() => {
    const merged = buildMergedPosterProjects({
      catalogGames,
      firebaseProjects,
      evalGames,
    });
    setItems((prev) => {
      if (prev.length === 0) return merged;
      const existingById = new Map(prev.map((p) => [p.id, p]));
      const next = prev.map((existing) => {
        const fresh = merged.find((m) => m.id === existing.id);
        if (!fresh) return existing;
        // Only fill cover/source if user hasn't uploaded local cover and existing cover was blank
        if (!existing.coverUrl && fresh.coverUrl && !hydratedKeysRef.current.has(`cover:${existing.id}`)) {
          hydratedKeysRef.current.add(`cover:${existing.id}`);
          return {
            ...existing,
            coverUrl: fresh.coverUrl,
            sourceLabel: fresh.sourceLabel,
          };
        }
        return existing;
      });
      for (const m of merged) {
        if (!existingById.has(m.id) && !hydratedKeysRef.current.has(`added:${m.id}`)) {
          hydratedKeysRef.current.add(`added:${m.id}`);
          next.push(m);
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

  // Close studio immediately if admin permission is lost (e.g. logout)
  useEffect(() => {
    if (!canAccessStudio && open) {
      setOpen(false);
    }
  }, [canAccessStudio, open]);

  // Re-render live preview canvas whenever options change while modal is open
  useEffect(() => {
    if (!open || !canAccessStudio) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const canvas = previewCanvasRef.current;
      if (!canvas) return;
      setPreviewRendering(true);
      try {
        const result = await renderNewYearPoster(canvas, {
          projects: items,
          theme: activeTheme,
          layout,
          aspect: activeAspect,
          effects,
          copy,
        });
        if (!cancelled) {
          setCorsFailedTitles(result.corsFailedTitles);
        }
      } catch {
        // never crash UI
      } finally {
        if (!cancelled) setPreviewRendering(false);
      }
    }, 60);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, canAccessStudio, items, activeTheme, layout, activeAspect, effects, copy]);

  // Prevent background body scroll when Studio is open
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const toggleItemSelected = (id: string) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, selected: !it.selected } : it)));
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
      clearPosterImageCache(dataUrl);
      setItems((prev) =>
        prev.map((it) =>
          it.id === targetId ? { ...it, localCoverDataUrl: dataUrl, corsFailed: false } : it
        )
      );
      showTimedStatus('success', 'อัปโหลดรูปปกแทนเรียบร้อยแล้ว!', 2500);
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
    setLayout('bento');
    setAspectId('1:1');
    setEffects(DEFAULT_EFFECTS);
    setCopy(DEFAULT_COPY);
    setUltraHd(false);
    setZoom(0);
    showTimedStatus('success', 'คืนค่าการตกแต่งเริ่มต้นเรียบร้อยแล้ว', 2200);
  };

  const renderExportBlob = async (): Promise<{ blob: Blob; filename: string; failed: string[] }> => {
    const exportCanvas = document.createElement('canvas');
    const scale = ultraHd ? 2 : 1;

    const result = await renderNewYearPoster(exportCanvas, {
      projects: items,
      theme: activeTheme,
      layout,
      aspect: activeAspect,
      effects,
      copy,
      pixelRatio: scale,
    });

    const blob = await new Promise<Blob>((resolve, reject) => {
      try {
        exportCanvas.toBlob(
          (b) => {
            if (b) resolve(b);
            else reject(new Error('toBlob_failed'));
          },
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
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);

      if (failed.length > 0) {
        showTimedStatus(
          'success',
          `บันทึกภาพเรียบร้อยแล้ว! (มี ${failed.length} เกมติด CORS ใช้ภาพสำรองแทน)`,
          5200
        );
      } else {
        showTimedStatus('success', `บันทึกภาพเรียบร้อยแล้ว! (${filename})`, 3600);
      }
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
      showTimedStatus('success', 'คัดลอกลงคลิปบอร์ดเรียบร้อยแล้ว!', 3400);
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

  const effectiveZoomLabel = zoom <= 0 ? 'พอดีจอ' : `${Math.round(zoom * 100)}%`;

  // Floating trigger position keeps clear of ProtoAssistant (bottom-right) and AudioToolbar (bottom-left)
  const triggerPosClass = loginGateOpen
    ? 'bottom-5 right-5 z-[95]'
    : 'bottom-[88px] right-4 sm:bottom-[178px] sm:right-5 z-40';

  // Hide entry button and lock Studio completely for non-admins outside preview/localhost
  if (!canAccessStudio) {
    return null;
  }

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="hidden"
        onChange={handleCoverFileChange}
      />

      {/* Single temporary launcher button */}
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

      {/* Full-screen Studio Modal */}
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="BGT New Year Poster Studio"
          className="fixed inset-0 z-[120] bg-slate-950 text-slate-100 flex flex-col overflow-hidden"
        >
          {/* Studio Top Bar */}
          <header className="shrink-0 h-16 px-4 sm:px-6 border-b border-slate-800 bg-slate-900/95 flex items-center justify-between gap-4">
            <div className="min-w-0 flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-amber-500/15 border border-amber-400/40 flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5 text-amber-400" />
              </div>
              <div className="min-w-0">
                <h1 className="font-display font-bold text-sm sm:text-base text-white truncate leading-tight">
                  BGT New Year Poster Studio
                </h1>
                <p className="text-[11px] text-slate-400 truncate font-num">
                  ปีใหม่ 2570 · {activeAspect.width} × {activeAspect.height} px · เลือกแล้ว {selectedCount} โปรเจกต์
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
                <span>คัดลอกลงคลิปบอร์ด</span>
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
                className="p-2 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-300 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </header>

          {/* Studio 2-Pane Body */}
          <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
            {/* Left Pane: Control Panel */}
            <aside className="w-full lg:w-[430px] xl:w-[470px] shrink-0 border-b lg:border-b-0 lg:border-r border-slate-800 bg-slate-900 flex flex-col max-h-[46vh] lg:max-h-none min-h-0">
              {/* Tabs */}
              <div className="shrink-0 p-2.5 border-b border-slate-800 grid grid-cols-3 gap-1.5 bg-slate-950/40">
                <button
                  type="button"
                  onClick={() => setActiveTab('projects')}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    activeTab === 'projects'
                      ? 'bg-slate-800 text-amber-300 border border-amber-400/35'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50 border border-transparent'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>โปรเจกต์ ({selectedCount})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('theme')}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    activeTab === 'theme'
                      ? 'bg-slate-800 text-amber-300 border border-amber-400/35'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50 border border-transparent'
                  }`}
                >
                  <Palette className="w-3.5 h-3.5" />
                  <span>ธีม & เอฟเฟกต์</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('copy')}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    activeTab === 'copy'
                      ? 'bg-slate-800 text-amber-300 border border-amber-400/35'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50 border border-transparent'
                  }`}
                >
                  <Type className="w-3.5 h-3.5" />
                  <span>ข้อความ & ขนาด</span>
                </button>
              </div>

              {/* Scrollable Tab Content */}
              <div className="flex-1 overflow-y-auto bgt-scroll p-4 space-y-4">
                {activeTab === 'projects' && (
                  <>
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="ค้นหาชื่อเกม / แท็ก / สถานะ..."
                          className="flex-1 min-w-0 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                        />
                      </div>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={selectAllItems}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium cursor-pointer"
                          >
                            <CheckSquare className="w-3.5 h-3.5 text-emerald-400" />
                            <span>เลือกทั้งหมด</span>
                          </button>
                          <button
                            type="button"
                            onClick={clearAllItems}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium cursor-pointer"
                          >
                            <Square className="w-3.5 h-3.5" />
                            <span>ล้างการเลือก</span>
                          </button>
                        </div>
                        <span className="text-slate-400 font-num">
                          {selectedCount}/{items.length} เกม
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400">
                        ลากไอคอนจับด้านซ้ายหรือกดลูกศรขึ้น-ลงเพื่อสลับลำดับเกม การแก้ไขทั้งหมดเป็นแบบชั่วคราวไม่กระทบฐานข้อมูลจริง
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
                                  : 'border-slate-800 bg-slate-950/50 opacity-75'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              {!searchQuery.trim() && (
                                <span
                                  title="ลากเพื่อสลับลำดับ"
                                  className="text-slate-500 hover:text-slate-300 cursor-grab active:cursor-grabbing shrink-0"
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

                              <div className="w-14 h-9 rounded-md overflow-hidden bg-slate-950 border border-slate-700 shrink-0 flex items-center justify-center">
                                {activeSrc ? (
                                  <img
                                    src={activeSrc}
                                    alt={item.title}
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <span className="text-[10px] font-bold text-slate-500">NO IMG</span>
                                )}
                              </div>

                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-semibold text-white truncate">
                                  {item.title}
                                </div>
                                <div className="text-[11px] text-slate-400 truncate">
                                  {item.version} · {item.status}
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
                                  <label className="block text-[10px] text-slate-400 mb-1">เวอร์ชัน</label>
                                  <input
                                    type="text"
                                    value={item.version}
                                    onChange={(e) => updateItemField(item.id, 'version', e.target.value)}
                                    className="w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white focus:outline-none focus:border-amber-400"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[10px] text-slate-400 mb-1">แท็ก / แนวเกม</label>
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
                    {/* Preset Themes */}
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
                              className={`w-full text-left rounded-xl border p-3 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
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
                                {t.swatch.map((col, idx) => (
                                  <span
                                    key={idx}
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

                    {/* Layout Picker */}
                    <section className="space-y-2.5">
                      <h2 className="text-xs font-bold text-slate-200">เลย์เอาต์การ์ดเกม</h2>
                      <div className="grid grid-cols-3 gap-2">
                        {LAYOUT_OPTIONS.map((opt) => {
                          const active = layout === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setLayout(opt.id)}
                              className={`rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                                active
                                  ? 'border-amber-400 bg-amber-400/10 text-amber-200'
                                  : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-600'
                              }`}
                            >
                              <div className="text-xs font-bold truncate">{opt.label}</div>
                              <div className="text-[10px] text-slate-400 mt-0.5 leading-snug">
                                {opt.desc}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </section>

                    {/* Aspect Ratio Presets */}
                    <section className="space-y-2.5">
                      <h2 className="text-xs font-bold text-slate-200">ขนาดภาพสำหรับโพสต์ลงเพจ</h2>
                      <div className="grid grid-cols-2 gap-2">
                        {POSTER_ASPECT_PRESETS.map((preset) => {
                          const active = aspectId === preset.id;
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              onClick={() => {
                                setAspectId(preset.id);
                                setZoom(0);
                              }}
                              className={`rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                                active
                                  ? 'border-amber-400 bg-amber-400/10 text-amber-200'
                                  : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-600'
                              }`}
                            >
                              <div className="text-xs font-bold">{preset.label}</div>
                              <div className="text-[10px] text-slate-400 mt-0.5 font-num">
                                {preset.desc}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </section>

                    {/* Festive Effects */}
                    <section className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h2 className="text-xs font-bold text-slate-200">เอฟเฟกต์ตกแต่ง</h2>
                        <span className="text-[11px] font-num text-amber-300">
                          ความเข้ม {effects.intensity}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={effects.intensity}
                        onChange={(e) =>
                          setEffects((prev) => ({ ...prev, intensity: Number(e.target.value) }))
                        }
                        className="w-full accent-amber-400 cursor-pointer"
                      />
                      <div className="grid grid-cols-1 gap-1.5">
                        {(
                          [
                            ['fireworks', 'พลุปีใหม่ (Fireworks)'],
                            ['snowflakes', 'เกล็ดหิมะ (Snowflakes)'],
                            ['sparkles', 'ประกายวิ้ง / คอนเฟตติ (Sparkles & Confetti)'],
                            ['goldGlowBorder', 'แสงขอบทอง (Gold Glow Border)'],
                            ['garlandLights', 'แถบไฟเทศกาลด้านบน (Garland Lights)'],
                          ] as const
                        ).map(([key, label]) => (
                          <label
                            key={key}
                            className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs text-slate-200 cursor-pointer hover:border-slate-700"
                          >
                            <span>{label}</span>
                            <input
                              type="checkbox"
                              checked={effects[key]}
                              onChange={(e) =>
                                setEffects((prev) => ({ ...prev, [key]: e.target.checked }))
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
                        หัวข้อหลัก
                      </label>
                      <input
                        type="text"
                        value={copy.headline}
                        onChange={(e) => setCopy((p) => ({ ...p, headline: e.target.value }))}
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                        คำบรรยาย / คำอวยพรปีใหม่
                      </label>
                      <textarea
                        rows={3}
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
                        placeholder="ใช้ {count} เพื่อแทนจำนวนเกมที่เลือก"
                        className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                      />
                      <p className="text-[10px] text-slate-400">
                        คำว่า <code className="text-amber-300">{'{count}'}</code> จะถูกแทนด้วยจำนวนเกมที่ติ๊กเลือกอัตโนมัติ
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
                          ลิงก์เพจ / เว็บไซต์ท้ายภาพ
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
                        <span className="font-semibold text-slate-300">ขนาดฟอนต์หลัก</span>
                        <span className="font-num text-amber-300">{Math.round(copy.fontScale * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0.8}
                        max={1.25}
                        step={0.05}
                        value={copy.fontScale}
                        onChange={(e) =>
                          setCopy((p) => ({ ...p, fontScale: Number(e.target.value) }))
                        }
                        className="w-full accent-amber-400 cursor-pointer"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <h3 className="text-xs font-semibold text-slate-300">รายละเอียดบนการ์ดเกม</h3>
                      {(
                        [
                          ['showCardStatus', 'แสดงป้ายสถานะเกม'],
                          ['showCardVersion', 'แสดงเวอร์ชันเกม'],
                          ['showCardTag', 'แสดงแท็ก / แนวเกม'],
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
                        <span>ส่งออกความละเอียด 2x Ultra HD ({activeAspect.width * 2}×{activeAspect.height * 2})</span>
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
                        <span>คืนค่าเริ่มต้นทั้งหมด</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </aside>

            {/* Right Pane: Live Preview */}
            <section className="flex-1 min-w-0 min-h-0 flex flex-col bg-[#080d18] relative">
              {/* Preview Status / CORS Warning Bar */}
              {(corsFailedTitles.length > 0 || exportStatus.kind !== 'idle') && (
                <div className="shrink-0 px-4 py-2 border-b border-slate-800 flex flex-col gap-1.5 bg-slate-900/90">
                  {corsFailedTitles.length > 0 && (
                    <div className="flex items-start gap-2 text-xs text-amber-300">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                      <span>
                        รูปปกภายนอกของเกม <strong>{corsFailedTitles.join(', ')}</strong> โหลดข้ามโดเมน (CORS) ไม่ได้ — ระบบแสดงการ์ดสำรองแทนเพื่อไม่ให้ไฟล์เสีย คุณสามารถกดปุ่ม{' '}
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

              {/* Canvas Stage */}
              <div
                className="flex-1 min-h-0 overflow-auto bgt-scroll p-4 sm:p-8 flex items-center justify-center"
                style={{
                  backgroundImage:
                    'radial-gradient(circle at 1px 1px, rgba(148,163,184,0.14) 1px, transparent 0)',
                  backgroundSize: '24px 24px',
                }}
              >
                <div className="relative shadow-2xl shadow-black/70 rounded-md overflow-hidden">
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

              {/* Floating Zoom Toolbar */}
              <div className="shrink-0 h-12 px-4 border-t border-slate-800 bg-slate-900/95 flex items-center justify-between gap-3 text-xs">
                <span className="text-slate-400 font-num hidden sm:inline">
                  Canvas Output: {activeAspect.width * (ultraHd ? 2 : 1)} × {activeAspect.height * (ultraHd ? 2 : 1)} px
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
                      effectiveZoomLabel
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
                    title="ซูม 100% ขนาดจริง"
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
