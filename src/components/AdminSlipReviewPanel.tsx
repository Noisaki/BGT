import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  Loader2,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trash2,
  UserCheck,
  X,
  XCircle,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { pickLang } from '../lib/i18n';
import { formatNum, isVerifiedVoteAdmin, sanitizeSafeImageSrc } from '../lib/rules';
import {
  SUPPORTER_TIERS,
  calculateSupporterTierFromAmount,
  formatSupporterDateTime,
  normalizeSupporterNameKey,
  resolveSupporterTier,
  useSupporters,
  type SupporterTierId,
} from '../lib/supporters';
import type { DonateSlip } from '../lib/types';

type SlipFilterStatus = 'all' | 'pending' | 'approved' | 'rejected';

interface SlipDraft {
  name: string;
  amount: string;
  tier: SupporterTierId;
  hideAmount: boolean;
}

function getStatusMeta(status: DonateSlip['status']): {
  label: string;
  className: string;
  icon: typeof Clock;
} {
  if (status === 'approved') {
    return {
      label: 'อนุมัติแล้ว',
      className:
        'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35',
      icon: CheckCircle2,
    };
  }
  if (status === 'rejected') {
    return {
      label: 'ปฏิเสธ',
      className: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/35',
      icon: XCircle,
    };
  }
  return {
    label: 'รอตรวจสอบ',
    className: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35',
    icon: Clock,
  };
}

interface SlipLightboxProps {
  slip: DonateSlip;
  accountLabel: string;
  dateLabel: string;
  onClose: () => void;
}

