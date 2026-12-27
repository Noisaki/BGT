import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onValue, ref, update, set, remove, push, increment } from 'firebase/database';
import { onAuthStateChanged } from 'firebase/auth';
import {
  BGT_ACHIEVEMENTS,
  DAILY_FARM_CAP,
  DEFAULT_THAI_MOD_HUB,
  GAMES_LIST,
  POINT_NAME,
  POINT_UNIT,
  PROFILE_BG_PRESETS,
  ROLE_TIERS,
  STORAGE_KEYS,
  XMAS_END_MS,
  XMAS_START_MS,
} from '../lib/constants';
import {
  clearDiscordToken,
  consumeFirebaseRedirectResult,
  extractDiscordTokenFromHash,
  fetchDiscordProfile,
  formatFirebaseAuthErrorTH,
  getSavedDiscordToken,
  linkGoogleForFirebaseSync,
  signInWithFacebookBGT,
  signInWithGoogleBGT,
  signOutAll,
  startDiscordOAuth,
  unlinkFirebaseAuthOnly,
  type FirebaseLinkedAdmin,
} from '../lib/auth';
import { audioEngine, type BgmStatus } from '../lib/audio';
import { auth, db } from '../lib/firebase';
import {
  getDocumentTitle,
  getNavLabel,
  isValidSiteLang,
  nextSiteLang,
  pickLang,
  type SiteLang,
} from '../lib/i18n';
import {
  buildPageHash,
  getBangkokDateStr,
  getDonateDailyPointBonus,
  getEffectiveRoleTier,
  getFarmStepInfo,
  getGenkiStageData,
  getHorrorRoundConfig,
  getLevelFromHearts,
  XMAS_EVENT_CONFIG,
  getTopApologyRequirement,
  getWorkshopStats,
  getXmasLegacyPerk,
  hasBannedText,
  isDecemberChristmasWindow,
  isDecorationUnlocked,
  isSafeDbKey,
  isVerifiedVoteAdmin,
  parsePageFromHash,
  resolveEffectiveQuizCosmetics,
  rollGiftQuality,
  sanitizeSafeHref,
  sanitizeSafeImageSrc,
  sanitizeThaiModHubConfig,
} from '../lib/rules';
import { CURSED_TITLES, LEVEL_TITLES, QUIZ_FAN_TITLES } from '../lib/constants';
import {
  ARCHIVE_REOPEN_GAP_MS,
  clearReloadBurst,
  pickSessionArchiveCode,
  readArchiveState,
  recordPageReloadBurst,
  resolveHorrorPath,
  sanitizeEchoQuery,
  writeArchiveState,
  type ArchiveStage,
  type ArchiveTriggerSource,
} from '../lib/horror';
import type {
  CommunityPost,
  ConfirmDialogState,
  CurrentUser,
  DeveloperItem,
  DonateSlip,
  EvalGame,
  GameWishItem,
  ItchStats,
  PageId,
  ThaiModHubConfig,
  TranslationProject,
  UserRecord,
} from '../lib/types';
import {
  DEFAULT_QUIZ_SETTINGS,
  calculateQuizCrystalReward,
  cloneQuizQuestion,
  diagnoseQuizQuestion,
  getBangkokDateKey,
  getQuizFanTitle,
  getQuizTop3RankMap,
  sanitizeQuizQuestion,
  sanitizeQuizReport,
  sanitizeQuizSettings,
  sortQuizLeaderboard,
  stripUndefinedDeep,
  type QuizChallengeMode,
  type QuizCrystalRewardResult,
  type QuizDifficulty,
  type QuizLeaderboardEntry,
  type QuizQuestion,
  type QuizReportItem,
  type QuizSettings,
} from '../lib/quiz';

const STORAGE_KEY_QUIZ_UNSYNCED = 'bgt_quiz_unsynced_v1';

function readUnsyncedQuizIds(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_QUIZ_UNSYNCED);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string' && x.length > 0) : [];
  } catch {
    return [];
  }
}

function writeUnsyncedQuizIds(ids: readonly string[]) {
  try {
    const unique = Array.from(new Set(ids.filter(Boolean)));
    if (unique.length === 0) localStorage.removeItem(STORAGE_KEY_QUIZ_UNSYNCED);
    else localStorage.setItem(STORAGE_KEY_QUIZ_UNSYNCED, JSON.stringify(unique));
  } catch {
    // ignore storage errors
  }
}

function formatFirebaseError(err: unknown): string {
  const raw =
    err && typeof err === 'object' && typeof (err as { message?: unknown }).message === 'string'
      ? (err as { message: string }).message.trim()
      : String(err || 'ไม่ทราบสาเหตุ');
  if (/permission_denied|permission denied/i.test(raw)) {
    return 'ไม่มีสิทธิ์เขียนข้อมูล (PERMISSION_DENIED) — กรุณากด "เชื่อมสิทธิ์ด้วย Google" ในหน้าแอดมิน แล้วคัดลอกกฎ Firebase Rules ไปกด Publish ใน Firebase Console';
  }
  return raw.slice(0, 180);
}

export interface QuizLoadDiagnostics {
  source: 'firebase' | 'cache' | 'none';
  rawCount: number;
  loadedCount: number;
  skipped: { id: string; reason: string; preview: string }[];
  legacyCacheCount: number;
  legacyCacheKeys: string[];
  unsyncedIds: string[];
  syncError: string;
}

function scanLegacyQuizLocalStorage(): { count: number; keys: string[] } {
  const knownKeys = new Set<string>([
    STORAGE_KEYS.quizQuestions,
    STORAGE_KEYS.quizLeaderboard,
    STORAGE_KEYS.quizSettings,
    STORAGE_KEYS.quizReports,
    STORAGE_KEYS.quizDailyDone,
  ]);
  let count = 0;
  const keys: string[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || knownKeys.has(k)) continue;
      if (!/quiz|question/i.test(k)) continue;
      const raw = localStorage.getItem(k);
      if (!raw) continue;
      try {
        const parsed: unknown = JSON.parse(raw);
        let itemCount = 0;
        if (Array.isArray(parsed)) {
          itemCount = parsed.filter((x) => x && typeof x === 'object' && ('prompt' in x || 'choices' in x)).length;
        } else if (parsed && typeof parsed === 'object') {
          itemCount = Object.values(parsed as Record<string, unknown>).filter(
            (x) => x && typeof x === 'object' && ('prompt' in x || 'choices' in x)
          ).length;
        }
        if (itemCount > 0) {
          count += itemCount;
          keys.push(k);
        }
      } catch {
        // ignore non-JSON key
      }
    }
  } catch {
    // ignore storage access errors
  }
  return { count, keys };
}

export interface ToastItem {
  id: number;
  message: string;
}

interface AppContextValue {
  // Navigation & Theme
  page: PageId;
  setPage: (p: PageId) => void;
  copyCurrentPageLink: (targetPage?: PageId) => void;
  darkMode: boolean;
  toggleDarkMode: () => void;
  xmasThemeEnabled: boolean;
  toggleXmasTheme: () => void;
  siteLang: SiteLang;
  setSiteLang: (lang: SiteLang) => void;
  toggleSiteLang: () => void;
  genkiFx: boolean;
  toggleGenkiFx: () => void;
  soundOn: boolean;
  toggleSound: () => void;
  bgmEnabled: boolean;
  bgmTrackId: string;
  bgmVolume: number;
  bgmStatus: BgmStatus;
  toggleBgm: () => void;
  selectBgmTrack: (trackId: string) => void;
  setBgmVolume: (vol: number) => void;

  // Login Gate
  loginGateOpen: boolean;
  dismissLoginGate: () => void;
  openLoginGate: () => void;
  loginInfoMsg: string | null;
  loginError: string | null;
  clearLoginError: () => void;
  openLoginInfo: (msg?: string) => void;
  closeLoginInfo: () => void;

  // Auth
  currentUser: CurrentUser | null;
  authLoading: boolean;
  firebaseAdminAuth: FirebaseLinkedAdmin | null;
  loginWithDiscord: () => void;
  loginWithGoogle: () => Promise<void>;
  loginWithFacebook: () => Promise<void>;
  linkFirebaseAdminWithGoogle: () => Promise<boolean>;
  unlinkFirebaseAdmin: () => Promise<void>;
  refreshRoles: () => Promise<void>;
  logout: () => Promise<void>;

  // Data from Firebase RTDB
  globalHearts: number;
  usersCache: Record<string, UserRecord>;
  itchStats: ItchStats | null;
  projects: TranslationProject[];
  wishes: GameWishItem[];
  developers: DeveloperItem[];
  donateSlips: DonateSlip[];
  thaiModHub: ThaiModHubConfig;
  evalGames: EvalGame[];
  customEvalGames: EvalGame[];
  posts: CommunityPost[];
  quizQuestions: QuizQuestion[];
  quizLoadDiagnostics: QuizLoadDiagnostics;
  quizLeaderboard: QuizLeaderboardEntry[];
  quizTop3Map: Record<string, 1 | 2 | 3>;
  myQuizRank: 1 | 2 | 3 | null;
  quizCrystalToday: number;
  quizSettings: QuizSettings;
  quizReports: QuizReportItem[];
  dailyQuizDoneDate: string;
  quizTestMode: boolean;
  setQuizTestMode: (v: boolean) => void;
  lkArchive: { id: string; name: string; avatar?: string; score: number }[];
  dbConnected: boolean;

  // Economy & Genki
  genkiCharge: number;
  genkiStage: ReturnType<typeof getGenkiStageData>;
  myEco: {
    points: number;
    farmedToday: number;
    votesToday: number;
    commentBonusToday: boolean;
    evalBonusToday: boolean;
    achUnlocked: Record<string, boolean | number>;
    achClaimed: Record<string, boolean | number>;
    achPinned: string[];
  };
  myUserRecord: UserRecord;
  effectiveTier: number;
  clickCheerHeart: () => void;
  claimDailyCheckin: () => void;
  unlockAchievement: (achId: string) => void;
  claimAchievement: (achId: string) => void;
  togglePinAchievement: (achId: string) => void;
  spendPoints: (amount: number, extraUpdates?: Record<string, unknown>) => Promise<boolean>;
  addPoints: (amount: number, extraUpdates?: Record<string, unknown>) => Promise<void>;
  saveProfileChanges: (payload: {
    customName: string;
    bio: string;
    customAvatar: string;
    banner: string;
    cardBg?: string;
    cardFrameStyle?: string;
    bannerPosX: number;
    bannerPosY: number;
    bannerZoom: number;
    decoration: string;
    equippedTitle: string;
  }) => Promise<boolean>;
  hypeProject: (projectId: string) => void;

  // Christmas 2026: Community Star Tree + Advent + Secret Santa
  isXmasActive: boolean;
  xmasBagCount: number;
  xmasCraftEndAt: number;
  xmasElfNextAt: number;
  xmasStats: ReturnType<typeof getWorkshopStats>;
  xmasLegacyPerk: ReturnType<typeof getXmasLegacyPerk>;
  xmasBusy: boolean;
  xmasTodaySent: number;
  xmasAdventClaimedToday: boolean;
  xmasLastReveal: {
    tier: 'common' | 'rare' | 'epic' | 'legend' | 'mythic';
    label: string;
    pts: number;
    stars: number;
    source: 'advent' | 'send' | 'inbox';
    toName?: string;
    wishMsg?: string;
  } | null;
  clearXmasLastReveal: () => void;
  claimXmasAdventGift: () => Promise<void>;
  claimCraftedGift: () => void;
  buyXmasUpgrade: (type: 'exp' | 'bag' | 'luck' | 'elfSpeed' | 'elfCount') => Promise<void>;
  sendXmasGift: (targetUid: string | null, qty?: number, wishMsg?: string) => Promise<{
    sentCount: number;
    results: { toName: string; tier: string; label: string; pts: number }[];
  } | null>;
  openInboxGift: (giftId: string) => Promise<void>;
  openAllInboxGifts: () => Promise<void>;

  // Modals
  editProfileOpen: boolean;
  setEditProfileOpen: (v: boolean) => void;
  achievementsOpen: boolean;
  setAchievementsOpen: (v: boolean) => void;
  slipModalOpen: boolean;
  setSlipModalOpen: (v: boolean) => void;
  wishModalOpen: boolean;
  setWishModalOpen: (v: boolean) => void;
  adminModalOpen: boolean;
  setAdminModalOpen: (v: boolean) => void;
  adminModalTab: 'hub' | 'posts' | 'projects' | 'devs' | 'eval' | 'quiz' | 'slips' | 'system';
  setAdminModalTab: (tab: 'hub' | 'posts' | 'projects' | 'devs' | 'eval' | 'quiz' | 'slips' | 'system') => void;
  adminEditProjectId: string | null;
  setAdminEditProjectId: (id: string | null) => void;
  adminEditDevId: string | null;
  setAdminEditDevId: (id: string | null) => void;
  adminEditPostId: string | null;
  setAdminEditPostId: (id: string | null) => void;
  adminEditQuizId: string | null;
  setAdminEditQuizId: (id: string | null) => void;
  openAdminEditor: (
    tab: 'hub' | 'posts' | 'projects' | 'devs' | 'eval' | 'quiz' | 'slips' | 'system',
    editId?: string | null
  ) => void;
  hoverUser: { uid: string; anchorRect?: DOMRect | null } | null;
  setHoverUser: (v: { uid: string; anchorRect?: DOMRect | null } | null) => void;
  confirmDialog: ConfirmDialogState | null;
  openConfirm: (cfg: Omit<ConfirmDialogState, 'open'>) => void;
  closeConfirm: () => void;
  thankYouModal: { open: boolean; gameName: string; totalScore: number; bonus: number } | null;
  setThankYouModal: (v: { open: boolean; gameName: string; totalScore: number; bonus: number } | null) => void;

  // Horror & Curse King Easter Egg
  isHorrorTriggered: boolean;
  horrorReason: 'all_one' | 'low_repeat' | 'admin' | ArchiveTriggerSource;
  lowRatingStrikes: number;
  recordLowRatingStrike: () => number;
  resetLowRatingStrikes: () => void;
  curseCount: number;
  horrorEyesClosed: number;
  horrorEyesTarget: number;
  horrorConfessDone: boolean;
  topApologyClicks: number;
  topApologyTarget: number;
  bottomApologyClicks: number;
  curseKingWarningOpen: boolean;
  curseKingStageOpen: boolean;
  triggerHorrorMode: (forceRound?: number, reason?: 'all_one' | 'low_repeat' | 'admin' | ArchiveTriggerSource, metaQuery?: string) => void;
  recordHorrorEyeClick: () => void;
  recordHorrorConfess: () => void;
  recordTopApology: () => void;
  recordBottomApology: () => void;
  forgiveAndResetHorror: (silent?: boolean) => void;
  openCurseKingWarning: () => void;
  closeCurseKingWarning: () => void;
  startCurseKingRoute: () => void;
  finishCurseKingRoute: () => void;

  // PROTO-AI shared trigger & horror corruption state
  protoCheerTick: number;
  protoHintMessage: string | null;
  pushProtoHint: (msg: string) => void;
  protoCorrupted: boolean;
  setProtoCorrupted: (v: boolean) => void;
  resetProtoCorruption: () => void;

  // Toasts
  toasts: ToastItem[];
  showToast: (msg: string) => void;

  // Admin helpers
  adminResetProfile: (uid: string) => Promise<void>;
  adminToggleBanProfile: (uid: string) => Promise<void>;
  adminApproveSlip: (slip: DonateSlip) => Promise<void>;
  adminDeleteSlip: (slip: DonateSlip) => Promise<void>;
  adminUpdateDonate: (uid: string, amount: number, mode: 'add' | 'set') => Promise<void>;
  adminSaveThaiModHub: (cfg: Partial<ThaiModHubConfig>) => Promise<boolean>;
  adminSaveEvalGame: (game: { id?: string; name: string; tag: 'VN' | 'RPG'; img: string }) => Promise<boolean>;
  adminDeleteEvalGame: (id: string) => Promise<boolean>;
  adminSavePost: (post: Partial<CommunityPost> & { id?: string }) => Promise<boolean>;
  adminDeletePost: (id: string) => Promise<void>;
  adminSaveQuizQuestion: (q: Partial<QuizQuestion> & { id?: string }) => Promise<boolean>;
  adminImportQuizQuestions: (questions: QuizQuestion[]) => Promise<{ imported: number; failed: number; synced: number; syncError?: string }>;
  adminSyncPendingQuizQuestions: () => Promise<void>;
  adminDuplicateQuizQuestion: (q: QuizQuestion) => Promise<void>;
  adminSaveQuizSettings: (patch: Partial<QuizSettings>) => Promise<void>;
  adminDeleteQuizQuestion: (id: string) => Promise<void>;
  submitQuizScore: (entry: Omit<QuizLeaderboardEntry, 'id' | 'ts'>) => Promise<void>;
  claimQuizCrystalReward: (params: {
    difficulty: QuizDifficulty;
    challengeMode?: QuizChallengeMode;
    correctCount: number;
    totalQuestions: number;
    finishedAllOrOutOfLives: boolean;
    totalScore: number;
    isDailyFirstClear?: boolean;
    isTestMode?: boolean;
  }) => Promise<QuizCrystalRewardResult>;
  submitQuizReport: (report: Omit<QuizReportItem, 'id' | 'ts'>) => Promise<boolean>;
  adminDismissQuizReport: (id: string) => Promise<void>;
  adminClearQuizReports: () => Promise<void>;
  markDailyQuizCompleted: (dateKey?: string) => void;
  adminSaveProject: (proj: Partial<TranslationProject> & { id?: string }) => Promise<boolean>;
  adminDeleteProject: (id: string) => Promise<void>;
  adminSaveDeveloper: (dev: Partial<DeveloperItem> & { id?: string }) => Promise<boolean>;
  adminDeleteDeveloper: (id: string) => Promise<void>;
  adminAddWish: (wish: { title: string; url?: string; hostLabel?: string; cover?: string; note?: string; genre?: string }) => Promise<boolean>;
  voteWish: (wishId: string) => Promise<boolean>;
  sendDevHeart: (devId: string) => Promise<boolean>;
  addDevComment: (devId: string, text: string) => Promise<boolean>;
  submitSlip: (amount: number, note: string, imageData: string) => Promise<boolean>;
}

const AppContext = createContext<AppContextValue | null>(null);

