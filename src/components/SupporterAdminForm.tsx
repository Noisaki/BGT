import { useMemo, useRef, useState } from 'react';
import {
  Clock,
  Crown,
  Eye,
  EyeOff,
  Heart,
  Loader2,
  Pencil,
  Plus,
  Save,
  Search,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  Trophy,
  UserCheck,
  Webhook,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { formatNum, isSafeDbKey, isVerifiedVoteAdmin } from '../lib/rules';
import {
  SUPPORTER_TIERS,
  calculateSupporterTierFromAmount,
  deleteSupporterFromFirebase,
  formatSupporterDateTime,
  fromDatetimeLocalValue,
  isValidDiscordWebhookUrl,
  normalizeSupporterNameKey,
  pickHigherSupporterTier,
  readDonationWebhookUrl,
  resolveSupporterTier,
  saveSupporterToFirebase,
  sendDonationThankYouWebhook,
  toDatetimeLocalValue,
  updateSupporterInFirebase,
  useSupporters,
  writeDonationWebhookUrl,
  type SupporterEntry,
  type SupporterTierId,
} from '../lib/supporters';

type AdminListTab = 'recent' | 'top';

export function SupporterAdminForm() {
  const { currentUser, usersCache, showToast } = useApp();
  const isAdmin = isVerifiedVoteAdmin(currentUser);
  const { entries, topSupporters, uniqueNames, totalVisibleAmount, loading } = useSupporters();

  const formTopRef = useRef<HTMLFormElement | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [tier, setTier] = useState<SupporterTierId>('supporter');
  const [amountInput, setAmountInput] = useState('');
  const [hideAmount, setHideAmount] = useState(false);
  const [dateTimeInput, setDateTimeInput] = useState<string>(() => toDatetimeLocalValue(Date.now()));
  const [userIdInput, setUserIdInput] = useState('');
  const [note, setNote] = useState('');
  const [sendWebhookOnEdit, setSendWebhookOnEdit] = useState(false);

  const [webhookUrl, setWebhookUrl] = useState<string>(() => readDonationWebhookUrl());
  const [showWebhook, setShowWebhook] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [listTab, setListTab] = useState<AdminListTab>('recent');
  const [searchQuery, setSearchQuery] = useState('');

  // Live preview: match existing supporter by case-insensitive trimmed name
  const matchedSupporter = useMemo(() => {
    const key = normalizeSupporterNameKey(name);
    if (!key) return null;
    return topSupporters.find((s) => s.key === key) || null;
  }, [name, topSupporters]);

  const parsedInputAmount = useMemo(() => {
    const raw = amountInput.trim();
    if (!raw) return null;
    const num = Number(raw);
    return Number.isFinite(num) && num >= 0 ? num : null;
  }, [amountInput]);

  const projectedTotal = useMemo(() => {
    const currentExistingTotal = matchedSupporter?.totalAmount || 0;
    const editingOldAmt = (() => {
      if (!editingId) return 0;
      const old = entries.find((e) => e.id === editingId);
      if (!old || normalizeSupporterNameKey(old.name) !== normalizeSupporterNameKey(name)) return 0;
      return !old.hideAmount && typeof old.amount === 'number' && old.amount > 0 ? old.amount : 0;
    })();
    const newVisibleAmt = !hideAmount && parsedInputAmount && parsedInputAmount > 0 ? parsedInputAmount : 0;
    return Math.max(0, Math.round((currentExistingTotal - editingOldAmt + newVisibleAmt) * 100) / 100);
  }, [matchedSupporter, editingId, entries, name, hideAmount, parsedInputAmount]);

  const suggestedTier = useMemo(
    () => calculateSupporterTierFromAmount(projectedTotal),
    [projectedTotal]
  );

  const normQuery = normalizeSupporterNameKey(searchQuery);

  const filteredRecent = useMemo(() => {
    if (!normQuery) return entries;
    return entries.filter(
      (s) =>
        normalizeSupporterNameKey(s.name).includes(normQuery) ||
        normalizeSupporterNameKey(s.note).includes(normQuery)
    );
  }, [entries, normQuery]);

  const filteredTop = useMemo(() => {
    if (!normQuery) return topSupporters;
    return topSupporters.filter(
      (s) =>
        s.key.includes(normQuery) ||
        normalizeSupporterNameKey(s.latestNote).includes(normQuery)
    );
  }, [topSupporters, normQuery]);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setTier('supporter');
    setAmountInput('');
    setHideAmount(false);
    setDateTimeInput(toDatetimeLocalValue(Date.now()));
    setUserIdInput('');
    setNote('');
    setSendWebhookOnEdit(false);
  };

  const handleStartEdit = (entry: SupporterEntry) => {
    setEditingId(entry.id);
    setName(entry.name);
    setTier(resolveSupporterTier(entry.tier).id);
    setAmountInput(
      !entry.hideAmount && typeof entry.amount === 'number' && entry.amount > 0
        ? String(entry.amount)
        : ''
    );
    setHideAmount(Boolean(entry.hideAmount));
    setDateTimeInput(entry.createdAt > 0 ? toDatetimeLocalValue(entry.createdAt) : '');
    setUserIdInput(entry.userId || '');
    setNote(entry.note || '');
    setSendWebhookOnEdit(false);
    formTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const handleQuickAddForName = (supporterName: string) => {
    setEditingId(null);
    setName(supporterName);
    const existing = topSupporters.find(
      (s) => s.key === normalizeSupporterNameKey(supporterName)
    );
    if (existing) {
      setTier(existing.tier);
      setUserIdInput(existing.userId || '');
    } else {
      setUserIdInput('');
    }
    setAmountInput('');
    setHideAmount(false);
    setDateTimeInput(toDatetimeLocalValue(Date.now()));
    setNote('');
    formTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const handleSaveWebhook = () => {
    if (!isAdmin) {
      showToast('⛔ เฉพาะแอดมินเท่านั้นที่ตั้งค่า Webhook ได้');
      return;
    }
    const cleaned = webhookUrl.trim();
    if (cleaned && !isValidDiscordWebhookUrl(cleaned)) {
      showToast('⚠️ กรุณาใส่ Discord Webhook URL ที่ขึ้นต้นด้วย https://discord.com/api/webhooks/...');
      return;
    }
    writeDonationWebhookUrl(cleaned);
    showToast(
      cleaned
        ? '✅ บันทึก Discord Donation Webhook URL ในเบราว์เซอร์นี้แล้ว'
        : '🗑️ ล้าง Discord Donation Webhook URL แล้ว'
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) {
      showToast('⛔ เฉพาะแอดมินเท่านั้นที่สามารถจัดการรายการบริจาคได้');
      return;
    }

    const cleanName = name.trim().replace(/\s+/g, ' ');
    if (!cleanName) {
      showToast('⚠️ กรุณากรอกชื่อผู้สนับสนุน');
      return;
    }

    const cleanedWebhook = webhookUrl.trim();
    if (cleanedWebhook && !isValidDiscordWebhookUrl(cleanedWebhook)) {
      showToast('⚠️ Discord Webhook URL ไม่ถูกต้อง กรุณาตรวจสอบหรือล้างช่องออก');
      return;
    }

    const rawAmount = amountInput.trim();
    const parsedAmount = rawAmount ? Number(rawAmount) : null;
    if (rawAmount && (!Number.isFinite(parsedAmount) || (parsedAmount ?? 0) < 0)) {
      showToast('⚠️ กรุณากรอกจำนวนเงินเป็นตัวเลขที่ถูกต้อง');
      return;
    }

    const parsedTimestamp = fromDatetimeLocalValue(dateTimeInput);
    const finalTier = pickHigherSupporterTier(
      tier,
      !hideAmount && projectedTotal > 0 ? calculateSupporterTierFromAmount(projectedTotal) : 'supporter'
    );

    setSubmitting(true);
    try {
      if (cleanedWebhook !== readDonationWebhookUrl()) {
        writeDonationWebhookUrl(cleanedWebhook);
      }

      const cleanUserId = userIdInput.trim();
      const payloadInput = {
        name: cleanName,
        tier: finalTier,
        amount: parsedAmount,
        hideAmount,
        note: note.trim(),
        userId: cleanUserId && isSafeDbKey(cleanUserId) ? cleanUserId : null,
        createdAt: parsedTimestamp ?? (editingId ? undefined : Date.now()),
      };

      const saved = editingId
        ? await updateSupporterInFirebase(editingId, payloadInput, { isAdmin })
        : await saveSupporterToFirebase(payloadInput, { isAdmin });

      if (!saved.ok || !saved.entry) {
        showToast(`⚠️ บันทึกผู้สนับสนุนไม่สำเร็จ: ${saved.error || 'กรุณาตรวจสอบสิทธิ์ Firebase Rules'}`);
        return;
      }

      let discordStatus = '';
      const shouldSendWebhook = Boolean(cleanedWebhook) && (!editingId || sendWebhookOnEdit);
      if (shouldSendWebhook) {
        const sent = await sendDonationThankYouWebhook(cleanedWebhook, saved.entry);
        discordStatus = sent.ok
          ? ' และส่งการ์ดขอบคุณเข้า Discord แล้ว!'
          : ` (แต่ส่ง Discord ไม่สำเร็จ: ${sent.error || 'error'})`;
      }

      showToast(
        editingId
          ? `✅ อัปเดตรายการ "${saved.entry.name}" เรียบร้อย${discordStatus}`
          : `✅ บันทึก "${saved.entry.name}" เรียบร้อย${discordStatus}`
      );
      resetForm();
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string, displayName: string) => {
    if (!isAdmin) {
      showToast('⛔ เฉพาะแอดมินเท่านั้นที่สามารถลบรายการบริจาคได้');
      return;
    }
    setDeletingId(id);
    try {
      const res = await deleteSupporterFromFirebase(id, { isAdmin });
      if (res.ok) {
        if (editingId === id) resetForm();
        showToast(`🗑️ ลบรายการ "${displayName}" แล้ว`);
      } else {
        showToast(`⚠️ ลบไม่สำเร็จ: ${res.error || 'error'}`);
      }
    } finally {
      setDeletingId(null);
    }
  };

  if (!isAdmin) {
    return (
      <div className="rounded-2xl border border-rose-500/30 bg-rose-500/5 p-4 flex items-center gap-2.5 text-xs text-rose-700 dark:text-rose-300">
        <ShieldAlert className="w-4 h-4 shrink-0" />
        <span>เฉพาะบัญชีแอดมินที่ยืนยันตัวตนแล้วเท่านั้นที่สามารถเพิ่ม แก้ไข หรือลบรายการบริจาคได้</span>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 dark:bg-[#111A2E]/70 p-4 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
            <Heart className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div>
            <h3 className="font-semibold text-sm text-slate-900 dark:text-white">
              จัดการผู้สนับสนุน &amp; ประวัติการบริจาค
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              บันทึกแยกเป็นรายการประวัติ (Log) และรวมยอดอัตโนมัติตามชื่อเพื่อจัดอันดับ Top บนหน้าเว็บ
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 text-[10px] font-num">
          <span className="px-2 py-0.5 rounded-full bg-amber-500/12 border border-amber-400/35 text-amber-700 dark:text-amber-300 font-bold">
            รวม {formatNum(totalVisibleAmount)} ฿
          </span>
          <span className="px-2 py-0.5 rounded-full bg-emerald-500/12 border border-emerald-400/35 text-emerald-700 dark:text-emerald-300 font-bold">
            {topSupporters.length} คน / {entries.length} ครั้ง
          </span>
        </div>
      </div>

      {/* Add / Edit Form */}
      <form
        ref={formTopRef}
        onSubmit={handleSubmit}
        className={`rounded-2xl border p-3.5 space-y-3 transition-colors ${
          editingId
            ? 'border-sky-400/55 bg-sky-500/5 dark:bg-sky-950/20'
            : 'border-slate-200/80 dark:border-slate-700/70 bg-white/70 dark:bg-slate-950/35'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-800 dark:text-white">
            {editingId ? '✏️ แก้ไขรายการบริจาค' : '➕ เพิ่มรายการบริจาคใหม่'}
          </span>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>ยกเลิกการแก้ไข</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
              ชื่อผู้สนับสนุน <span className="text-rose-500">*</span>
            </span>
            <input
              type="text"
              list="bgt-existing-supporters"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
              required
              placeholder="พิมพ์หรือเลือกจากรายชื่อเดิม..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
            <datalist id="bgt-existing-supporters">
              {uniqueNames.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 flex items-center justify-between gap-2">
              <span>ระดับยศ</span>
              {!hideAmount && projectedTotal > 0 && (
                <button
                  type="button"
                  onClick={() => setTier(suggestedTier)}
                  className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  <Sparkles className="w-2.5 h-2.5" />
                  <span>แนะนำ: {resolveSupporterTier(suggestedTier).label.th}</span>
                </button>
              )}
            </span>
            <select
              value={tier}
              onChange={(e) => setTier(e.target.value as SupporterTierId)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            >
              {SUPPORTER_TIERS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.emoji} {opt.label.th} {opt.minAmount > 0 ? `(${opt.minAmount}+ ฿)` : ''}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Live Match & Total Preview */}
        {matchedSupporter && (
          <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-200 flex flex-wrap items-center justify-between gap-2">
            <span>
              🔗 พบรายชื่อเดิม <strong>&quot;{matchedSupporter.name}&quot;</strong> ({matchedSupporter.donationCount} ครั้ง • ยอดเดิม{' '}
              <span className="font-num font-bold">{formatNum(matchedSupporter.totalAmount)} ฿</span>)
            </span>
            {!hideAmount && (
              <span className="font-num font-bold">
                ยอดรวมใหม่ → {formatNum(projectedTotal)} ฿
              </span>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
              จำนวนเงิน (฿, ครั้งนี้)
            </span>
            <input
              type="number"
              min="0"
              step="1"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              placeholder="เช่น 100"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3 py-2 text-xs text-slate-900 dark:text-white font-num focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1">
              <Clock className="w-3 h-3 text-slate-400" />
              <span>วันที่ / เวลา</span>
            </span>
            <input
              type="datetime-local"
              value={dateTimeInput}
              onChange={(e) => setDateTimeInput(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-2.5 py-2 text-xs text-slate-900 dark:text-white font-num focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
          </label>

          <button
            type="button"
            role="switch"
            aria-checked={hideAmount}
            onClick={() => setHideAmount((v) => !v)}
            className={`h-[34px] px-3 rounded-xl border flex items-center justify-between gap-2 text-xs font-medium cursor-pointer transition-colors ${
              hideAmount
                ? 'border-sky-400/50 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/80 text-slate-600 dark:text-slate-300'
            }`}
          >
            <span className="truncate">ซ่อนยอดเงิน</span>
            <span
              className={`relative inline-flex h-4 w-7 shrink-0 rounded-full transition-colors ${
                hideAmount ? 'bg-sky-500' : 'bg-slate-300 dark:bg-slate-600'
              }`}
            >
              <span
                className={`inline-block h-3 w-3 transform rounded-full bg-white shadow transition-transform mt-0.5 ${
                  hideAmount ? 'translate-x-3.5' : 'translate-x-0.5'
                }`}
              />
            </span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1">
              <UserCheck className="w-3 h-3 text-sky-500" />
              <span>เชื่อมบัญชีผู้ใช้ UID (ไม่บังคับ)</span>
            </span>
            <input
              type="text"
              list="bgt-known-user-uids"
              value={userIdInput}
              onChange={(e) => setUserIdInput(e.target.value)}
              maxLength={128}
              placeholder="เว้นว่างได้หากไม่เชื่อมโปรไฟล์"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3 py-2 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500/40"
            />
            <datalist id="bgt-known-user-uids">
              {Object.entries(usersCache).map(([uid, u]) => (
                <option key={uid} value={uid}>
                  {u.customName || u.name || uid}
                </option>
              ))}
            </datalist>
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
              ข้อความขอบคุณ / หมายเหตุ
            </span>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={300}
              rows={2}
              placeholder="ขอบคุณมากๆ เลยนะครับ เป็นกำลังใจให้ทีมแปลมาก!"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3 py-2 text-xs text-slate-900 dark:text-white resize-none focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
          </label>
        </div>

        {editingId && (
          <label className="inline-flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={sendWebhookOnEdit}
              onChange={(e) => setSendWebhookOnEdit(e.target.checked)}
              className="accent-sky-500"
            />
            <span>ส่งแจ้งเตือน Discord ซ้ำหลังแก้ไขรายการนี้</span>
          </label>
        )}

        {/* Local-only Discord Donation Webhook URL */}
        <div className="rounded-xl border border-slate-200/80 dark:border-slate-700/70 bg-white/70 dark:bg-slate-950/40 p-2.5 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
              <Webhook className="w-3.5 h-3.5 text-sky-500 shrink-0" />
              <span>Discord Donation Webhook URL</span>
            </span>
            <span className="text-[10px] text-slate-500 dark:text-slate-400">
              เก็บไว้เฉพาะเครื่องนี้ (localStorage)
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <input
              type={showWebhook ? 'text' : 'password'}
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              placeholder="https://discord.com/api/webhooks/..."
              autoComplete="off"
              className="flex-1 min-w-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-[11px] font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500/40"
            />
            <button
              type="button"
              onClick={() => setShowWebhook((v) => !v)}
              aria-label={showWebhook ? 'ซ่อน Webhook URL' : 'แสดง Webhook URL'}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
            >
              {showWebhook ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={handleSaveWebhook}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-sky-400/40 bg-sky-500/12 hover:bg-sky-500/22 text-sky-700 dark:text-sky-300 text-[11px] font-semibold cursor-pointer shrink-0"
            >
              <Save className="w-3 h-3" />
              <span>บันทึก URL</span>
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl disabled:opacity-60 text-white text-xs font-bold transition-colors cursor-pointer ${
            editingId ? 'bg-sky-600 hover:bg-sky-500' : 'bg-emerald-600 hover:bg-emerald-500'
          }`}
        >
          {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : editingId ? <Save className="w-4 h-4" /> : <Send className="w-4 h-4" />}
          <span>
            {submitting
              ? 'กำลังบันทึก...'
              : editingId
                ? 'บันทึกการแก้ไขรายการบริจาค'
                : 'บันทึก & ส่งแจ้งเตือน'}
          </span>
        </button>
      </form>

      {/* Full Supporters History & Top Aggregated View */}
      <div className="pt-2 border-t border-emerald-500/20 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1 p-0.5 rounded-xl bg-white/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setListTab('recent')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                listTab === 'recent'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Clock className="w-3 h-3" />
              <span>ประวัติทั้งหมด ({entries.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setListTab('top')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                listTab === 'top'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Trophy className="w-3 h-3" />
              <span>ยอดรวมรายคน ({topSupporters.length})</span>
            </button>
          </div>

          <div className="relative flex-1 min-w-[160px] max-w-[220px]">
            <Search className="w-3 h-3 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาชื่อ..."
              className="w-full pl-7 pr-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
          </div>
        </div>

        {loading ? (
          <div className="text-[11px] text-slate-500">กำลังโหลด...</div>
        ) : listTab === 'recent' ? (
          filteredRecent.length === 0 ? (
            <div className="text-[11px] text-slate-500 dark:text-slate-400 py-3 text-center">
              ไม่พบรายการบริจาค
            </div>
          ) : (
            <div className="space-y-1.5 max-h-[380px] overflow-y-auto pr-1 bgt-scroll">
              {filteredRecent.map((s) => {
                const meta = resolveSupporterTier(s.tier);
                const isEditing = editingId === s.id;
                return (
                  <div
                    key={s.id}
                    className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-xs transition-colors ${
                      isEditing
                        ? 'border-sky-400 bg-sky-500/10'
                        : 'border-slate-200/80 dark:border-slate-700/70 bg-white/80 dark:bg-slate-900/60'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-slate-900 dark:text-white truncate">
                          {s.name}
                        </span>
                        {s.userId && (
                          <span
                            title={`เชื่อมบัญชี: ${s.userId}`}
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-sky-500/15 border border-sky-400/35 text-sky-700 dark:text-sky-300 text-[9px] font-semibold"
                          >
                            <UserCheck className="w-2.5 h-2.5" />
                            <span>เชื่อมบัญชี</span>
                          </span>
                        )}
                        <span
                          className={`inline-flex items-center gap-1 px-1.5 py-0.2 rounded-md border text-[9.5px] font-semibold ${meta.badgeClass}`}
                        >
                          {meta.emoji} {meta.label.th}
                        </span>
                        {!s.hideAmount && typeof s.amount === 'number' && s.amount > 0 ? (
                          <span className="text-[10.5px] font-num font-bold text-emerald-600 dark:text-emerald-400">
                            {formatNum(s.amount)} ฿
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-400">(ซ่อนยอด)</span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 text-[10px] font-num text-slate-400">
                        <span>{formatSupporterDateTime(s.createdAt, 'th')}</span>
                        {s.note && (
                          <span className="font-sans text-slate-500 dark:text-slate-400 truncate max-w-[260px]">
                            • {s.note}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleStartEdit(s)}
                        aria-label={`แก้ไข ${s.name}`}
                        title="แก้ไขรายการนี้"
                        className="p-1.5 rounded-lg text-sky-500 hover:bg-sky-500/10 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === s.id}
                        onClick={() => void handleDelete(s.id, s.name)}
                        aria-label={`ลบ ${s.name}`}
                        title="ลบรายการนี้"
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 disabled:opacity-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : filteredTop.length === 0 ? (
          <div className="text-[11px] text-slate-500 dark:text-slate-400 py-3 text-center">
            ไม่พบรายชื่อผู้สนับสนุน
          </div>
        ) : (
          <div className="space-y-1.5 max-h-[380px] overflow-y-auto pr-1 bgt-scroll">
            {filteredTop.map((s) => {
              const meta = resolveSupporterTier(s.tier);
              return (
                <div
                  key={s.key}
                  className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-xs ${
                    s.rank === 1
                      ? 'border-amber-400/65 bg-amber-500/10'
                      : 'border-slate-200/80 dark:border-slate-700/70 bg-white/80 dark:bg-slate-900/60'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <span className="font-num font-bold text-[11px] text-amber-600 dark:text-amber-300 w-7 shrink-0 inline-flex items-center gap-0.5">
                      {s.rank === 1 && <Crown className="w-3 h-3 shrink-0" />}
                      #{s.rank}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-slate-900 dark:text-white truncate">
                          {s.name}
                        </span>
                        {s.userId && (
                          <span
                            title={`เชื่อมบัญชี: ${s.userId}`}
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-sky-500/15 border border-sky-400/35 text-sky-700 dark:text-sky-300 text-[9px] font-semibold"
                          >
                            <UserCheck className="w-2.5 h-2.5" />
                            <span>เชื่อมบัญชี</span>
                          </span>
                        )}
                        <span
                          className={`inline-flex items-center gap-1 px-1.5 py-0.2 rounded-md border text-[9.5px] font-semibold ${meta.badgeClass}`}
                        >
                          {meta.emoji} {meta.label.th}
                        </span>
                        <span className="text-[10px] font-num text-slate-400">
                          {s.donationCount} ครั้ง
                        </span>
                      </div>
                      <div className="text-[10px] font-num text-slate-400">
                        ล่าสุด: {formatSupporterDateTime(s.latestAt, 'th')}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-num font-extrabold text-xs text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                      {s.hasVisibleAmount ? `${formatNum(s.totalAmount)} ฿` : 'ซ่อนยอด'}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleQuickAddForName(s.name)}
                      title="เพิ่มรายการบริจาคใหม่ให้คนนี้"
                      className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>เพิ่ม</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