function SlipLightbox({ slip, accountLabel, dateLabel, onClose }: SlipLightboxProps) {
  const [zoom, setZoom] = useState(1);
  const safeSrc = sanitizeSafeImageSrc(slip.imageData, 2_000_000);
  const canDownload =
    Boolean(safeSrc) && /^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(safeSrc);
  const statusMeta = getStatusMeta(slip.status);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === '+' || e.key === '=') setZoom((z) => Math.min(4, Math.round((z + 0.5) * 10) / 10));
      if (e.key === '-') setZoom((z) => Math.max(0.5, Math.round((z - 0.5) * 10) / 10));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleDownload = () => {
    if (!canDownload) return;
    try {
      const safeId = String(slip.id || 'slip').replace(/[^a-zA-Z0-9_-]/g, '');
      const a = document.createElement('a');
      a.href = safeSrc;
      a.download = `slip_${safeId}.jpg`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch {
      // ignore download errors
    }
  };

  return (
    <div
      className="fixed inset-0 z-[120] bg-slate-950/88 backdrop-blur-sm flex flex-col p-3 sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`ดูรูปสลิปขนาดใหญ่ ${slip.name}`}
    >
      {/* Top toolbar */}
      <div
        className="shrink-0 w-full max-w-5xl mx-auto mb-3 rounded-2xl border border-slate-700/80 bg-slate-900/90 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-sm truncate">{slip.name}</span>
            <span className="font-num font-extrabold text-sm text-emerald-400">
              {formatNum(slip.amount)} ฿
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-bold ${statusMeta.className}`}
            >
              {statusMeta.label}
            </span>
          </div>
          <div className="text-[11px] text-slate-300 flex flex-wrap items-center gap-x-2 mt-0.5">
            <span>บัญชี: {accountLabel}</span>
            <span>•</span>
            <span className="font-num">{dateLabel}</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.5, Math.round((z - 0.5) * 10) / 10))}
            aria-label="ย่อรูป"
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="font-num text-xs font-bold min-w-[44px] text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(4, Math.round((z + 0.5) * 10) / 10))}
            aria-label="ขยายรูป"
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            aria-label="รีเซ็ตขนาด"
            title="รีเซ็ต 100%"
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          {canDownload && (
            <button
              type="button"
              onClick={handleDownload}
              aria-label="ดาวน์โหลดรูปสลิป"
              title="ดาวน์โหลดสำรอง"
              className="p-1.5 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 text-white cursor-pointer"
            >
              <Download className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="p-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-white cursor-pointer ml-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Zoomable viewport */}
      <div
        className="flex-1 w-full max-w-5xl mx-auto rounded-2xl border border-slate-800 bg-slate-950/80 overflow-auto flex items-center justify-center p-4 bgt-scroll"
        onClick={(e) => e.stopPropagation()}
        onWheel={(e) => {
          if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            setZoom((z) =>
              e.deltaY < 0
                ? Math.min(4, Math.round((z + 0.25) * 100) / 100)
                : Math.max(0.5, Math.round((z - 0.25) * 100) / 100)
            );
          }
        }}
      >
        {safeSrc ? (
          <img
            src={safeSrc}
            alt={`สลิปของ ${slip.name}`}
            onClick={() => setZoom((z) => (z === 1 ? 2 : 1))}
            style={{ width: zoom === 1 ? undefined : `${zoom * 100}%`, maxWidth: zoom === 1 ? '100%' : 'none' }}
            className={`rounded-xl shadow-2xl transition-all select-none ${
              zoom === 1 ? 'max-h-[75vh] object-contain cursor-zoom-in' : 'cursor-zoom-out'
            }`}
          />
        ) : (
          <div className="text-sm text-slate-400">ไม่พบข้อมูลรูปสลิป</div>
        )}
      </div>

      <div className="shrink-0 text-center text-[11px] text-slate-400 mt-2">
        คลิกที่รูปเพื่อสลับซูม 100% / 200% หรือกดปุ่ม + / - • กด Esc เพื่อปิด
      </div>
    </div>
  );
}

interface AdminSlipReviewPanelProps {
  compact?: boolean;
  showLockedNotice?: boolean;
}

export function AdminSlipReviewPanel({
  compact = false,
  showLockedNotice = false,
}: AdminSlipReviewPanelProps) {
  const {
    siteLang,
    currentUser,
    donateSlips,
    usersCache,
    adminApproveSlip,
    adminRejectSlip,
    adminDeleteSlip,
    openConfirm,
  } = useApp();
  const { topSupporters, uniqueNames } = useSupporters();

  const isAdmin = isVerifiedVoteAdmin(currentUser);
  const t = <T,>(values: { th: T; en: T; ja: T; ko?: T; zh?: T }) =>
    pickLang(siteLang, values);

  const [filterStatus, setFilterStatus] = useState<SlipFilterStatus>('all');
  const [drafts, setDrafts] = useState<Record<string, SlipDraft>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [lightboxSlip, setLightboxSlip] = useState<DonateSlip | null>(null);

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    for (const s of donateSlips) {
      if (s.status === 'approved') approved += 1;
      else if (s.status === 'rejected') rejected += 1;
      else pending += 1;
    }
    return {
      all: donateSlips.length,
      pending,
      approved,
      rejected,
    };
  }, [donateSlips]);

  const filteredSlips = useMemo(() => {
    if (filterStatus === 'all') return donateSlips;
    return donateSlips.filter((s) => s.status === filterStatus);
  }, [donateSlips, filterStatus]);

  const getDraft = (slip: DonateSlip): SlipDraft => {
    const existing = drafts[slip.id];
    if (existing) return existing;
    const matched = topSupporters.find(
      (sup) => sup.key === normalizeSupporterNameKey(slip.name)
    );
    const projected = (matched?.totalAmount || 0) + (Number(slip.amount) || 0);
    return {
      name: slip.name,
      amount: String(Number(slip.amount) || ''),
      tier: matched
        ? resolveSupporterTier(
            calculateSupporterTierFromAmount(projected)
          ).id
        : calculateSupporterTierFromAmount(Number(slip.amount) || 0),
      hideAmount: false,
    };
  };

  const updateDraft = (slip: DonateSlip, patch: Partial<SlipDraft>) => {
    setDrafts((prev) => ({
      ...prev,
      [slip.id]: {
        ...getDraft(slip),
        ...patch,
      },
    }));
  };

  const resolveAccountInfo = (slip: DonateSlip): { display: string; uid: string } => {
    const uid = (slip.uid || '').trim();
    if (!uid) return { display: '-', uid: '' };
    const cached = usersCache[uid];
    const accName = (cached?.customName || cached?.name || slip.accountName || '').trim();
    return {
      display: accName || uid,
      uid,
    };
  };

  const handleApprove = async (slip: DonateSlip) => {
    if (!isAdmin) return;
    const draft = getDraft(slip);
    const parsedAmt = Number(draft.amount);
    setBusyId(slip.id);
    try {
      const ok = await adminApproveSlip(slip, {
        name: draft.name,
        amount: Number.isFinite(parsedAmt) ? parsedAmt : slip.amount,
        tier: draft.tier,
        hideAmount: draft.hideAmount,
      });
      if (ok) {
        setDrafts((prev) => {
          const next = { ...prev };
          delete next[slip.id];
          return next;
        });
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = (slip: DonateSlip) => {
    if (!isAdmin) return;
    openConfirm({
      title: 'ปฏิเสธสลิปนี้?',
      message: `ต้องการเปลี่ยนสถานะสลิปของ "${slip.name}" (${formatNum(slip.amount)} ฿) เป็นปฏิเสธใช่ไหมครับ?`,
      danger: true,
      confirmText: 'ยืนยันปฏิเสธ',
      onConfirm: () => {
        setBusyId(slip.id);
        void adminRejectSlip(slip).finally(() => setBusyId(null));
      },
    });
  };

  const handleDelete = (slip: DonateSlip) => {
    if (!isAdmin) return;
    openConfirm({
      title: t({
        th: 'สำรองและลบสลิป',
        en: 'Backup & Delete Slip',
        ja: '控え保存＆削除',
        ko: '백업 후 삭제',
        zh: '备份并删除',
      }),
      message: t({
        th: 'ระบบจะดาวน์โหลดรูปสลิปสำรองเก็บไว้ก่อนลบออกจากฐานข้อมูล ยืนยันไหมครับ?',
        en: 'A backup copy will be downloaded before deleting from the database. Continue?',
        ja: '削除前に控え画像をダウンロードします。よろしいですか？',
        ko: '삭제하기 전에 백업 이미지를 다운로드합니다. 계속할까요?',
        zh: '删除前将先下载回执备份图片，确定继续吗？',
      }),
      danger: true,
      confirmText: t({
        th: 'สำรอง & ลบ',
        en: 'Backup & Delete',
        ja: '保存して削除',
        ko: '백업 및 삭제',
        zh: '备份并删除',
      }),
      onConfirm: () => {
        setBusyId(slip.id);
        void adminDeleteSlip(slip).finally(() => setBusyId(null));
      },
    });
  };

  if (!isAdmin) {
    if (!showLockedNotice) return null;
    return (
      <div className="rounded-2xl border border-rose-500/30 bg-rose-500/5 p-4 flex items-center gap-2.5 text-xs text-rose-700 dark:text-rose-300">
        <ShieldAlert className="w-4 h-4 shrink-0" />
        <span>เฉพาะบัญชีแอดมินที่ยืนยันตัวตนแล้วเท่านั้นที่สามารถดูและจัดการสลิปได้</span>
      </div>
    );
  }

  const filterTabs: { id: SlipFilterStatus; label: string; count: number; activeCls: string }[] = [
    {
      id: 'all',
      label: 'ทั้งหมด',
      count: counts.all,
      activeCls: 'bg-slate-900 text-white dark:bg-white dark:text-slate-900',
    },
    {
      id: 'pending',
      label: 'รอตรวจสอบ',
      count: counts.pending,
      activeCls: 'bg-amber-500 text-slate-950',
    },
    {
      id: 'approved',
      label: 'อนุมัติแล้ว',
      count: counts.approved,
      activeCls: 'bg-emerald-500 text-slate-950',
    },
    {
      id: 'rejected',
      label: 'ปฏิเสธ',
      count: counts.rejected,
      activeCls: 'bg-rose-500 text-white',
    },
  ];

  return (
    <>
      <section
        className={`rounded-3xl border border-amber-500/35 bg-amber-500/5 ${
          compact ? 'p-4 space-y-3' : 'p-5 sm:p-6 space-y-4'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2
              className={`font-display font-bold text-amber-800 dark:text-amber-300 ${
                compact ? 'text-sm' : 'text-lg'
              }`}
            >
              [Admin] รายการสลิปรอตรวจสอบ ({counts.pending})
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              คลิกที่รูปสลิปเพื่อขยายซูมดูรายละเอียด • แก้ไขชื่อ ยอดเงิน และยศก่อนอนุมัติเพื่อลงกระดานผู้สนับสนุนอัตโนมัติ
            </p>
          </div>
          <span className="text-[11px] font-num font-bold px-2.5 py-1 rounded-full bg-white/80 dark:bg-slate-900 border border-amber-500/30 text-amber-700 dark:text-amber-300">
            ทั้งหมด {counts.all} รายการ
          </span>
        </div>

        {/* Status Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5">
          {filterTabs.map((ft) => (
            <button
              key={ft.id}
              type="button"
              onClick={() => setFilterStatus(ft.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                filterStatus === ft.id
                  ? `${ft.activeCls} border-transparent shadow-sm`
                  : 'bg-white/75 dark:bg-slate-900/70 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-amber-400/50'
              }`}
            >
              <span>{ft.label}</span>
              <span className="font-num text-[10px] opacity-85">({ft.count})</span>
            </button>
          ))}
        </div>

        <datalist id="bgt-slip-supporter-names">
          {uniqueNames.map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>

        {filteredSlips.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/40 dark:bg-slate-900/30">
            {filterStatus === 'pending'
              ? 'ไม่มีสลิปค้างตรวจในขณะนี้'
              : 'ไม่มีรายการสลิปในหมวดนี้'}
          </p>
        ) : (
          <div
            className={`grid gap-4 ${
              compact
                ? 'grid-cols-1 max-h-[460px] overflow-y-auto pr-1 bgt-scroll'
                : 'grid-cols-1 lg:grid-cols-2'
            }`}
          >
            {filteredSlips.map((s) => {
              const safeImg = sanitizeSafeImageSrc(s.imageData, 2_000_000);
              const statusMeta = getStatusMeta(s.status);
              const StatusIcon = statusMeta.icon;
              const account = resolveAccountInfo(s);
              const dateLabel = formatSupporterDateTime(s.createdAt, siteLang);
              const reviewedLabel = s.reviewedAt
                ? formatSupporterDateTime(s.reviewedAt, siteLang)
                : '';
              const draft = getDraft(s);
              const draftNum = Number(draft.amount);
              const matched = topSupporters.find(
                (sup) => sup.key === normalizeSupporterNameKey(draft.name)
              );
              const projectedTotal =
                (matched?.totalAmount || 0) +
                (Number.isFinite(draftNum) && draftNum > 0 ? draftNum : 0);
              const suggestedTier = calculateSupporterTierFromAmount(projectedTotal);
              const approvedTierMeta = s.approvedTier
                ? resolveSupporterTier(s.approvedTier)
                : null;
              const isBusy = busyId === s.id;

              return (
                <div
                  key={s.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-3.5 sm:p-4 flex flex-col gap-3 shadow-sm"
                >
                  {/* Top row: Image thumbnail + sender metadata */}
                  <div className="flex gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => safeImg && setLightboxSlip(s)}
                      title="คลิกเพื่อขยายดูรูปสลิปขนาดใหญ่"
                      className="relative w-24 h-32 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 shrink-0 group cursor-zoom-in"
                    >
                      {safeImg ? (
                        <>
                          <img
                            src={safeImg}
                            alt={s.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                          <div className="absolute inset-0 bg-slate-950/0 group-hover:bg-slate-950/40 transition-colors flex items-center justify-center">
                            <ZoomIn className="w-5 h-5 text-white opacity-0 group-hover:opacity-100 transition-opacity drop-shadow" />
                          </div>
                        </>
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[10px] text-slate-400 px-2 text-center">
                          ไม่มีรูปสลิป
                        </div>
                      )}
                    </button>

                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-start justify-between gap-1.5">
                        <div className="min-w-0">
                          <div className="font-bold text-sm text-slate-900 dark:text-white truncate">
                            {s.name}
                          </div>
                          <div className="font-num font-extrabold text-base text-emerald-600 dark:text-emerald-400 leading-tight">
                            {formatNum(s.amount)} ฿
                          </div>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-bold shrink-0 ${statusMeta.className}`}
                        >
                          <StatusIcon className="w-3 h-3" />
                          <span>{statusMeta.label}</span>
                        </span>
                      </div>

                      <div className="text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5">
                        <div className="flex items-center gap-1 min-w-0">
                          <UserCheck className="w-3 h-3 text-sky-500 shrink-0" />
                          <span className="truncate">
                            บัญชี: <strong>{account.display}</strong>
                          </span>
                        </div>
                        {account.uid && (
                          <div className="text-[10px] font-mono text-slate-400 truncate">
                            UID: {account.uid}
                          </div>
                        )}
                        <div className="flex items-center gap-1 text-[10.5px] font-num text-slate-500 dark:text-slate-400">
                          <Clock className="w-3 h-3 shrink-0" />
                          <span>ส่งเมื่อ: {dateLabel}</span>
                        </div>
                        {reviewedLabel && (
                          <div className="text-[10px] font-num text-slate-400">
                            ตรวจเมื่อ: {reviewedLabel}
                          </div>
                        )}
                      </div>

                      {s.note && (
                        <div className="text-[11px] text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 rounded-lg px-2 py-1 break-words">
                          {s.note}
                        </div>
                      )}

                      {s.status === 'approved' && approvedTierMeta && (
                        <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-semibold mt-0.5 bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300">
                          <span>ลงรายชื่อแล้ว:</span>
                          <span>
                            {approvedTierMeta.emoji} {approvedTierMeta.label.th}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Pre-approval editable fields */}
                  {s.status !== 'approved' && (
                    <div className="rounded-xl border border-slate-200/80 dark:border-slate-700/70 bg-slate-50/80 dark:bg-slate-900/50 p-2.5 space-y-2">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <label className="block space-y-0.5">
                          <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                            ชื่อผู้สนับสนุน (แก้ให้ตรงสลิปได้)
                          </span>
                          <input
                            type="text"
                            list="bgt-slip-supporter-names"
                            value={draft.name}
                            onChange={(e) => updateDraft(s, { name: e.target.value })}
                            maxLength={80}
                            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                          />
                        </label>
                        <label className="block space-y-0.5">
                          <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                            ยอดเงินจริง (฿)
                          </span>
                          <input
                            type="number"
                            min="1"
                            step="1"
                            value={draft.amount}
                            onChange={(e) => updateDraft(s, { amount: e.target.value })}
                            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs font-num font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                          />
                        </label>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-end">
                        <label className="block space-y-0.5">
                          <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-300 flex items-center justify-between gap-1">
                            <span>ยศ / ตำแหน่ง</span>
                            {projectedTotal > 0 && (
                              <button
                                type="button"
                                onClick={() => updateDraft(s, { tier: suggestedTier })}
                                className="inline-flex items-center gap-0.5 text-[9.5px] text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                              >
                                <Sparkles className="w-2.5 h-2.5" />
                                <span>แนะนำ: {resolveSupporterTier(suggestedTier).label.th}</span>
                              </button>
                            )}
                          </span>
                          <select
                            value={draft.tier}
                            onChange={(e) =>
                              updateDraft(s, { tier: e.target.value as SupporterTierId })
                            }
                            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                          >
                            {SUPPORTER_TIERS.map((opt) => (
                              <option key={opt.id} value={opt.id}>
                                {opt.emoji} {opt.label.th} {opt.minAmount > 0 ? `(${opt.minAmount}+ ฿)` : ''}
                              </option>
                            ))}
                          </select>
                        </label>

                        <label className="inline-flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300 h-[30px] cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={draft.hideAmount}
                            onChange={(e) => updateDraft(s, { hideAmount: e.target.checked })}
                            className="accent-sky-500"
                          />
                          <span>ซ่อนยอดเงินบนหน้าเว็บ</span>
                        </label>
                      </div>

                      {matched && (
                        <div className="text-[10.5px] text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-400/30 rounded-lg px-2 py-1">
                          พบรายชื่อเดิม <strong>&quot;{matched.name}&quot;</strong> ({formatNum(matched.totalAmount)} ฿)
                          {Number.isFinite(draftNum) && draftNum > 0 && (
                            <>
                              {' '}→ ยอดรวมใหม่{' '}
                              <span className="font-num font-bold">
                                {formatNum(projectedTotal)} ฿
                              </span>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2 pt-0.5 mt-auto">
                    {s.status !== 'approved' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleApprove(s)}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-[11px] font-bold cursor-pointer transition-colors flex-1 min-w-[180px]"
                      >
                        {isBusy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        )}
                        <span>อนุมัติ &amp; ลงรายชื่อผู้สนับสนุน</span>
                      </button>
                    )}

                    {s.status === 'pending' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleReject(s)}
                        className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl border border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 disabled:opacity-60 text-rose-600 dark:text-rose-300 text-[11px] font-bold cursor-pointer transition-colors"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>ปฏิเสธ</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDelete(s)}
                      className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 hover:bg-rose-500/15 dark:bg-slate-800 dark:hover:bg-rose-500/20 text-slate-600 hover:text-rose-600 dark:text-slate-300 dark:hover:text-rose-300 disabled:opacity-60 text-[11px] font-semibold cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>ลบ</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {lightboxSlip && (
        <SlipLightbox
          slip={lightboxSlip}
          accountLabel={resolveAccountInfo(lightboxSlip).display}
          dateLabel={formatSupporterDateTime(lightboxSlip.createdAt, siteLang)}
          onClose={() => setLightboxSlip(null)}
        />
      )}
    </>
  );
}