export const useApp = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
};

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [page, setPageState] = useState<PageId>(() => {
    try {
      const fromHash = parsePageFromHash(window.location.hash);
      if (fromHash) return fromHash;
    } catch {
      // ignore
    }
    return 'home';
  });
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.darkMode);
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  });
  const [xmasThemeEnabled, setXmasThemeEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.xmasTheme);
      if (saved === '1') return true;
      if (saved === '0') return false;
      return isDecemberChristmasWindow();
    } catch {
      return isDecemberChristmasWindow();
    }
  });
  const [siteLang, setSiteLangState] = useState<SiteLang>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.siteLang);
      return isValidSiteLang(raw) ? raw : 'th';
    } catch {
      return 'th';
    }
  });
  const siteLangRef = useRef<SiteLang>(siteLang);
  siteLangRef.current = siteLang;
  const lt = useCallback(
    (th: string, en: string, ja: string) => pickLang(siteLangRef.current, { th, en, ja }),
    []
  );
  const [genkiFx, setGenkiFx] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.genkiFx) !== '0';
    } catch {
      return true;
    }
  });
  const [soundOn, setSoundOn] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.genkiSfx) !== '0';
    } catch {
      return true;
    }
  });
  const [bgmEnabled, setBgmEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.bgmEnabled) === '1';
    } catch {
      return false;
    }
  });
  const [bgmTrackId, setBgmTrackId] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.bgmTrack);
      return saved && saved !== 'default' ? saved : 'xmas';
    } catch {
      return 'xmas';
    }
  });
  const [bgmVolume, setBgmVolumeState] = useState<number>(0.35);
  const [bgmStatus, setBgmStatus] = useState<BgmStatus>('idle');

  // Skip login gate automatically for ?autostart=1, Discord OAuth callback, or direct deep links (#/eval, #/projects, etc.)
  const [loginGateOpen, setLoginGateOpen] = useState<boolean>(() => {
    try {
      if (new URLSearchParams(window.location.search).get('autostart') === '1') {
        return false;
      }
      if (window.location.hash && window.location.hash.includes('access_token=')) {
        return false;
      }
      const deep = parsePageFromHash(window.location.hash);
      if (deep && deep !== 'home') {
        return false;
      }
    } catch {
      // ignore
    }
    return true;
  });

  const [loginInfoMsg, setLoginInfoMsg] = useState<string | null>(null);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [firebaseAdminAuth, setFirebaseAdminAuth] = useState<FirebaseLinkedAdmin | null>(null);

  // Realtime DB states
  const [dbConnected, setDbConnected] = useState(false);
  const [globalHearts, setGlobalHearts] = useState(0);
  const [usersCache, setUsersCache] = useState<Record<string, UserRecord>>({});
  const [itchStats, setItchStats] = useState<ItchStats | null>(null);
  const [projects, setProjects] = useState<TranslationProject[]>([]);
  const [wishes, setWishes] = useState<GameWishItem[]>([]);
  const [developers, setDevelopers] = useState<DeveloperItem[]>([]);
  const [donateSlips, setDonateSlips] = useState<DonateSlip[]>([]);
  const [thaiModHub, setThaiModHub] = useState<ThaiModHubConfig>({ ...DEFAULT_THAI_MOD_HUB });
  const [customEvalGames, setCustomEvalGames] = useState<EvalGame[]>([]);
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.quizQuestions);
      if (saved) {
        const parsed = JSON.parse(saved) as QuizQuestion[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });
  const [quizLoadDiagnostics, setQuizLoadDiagnostics] = useState<QuizLoadDiagnostics>(() => {
    const legacy = scanLegacyQuizLocalStorage();
    let cacheCount = 0;
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.quizQuestions);
      if (saved) {
        const parsed = JSON.parse(saved) as unknown;
        if (Array.isArray(parsed)) cacheCount = parsed.length;
      }
    } catch {
      // ignore
    }
    return {
      source: cacheCount > 0 ? 'cache' : 'none',
      rawCount: cacheCount,
      loadedCount: cacheCount,
      skipped: [],
      legacyCacheCount: legacy.count,
      legacyCacheKeys: legacy.keys,
      unsyncedIds: readUnsyncedQuizIds(),
      syncError: '',
    };
  });
  const [quizSettings, setQuizSettings] = useState<QuizSettings>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.quizSettings);
      if (saved) {
        return sanitizeQuizSettings(JSON.parse(saved) as Partial<QuizSettings>);
      }
    } catch {
      // ignore
    }
    return { ...DEFAULT_QUIZ_SETTINGS };
  });
  const [quizLeaderboard, setQuizLeaderboard] = useState<QuizLeaderboardEntry[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.quizLeaderboard);
      if (saved) {
        const parsed = JSON.parse(saved) as QuizLeaderboardEntry[];
        if (Array.isArray(parsed)) return sortQuizLeaderboard(parsed);
      }
    } catch {
      // ignore
    }
    return [];
  });
  const [quizReports, setQuizReports] = useState<QuizReportItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.quizReports);
      if (saved) {
        const parsed = JSON.parse(saved) as QuizReportItem[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });
  const [dailyQuizDoneDate, setDailyQuizDoneDate] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.quizDailyDone) || '';
    } catch {
      return '';
    }
  });
  const [lkArchive, setLkArchive] = useState<{ id: string; name: string; avatar?: string; score: number }[]>([]);

  // Local optimistic fallback state for guests / offline mode
  const [pendingFarmPts, setPendingFarmPts] = useState(0);
  const farmClickBufRef = useRef(0);
  const pendingFarmPtsRef = useRef(0);
  const farmFlushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Genkidama Charge
  const [genkiCharge, setGenkiCharge] = useState(0);
  const genkiChargeRef = useRef(0);

  // Workshop state
  const [xmasBagCount, setXmasBagCount] = useState<number>(() => {
    try {
      return Math.min(15, parseInt(localStorage.getItem(STORAGE_KEYS.xmasBag) || '1', 10) || 1);
    } catch {
      return 1;
    }
  });
  const [xmasCraftEndAt, setXmasCraftEndAt] = useState<number>(() => {
    try {
      return parseInt(localStorage.getItem(STORAGE_KEYS.xmasCraftEnd) || '0', 10) || 0;
    } catch {
      return 0;
    }
  });
  const [xmasBusy, setXmasBusy] = useState(false);
  const [xmasElfNextAt, setXmasElfNextAt] = useState<number>(() => {
    try {
      const saved = parseInt(localStorage.getItem(`${STORAGE_KEYS.xmasElfTsPrefix}next`) || '0', 10) || 0;
      return saved > 0 ? saved : Date.now() + 120_000;
    } catch {
      return Date.now() + 120_000;
    }
  });
  const [xmasLastReveal, setXmasLastReveal] = useState<{
    tier: 'common' | 'rare' | 'epic' | 'legend' | 'mythic';
    label: string;
    pts: number;
    stars: number;
    source: 'advent' | 'send' | 'inbox';
    toName?: string;
    wishMsg?: string;
  } | null>(null);
  const xmasBusyRef = useRef(false);

  // Modals
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [achievementsOpen, setAchievementsOpen] = useState(false);
  const [slipModalOpen, setSlipModalOpen] = useState(false);
  const [wishModalOpen, setWishModalOpen] = useState(false);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [adminModalTab, setAdminModalTab] = useState<'hub' | 'posts' | 'projects' | 'devs' | 'eval' | 'quiz' | 'slips' | 'system'>('hub');
  const [adminEditProjectId, setAdminEditProjectId] = useState<string | null>(null);
  const [adminEditDevId, setAdminEditDevId] = useState<string | null>(null);
  const [adminEditPostId, setAdminEditPostId] = useState<string | null>(null);
  const [adminEditQuizId, setAdminEditQuizId] = useState<string | null>(null);
  const [quizTestMode, setQuizTestMode] = useState(false);
  const [hoverUser, setHoverUser] = useState<{ uid: string; anchorRect?: DOMRect | null } | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);
  const [thankYouModal, setThankYouModal] = useState<{
    open: boolean;
    gameName: string;
    totalScore: number;
    bonus: number;
  } | null>(null);

  // Horror state
  const [isHorrorTriggered, setIsHorrorTriggered] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.cursed) === '1';
    } catch {
      return false;
    }
  });
  const [curseCount, setCurseCount] = useState<number>(() => {
    try {
      return Math.max(0, Number(localStorage.getItem(STORAGE_KEYS.curseCount) || 0));
    } catch {
      return 0;
    }
  });
  const [horrorReason, setHorrorReason] = useState<'all_one' | 'low_repeat' | 'admin' | ArchiveTriggerSource>('search_666');
  const [lowRatingStrikes, setLowRatingStrikes] = useState<number>(() => {
    try {
      return Math.max(0, Number(localStorage.getItem(STORAGE_KEYS.lowRatingStrikes) || 0));
    } catch {
      return 0;
    }
  });
  const [horrorEyesClosed, setHorrorEyesClosed] = useState(0);
  const [horrorConfessDone, setHorrorConfessDone] = useState(false);
  const [topApologyClicks, setTopApologyClicks] = useState(0);
  const [bottomApologyClicks, setBottomApologyClicks] = useState(0);
  const [curseKingWarningOpen, setCurseKingWarningOpen] = useState(false);
  const [curseKingStageOpen, setCurseKingStageOpen] = useState(false);

  // PROTO-AI
  const [protoCheerTick, setProtoCheerTick] = useState(0);
  const [protoHintMessage, setProtoHintMessage] = useState<string | null>(null);
  const protoHintTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [protoCorrupted, setProtoCorruptedState] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.protoCorrupted) === '1';
    } catch {
      return false;
    }
  });

  // Toasts
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastIdRef = useRef(1);

  const showToast = useCallback((message: string) => {
    const id = toastIdRef.current++;
    setToasts((prev) => [...prev.slice(-2), { id, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const pushProtoHint = useCallback((msg: string) => {
    setProtoHintMessage(msg);
    if (protoHintTimerRef.current) clearTimeout(protoHintTimerRef.current);
    protoHintTimerRef.current = setTimeout(() => setProtoHintMessage(null), 4800);
  }, []);

  const setProtoCorrupted = useCallback((val: boolean) => {
    setProtoCorruptedState(val);
    try {
      if (val) {
        localStorage.setItem(STORAGE_KEYS.protoCorrupted, '1');
      } else {
        localStorage.removeItem(STORAGE_KEYS.protoCorrupted);
      }
    } catch {
      // ignore
    }
  }, []);

  const resetProtoCorruption = useCallback(() => {
    setProtoCorrupted(false);
    audioEngine.playCoin();
    showToast('💙 ฟื้นฟูระบบ PROTO-AI กลับสู่สภาพปกติแล้ว!');
  }, [setProtoCorrupted, showToast]);

  const openAdminEditor = useCallback(
    (tab: 'hub' | 'posts' | 'projects' | 'devs' | 'eval' | 'quiz' | 'slips' | 'system', editId: string | null = null) => {
      if (!isVerifiedVoteAdmin(currentUser)) return;
      setAdminModalTab(tab);
      setAdminEditProjectId(tab === 'projects' ? editId : null);
      setAdminEditDevId(tab === 'devs' ? editId : null);
      setAdminEditPostId(tab === 'posts' ? editId : null);
      setAdminEditQuizId(tab === 'quiz' ? editId : null);
      setAdminModalOpen(true);
    },
    [currentUser]
  );

  // Apply dark mode & horror mode classes on document element
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem(STORAGE_KEYS.darkMode, darkMode ? '1' : '0');
    } catch {
      // ignore
    }
  }, [darkMode]);

  useEffect(() => {
    document.body.classList.toggle('horror-mode', isHorrorTriggered);
    audioEngine.isHorror = isHorrorTriggered;
  }, [isHorrorTriggered]);

  useEffect(() => {
    document.body.classList.toggle('xmas-mode', xmasThemeEnabled && !isHorrorTriggered);
    try {
      localStorage.setItem(STORAGE_KEYS.xmasTheme, xmasThemeEnabled ? '1' : '0');
    } catch {
      // ignore
    }
  }, [xmasThemeEnabled, isHorrorTriggered]);

  // Normalize legacy/alias hashes (e.g. #/gacha -> #/quiz) and listen for browser back/forward
  useEffect(() => {
    const syncCanonicalHash = (target: PageId) => {
      const canonical = buildPageHash(target);
      if (window.location.hash && window.location.hash !== canonical) {
        try {
          window.history.replaceState(null, '', window.location.pathname + window.location.search + canonical);
        } catch {
          // ignore
        }
      }
    };
    if (!window.location.hash.includes('access_token=')) {
      const initialTarget = parsePageFromHash(window.location.hash);
      if (initialTarget) syncCanonicalHash(initialTarget);
    }
    const onHashChange = () => {
      if (window.location.hash.includes('access_token=')) return;
      const target = parsePageFromHash(window.location.hash);
      if (target) {
        setPageState(target);
        syncCanonicalHash(target);
        if (target !== 'home') setLoginGateOpen(false);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Subscribe to real MP3 playback status
  useEffect(() => {
    return audioEngine.onBgmStatus(setBgmStatus);
  }, []);

  // Adjust volume ONLY — never restarts or overlaps the active track
  useEffect(() => {
    audioEngine.setBgmVolume(bgmVolume);
  }, [bgmVolume]);

  // Sync music engine with saved track & enabled preference (single source of play/pause)
  useEffect(() => {
    audioEngine.currentTrackId = bgmTrackId;
    try {
      localStorage.setItem(STORAGE_KEYS.bgmTrack, bgmTrackId);
      localStorage.setItem(STORAGE_KEYS.bgmEnabled, bgmEnabled ? '1' : '0');
    } catch {
      // ignore
    }
    if (bgmEnabled && !isHorrorTriggered && page !== 'quiz') {
      audioEngine.playBgm(bgmTrackId);
    } else {
      audioEngine.stopBgm();
    }
  }, [bgmEnabled, bgmTrackId, isHorrorTriggered, page]);

  useEffect(() => {
    audioEngine.soundEnabled = soundOn;
    audioEngine.genkiSfxEnabled = soundOn;
    if (!soundOn) {
      audioEngine.stopAllHorrorAudio();
    }
    try {
      localStorage.setItem(STORAGE_KEYS.genkiSfx, soundOn ? '1' : '0');
    } catch {
      // ignore
    }
  }, [soundOn]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.genkiFx, genkiFx ? '1' : '0');
    } catch {
      // ignore
    }
  }, [genkiFx]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.siteLang, siteLang);
    } catch {
      // ignore
    }
    try {
      document.documentElement.lang = siteLang;
      document.title = getDocumentTitle(siteLang);
    } catch {
      // ignore
    }
  }, [siteLang]);

  // Smooth Genkidama decay loop
  useEffect(() => {
    const timer = setInterval(() => {
      if (genkiChargeRef.current > 0) {
        genkiChargeRef.current = Math.max(0, genkiChargeRef.current - 3.5);
        setGenkiCharge(genkiChargeRef.current);
      }
    }, 120);
    return () => clearInterval(timer);
  }, []);

  // Sync user to Firebase RTDB on login
  const syncUserToFirebase = useCallback(async (u: CurrentUser) => {
    if (!db) return;
    try {
      const updates: Record<string, unknown> = {
        [`users/${u.id}/name`]: u.name,
        [`users/${u.id}/avatar`]: u.avatar,
        [`users/${u.id}/provider`]: u.provider,
        [`users/${u.id}/lastSeen`]: Date.now(),
      };
      if (u.provider === 'discord') {
        updates[`users/${u.id}/roleTier`] = u.roleTier;
        updates[`users/${u.id}/roles`] = u.roles || [];
      }
      await update(ref(db), updates);
    } catch (err) {
      console.warn('[BGT] Failed to sync user profile:', err);
    }
  }, []);

  // Restore Auth Session (Discord hash / saved token / Firebase redirect / Google or Facebook)
  useEffect(() => {
    let active = true;
    const initAuth = async () => {
      const hashToken = extractDiscordTokenFromHash();
      const token = hashToken || getSavedDiscordToken();
      if (token) {
        try {
          const discordUser = await fetchDiscordProfile(token);
          if (active && discordUser) {
            setCurrentUser(discordUser);
            setLoginGateOpen(false);
            setLoginError(null);
            await syncUserToFirebase(discordUser);
            if (hashToken) {
              showToast(`ยินดีต้อนรับ ${discordUser.name} (Discord) 🦊`);
            }
            setAuthLoading(false);
            return;
          }
        } catch (err) {
          console.warn('[BGT] Discord session restore failed:', err);
        }
      }

      // Complete Google/Facebook redirect sign-in if returning from mobile/popup-blocked flow
      try {
        const redirectUser = await consumeFirebaseRedirectResult();
        if (active && redirectUser) {
          setCurrentUser(redirectUser);
          setLoginGateOpen(false);
          setLoginError(null);
          await syncUserToFirebase(redirectUser);
          showToast(
            `ยินดีต้อนรับ ${redirectUser.name} (${redirectUser.provider === 'facebook' ? 'Facebook' : 'Google'}) 🦊`
          );
        }
      } catch (err) {
        if (active) {
          const friendly = formatFirebaseAuthErrorTH(err, 'Google / Facebook');
          setLoginError(friendly);
          showToast(`⚠️ ${friendly}`);
        }
      }

      if (active) setAuthLoading(false);
    };
    initAuth();

    let unsubFb: (() => void) | undefined;
    if (auth) {
      unsubFb = onAuthStateChanged(auth, (fbUser) => {
        if (!active) return;
        if (!fbUser) {
          setFirebaseAdminAuth(null);
          return;
        }
        setFirebaseAdminAuth({
          uid: fbUser.uid,
          email: fbUser.email || '',
          displayName: fbUser.displayName || fbUser.email || 'Google Admin',
        });
        // Preserve Discord session (including while Discord token is still restoring on page load)
        if (getSavedDiscordToken()) return;
        setCurrentUser((prev) => {
          if (prev?.provider === 'discord') return prev;
          const providerId = fbUser.providerData?.[0]?.providerId || '';
          const isFb = providerId.includes('facebook');
          const rawFbId = isFb ? fbUser.providerData?.[0]?.uid : '';
          const safeFbId = rawFbId && /^\d+$/.test(rawFbId) ? rawFbId : '';
          const mapped: CurrentUser = {
            id: `${isFb ? 'fb' : 'g'}_${fbUser.uid}`,
            provider: isFb ? 'facebook' : 'google',
            name: fbUser.displayName || (isFb ? 'สมาชิก Facebook' : 'สมาชิก Google'),
            avatar: fbUser.photoURL || (safeFbId ? `https://graph.facebook.com/${safeFbId}/picture?type=large` : ''),
            roleTier: 0,
            roleName: '✨ สมาชิกชุมชน BGT',
            roleShort: 'สมาชิกชุมชน BGT',
            isVoteAdmin: false,
          };
          syncUserToFirebase(mapped);
          return mapped;
        });
        setLoginGateOpen(false);
        setLoginError(null);
      });
    }

    return () => {
      active = false;
      if (unsubFb) unsubFb();
    };
  }, [showToast, syncUserToFirebase]);

  // Subscribe to Firebase Realtime Database paths (exact schema compatibility)
  useEffect(() => {
    if (!db) return;
    const unsubs: (() => void)[] = [];

    unsubs.push(
      onValue(ref(db, '.info/connected'), (snap) => {
        setDbConnected(Boolean(snap.val()));
      })
    );

    unsubs.push(
      onValue(
        ref(db, 'bgt_hearts'),
        (snap) => {
          const val = snap.val();
          setGlobalHearts(typeof val === 'number' ? val : Number(val?.count) || 0);
        },
        () => {}
      )
    );

    unsubs.push(
      onValue(
        ref(db, 'users'),
        (snap) => {
          setUsersCache((snap.val() as Record<string, UserRecord>) || {});
        },
        () => {}
      )
    );

    unsubs.push(
      onValue(
        ref(db, 'itch_stats'),
        (snap) => {
          setItchStats((snap.val() as ItchStats) || null);
        },
        () => {}
      )
    );

    unsubs.push(
      onValue(
        ref(db, 'translation_projects'),
        (snap) => {
          const raw = (snap.val() as Record<string, Partial<TranslationProject>>) || {};
          const list: TranslationProject[] = Object.entries(raw).map(([id, v]) => ({
            id,
            title: v.title || id,
            status: v.status || 'translating',
            progress: Math.min(100, Math.max(0, Number(v.progress) || 0)),
            cover: v.cover || '',
            url: v.url || '',
            devName: v.devName || '',
            pinned: Boolean(v.pinned),
            hypeCount: Number(v.hypeCount) || 0,
            note: v.note || '',
            licenseImg: v.licenseImg || '',
            previewImgs: Array.isArray(v.previewImgs) ? v.previewImgs : [],
            updatedAt: Number(v.updatedAt) || 0,
            genre: v.genre || 'VN',
          }));
          list.sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || (b.updatedAt || 0) - (a.updatedAt || 0));
          setProjects(list);
        },
        () => {}
      )
    );

    unsubs.push(
      onValue(
        ref(db, 'game_requests'),
        (snap) => {
          const raw = (snap.val() as Record<string, Partial<GameWishItem>>) || {};
          const list: GameWishItem[] = Object.entries(raw).map(([id, v]) => ({
            id,
            title: v.title || 'เกมไม่ระบุชื่อ',
            cover: v.cover || '',
            url: v.url || '',
            hostLabel: v.hostLabel || '',
            note: v.note || '',
            genre: v.genre || 'VN',
            votes: Number(v.votes) || 0,
            byUid: v.byUid || '',
            byName: v.byName || 'สมาชิกชุมชน',
            createdAt: Number(v.createdAt) || 0,
          }));
          list.sort((a, b) => b.votes - a.votes || (b.createdAt || 0) - (a.createdAt || 0));
          setWishes(list);
        },
        () => {}
      )
    );

    unsubs.push(
      onValue(
        ref(db, 'developers'),
        (snap) => {
          const raw = (snap.val() as Record<string, Partial<DeveloperItem>>) || {};
          const list: DeveloperItem[] = Object.entries(raw).map(([id, v]) => ({
            id,
            name: v.name || 'ผู้พัฒนาต้นฉบับ',
            role: v.role || 'Original Creator',
            bio: v.bio || '',
            avatar: v.avatar || '',
            banner: v.banner || '',
            url: v.url || '',
            xUrl: v.xUrl || '',
            hearts: Number(v.hearts) || 0,
            comments: v.comments || {},
          }));
          list.sort((a, b) => b.hearts - a.hearts);
          setDevelopers(list);
        },
        () => {}
      )
    );

    unsubs.push(
      onValue(
        ref(db, 'siteConfig/thaiModHub'),
        (snap) => {
          const val = (snap.val() as Partial<ThaiModHubConfig>) || null;
          if (val) {
            const clean = sanitizeThaiModHubConfig(val);
            setThaiModHub({
              ...DEFAULT_THAI_MOD_HUB,
              ...clean,
              pcUrl: clean.pcUrl || DEFAULT_THAI_MOD_HUB.pcUrl,
              mobileUrl: clean.mobileUrl || DEFAULT_THAI_MOD_HUB.mobileUrl,
              updatedAt: Number(val.updatedAt) || 0,
            });
          }
        },
        () => {}
      )
    );

    unsubs.push(
      onValue(
        ref(db, 'siteConfig/evalGames'),
        (snap) => {
          const raw = (snap.val() as Record<string, Partial<EvalGame>>) || {};
          const list: EvalGame[] = Object.entries(raw)
            .filter(([id, v]) => isSafeDbKey(id) && v && String(v.name || '').trim().length > 0)
            .map(([id, v]) => ({
              id,
              name: String(v.name || '').trim().slice(0, 100),
              tag: v.tag === 'RPG' ? 'RPG' : 'VN',
              img: sanitizeSafeImageSrc(v.img, 350_000),
              isCustom: true,
              createdAt: Number(v.createdAt) || 0,
            }));
          list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
          setCustomEvalGames(list);
        },
        () => {}
      )
    );

    unsubs.push(
      onValue(
        ref(db, 'posts'),
        (snap) => {
          const raw = (snap.val() as Record<string, Partial<CommunityPost>>) || {};
          const list: CommunityPost[] = Object.entries(raw).map(([id, v]) => ({
            id,
            title: String(v.title || '').slice(0, 160),
            body: String(v.body || '').slice(0, 2000),
            image: sanitizeSafeImageSrc(v.image, 400_000),
            linkUrl: sanitizeSafeHref(v.linkUrl),
            linkLabel: String(v.linkLabel || '').slice(0, 60),
            pinned: Boolean(v.pinned),
            createdAt: Number(v.createdAt) || 0,
            updatedAt: Number(v.updatedAt) || 0,
          }));
          list.sort(
            (a, b) =>
              Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) ||
              (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0)
          );
          setPosts(list);
        },
        () => {}
      )
    );

    unsubs.push(
      onValue(
        ref(db, 'quizQuestions'),
        (snap) => {
          const raw = snap.val() as Record<string, Partial<QuizQuestion> | null> | null;
          const list: QuizQuestion[] = [];
          const skipped: { id: string; reason: string; preview: string }[] = [];
          let rawCount = 0;
          if (raw && typeof raw === 'object') {
            const entries = Object.entries(raw);
            rawCount = entries.length;
            entries.forEach(([id, v]) => {
              const res = diagnoseQuizQuestion(
                v && typeof v === 'object' ? { ...v, id } : null
              );
              if (res.question) {
                list.push(res.question);
              } else {
                const rec = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
                const preview = String(rec.prompt ?? rec.question ?? rec.title ?? id).slice(0, 60);
                skipped.push({
                  id,
                  reason: res.reason || 'รูปแบบข้อมูลไม่สมบูรณ์',
                  preview,
                });
              }
            });
            list.sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));
          }
          const legacy = scanLegacyQuizLocalStorage();
          const unsyncedIds = readUnsyncedQuizIds();
          let mergedList = list;
          let stillUnsynced: string[] = [];
          if (unsyncedIds.length > 0) {
            const remoteIds = new Set(list.map((item) => item.id));
            stillUnsynced = unsyncedIds.filter((id) => !remoteIds.has(id));
            writeUnsyncedQuizIds(stillUnsynced);
            if (stillUnsynced.length > 0) {
              try {
                const cachedRaw = localStorage.getItem(STORAGE_KEYS.quizQuestions);
                const cached = cachedRaw ? (JSON.parse(cachedRaw) as QuizQuestion[]) : [];
                if (Array.isArray(cached)) {
                  const byId = new Map<string, QuizQuestion>(list.map((q) => [q.id, q]));
                  for (const id of stillUnsynced) {
                    const localItem = cached.find((c) => c && c.id === id);
                    if (localItem) byId.set(id, localItem);
                  }
                  mergedList = Array.from(byId.values()).sort(
                    (a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0)
                  );
                }
              } catch {
                // ignore
              }
            }
          }
          setQuizQuestions(mergedList);
          setQuizLoadDiagnostics((prev) => ({
            source: 'firebase',
            rawCount,
            loadedCount: list.length,
            skipped,
            legacyCacheCount: legacy.count,
            legacyCacheKeys: legacy.keys,
            unsyncedIds: stillUnsynced,
            syncError: stillUnsynced.length > 0 ? prev.syncError : '',
          }));
          // Only update local cache when no raw Firebase records were skipped so we never silently strip cached entries
          if (skipped.length === 0) {
            try {
              localStorage.setItem(STORAGE_KEYS.quizQuestions, JSON.stringify(mergedList));
            } catch {
              // ignore
            }
          }
        },
        (err) => {
          setQuizLoadDiagnostics((prev) => ({
            ...prev,
            syncError: `อ่านข้อมูล Firebase ไม่สำเร็จ: ${formatFirebaseError(err)}`,
          }));
        }
      )
    );

    unsubs.push(
      onValue(
        ref(db, 'quizSettings'),
        (snap) => {
          const raw = snap.val() as Partial<QuizSettings> | null;
          if (!raw) return;
          const clean = sanitizeQuizSettings(raw);
          setQuizSettings(clean);
          try {
            localStorage.setItem(STORAGE_KEYS.quizSettings, JSON.stringify(clean));
          } catch {
            // ignore
          }
        },
        () => {}
      )
    );

    unsubs.push(
      onValue(
        ref(db, 'quizLeaderboard'),
        (snap) => {
          const raw = (snap.val() as Record<string, Partial<QuizLeaderboardEntry>>) || {};
          const list: QuizLeaderboardEntry[] = Object.entries(raw)
            .map(([id, v]) => ({
              id,
              uid: String(v.uid || 'guest'),
              name: String(v.name || 'ผู้เล่น').slice(0, 60),
              avatar: sanitizeSafeImageSrc(v.avatar),
              difficulty: (
                v.difficulty === 'easy' || v.difficulty === 'medium' || v.difficulty === 'hard'
                  ? v.difficulty
                  : 'mixed'
              ) as QuizLeaderboardEntry['difficulty'],
              challengeMode:
                v.challengeMode === 'all_mix' ||
                v.challengeMode === 'selected_games' ||
                v.challengeMode === 'daily'
                  ? v.challengeMode
                  : undefined,
              totalScore: Math.max(0, Math.round(Number(v.totalScore) || 0)),
              totalTimeSec: Math.max(0, Number(v.totalTimeSec) || 0),
              correctCount: Math.max(0, Math.floor(Number(v.correctCount) || 0)),
              totalQuestions: Math.max(1, Math.floor(Number(v.totalQuestions) || 1)),
              maxStreak: Math.max(0, Math.floor(Number(v.maxStreak) || 0)),
              ts: Number(v.ts) || 0,
            }))
            .filter((e) => e.totalScore >= 0);
          const sorted = sortQuizLeaderboard(list).slice(0, 100);
          setQuizLeaderboard(sorted);
          try {
            localStorage.setItem(STORAGE_KEYS.quizLeaderboard, JSON.stringify(sorted));
          } catch {
            // ignore
          }
        },
        () => {}
      )
    );

    unsubs.push(
      onValue(
        ref(db, 'event_archives/loykrathong_2026'),
        (snap) => {
          const val = snap.val();
          if (Array.isArray(val?.entries)) {
            setLkArchive(val.entries);
          } else if (val && typeof val === 'object') {
            const arr = Object.entries(val as Record<string, { name?: string; avatar?: string; score?: number; lkPoints?: number }>)
              .map(([id, v]) => ({
                id,
                name: v?.name || id,
                avatar: sanitizeSafeImageSrc(v?.avatar),
                score: Number(v?.score ?? v?.lkPoints) || 0,
              }))
              .filter((x) => x.score > 0)
              .sort((a, b) => b.score - a.score);
            setLkArchive(arr);
          }
        },
        () => {}
      )
    );

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, []);

  // Admin-only RTDB subscriptions (avoid denied reads for guests and non-admin visitors)
  useEffect(() => {
    if (!db || !firebaseAdminAuth || !isVerifiedVoteAdmin(currentUser)) {
      setDonateSlips([]);
      return;
    }
    const unsubs: (() => void)[] = [];
    unsubs.push(
      onValue(
        ref(db, 'donate_slips'),
        (snap) => {
          const raw = (snap.val() as Record<string, Partial<DonateSlip>>) || {};
          const list: DonateSlip[] = Object.entries(raw).map(([id, v]) => ({
            id,
            uid: v.uid || '',
            name: v.name || 'ผู้สนับสนุน',
            amount: Number(v.amount) || 0,
            note: v.note || '',
            imageData: v.imageData || '',
            status: v.status || 'pending',
            createdAt: Number(v.createdAt) || 0,
          }));
          list.sort((a, b) => b.createdAt - a.createdAt);
          setDonateSlips(list);
        },
        () => {}
      )
    );
    unsubs.push(
      onValue(
        ref(db, 'quizReports'),
        (snap) => {
          const raw = snap.val() as Record<string, Partial<QuizReportItem>> | null;
          const list: QuizReportItem[] = [];
          if (raw && typeof raw === 'object') {
            Object.entries(raw).forEach(([id, v]) => {
              const clean = sanitizeQuizReport({ ...v, id });
              if (clean) list.push(clean);
            });
            list.sort((a, b) => b.ts - a.ts);
          }
          setQuizReports(list);
          try {
            localStorage.setItem(STORAGE_KEYS.quizReports, JSON.stringify(list));
          } catch {
            // ignore
          }
        },
        () => {}
      )
    );
    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [currentUser, firebaseAdminAuth]);

  const myUserRecord: UserRecord = useMemo(() => {
    if (!currentUser) return {};
    return usersCache[currentUser.id] || {};
  }, [currentUser, usersCache]);

  const effectiveTier = useMemo(() => {
    if (!currentUser) return 0;
    return getEffectiveRoleTier(currentUser.roleTier, myUserRecord.donateAmount);
  }, [currentUser, myUserRecord.donateAmount]);

  const quizTop3Map = useMemo(
    () => getQuizTop3RankMap(quizLeaderboard),
    [quizLeaderboard]
  );

  const myQuizRank: 1 | 2 | 3 | null = useMemo(() => {
    if (!currentUser) return null;
    return quizTop3Map[currentUser.id] ?? null;
  }, [currentUser, quizTop3Map]);

  const quizCrystalToday = useMemo(() => {
    const today = getBangkokDateStr(0);
    return myUserRecord.quizCrystalDate === today
      ? Math.max(0, Number(myUserRecord.quizCrystalToday) || 0)
      : 0;
  }, [myUserRecord.quizCrystalDate, myUserRecord.quizCrystalToday]);

  const myEco = useMemo(() => {
    const today = getBangkokDateStr(0);
    const sameDay = myUserRecord.ecoDate === today;
    return {
      points: Math.max(0, (Number(myUserRecord.pawPoints) || 0) + pendingFarmPts),
      farmedToday: (sameDay ? Number(myUserRecord.ecoFarmToday) || 0 : 0) + pendingFarmPts,
      votesToday: sameDay ? Number(myUserRecord.ecoVotesToday) || 0 : 0,
      commentBonusToday: sameDay && Boolean(myUserRecord.ecoCommentBonus),
      evalBonusToday: sameDay && Boolean(myUserRecord.ecoEvalBonus),
      achUnlocked: myUserRecord.achievements?.unlocked || {},
      achClaimed: myUserRecord.achievements?.claimed || {},
      achPinned: Array.isArray(myUserRecord.achievements?.pinned) ? myUserRecord.achievements.pinned : [],
    };
  }, [myUserRecord, pendingFarmPts]);

  const genkiStage = useMemo(() => getGenkiStageData(Math.min(1, genkiCharge / 300)), [genkiCharge]);
  const xmasStats = useMemo(() => getWorkshopStats(myUserRecord), [myUserRecord]);
  const xmasLegacyPerk = useMemo(() => getXmasLegacyPerk(myUserRecord), [myUserRecord]);
  const todayBangkokKey = getBangkokDateStr(0);
  const xmasAdventClaimedToday = myUserRecord.xmasAdventLastDate === todayBangkokKey;
  const xmasTodaySent =
    myUserRecord.xmasSendDate === todayBangkokKey
      ? Math.max(0, Math.floor(Number(myUserRecord.xmasSendCountToday) || 0))
      : 0;
  const isXmasActive = Date.now() >= XMAS_START_MS && Date.now() <= XMAS_END_MS;

  // Persist Xmas bag & craft end locally
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.xmasBag, String(xmasBagCount));
    } catch {
      // ignore
    }
  }, [xmasBagCount]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.xmasCraftEnd, String(xmasCraftEndAt));
    } catch {
      // ignore
    }
  }, [xmasCraftEndAt]);

  // Real working Elf auto-craft engine (with offline catch-up capped at maxBag)
  useEffect(() => {
    if (!currentUser || !isXmasActive || xmasStats.elfBatch <= 0) return;
    const intervalMs = Math.max(15_000, xmasStats.elfIntervalSec * 1000);
    const key = `${STORAGE_KEYS.xmasElfTsPrefix}${currentUser.id}`;

    const runElfTick = () => {
      const now = Date.now();
      let lastTs = 0;
      try {
        lastTs = parseInt(localStorage.getItem(key) || '0', 10) || 0;
      } catch {
        lastTs = 0;
      }
      if (!lastTs || lastTs > now) {
        lastTs = now;
        try {
          localStorage.setItem(key, String(now));
        } catch {
          // ignore
        }
      }
      const elapsed = now - lastTs;
      if (elapsed >= intervalMs) {
        const cycles = Math.floor(elapsed / intervalMs);
        const produced = cycles * xmasStats.elfBatch;
        const nextBase = lastTs + cycles * intervalMs;
        try {
          localStorage.setItem(key, String(nextBase));
        } catch {
          // ignore
        }
        setXmasElfNextAt(nextBase + intervalMs);
        setXmasBagCount((prev) => {
          if (prev >= xmasStats.maxBag) return prev;
          const next = Math.min(xmasStats.maxBag, prev + produced);
          return next;
        });
      } else {
        setXmasElfNextAt(lastTs + intervalMs);
      }
    };

    runElfTick();
    const id = window.setInterval(runElfTick, 1000);
    return () => window.clearInterval(id);
  }, [currentUser, isXmasActive, xmasStats.elfBatch, xmasStats.elfIntervalSec, xmasStats.maxBag]);

  const setPage = useCallback((p: PageId) => {
    audioEngine.playClick();
    setPageState(p);
    try {
      const nextHash = buildPageHash(p);
      if (window.location.hash !== nextHash) {
        window.history.pushState(null, '', window.location.pathname + window.location.search + nextHash);
      }
    } catch {
      // ignore
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const copyCurrentPageLink = useCallback(
    (targetPage?: PageId) => {
      const p = targetPage || page;
      const url = `${window.location.origin}${window.location.pathname}${buildPageHash(p)}`;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        const label = getNavLabel(p, siteLang);
        navigator.clipboard
          .writeText(url)
          .then(() => showToast(`🔗 คัดลอกลิงก์หน้า "${label}" แล้ว!`))
          .catch(() => showToast(`🔗 ลิงก์หน้านี้: ${url}`));
      } else {
        showToast(`🔗 ลิงก์หน้านี้: ${url}`);
      }
    },
    [page, showToast, siteLang]
  );

  const toggleBgm = useCallback(() => {
    setBgmEnabled((prev) => {
      const next = !prev;
      if (next) {
        audioEngine.unlock();
        if (page === 'quiz') {
          showToast('🔇 ปิดเพลงพื้นหลังเว็บอัตโนมัติขณะอยู่หน้ามินิเกม (จะเล่นต่อเมื่อออกครับ)');
        } else {
          showToast('🎵 เปิดเพลงประกอบเรียบร้อยแล้ว');
        }
      } else {
        audioEngine.stopBgm();
      }
      return next;
    });
  }, [page, showToast]);

  const selectBgmTrack = useCallback(
    (trackId: string) => {
      audioEngine.unlock();
      setBgmTrackId(trackId);
      setBgmEnabled(true);
      showToast('🎶 เปลี่ยนเพลงประกอบแล้ว');
    },
    [showToast]
  );

  const unlockAchievement = useCallback(
    (achId: string) => {
      if (!currentUser || !db) return;
      const existing = usersCache[currentUser.id]?.achievements?.unlocked?.[achId];
      if (existing) return;
      const meta = BGT_ACHIEVEMENTS.find((a) => a.id === achId);
      if (!meta) return;
      update(ref(db), {
        [`users/${currentUser.id}/achievements/unlocked/${achId}`]: Date.now(),
      })
        .then(() => {
          audioEngine.playCoin();
          showToast(`🏆 ปลดล็อกอชีฟเม้น: ${meta.title}!`);
        })
        .catch(() => {});
    },
    [currentUser, showToast, usersCache]
  );

  const claimAchievement = useCallback(
    (achId: string) => {
      if (!currentUser || !db) return;
      const u = usersCache[currentUser.id];
      if (!u?.achievements?.unlocked?.[achId] || u?.achievements?.claimed?.[achId]) return;
      const meta = BGT_ACHIEVEMENTS.find((a) => a.id === achId);
      if (!meta) return;
      update(ref(db), {
        [`users/${currentUser.id}/achievements/claimed/${achId}`]: Date.now(),
        [`users/${currentUser.id}/pawPoints`]: increment(meta.reward),
      })
        .then(() => {
          audioEngine.playCoin();
          showToast(`${POINT_UNIT} รับรางวัลอชีฟเม้น +${meta.reward} ${POINT_NAME}!`);
        })
        .catch((err) => {
          const raw = err instanceof Error ? err.message : String(err || '');
          if (/permission_denied|permission denied/i.test(raw) && currentUser.provider === 'discord') {
            showToast('⚠️ บัญชี Discord ยังไม่สามารถรับรางวัลออนไลน์ได้ภายใต้กฎ Firebase ปัจจุบัน (แนะนำล็อกอินด้วย Google/Facebook)');
          } else {
            showToast(`ไม่สามารถรับรางวัลได้ในขณะนี้: ${formatFirebaseError(err)}`);
          }
        });
    },
    [currentUser, showToast, usersCache]
  );

  const togglePinAchievement = useCallback(
    (achId: string) => {
      if (!currentUser || !db) return;
      const currentPinned = Array.isArray(myEco.achPinned) ? [...myEco.achPinned] : [];
      const idx = currentPinned.indexOf(achId);
      if (idx >= 0) {
        currentPinned.splice(idx, 1);
      } else {
        if (currentPinned.length >= 3) {
          showToast('ปักหมุดตู้โชว์ได้สูงสุด 3 เหรียญครับ');
          return;
        }
        currentPinned.push(achId);
      }
      set(ref(db, `users/${currentUser.id}/achievements/pinned`), currentPinned).catch(() => {});
    },
    [currentUser, myEco.achPinned, showToast]
  );

  const flushFarmPoints = useCallback(() => {
    if (!db || !currentUser || pendingFarmPtsRef.current <= 0) return;
    const batch = pendingFarmPtsRef.current;
    pendingFarmPtsRef.current = 0;
    setPendingFarmPts(0);

    const uid = currentUser.id;
    const today = getBangkokDateStr(0);
    const isNewDay = usersCache[uid]?.ecoDate !== today;
    const updates: Record<string, unknown> = {
      [`users/${uid}/pawPoints`]: increment(batch),
      [`users/${uid}/ecoDate`]: today,
      [`users/${uid}/ecoFarmToday`]: isNewDay ? batch : increment(batch),
    };
    if (isNewDay) {
      updates[`users/${uid}/ecoVotesToday`] = 0;
      updates[`users/${uid}/ecoCommentBonus`] = false;
      updates[`users/${uid}/ecoEvalBonus`] = false;
    }
    update(ref(db), updates).catch(() => {
      pendingFarmPtsRef.current += batch;
      setPendingFarmPts(pendingFarmPtsRef.current);
    });
  }, [currentUser, usersCache]);

  const clickCheerHeart = useCallback(() => {
    genkiChargeRef.current = Math.min(300, genkiChargeRef.current + 14);
    setGenkiCharge(genkiChargeRef.current);
    const stage = getGenkiStageData(Math.min(1, genkiChargeRef.current / 300));
    audioEngine.playHeartPop(stage.stage);

    if (genkiChargeRef.current >= 10) {
      setProtoCheerTick((t) => t + 1);
    }

    setGlobalHearts((h) => h + 1);

    if (db) {
      set(ref(db, 'bgt_hearts'), increment(1)).catch(() => {});
    }

    if (!currentUser) return;

    const uid = currentUser.id;
    if (db) {
      set(ref(db, `users/${uid}/heartsClicked`), increment(1)).catch(() => {});
    }

    const step = getFarmStepInfo(myEco.farmedToday);
    farmClickBufRef.current += step.rate * stage.mult;
    const gain = Math.floor(farmClickBufRef.current);
    if (gain > 0) {
      farmClickBufRef.current -= gain;
      pendingFarmPtsRef.current += gain;
      setPendingFarmPts(pendingFarmPtsRef.current);
      if (farmFlushTimerRef.current) clearTimeout(farmFlushTimerRef.current);
      farmFlushTimerRef.current = setTimeout(flushFarmPoints, 950);

      if (myEco.farmedToday + gain >= DAILY_FARM_CAP) {
        unlockAchievement('softcap_farmer');
      }
    }

    const newLv = getLevelFromHearts((Number(myUserRecord.heartsClicked) || 0) + 1);
    if (newLv >= 20) unlockAchievement('lv_20');
    if (newLv >= 50) unlockAchievement('lv_50');
    if (newLv >= 100) unlockAchievement('lv_100');
  }, [currentUser, flushFarmPoints, myEco.farmedToday, myUserRecord.heartsClicked, unlockAchievement]);

  const claimDailyCheckin = useCallback(() => {
    if (!currentUser) {
      setLoginInfoMsg(
        lt(
          '🔐 กรุณาเข้าสู่ระบบก่อนเช็กอินรายวันนะครับ',
          '🔐 Please sign in before claiming your daily check-in.',
          '🔐 毎日チェックインを受け取るには先にログインしてください。'
        )
      );
      return;
    }
    const today = getBangkokDateStr(0);
    if (myUserRecord.lastCheckinDate === today) {
      showToast('วันนี้คุณเช็กอินรับผลึกไปแล้วนะครับ เจอกันพรุ่งนี้! 🐾');
      return;
    }
    const yesterday = getBangkokDateStr(-1);
    const prevStreak = myUserRecord.lastCheckinDate === yesterday ? Number(myUserRecord.checkinStreak) || 0 : 0;
    const nextStreak = prevStreak + 1;
    const nextTotal = (Number(myUserRecord.totalCheckins) || 0) + 1;
    const baseBonus = 200 + Math.min(nextStreak, 10) * 10;
    const donateBonus = getDonateDailyPointBonus(effectiveTier);
    const totalPts = baseBonus + donateBonus;

    if (!db) return;
    update(ref(db), {
      [`users/${currentUser.id}/lastCheckinDate`]: today,
      [`users/${currentUser.id}/checkinStreak`]: nextStreak,
      [`users/${currentUser.id}/totalCheckins`]: nextTotal,
      [`users/${currentUser.id}/pawPoints`]: increment(totalPts),
    })
      .then(() => {
        audioEngine.playCoin();
        const extra = donateBonus > 0 ? ` (รวมโบนัสยศ +${donateBonus})` : '';
        showToast(`${POINT_UNIT} เช็กอินวันที่ ${nextTotal}! รับ +${totalPts} ${POINT_NAME}${extra}`);
        if (nextTotal >= 1) unlockAchievement('first_checkin');
        if (nextTotal >= 7) unlockAchievement('streak_7');
        if (nextTotal >= 30) unlockAchievement('streak_30');
      })
      .catch((err) => {
        const raw = err instanceof Error ? err.message : String(err || '');
        if (/permission_denied|permission denied/i.test(raw) && currentUser.provider === 'discord') {
          showToast('⚠️ บัญชี Discord ยังเช็กอินบันทึกขึ้น Firebase ไม่ได้ภายใต้กฎปัจจุบัน (แนะนำล็อกอินด้วย Google/Facebook)');
        } else {
          showToast(`เช็กอินไม่สำเร็จ: ${formatFirebaseError(err)}`);
        }
      });
  }, [currentUser, effectiveTier, myUserRecord, showToast, unlockAchievement]);

  const spendPoints = useCallback(
    async (amount: number, extraUpdates?: Record<string, unknown>) => {
      if (!currentUser) {
        setLoginInfoMsg(
          lt(
            '🔐 กรุณาเข้าสู่ระบบก่อนใช้ผลึก BGT นะครับ',
            '🔐 Please sign in before spending BGT Crystals.',
            '🔐 BGTクリスタルを使うには先にログインしてください。'
          )
        );
        return false;
      }
      const safeAmount = Math.floor(Number(amount));
      if (!Number.isFinite(safeAmount) || safeAmount <= 0) {
        return false;
      }
      if (myEco.points < safeAmount) {
        showToast(`⚠️ ผลึก BGT ไม่พอ (ต้องการ ${safeAmount} ${POINT_UNIT})`);
        return false;
      }
      if (!db) return false;
      const updates: Record<string, unknown> = {
        [`users/${currentUser.id}/pawPoints`]: increment(-safeAmount),
        ...(extraUpdates || {}),
      };
      try {
        await update(ref(db), updates);
        return true;
      } catch (err) {
        const raw = err instanceof Error ? err.message : String(err || '');
        if (/permission_denied|permission denied/i.test(raw) && currentUser.provider === 'discord') {
          showToast(
            lt(
              '⚠️ บัญชี Discord ยังใช้ผลึกหรือโหวตออนไลน์ไม่ได้ภายใต้กฎ Firebase ปัจจุบัน กรุณาล็อกอินด้วย Google/Facebook',
              '⚠️ Discord accounts cannot spend crystals or vote online under current Firebase Rules. Please sign in with Google/Facebook.',
              '⚠️ 現在のFirebaseルールではDiscordアカウントでクリスタル消費や投票ができません。Google/Facebookでログインしてください。'
            )
          );
        } else {
          showToast(`⚠️ ทำรายการไม่สำเร็จ: ${formatFirebaseError(err)}`);
        }
        return false;
      }
    },
    [currentUser, lt, myEco.points, showToast]
  );

  const addPoints = useCallback(
    async (amount: number, extraUpdates?: Record<string, unknown>) => {
      if (!currentUser || !db) return;
      const safeAmount = Math.floor(Number(amount));
      if (!Number.isFinite(safeAmount) || safeAmount <= 0) return;
      const updates: Record<string, unknown> = {
        [`users/${currentUser.id}/pawPoints`]: increment(safeAmount),
        ...(extraUpdates || {}),
      };
      await update(ref(db), updates);
    },
    [currentUser]
  );

  const saveProfileChanges = useCallback(
    async (payload: {
      customName: string;
      bio: string;
      customAvatar: string;
      banner: string;
      cardBg?: string;
      cardFrameStyle?: string;
      bannerPosX: number;
      bannerPosY: number;
      bannerZoom: number;
      decoration: string;
      equippedTitle: string;
    }) => {
      if (!currentUser) return false;
      if (myUserRecord.profileBanned) {
        showToast('🚫 บัญชีนี้ถูกจำกัดสิทธิ์การแก้ไขชื่อและรูปโปรไฟล์โดยแอดมิน');
        return false;
      }
      const cleanName = payload.customName.trim().slice(0, 40);
      const cleanBio = payload.bio.trim().slice(0, 240);
      if (hasBannedText(cleanName) || hasBannedText(cleanBio)) {
        showToast('⚠️ พบคำไม่เหมาะสมในชื่อหรือข้อความแนะนำตัว กรุณาแก้ไขก่อนบันทึกครับ');
        return false;
      }
      const safeAvatar = payload.customAvatar ? sanitizeSafeImageSrc(payload.customAvatar, 180_000) : '';
      if (payload.customAvatar && !safeAvatar) {
        showToast('⚠️ ลิงก์หรือไฟล์รูปโปรไฟล์ไม่ปลอดภัย กรุณาใช้ลิงก์ https:// หรือไฟล์ JPG/PNG/WebP');
        return false;
      }
      const safeBanner = payload.banner ? sanitizeSafeImageSrc(payload.banner, 350_000) : '';
      if (payload.banner && !safeBanner) {
        showToast('⚠️ ลิงก์หรือไฟล์แบนเนอร์ไม่ปลอดภัย กรุณาใช้ลิงก์ https:// หรือไฟล์ JPG/PNG/WebP');
        return false;
      }
      const safeCardBg = payload.cardBg ? sanitizeSafeImageSrc(payload.cardBg, 350_000) : '';
      if (payload.cardBg && !safeCardBg) {
        showToast('⚠️ ลิงก์หรือไฟล์พื้นหลังการ์ดไม่ปลอดภัย กรุณาใช้ลิงก์ https:// หรือไฟล์ JPG/PNG/WebP');
        return false;
      }

      // Security: verify entitlement before equipping frame decoration (blocks DevTools spoofing & auto-revokes overtaken Top 3!)
      const adminVerified = isVerifiedVoteAdmin(currentUser);
      const canEquip = isDecorationUnlocked(payload.decoration, myUserRecord, {
        isVoteAdmin: adminVerified,
        quizTopRank: myQuizRank,
        localHorrorUnlocked: (() => {
          try { return localStorage.getItem(STORAGE_KEYS.secretHorrorUnlocked) === '1'; } catch { return false; }
        })(),
        localHorrorTier: (() => {
          try { return Number(localStorage.getItem(STORAGE_KEYS.horrorTier) || 0); } catch { return 0; }
        })(),
        localCurseKingUnlocked: (() => {
          try { return localStorage.getItem(STORAGE_KEYS.curseKingUnlocked) === '1'; } catch { return false; }
        })(),
      });
      let safeDeco = canEquip ? payload.decoration : 'none';

      // Security: verify equipped title is unlocked (level title, cursed title, or active Top 3 Superfan title)
      const myLv = getLevelFromHearts(Number(myUserRecord.heartsClicked) || 0);
      const allowedTitles = new Set<string>(['']);
      LEVEL_TITLES.forEach((t) => {
        if (myLv >= t.minLv) allowedTitles.add(t.title);
      });
      if (myUserRecord.unlockedHorrorRole || (() => { try { return localStorage.getItem(STORAGE_KEYS.secretHorrorUnlocked) === '1'; } catch { return false; } })()) {
        allowedTitles.add(CURSED_TITLES[0]);
      }
      if (myUserRecord.unlockedCurseKing || (() => { try { return localStorage.getItem(STORAGE_KEYS.curseKingUnlocked) === '1'; } catch { return false; } })()) {
        allowedTitles.add(CURSED_TITLES[1]);
      }
      const activeFanTitle = getQuizFanTitle(myQuizRank);
      if (activeFanTitle) {
        allowedTitles.add(activeFanTitle);
      }
      let safeTitle = allowedTitles.has(payload.equippedTitle) ? payload.equippedTitle : '';
      const resolved = resolveEffectiveQuizCosmetics(safeDeco, safeTitle, myQuizRank);
      safeDeco = resolved.decoration;
      safeTitle = resolved.equippedTitle;
      const attemptedFanTitle = Object.values(QUIZ_FAN_TITLES).includes(payload.equippedTitle as (typeof QUIZ_FAN_TITLES)[1 | 2 | 3]);
      if (attemptedFanTitle && safeTitle !== payload.equippedTitle) {
        showToast(
          lt(
            '⚠️ ฉายาแฟนตัวยงสงวนไว้เฉพาะอันดับที่กำลังครองอยู่เท่านั้น (หากโดนแซงระบบจะริบคืนอัตโนมัติ)',
            '⚠️ Superfan titles are locked to the current holder of that exact Top 3 rank.',
            '⚠️ ガチ勢称号は現在の該当Top3順位保持者のみ使用できます。'
          )
        );
      }

      const safeCardFrameStyle = PROFILE_BG_PRESETS.some((p) => p.id === payload.cardFrameStyle)
        ? String(payload.cardFrameStyle)
        : 'none';
      if (!db) return false;
      try {
        await update(ref(db), {
          [`users/${currentUser.id}/customName`]: cleanName,
          [`users/${currentUser.id}/bio`]: cleanBio,
          [`users/${currentUser.id}/customAvatar`]: safeAvatar,
          [`users/${currentUser.id}/banner`]: safeBanner,
          [`users/${currentUser.id}/cardBg`]: safeCardBg,
          [`users/${currentUser.id}/cardFrameStyle`]: safeCardFrameStyle,
          [`users/${currentUser.id}/bannerPosX`]: Math.min(100, Math.max(0, Number(payload.bannerPosX) || 50)),
          [`users/${currentUser.id}/bannerPosY`]: Math.min(100, Math.max(0, Number(payload.bannerPosY) || 50)),
          [`users/${currentUser.id}/bannerZoom`]: Math.min(2.5, Math.max(1, Number(payload.bannerZoom) || 1)),
          [`users/${currentUser.id}/decoration`]: safeDeco,
          [`users/${currentUser.id}/equippedTitle`]: safeTitle,
        });
        audioEngine.playCoin();
        showToast('✨ บันทึกโปรไฟล์และกรอบพื้นหลังเรียบร้อยแล้ว!');
        return true;
      } catch (err) {
        const raw = err instanceof Error ? err.message : String(err || '');
        const isDenied = /permission_denied|permission denied/i.test(raw);
        if (isDenied && currentUser.provider === 'discord') {
          showToast(
            lt(
              '⚠️ บัญชี Discord ไม่มีสิทธิ์แก้ไขโปรไฟล์ภายใต้กฎ Firebase ปัจจุบัน กรุณาล็อกอินด้วย Google/Facebook (หรือแอดมินเชื่อม Google แล้ว Publish กฎใหม่)',
              '⚠️ Discord accounts cannot write profile data under current Firebase Rules. Please sign in with Google/Facebook (or link Google as admin & publish updated Rules).',
              '⚠️ 現在のFirebaseルールではDiscordアカウントからプロフィールを保存できません。Google/Facebookでログインしてください。'
            )
          );
        } else {
          showToast(`⚠️ บันทึกโปรไฟล์ไม่สำเร็จ: ${formatFirebaseError(err)}`);
        }
        return false;
      }
    },
    [currentUser, lt, myQuizRank, myUserRecord, showToast]
  );

  const hypeProject = useCallback(
    (projectId: string) => {
      if (!isSafeDbKey(projectId)) return;
      audioEngine.playHeartPop(1);
      if (!db) return;
      set(ref(db, `translation_projects/${projectId}/hypeCount`), increment(1)).catch(() => {});
      showToast('🔥 ส่งกำลังใจรอเล่นเรียบร้อย!');
    },
    [showToast]
  );

  // Xmas Workshop actions
  const claimCraftedGift = useCallback(() => {
    if (!currentUser) {
      setLoginInfoMsg(
        lt(
          '🔐 กรุณาเข้าสู่ระบบก่อนผลิตและแจกของขวัญนะครับ 🎁',
          '🔐 Please sign in before crafting and sending gifts. 🎁',
          '🔐 ギフトの作成・配布を行うには先にログインしてください。🎁'
        )
      );
      return;
    }
    if (xmasBagCount >= xmasStats.maxBag) {
      showToast(
        lt(
          'กระเป๋าเต็มแล้ว! กดแจกของขวัญให้เพื่อนก่อนนะครับ 🎁',
          'Your bag is full! Send gifts to friends first. 🎁',
          'バッグが満杯です！先にギフトを贈りましょう。🎁'
        )
      );
      return;
    }
    if (Date.now() < xmasCraftEndAt) {
      return;
    }
    audioEngine.playCoin();
    const nextBag = Math.min(xmasStats.maxBag, xmasBagCount + 1);
    setXmasBagCount(nextBag);
    setXmasCraftEndAt(Date.now() + xmasStats.craftMs);
    showToast(
      lt(
        `🎁 ผลิตของขวัญสำเร็จ! (${nextBag}/${xmasStats.maxBag})`,
        `🎁 Crafted a gift box! (${nextBag}/${xmasStats.maxBag})`,
        `🎁 ギフトを作成しました！(${nextBag}/${xmasStats.maxBag})`
      )
    );
  }, [currentUser, lt, showToast, xmasBagCount, xmasCraftEndAt, xmasStats.craftMs, xmasStats.maxBag]);

  const buyXmasUpgrade = useCallback(
    async (type: 'exp' | 'bag' | 'luck' | 'elfSpeed' | 'elfCount') => {
      if (!currentUser) {
        setLoginInfoMsg(
          lt(
            '🔐 กรุณาเข้าสู่ระบบก่อนซื้ออัปเกรดโรงงานนะครับ 🏭',
            '🔐 Please sign in before purchasing workshop upgrades. 🏭',
            '🔐 工房のアップグレードには先にログインしてください。🏭'
          )
        );
        return;
      }
      const uid = currentUser.id;
      let cost = 0;
      let updates: Record<string, unknown> = {};
      if (type === 'exp') {
        if (xmasStats.exp >= 500) {
          showToast(
            lt(
              '⚡ ความเร็วผลิตถึงระดับสูงสุด (3.0 วิ) แล้ว!',
              '⚡ Craft speed is already MAX (3.0s)!',
              '⚡ 作成速度はMAX (3.0秒) です！'
            )
          );
          return;
        }
        cost = 400;
        updates = { [`users/${uid}/xmasWorkshopBonusExp`]: increment(20) };
      } else if (type === 'bag') {
        const costs = [300, 500, 800, 1200, 1800];
        if (xmasStats.bagLv >= 5) return;
        cost = costs[xmasStats.bagLv];
        updates = { [`users/${uid}/xmasBagLv`]: xmasStats.bagLv + 1 };
      } else if (type === 'luck') {
        const costs = [400, 700, 1100, 1600, 2200];
        if (xmasStats.luckLv >= 5) return;
        cost = costs[xmasStats.luckLv];
        updates = { [`users/${uid}/xmasLuckLv`]: xmasStats.luckLv + 1 };
      } else if (type === 'elfSpeed') {
        const costs = [500, 900, 1500, 2200, 3200];
        if (xmasStats.elfSpeedLv >= 5) return;
        cost = costs[xmasStats.elfSpeedLv];
        updates = { [`users/${uid}/xmasElfSpeedLv`]: xmasStats.elfSpeedLv + 1 };
      } else if (type === 'elfCount') {
        const costs = [600, 1100, 1800, 2600, 3800];
        if (xmasStats.elfCountLv >= 5) return;
        cost = costs[xmasStats.elfCountLv];
        updates = { [`users/${uid}/xmasElfCountLv`]: xmasStats.elfCountLv + 1 };
      }
      const ok = await spendPoints(cost, updates);
      if (ok) {
        audioEngine.playCoin();
        showToast(
          lt(
            '🏭 อัปเกรดโรงงานสำเร็จแล้ว!',
            '🏭 Workshop upgraded successfully!',
            '🏭 工房をアップグレードしました！'
          )
        );
      }
    },
    [currentUser, lt, showToast, spendPoints, xmasStats]
  );

  const clearXmasLastReveal = useCallback(() => setXmasLastReveal(null), []);

  const claimXmasAdventGift = useCallback(async () => {
    if (!currentUser) {
      setLoginInfoMsg(
        lt(
          '🔐 กรุณาเข้าสู่ระบบก่อนเปิดกล่องเทศกาลรายวันนะครับ 🎄',
          '🔐 Please sign in before opening your daily holiday gift. 🎄',
          '🔐 毎日のホリデーギフトを開けるにはログインしてください。🎄'
        )
      );
      return;
    }
    if (!db || xmasBusyRef.current) return;
    const today = getBangkokDateStr(0);
    if (myUserRecord.xmasAdventLastDate === today) {
      showToast(
        lt(
          '🎁 วันนี้เปิดกล่องเทศกาลไปแล้ว กลับมาใหม่พรุ่งนี้นะครับ!',
          "🎁 You've already opened today's gift. Come back tomorrow!",
          '🎁 本日のギフトは開封済みです。また明日お楽しみに！'
        )
      );
      return;
    }
    xmasBusyRef.current = true;
    setXmasBusy(true);
    try {
      // Apply legacy workshop perk as a real luck boost so invested players are rewarded
      const boostedStats = {
        ...xmasStats,
        rareChance: Math.min(60, xmasStats.rareChance + xmasLegacyPerk.bonusLuckPct),
        epicChance: Math.min(20, +(xmasStats.epicChance + xmasLegacyPerk.bonusLuckPct * 0.25).toFixed(1)),
      };
      const roll = rollGiftQuality(boostedStats);
      const pts = Math.min(450, Math.max(60, roll.pts + 40));
      const baseStars =
        roll.tier === 'mythic' ? 50 : roll.tier === 'legend' ? 35 : roll.tier === 'epic' ? 25 : roll.tier === 'rare' ? 18 : 12;
      const stars = baseStars + xmasLegacyPerk.bonusStars;

      await update(ref(db), {
        [`users/${currentUser.id}/xmasAdventLastDate`]: today,
        [`users/${currentUser.id}/pawPoints`]: increment(pts),
        [`users/${currentUser.id}/xmasStars`]: increment(stars),
        [`users/${currentUser.id}/xmasGiftCountV2`]: increment(1),
      });

      unlockAchievement('event_xmas');
      if (roll.ach) unlockAchievement(roll.ach);
      audioEngine.playCoin();
      setXmasLastReveal({
        tier: roll.tier,
        label: roll.label,
        pts,
        stars,
        source: 'advent',
      });
      showToast(
        lt(
          `🎄 เปิดกล่องประจำวันได้ ${roll.label} (+${pts} ${POINT_UNIT}, +${stars} ⭐)`,
          `🎄 Daily Gift: ${roll.label} (+${pts} ${POINT_UNIT}, +${stars} ⭐)`,
          `🎄 デイリーギフト: ${roll.label} (+${pts} ${POINT_UNIT}, +${stars} ⭐)`
        )
      );
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err || '');
      if (/permission_denied|permission denied/i.test(raw) && currentUser.provider === 'discord') {
        showToast(
          lt(
            '⚠️ บัญชี Discord ยังเปิดกล่องเทศกาลออนไลน์ไม่ได้ภายใต้กฎ Firebase ปัจจุบัน',
            '⚠️ Discord accounts cannot open daily holiday gifts under current Firebase Rules.',
            '⚠️ 現在のFirebaseルールではDiscordアカウントでギフトを開封できません。'
          )
        );
      } else {
        showToast(
          lt(
            'เปิดกล่องไม่สำเร็จ กรุณาลองใหม่อีกครั้ง',
            'Could not open gift. Please try again.',
            'ギフトを開けませんでした。もう一度お試しください。'
          )
        );
      }
    } finally {
      xmasBusyRef.current = false;
      setXmasBusy(false);
    }
  }, [currentUser, lt, myUserRecord.xmasAdventLastDate, showToast, unlockAchievement, xmasLegacyPerk.bonusLuckPct, xmasLegacyPerk.bonusStars, xmasStats]);

  const sendXmasGift = useCallback(
    async (targetUid: string | null, qty = 1, rawWishMsg?: string) => {
      if (!currentUser) {
        setLoginInfoMsg(
          lt(
            '🔐 กรุณาเข้าสู่ระบบก่อนส่งของขวัญเทศกาลนะครับ 🎅',
            '🔐 Please sign in before sending holiday gifts. 🎅',
            '🔐 ホリデーギフトを贈るには先にログインしてください。🎅'
          )
        );
        return null;
      }
      if (!db || xmasBusyRef.current) return null;

      const sendQty = Math.min(Math.max(0, xmasBagCount), Math.max(1, Math.floor(qty)));
      if (sendQty <= 0) {
        showToast(
          lt(
            'ยังไม่มีกล่องในกระเป๋า กดเก็บกล่องหรือรอเอลฟ์ผลิตก่อนนะครับ 🎁',
            'Your bag is empty! Collect a gift or wait for your elves. 🎁',
            'バッグが空です！ギフトを回収するかエルフを待ちましょう。🎁'
          )
        );
        return null;
      }

      const cleanWish = String(rawWishMsg || '').trim().slice(0, XMAS_EVENT_CONFIG.MAX_WISH_LEN);
      if (cleanWish && hasBannedText(cleanWish)) {
        showToast(
          lt(
            'ข้อความอวยพรมีคำไม่เหมาะสม กรุณาแก้ไขก่อนส่งนะครับ',
            'Your wish message contains inappropriate words. Please edit it.',
            'メッセージに不適切な表現が含まれています。'
          )
        );
        return null;
      }

      const today = getBangkokDateStr(0);
      const sentToday =
        myUserRecord.xmasSendDate === today
          ? Math.max(0, Math.floor(Number(myUserRecord.xmasSendCountToday) || 0))
          : 0;
      const userIds = Object.keys(usersCache).filter((id) => id !== currentUser.id);
      const fromName = myUserRecord.customName || currentUser.name;

      xmasBusyRef.current = true;
      setXmasBusy(true);
      try {
        const boostedStats = {
          ...xmasStats,
          rareChance: Math.min(60, xmasStats.rareChance + xmasLegacyPerk.bonusLuckPct),
          epicChance: Math.min(20, +(xmasStats.epicChance + xmasLegacyPerk.bonusLuckPct * 0.25).toFixed(1)),
        };
        let totalSenderPts = 0;
        let totalStars = 0;
        let bestTier: 'common' | 'rare' | 'epic' | 'legend' | 'mythic' = 'common';
        const tierRank = { common: 1, rare: 2, epic: 3, legend: 4, mythic: 5 };
        let bestLabel = '';
        let lastToName = lt('ชุมชน BGT', 'BGT Community', 'BGTコミュニティ');
        const results: { toName: string; tier: string; label: string; pts: number }[] = [];
        const inboxUpdates: Record<string, unknown> = {};

        for (let i = 0; i < sendQty; i++) {
          const roll = rollGiftQuality(boostedStats);
          const nthToday = sentToday + i + 1;
          const isFullRate = nthToday <= XMAS_EVENT_CONFIG.DAILY_FULL_REWARD_CAP;
          const senderPts = isFullRate
            ? Math.min(180, Math.max(25, Math.round(roll.pts * 0.6)))
            : Math.max(10, Math.round(roll.pts * 0.2));
          const receiverPts = Math.min(200, Math.max(30, Math.round(roll.pts * 0.65)));
          const stars = roll.tier === 'mythic' ? 20 : roll.tier === 'legend' ? 14 : roll.tier === 'epic' ? 9 : roll.tier === 'rare' ? 6 : 3;
          totalSenderPts += senderPts;
          totalStars += stars;
          if (tierRank[roll.tier] >= tierRank[bestTier]) {
            bestTier = roll.tier;
            bestLabel = roll.label;
          }
          const pickedUid =
            targetUid && targetUid !== currentUser.id
              ? targetUid
              : userIds.length > 0
                ? userIds[Math.floor(Math.random() * userIds.length)]
                : null;
          const pickedName = pickedUid
            ? usersCache[pickedUid]?.customName || usersCache[pickedUid]?.name || lt('สมาชิก BGT', 'BGT Member', 'BGTメンバー')
            : lt('ชุมชน BGT', 'BGT Community', 'BGTコミュニティ');
          lastToName = pickedName;
          results.push({ toName: pickedName, tier: roll.tier, label: roll.label, pts: senderPts });
          if (roll.ach) unlockAchievement(roll.ach);
          if (pickedUid && pickedUid !== currentUser.id && isSafeDbKey(pickedUid)) {
            const giftId = `santa_${Date.now()}_${i}_${Math.floor(Math.random() * 999)}`;
            inboxUpdates[`users/${pickedUid}/xmasInbox/${giftId}`] = {
              fromUid: currentUser.id,
              fromName,
              tier: roll.tier,
              label: roll.label,
              pts: receiverPts,
              ...(cleanWish ? { wishMsg: cleanWish } : {}),
              ts: Date.now(),
              opened: false,
            };
          }
        }

        const selfUpdates: Record<string, unknown> = {
          [`users/${currentUser.id}/xmasSendDate`]: today,
          [`users/${currentUser.id}/xmasSendCountToday`]: sentToday + sendQty,
          [`users/${currentUser.id}/xmasGiftCountV2`]: increment(sendQty),
          [`users/${currentUser.id}/xmasStars`]: increment(totalStars),
          [`users/${currentUser.id}/pawPoints`]: increment(totalSenderPts),
        };

        // Write sender + friend inboxes together; if friend inbox write is rejected by rules, fallback to selfUpdates so sending never breaks!
        try {
          await update(ref(db), { ...selfUpdates, ...inboxUpdates });
        } catch {
          await update(ref(db), selfUpdates);
        }

        setXmasBagCount((prev) => Math.max(0, prev - sendQty));
        unlockAchievement('event_xmas');
        if (xmasStats.realGifts + sendQty >= 10) unlockAchievement('ws_craft_10');
        if (xmasStats.realGifts + sendQty >= 100) unlockAchievement('ws_craft_100');
        if (xmasStats.lv >= 25) unlockAchievement('ws_max_speed');
        audioEngine.playCoin();
        setXmasLastReveal({
          tier: bestTier,
          label: sendQty > 1 ? lt(`แจกรวม ${sendQty} กล่อง (${bestLabel})`, `Sent ${sendQty} boxes (${bestLabel})`, `${sendQty}箱配布 (${bestLabel})`) : bestLabel,
          pts: totalSenderPts,
          stars: totalStars,
          source: 'send',
          toName: sendQty > 1 && !targetUid ? lt(`เพื่อน ${sendQty} คน`, `${sendQty} friends`, `フレンド${sendQty}人`) : lastToName,
          wishMsg: cleanWish || undefined,
        });
        showToast(
          lt(
            `🎅 แจก ${sendQty} กล่องสำเร็จ! (+${totalSenderPts.toLocaleString()} ${POINT_UNIT}, +${totalStars} ⭐)`,
            `🎅 Sent ${sendQty} gift(s)! (+${totalSenderPts.toLocaleString()} ${POINT_UNIT}, +${totalStars} ⭐)`,
            `🎅 ${sendQty}箱贈りました！(+${totalSenderPts.toLocaleString()} ${POINT_UNIT}, +${totalStars} ⭐)`
          )
        );
        return { sentCount: sendQty, results };
      } catch (err) {
        const raw = err instanceof Error ? err.message : String(err || '');
        if (/permission_denied|permission denied/i.test(raw) && currentUser.provider === 'discord') {
          showToast(
            lt(
              '⚠️ บัญชี Discord ยังส่งของขวัญออนไลน์ไม่ได้ภายใต้กฎ Firebase ปัจจุบัน',
              '⚠️ Discord accounts cannot send holiday gifts under current Firebase Rules.',
              '⚠️ 現在のFirebaseルールではDiscordアカウントでギフトを送信できません。'
            )
          );
        } else {
          showToast(
            lt(
              'ส่งของขวัญไม่สำเร็จ กรุณาลองใหม่อีกครั้ง',
              'Could not send gift. Please try again.',
              'ギフトを送信できませんでした。もう一度お試しください。'
            )
          );
        }
        return null;
      } finally {
        xmasBusyRef.current = false;
        setXmasBusy(false);
      }
    },
    [
      currentUser,
      lt,
      myUserRecord.customName,
      myUserRecord.xmasSendCountToday,
      myUserRecord.xmasSendDate,
      showToast,
      unlockAchievement,
      usersCache,
      xmasBagCount,
      xmasLegacyPerk.bonusLuckPct,
      xmasStats,
    ]
  );

  const openInboxGift = useCallback(
    async (giftId: string) => {
      if (!currentUser || !db || !isSafeDbKey(giftId) || xmasBusyRef.current) return;
      const gift = myUserRecord.xmasInbox?.[giftId];
      if (!gift || gift.opened) return;
      xmasBusyRef.current = true;
      setXmasBusy(true);
      try {
        const safePts = Math.min(500, Math.max(25, Math.floor(Number(gift.pts) || 25)));
        await update(ref(db), {
          [`users/${currentUser.id}/xmasInbox/${giftId}/opened`]: true,
          [`users/${currentUser.id}/pawPoints`]: increment(safePts),
          [`users/${currentUser.id}/xmasStars`]: increment(5),
        });
        audioEngine.playCoin();
        setXmasLastReveal({
          tier: gift.tier || 'common',
          label: gift.label || '🎁 Holiday Gift',
          pts: safePts,
          stars: 5,
          source: 'inbox',
          toName: gift.fromName,
          wishMsg: gift.wishMsg,
        });
        showToast(
          lt(
            `🎁 แกะกล่องจาก ${gift.fromName} รับ +${safePts} ${POINT_UNIT} (+5 ⭐)`,
            `🎁 Opened gift from ${gift.fromName}: +${safePts} ${POINT_UNIT} (+5 ⭐)`,
            `🎁 ${gift.fromName}さんのギフト開封: +${safePts} ${POINT_UNIT} (+5 ⭐)`
          )
        );
      } finally {
        xmasBusyRef.current = false;
        setXmasBusy(false);
      }
    },
    [currentUser, lt, myUserRecord.xmasInbox, showToast]
  );

  const openAllInboxGifts = useCallback(async () => {
    if (!currentUser || !db || xmasBusyRef.current) return;
    const unopened = Object.entries(myUserRecord.xmasInbox || {}).filter(
      ([id, g]) => isSafeDbKey(id) && g && !g.opened
    );
    if (unopened.length === 0) return;
    xmasBusyRef.current = true;
    setXmasBusy(true);
    try {
      const updates: Record<string, unknown> = {};
      let totalPts = 0;
      const batch = unopened.slice(0, 20);
      for (const [id, g] of batch) {
        updates[`users/${currentUser.id}/xmasInbox/${id}/opened`] = true;
        totalPts += Math.min(500, Math.max(25, Math.floor(Number(g.pts) || 25)));
      }
      const totalStars = batch.length * 5;
      updates[`users/${currentUser.id}/pawPoints`] = increment(totalPts);
      updates[`users/${currentUser.id}/xmasStars`] = increment(totalStars);
      await update(ref(db), updates);
      audioEngine.playCoin();
      setXmasLastReveal({
        tier: totalPts >= 400 ? 'legend' : totalPts >= 200 ? 'epic' : 'rare',
        label: lt(`เปิดรวม ${batch.length} กล่อง!`, `Opened ${batch.length} gifts!`, `${batch.length}箱まとめて開封！`),
        pts: totalPts,
        stars: totalStars,
        source: 'inbox',
      });
      showToast(
        lt(
          `🎁 เปิดกล่องทั้งหมด ${batch.length} กล่อง รับรวม +${totalPts} ${POINT_UNIT} (+${totalStars} ⭐)`,
          `🎁 Opened ${batch.length} gifts: +${totalPts} ${POINT_UNIT} (+${totalStars} ⭐)`,
          `🎁 ${batch.length}箱開封：+${totalPts} ${POINT_UNIT} (+${totalStars} ⭐)`
        )
      );
    } finally {
      xmasBusyRef.current = false;
      setXmasBusy(false);
    }
  }, [currentUser, lt, myUserRecord.xmasInbox, showToast]);

  const recordLowRatingStrike = useCallback(() => {
    let nextVal = 1;
    setLowRatingStrikes((prev) => {
      nextVal = prev + 1;
      try {
        localStorage.setItem(STORAGE_KEYS.lowRatingStrikes, String(nextVal));
      } catch {
        // ignore
      }
      return nextVal;
    });
    if (currentUser && db) {
      update(ref(db), {
        [`users/${currentUser.id}/lowRatingStrikes`]: increment(1),
      }).catch(() => {});
    }
    return nextVal;
  }, [currentUser]);

  const resetLowRatingStrikes = useCallback(() => {
    setLowRatingStrikes(0);
    try {
      localStorage.removeItem(STORAGE_KEYS.lowRatingStrikes);
    } catch {
      // ignore
    }
  }, []);

  // Archive #000 / Username 666 psychological horror actions (strictly COSMETIC title/frame — never grants roleTier or admin!)
  const triggerHorrorMode = useCallback(
    (forceRound?: number, reason: 'all_one' | 'low_repeat' | 'admin' | ArchiveTriggerSource = 'search_666', metaQuery?: string) => {
      const prev = readArchiveState();
      const nextRound = Math.min(4, Math.max(1, forceRound ?? (prev.active ? prev.stage + 1 : 1))) as ArchiveStage;
      const curUid = currentUser?.id ?? 'guest';
      const curName = currentUser?.name ?? null;
      const now = Date.now();
      const nextPath = reason === 'admin' ? prev.path : resolveHorrorPath(reason);
      const nextQuery = metaQuery !== undefined ? sanitizeEchoQuery(metaQuery) : prev.lastQuery;

      writeArchiveState({
        ...prev,
        active: true,
        stage: nextRound,
        triggeredBy: (reason === 'search_666' || reason === 'reload_burst' || reason === 'logo_clicks' || reason === 'admin')
          ? reason
          : 'search_666',
        path: nextPath,
        lastQuery: nextQuery,
        originUid: prev.active && prev.originUid ? prev.originUid : curUid,
        originName: prev.active && prev.originName ? prev.originName : curName,
        lastSeenTs: now,
        puzzleCode: prev.active && prev.puzzleCode ? prev.puzzleCode : pickSessionArchiveCode(),
        reloadCount: reason === 'reload_burst'
          ? Math.max(6, prev.reloadCount + (forceRound ? 0 : 1))
          : Math.max(prev.reloadCount, nextRound),
      });

      setHorrorReason(reason);
      setCurseCount(nextRound);
      setIsHorrorTriggered(true);
      setHorrorEyesClosed(0);
      setHorrorConfessDone(false);
      setTopApologyClicks(0);
      setBottomApologyClicks(0);
      audioEngine.stopBgm();
      try {
        localStorage.setItem(STORAGE_KEYS.cursed, '1');
        localStorage.setItem(STORAGE_KEYS.curseCount, String(nextRound));
        localStorage.setItem(STORAGE_KEYS.secretHorrorUnlocked, '1');
        const prevTier = Number(localStorage.getItem(STORAGE_KEYS.horrorTier) || 0);
        localStorage.setItem(STORAGE_KEYS.horrorTier, String(Math.max(prevTier, nextRound)));
      } catch {
        // ignore
      }
      if (currentUser && db) {
        const nextTier = Math.max(Number(myUserRecord.horrorTier) || 0, nextRound);
        update(ref(db), {
          [`users/${currentUser.id}/unlockedHorrorRole`]: true,
          [`users/${currentUser.id}/horrorTier`]: nextTier,
        }).catch(() => {});
        unlockAchievement('secret_curse_1');
        if (reason === 'reload_burst') {
          unlockAchievement('secret_reload_5');
        }
      }
    },
    [currentUser, myUserRecord.horrorTier, unlockAchievement]
  );

  // Detect >5 page reloads in rolling 10-minute window & reopening mid-anomaly
  const reloadBurstCheckedRef = useRef(false);
  useEffect(() => {
    if (reloadBurstCheckedRef.current) return;
    reloadBurstCheckedRef.current = true;
    const prev = readArchiveState();
    const burst = recordPageReloadBurst();
    const now = Date.now();
    const reopened = Boolean(prev.active && now - (prev.lastSeenTs || 0) > ARCHIVE_REOPEN_GAP_MS);

    if (prev.active) {
      const nextStage = Math.min(4, Math.max(prev.stage || 1, burst.stageFromReloads || (prev.stage + 1))) as ArchiveStage;
      writeArchiveState({
        ...prev,
        active: true,
        stage: nextStage,
        reloadCount: Math.max(prev.reloadCount, burst.count),
        reopenedMidAnomaly: reopened || prev.reopenedMidAnomaly,
        lastSeenTs: now,
      });
      setCurseCount(nextStage);
      setIsHorrorTriggered(true);
      if (burst.triggered) {
        setHorrorReason('reload_burst');
      }
      return;
    }

    if (burst.triggered) {
      const nextStage = Math.min(4, Math.max(1, burst.stageFromReloads)) as ArchiveStage;
      writeArchiveState({
        ...prev,
        active: true,
        stage: nextStage,
        triggeredBy: 'reload_burst',
        path: 'reload',
        lastQuery: 'F5_LOOP',
        originUid: currentUser?.id ?? 'guest',
        originName: currentUser?.name ?? null,
        reloadCount: burst.count,
        reopenedMidAnomaly: false,
        puzzleCode: pickSessionArchiveCode(),
        lastSeenTs: now,
      });
      setHorrorReason('reload_burst');
      setCurseCount(nextStage);
      setIsHorrorTriggered(true);
      try {
        localStorage.setItem(STORAGE_KEYS.cursed, '1');
        localStorage.setItem(STORAGE_KEYS.secretHorrorUnlocked, '1');
        const prevTier = Number(localStorage.getItem(STORAGE_KEYS.horrorTier) || 0);
        localStorage.setItem(STORAGE_KEYS.horrorTier, String(Math.max(prevTier, nextStage)));
      } catch {
        // ignore
      }
      if (currentUser && db) {
        unlockAchievement('secret_reload_5');
      }
    }
  }, [currentUser?.id, currentUser?.name, unlockAchievement]);

  const recordHorrorEyeClick = useCallback(() => {
    audioEngine.playHorrorGlitch();
    setHorrorEyesClosed((c) => c + 1);
  }, []);

  const recordHorrorConfess = useCallback(() => {
    setHorrorConfessDone(true);
    audioEngine.playClick();
  }, []);

  const recordTopApology = useCallback(() => {
    audioEngine.playClick();
    setTopApologyClicks((c) => c + 1);
  }, []);

  const recordBottomApology = useCallback(() => {
    audioEngine.playClick();
    setBottomApologyClicks((c) => c + 1);
  }, []);

  const forgiveAndResetHorror = useCallback((silent?: boolean) => {
    setIsHorrorTriggered(false);
    setCurseCount(0);
    setCurseKingWarningOpen(false);
    setCurseKingStageOpen(false);
    audioEngine.stopHorrorDrone(0.3);
    clearReloadBurst();
    const prev = readArchiveState();
    writeArchiveState({
      ...prev,
      active: false,
      stage: 0,
      reopenedMidAnomaly: false,
      accountSwitched: false,
      accountSwitchNote: null,
      tabSwitches: 0,
      reloadCount: 0,
      lastSeenTs: Date.now(),
    });
    try {
      localStorage.removeItem(STORAGE_KEYS.cursed);
      localStorage.removeItem(STORAGE_KEYS.curseCount);
    } catch {
      // ignore
    }
    if (!silent) {
      audioEngine.playHorrorRecover();
      showToast('สัญญาณกลับคืนสู่ปกติแล้ว');
    }
  }, [showToast]);

  const openCurseKingWarning = useCallback(() => {
    audioEngine.playHorrorGlitch();
    setCurseKingWarningOpen(true);
  }, []);

  const closeCurseKingWarning = useCallback(() => {
    setCurseKingWarningOpen(false);
  }, []);

  const startCurseKingRoute = useCallback(() => {
    setCurseKingWarningOpen(false);
    setCurseKingStageOpen(true);
    audioEngine.playHorrorGlitch();
  }, []);

  const finishCurseKingRoute = useCallback(() => {
    setCurseKingStageOpen(false);
    setIsHorrorTriggered(false);
    setCurseCount(0);
    audioEngine.stopHorrorDrone(0.25);
    clearReloadBurst();
    const prev = readArchiveState();
    writeArchiveState({
      ...prev,
      active: false,
      stage: 0,
      sealed: true,
      reopenedMidAnomaly: false,
      accountSwitched: false,
      accountSwitchNote: null,
      tabSwitches: 0,
      reloadCount: 0,
      lastSeenTs: Date.now(),
    });
    try {
      localStorage.removeItem(STORAGE_KEYS.cursed);
      localStorage.removeItem(STORAGE_KEYS.curseCount);
      localStorage.setItem(STORAGE_KEYS.secretHorrorUnlocked, '1');
      localStorage.setItem(STORAGE_KEYS.curseKingUnlocked, '1');
      localStorage.setItem(STORAGE_KEYS.horrorTier, '5');
    } catch {
      // ignore
    }
    if (currentUser && db) {
      update(ref(db), {
        [`users/${currentUser.id}/unlockedCurseKing`]: true,
        [`users/${currentUser.id}/unlockedHorrorRole`]: true,
        [`users/${currentUser.id}/horrorTier`]: 5,
      }).catch(() => {});
      unlockAchievement('secret_curse_1');
      unlockAchievement('secret_curse_king');
    }
    audioEngine.playHorrorRecover();
    showToast(`ปลดล็อกฉายา & กรอบลับ "${CURSED_TITLES[1]}" แล้ว!`);
  }, [currentUser, showToast, unlockAchievement]);

  // Auth Actions
  const loginWithDiscord = useCallback(() => {
    audioEngine.playClick();
    setLoginError(null);
    startDiscordOAuth();
  }, []);

  const loginWithGoogle = useCallback(async () => {
    audioEngine.playClick();
    setLoginError(null);
    try {
      const u = await signInWithGoogleBGT();
      if (!u) return; // Redirect fallback initiated
      setCurrentUser(u);
      setLoginGateOpen(false);
      await syncUserToFirebase(u);
      showToast(`ยินดีต้อนรับ ${u.name} (Google) 🦊`);
    } catch (err) {
      const msg = formatFirebaseAuthErrorTH(err, 'Google (Gmail)');
      setLoginError(msg);
      showToast(`⚠️ ${msg}`);
    }
  }, [showToast, syncUserToFirebase]);

  const loginWithFacebook = useCallback(async () => {
    audioEngine.playClick();
    setLoginError(null);
    try {
      const u = await signInWithFacebookBGT();
      if (!u) return; // Redirect fallback initiated
      setCurrentUser(u);
      setLoginGateOpen(false);
      await syncUserToFirebase(u);
      showToast(`ยินดีต้อนรับ ${u.name} (Facebook) 🦊`);
    } catch (err) {
      const msg = formatFirebaseAuthErrorTH(err, 'Facebook');
      setLoginError(msg);
      showToast(`⚠️ ${msg}`);
    }
  }, [showToast, syncUserToFirebase]);

  const refreshRoles = useCallback(async () => {
    if (!currentUser) return;
    if (currentUser.provider === 'discord') {
      const token = getSavedDiscordToken();
      if (!token) {
        showToast('กรุณาล็อกอิน Discord ใหม่เพื่อรีเฟรชยศ');
        return;
      }
      try {
        const refreshed = await fetchDiscordProfile(token);
        if (refreshed) {
          setCurrentUser(refreshed);
          await syncUserToFirebase(refreshed);
          showToast(`🔄 อัปเดตยศแล้ว: ${refreshed.roleShort}`);
        } else {
          clearDiscordToken();
          showToast('เซสชัน Discord หมดอายุ กรุณาล็อกอินใหม่');
        }
      } catch {
        showToast('ไม่สามารถเช็กยศได้ชั่วคราว ลองใหม่อีกครั้งนะครับ');
      }
    } else {
      const meta = ROLE_TIERS.find((r) => r.tier === effectiveTier);
      showToast(`ยศปัจจุบันของคุณ: ${meta?.short || 'สมาชิกชุมชน BGT'}`);
    }
  }, [currentUser, effectiveTier, showToast, syncUserToFirebase]);

  const linkFirebaseAdminWithGoogle = useCallback(async (): Promise<boolean> => {
    if (!isVerifiedVoteAdmin(currentUser)) {
      showToast('⚠️ เฉพาะแอดมินที่ล็อกอินด้วย Discord เท่านั้นครับ');
      return false;
    }
    try {
      const linked = await linkGoogleForFirebaseSync();
      setFirebaseAdminAuth(linked);
      showToast(`✅ เชื่อมสิทธิ์ Google (${linked.email || linked.uid}) สำเร็จแล้ว!`);
      return true;
    } catch (err) {
      const msg = formatFirebaseAuthErrorTH(err, 'Google');
      showToast(`⚠️ ${msg}`);
      return false;
    }
  }, [currentUser, showToast]);

  const unlinkFirebaseAdmin = useCallback(async () => {
    await unlinkFirebaseAuthOnly();
    setFirebaseAdminAuth(null);
    showToast('ยกเลิกการเชื่อมบัญชี Google แล้ว (เซสชัน Discord ยังอยู่ปกติ)');
  }, [showToast]);

  const logout = useCallback(async () => {
    await signOutAll();
    setCurrentUser(null);
    setFirebaseAdminAuth(null);
    setLoginGateOpen(true);
    showToast('ออกจากระบบเรียบร้อยแล้วครับ 👋');
  }, [showToast]);

  // Admin & Community mutation helpers — strictly require verified Discord VoteAdmin
  const adminResetProfile = useCallback(
    async (uid: string) => {
      if (!isVerifiedVoteAdmin(currentUser) || !db || !isSafeDbKey(uid)) return;
      try {
        await update(ref(db), {
          [`users/${uid}/customName`]: '',
          [`users/${uid}/customAvatar`]: '',
          [`users/${uid}/banner`]: '',
          [`users/${uid}/cardBg`]: '',
          [`users/${uid}/bio`]: '',
        });
        showToast('ล้างชื่อ รูป และประวัติของผู้ใช้เรียบร้อย');
      } catch (err) {
        showToast(`⚠️ ล้างข้อมูลโปรไฟล์ไม่สำเร็จ: ${formatFirebaseError(err)}`);
      }
    },
    [currentUser, showToast]
  );

  const adminToggleBanProfile = useCallback(
    async (uid: string) => {
      if (!isVerifiedVoteAdmin(currentUser) || !db || !isSafeDbKey(uid)) return;
      const next = !usersCache[uid]?.profileBanned;
      try {
        await set(ref(db, `users/${uid}/profileBanned`), next);
        showToast(next ? 'แบนการแก้ไขโปรไฟล์ผู้ใช้แล้ว' : 'ปลดแบนการแก้ไขโปรไฟล์แล้ว');
      } catch (err) {
        showToast(`⚠️ อัปเดตสถานะแบนไม่สำเร็จ: ${formatFirebaseError(err)}`);
      }
    },
    [currentUser, showToast, usersCache]
  );

  const adminApproveSlip = useCallback(
    async (slip: DonateSlip) => {
      if (!isVerifiedVoteAdmin(currentUser) || !db) return;
      if (slip.status === 'approved') {
        showToast('สลิปนี้อนุมัติไปแล้วครับ');
        return;
      }
      if (!isSafeDbKey(slip.id) || !isSafeDbKey(slip.uid)) {
        showToast('⚠️ รหัสสลิปหรือรหัสผู้ใช้ไม่ถูกต้อง');
        return;
      }
      const safeAmt = Math.min(1_000_000, Math.max(1, Math.floor(Number(slip.amount) || 0)));
      try {
        await update(ref(db), {
          [`donate_slips/${slip.id}/status`]: 'approved',
          [`users/${slip.uid}/donateAmount`]: increment(safeAmt),
          [`users/${slip.uid}/achievements/unlocked/vip_patron`]: Date.now(),
        });
        showToast(`อนุมัติยอด +${safeAmt.toLocaleString()}฿ ให้ ${slip.name} เรียบร้อย!`);
      } catch (err) {
        showToast(`⚠️ อนุมัติสลิปไม่สำเร็จ: ${formatFirebaseError(err)}`);
      }
    },
    [currentUser, showToast]
  );

  const adminDeleteSlip = useCallback(
    async (slip: DonateSlip) => {
      if (!isVerifiedVoteAdmin(currentUser) || !db || !isSafeDbKey(slip.id)) return;
      // Backup download strictly for validated raster base64 images
      if (slip.imageData && /^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(slip.imageData)) {
        try {
          const safeId = String(slip.id).replace(/[^a-zA-Z0-9_-]/g, '');
          const a = document.createElement('a');
          a.href = slip.imageData;
          a.download = `slip_${safeId}.jpg`;
          document.body.appendChild(a);
          a.click();
          a.remove();
        } catch {
          // ignore
        }
      }
      try {
        await remove(ref(db, `donate_slips/${slip.id}`));
        showToast('สำรองไฟล์และลบสลิปเรียบร้อย');
      } catch (err) {
        showToast(`⚠️ ลบสลิปไม่สำเร็จ: ${formatFirebaseError(err)}`);
      }
    },
    [currentUser, showToast]
  );

  const adminUpdateDonate = useCallback(
    async (uid: string, amount: number, mode: 'add' | 'set') => {
      if (!isVerifiedVoteAdmin(currentUser) || !db || !isSafeDbKey(uid)) return;
      const safeAmt = Math.min(10_000_000, Math.max(0, Math.floor(Number(amount) || 0)));
      try {
        await set(
          ref(db, `users/${uid}/donateAmount`),
          mode === 'add' ? increment(safeAmt) : safeAmt
        );
        showToast('อัปเดตยอดสนับสนุนเรียบร้อยแล้ว');
      } catch (err) {
        showToast(`⚠️ อัปเดตยอดสนับสนุนไม่สำเร็จ: ${formatFirebaseError(err)}`);
      }
    },
    [currentUser, showToast]
  );

  const adminSaveThaiModHub = useCallback(
    async (cfg: Partial<ThaiModHubConfig>): Promise<boolean> => {
      if (!isVerifiedVoteAdmin(currentUser)) return false;
      if (!db) {
        showToast('⚠️ ยังไม่ได้เชื่อมต่อ Firebase');
        return false;
      }
      const clean = sanitizeThaiModHubConfig({ ...thaiModHub, ...cfg });
      const payload = stripUndefinedDeep({ ...clean, updatedAt: Date.now() });
      try {
        await set(ref(db, 'siteConfig/thaiModHub'), payload);
        setThaiModHub(payload);
        showToast('✅ อัปเดตข้อมูล Thai Mod Hub เรียบร้อยแล้ว');
        return true;
      } catch (err) {
        showToast(`⚠️ บันทึก Thai Mod Hub ไม่สำเร็จ: ${formatFirebaseError(err)}`);
        return false;
      }
    },
    [currentUser, showToast, thaiModHub]
  );

  const evalGames = useMemo<EvalGame[]>(() => {
    const seen = new Set<string>();
    const merged: EvalGame[] = [];
    // Show custom admin-added games alongside built-in GAMES_LIST, deduplicated by name
    for (const g of [...GAMES_LIST, ...customEvalGames]) {
      const key = g.name.trim().toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      merged.push(g);
    }
    return merged;
  }, [customEvalGames]);

  const adminSaveEvalGame = useCallback(
    async (game: { id?: string; name: string; tag: 'VN' | 'RPG'; img: string }): Promise<boolean> => {
      if (!isVerifiedVoteAdmin(currentUser)) return false;
      if (!db) {
        showToast('⚠️ ยังไม่ได้เชื่อมต่อ Firebase');
        return false;
      }
      const rawName = String(game.name || '').trim().replace(/^\[(VN|RPG)\]\s*/i, '').slice(0, 90);
      if (!rawName) {
        showToast('⚠️ กรุณากรอกชื่อเกม');
        return false;
      }
      const tag: 'VN' | 'RPG' = game.tag === 'RPG' ? 'RPG' : 'VN';
      const formattedName = `[${tag}] ${rawName}`;
      const targetId = game.id && isSafeDbKey(game.id) ? game.id : `eval_${Date.now()}`;
      const cleanImg = sanitizeSafeImageSrc(game.img, 350_000);
      const existing = customEvalGames.find((g) => g.id === targetId);
      const payload = stripUndefinedDeep({
        name: formattedName,
        tag,
        img: cleanImg,
        createdAt: existing?.createdAt || Date.now(),
      });
      try {
        await set(ref(db, `siteConfig/evalGames/${targetId}`), payload);
        showToast(existing ? '✅ แก้ไขเกมประเมินเรียบร้อยแล้ว' : `✅ เพิ่ม "${formattedName}" ในหน้าประเมินแล้ว`);
        return true;
      } catch (err) {
        showToast(`⚠️ บันทึกเกมประเมินไม่สำเร็จ: ${formatFirebaseError(err)}`);
        return false;
      }
    },
    [currentUser, customEvalGames, showToast]
  );

  const adminDeleteEvalGame = useCallback(
    async (id: string): Promise<boolean> => {
      if (!isVerifiedVoteAdmin(currentUser) || !db || !isSafeDbKey(id)) return false;
      try {
        await remove(ref(db, `siteConfig/evalGames/${id}`));
        showToast('🗑️ ลบเกมออกจากหน้าประเมินแล้ว');
        return true;
      } catch (err) {
        showToast(`⚠️ ลบเกมไม่สำเร็จ: ${formatFirebaseError(err)}`);
        return false;
      }
    },
    [currentUser, showToast]
  );

  const adminSavePost = useCallback(
    async (post: Partial<CommunityPost> & { id?: string }): Promise<boolean> => {
      if (!isVerifiedVoteAdmin(currentUser)) return false;
      if (!db) {
        showToast('⚠️ ยังไม่ได้เชื่อมต่อ Firebase');
        return false;
      }
      const targetId = post.id || `post_${Date.now()}`;
      if (!isSafeDbKey(targetId)) {
        showToast('⚠️ รหัสโพสต์ไม่ถูกต้อง');
        return false;
      }
      const existing = posts.find((p) => p.id === targetId);
      const payload: CommunityPost = stripUndefinedDeep({
        id: targetId,
        title: String(post.title || 'ประกาศใหม่').trim().slice(0, 160),
        body: String(post.body || '').trim().slice(0, 2000),
        image: sanitizeSafeImageSrc(post.image, 400_000),
        linkUrl: sanitizeSafeHref(post.linkUrl),
        linkLabel: String(post.linkLabel || 'เปิดลิงก์').trim().slice(0, 60),
        pinned: Boolean(post.pinned),
        createdAt: existing?.createdAt || Date.now(),
        updatedAt: Date.now(),
      });
      try {
        await set(ref(db, `posts/${targetId}`), payload);
        showToast('✅ บันทึกโพสต์ข่าวสารเรียบร้อยแล้ว');
        return true;
      } catch (err) {
        showToast(`⚠️ บันทึกโพสต์ไม่สำเร็จ: ${formatFirebaseError(err)}`);
        return false;
      }
    },
    [currentUser, posts, showToast]
  );

  const adminDeletePost = useCallback(
    async (id: string) => {
      if (!isVerifiedVoteAdmin(currentUser) || !db || !isSafeDbKey(id)) return;
      try {
        await remove(ref(db, `posts/${id}`));
        showToast('ลบโพสต์เรียบร้อยแล้ว');
      } catch (err) {
        showToast(`⚠️ ลบโพสต์ไม่สำเร็จ: ${formatFirebaseError(err)}`);
      }
    },
    [currentUser, showToast]
  );

  const adminSaveQuizQuestion = useCallback(
    async (q: Partial<QuizQuestion> & { id?: string }): Promise<boolean> => {
      if (!isVerifiedVoteAdmin(currentUser)) return false;
      const rawClean = sanitizeQuizQuestion(q);
      if (!rawClean) {
        showToast('⚠️ กรุณากรอกคำถามและตัวเลือกอย่างน้อย 2 ข้อ');
        return false;
      }
      const clean = stripUndefinedDeep(rawClean);
      setQuizQuestions((prev) => {
        const exists = prev.some((item) => item.id === clean.id);
        const next = exists ? prev.map((item) => (item.id === clean.id ? clean : item)) : [clean, ...prev];
        try {
          localStorage.setItem(STORAGE_KEYS.quizQuestions, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      if (!db) {
        const nextUnsynced = Array.from(new Set([...readUnsyncedQuizIds(), clean.id]));
        writeUnsyncedQuizIds(nextUnsynced);
        setQuizLoadDiagnostics((prev) => ({
          ...prev,
          unsyncedIds: nextUnsynced,
          syncError: 'ยังไม่ได้เชื่อมต่อ Firebase — บันทึกไว้เฉพาะในเครื่องนี้',
        }));
        showToast('⚠️ ยังไม่ได้เชื่อมต่อ Firebase (บันทึกไว้ในเครื่องนี้เท่านั้น)');
        return true;
      }
      try {
        await set(ref(db, `quizQuestions/${clean.id}`), clean);
        const nextUnsynced = readUnsyncedQuizIds().filter((id) => id !== clean.id);
        writeUnsyncedQuizIds(nextUnsynced);
        setQuizLoadDiagnostics((prev) => ({
          ...prev,
          unsyncedIds: nextUnsynced,
          syncError: nextUnsynced.length === 0 ? '' : prev.syncError,
        }));
        showToast('✅ บันทึกโจทย์ขึ้น Firebase เรียบร้อยแล้ว');
        return true;
      } catch (err) {
        const reason = formatFirebaseError(err);
        const nextUnsynced = Array.from(new Set([...readUnsyncedQuizIds(), clean.id]));
        writeUnsyncedQuizIds(nextUnsynced);
        setQuizLoadDiagnostics((prev) => ({
          ...prev,
          unsyncedIds: nextUnsynced,
          syncError: `บันทึกขึ้น Firebase ไม่สำเร็จ: ${reason}`,
        }));
        showToast(`⚠️ บันทึกไว้ในเครื่องชั่วคราวเท่านั้น — Firebase ปฏิเสธ: ${reason}`);
        return true;
      }
    },
    [currentUser, showToast]
  );

  const adminImportQuizQuestions = useCallback(
    async (
      questions: QuizQuestion[]
    ): Promise<{ imported: number; failed: number; synced: number; syncError?: string }> => {
      if (!isVerifiedVoteAdmin(currentUser) || questions.length === 0) {
        return { imported: 0, failed: 0, synced: 0 };
      }
      const sanitized: QuizQuestion[] = [];
      let failed = 0;
      for (const item of questions) {
        const clean = sanitizeQuizQuestion(item);
        if (clean) sanitized.push(stripUndefinedDeep(clean));
        else failed += 1;
      }
      if (sanitized.length === 0) {
        return { imported: 0, failed, synced: 0 };
      }
      setQuizQuestions((prev) => {
        const byId = new Map<string, QuizQuestion>(prev.map((p) => [p.id, p]));
        for (const q of sanitized) byId.set(q.id, q);
        const merged = Array.from(byId.values()).sort(
          (a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0)
        );
        try {
          localStorage.setItem(STORAGE_KEYS.quizQuestions, JSON.stringify(merged));
        } catch {
          // ignore
        }
        return merged;
      });
      let synced = 0;
      let syncError = '';
      const unsyncedSet = new Set(readUnsyncedQuizIds());
      if (!db) {
        for (const q of sanitized) unsyncedSet.add(q.id);
        syncError = 'ยังไม่ได้เชื่อมต่อ Firebase — บันทึกไว้เฉพาะในเครื่องนี้';
      } else {
        for (const q of sanitized) {
          try {
            await set(ref(db, `quizQuestions/${q.id}`), stripUndefinedDeep(q));
            unsyncedSet.delete(q.id);
            synced += 1;
          } catch (err) {
            unsyncedSet.add(q.id);
            if (!syncError) syncError = formatFirebaseError(err);
          }
        }
      }
      const nextUnsynced = Array.from(unsyncedSet);
      writeUnsyncedQuizIds(nextUnsynced);
      setQuizLoadDiagnostics((prev) => ({
        ...prev,
        unsyncedIds: nextUnsynced,
        syncError: syncError ? `ซิงก์ขึ้น Firebase ไม่สำเร็จ: ${syncError}` : nextUnsynced.length === 0 ? '' : prev.syncError,
      }));
      return { imported: sanitized.length, failed, synced, ...(syncError ? { syncError } : {}) };
    },
    [currentUser]
  );

  const adminSyncPendingQuizQuestions = useCallback(async () => {
    if (!isVerifiedVoteAdmin(currentUser)) return;
    if (!db) {
      showToast('⚠️ ยังไม่ได้เชื่อมต่อ Firebase');
      return;
    }
    const pendingIds = readUnsyncedQuizIds();
    if (pendingIds.length === 0) {
      showToast('✅ ไม่มีโจทย์ที่รอซิงก์แล้ว');
      return;
    }
    const byId = new Map<string, QuizQuestion>(quizQuestions.map((q) => [q.id, q]));
    const stillPending: string[] = [];
    let okCount = 0;
    let firstErr = '';
    for (const id of pendingIds) {
      const item = byId.get(id);
      if (!item) continue;
      const rawClean = sanitizeQuizQuestion(item);
      if (!rawClean) continue;
      try {
        await set(ref(db, `quizQuestions/${rawClean.id}`), stripUndefinedDeep(rawClean));
        okCount += 1;
      } catch (err) {
        stillPending.push(id);
        if (!firstErr) firstErr = formatFirebaseError(err);
      }
    }
    writeUnsyncedQuizIds(stillPending);
    setQuizLoadDiagnostics((prev) => ({
      ...prev,
      unsyncedIds: stillPending,
      syncError: firstErr ? `ซิงก์ขึ้น Firebase ไม่สำเร็จ: ${firstErr}` : '',
    }));
    if (stillPending.length === 0) {
      showToast(`✅ ซิงก์โจทย์ขึ้น Firebase สำเร็จครบ ${okCount} ข้อแล้ว`);
    } else {
      showToast(`⚠️ ซิงก์ได้ ${okCount} ข้อ • เหลือ ${stillPending.length} ข้อ: ${firstErr}`);
    }
  }, [currentUser, quizQuestions, showToast]);

  const adminSaveQuizSettings = useCallback(
    async (patch: Partial<QuizSettings>) => {
      if (!isVerifiedVoteAdmin(currentUser)) return;
      const next = stripUndefinedDeep(
        sanitizeQuizSettings({
          ...quizSettings,
          ...patch,
          updatedAt: Date.now(),
        })
      );
      setQuizSettings(next);
      try {
        localStorage.setItem(STORAGE_KEYS.quizSettings, JSON.stringify(next));
      } catch {
        // ignore
      }
      if (db) {
        try {
          await set(ref(db, 'quizSettings'), next);
        } catch (err) {
          showToast(`⚠️ บันทึกการตั้งค่าขึ้น Firebase ไม่สำเร็จ: ${formatFirebaseError(err)}`);
          return;
        }
      }
      const maintChanged =
        patch.maintenanceMode !== undefined && patch.maintenanceMode !== quizSettings.maintenanceMode;
      const enabledChanged =
        patch.enabled !== undefined && patch.enabled !== quizSettings.enabled;
      if (maintChanged) {
        showToast(
          next.maintenanceMode
            ? '🛠️ เปิดโหมดปิดปรับปรุง (Maintenance Mode) แล้ว'
            : '✅ ปิดโหมดปิดปรับปรุงแล้ว ผู้เล่นเข้าใช้งานได้ตามปกติ'
        );
      } else if (enabledChanged) {
        showToast(
          next.enabled
            ? '✅ เปิดให้ผู้เล่นเข้าเล่นมินิเกมทายปริศนาแล้ว'
            : '🔒 ปิดมินิเกมชั่วคราวแล้ว ผู้เล่นจะยังไม่สามารถเริ่มเล่นได้'
        );
      } else if (patch.gamePool !== undefined) {
        showToast(`✅ บันทึกคลังรายชื่อเกมแล้ว (${next.gamePool.length} เกม)`);
      } else if (patch.characterPool !== undefined) {
        showToast(`✅ บันทึกคลังตัวละครแล้ว (${next.characterPool.length} ตัวละคร)`);
      } else if (patch.answerPool !== undefined) {
        showToast(`✅ บันทึกคลังคำตอบรวมแล้ว (${next.answerPool.length} รายการ)`);
      } else {
        showToast('✅ บันทึกการตั้งค่ามินิเกมเรียบร้อยแล้ว');
      }
    },
    [currentUser, quizSettings, showToast]
  );

  const adminDuplicateQuizQuestion = useCallback(
    async (q: QuizQuestion) => {
      if (!isVerifiedVoteAdmin(currentUser)) return;
      const cloned = stripUndefinedDeep(cloneQuizQuestion(q));
      setQuizQuestions((prev) => {
        const next = [cloned, ...prev];
        try {
          localStorage.setItem(STORAGE_KEYS.quizQuestions, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      setAdminEditQuizId(cloned.id);
      if (!db) {
        const nextUnsynced = Array.from(new Set([...readUnsyncedQuizIds(), cloned.id]));
        writeUnsyncedQuizIds(nextUnsynced);
        setQuizLoadDiagnostics((prev) => ({
          ...prev,
          unsyncedIds: nextUnsynced,
          syncError: 'ยังไม่ได้เชื่อมต่อ Firebase — บันทึกสำเนาไว้เฉพาะในเครื่องนี้',
        }));
        showToast('⚠️ โคลนไว้ในเครื่องนี้เท่านั้น (ยังไม่ได้เชื่อมต่อ Firebase)');
        return;
      }
      try {
        await set(ref(db, `quizQuestions/${cloned.id}`), cloned);
        showToast('📋 โคลนและบันทึกขึ้น Firebase เรียบร้อยแล้ว!');
      } catch (err) {
        const reason = formatFirebaseError(err);
        const nextUnsynced = Array.from(new Set([...readUnsyncedQuizIds(), cloned.id]));
        writeUnsyncedQuizIds(nextUnsynced);
        setQuizLoadDiagnostics((prev) => ({
          ...prev,
          unsyncedIds: nextUnsynced,
          syncError: `บันทึกสำเนาขึ้น Firebase ไม่สำเร็จ: ${reason}`,
        }));
        showToast(`⚠️ โคลนไว้ในเครื่องชั่วคราว — Firebase ปฏิเสธ: ${reason}`);
      }
    },
    [currentUser, showToast]
  );

  const adminDeleteQuizQuestion = useCallback(
    async (id: string) => {
      if (!isVerifiedVoteAdmin(currentUser)) return;
      setQuizQuestions((prev) => {
        const next = prev.filter((q) => q.id !== id);
        try {
          localStorage.setItem(STORAGE_KEYS.quizQuestions, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      const nextUnsynced = readUnsyncedQuizIds().filter((u) => u !== id);
      writeUnsyncedQuizIds(nextUnsynced);
      setQuizLoadDiagnostics((prev) => ({ ...prev, unsyncedIds: nextUnsynced }));
      if (db && isSafeDbKey(id)) {
        try {
          await remove(ref(db, `quizQuestions/${id}`));
        } catch (err) {
          showToast(`⚠️ ลบออกจาก Firebase ไม่สำเร็จ: ${formatFirebaseError(err)}`);
          return;
        }
      }
      showToast('ลบโจทย์เรียบร้อยแล้ว');
    },
    [currentUser, showToast]
  );

  const claimQuizCrystalReward = useCallback(
    async (params: {
      difficulty: QuizDifficulty;
      challengeMode?: QuizChallengeMode;
      correctCount: number;
      totalQuestions: number;
      finishedAllOrOutOfLives: boolean;
      totalScore: number;
      isDailyFirstClear?: boolean;
      isTestMode?: boolean;
    }): Promise<QuizCrystalRewardResult> => {
      const today = getBangkokDateStr(0);
      const isNewDay = myUserRecord.quizCrystalDate !== today;
      const farmedBefore = isNewDay ? 0 : Math.max(0, Number(myUserRecord.quizCrystalToday) || 0);
      const reward = calculateQuizCrystalReward({
        difficulty: params.difficulty,
        challengeMode: params.challengeMode,
        correctCount: params.correctCount,
        totalQuestions: params.totalQuestions,
        finishedAllOrOutOfLives: params.finishedAllOrOutOfLives,
        farmedToday: farmedBefore,
        isDailyFirstClear: params.isDailyFirstClear,
        isGuest: !currentUser,
        isTestMode: params.isTestMode,
      });
      if (!currentUser || !db || params.isTestMode) {
        return reward;
      }
      const updates: Record<string, unknown> = {};
      if (reward.finalEarned > 0) {
        updates[`users/${currentUser.id}/pawPoints`] = increment(reward.finalEarned);
        updates[`users/${currentUser.id}/quizCrystalDate`] = today;
        updates[`users/${currentUser.id}/quizCrystalToday`] = isNewDay
          ? reward.finalEarned
          : increment(reward.finalEarned);
      }
      const clampedScore = Math.max(
        0,
        Math.min(500000, Math.round(Number(params.totalScore) || 0))
      );
      if (clampedScore > (Number(myUserRecord.quizBestScore) || 0)) {
        updates[`users/${currentUser.id}/quizBestScore`] = clampedScore;
      }
      if (Object.keys(updates).length > 0) {
        try {
          await update(ref(db), updates);
        } catch {
          // Non-fatal fallback; summary still displays computed reward
        }
      }
      return reward;
    },
    [currentUser, myUserRecord.quizBestScore, myUserRecord.quizCrystalDate, myUserRecord.quizCrystalToday]
  );

  const submitQuizScore = useCallback(
    async (entry: Omit<QuizLeaderboardEntry, 'id' | 'ts'>) => {
      const safeQuestions = Math.max(1, Math.min(200, Math.floor(Number(entry.totalQuestions) || 1)));
      const safeCorrect = Math.max(0, Math.min(safeQuestions, Math.floor(Number(entry.correctCount) || 0)));
      const maxPlausibleScore = Math.min(500000, safeQuestions * 450 + 800);
      const safeScore = Math.max(0, Math.min(maxPlausibleScore, Math.round(Number(entry.totalScore) || 0)));
      if (safeScore <= 0 || safeCorrect <= 0) {
        showToast(
          lt(
            'ต้องตอบถูกอย่างน้อย 1 ข้อเพื่อบันทึกสถิติลงตารางคะแนนครับ',
            'Answer at least 1 question correctly to post to the leaderboard.',
            'ランキング登録には1問以上の正解が必要です。'
          )
        );
        return;
      }
      const safeUid = currentUser ? currentUser.id : 'guest';
      const safeEntry: QuizLeaderboardEntry = {
        id: `qlb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        uid: safeUid,
        name: String(entry.name || currentUser?.name || 'ผู้เล่น BGT').trim().slice(0, 60) || 'ผู้เล่น BGT',
        avatar: sanitizeSafeImageSrc(entry.avatar),
        difficulty: entry.difficulty,
        ...(entry.challengeMode ? { challengeMode: entry.challengeMode } : {}),
        totalScore: safeScore,
        totalTimeSec: Math.max(0, Number(Number(entry.totalTimeSec || 0).toFixed(1))),
        correctCount: safeCorrect,
        totalQuestions: safeQuestions,
        ...(entry.maxStreak ? { maxStreak: Math.max(0, Math.floor(Number(entry.maxStreak) || 0)) } : {}),
        ts: Date.now(),
      };
      setQuizLeaderboard((prev) => {
        const next = sortQuizLeaderboard([safeEntry, ...prev]).slice(0, 100);
        try {
          localStorage.setItem(STORAGE_KEYS.quizLeaderboard, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      let syncedRemote = false;
      let syncErrMsg = '';
      if (db && currentUser && auth?.currentUser) {
        try {
          await set(ref(db, `quizLeaderboard/${safeEntry.id}`), stripUndefinedDeep(safeEntry));
          syncedRemote = true;
        } catch (err) {
          syncErrMsg = formatFirebaseError(err);
        }
      }
      if (syncedRemote || !db) {
        showToast(
          lt(
            `🏆 บันทึกคะแนน ${safeEntry.totalScore.toLocaleString()} แต้มลงตารางอันดับแล้ว!`,
            `🏆 Saved ${safeEntry.totalScore.toLocaleString()} pts to the leaderboard!`,
            `🏆 ${safeEntry.totalScore.toLocaleString()} 点をランキングに保存しました！`
          )
        );
      } else if (!currentUser) {
        showToast(
          lt(
            `🏆 บันทึกคะแนน ${safeEntry.totalScore.toLocaleString()} แต้มในเครื่องนี้แล้ว (เข้าสู่ระบบเพื่อขึ้นตารางอันดับออนไลน์)`,
            `🏆 Saved ${safeEntry.totalScore.toLocaleString()} pts locally (sign in to join the online leaderboard).`,
            `🏆 ${safeEntry.totalScore.toLocaleString()} 点をこの端末に保存しました（オンライン登録はログインが必要）。`
          )
        );
      } else if (!auth?.currentUser) {
        showToast(
          lt(
            `🏆 บันทึกคะแนน ${safeEntry.totalScore.toLocaleString()} แต้มในเครื่องแล้ว (บัญชีนี้ยังไม่เชื่อมต่อ Firebase Auth)`,
            `🏆 Saved ${safeEntry.totalScore.toLocaleString()} pts locally (Firebase Auth is not linked for online sync).`,
            `🏆 ${safeEntry.totalScore.toLocaleString()} 点を端末に保存しました（オンライン同期にはFirebase認証連携が必要）。`
          )
        );
      } else {
        showToast(
          lt(
            `🏆 บันทึกคะแนน ${safeEntry.totalScore.toLocaleString()} แต้มในเครื่องแล้ว (ซิงก์ Firebase ไม่สำเร็จ: ${syncErrMsg})`,
            `🏆 Saved ${safeEntry.totalScore.toLocaleString()} pts locally (cloud sync failed: ${syncErrMsg}).`,
            `🏆 ${safeEntry.totalScore.toLocaleString()} 点を端末に保存しました（同期失敗: ${syncErrMsg}）。`
          )
        );
      }
    },
    [currentUser, lt, showToast]
  );

  const submitQuizReport = useCallback(
    async (report: Omit<QuizReportItem, 'id' | 'ts'>) => {
      if (!currentUser) {
        setLoginInfoMsg(
          lt(
            '🔐 กรุณาเข้าสู่ระบบก่อนส่งรายงานปัญหาโจทย์ให้แอดมินครับ',
            '🔐 Please sign in before reporting a question issue to admins.',
            '🔐 問題の報告を送信するには先にログインしてください。'
          )
        );
        return false;
      }
      const clean = sanitizeQuizReport(report);
      if (!clean) {
        showToast(
          lt(
            '⚠️ ไม่สามารถส่งรายงานปัญหาได้ ข้อมูลโจทย์ไม่ครบ',
            '⚠️ Could not submit report: missing question details.',
            '⚠️ 問題情報が不足しているため報告を送信できませんでした。'
          )
        );
        return false;
      }
      setQuizReports((prev) => {
        const next = [clean, ...prev].slice(0, 100);
        try {
          localStorage.setItem(STORAGE_KEYS.quizReports, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      if (db && auth?.currentUser) {
        try {
          await set(ref(db, `quizReports/${clean.id}`), stripUndefinedDeep(clean));
        } catch (err) {
          showToast(
            lt(
              `📨 บันทึกรายงานไว้ในเครื่องแล้ว (ส่งขึ้น Firebase ไม่สำเร็จ: ${formatFirebaseError(err)})`,
              `📨 Report saved locally (cloud send failed: ${formatFirebaseError(err)}).`,
              `📨 報告を端末に保存しました（送信失敗: ${formatFirebaseError(err)}）。`
            )
          );
          return true;
        }
      } else if (db && !auth?.currentUser) {
        showToast(
          lt(
            '📨 บันทึกรายงานไว้ในเครื่องแล้ว (กรุณาเชื่อมต่อ Firebase Auth เพื่อให้ส่งถึงแอดมินออนไลน์)',
            '📨 Report saved locally (link Firebase Auth to forward it to admins online).',
            '📨 報告を端末に保存しました（管理者へオンライン送信するにはFirebase認証連携が必要です）。'
          )
        );
        return true;
      }
      showToast(
        lt(
          '📨 ส่งรายงานปัญหาโจทย์ให้แอดมินเรียบร้อยแล้ว ขอบคุณครับ!',
          '📨 Issue report sent to admins. Thank you!',
          '📨 管理者へ問題の報告を送信しました。ありがとうございます！'
        )
      );
      return true;
    },
    [currentUser, lt, showToast]
  );

  const adminDismissQuizReport = useCallback(
    async (id: string) => {
      if (!isVerifiedVoteAdmin(currentUser)) return;
      setQuizReports((prev) => {
        const next = prev.filter((r) => r.id !== id);
        try {
          localStorage.setItem(STORAGE_KEYS.quizReports, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      if (db && isSafeDbKey(id)) {
        try {
          await remove(ref(db, `quizReports/${id}`));
        } catch (err) {
          showToast(`⚠️ ลบรายงานในเครื่องแล้ว แต่ลบจาก Firebase ไม่สำเร็จ: ${formatFirebaseError(err)}`);
          return;
        }
      }
      showToast('✅ จัดการลบรายงานปัญหาเรียบร้อยแล้ว');
    },
    [currentUser, showToast]
  );

  const adminClearQuizReports = useCallback(async () => {
    if (!isVerifiedVoteAdmin(currentUser)) return;
    setQuizReports([]);
    try {
      localStorage.setItem(STORAGE_KEYS.quizReports, JSON.stringify([]));
    } catch {
      // ignore
    }
    if (db) {
      try {
        await remove(ref(db, 'quizReports'));
      } catch (err) {
        showToast(`⚠️ ล้างในเครื่องแล้ว แต่ล้างบน Firebase ไม่สำเร็จ: ${formatFirebaseError(err)}`);
        return;
      }
    }
    showToast('✅ ล้างกล่องรายงานปัญหาทั้งหมดแล้ว');
  }, [currentUser, showToast]);

  const markDailyQuizCompleted = useCallback((dateKey?: string) => {
    const key = dateKey || getBangkokDateKey();
    setDailyQuizDoneDate(key);
    try {
      localStorage.setItem(STORAGE_KEYS.quizDailyDone, key);
    } catch {
      // ignore
    }
  }, []);

  const adminSaveProject = useCallback(
    async (proj: Partial<TranslationProject> & { id?: string }): Promise<boolean> => {
      if (!isVerifiedVoteAdmin(currentUser)) return false;
      if (!db) {
        showToast('⚠️ ยังไม่ได้เชื่อมต่อ Firebase');
        return false;
      }
      const targetId = proj.id || `proj_${Date.now()}`;
      if (!isSafeDbKey(targetId)) {
        showToast('⚠️ รหัสโปรเจกต์ไม่ถูกต้อง');
        return false;
      }
      const payload = stripUndefinedDeep({
        title: String(proj.title || 'โปรเจกต์ใหม่').trim().slice(0, 120),
        status: proj.status || 'translating',
        progress: Math.min(100, Math.max(0, Number(proj.progress) || 0)),
        cover: sanitizeSafeImageSrc(proj.cover),
        url: sanitizeSafeHref(proj.url),
        devName: String(proj.devName || '').trim().slice(0, 80),
        pinned: Boolean(proj.pinned),
        note: String(proj.note || '').trim().slice(0, 500),
        genre: String(proj.genre || 'VN').trim().slice(0, 20),
        updatedAt: Date.now(),
      });
      try {
        await update(ref(db, `translation_projects/${targetId}`), payload);
        showToast('บันทึกโปรเจกต์เรียบร้อยแล้ว');
        return true;
      } catch (err) {
        showToast(`⚠️ บันทึกโปรเจกต์ไม่สำเร็จ: ${formatFirebaseError(err)}`);
        return false;
      }
    },
    [currentUser, showToast]
  );

  const adminDeleteProject = useCallback(
    async (id: string) => {
      if (!isVerifiedVoteAdmin(currentUser) || !db || !isSafeDbKey(id)) return;
      try {
        await remove(ref(db, `translation_projects/${id}`));
        showToast('ลบโปรเจกต์เรียบร้อยแล้ว');
      } catch (err) {
        showToast(`⚠️ ลบโปรเจกต์ไม่สำเร็จ: ${formatFirebaseError(err)}`);
      }
    },
    [currentUser, showToast]
  );

  const adminSaveDeveloper = useCallback(
    async (dev: Partial<DeveloperItem> & { id?: string }): Promise<boolean> => {
      if (!isVerifiedVoteAdmin(currentUser)) return false;
      if (!db) {
        showToast('⚠️ ยังไม่ได้เชื่อมต่อ Firebase');
        return false;
      }
      const targetId = dev.id || `dev_${Date.now()}`;
      if (!isSafeDbKey(targetId)) {
        showToast('⚠️ รหัสผู้พัฒนาไม่ถูกต้อง');
        return false;
      }
      const payload = stripUndefinedDeep({
        name: String(dev.name || 'ผู้พัฒนาใหม่').trim().slice(0, 80),
        role: String(dev.role || 'Original Creator').trim().slice(0, 60),
        bio: String(dev.bio || '').trim().slice(0, 300),
        avatar: sanitizeSafeImageSrc(dev.avatar),
        banner: sanitizeSafeImageSrc(dev.banner),
        url: sanitizeSafeHref(dev.url),
        xUrl: sanitizeSafeHref(dev.xUrl),
      });
      try {
        await update(ref(db, `developers/${targetId}`), payload);
        showToast('บันทึกข้อมูลผู้พัฒนาเรียบร้อยแล้ว');
        return true;
      } catch (err) {
        showToast(`⚠️ บันทึกข้อมูลผู้พัฒนาไม่สำเร็จ: ${formatFirebaseError(err)}`);
        return false;
      }
    },
    [currentUser, showToast]
  );

  const adminDeleteDeveloper = useCallback(
    async (id: string) => {
      if (!isVerifiedVoteAdmin(currentUser) || !db || !isSafeDbKey(id)) return;
      try {
        await remove(ref(db, `developers/${id}`));
        showToast('ลบข้อมูลผู้พัฒนาเรียบร้อยแล้ว');
      } catch (err) {
        showToast(`⚠️ ลบข้อมูลผู้พัฒนาไม่สำเร็จ: ${formatFirebaseError(err)}`);
      }
    },
    [currentUser, showToast]
  );

  const adminAddWish = useCallback(
    async (wish: { title: string; url?: string; hostLabel?: string; cover?: string; note?: string; genre?: string }): Promise<boolean> => {
      if (!currentUser) {
        setLoginInfoMsg(
          lt(
            '🔐 กรุณาเข้าสู่ระบบก่อนเสนอชื่อเกมนะครับ',
            '🔐 Please sign in before requesting a game.',
            '🔐 ゲームをリクエストするには先にログインしてください。'
          )
        );
        return false;
      }
      if (!db) {
        showToast('⚠️ ยังไม่ได้เชื่อมต่อ Firebase');
        return false;
      }
      const safeTitle = String(wish.title || '').trim().slice(0, 120);
      if (!safeTitle) {
        showToast('⚠️ กรุณากรอกชื่อเกมก่อนครับ');
        return false;
      }
      const payload = stripUndefinedDeep({
        title: safeTitle,
        url: sanitizeSafeHref(wish.url),
        hostLabel: String(wish.hostLabel || '').trim().slice(0, 40),
        cover: sanitizeSafeImageSrc(wish.cover, 400_000),
        note: String(wish.note || '').trim().slice(0, 400),
        genre: String(wish.genre || 'VN').trim().slice(0, 20),
        votes: 1,
        byUid: currentUser.id,
        byName: (myUserRecord.customName || currentUser.name).slice(0, 40),
        createdAt: Date.now(),
      });
      try {
        const newRef = push(ref(db, 'game_requests'));
        await set(newRef, payload);
        unlockAchievement('wish_maker');
        audioEngine.playCoin();
        showToast('✨ ส่งคำขอเกมขึ้น Wish Board เรียบร้อยแล้ว!');
        return true;
      } catch (err) {
        showToast(`⚠️ ส่งคำขอเกมไม่สำเร็จ: ${formatFirebaseError(err)}`);
        return false;
      }
    },
    [currentUser, myUserRecord.customName, showToast, unlockAchievement]
  );

  const voteWish = useCallback(
    async (wishId: string) => {
      if (!currentUser) {
        setLoginInfoMsg(
          lt(
            '🔐 กรุณาเข้าสู่ระบบก่อนโหวตเกมนะครับ',
            '🔐 Please sign in before voting on a game.',
            '🔐 ゲームに投票するには先にログインしてください。'
          )
        );
        return false;
      }
      if (!isSafeDbKey(wishId)) return false;
      const nextVotesToday = myEco.votesToday + 1;
      const cost =
        myEco.votesToday < 5 ? 50 : myEco.votesToday < 10 ? 100 : myEco.votesToday < 15 ? 250 : 500;
      const today = getBangkokDateStr(0);
      const isNewDay = myUserRecord.ecoDate !== today;
      const ok = await spendPoints(cost, {
        [`game_requests/${wishId}/votes`]: increment(1),
        [`users/${currentUser.id}/votePoints`]: increment(cost),
        [`users/${currentUser.id}/ecoDate`]: today,
        [`users/${currentUser.id}/ecoVotesToday`]: isNewDay ? 1 : increment(1),
      });
      if (ok) {
        audioEngine.playCoin();
        unlockAchievement('first_vote');
        if (nextVotesToday >= 6) unlockAchievement('over_quota_vote');
        showToast(`🔥 โหวตดันเกมสำเร็จ! (-${cost} ${POINT_UNIT})`);
      }
      return ok;
    },
    [currentUser, myEco.votesToday, myUserRecord.ecoDate, showToast, spendPoints, unlockAchievement]
  );

  const sendDevHeart = useCallback(
    async (devId: string) => {
      if (!currentUser) {
        setLoginInfoMsg(
          lt(
            '🔐 กรุณาเข้าสู่ระบบก่อนส่งหัวใจให้ผู้พัฒนานะครับ',
            '🔐 Please sign in before sending a heart to a creator.',
            '🔐 開発者にハートを送るには先にログインしてください。'
          )
        );
        return false;
      }
      if (!isSafeDbKey(devId)) return false;
      const ok = await spendPoints(25, {
        [`developers/${devId}/hearts`]: increment(1),
        [`users/${currentUser.id}/devHeartsGiven`]: increment(1),
      });
      if (ok) {
        audioEngine.playHeartPop(2);
        unlockAchievement('dev_supporter');
        showToast('💖 ส่งกำลังใจให้ผู้พัฒนาสำเร็จ! (-25 💠)');
      }
      return ok;
    },
    [currentUser, lt, showToast, spendPoints, unlockAchievement]
  );

  const addDevComment = useCallback(
    async (devId: string, text: string) => {
      if (!currentUser) {
        setLoginInfoMsg(
          lt(
            '🔐 กรุณาเข้าสู่ระบบก่อนคอมเมนต์นะครับ',
            '🔐 Please sign in before posting a comment.',
            '🔐 コメントを投稿するには先にログインしてください。'
          )
        );
        return false;
      }
      if (!isSafeDbKey(devId)) return false;
      if (hasBannedText(text)) {
        showToast('⚠️ พบคำไม่เหมาะสม กรุณาใช้ถ้อยคำสุภาพนะครับ');
        return false;
      }
      if (!db) return false;
      const cleanText = text.trim().slice(0, 300);
      if (!cleanText) return false;
      try {
        const cRef = push(ref(db, `developers/${devId}/comments`));
        const today = getBangkokDateStr(0);
        const isNewDay = myUserRecord.ecoDate !== today;
        const isFirstToday = !myEco.commentBonusToday;
        const updates: Record<string, unknown> = {
          [`developers/${devId}/comments/${cRef.key}`]: {
            uid: currentUser.id,
            name: (myUserRecord.customName || currentUser.name).slice(0, 40),
            avatar: sanitizeSafeImageSrc(myUserRecord.customAvatar || currentUser.avatar),
            text: cleanText,
            ts: Date.now(),
          },
        };
        if (isFirstToday) {
          updates[`users/${currentUser.id}/pawPoints`] = increment(100);
          updates[`users/${currentUser.id}/ecoDate`] = today;
          updates[`users/${currentUser.id}/ecoCommentBonus`] = true;
          if (isNewDay) {
            updates[`users/${currentUser.id}/ecoVotesToday`] = 0;
          }
        }
        await update(ref(db), updates);
        unlockAchievement('dev_supporter');
        audioEngine.playCoin();
        showToast(
          isFirstToday
            ? '💬 ส่งคอมเมนต์สำเร็จ! รับโบนัสแรกของวัน +100 💠'
            : '💬 ส่งคอมเมนต์ให้กำลังใจเรียบร้อย!'
        );
        return true;
      } catch (err) {
        showToast(`⚠️ ส่งคอมเมนต์ไม่สำเร็จ: ${formatFirebaseError(err)}`);
        return false;
      }
    },
    [currentUser, myEco.commentBonusToday, myUserRecord.customAvatar, myUserRecord.customName, myUserRecord.ecoDate, showToast, unlockAchievement]
  );

  const submitSlip = useCallback(
    async (amount: number, note: string, imageData: string) => {
      if (!currentUser || !db) {
        setLoginInfoMsg(
          lt(
            '🔐 กรุณาเข้าสู่ระบบก่อนแนบสลิปนะครับ',
            '🔐 Please sign in before uploading a donation slip.',
            '🔐 明細を添付するには先にログインしてください。'
          )
        );
        return false;
      }
      const safeImg = sanitizeSafeImageSrc(imageData, 400_000);
      if (!safeImg || !safeImg.startsWith('data:image/')) {
        showToast('⚠️ รูปสลิปไม่ถูกต้อง รองรับเฉพาะ JPG/PNG/WebP');
        return false;
      }
      const safeAmt = Math.min(1_000_000, Math.max(1, Math.floor(Number(amount) || 0)));
      try {
        const sRef = push(ref(db, 'donate_slips'));
        await set(sRef, {
          uid: currentUser.id,
          name: (myUserRecord.customName || currentUser.name).slice(0, 40),
          amount: safeAmt,
          note: note.trim().slice(0, 200),
          imageData: safeImg,
          status: 'pending',
          createdAt: Date.now(),
        });
        audioEngine.playCoin();
        showToast('✅ ส่งสลิปสำเร็จ! รอแอดมินตรวจสอบและอัปยศให้นะครับ 🎁');
        return true;
      } catch (err) {
        showToast(`⚠️ ส่งสลิปไม่สำเร็จ: ${formatFirebaseError(err)}`);
        return false;
      }
    },
    [currentUser, myUserRecord.customName, showToast]
  );

  const roundCfg = getHorrorRoundConfig(curseCount || 1);
  const topApologyTarget = getTopApologyRequirement(curseCount || 1);

  const value: AppContextValue = {
    page,
    setPage,
    copyCurrentPageLink,
    darkMode,
    toggleDarkMode: () => setDarkMode((d) => !d),
    xmasThemeEnabled,
    toggleXmasTheme: () => setXmasThemeEnabled((v) => !v),
    siteLang,
    setSiteLang: (lang) => {
      if (isValidSiteLang(lang)) setSiteLangState(lang);
    },
    toggleSiteLang: () => setSiteLangState((l) => nextSiteLang(l)),
    genkiFx,
    toggleGenkiFx: () => setGenkiFx((v) => !v),
    soundOn,
    toggleSound: () => setSoundOn((v) => !v),
    bgmEnabled,
    bgmTrackId,
    bgmVolume,
    bgmStatus,
    toggleBgm,
    selectBgmTrack,
    setBgmVolume: (vol) => setBgmVolumeState(Math.min(1, Math.max(0, vol))),

    loginGateOpen,
    dismissLoginGate: () => {
      audioEngine.playClick();
      setLoginGateOpen(false);
    },
    openLoginGate: () => {
      audioEngine.playClick();
      setLoginGateOpen(true);
    },
    loginInfoMsg,
    loginError,
    clearLoginError: () => setLoginError(null),
    openLoginInfo: (msg) =>
      setLoginInfoMsg(
        msg ||
          lt(
            'กรุณาเข้าสู่ระบบเพื่อบันทึกความคืบหน้าและรับรางวัลผลึก BGT',
            'Please sign in to save your progress and earn BGT Crystal rewards.',
            '進捗を保存しBGTクリスタルを受け取るにはログインしてください。'
          )
      ),
    closeLoginInfo: () => setLoginInfoMsg(null),

    currentUser,
    authLoading,
    firebaseAdminAuth,
    loginWithDiscord,
    loginWithGoogle,
    loginWithFacebook,
    linkFirebaseAdminWithGoogle,
    unlinkFirebaseAdmin,
    refreshRoles,
    logout,

    globalHearts,
    usersCache,
    itchStats,
    projects,
    wishes,
    developers,
    donateSlips,
    thaiModHub,
    evalGames,
    customEvalGames,
    posts,
    quizQuestions,
    quizLoadDiagnostics,
    quizLeaderboard,
    quizTop3Map,
    myQuizRank,
    quizCrystalToday,
    quizSettings,
    quizReports,
    dailyQuizDoneDate,
    quizTestMode,
    setQuizTestMode,
    lkArchive,
    dbConnected,

    genkiCharge,
    genkiStage,
    myEco,
    myUserRecord,
    effectiveTier,
    clickCheerHeart,
    claimDailyCheckin,
    unlockAchievement,
    claimAchievement,
    togglePinAchievement,
    spendPoints,
    addPoints,
    saveProfileChanges,
    hypeProject,

    isXmasActive,
    xmasBagCount,
    xmasCraftEndAt,
    xmasElfNextAt,
    xmasStats,
    xmasLegacyPerk,
    xmasBusy,
    xmasTodaySent,
    xmasAdventClaimedToday,
    xmasLastReveal,
    clearXmasLastReveal,
    claimXmasAdventGift,
    claimCraftedGift,
    buyXmasUpgrade,
    sendXmasGift,
    openInboxGift,
    openAllInboxGifts,

    editProfileOpen,
    setEditProfileOpen,
    achievementsOpen,
    setAchievementsOpen,
    slipModalOpen,
    setSlipModalOpen,
    wishModalOpen,
    setWishModalOpen,
    adminModalOpen,
    setAdminModalOpen,
    adminModalTab,
    setAdminModalTab,
    adminEditProjectId,
    setAdminEditProjectId,
    adminEditDevId,
    setAdminEditDevId,
    adminEditPostId,
    setAdminEditPostId,
    adminEditQuizId,
    setAdminEditQuizId,
    openAdminEditor,
    hoverUser,
    setHoverUser,
    confirmDialog,
    openConfirm: (cfg) => setConfirmDialog({ ...cfg, open: true }),
    closeConfirm: () => setConfirmDialog(null),
    thankYouModal,
    setThankYouModal,

    isHorrorTriggered,
    horrorReason,
    lowRatingStrikes,
    recordLowRatingStrike,
    resetLowRatingStrikes,
    curseCount,
    horrorEyesClosed,
    horrorEyesTarget: roundCfg.eyes,
    horrorConfessDone,
    topApologyClicks,
    topApologyTarget,
    bottomApologyClicks,
    curseKingWarningOpen,
    curseKingStageOpen,
    triggerHorrorMode,
    recordHorrorEyeClick,
    recordHorrorConfess,
    recordTopApology,
    recordBottomApology,
    forgiveAndResetHorror,
    openCurseKingWarning,
    closeCurseKingWarning,
    startCurseKingRoute,
    finishCurseKingRoute,

    protoCheerTick,
    protoHintMessage,
    pushProtoHint,
    protoCorrupted,
    setProtoCorrupted,
    resetProtoCorruption,

    toasts,
    showToast,

    adminResetProfile,
    adminToggleBanProfile,
    adminApproveSlip,
    adminDeleteSlip,
    adminUpdateDonate,
    adminSaveThaiModHub,
    adminSaveEvalGame,
    adminDeleteEvalGame,
    adminSavePost,
    adminDeletePost,
    adminSaveQuizQuestion,
    adminImportQuizQuestions,
    adminSyncPendingQuizQuestions,
    adminDuplicateQuizQuestion,
    adminSaveQuizSettings,
    adminDeleteQuizQuestion,
    submitQuizScore,
    claimQuizCrystalReward,
    submitQuizReport,
    adminDismissQuizReport,
    adminClearQuizReports,
    markDailyQuizCompleted,
    adminSaveProject,
    adminDeleteProject,
    adminSaveDeveloper,
    adminDeleteDeveloper,
    adminAddWish,
    voteWish,
    sendDevHeart,
    addDevComment,
    submitSlip,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
