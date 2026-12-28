import { useEffect, useState } from 'react';
import { AlertTriangle, ArrowRight, ExternalLink, Loader2, RefreshCw, Sparkles, X } from 'lucide-react';
import { pickLang, type SiteLang } from '../lib/i18n';
import {
  findFallbackGameCover,
  isDiscordCdnUrlExpired,
  isExpiringDiscordCdnUrl,
  sanitizeSafeHref,
  sanitizeSafeImageSrc,
} from '../lib/rules';
import type { ProjectStatus, TranslationProject } from '../lib/types';
import { SmartImage } from './SmartImage';

export interface PromoteCandidate {
  source: 'discord' | 'web';
  title: string;
  cover: string;
  url: string;
  genre: string;
  note: string;
}

interface PromoteToTrackerModalProps {
  candidate: PromoteCandidate | null;
  siteLang: SiteLang;
  onClose: () => void;
  onConfirm: (payload: Partial<TranslationProject>) => Promise<boolean>;
}

export function PromoteToTrackerModal({
  candidate,
  siteLang,
  onClose,
  onConfirm,
}: PromoteToTrackerModalProps) {
  const t = <T,>(values: { th: T; en: T; ja: T; ko?: T; zh?: T }) => pickLang(siteLang, values);

  const [title, setTitle] = useState('');
  const [cover, setCover] = useState('');
  const [url, setUrl] = useState('');
  const [note, setNote] = useState('');
  const [genre, setGenre] = useState('VN');
  const [status, setStatus] = useState<'translating' | 'updating'>('translating');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!candidate) return;
    setTitle(candidate.title);
    setCover(candidate.cover);
    setUrl(candidate.url);
    setNote(candidate.note);
    setGenre(candidate.genre || 'VN');
    setStatus('translating');
    setSubmitting(false);
  }, [candidate]);

  useEffect(() => {
    if (!candidate) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [candidate, onClose, submitting]);

  if (!candidate) return null;

  const previewCover = sanitizeSafeImageSrc(cover);
  const fallbackCover = findFallbackGameCover(title || candidate.title);
  const isDiscordCover = isExpiringDiscordCdnUrl(cover);
  const isDiscordCoverExpired = isDiscordCover && isDiscordCdnUrlExpired(cover);
  const safeUrl = sanitizeSafeHref(url);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle || submitting) return;
    setSubmitting(true);
    try {
      const ok = await onConfirm({
        title: cleanTitle.slice(0, 120),
        cover: previewCover,
        url: safeUrl,
        status: status as ProjectStatus,
        progress: 0,
        genre: genre.trim().slice(0, 20) || 'VN',
        note: note.trim().slice(0, 500),
        hidden: false,
      });
      if (ok) {
        onClose();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="promote-tracker-title"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto bgt-scroll rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2E] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 p-5 border-b border-slate-100 dark:border-slate-800">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-emerald-600 dark:text-emerald-400">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>LIVE TRANSLATION TRACKER</span>
            </div>
            <h3
              id="promote-tracker-title"
              className="font-display font-bold text-lg text-slate-900 dark:text-white mt-0.5"
            >
              {t({
                th: 'ย้ายไปยังโปรเจกต์กำลังทำ / อัปเดต',
                en: 'Promote to Translation Tracker',
                ja: '翻訳トラッカーへ追加',
              })}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {t({
                th: 'โพสต์เดิมและยอดโหวตจะยังคงเก็บไว้ในหน้าขอเกมตามเดิมครับ',
                en: 'The original request post and votes will stay intact on the Request Board.',
                ja: '元のリクエスト投稿と投票数はそのまま残ります。',
              })}
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label={t({ th: 'ปิด', en: 'Close', ja: '閉じる' })}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0 disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {(previewCover || fallbackCover) && (
            <div className="aspect-[16/9] w-full rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900">
              <SmartImage
                src={previewCover}
                fallbackSrc={fallbackCover}
                alt={title || candidate.title}
                className="w-full h-full object-cover"
              />
            </div>
          )}

          {/* Status selector: translating vs updating */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
              {t({ th: 'สถานะเริ่มต้น', en: 'Initial Status', ja: '初期ステータス' })}
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setStatus('translating')}
                className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                  status === 'translating'
                    ? 'bg-sky-500/15 border-sky-500 text-sky-700 dark:text-sky-300 ring-2 ring-sky-500/25'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-sky-400 shrink-0" />
                <span>{t({ th: 'กำลังแปล', en: 'Translating', ja: '翻訳中' })}</span>
              </button>
              <button
                type="button"
                onClick={() => setStatus('updating')}
                className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                  status === 'updating'
                    ? 'bg-purple-500/15 border-purple-500 text-purple-700 dark:text-purple-300 ring-2 ring-purple-500/25'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                }`}
              >
                <RefreshCw className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                <span>{t({ th: 'กำลังอัปเดต', en: 'Updating', ja: '更新中' })}</span>
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="promote-title" className="block text-xs font-bold text-slate-700 dark:text-slate-200">
              {t({ th: 'ชื่อเกม', en: 'Game Title', ja: 'ゲーム名' })}
            </label>
            <input
              id="promote-title"
              type="text"
              required
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2 space-y-1.5">
              <label htmlFor="promote-cover" className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                {t({ th: 'ลิงก์รูปปก (ไม่บังคับ)', en: 'Cover Image URL (optional)', ja: 'カバー画像URL（任意）' })}
              </label>
              <input
                id="promote-cover"
                type="text"
                value={cover}
                onChange={(e) => setCover(e.target.value)}
                placeholder="https://..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="promote-genre" className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                {t({ th: 'ประเภท', en: 'Genre', ja: 'ジャンル' })}
              </label>
              <select
                id="promote-genre"
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              >
                <option value="VN">VN</option>
                <option value="RPG">RPG</option>
                <option value="ADV">ADV</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          {isDiscordCover && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2.5 text-[11px] text-amber-800 dark:text-amber-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
              <div className="space-y-1 min-w-0 flex-1">
                <p className="font-semibold">
                  {isDiscordCoverExpired
                    ? t({
                        th: 'ลิงก์รูปจาก Discord นี้หมดอายุแล้ว',
                        en: 'This Discord image link has already expired.',
                        ja: 'このDiscord画像リンクは期限切れです。',
                        ko: '이 Discord 이미지 링크는 이미 만료되었습니다.',
                        zh: '此 Discord 图片链接已过期。',
                      })
                    : t({
                        th: 'ลิงก์รูปจาก Discord เป็นลิงก์ชั่วคราว (หมดอายุใน ~24 ชม.)',
                        en: 'Discord attachment links are temporary (~24h expiry).',
                        ja: 'Discordの画像リンクは一時的です（約24時間で期限切れ）。',
                        ko: 'Discord 첨부 이미지 링크는 임시입니다 (약 24시간 후 만료).',
                        zh: 'Discord 附件图片链接为临时链接（约 24 小时后过期）。',
                      })}
                </p>
                <p className="text-amber-700/90 dark:text-amber-200/80">
                  {t({
                    th: 'แนะนำให้เปลี่ยนเป็นลิงก์ถาวร เช่น รูปปกจาก itch.io หรือ images/... ก่อนบันทึกครับ',
                    en: 'Replace it with a permanent URL (e.g., itch.io cover or images/...) to prevent broken images.',
                    ja: '画像切れを防ぐため、itch.ioのURLや images/... などの恒久リンクへの変更をおすすめします。',
                    ko: '이미지가 깨지지 않도록 itch.io 표지 URL이나 images/... 같은 영구 링크로 교체하는 것을 권장합니다.',
                    zh: '建议替换为永久链接（如 itch.io 封面或 images/...）以防止图片失效。',
                  })}
                </p>
                <button
                  type="button"
                  onClick={() => setCover('')}
                  className="inline-flex items-center gap-1 font-bold underline hover:opacity-80 cursor-pointer"
                >
                  {t({
                    th: 'ล้างลิงก์ชั่วคราว',
                    en: 'Clear temporary link',
                    ja: '一時リンクを消去',
                    ko: '임시 링크 지우기',
                    zh: '清除临时链接',
                  })}
                </button>
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="promote-url" className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                {candidate.source === 'discord'
                  ? t({ th: 'ลิงก์โพสต์ Discord / หน้าเกม', en: 'Discord Thread / Game URL', ja: 'Discordスレッド / ゲームURL' })
                  : t({ th: 'ลิงก์หน้าเกม / อ้างอิง', en: 'Game / Reference URL', ja: 'ゲーム / 参照URL' })}
              </label>
              {safeUrl && (
                <a
                  href={safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  <span>{t({ th: 'เปิดลิงก์', en: 'Open', ja: '開く' })}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
            <input
              id="promote-url"
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="promote-note" className="block text-xs font-bold text-slate-700 dark:text-slate-200">
              {t({ th: 'หมายเหตุ (ไม่บังคับ)', en: 'Note (optional)', ja: 'メモ（任意）' })}
            </label>
            <textarea
              id="promote-note"
              rows={2}
              maxLength={500}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40 resize-none"
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
            >
              {t({ th: 'ยกเลิก', en: 'Cancel', ja: 'キャンセル' })}
            </button>
            <button
              type="submit"
              disabled={submitting || !title.trim()}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <ArrowRight className="w-3.5 h-3.5" />
              )}
              <span>
                {submitting
                  ? t({ th: 'กำลังบันทึก...', en: 'Saving...', ja: '保存中...' })
                  : status === 'updating'
                    ? t({ th: 'ยืนยันเพิ่ม (กำลังอัปเดต)', en: 'Add as Updating', ja: '更新中で追加' })
                    : t({ th: 'ยืนยันเพิ่ม (กำลังแปล)', en: 'Add as Translating', ja: '翻訳中で追加' })}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
