import { useState } from 'react';
import {
  Eye,
  EyeOff,
  Heart,
  Loader2,
  Save,
  Send,
  Trash2,
  Webhook,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import {
  SUPPORTER_TIERS,
  deleteSupporterFromFirebase,
  isValidDiscordWebhookUrl,
  readDonationWebhookUrl,
  resolveSupporterTier,
  saveSupporterToFirebase,
  sendDonationThankYouWebhook,
  useRecentSupporters,
  writeDonationWebhookUrl,
  type SupporterTierId,
} from '../lib/supporters';

export function SupporterAdminForm() {
  const { showToast } = useApp();
  const { supporters, loading } = useRecentSupporters(5);

  const [name, setName] = useState('');
  const [tier, setTier] = useState<SupporterTierId>('supporter');
  const [amountInput, setAmountInput] = useState('');
  const [hideAmount, setHideAmount] = useState(false);
  const [note, setNote] = useState('');

  const [webhookUrl, setWebhookUrl] = useState<string>(() => readDonationWebhookUrl());
  const [showWebhook, setShowWebhook] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleSaveWebhook = () => {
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
    const cleanName = name.trim();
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

    setSubmitting(true);
    try {
      // Persist webhook URL locally in this admin browser only.
      if (cleanedWebhook !== readDonationWebhookUrl()) {
        writeDonationWebhookUrl(cleanedWebhook);
      }

      const saved = await saveSupporterToFirebase({
        name: cleanName,
        tier,
        amount: parsedAmount,
        hideAmount,
        note: note.trim(),
      });

      if (!saved.ok || !saved.entry) {
        showToast(`⚠️ บันทึกผู้สนับสนุนไม่สำเร็จ: ${saved.error || 'กรุณาตรวจสอบสิทธิ์ Firebase Rules'}`);
        return;
      }

      let discordStatus = '';
      if (cleanedWebhook) {
        const sent = await sendDonationThankYouWebhook(cleanedWebhook, saved.entry);
        discordStatus = sent.ok
          ? ' และส่งการ์ดขอบคุณเข้า Discord แล้ว!'
          : ` (แต่ส่ง Discord ไม่สำเร็จ: ${sent.error || 'error'})`;
      }

      showToast(`✅ บันทึก "${saved.entry.name}" เรียบร้อย${discordStatus}`);
      setName('');
      setAmountInput('');
      setNote('');
      setHideAmount(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string, displayName: string) => {
    setDeletingId(id);
    try {
      const res = await deleteSupporterFromFirebase(id);
      if (res.ok) {
        showToast(`🗑️ ลบรายการ "${displayName}" แล้ว`);
      } else {
        showToast(`⚠️ ลบไม่สำเร็จ: ${res.error || 'error'}`);
      }
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 dark:bg-[#111A2E]/70 p-4 space-y-4">
      <div className="flex items-start gap-2.5">
        <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
          <Heart className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
        </div>
        <div>
          <h3 className="font-semibold text-sm text-slate-900 dark:text-white">
            บันทึกผู้สนับสนุน &amp; แจ้งเตือนขอบคุณเข้า Discord
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            บันทึกชื่อผู้สนับสนุนขึ้นบอร์ดแถบขวาหน้าหลัก และส่งการ์ดขอบคุณเข้า Discord (ถ้าตั้งค่า Webhook ไว้)
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
              ชื่อผู้สนับสนุน <span className="text-rose-500">*</span>
            </span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
              required
              placeholder="เช่น คุณสมชาย"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
              ระดับยศ
            </span>
            <select
              value={tier}
              onChange={(e) => setTier(e.target.value as SupporterTierId)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            >
              {SUPPORTER_TIERS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.emoji} {opt.label.th}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
              จำนวนเงิน (บาท, ไม่บังคับ)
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
            <span className="truncate">ซ่อนยอดเงินจากสาธารณะ</span>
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

        <label className="block space-y-1">
          <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
            ข้อความขอบคุณสั้นๆ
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

        {/* Local-only Discord Donation Webhook URL */}
        <div className="rounded-xl border border-slate-200/80 dark:border-slate-700/70 bg-white/70 dark:bg-slate-950/40 p-3 space-y-2">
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
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-bold transition-colors cursor-pointer"
        >
          {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          <span>{submitting ? 'กำลังบันทึก...' : 'บันทึก & ส่งแจ้งเตือน'}</span>
        </button>
      </form>

      {/* Latest saved supporters preview */}
      <div className="pt-2 border-t border-emerald-500/20 space-y-2">
        <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
          รายชื่อผู้สนับสนุนล่าสุด ({supporters.length})
        </div>
        {loading ? (
          <div className="text-[11px] text-slate-500">กำลังโหลด...</div>
        ) : supporters.length === 0 ? (
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            ยังไม่มีรายชื่อผู้สนับสนุนที่บันทึกไว้
          </div>
        ) : (
          <div className="space-y-1.5">
            {supporters.map((s) => {
              const meta = resolveSupporterTier(s.tier);
              return (
                <div
                  key={s.id}
                  className="rounded-xl border border-slate-200/80 dark:border-slate-700/70 bg-white/80 dark:bg-slate-900/60 px-3 py-2 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold text-slate-900 dark:text-white truncate">
                        {s.name}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[10px] font-semibold ${meta.badgeClass}`}
                      >
                        {meta.emoji} {meta.label.th}
                      </span>
                      {!s.hideAmount && typeof s.amount === 'number' && s.amount > 0 && (
                        <span className="text-[10px] font-num font-semibold text-emerald-600 dark:text-emerald-400">
                          {s.amount.toLocaleString('en-US')} ฿
                        </span>
                      )}
                      {s.hideAmount && (
                        <span className="text-[10px] text-slate-400">(ซ่อนยอด)</span>
                      )}
                    </div>
                    {s.note && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {s.note}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={deletingId === s.id}
                    onClick={() => void handleDelete(s.id, s.name)}
                    aria-label={`ลบ ${s.name}`}
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 disabled:opacity-50 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
