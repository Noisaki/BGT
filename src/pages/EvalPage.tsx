import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Link2,
  Plus,
  Search,
  Send,
  Star,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import {
  GOOGLE_FORM_ACTION,
  GOOGLE_FORM_ENTRIES,
  LEGACY_ITCH_EVAL_GAMES,
  OFFICIAL_LINKS,
  STORAGE_KEYS,
} from '../lib/constants';
import { getEvalTierLocalized, pickLang, type SiteLang } from '../lib/i18n';
import {
  EVAL_COOLDOWN_MS,
  getEvalCooldownRemainingMs,
  getEvalScoreTier,
  hasRepeatedSpamChars,
  isVerifiedVoteAdmin,
  pruneEvalCooldownMap,
  sanitizeSafeHref,
} from '../lib/rules';
import { SmartImage } from '../components/SmartImage';

type RatingValue = number | null;
type RatingState = { q1: RatingValue; q2: RatingValue; q3: RatingValue; q4: RatingValue };
type EvalSource = 'firebase' | 'hub' | 'itch';
type SourceFilter = 'all' | 'hub' | 'itch' | 'firebase';

interface UnifiedEvalGame {
  id: string;
  /** Exact string submitted to GOOGLE_FORM_ENTRIES.game (preserves existing format) */
  submitName: string;
  displayName: string;
  tag: 'VN' | 'RPG';
  img: string;
  source: EvalSource;
  itchUrl?: string;
}

const EMPTY_RATINGS: RatingState = { q1: null, q2: null, q3: null, q4: null };

function normalizeEvalDedupeKey(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .replace(/^\[(vn|rpg|adv|other)\]\s*/i, '')
    .replace(/\(thai\s*ver\.?\)/gi, '')
    .replace(/\(แปลไทย\)/gi, '')
    .replace(/\bvisual\s*novel\b/gi, '')
    .replace(/\bextra\s*th\b/gi, 'extra')
    .replace(/\b\d+\.\d+\b/g, '')
    .replace(/[^a-z0-9ก-๙]+/gi, '')
    .trim();
}

function readEvalCooldowns(): Record<string, number> {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.evalCooldowns);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    return pruneEvalCooldownMap(parsed as Record<string, number>);
  } catch {
    return {};
  }
}

function writeEvalCooldowns(map: Record<string, number>) {
  try {
    const clean = pruneEvalCooldownMap(map);
    localStorage.setItem(STORAGE_KEYS.evalCooldowns, JSON.stringify(clean));
  } catch {
    // ignore storage quota/privacy mode errors
  }
}

const RATING_OPTIONS: {
  val: number;
  emoji: string;
  label: Record<SiteLang, string>;
  activeCls: string;
  glowCls: string;
  textCls: string;
}[] = [
  {
    val: 1,
    emoji: '😞',
    label: { th: 'แย่มาก', en: 'Poor', ja: '不満', ko: '매우 아쉬움', zh: '很差' },
    activeCls: 'border-rose-500 bg-rose-500/20 text-rose-800 dark:text-rose-100',
    glowCls: 'shadow-[0_0_20px_-6px_rgba(244,63,94,0.6)]',
    textCls: 'text-rose-600 dark:text-rose-400',
  },
  {
    val: 2,
    emoji: '😕',
    label: { th: 'พอใช้ได้', en: 'Fair', ja: 'いまいち', ko: '조금 아쉬움', zh: '一般' },
    activeCls: 'border-orange-500 bg-orange-500/20 text-orange-800 dark:text-orange-100',
    glowCls: 'shadow-[0_0_20px_-6px_rgba(249,115,22,0.55)]',
    textCls: 'text-orange-600 dark:text-orange-400',
  },
  {
    val: 3,
    emoji: '🙂',
    label: { th: 'ดีพอใช้', en: 'Good', ja: '普通', ko: '보통', zh: '不错' },
    activeCls: 'border-amber-400 bg-amber-400/20 text-amber-900 dark:text-amber-100',
    glowCls: 'shadow-[0_0_20px_-6px_rgba(251,191,36,0.55)]',
    textCls: 'text-amber-600 dark:text-amber-400',
  },
  {
    val: 4,
    emoji: '😄',
    label: { th: 'ดีมาก', en: 'Great', ja: '良い', ko: '좋음', zh: '很棒' },
    activeCls: 'border-sky-400 bg-sky-500/20 text-sky-900 dark:text-sky-100',
    glowCls: 'shadow-[0_0_20px_-6px_rgba(56,189,248,0.55)]',
    textCls: 'text-sky-600 dark:text-sky-400',
  },
  {
    val: 5,
    emoji: '🤩',
    label: { th: 'ยอดเยี่ยม', en: 'Amazing', ja: '最高', ko: '최고예요', zh: '极佳' },
    activeCls: 'border-emerald-400 bg-emerald-500/20 text-emerald-900 dark:text-emerald-100',
    glowCls: 'shadow-[0_0_22px_-6px_rgba(52,211,153,0.65)]',
    textCls: 'text-emerald-600 dark:text-emerald-400',
  },
];

const RATING_QUESTIONS: {
  key: 'q1' | 'q2' | 'q3' | 'q4';
  entry: string;
  label: Record<SiteLang, string>;
  hint: Record<SiteLang, string>;
}[] = [
  {
    key: 'q1',
    entry: GOOGLE_FORM_ENTRIES.q1,
    label: {
      th: '1. ความลื่นไหลและเป็นธรรมชาติของภาษาไทย',
      en: '1. Fluency & naturalness of the translation',
      ja: '1. 翻訳の自然さ・読みやすさ',
      ko: '1. 번역의 자연스러움과 가독성',
      zh: '1. 译文流畅度与自然度',
    },
    hint: {
      th: 'บทพูดอ่านเพลิน เข้าใจง่าย ไม่แข็งทื่อ',
      en: 'Dialogue flows naturally and feels pleasant to read',
      ja: 'セリフが自然で読みやすいか',
      ko: '대사가 자연스럽고 읽기 편한지 평가해 주세요',
      zh: '对白自然通顺、易于阅读',
    },
  },
  {
    key: 'q2',
    entry: GOOGLE_FORM_ENTRIES.q2,
    label: {
      th: '2. ความถูกต้องของคำศัพท์ / ชื่อตัวละคร / บริบท',
      en: '2. Accuracy of terms, names & context',
      ja: '2. 用語・キャラ名・文脈の正確さ',
      ko: '2. 용어 · 캐릭터 이름 · 문맥의 정확성',
      zh: '2. 术语、角色名与语境准确度',
    },
    hint: {
      th: 'แปลตรงอารมณ์เรื่อง ชื่อตัวละครสม่ำเสมอ',
      en: 'Consistent names and faithful tone to the original story',
      ja: '作品の世界観や名前の一貫性',
      ko: '원작의 분위기와 이름 일관성',
      zh: '译名统一、语气贴合原作氛围',
    },
  },
  {
    key: 'q3',
    entry: GOOGLE_FORM_ENTRIES.q3,
    label: {
      th: '3. การจัดวางฟอนต์ สระลอย และ UI ภายในเกม',
      en: '3. Font readability, spacing & in-game UI',
      ja: '3. フォント表示・レイアウト・UI',
      ko: '3. 폰트 가독성 · 배치 · 게임 내 UI',
      zh: '3. 字体排版与游戏内 UI 表现',
    },
    hint: {
      th: 'ตัวอักษรคมชัด อ่านสบายตา ไม่มีข้อความล้นกรอบ',
      en: 'Crisp Thai font with no clipped text or floating vowels',
      ja: '文字の見やすさとUIの整い具合',
      ko: '글자가 또렷하고 잘림이나 겹침이 없는지',
      zh: '文字清晰易读，无裁切或溢出框外',
    },
  },
  {
    key: 'q4',
    entry: GOOGLE_FORM_ENTRIES.q4,
    label: {
      th: '4. ความประทับใจโดยรวมต่อคุณภาพงานแปล',
      en: '4. Overall satisfaction with the translation',
      ja: '4. 翻訳品質の総合満足度',
      ko: '4. 번역 품질 전반적인 만족도',
      zh: '4. 翻译品质整体满意度',
    },
    hint: {
      th: 'ความสนุกและความประทับใจเมื่อเล่นจบเกมนี้',
      en: 'How much you enjoyed playing the translated version',
      ja: '全体的な満足度・楽しさ',
      ko: '번역본을 플레이하며 느낀 전체적인 재미와 만족도',
      zh: '游玩汉化版本后的整体体验与满意度',
    },
  },
];

