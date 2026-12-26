import { useState } from 'react';
import { Flag, X } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { getQuizReportReasonLabel, pickLang } from '../lib/i18n';
import { QUIZ_REPORT_REASON_META, type QuizQuestion, type QuizReportReason } from '../lib/quiz';

interface QuizReportModalProps {
  open: boolean;
  question: QuizQuestion | null;
  reporterName: string;
  reporterUid?: string;
  onClose: () => void;
  onSubmit: (payload: {
    questionId: string;
    prompt: string;
    reason: QuizReportReason;
    detail: string;
    reporterName: string;
    reporterUid?: string;
  }) => Promise<boolean>;
}

const REASONS: QuizReportReason[] = ['broken_image', 'silent_audio', 'wrong_answer', 'other'];

export function QuizReportModal({
  open,
  question,
  reporterName,
  reporterUid,
  onClose,
  onSubmit,
}: QuizReportModalProps) {
  const { siteLang } = useApp();
  const [reason, setReason] = useState<QuizReportReason>('broken_image');
  const [detail, setDetail] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const t = (th: string, en: string, ja: string) => pickLang(siteLang, { th, en, ja });

  if (!open || !question) return null;

  const handleSend = async () => {
    setSubmitting(true);
    try {
      const ok = await onSubmit({
        questionId: question.id,
        prompt: question.prompt,
        reason,
        detail: detail.trim(),
        reporterName,
        reporterUid,
      });
      if (ok) {
        setDetail('');
        setReason('broken_image');
        onClose();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      id="quizReportModal"
      className="fixed inset-0 z-[80] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl border border-rose-500/40 bg-white dark:bg-[#0F172A] shadow-2xl p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
            <Flag className="w-5 h-5 shrink-0" />
            <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
              {t('แจ้งปัญหาโจทย์ข้อนี้', 'Report This Question', 'この問題を報告')}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('ปิดหน้าต่างแจ้งปัญหา', 'Close report modal', '報告ウィンドウを閉じる')}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-3 text-xs text-slate-600 dark:text-slate-300">
          <div className="font-semibold text-slate-900 dark:text-white line-clamp-2">
            {question.prompt}
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            {t('เลือกปัญหาที่พบ', 'Select issue type', '問題の種類を選択')}
          </label>
          <div className="grid grid-cols-1 gap-1.5">
            {REASONS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setReason(r)}
                className={`text-left px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                  reason === r
                    ? 'border-rose-500 bg-rose-500/12 text-rose-700 dark:text-rose-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {getQuizReportReasonLabel(r, QUIZ_REPORT_REASON_META[r], siteLang)}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            {t('รายละเอียดเพิ่มเติม (ไม่บังคับ)', 'Additional details (optional)', '詳細（任意）')}
          </label>
          <textarea
            rows={2}
            maxLength={300}
            value={detail}
            onChange={(e) => setDetail(e.target.value)}
            placeholder={t(
              'เช่น เสียงเบาเกินไป หรือรูปภาพโหลดไม่ขึ้น...',
              'e.g., Audio is too quiet or image failed to load...',
              '例：音が小さすぎる、画像が表示されない など...'
            )}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
          />
        </div>

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
          >
            {t('ยกเลิก', 'Cancel', 'キャンセル')}
          </button>
          <button
            type="button"
            id="btnSubmitQuizReport"
            disabled={submitting}
            onClick={handleSend}
            className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
          >
            {submitting
              ? t('กำลังส่ง...', 'Sending...', '送信中...')
              : t('ส่งรายงานปัญหา', 'Submit Report', '報告を送信')}
          </button>
        </div>
      </div>
    </div>
  );
}
