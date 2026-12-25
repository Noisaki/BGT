import { useState } from 'react';
import { Copy, Download, Share2 } from 'lucide-react';
import {
  QUIZ_DIFFICULTY_META,
  STREAK_START_COUNT,
  buildQuizShareEmojiGrid,
  buildQuizShareText,
  getBangkokDateKey,
  type QuizChallengeMode,
  type QuizDifficulty,
} from '../lib/quiz';

interface QuizShareCardProps {
  playerName: string;
  records: readonly { isCorrect: boolean; skipped?: boolean }[];
  totalScore: number;
  totalTimeSec: number;
  difficulty: QuizDifficulty;
  challengeMode: QuizChallengeMode;
  maxStreak: number;
  onNotify: (msg: string) => void;
}

function drawResultCardPng(props: Omit<QuizShareCardProps, 'onNotify'>): string {
  const width = 1080;
  const height = 600;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Deep slate-emerald editorial background
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#09101f');
  bg.addColorStop(0.55, '#0f172a');
  bg.addColorStop(1, '#062c22');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle decorative border
  ctx.strokeStyle = 'rgba(16, 185, 129, 0.45)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(28, 28, width - 56, height - 56, 32);
  ctx.stroke();

  // Accent bar
  ctx.fillStyle = '#10b981';
  ctx.fillRect(72, 72, 92, 8);

  // Brand & Mode
  const modeLabel =
    props.challengeMode === 'daily'
      ? `DAILY QUIZ • ${getBangkokDateKey()}`
      : props.challengeMode === 'all_mix'
        ? 'ALL-MIX CHALLENGE • ×1.3 BONUS'
        : 'SELECTED GAMES MODE';

  ctx.fillStyle = '#6ee7b7';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(`BGT QUIZ  |  ${modeLabel}`, 72, 122);

  // Player Name
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 42px sans-serif';
  ctx.fillText((props.playerName || 'ผู้เล่น BGT').slice(0, 32), 72, 186);

  // Big Score
  ctx.fillStyle = '#34d399';
  ctx.font = 'bold 92px sans-serif';
  ctx.fillText(`${props.totalScore.toLocaleString()}`, 72, 298);

  const scoreWidth = ctx.measureText(`${props.totalScore.toLocaleString()}`).width;
  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText('แต้ม', 88 + scoreWidth, 292);

  // Stats Row
  const correct = props.records.filter((r) => r.isCorrect).length;
  const skipped = props.records.filter((r) => r.skipped).length;
  const diffLabel = QUIZ_DIFFICULTY_META[props.difficulty].label;
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '28px sans-serif';
  const statLine = [
    `ถูก ${correct}/${props.records.length} ข้อ`,
    skipped > 0 ? `ข้าม ${skipped}` : null,
    `เวลา ${props.totalTimeSec.toFixed(1)} วิ`,
    diffLabel,
    props.challengeMode === 'all_mix' && props.maxStreak >= STREAK_START_COUNT
      ? `Streak ${props.maxStreak}`
      : null,
  ]
    .filter(Boolean)
    .join('  •  ');
  ctx.fillText(statLine, 72, 356);

  // Visual Colored Result Squares
  const boxSize = 54;
  const gap = 14;
  const startX = 72;
  const startY = 398;
  props.records.slice(0, 12).forEach((rec, i) => {
    const x = startX + i * (boxSize + gap);
    ctx.fillStyle = rec.skipped ? '#475569' : rec.isCorrect ? '#10b981' : '#f43f5e';
    ctx.beginPath();
    ctx.roundRect(x, startY, boxSize, boxSize, 12);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(rec.skipped ? '»' : rec.isCorrect ? '✓' : '×', x + boxSize / 2, startY + boxSize / 2 + 1);
  });
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // Footer
  ctx.fillStyle = '#94a3b8';
  ctx.font = '24px sans-serif';
  ctx.fillText('Ben the Game Translator  •  noisaki.github.io/BGT/#/quiz', 72, 524);

  return canvas.toDataURL('image/png');
}

export function QuizShareCard({
  playerName,
  records,
  totalScore,
  totalTimeSec,
  difficulty,
  challengeMode,
  maxStreak,
  onNotify,
}: QuizShareCardProps) {
  const [copied, setCopied] = useState(false);
  const emojis = buildQuizShareEmojiGrid(records);
  const shareText = buildQuizShareText({
    records,
    totalScore,
    difficulty,
    challengeMode,
    maxStreak,
  });

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      onNotify('📋 คัดลอกสรุปผลพร้อมอีโมจิแล้ว! นำไปแชร์ต่อได้เลย');
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      onNotify('⚠️ เบราว์เซอร์ไม่อนุญาตให้คัดลอกอัตโนมัติ');
    }
  };

  const handleDownloadPng = () => {
    try {
      const dataUrl = drawResultCardPng({
        playerName,
        records,
        totalScore,
        totalTimeSec,
        difficulty,
        challengeMode,
        maxStreak,
      });
      if (!dataUrl) {
        onNotify('⚠️ ไม่สามารถสร้างรูปการ์ดได้');
        return;
      }
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `bgt-quiz-result-${getBangkokDateKey()}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      onNotify('🖼️ ดาวน์โหลดการ์ดสรุปผล (PNG) เรียบร้อยแล้ว!');
    } catch {
      onNotify('⚠️ ไม่สามารถสร้างรูปการ์ดได้ในขณะนี้');
    }
  };

  return (
    <div className="max-w-lg mx-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-900/70 p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
          <Share2 className="w-4 h-4 text-emerald-500" />
          <span>แชร์ผลลัพธ์ (Share Result Card)</span>
        </div>
        <span className="text-base tracking-wider select-all" aria-label="ผลสรุปรายข้อ">
          {emojis}
        </span>
      </div>

      <div className="flex flex-wrap gap-2 justify-center sm:justify-start">
        <button
          type="button"
          id="btnCopyQuizShare"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 text-xs font-bold cursor-pointer transition-opacity"
        >
          <Copy className="w-3.5 h-3.5" />
          <span>{copied ? 'คัดลอกแล้ว ✓' : 'คัดลอกข้อความแชร์'}</span>
        </button>
        <button
          type="button"
          id="btnDownloadQuizCard"
          onClick={handleDownloadPng}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-emerald-500/45 bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-bold cursor-pointer transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
          <span>ดาวน์โหลดการ์ด PNG</span>
        </button>
      </div>
    </div>
  );
}