const CELEBRATION_PIECES = [
  { emoji: '🎉', tx: '-90px', rot: '-110deg', delay: '0ms', left: '42%' },
  { emoji: '✨', tx: '88px', rot: '120deg', delay: '40ms', left: '54%' },
  { emoji: '💚', tx: '-50px', rot: '-75deg', delay: '90ms', left: '48%' },
  { emoji: '⭐', tx: '58px', rot: '95deg', delay: '60ms', left: '52%' },
  { emoji: '🌟', tx: '-118px', rot: '-150deg', delay: '120ms', left: '44%' },
  { emoji: '🎊', tx: '115px', rot: '160deg', delay: '100ms', left: '56%' },
  { emoji: '💖', tx: '-20px', rot: '-40deg', delay: '140ms', left: '50%' },
  { emoji: '✨', tx: '22px', rot: '60deg', delay: '160ms', left: '50%' },
];

function getSourceBadge(source: EvalSource, siteLang: SiteLang) {
  if (source === 'hub') {
    return {
      label: 'Thai Mod Hub',
      cls: 'bg-emerald-500/85 text-white border border-emerald-300/40',
    };
  }
  if (source === 'itch') {
    return {
      label: 'itch.io',
      cls: 'bg-rose-500/85 text-white border border-rose-300/40',
    };
  }
  return {
    label: pickLang(siteLang, { th: 'BGT พิเศษ', en: 'Featured', ja: '注目', ko: '추천', zh: '精选' }),
    cls: 'bg-sky-500/85 text-white border border-sky-300/40',
  };
}

