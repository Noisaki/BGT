import { useEffect, useMemo, useState } from 'react';
import { CHARACTER_SPRITES } from '../lib/characterConfig';

export type SpriteMood = 'idle' | 'blink' | 'blush' | 'cheer' | 'jumpscare';

interface TalkingSpriteProps {
  character: 'proto' | 'horror';
  /** true = สลับ mouthOpen <-> mouthClosed อัตโนมัติ */
  speaking?: boolean;
  mood?: SpriteMood;
  /** true = ใช้ภาพและเอฟเฟกต์โหมดโดนคำสาป */
  corrupted?: boolean;
  /** พาธ override เฉพาะกิจ เช่น ตอนสุ่มรูป curse_1..10 */
  customSrc?: string;
  className?: string;
  alt?: string;
}

/**
 * Reusable character sprite with automatic lip-sync mouth switching (open <-> closed)
 * and graceful fallback chain: exact slot -> fallback slot -> polished SVG.
 */
export function TalkingSprite({
  character,
  speaking = false,
  mood = 'idle',
  corrupted = false,
  customSrc,
  className = 'w-24 h-24',
  alt,
}: TalkingSpriteProps) {
  const [mouthOpen, setMouthOpen] = useState(false);
  const [candidateIdx, setCandidateIdx] = useState(0);

  // Alternate mouth open/closed smoothly while speaking
  useEffect(() => {
    if (!speaking) {
      setMouthOpen(false);
      return;
    }
    setMouthOpen(true);
    const id = setInterval(() => {
      setMouthOpen((prev) => !prev);
    }, 150);
    return () => clearInterval(id);
  }, [speaking]);

  const set = CHARACTER_SPRITES[character];

  const candidates = useMemo(() => {
    const list: string[] = [];
    if (customSrc) list.push(customSrc);

    if (character === 'proto' && corrupted) {
      if (speaking) {
        list.push(mouthOpen ? set.corruptedOpen || '' : set.corruptedClosed || '');
        list.push(set.corruptedIdle || '');
        list.push(mouthOpen ? set.mouthOpen : set.mouthClosed);
        list.push(mouthOpen ? set.fallbackTalk || '' : set.fallbackIdle || '');
      } else {
        list.push(set.corruptedIdle || '');
        list.push(set.idle);
      }
    } else if (mood === 'jumpscare') {
      list.push(set.jumpscare || '');
      list.push(set.mouthOpen);
      list.push(set.fallbackTalk || '');
      list.push(set.fallbackIdle || '');
    } else if (speaking) {
      list.push(mouthOpen ? set.mouthOpen : set.mouthClosed);
      list.push(mouthOpen ? set.fallbackTalk || '' : set.fallbackIdle || '');
      list.push(set.idle);
    } else if (mood === 'blush' && set.blush) {
      list.push(set.blush, set.idle);
    } else if (mood === 'cheer' && set.cheer) {
      list.push(set.cheer, set.idle);
    } else if (mood === 'blink' && set.blink) {
      list.push(set.blink, set.idle);
    } else {
      list.push(set.idle, set.fallbackIdle || '');
    }

    // De-duplicate & filter empty
    return Array.from(new Set(list.filter(Boolean)));
  }, [character, corrupted, customSrc, mood, mouthOpen, set, speaking]);

  const candidateKey = candidates.join('|');
  useEffect(() => {
    setCandidateIdx(0);
  }, [candidateKey]);

  const currentSrc = candidates[candidateIdx];

  if (currentSrc) {
    return (
      <img
        src={currentSrc}
        alt={alt || (character === 'proto' ? 'PROTO-AI' : 'Entity')}
        referrerPolicy="no-referrer"
        onError={() => setCandidateIdx((i) => i + 1)}
        className={`object-contain select-none pointer-events-none ${className}`}
      />
    );
  }

  // SVG Fallback for PROTO-AI (supports idle/blink/blush/cheer/talking mouth/corrupted)
  if (character === 'proto') {
    const isBlush = !corrupted && mood === 'blush';
    const isCheer = !corrupted && mood === 'cheer';
    const isBlink = !corrupted && mood === 'blink';
    const accent = corrupted ? '#ef4444' : isBlush ? '#f472b6' : isCheer ? '#fde047' : '#38bdf8';

    return (
      <svg viewBox="0 0 100 100" className={`select-none pointer-events-none ${className}`} aria-label="PROTO-AI">
        <polygon points="18,46 10,16 36,28" fill={corrupted ? '#7f1d1d' : '#0ea5e9'} stroke="#0f172a" strokeWidth="2.5" strokeLinejoin="round" />
        <polygon points="82,46 90,16 64,28" fill={corrupted ? '#7f1d1d' : '#0ea5e9'} stroke="#0f172a" strokeWidth="2.5" strokeLinejoin="round" />
        <rect x="20" y="24" width="60" height="54" rx="22" fill={corrupted ? '#1f1014' : '#e2e8f0'} stroke={corrupted ? '#dc2626' : '#334155'} strokeWidth="2.5" />
        <circle cx="19" cy="54" r="6" fill={accent} stroke="#0f172a" strokeWidth="2" />
        <circle cx="81" cy="54" r="6" fill={accent} stroke="#0f172a" strokeWidth="2" />
        <rect x="27" y="34" width="46" height="34" rx="14" fill={corrupted ? '#090001' : '#0f172a'} />
        {corrupted ? (
          <>
            <path d="M35,43 L46,52 M46,43 L35,52" stroke="#ef4444" strokeWidth="3.2" strokeLinecap="round" />
            <circle cx="59" cy="48" r="5" fill="#dc2626" />
            <circle cx="59" cy="48" r="2" fill="#fff" />
          </>
        ) : isCheer ? (
          <>
            <path d="M35,48 L43,42 L47,50" fill="none" stroke="#fde047" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M65,48 L57,42 L53,50" fill="none" stroke="#fde047" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          </>
        ) : isBlush ? (
          <>
            <path d="M35,49 Q41,44 46,49" fill="none" stroke="#f472b6" strokeWidth="3" strokeLinecap="round" />
            <path d="M54,49 Q59,44 65,49" fill="none" stroke="#f472b6" strokeWidth="3" strokeLinecap="round" />
            <line x1="34" y1="54" x2="40" y2="54" stroke="#fb7185" strokeWidth="2.5" strokeLinecap="round" />
            <line x1="60" y1="54" x2="66" y2="54" stroke="#fb7185" strokeWidth="2.5" strokeLinecap="round" />
          </>
        ) : isBlink ? (
          <>
            <line x1="36" y1="48" x2="45" y2="48" stroke="#38bdf8" strokeWidth="3" strokeLinecap="round" />
            <line x1="55" y1="48" x2="64" y2="48" stroke="#38bdf8" strokeWidth="3" strokeLinecap="round" />
          </>
        ) : (
          <>
            <ellipse cx="41" cy="48" rx="4.5" ry="5.5" fill="#38bdf8" />
            <ellipse cx="59" cy="48" rx="4.5" ry="5.5" fill="#38bdf8" />
          </>
        )}
        {corrupted ? (
          speaking && mouthOpen ? (
            <path d="M38,57 L44,63 L50,57 L56,63 L62,57 L62,62 L38,62 Z" fill="#ef4444" />
          ) : (
            <path d="M38,60 L44,56 L50,61 L56,56 L62,60" fill="none" stroke="#ef4444" strokeWidth="2.6" strokeLinecap="round" />
          )
        ) : speaking && mouthOpen ? (
          <ellipse cx="50" cy="59" rx="6.5" ry="4.2" fill={accent} />
        ) : isCheer ? (
          <path d="M41,56 Q50,65 59,56" fill="none" stroke="#fde047" strokeWidth="2.6" strokeLinecap="round" />
        ) : (
          <path d="M42,58 Q50,62 58,58" fill="none" stroke={accent} strokeWidth="2.4" strokeLinecap="round" />
        )}
        <line x1="50" y1="24" x2="50" y2="12" stroke={corrupted ? '#dc2626' : '#334155'} strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="50" cy="10" r="4" fill={accent} />
      </svg>
    );
  }

  // SVG Fallback for Horror VN Entity (supports open/closed mouth & jumpscare)
  const isScare = mood === 'jumpscare';
  return (
    <svg
      viewBox="0 0 180 180"
      className={`select-none pointer-events-none drop-shadow-[0_0_28px_rgba(220,38,38,0.85)] ${className}`}
      aria-label="Cursed Entity"
    >
      <circle cx="90" cy="90" r="80" fill="#140000" stroke="#7f1d1d" strokeWidth="3" />
      <ellipse cx="90" cy="96" rx="52" ry="60" fill="#090000" />
      <ellipse cx="66" cy="78" rx={isScare ? 14 : 10} ry={isScare ? 18 : 13} fill="#dc2626" />
      <ellipse cx="114" cy="78" rx={isScare ? 14 : 10} ry={isScare ? 18 : 13} fill="#dc2626" />
      <circle cx="66" cy="80" r={isScare ? 3 : 4} fill="#fef2f2" />
      <circle cx="114" cy="80" r={isScare ? 3 : 4} fill="#fef2f2" />
      {isScare ? (
        <ellipse cx="90" cy="126" rx="30" ry="22" fill="#450a0a" stroke="#ef4444" strokeWidth="4" />
      ) : speaking && mouthOpen ? (
        <path d="M52,116 Q90,156 128,116 Q90,126 52,116 Z" fill="#7f1d1d" stroke="#ef4444" strokeWidth="3.5" />
      ) : (
        <path d="M54,120 Q90,138 126,120" stroke="#ef4444" strokeWidth="4.5" strokeLinecap="round" fill="none" />
      )}
    </svg>
  );
}