export function EvalPage() {
  const {
    siteLang,
    currentUser,
    customEvalGames,
    catalogGames,
    itchStats,
    openAdminEditor,
    setThankYouModal,
    copyCurrentPageLink,
    showToast,
  } = useApp();
  const t = <T,>(values: { th: T; en: T; ja: T; ko?: T; zh?: T }) => pickLang(siteLang, values);
  const isAdmin = isVerifiedVoteAdmin(currentUser);

  const [search, setSearch] = useState('');
  const [genre, setGenre] = useState<'all' | 'VN' | 'RPG'>('all');
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all');
  const [selectedGame, setSelectedGame] = useState('');
  const [ratings, setRatings] = useState<RatingState>(EMPTY_RATINGS);
  const [recentPopKey, setRecentPopKey] = useState<string>('');
  const [praise, setPraise] = useState('');
  const [fix, setFix] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [celebrating, setCelebrating] = useState(false);
  const [cooldowns, setCooldowns] = useState<Record<string, number>>(() => readEvalCooldowns());
  const [nowMs, setNowMs] = useState(() => Date.now());

  const formRef = useRef<HTMLFormElement>(null);
  const step1Ref = useRef<HTMLElement>(null);
  const step2Ref = useRef<HTMLElement>(null);
  const step3Ref = useRef<HTMLElement>(null);
  const popTimerRef = useRef<number | null>(null);
  const celebrateTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    return () => {
      if (popTimerRef.current) window.clearTimeout(popTimerRef.current);
      if (celebrateTimerRef.current) window.clearTimeout(celebrateTimerRef.current);
    };
  }, []);

  // Merge all 3 sources in priority order with automatic deduplication:
  // 1) Admin Firebase siteConfig/evalGames (respects hidden: true across sources!)
  // 2) games.json / Thai Mod Hub catalog
  // 3) Legacy itch.io Thai Ver. games
  const unifiedGames = useMemo<UnifiedEvalGame[]>(() => {
    const seenKeys = new Set<string>();
    const hiddenKeys = new Set<string>();
    const out: UnifiedEvalGame[] = [];

    const matchLegacyItchCover = (cleanTitle: string): { cover?: string; url?: string } => {
      const k = normalizeEvalDedupeKey(cleanTitle);
      if (!k) return {};
      const legacy = LEGACY_ITCH_EVAL_GAMES.find((lg) => normalizeEvalDedupeKey(lg.name) === k);
      if (legacy) return { cover: legacy.img, url: legacy.itchUrl };
      const itchHit = itchStats?.games?.find((ig) => {
        const ik = normalizeEvalDedupeKey(ig.title || '');
        return ik && (ik === k || (ik.length >= 6 && k.includes(ik)) || (k.length >= 6 && ik.includes(k)));
      });
      return { cover: itchHit?.cover, url: itchHit?.url };
    };

    // 1. Firebase customEvalGames (reserve hidden keys so hidden games stay hidden from all sources)
    for (const g of customEvalGames) {
      const displayName = g.name.replace(/^\[(VN|RPG)\]\s*/i, '').trim() || g.name.trim();
      const key = normalizeEvalDedupeKey(displayName);
      if (!key) continue;
      if (g.hidden) {
        hiddenKeys.add(key);
        continue;
      }
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      const fallback = matchLegacyItchCover(displayName);
      const isMatchingHub = catalogGames.some(
        (cg) => normalizeEvalDedupeKey(cg.name) === key
      );
      out.push({
        id: `fb_${g.id || key}`,
        submitName: g.name,
        displayName,
        tag: g.tag === 'RPG' ? 'RPG' : 'VN',
        img: g.img || fallback.cover || '',
        source: isMatchingHub ? 'hub' : 'firebase',
        itchUrl: sanitizeSafeHref(fallback.url) || (fallback.cover ? OFFICIAL_LINKS.itch : undefined),
      });
    }

    // 2. Thai Mod Hub catalog (games.json)
    for (const cg of catalogGames) {
      const displayName = String(cg.name || '').trim();
      const key = normalizeEvalDedupeKey(displayName);
      if (!key || hiddenKeys.has(key) || seenKeys.has(key)) continue;
      seenKeys.add(key);
      const isRpg = `${cg.category} ${cg.tags.join(' ')}`.toLowerCase().includes('rpg');
      const tag: 'VN' | 'RPG' = isRpg ? 'RPG' : 'VN';
      const fallback = matchLegacyItchCover(displayName);
      const safeItch = sanitizeSafeHref(cg.legacyItchUrl) || sanitizeSafeHref(fallback.url);
      out.push({
        id: `hub_${cg.id}`,
        submitName: `[${tag}] ${displayName}`,
        displayName,
        tag,
        img: cg.bannerUrl || cg.iconUrl || fallback.cover || '',
        source: 'hub',
        itchUrl: safeItch || undefined,
      });
    }

    // 3. Legacy itch.io Thai Ver. games
    for (const lg of LEGACY_ITCH_EVAL_GAMES) {
      const displayName = lg.name.replace(/^\[(VN|RPG)\]\s*/i, '').trim() || lg.name;
      const key = normalizeEvalDedupeKey(displayName);
      if (!key || hiddenKeys.has(key) || seenKeys.has(key)) continue;
      seenKeys.add(key);
      out.push({
        id: `itch_${key}`,
        submitName: lg.name,
        displayName,
        tag: lg.tag === 'RPG' ? 'RPG' : 'VN',
        img: lg.img,
        source: 'itch',
        itchUrl: sanitizeSafeHref(lg.itchUrl) || OFFICIAL_LINKS.itch,
      });
    }

    return out;
  }, [catalogGames, customEvalGames, itchStats?.games]);

  const sourceCounts = useMemo(() => {
    return unifiedGames.reduce(
      (acc, g) => {
        acc[g.source] += 1;
        return acc;
      },
      { firebase: 0, hub: 0, itch: 0 }
    );
  }, [unifiedGames]);

  useEffect(() => {
    if (unifiedGames.length === 0) {
      if (selectedGame !== '') setSelectedGame('');
    } else if (!unifiedGames.some((g) => g.submitName === selectedGame)) {
      setSelectedGame(unifiedGames[0].submitName);
    }
  }, [selectedGame, unifiedGames]);

  const selectedGameObj = useMemo(
    () => unifiedGames.find((g) => g.submitName === selectedGame) || null,
    [selectedGame, unifiedGames]
  );

  const filteredGames = useMemo(() => {
    const q = search.trim().toLowerCase();
    return unifiedGames
      .filter((g) => (sourceFilter === 'all' ? true : g.source === sourceFilter))
      .filter((g) => (genre === 'all' ? true : g.tag === genre))
      .filter((g) =>
        !q
          ? true
          : g.displayName.toLowerCase().includes(q) || g.submitName.toLowerCase().includes(q)
      );
  }, [genre, search, sourceFilter, unifiedGames]);

  const ratedCount = [ratings.q1, ratings.q2, ratings.q3, ratings.q4].filter(
    (v): v is number => v !== null
  ).length;
  const allRated = ratedCount === 4;
  const totalScore =
    (ratings.q1 ?? 0) + (ratings.q2 ?? 0) + (ratings.q3 ?? 0) + (ratings.q4 ?? 0);
  const tier = getEvalScoreTier(allRated ? totalScore : 20);
  const localizedTier = getEvalTierLocalized(totalScore, tier, siteLang);

  const progressPercent = useMemo(() => {
    let pct = 0;
    if (selectedGameObj) pct += 25;
    pct += ratedCount * 15; // 4 questions = 60%
    if (allRated && (praise.trim().length > 0 || fix.trim().length > 0)) pct += 15;
    else if (allRated) pct += 10;
    return Math.min(100, pct);
  }, [allRated, fix, praise, ratedCount, selectedGameObj]);

  const cooldownRemainingMs = getEvalCooldownRemainingMs(
    cooldowns,
    selectedGame,
    nowMs,
    EVAL_COOLDOWN_MS
  );
  const cooldownMinutesLeft = Math.max(1, Math.ceil(cooldownRemainingMs / 60_000));
  const isOnCooldown = cooldownRemainingMs > 0;

  const praiseHasSpam = hasRepeatedSpamChars(praise, 6);
  const fixHasSpam = hasRepeatedSpamChars(fix, 6);
  const hasSpamText = praiseHasSpam || fixHasSpam;

  const scrollToStep = (step: 1 | 2 | 3) => {
    const target =
      step === 1 ? step1Ref.current : step === 2 ? step2Ref.current : step3Ref.current;
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSelectRating = (key: 'q1' | 'q2' | 'q3' | 'q4', val: number) => {
    setRatings((prev) => ({ ...prev, [key]: val }));
    setRecentPopKey(`${key}_${val}`);
    if (popTimerRef.current) window.clearTimeout(popTimerRef.current);
    popTimerRef.current = window.setTimeout(() => setRecentPopKey(''), 320);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedGame || !selectedGameObj) {
      showToast(
        t({
          th: '⚠️ กรุณาเลือกเกมที่ต้องการประเมินในขั้นตอนที่ 1 ก่อนครับ',
          en: '⚠️ Please pick a game to review in Step 1 first.',
          ja: '⚠️ 先にステップ1でゲームを選択してください。',
          ko: '⚠️ 먼저 1단계에서 평가할 게임을 선택해 주세요.',
          zh: '⚠️ 请先在第 1 步选择要评价的游戏。',
        })
      );
      scrollToStep(1);
      return;
    }

    const freshNow = Date.now();
    setNowMs(freshNow);
    const freshCooldowns = readEvalCooldowns();
    setCooldowns(freshCooldowns);
    const remMs = getEvalCooldownRemainingMs(
      freshCooldowns,
      selectedGame,
      freshNow,
      EVAL_COOLDOWN_MS
    );

    if (remMs > 0) {
      const mins = Math.max(1, Math.ceil(remMs / 60_000));
      showToast(
        t({
          th: `⏳ คุณส่งแบบประเมินเกมนี้ไปแล้ว กรุณารออีกประมาณ ${mins} นาทีครับ`,
          en: `⏳ You already reviewed this game. Please wait about ${mins} min.`,
          ja: `⏳ このゲームは送信済みです。あと約${mins}分お待ちください。`,
          ko: `⏳ 이미 이 게임의 리뷰를 제출하셨습니다. 약 ${mins}분 후에 다시 시도해 주세요.`,
          zh: `⏳ 您已提交过该游戏的评价，请等待约 ${mins} 分钟后再试。`,
        })
      );
      return;
    }

    if (!allRated) {
      showToast(
        t({
          th: `⭐ ยังให้คะแนนไม่ครบครับ (เลือกแล้ว ${ratedCount}/4 หัวข้อ) กรุณาเลือกให้ครบทุกข้อก่อนส่ง`,
          en: `⭐ Please finish rating all 4 criteria (${ratedCount}/4 selected) before submitting.`,
          ja: `⭐ 送信前に4項目すべてを選択してください（${ratedCount}/4 選択済み）。`,
          ko: `⭐ 제출하기 전에 4개 항목을 모두 선택해 주세요 (${ratedCount}/4 선택됨).`,
          zh: `⭐ 提交前请先完成全部 4 项评分（已选 ${ratedCount}/4）。`,
        })
      );
      scrollToStep(2);
      return;
    }

    if (hasSpamText) {
      showToast(
        t({
          th: '⚠️ พบตัวอักษรหรือตัวเลขซ้ำติดกันเกิน 6 ตัว กรุณาแก้ไขข้อความหรือเว้นว่างไว้ครับ',
          en: '⚠️ Repeated spam characters (6+) detected. Please edit your note or leave it blank.',
          ja: '⚠️ 同じ文字・数字が6文字以上連続しています。修正するか空欄にしてください。',
          ko: '⚠️ 같은 문자나 숫자가 6자 이상 연속 입력되었습니다. 수정하거나 비워 두세요.',
          zh: '⚠️ 检测到连续重复 6 个以上的字符，请修改内容或留空。',
        })
      );
      scrollToStep(3);
      return;
    }

    const submittedGame = selectedGame;
    const submittedDisplay = selectedGameObj.displayName;
    const submittedScore = totalScore;

    setSubmitting(true);
    try {
      formRef.current?.submit();
    } catch {
      // ignore cross-origin submit restrictions
    }

    const updatedCooldowns = pruneEvalCooldownMap({
      ...freshCooldowns,
      [submittedGame]: freshNow,
    });
    writeEvalCooldowns(updatedCooldowns);
    setCooldowns(updatedCooldowns);

    setCelebrating(true);
    if (celebrateTimerRef.current) window.clearTimeout(celebrateTimerRef.current);
    celebrateTimerRef.current = window.setTimeout(() => setCelebrating(false), 1400);

    window.setTimeout(() => {
      setSubmitting(false);
      setThankYouModal({
        open: true,
        gameName: submittedDisplay,
        totalScore: submittedScore,
        bonus: 0,
      });
      setRatings(EMPTY_RATINGS);
      setPraise('');
      setFix('');
      showToast(
        t({
          th: '🎉 ส่งแบบประเมินเรียบร้อยแล้ว ขอบคุณมากครับ!',
          en: '🎉 Review submitted. Thank you!',
          ja: '🎉 レビューを送信しました。ありがとうございます！',
          ko: '🎉 리뷰가 제출되었습니다. 소중한 의견 감사합니다!',
          zh: '🎉 评价已提交，非常感谢您的反馈！',
        })
      );
    }, 520);
  };

  return (
    <div className="relative space-y-6 pb-8 overflow-x-clip">
      {/* Hidden iframe target for preserving exact Google Form submission flow */}
      <iframe name="bgt_hidden_eval_iframe" title="Google Form submit target" className="hidden" />

      {/* Ambient soft glow backdrop (dark-first, subtle in light mode) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 -left-16 w-72 h-72 rounded-full bg-emerald-500/12 dark:bg-emerald-500/16 blur-3xl -z-10"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-40 -right-20 w-80 h-80 rounded-full bg-sky-500/10 dark:bg-sky-500/14 blur-3xl -z-10"
      />

      {/* Celebratory burst when review succeeds */}
      {celebrating && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 bottom-28 z-50 flex items-center justify-center"
        >
          <div className="relative w-64 h-12">
            {CELEBRATION_PIECES.map((piece, idx) => (
              <span
                key={idx}
                className="eval-confetti-piece absolute bottom-0 text-2xl sm:text-3xl select-none"
                style={
                  {
                    left: piece.left,
                    animationDelay: piece.delay,
                    '--tx': piece.tx,
                    '--rot': piece.rot,
                  } as React.CSSProperties
                }
              >
                {piece.emoji}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Hero Header + Interactive Stepper Progress */}
      <section className="relative rounded-3xl border border-slate-200/90 dark:border-white/10 bg-white/85 dark:bg-[#0F172A]/75 backdrop-blur-xl p-5 sm:p-7 lg:p-8 shadow-xl shadow-slate-900/5 dark:shadow-emerald-950/25 overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-500 via-sky-400 to-amber-400 opacity-90"
        />

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 tracking-wide">
              {t({
                th: 'ประเมินคุณภาพงานแปลไทย · ส่งฟรี ไม่ต้องล็อกอิน',
                en: 'Translation Quality Review · No sign-in required',
                ja: '翻訳品質レビュー · ログイン不要で送信可能',
                ko: '태국어 번역 품질 리뷰 · 로그인 없이 무료 제출',
                zh: '泰语翻译品质评价 · 无需登录即可提交',
              })}
            </div>
            <h1 className="font-display font-bold text-2xl sm:text-3xl lg:text-[2.1rem] text-slate-900 dark:text-white leading-tight [text-wrap:balance]">
              {t({
                th: 'ช่วยติชมงานแปลไทยให้ดียิ่งขึ้น',
                en: 'Help Us Polish Thai Translations',
                ja: 'タイ語翻訳をより良くするためのご意見をお聞かせください',
                ko: '더 나은 번역을 위해 의견을 들려주세요',
                zh: '帮助我们把泰语翻译打磨得更好',
              })}
            </h1>
            <p className="text-sm sm:text-[15px] text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
              {t({
                th: 'เลือกเกมที่เล่นแล้ว กดอิโมจิให้คะแนน 4 หัวข้อ และเขียนข้อเสนอแนะสั้นๆ ได้เลย ใช้เวลาไม่ถึง 1 นาทีครับ',
                en: 'Pick a game you played, tap emoji scores for 4 criteria, and share a quick note in under a minute.',
                ja: '遊んだゲームを選んで4項目を絵文字で評価するだけ。1分以内で簡単に送れます。',
                ko: '플레이한 게임을 고르고 4개 항목을 이모지로 평가해 보세요. 1분이면 충분해요.',
                zh: '选择玩过的游戏，用表情为 4 项指标打分并附上简短建议，不到 1 分钟即可完成。',
              })}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href={OFFICIAL_LINKS.itch}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-2xl border border-rose-400/35 bg-rose-500/10 hover:bg-rose-500/20 text-xs sm:text-sm font-semibold text-rose-700 dark:text-rose-200 transition-colors whitespace-nowrap"
            >
              <ExternalLink className="w-4 h-4 shrink-0" />
              <span>{t({ th: 'หน้าเกมเดิม (itch.io)', en: 'Legacy Games (itch.io)', ja: '旧版・過去作 (itch.io)', ko: '구버전 / 이전 게임 (itch.io)', zh: '旧版 / 往期游戏 (itch.io)' })}</span>
            </a>
            <button
              type="button"
              onClick={() => copyCurrentPageLink('eval')}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-2xl border border-slate-300/80 dark:border-white/15 bg-white/70 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Link2 className="w-4 h-4 shrink-0" />
              <span>{t({ th: 'คัดลอกลิงก์', en: 'Copy Link', ja: 'リンクをコピー', ko: '링크 복사', zh: '复制链接' })}</span>
            </button>
          </div>
        </div>

        {/* Step-by-Step Interactive Progress Bar */}
        <div className="mt-6 space-y-3">
          <div className="flex items-center justify-between text-xs sm:text-sm font-medium">
            <span className="text-slate-600 dark:text-slate-300">
              {t({
                th: 'ความคืบหน้าแบบประเมิน',
                en: 'Review progress',
                ja: '入力の進み具合',
                ko: '리뷰 작성 진행도',
                zh: '评价填写进度',
              })}
            </span>
            <span className="font-num font-bold text-emerald-700 dark:text-emerald-300">
              {progressPercent}%
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-slate-200/80 dark:bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-teal-400 to-sky-400 transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1">
            {[
              {
                num: 1 as const,
                done: Boolean(selectedGameObj),
                short: t({ th: '1. เลือกเกม', en: '1. Game', ja: '1. ゲーム', ko: '1. 게임', zh: '1. 选游戏' }),
                full: t({ th: '1. เลือกเกมที่เล่น', en: '1. Pick a Game', ja: '1. ゲーム選択', ko: '1. 게임 선택', zh: '1. 选择游玩的游戏' }),
              },
              {
                num: 2 as const,
                done: allRated,
                short: t({ th: `2. คะแนน (${ratedCount}/4)`, en: `2. Rate (${ratedCount}/4)`, ja: `2. 評価 (${ratedCount}/4)`, ko: `2. 평가 (${ratedCount}/4)`, zh: `2. 评分 (${ratedCount}/4)` }),
                full: t({ th: `2. ให้คะแนน 4 หัวข้อ (${ratedCount}/4)`, en: `2. Rate 4 Criteria (${ratedCount}/4)`, ja: `2. 4項目を評価 (${ratedCount}/4)`, ko: `2. 4개 항목 평가 (${ratedCount}/4)`, zh: `2. 四项评分 (${ratedCount}/4)` }),
              },
              {
                num: 3 as const,
                done: allRated && !hasSpamText && !isOnCooldown,
                short: t({ th: '3. ส่งประเมิน', en: '3. Submit', ja: '3. 送信', ko: '3. 제출', zh: '3. 提交' }),
                full: t({ th: '3. เขียนติชม & ส่ง', en: '3. Feedback & Send', ja: '3. 感想・送信', ko: '3. 의견 작성 및 제출', zh: '3. 填写建议并提交' }),
              },
            ].map((s) => (
              <button
                key={s.num}
                type="button"
                onClick={() => scrollToStep(s.num)}
                className={`min-h-[44px] px-2.5 sm:px-3.5 py-2 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-2 min-w-0 ${
                  s.done
                    ? 'border-emerald-500/45 bg-emerald-500/12 text-emerald-800 dark:text-emerald-200'
                    : 'border-slate-200/80 dark:border-white/10 bg-slate-50/80 dark:bg-white/[0.04] text-slate-600 dark:text-slate-300 hover:border-emerald-400/40'
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-num font-bold shrink-0 ${
                    s.done
                      ? 'bg-emerald-500 text-white'
                      : 'bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {s.done ? <Check className="w-3.5 h-3.5" /> : s.num}
                </span>
                <span className="text-xs sm:text-[13px] font-semibold truncate sm:hidden">{s.short}</span>
                <span className="text-xs sm:text-[13px] font-semibold truncate hidden sm:inline">{s.full}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <form
        ref={formRef}
        action={GOOGLE_FORM_ACTION}
        method="POST"
        target="bgt_hidden_eval_iframe"
        onSubmit={handleSubmit}
        className="space-y-6"
      >
        <input type="hidden" name="pageHistory" value="0,1,2,3" />
        <input type="hidden" name={GOOGLE_FORM_ENTRIES.game} value={selectedGame} />
        <input type="hidden" name={GOOGLE_FORM_ENTRIES.q1} value={ratings.q1 ?? ''} />
        <input type="hidden" name={GOOGLE_FORM_ENTRIES.q2} value={ratings.q2 ?? ''} />
        <input type="hidden" name={GOOGLE_FORM_ENTRIES.q3} value={ratings.q3 ?? ''} />
        <input type="hidden" name={GOOGLE_FORM_ENTRIES.q4} value={ratings.q4 ?? ''} />

        {/* STEP 1: Select Game (Unified across Firebase + Thai Mod Hub + itch.io) */}
        <section
          ref={step1Ref}
          className="scroll-mt-20 rounded-3xl border border-slate-200/90 dark:border-white/10 bg-white/85 dark:bg-[#0F172A]/75 backdrop-blur-xl p-4 sm:p-6 lg:p-7 shadow-lg shadow-slate-900/5 space-y-5"
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                {t({ th: 'ขั้นตอนที่ 1 จาก 3', en: 'Step 1 of 3', ja: 'ステップ 1 / 3', ko: '1 / 3 단계', zh: '第 1 / 3 步' })}
              </div>
              <h2 className="font-display font-bold text-xl sm:text-2xl text-slate-900 dark:text-white">
                {t({
                  th: `เลือกเกมที่ต้องการประเมิน (${filteredGames.length})`,
                  en: `Choose a Game to Review (${filteredGames.length})`,
                  ja: `評価するゲームを選択 (${filteredGames.length})`,
                  ko: `평가할 게임 선택 (${filteredGames.length})`,
                  zh: `选择要评价的游戏 (${filteredGames.length})`,
                })}
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                {t({
                  th: 'รวมเกมจากทุกแหล่งไว้ที่นี่แล้ว (กรองชื่อซ้ำอัตโนมัติ)',
                  en: 'All games combined from Firebase, Thai Mod Hub, and itch.io (auto-deduplicated).',
                  ja: 'Firebase・Thai Mod Hub・itch.ioの全ゲームを重複なしでまとめています。',
                  ko: '모든 출처의 게임을 한곳에 모았습니다 (중복 자동 제외).',
                  zh: '已汇总所有来源的游戏（自动去重）。',
                })}
              </p>
            </div>

            {isAdmin && (
              <button
                type="button"
                onClick={() => openAdminEditor('eval')}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs sm:text-sm font-bold cursor-pointer transition-colors self-start md:self-auto whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>{t({ th: 'เพิ่ม/จัดการเกม', en: 'Manage Games', ja: 'ゲーム管理', ko: '게임 관리', zh: '管理游戏' })}</span>
              </button>
            )}
          </div>

          {/* Search & Filter Toolbar (mobile friendly) */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t({
                  th: 'พิมพ์ค้นหาชื่อเกม เช่น Smoke Room, Arches...',
                  en: 'Search games (e.g. Smoke Room, Arches)...',
                  ja: 'ゲーム名を検索...',
                  ko: '게임 이름 검색 (예: Smoke Room, Arches)...',
                  zh: '搜索游戏名称（如 Smoke Room, Arches）...',
                })}
                className="min-h-[44px] w-full pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50/90 dark:bg-slate-950/60 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/50"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
              {(
                [
                  { id: 'all' as const, label: t({ th: 'ทั้งหมด', en: 'All', ja: 'すべて', ko: '전체', zh: '全部' }), count: unifiedGames.length },
                  { id: 'hub' as const, label: 'Thai Mod Hub', count: sourceCounts.hub },
                  { id: 'itch' as const, label: 'itch.io', count: sourceCounts.itch },
                  ...(sourceCounts.firebase > 0
                    ? [{ id: 'firebase' as const, label: t({ th: 'แอดมินเพิ่ม', en: 'Featured', ja: '追加', ko: '추천', zh: '精选' }), count: sourceCounts.firebase }]
                    : []),
                ]
              ).map((sf) => (
                <button
                  key={sf.id}
                  type="button"
                  onClick={() => setSourceFilter(sf.id)}
                  className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    sourceFilter === sf.id
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'border border-slate-200 dark:border-white/10 bg-white/60 dark:bg-white/[0.04] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10'
                  }`}
                >
                  {sf.label}{' '}
                  <span className="font-num opacity-80">({sf.count})</span>
                </button>
              ))}

              <div className="w-px h-5 bg-slate-200 dark:bg-white/10 mx-0.5 shrink-0" />

              {(['all', 'VN', 'RPG'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGenre(g)}
                  className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    genre === g
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950'
                      : 'border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10'
                  }`}
                >
                  {g === 'all' ? t({ th: 'ทุกแนว', en: 'Any', ja: '全種', ko: '전체 장르', zh: '全类型' }) : g}
                </button>
              ))}
            </div>
          </div>

          {filteredGames.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/15 p-8 text-center space-y-3">
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {t({
                  th: 'ไม่พบเกมที่ตรงกับตัวกรองหรือคำค้นหาครับ ลองล้างคำค้นหาหรือเลือก "ทั้งหมด" ดูนะ',
                  en: 'No games match your search or filter. Try clearing the search or picking "All".',
                  ja: '条件に合うゲームが見つかりませんでした。検索条件をリセットしてみてください。',
                  ko: '검색어나 필터와 일치하는 게임이 없습니다. 검색어를 지우거나 "전체"를 선택해 보세요.',
                  zh: '未找到符合筛选或搜索条件的游戏，请尝试清空关键词或选择“全部”。',
                })}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setGenre('all');
                  setSourceFilter('all');
                }}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold cursor-pointer"
              >
                {t({ th: 'แสดงเกมทั้งหมด', en: 'Show All Games', ja: 'すべて表示', ko: '모든 게임 보기', zh: '显示全部游戏' })}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
              {filteredGames.map((g) => {
                const active = selectedGame === g.submitName;
                const badge = getSourceBadge(g.source, siteLang);
                const gameCooldownMs = getEvalCooldownRemainingMs(
                  cooldowns,
                  g.submitName,
                  nowMs,
                  EVAL_COOLDOWN_MS
                );
                const onCooldown = gameCooldownMs > 0;
                const minsLeft = Math.max(1, Math.ceil(gameCooldownMs / 60_000));

                return (
                  <div
                    key={g.id}
                    className={`group relative rounded-2xl border overflow-hidden transition-all duration-200 ${
                      active
                        ? 'border-emerald-400 ring-2 ring-emerald-400/45 shadow-[0_0_24px_-8px_rgba(52,211,153,0.6)] bg-emerald-500/[0.06] dark:bg-emerald-500/[0.08]'
                        : 'border-slate-200/90 dark:border-white/10 bg-white/75 dark:bg-white/[0.03] hover:border-emerald-400/50'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedGame(g.submitName)}
                      aria-pressed={active}
                      className="w-full text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                    >
                      <div className="aspect-[16/10] relative overflow-hidden bg-slate-900">
                        <SmartImage
                          src={g.img}
                          alt={g.displayName}
                          className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                        />
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/75 via-black/30 to-transparent"
                        />

                        {/* Single clear source badge */}
                        <span
                          className={`absolute top-2 left-2 px-2 py-0.5 rounded-lg text-[10px] sm:text-[10.5px] font-bold backdrop-blur-sm shadow-sm ${badge.cls}`}
                        >
                          {badge.label}
                        </span>

                        {active && (
                          <span className="absolute top-2 right-2 w-7 h-7 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-lg eval-pop">
                            <Check className="w-4 h-4 stroke-[3]" />
                          </span>
                        )}

                        {onCooldown && !active && (
                          <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/90 text-slate-950 text-[10px] font-bold">
                            <Clock className="w-3 h-3" />
                            <span>{minsLeft}m</span>
                          </span>
                        )}
                      </div>

                      <div className="p-3 sm:p-3.5 space-y-1 min-w-0">
                        <div className="font-display font-semibold text-[13px] sm:text-sm text-slate-900 dark:text-white leading-snug line-clamp-2 min-h-[2.4em]">
                          {g.displayName}
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                          <span>
                            {g.tag}
                            {onCooldown
                              ? ` · ${t({ th: `รอ ${minsLeft} นาที`, en: `${minsLeft}m left`, ja: `あと${minsLeft}分`, ko: `${minsLeft}분 남음`, zh: `剩 ${minsLeft} 分钟` })}`
                              : active
                                ? ` · ${t({ th: 'เลือกอยู่', en: 'Selected', ja: '選択中', ko: '선택됨', zh: '已选择' })}`
                                : ''}
                          </span>
                        </div>
                      </div>
                    </button>

                    {g.itchUrl && (
                      <a
                        href={g.itchUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={t({ th: 'เปิดหน้าเกมเดิมบน itch.io', en: 'Open legacy itch.io page', ja: 'itch.ioのページを開く', ko: 'itch.io 이전 페이지 열기', zh: '打开 itch.io 原页面' })}
                        aria-label={t({ th: `เปิด ${g.displayName} บน itch.io`, en: `Open ${g.displayName} on itch.io`, ja: `${g.displayName}をitch.ioで開く`, ko: `itch.io에서 ${g.displayName} 열기`, zh: `在 itch.io 打开 ${g.displayName}` })}
                        className="absolute bottom-2.5 right-2.5 w-8 h-8 rounded-lg border border-slate-200/80 dark:border-white/15 bg-white/90 dark:bg-slate-900/90 text-slate-600 dark:text-slate-300 hover:text-rose-500 hover:border-rose-400/50 flex items-center justify-center transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* STEP 2: Animated Emoji Rating + Real-Time Summary Preview Card */}
        <section
          ref={step2Ref}
          className="scroll-mt-20 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
        >
          <div className="lg:col-span-8 rounded-3xl border border-slate-200/90 dark:border-white/10 bg-white/85 dark:bg-[#0F172A]/75 backdrop-blur-xl p-4 sm:p-6 lg:p-7 shadow-lg shadow-slate-900/5 space-y-5">
            <div className="space-y-1">
              <div className="text-xs font-semibold text-sky-700 dark:text-sky-300">
                {t({ th: 'ขั้นตอนที่ 2 จาก 3', en: 'Step 2 of 3', ja: 'ステップ 2 / 3', ko: '2 / 3 단계', zh: '第 2 / 3 步' })}
              </div>
              <h2 className="font-display font-bold text-xl sm:text-2xl text-slate-900 dark:text-white">
                {t({
                  th: 'กดให้คะแนน 4 หัวข้อ',
                  en: 'Rate 4 Translation Criteria',
                  ja: '4つの項目を評価してください',
                  ko: '4개 항목을 평가해 주세요',
                  zh: '为 4 项翻译标准打分',
                })}
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                {t({
                  th: 'แตะเลือกอิโมจิที่ตรงกับความรู้สึกของคุณที่สุด (ค่าเริ่มต้นยังไม่ถูกเลือก กรุณาเลือกให้ครบทั้ง 4 ข้อ)',
                  en: 'Tap the emoji that matches your experience (all 4 start unselected and are required).',
                  ja: '当てはまる絵文字をタップしてください（4項目すべて必須です）。',
                  ko: '가장 잘 맞는 이모지를 탭해 주세요 (4개 항목 모두 필수 선택입니다).',
                  zh: '点击最符合您感受的表情图标（默认未选，4 项均为必选）。',
                })}
              </p>
            </div>

            <div className="space-y-5">
              {RATING_QUESTIONS.map((q) => {
                const currentVal = ratings[q.key];
                const currentOpt = currentVal
                  ? RATING_OPTIONS.find((o) => o.val === currentVal)
                  : null;
                return (
                  <div
                    key={q.key}
                    className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-slate-50/75 dark:bg-white/[0.03] p-3.5 sm:p-4 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                      <div>
                        <div className="font-display font-semibold text-[15px] sm:text-base text-slate-900 dark:text-white leading-snug">
                          {q.label[siteLang]}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {q.hint[siteLang]}
                        </div>
                      </div>
                      <span
                        className={`text-xs font-semibold shrink-0 ${
                          currentOpt
                            ? currentOpt.textCls
                            : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        {currentOpt
                          ? `${currentOpt.emoji} ${currentOpt.label[siteLang]} (${currentOpt.val}/5)`
                          : t({ th: 'ยังไม่เลือก', en: 'Not rated yet', ja: '未選択', ko: '미선택', zh: '未评分' })}
                      </span>
                    </div>

                    <div className="grid grid-cols-5 gap-1.5 sm:gap-2.5">
                      {RATING_OPTIONS.map((opt) => {
                        const checked = currentVal === opt.val;
                        const justPopped = recentPopKey === `${q.key}_${opt.val}`;
                        return (
                          <button
                            key={opt.val}
                            type="button"
                            onClick={() => handleSelectRating(q.key, opt.val)}
                            aria-pressed={checked}
                            aria-label={`${q.label[siteLang]} — ${opt.val}/5 ${opt.label[siteLang]}`}
                            className={`min-h-[70px] sm:min-h-[78px] px-1 py-2 rounded-2xl border flex flex-col items-center justify-center gap-1 transition-all duration-150 active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                              checked
                                ? `${opt.activeCls} ${opt.glowCls} ${justPopped ? 'eval-pop' : ''}`
                                : 'border-slate-200 dark:border-white/10 bg-white/80 dark:bg-slate-900/60 text-slate-700 dark:text-slate-200 hover:border-emerald-400/50 hover:bg-emerald-500/[0.04]'
                            }`}
                          >
                            <span
                              className={`text-xl sm:text-2xl leading-none select-none ${
                                checked && justPopped ? 'eval-emoji-active' : ''
                              }`}
                            >
                              {opt.emoji}
                            </span>
                            <span className="font-num font-bold text-xs sm:text-sm leading-none">
                              {opt.val}
                            </span>
                            <span className="text-[9.5px] sm:text-[11px] font-medium leading-tight text-center truncate max-w-full">
                              {opt.label[siteLang]}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Live Score Preview Summary Card */}
          <aside className="lg:col-span-4 lg:sticky lg:top-20 rounded-3xl border border-slate-200/90 dark:border-white/10 bg-white/90 dark:bg-[#0F172A]/80 backdrop-blur-xl p-5 sm:p-6 shadow-xl shadow-slate-900/5 dark:shadow-emerald-950/20 space-y-5">
            <div className="space-y-1">
              <div className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                {t({
                  th: 'การ์ดพรีวิวคะแนนประเมินรวม',
                  en: 'Live Review Preview',
                  ja: '総合スコア・プレビュー',
                  ko: '실시간 종합 점수 미리보기',
                  zh: '总分实时预览',
                })}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {t({
                  th: 'อัปเดตสดตามหัวข้อที่คุณกดเลือก',
                  en: 'Updates instantly as you rate each item',
                  ja: '評価に合わせてリアルタイム更新されます',
                  ko: '항목을 선택할 때마다 실시간으로 반영됩니다',
                  zh: '随您的选择实时更新',
                })}
              </div>
            </div>

            {/* Selected Game Mini Banner */}
            {selectedGameObj ? (
              <div className="flex items-center gap-3 p-2.5 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-slate-50/80 dark:bg-white/[0.04]">
                <div className="w-16 h-12 rounded-xl overflow-hidden shrink-0 bg-slate-900">
                  <SmartImage
                    src={selectedGameObj.img}
                    alt={selectedGameObj.displayName}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-display font-bold text-sm text-slate-900 dark:text-white truncate">
                    {selectedGameObj.displayName}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {getSourceBadge(selectedGameObj.source, siteLang).label} · {selectedGameObj.tag}
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-3 rounded-2xl border border-dashed border-slate-300 dark:border-white/15 text-xs text-slate-500 dark:text-slate-400 text-center">
                {t({ th: 'ยังไม่ได้เลือกเกม', en: 'No game selected', ja: 'ゲーム未選択', ko: '선택된 게임 없음', zh: '尚未选择游戏' })}
              </div>
            )}

            {/* Total Score Readout */}
            <div className="rounded-2xl bg-slate-100/80 dark:bg-slate-950/60 border border-slate-200/70 dark:border-white/10 p-5 text-center space-y-2">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {t({ th: 'คะแนนรวม', en: 'Total Score', ja: '合計スコア', ko: '총점', zh: '总分' })}
              </div>
              <div
                key={allRated ? totalScore : 'pending'}
                className={`font-num font-bold text-5xl leading-none ${
                  allRated ? `${tier.colorClass} eval-pop` : 'text-slate-400 dark:text-slate-500'
                }`}
              >
                {allRated ? totalScore : '—'}
                <span className="text-xl text-slate-400 dark:text-slate-500">/20</span>
              </div>
              {allRated ? (
                <>
                  <div
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-white dark:bg-white/10 border border-slate-200 dark:border-white/15 ${tier.colorClass}`}
                  >
                    <Star className="w-3.5 h-3.5 fill-current" />
                    <span>
                      {t({ th: 'เกรด', en: 'Grade', ja: '評価', ko: '등급', zh: '评级' })} {tier.badge} · {localizedTier.label}
                    </span>
                  </div>
                  <p className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed pt-1">
                    {localizedTier.message}
                  </p>
                </>
              ) : (
                <p className="text-xs sm:text-[13px] text-slate-500 dark:text-slate-400 leading-relaxed pt-1">
                  {t({
                    th: `เลือกแล้ว ${ratedCount}/4 หัวข้อ กรุณาเลือกให้ครบก่อนกดส่งครับ`,
                    en: `Rated ${ratedCount}/4 criteria. Please complete all 4 to see your grade.`,
                    ja: `${ratedCount}/4 項目を選択済み。全4項目で総合評価が表示されます。`,
                    ko: `${ratedCount}/4개 항목 선택됨. 4개 모두 평가하면 종합 등급이 표시됩니다.`,
                    zh: `已评分 ${ratedCount}/4 项，完成全部 4 项即可查看综合评级。`,
                  })}
                </p>
              )}
            </div>

            {/* 4-Criteria Live Mini Summary */}
            <div className="space-y-2">
              {RATING_QUESTIONS.map((q, idx) => {
                const v = ratings[q.key];
                const opt = v ? RATING_OPTIONS.find((o) => o.val === v) : null;
                const shortTitle = [
                  t({ th: 'ความลื่นไหลของภาษา', en: 'Fluency', ja: '自然さ', ko: '자연스러움', zh: '流畅度' }),
                  t({ th: 'ความถูกต้องคำศัพท์', en: 'Accuracy', ja: '正確さ', ko: '정확성', zh: '准确度' }),
                  t({ th: 'ฟอนต์ & UI ในเกม', en: 'Font & UI', ja: 'フォント・UI', ko: '폰트 · UI', zh: '字体与 UI' }),
                  t({ th: 'ความประทับใจรวม', en: 'Overall', ja: '総合満足度', ko: '종합 만족도', zh: '整体满意度' }),
                ][idx];
                return (
                  <div
                    key={q.key}
                    className="flex items-center justify-between gap-2 text-xs py-1 border-b border-slate-200/60 dark:border-white/5 last:border-b-0"
                  >
                    <span className="text-slate-600 dark:text-slate-300 truncate">{shortTitle}</span>
                    {opt ? (
                      <span className={`font-num font-bold shrink-0 ${opt.textCls}`}>
                        {opt.emoji} {opt.val}/5
                      </span>
                    ) : (
                      <span className="text-slate-400 dark:text-slate-500 shrink-0">—</span>
                    )}
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => scrollToStep(3)}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl border border-emerald-500/35 bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 text-xs sm:text-sm font-bold cursor-pointer transition-colors"
            >
              <span>
                {allRated
                  ? t({ th: 'ไปขั้นตอนที่ 3 · ส่งประเมิน', en: 'Go to Step 3 · Submit', ja: 'ステップ3へ進む', ko: '3단계로 이동 · 제출하기', zh: '前往第 3 步 · 提交' })
                  : t({ th: 'ข้ามไปเขียนข้อเสนอแนะ', en: 'Jump to Feedback', ja: '感想欄へ移動', ko: '의견 작성란으로 이동', zh: '跳转至建议栏' })}
              </span>
            </button>
          </aside>
        </section>

        {/* STEP 3: Feedback + Anti-spam + Submit */}
        <section
          ref={step3Ref}
          className="scroll-mt-20 rounded-3xl border border-slate-200/90 dark:border-white/10 bg-white/85 dark:bg-[#0F172A]/75 backdrop-blur-xl p-4 sm:p-6 lg:p-7 shadow-lg shadow-slate-900/5 space-y-5"
        >
          <div className="space-y-1">
            <div className="text-xs font-semibold text-amber-700 dark:text-amber-300">
              {t({ th: 'ขั้นตอนที่ 3 จาก 3', en: 'Step 3 of 3', ja: 'ステップ 3 / 3', ko: '3 / 3 단계', zh: '第 3 / 3 步' })}
            </div>
            <h2 className="font-display font-bold text-xl sm:text-2xl text-slate-900 dark:text-white">
              {t({
                th: 'เขียนติชมเพิ่มเติม (ไม่บังคับ) & กดส่ง',
                en: 'Optional Feedback & Submit',
                ja: '感想・改善点（任意）と送信',
                ko: '추가 의견 작성 (선택) 및 제출',
                zh: '补充建议（选填）并提交',
              })}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              {t({
                th: 'ทุกข้อความส่งตรงให้ทีมแปลอ่านเพื่อปรับปรุงแพตช์เวอร์ชันถัดไปให้ดียิ่งขึ้นครับ',
                en: 'Every note goes directly to the translation team to improve future patch updates.',
                ja: 'お寄せいただいたご意見は今後のパッチ改善に活用されます。',
                ko: '남겨주신 모든 의견은 번역팀에 전달되어 다음 패치 개선에 반영됩니다.',
                zh: '每条留言都会直达翻译团队，用于持续优化后续补丁版本。',
              })}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="block space-y-2">
              <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                {t({ th: 'ความประทับใจ / ฉากที่ชอบ', en: 'What you loved / favorite scenes', ja: '良かった点・好きなシーン', ko: '좋았던 점 / 인상 깊은 장면', zh: '喜欢的亮点 / 印象深刻的场景' })}
              </span>
              <textarea
                name={GOOGLE_FORM_ENTRIES.praise}
                rows={4}
                value={praise}
                onChange={(e) => setPraise(e.target.value)}
                placeholder={t({
                  th: 'เล่าความประทับใจ หรือฉากที่ชอบให้ทีมแปลชื่นใจหน่อยครับ...',
                  en: 'Share your favorite moments or lines with the translation team...',
                  ja: '印象に残った場面や翻訳の感想をご記入ください...',
                  ko: '좋았던 장면이나 번역 감상을 번역팀에게 들려주세요...',
                  zh: '和翻译团队分享您喜欢的剧情或译文瞬间吧...',
                })}
                className={`w-full rounded-2xl border bg-slate-50/90 dark:bg-slate-950/60 p-3.5 text-sm leading-relaxed text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                  praiseHasSpam
                    ? 'border-rose-500 focus:ring-rose-500/40'
                    : 'border-slate-200 dark:border-white/10 focus:ring-emerald-400/50'
                }`}
              />
              {praiseHasSpam && (
                <p className="text-xs text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>
                    {t({
                      th: 'พบตัวอักษรหรือตัวเลขซ้ำติดกันเกิน 6 ตัว กรุณาแก้ไขข้อความหรือเว้นว่างไว้ครับ',
                      en: 'Repeated characters (6+) detected. Please write proper feedback or leave it blank.',
                      ja: '同じ文字・数字が6文字以上連続しています。修正するか空欄にしてください。',
                      ko: '같은 문자나 숫자가 6자 이상 연속되었습니다. 수정하거나 비워 두세요.',
                      zh: '检测到连续重复 6 个以上的字符，请修改内容或留空。',
                    })}
                  </span>
                </p>
              )}
            </label>

            <label className="block space-y-2">
              <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                {t({ th: 'จุดที่ควรแก้ไข / คำผิด / สระลอย', en: 'Typos / font issues / suggestions', ja: '誤字・表示崩れ・改善してほしい点', ko: '오타 / 폰트 깨짐 / 개선 요청', zh: '错字 / 显示异常 / 改进建议' })}
              </span>
              <textarea
                name={GOOGLE_FORM_ENTRIES.fix}
                rows={4}
                value={fix}
                onChange={(e) => setFix(e.target.value)}
                placeholder={t({
                  th: 'แจ้งจุดที่พบปัญหา (เช่น ชื่อตัวละคร บทพูด หรือสระลอย) ได้เลยครับ...',
                  en: 'Report any typos, character name errors, or UI bugs...',
                  ja: '誤字やキャラクター名、表示の問題などをお知らせください...',
                  ko: '발견한 오타, 캐릭터 이름 오류, UI 버그 등을 알려주세요...',
                  zh: '欢迎反馈错字、角色译名问题或 UI 显示异常...',
                })}
                className={`w-full rounded-2xl border bg-slate-50/90 dark:bg-slate-950/60 p-3.5 text-sm leading-relaxed text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                  fixHasSpam
                    ? 'border-rose-500 focus:ring-rose-500/40'
                    : 'border-slate-200 dark:border-white/10 focus:ring-emerald-400/50'
                }`}
              />
              {fixHasSpam && (
                <p className="text-xs text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>
                    {t({
                      th: 'พบตัวอักษรหรือตัวเลขซ้ำติดกันเกิน 6 ตัว กรุณาแก้ไขข้อความหรือเว้นว่างไว้ครับ',
                      en: 'Repeated characters (6+) detected. Please write proper feedback or leave it blank.',
                      ja: '同じ文字・数字が6文字以上連続しています。修正するか空欄にしてください。',
                      ko: '같은 문자나 숫자가 6자 이상 연속되었습니다. 수정하거나 비워 두세요.',
                      zh: '检测到连续重复 6 个以上的字符，请修改内容或留空。',
                    })}
                  </span>
                </p>
              )}
            </label>
          </div>

          {isOnCooldown && (
            <div className="rounded-2xl border border-amber-400/45 bg-amber-500/12 px-4 py-3 text-xs sm:text-sm text-amber-800 dark:text-amber-200 flex items-center gap-2.5">
              <Clock className="w-4 h-4 shrink-0" />
              <span>
                {t({
                  th: `คุณส่งแบบประเมินเกม "${selectedGameObj?.displayName || selectedGame}" ไปแล้ว สามารถส่งซ้ำได้อีกครั้งในอีกประมาณ ${cooldownMinutesLeft} นาทีครับ`,
                  en: `You already submitted a review for "${selectedGameObj?.displayName || selectedGame}". Try again in about ${cooldownMinutesLeft} min.`,
                  ja: `「${selectedGameObj?.displayName || selectedGame}」は送信済みです。あと約${cooldownMinutesLeft}分後に再送信できます。`,
                  ko: `"${selectedGameObj?.displayName || selectedGame}" 리뷰는 이미 제출하셨습니다. 약 ${cooldownMinutesLeft}분 후 다시 보낼 수 있습니다.`,
                  zh: `您已提交过「${selectedGameObj?.displayName || selectedGame}」的评价，约 ${cooldownMinutesLeft} 分钟后可再次提交。`,
                })}
              </span>
            </div>
          )}

          {/* Friendly Final Action Bar */}
          <div className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-slate-50/80 dark:bg-white/[0.03] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1 text-xs sm:text-sm min-w-0">
              <div className="text-slate-600 dark:text-slate-300 truncate">
                {t({ th: 'เกมที่กำลังประเมิน:', en: 'Selected game:', ja: '選択中のゲーム:', ko: '평가 중인 게임:', zh: '当前评价游戏：' })}{' '}
                <strong className="text-slate-900 dark:text-white">
                  {selectedGameObj?.displayName || t({ th: 'ยังไม่เลือก', en: 'None', ja: '未選択', ko: '미선택', zh: '未选择' })}
                </strong>
              </div>
              {allRated && !isOnCooldown && !hasSpamText ? (
                <div className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300 font-semibold">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    {t({
                      th: `ข้อมูลครบแล้ว! คะแนนรวม ${totalScore}/20 พร้อมส่งเลยครับ`,
                      en: `All set! Total score ${totalScore}/20 — ready to submit.`,
                      ja: `入力完了！合計 ${totalScore}/20 点で送信できます。`,
                      ko: `작성 완료! 총점 ${totalScore}/20점으로 제출할 수 있습니다.`,
                      zh: `已填写完毕！总分 ${totalScore}/20，可以提交了。`,
                    })}
                  </span>
                </div>
              ) : !isOnCooldown ? (
                <div className="text-amber-700 dark:text-amber-300 font-medium">
                  {hasSpamText
                    ? t({
                        th: 'กรุณาแก้ไขข้อความที่มีตัวอักษรซ้ำเกิน 6 ตัวก่อนส่งครับ',
                        en: 'Please edit text containing 6+ repeated characters before submitting.',
                        ja: '6文字以上連続している文字を修正してください。',
                        ko: '6자 이상 연속된 문자가 포함된 내용을 수정해 주세요.',
                        zh: '请先修改包含 6 个以上重复字符的内容。',
                      })
                    : t({
                        th: `กรุณาให้คะแนนให้ครบทั้ง 4 หัวข้อก่อนส่งครับ (เลือกแล้ว ${ratedCount}/4)`,
                        en: `Please finish all 4 ratings before submitting (${ratedCount}/4 selected).`,
                        ja: `送信前に4項目すべてを選択してください（${ratedCount}/4 選択済み）。`,
                        ko: `제출하기 전에 4개 항목을 모두 평가해 주세요 (${ratedCount}/4 선택됨).`,
                        zh: `提交前请先完成全部 4 项评分（已选 ${ratedCount}/4）。`,
                      })}
                </div>
              ) : null}
            </div>

            <button
              type="submit"
              disabled={submitting || isOnCooldown || hasSpamText}
              className={`w-full sm:w-auto min-h-[52px] inline-flex items-center justify-center gap-2 px-7 py-3 rounded-2xl text-sm sm:text-base font-bold transition-all cursor-pointer active:scale-[0.98] shrink-0 disabled:opacity-55 disabled:cursor-not-allowed ${
                allRated && !isOnCooldown && !hasSpamText
                  ? 'bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white shadow-lg shadow-emerald-500/30'
                  : 'bg-slate-300 dark:bg-white/15 text-slate-800 dark:text-slate-100 hover:bg-slate-400/70 dark:hover:bg-white/20'
              }`}
            >
              {isOnCooldown ? <Clock className="w-4 h-4 shrink-0" /> : <Send className="w-4 h-4 shrink-0" />}
              <span>
                {submitting
                  ? t({ th: 'กำลังส่งแบบประเมิน...', en: 'Submitting...', ja: '送信中...', ko: '제출 중...', zh: '正在提交...' })
                  : isOnCooldown
                    ? t({
                        th: `ส่งซ้ำได้ใน ${cooldownMinutesLeft} นาที`,
                        en: `Retry in ${cooldownMinutesLeft} min`,
                        ja: `あと${cooldownMinutesLeft}分で送信可能`,
                        ko: `${cooldownMinutesLeft}분 후 재제출 가능`,
                        zh: `${cooldownMinutesLeft} 分钟后可重试`,
                      })
                    : t({ th: 'ส่งแบบประเมิน', en: 'Submit Review', ja: 'レビューを送信', ko: '리뷰 제출', zh: '提交评价' })}
              </span>
            </button>
          </div>
        </section>
      </form>
    </div>
  );
}
