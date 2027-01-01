import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { get, onValue, ref, update, set, remove, push, increment } from 'firebase/database';
import { onAuthStateChanged } from 'firebase/auth';
import {
  DEFAULT_THAI_MOD_HUB,
  GAMES_LIST,
  PROFILE_BG_PRESETS,
  ROLE_TIERS,
  STORAGE_KEYS,
  XMAS_END_MS,
  XMAS_START_MS,
} from '../lib/constants';
import {
  clearDiscordToken,
  consumeDiscordAuthCallback,
  consumeFirebaseRedirectResult,
  extractDiscordErrorFromQuery,
  formatDiscordServerErrorTH,
  formatFirebaseAuthErrorTH,
  hasDiscordAuthCallbackFlag,
  linkGoogleForFirebaseSync,
  probeDiscordAuthAvailable,
  refreshDiscordSessionFromServer,
  signInWithFacebookBGT,
  signInWithGoogleBGT,
  signOutAll,
  startDiscordOAuth,
  unlinkFirebaseAuthOnly,
  type FirebaseLinkedAdmin,
} from '../lib/auth';
import { audioEngine, type BgmStatus } from '../lib/audio';
import { resolvePostCategory, sortCommunityPosts } from '../lib/communityPosts';
import {
  buildSupporterPayload,
  calculateSupporterTierFromAmount,
  generateSupporterId,
  registerSupporterInCache,
  resolveSupporterTier,
  type SupporterTierId,
} from '../lib/supporters';
import { auth, db } from '../lib/firebase';
import { sanitizeExternalImageUrl } from '../lib/imageUpload';
import {
  detectIsInThaiModHubApp,
  fetchThaiModHubCatalog,
  fetchThaiModHubVersion,
  type ThaiModHubGame,
  type ThaiModHubVersionInfo,
} from '../lib/thaiModHubCatalog';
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
  DAILY_SUPPORT_QUOTA_LIMIT,
  getBangkokDateStr,
  getDailyQuotaState,
  getEffectiveRoleTier,
  getCommunityRank,
  getHorrorRoundConfig,
  XMAS_EVENT_CONFIG,
  getTopApologyRequirement,
  getWorkshopStats,
  getXmasLegacyPerk,
  hasBannedText,
  isDecorationUnlocked,
  isSafeDbKey,
  isTitleUnlockedForRank,
  isVerifiedVoteAdmin,
  parsePageFromHash,
  rollGiftQuality,
  sanitizeSafeHref,
  sanitizeSafeImageSrc,
  sanitizeThaiModHubConfig,
} from '../lib/rules';
import { CURSED_TITLES } from '../lib/constants';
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
  loginWithDiscord: () => Promise<void>;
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
  discordRequestVotes: Record<string, number>;
  dailyQuotaLimit: number;
  dailyQuotaUsed: number;
  dailyQuotaRemaining: number;
  developers: DeveloperItem[];
  donateSlips: DonateSlip[];
  thaiModHub: ThaiModHubConfig;
  catalogGames: ThaiModHubGame[];
  catalogLoading: boolean;
  catalogError: string | null;
  catalogStale: boolean;
  catalogUpdatedAt: number | null;
  refreshCatalog: (force?: boolean) => Promise<void>;
  hubVersionInfo: ThaiModHubVersionInfo | null;
  hubVersionLoading: boolean;
  refreshHubVersion: (force?: boolean) => Promise<ThaiModHubVersionInfo | null>;
  isInThaiModHubApp: boolean;
  evalGames: EvalGame[];
  customEvalGames: EvalGame[];
  posts: CommunityPost[];
  quizQuestions: QuizQuestion[];
  quizLoadDiagnostics: QuizLoadDiagnostics;
  quizLeaderboard: QuizLeaderboardEntry[];
  quizCrystalToday: number;
  quizSettings: QuizSettings;
  quizReports: QuizReportItem[];
  dailyQuizDoneDate: string;
  quizTestMode: boolean;
  setQuizTestMode: (v: boolean) => void;
  lkArchive: { id: string; name: string; avatar?: string; score: number }[];
  dbConnected: boolean;

  // Profile & Hearts
  myUserRecord: UserRecord;
  effectiveTier: number;
  clickCheerHeart: () => void;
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
  dismissToast: (id: number) => void;

  // Admin helpers
  adminResetProfile: (uid: string) => Promise<void>;
  adminToggleBanProfile: (uid: string) => Promise<void>;
  adminSetUserRoleTier: (uid: string, tier: 0 | 1 | 99) => Promise<boolean>;
  adminApproveSlip: (
    slip: DonateSlip,
    overrides?: {
      name?: string;
      amount?: number;
      tier?: SupporterTierId;
      note?: string;
      hideAmount?: boolean;
    }
  ) => Promise<boolean>;
  adminRejectSlip: (slip: DonateSlip) => Promise<boolean>;
  adminDeleteSlip: (slip: DonateSlip) => Promise<void>;
  adminUpdateDonate: (uid: string, amount: number, mode: 'add' | 'set') => Promise<void>;
  adminSaveThaiModHub: (cfg: Partial<ThaiModHubConfig>) => Promise<boolean>;
  adminSaveEvalGame: (game: { id?: string; name: string; tag: 'VN' | 'RPG'; img: string; hidden?: boolean }) => Promise<boolean>;
  adminDeleteEvalGame: (id: string) => Promise<boolean>;
  adminSavePost: (post: Partial<CommunityPost> & { id?: string; bumpToNow?: boolean }) => Promise<boolean>;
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
  adminToggleHideProject: (id: string) => Promise<boolean>;
  adminDeleteProject: (id: string) => Promise<void>;
  adminSaveDeveloper: (dev: Partial<DeveloperItem> & { id?: string }) => Promise<boolean>;
  adminDeleteDeveloper: (id: string) => Promise<void>;
  adminAddWish: (wish: { title: string; url?: string; hostLabel?: string; cover?: string; note?: string; genre?: string }) => Promise<boolean>;
  adminDeleteWish: (id: string) => Promise<void>;
  voteWish: (wishId: string) => Promise<boolean>;
  voteDiscordRequest: (threadId: string, title: string) => Promise<boolean>;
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
  const [xmasThemeEnabled, setXmasThemeEnabled] = useState<boolean>(false);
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
  const [soundOn, setSoundOn] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.genkiSfx) !== '0';
    } catch {
      return true;
    }
  });
  const [bgmTrackId, setBgmTrackId] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.bgmTrack);
      if (!saved || saved === 'default') return '';
      const valid = audioEngine.getVisibleTracks().some((t) => t.id === saved && Boolean(t.src));
      return valid ? saved : '';
    } catch {
      return '';
    }
  });
  const [bgmEnabled, setBgmEnabled] = useState<boolean>(() => {
    try {
      if (localStorage.getItem(STORAGE_KEYS.bgmEnabled) !== '1') return false;
      const saved = localStorage.getItem(STORAGE_KEYS.bgmTrack);
      if (!saved || saved === 'default') return false;
      return audioEngine.getVisibleTracks().some((t) => t.id === saved && Boolean(t.src));
    } catch {
      return false;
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
  const loginGateOpenRef = useRef<boolean>(loginGateOpen);
  loginGateOpenRef.current = loginGateOpen;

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
  const [discordRequestVotes, setDiscordRequestVotes] = useState<Record<string, number>>({});
  const [developers, setDevelopers] = useState<DeveloperItem[]>([]);
  const [donateSlips, setDonateSlips] = useState<DonateSlip[]>([]);
  const [thaiModHub, setThaiModHub] = useState<ThaiModHubConfig>({ ...DEFAULT_THAI_MOD_HUB });
  const [catalogGames, setCatalogGames] = useState<ThaiModHubGame[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [catalogStale, setCatalogStale] = useState(false);
  const [catalogUpdatedAt, setCatalogUpdatedAt] = useState<number | null>(null);
  const [hubVersionInfo, setHubVersionInfo] = useState<ThaiModHubVersionInfo | null>(null);
  const [hubVersionLoading, setHubVersionLoading] = useState(false);
  const isInThaiModHubApp = useMemo(() => detectIsInThaiModHubApp(), []);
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

  // Batched heart clicks (accumulated client-side before sending to Firebase)
  const pendingHeartsRef = useRef(0);
  const heartFlushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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
    const clean = String(message || '').trim();
    if (!clean) return;
    setToasts((prev) => {
      if (prev.some((t) => t.message === clean)) return prev;
      const id = toastIdRef.current++;
      setTimeout(() => {
        setToasts((curr) => curr.filter((t) => t.id !== id));
      }, 3200);
      return [...prev.slice(-2), { id, message: clean }];
    });
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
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
      if (!isVerifiedVoteAdmin(currentUser)) {
        showToast('⛔ เฉพาะแอดมินเท่านั้นที่สามารถเข้าถึงหน้าจัดการได้');
        return;
      }
      setAdminModalTab(tab);
      setAdminEditProjectId(tab === 'projects' ? editId : null);
      setAdminEditDevId(tab === 'devs' ? editId : null);
      setAdminEditPostId(tab === 'posts' ? editId : null);
      setAdminEditQuizId(tab === 'quiz' ? editId : null);
      setAdminModalOpen(true);
    },
    [currentUser, showToast]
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
    document.body.classList.remove('xmas-mode');
    try {
      localStorage.setItem(STORAGE_KEYS.xmasTheme, '0');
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
    const visibleTracks = audioEngine.getVisibleTracks();
    const activeTrack = visibleTracks.find((t) => t.id === bgmTrackId && Boolean(t.src));
    if (bgmEnabled && activeTrack && !isHorrorTriggered && page !== 'quiz') {
      audioEngine.playBgm(activeTrack.id);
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

  // Sync user to Firebase RTDB on login
  const syncUserToFirebase = useCallback(async (u: CurrentUser) => {
    if (!db || !isSafeDbKey(u.id)) return;
    try {
      await update(ref(db), {
        [`users/${u.id}/name`]: String(u.name || '').slice(0, 80),
        [`users/${u.id}/avatar`]: sanitizeExternalImageUrl(u.avatar),
        [`users/${u.id}/provider`]: u.provider,
        [`users/${u.id}/lastSeen`]: Date.now(),
      });
    } catch (err) {
      console.warn('[BGT] Failed to sync user profile:', err);
    }
    if (u.provider === 'discord') {
      try {
        await update(ref(db), {
          [`users/${u.id}/roleTier`]: u.roleTier,
        });
        if (u.isVoteAdmin) {
          await update(ref(db), {
            [`users/${u.id}/roles`]: u.roles || [],
          });
        }
      } catch {
        // Non-blocking: server-verified claims remain authoritative for rules
      }
    }
  }, []);

  // Restore Auth Session (Discord Custom Token callback / server refresh / legacy token / Firebase Google or Facebook)
  useEffect(() => {
    let active = true;
    let discordBooting = true;
    const initAuth = async () => {
      const discordErr = extractDiscordErrorFromQuery();
      if (discordErr && active) {
        const msg = formatDiscordServerErrorTH(discordErr);
        setLoginError(msg);
        if (!loginGateOpenRef.current) showToast(`⚠️ ${msg}`);
      }

      // 1) Returning from Cloudflare Pages Function Discord OAuth callback (?discord_auth=1)
      if (hasDiscordAuthCallbackFlag()) {
        try {
          const discordUser = await consumeDiscordAuthCallback();
          if (active && discordUser) {
            setCurrentUser(discordUser);
            setLoginGateOpen(false);
            setLoginError(null);
            await syncUserToFirebase(discordUser);
            showToast(`ยินดีต้อนรับ ${discordUser.name} (Discord) 🦊`);
            discordBooting = false;
            setAuthLoading(false);
            return;
          }
        } catch (err) {
          if (active) {
            const msg = formatFirebaseAuthErrorTH(err, 'Discord');
            setLoginError(msg);
            if (!loginGateOpenRef.current) showToast(`⚠️ ${msg}`);
          }
        }
      }

      // 2) Restore verified Discord session from encrypted HttpOnly cookie (Cloudflare Pages Function)
      const serverSession = await refreshDiscordSessionFromServer();
      if (active && serverSession.user) {
        setCurrentUser(serverSession.user);
        setLoginGateOpen(false);
        setLoginError(null);
        await syncUserToFirebase(serverSession.user);
        discordBooting = false;
        setAuthLoading(false);
        return;
      }

      // Scrub any legacy Discord implicit-flow token saved by older versions
      clearDiscordToken();
      discordBooting = false;

      // 3) Complete Google/Facebook redirect sign-in if returning from mobile/popup-blocked flow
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
          if (!loginGateOpenRef.current) showToast(`⚠️ ${friendly}`);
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
          displayName: fbUser.displayName || fbUser.email || 'Firebase User',
        });
        // Discord Custom Token sessions (`d_<discordId>`) are handled by the Discord flow above;
        // never remap them as a Google (`g_d_...`) account.
        if (fbUser.uid.startsWith('d_')) return;
        // Preserve Discord session while server session is still restoring on page load
        if (discordBooting) return;
        setCurrentUser((prev) => {
          if (prev?.provider === 'discord') return prev;
          const providerId = fbUser.providerData?.[0]?.providerId || '';
          const isFb = providerId.includes('facebook');
          const rawFbId = isFb ? fbUser.providerData?.[0]?.uid : '';
          const safeFbId = rawFbId && /^\d+$/.test(rawFbId) ? rawFbId : '';
          const rawAvatar =
            fbUser.photoURL || (safeFbId ? `https://graph.facebook.com/${safeFbId}/picture?type=large` : '');
          const mapped: CurrentUser = {
            id: `${isFb ? 'fb' : 'g'}_${fbUser.uid}`,
            provider: isFb ? 'facebook' : 'google',
            name: fbUser.displayName || (isFb ? 'สมาชิก Facebook' : 'สมาชิก Google'),
            avatar: sanitizeSafeImageSrc(rawAvatar),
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

  // Lightweight Firebase RTDB sync:
  // - Removed global `users` listener (was downloading every member's base64 images to every visitor)
  // - Removed minigame/quiz/archive listeners (`quizQuestions`, `quizSettings`, `quizLeaderboard`, `event_archives`)
  // - Switched slow-changing public nodes to one-time `get()` reads to stay well within Spark free bandwidth limits
  useEffect(() => {
    if (!db) return;
    let active = true;
    const unsubs: (() => void)[] = [];

    unsubs.push(
      onValue(ref(db, '.info/connected'), (snap) => {
        if (active) setDbConnected(Boolean(snap.val()));
      })
    );

    const database = db;
    const fetchOneShot = async () => {
      try {
        const snap = await get(ref(database, 'bgt_hearts'));
        if (active && snap.exists()) {
          const val = snap.val();
          setGlobalHearts(typeof val === 'number' ? val : Number(val?.count) || 0);
        }
      } catch {
        // ignore
      }
      try {
        const snap = await get(ref(database, 'itch_stats'));
        if (active && snap.exists()) {
          setItchStats((snap.val() as ItchStats) || null);
        }
      } catch {
        // ignore
      }

      try {
        const snap = await get(ref(database, 'translation_projects'));
        if (active) {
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
            hidden: Boolean(v.hidden),
            hypeCount: Number(v.hypeCount) || 0,
            note: v.note || '',
            licenseImg: v.licenseImg || '',
            previewImgs: Array.isArray(v.previewImgs) ? v.previewImgs : [],
            updatedAt: Number(v.updatedAt) || 0,
            genre: v.genre || 'VN',
          }));
          list.sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || (b.updatedAt || 0) - (a.updatedAt || 0));
          setProjects(list);
        }
      } catch {
        // ignore
      }

      try {
        const snap = await get(ref(database, 'game_requests'));
        if (active) {
          const raw = (snap.val() as Record<string, Partial<GameWishItem>>) || {};
          const webList: GameWishItem[] = [];
          const dcVotes: Record<string, number> = {};
          for (const [id, v] of Object.entries(raw)) {
            if (!v || typeof v !== 'object') continue;
            if (id.startsWith('dc_') || v.source === 'discord') {
              const threadId = String(v.threadId || id.replace(/^dc_/, '')).trim();
              if (threadId) {
                dcVotes[threadId] = Math.max(0, Number(v.votes) || 0);
              }
              continue;
            }
            webList.push({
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
              source: 'web',
            });
          }
          webList.sort((a, b) => b.votes - a.votes || (b.createdAt || 0) - (a.createdAt || 0));
          setWishes(webList);
          setDiscordRequestVotes(dcVotes);
        }
      } catch {
        // ignore
      }

      try {
        const snap = await get(ref(database, 'developers'));
        if (active) {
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
        }
      } catch {
        // ignore
      }

      try {
        const snap = await get(ref(database, 'siteConfig/thaiModHub'));
        if (active) {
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
        }
      } catch {
        // ignore
      }

      try {
        const snap = await get(ref(database, 'siteConfig/evalGames'));
        if (active) {
          const raw = (snap.val() as Record<string, Partial<EvalGame>>) || {};
          const list: EvalGame[] = Object.entries(raw)
            .filter(([id, v]) => isSafeDbKey(id) && v && String(v.name || '').trim().length > 0)
            .map(([id, v]) => ({
              id,
              name: String(v.name || '').trim().slice(0, 100),
              tag: v.tag === 'RPG' ? 'RPG' : 'VN',
              img: sanitizeSafeImageSrc(v.img, 350_000),
              isCustom: true,
              hidden: v.hidden === true ? true : false,
              createdAt: Number(v.createdAt) || 0,
            }));
          list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
          setCustomEvalGames(list);
        }
      } catch {
        // ignore
      }

      try {
        const snap = await get(ref(database, 'posts'));
        if (active) {
          const raw = (snap.val() as Record<string, Partial<CommunityPost>>) || {};
          const list: CommunityPost[] = Object.entries(raw).map(([id, v]) => {
            const title = String(v.title || '').slice(0, 160);
            const body = String(v.body || '').slice(0, 2000);
            const linkUrl = sanitizeSafeHref(v.linkUrl);
            return {
              id,
              title,
              body,
              category: resolvePostCategory({ category: v.category, title, body, linkUrl }),
              image: sanitizeSafeImageSrc(v.image, 400_000),
              linkUrl,
              linkLabel: String(v.linkLabel || '').slice(0, 60),
              pinned: Boolean(v.pinned),
              createdAt: Number(v.createdAt) || 0,
              updatedAt: Number(v.updatedAt) || 0,
            };
          });
          setPosts(sortCommunityPosts(list, 'newest'));
        }
      } catch {
        // ignore
      }
    };

    void fetchOneShot();

    return () => {
      active = false;
      unsubs.forEach((fn) => fn());
    };
  }, []);

  // One-time load of ONLY the signed-in user's own record (no persistent onValue stream)
  useEffect(() => {
    if (!db || !currentUser || !isSafeDbKey(currentUser.id)) return;
    let active = true;
    const uid = currentUser.id;
    const database = db;
    get(ref(database, `users/${uid}`))
      .then((snap) => {
        if (!active) return;
        const val = snap.val() as UserRecord | null;
        if (val && typeof val === 'object') {
          setUsersCache((prev) => ({ ...prev, [uid]: val }));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [currentUser]);

  // Admin-only one-time load of donation slips (no persistent onValue stream)
  useEffect(() => {
    if (!db || !firebaseAdminAuth || !isVerifiedVoteAdmin(currentUser)) {
      setDonateSlips([]);
      return;
    }
    let active = true;
    const database = db;
    get(ref(database, 'donate_slips'))
      .then((snap) => {
        if (!active) return;
        const raw = (snap.val() as Record<string, Partial<DonateSlip>>) || {};
        const list: DonateSlip[] = Object.entries(raw).map(([id, v]) => {
          const rawStatus = v.status;
          const status: DonateSlip['status'] =
            rawStatus === 'approved' || rawStatus === 'rejected' ? rawStatus : 'pending';
          const rawReviewed = Number(v.reviewedAt);
          return {
            id,
            uid: typeof v.uid === 'string' ? v.uid.trim() : '',
            name: (typeof v.name === 'string' && v.name.trim()) ? v.name.trim() : 'ผู้สนับสนุน',
            accountName: typeof v.accountName === 'string' ? v.accountName.trim() : undefined,
            amount: Number(v.amount) || 0,
            note: typeof v.note === 'string' ? v.note : '',
            imageData: typeof v.imageData === 'string' ? v.imageData : '',
            status,
            createdAt: Number(v.createdAt) || 0,
            ...(Number.isFinite(rawReviewed) && rawReviewed > 0 ? { reviewedAt: rawReviewed } : {}),
            ...(typeof v.approvedTier === 'string' && v.approvedTier ? { approvedTier: v.approvedTier } : {}),
            ...(typeof v.approvedSupporterId === 'string' && v.approvedSupporterId
              ? { approvedSupporterId: v.approvedSupporterId }
              : {}),
          };
        });
        list.sort((a, b) => b.createdAt - a.createdAt);
        setDonateSlips(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [currentUser, firebaseAdminAuth]);

  const myUserRecord: UserRecord = useMemo(() => {
    if (!currentUser) return {};
    return usersCache[currentUser.id] || {};
  }, [currentUser, usersCache]);

  const effectiveTier = useMemo(() => {
    if (!currentUser) return 0;
    const mergedTier = Math.max(Number(currentUser.roleTier) || 0, Number(myUserRecord.roleTier) || 0);
    return getEffectiveRoleTier(mergedTier, myUserRecord.donateAmount);
  }, [currentUser, myUserRecord.donateAmount, myUserRecord.roleTier]);

  const quizCrystalToday = useMemo(() => {
    const today = getBangkokDateStr(0);
    return myUserRecord.quizCrystalDate === today
      ? Math.max(0, Number(myUserRecord.quizCrystalToday) || 0)
      : 0;
  }, [myUserRecord.quizCrystalDate, myUserRecord.quizCrystalToday]);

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
    if (bgmEnabled) {
      audioEngine.stopBgm();
      setBgmEnabled(false);
      return;
    }
    const visibleTracks = audioEngine.getVisibleTracks().filter((t) => Boolean(t.src));
    if (visibleTracks.length === 0) {
      audioEngine.stopBgm();
      setBgmEnabled(false);
      showToast('🎵 ยังไม่มีเพลงประกอบในขณะนี้ (สามารถเพิ่มเพลงใหม่ได้ที่ src/lib/musicConfig.ts)');
      return;
    }
    audioEngine.unlock();
    if (!visibleTracks.some((t) => t.id === bgmTrackId)) {
      setBgmTrackId(visibleTracks[0].id);
    }
    setBgmEnabled(true);
    if (page === 'quiz') {
      showToast('🔇 ปิดเพลงพื้นหลังเว็บอัตโนมัติขณะอยู่หน้ามินิเกม (จะเล่นต่อเมื่อออกครับ)');
    } else {
      showToast('🎵 เปิดเพลงประกอบเรียบร้อยแล้ว');
    }
  }, [bgmEnabled, bgmTrackId, page, showToast]);

  const selectBgmTrack = useCallback(
    (trackId: string) => {
      const track = audioEngine.getVisibleTracks().find((t) => t.id === trackId && Boolean(t.src));
      if (!track) {
        audioEngine.stopBgm();
        setBgmEnabled(false);
        showToast('🎵 ยังไม่มีเพลงประกอบรายการนี้ (ตรวจสอบ src/lib/musicConfig.ts)');
        return;
      }
      audioEngine.unlock();
      setBgmTrackId(track.id);
      setBgmEnabled(true);
      showToast('🎶 เปลี่ยนเพลงประกอบแล้ว');
    },
    [showToast]
  );

  const flushPendingHearts = useCallback(() => {
    if (heartFlushTimerRef.current) {
      clearTimeout(heartFlushTimerRef.current);
      heartFlushTimerRef.current = null;
    }
    if (!db || pendingHeartsRef.current <= 0) return;
    const chunk = Math.min(50, pendingHeartsRef.current);
    pendingHeartsRef.current -= chunk;
    const database = db;
    set(ref(database, 'bgt_hearts'), increment(chunk)).catch(() => {
      pendingHeartsRef.current += chunk;
    });
    if (pendingHeartsRef.current > 0) {
      heartFlushTimerRef.current = setTimeout(flushPendingHearts, 2500);
    }
  }, []);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushPendingHearts();
    };
    const onBeforeUnload = () => flushPendingHearts();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('beforeunload', onBeforeUnload);
      flushPendingHearts();
    };
  }, [flushPendingHearts]);

  const clickCheerHeart = useCallback(() => {
    audioEngine.playHeartPop(1);
    setGlobalHearts((h) => h + 1);
    setProtoCheerTick((t) => t + 1);

    pendingHeartsRef.current += 1;
    if (pendingHeartsRef.current >= 50) {
      flushPendingHearts();
      return;
    }
    if (heartFlushTimerRef.current) clearTimeout(heartFlushTimerRef.current);
    heartFlushTimerRef.current = setTimeout(flushPendingHearts, 2500);
  }, [flushPendingHearts]);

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
      const safeAvatar = payload.customAvatar ? sanitizeExternalImageUrl(payload.customAvatar) : '';
      if (payload.customAvatar && !safeAvatar) {
        showToast('⚠️ รูปโปรไฟล์ต้องเป็นลิงก์ https:// เท่านั้น (ไม่รองรับการเก็บ Base64 ลงฐานข้อมูล)');
        return false;
      }
      const safeBanner = payload.banner ? sanitizeExternalImageUrl(payload.banner) : '';
      if (payload.banner && !safeBanner) {
        showToast('⚠️ รูปแบนเนอร์ต้องเป็นลิงก์ https:// เท่านั้น (ไม่รองรับการเก็บ Base64 ลงฐานข้อมูล)');
        return false;
      }
      const safeCardBg = payload.cardBg ? sanitizeExternalImageUrl(payload.cardBg) : '';
      if (payload.cardBg && !safeCardBg) {
        showToast('⚠️ พื้นหลังการ์ดต้องเป็นลิงก์ https:// เท่านั้น (ไม่รองรับการเก็บ Base64 ลงฐานข้อมูล)');
        return false;
      }

      // Security: verify entitlement strictly against 3-tier community rank (member / vip / admin)
      const adminVerified = isVerifiedVoteAdmin(currentUser);
      const myRank = getCommunityRank(effectiveTier, {
        isVoteAdmin: adminVerified,
        donateAmount: myUserRecord.donateAmount,
        devSupporter: myUserRecord.devSupporter,
      });
      const safeCandidateDeco =
        payload.decoration && !payload.decoration.startsWith('quiz_fan_') ? payload.decoration : 'none';
      const canEquip = isDecorationUnlocked(
        safeCandidateDeco,
        { ...myUserRecord, roleTier: effectiveTier },
        { isVoteAdmin: adminVerified }
      );
      const safeDeco = canEquip ? safeCandidateDeco : 'none';

      // Security: verify equipped title against COMMUNITY_TITLES for the user's rank
      const safeTitle =
        payload.equippedTitle && isTitleUnlockedForRank(payload.equippedTitle, myRank)
          ? payload.equippedTitle
          : '';

      const safeCardFrameStyle = PROFILE_BG_PRESETS.some((p) => p.id === payload.cardFrameStyle)
        ? String(payload.cardFrameStyle)
        : 'none';
      if (!db) return false;
      try {
        const clampedPosX = Math.min(100, Math.max(0, Number(payload.bannerPosX) || 50));
        const clampedPosY = Math.min(100, Math.max(0, Number(payload.bannerPosY) || 50));
        const clampedZoom = Math.min(2.5, Math.max(1, Number(payload.bannerZoom) || 1));
        await update(ref(db), {
          [`users/${currentUser.id}/customName`]: cleanName,
          [`users/${currentUser.id}/bio`]: cleanBio,
          [`users/${currentUser.id}/customAvatar`]: safeAvatar,
          [`users/${currentUser.id}/banner`]: safeBanner,
          [`users/${currentUser.id}/cardBg`]: safeCardBg,
          [`users/${currentUser.id}/cardFrameStyle`]: safeCardFrameStyle,
          [`users/${currentUser.id}/bannerPosX`]: clampedPosX,
          [`users/${currentUser.id}/bannerPosY`]: clampedPosY,
          [`users/${currentUser.id}/bannerZoom`]: clampedZoom,
          [`users/${currentUser.id}/decoration`]: safeDeco,
          [`users/${currentUser.id}/equippedTitle`]: safeTitle,
        });
        setUsersCache((prev) => ({
          ...prev,
          [currentUser.id]: {
            ...(prev[currentUser.id] || {}),
            customName: cleanName,
            bio: cleanBio,
            customAvatar: safeAvatar,
            banner: safeBanner,
            cardBg: safeCardBg,
            cardFrameStyle: safeCardFrameStyle,
            bannerPosX: clampedPosX,
            bannerPosY: clampedPosY,
            bannerZoom: clampedZoom,
            decoration: safeDeco,
            equippedTitle: safeTitle,
          },
        }));
        audioEngine.playCoin();
        showToast('✨ บันทึกโปรไฟล์และกรอบพื้นหลังเรียบร้อยแล้ว!');
        return true;
      } catch (err) {
        const raw = err instanceof Error ? err.message : String(err || '');
        const isDenied = /permission_denied|permission denied/i.test(raw);
        if (isDenied && currentUser.provider === 'discord') {
          showToast(
            lt(
              '⚠️ สิทธิ์ Firebase ยังไม่ตรงกับบัญชี Discord กรุณาออกจากระบบแล้วล็อกอิน Discord ใหม่ และตรวจสอบว่า Publish กฎ database.rules.json ล่าสุดบน bgt-temp แล้ว',
              '⚠️ Your Discord session is not authorized by Firebase Rules. Please sign in with Discord again and verify the latest database.rules.json is published on bgt-temp.',
              '⚠️ Discordの権限がFirebaseルールと一致しません。Discordで再ログインし、最新のdatabase.rules.jsonが公開されているか確認してください。'
            )
          );
        } else {
          showToast(`⚠️ บันทึกโปรไฟล์ไม่สำเร็จ: ${formatFirebaseError(err)}`);
        }
        return false;
      }
    },
    [currentUser, lt, myUserRecord, showToast]
  );

  const hypeProject = useCallback(
    (projectId: string) => {
      if (!isSafeDbKey(projectId)) return;
      audioEngine.playHeartPop(1);
      if (!db) return;
      set(ref(db, `translation_projects/${projectId}/hypeCount`), increment(1))
        .then(() => {
          setProjects((prev) =>
            prev.map((p) => (p.id === projectId ? { ...p, hypeCount: (Number(p.hypeCount) || 0) + 1 } : p))
          );
        })
        .catch(() => {});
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
      if (!db || !updates || Object.keys(updates).length === 0) return;
      void cost;
      showToast(
        lt(
          'ℹ️ ระบบอัปเกรดด้วยผลึก BGT ถูกถอดออกแล้วเพื่อลดการใช้ฐานข้อมูล',
          'ℹ️ Crystal-based workshop upgrades have been retired to reduce database usage.',
          'ℹ️ クリスタルによる工房アップグレードはDB削減のため終了しました。'
        )
      );
    },
    [currentUser, lt, showToast, xmasStats]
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
        [`users/${currentUser.id}/xmasStars`]: increment(stars),
        [`users/${currentUser.id}/xmasGiftCountV2`]: increment(1),
      });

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
          `🎄 เปิดกล่องประจำวันได้ ${roll.label} (+${stars} ⭐)`,
          `🎄 Daily Gift: ${roll.label} (+${stars} ⭐)`,
          `🎄 デイリーギフト: ${roll.label} (+${stars} ⭐)`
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
  }, [currentUser, lt, myUserRecord.xmasAdventLastDate, showToast, xmasLegacyPerk.bonusLuckPct, xmasLegacyPerk.bonusStars, xmasStats]);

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
        };

        // Write sender + friend inboxes together; if friend inbox write is rejected by rules, fallback to selfUpdates so sending never breaks!
        try {
          await update(ref(db), { ...selfUpdates, ...inboxUpdates });
        } catch {
          await update(ref(db), selfUpdates);
        }

        setXmasBagCount((prev) => Math.max(0, prev - sendQty));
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
            `🎅 แจก ${sendQty} กล่องสำเร็จ! (+${totalStars} ⭐)`,
            `🎅 Sent ${sendQty} gift(s)! (+${totalStars} ⭐)`,
            `🎅 ${sendQty}箱贈りました！(+${totalStars} ⭐)`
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
            `🎁 แกะกล่องจาก ${gift.fromName} (+5 ⭐)`,
            `🎁 Opened gift from ${gift.fromName} (+5 ⭐)`,
            `🎁 ${gift.fromName}さんのギフト開封 (+5 ⭐)`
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
          `🎁 เปิดกล่องทั้งหมด ${batch.length} กล่อง (+${totalStars} ⭐)`,
          `🎁 Opened ${batch.length} gifts (+${totalStars} ⭐)`,
          `🎁 ${batch.length}箱開封 (+${totalStars} ⭐)`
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
      }
    },
    [currentUser, myUserRecord.horrorTier]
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
    }
  }, [currentUser?.id, currentUser?.name]);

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
    }
    audioEngine.playHorrorRecover();
    showToast(`ปลดล็อกฉายา & กรอบลับ "${CURSED_TITLES[1]}" แล้ว!`);
  }, [currentUser, showToast]);

  // Auth Actions
  const loginWithDiscord = useCallback(async () => {
    audioEngine.playClick();
    setLoginError(null);
    const available = await probeDiscordAuthAvailable();
    if (!available) {
      const msg =
        'ระบบล็อกอิน Discord ต้องทำงานผ่านเซิร์ฟเวอร์ Cloudflare Pages (https://bgt-duz.pages.dev) — ในหน้าพรีวิวนี้ไม่สามารถเรียก /api/auth/discord ได้ครับ';
      setLoginError(msg);
      if (!loginGateOpenRef.current) showToast(`⚠️ ${msg}`);
      return;
    }
    startDiscordOAuth();
  }, [showToast]);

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
      if (!loginGateOpenRef.current) showToast(`⚠️ ${msg}`);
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
      if (!loginGateOpenRef.current) showToast(`⚠️ ${msg}`);
    }
  }, [showToast, syncUserToFirebase]);

  const refreshRoles = useCallback(async () => {
    if (!currentUser) return;
    if (currentUser.provider === 'discord') {
      const serverSession = await refreshDiscordSessionFromServer();
      if (serverSession.user) {
        setCurrentUser(serverSession.user);
        await syncUserToFirebase(serverSession.user);
        showToast(`🔄 อัปเดตยศแล้ว: ${serverSession.user.roleShort}`);
        return;
      }
      if (serverSession.expired) {
        clearDiscordToken();
        showToast('เซสชัน Discord หมดอายุ กรุณาล็อกอิน Discord ใหม่อีกครั้ง');
        return;
      }
      showToast('ไม่สามารถเช็กยศ Discord ได้ชั่วคราว กรุณาลองใหม่อีกครั้งหรือล็อกอินใหม่ครับ');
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
        setUsersCache((prev) => ({
          ...prev,
          [uid]: {
            ...(prev[uid] || {}),
            customName: '',
            customAvatar: '',
            banner: '',
            cardBg: '',
            bio: '',
          },
        }));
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
        setUsersCache((prev) => ({ ...prev, [uid]: { ...(prev[uid] || {}), profileBanned: next } }));
        showToast(next ? 'แบนการแก้ไขโปรไฟล์ผู้ใช้แล้ว' : 'ปลดแบนการแก้ไขโปรไฟล์แล้ว');
      } catch (err) {
        showToast(`⚠️ อัปเดตสถานะแบนไม่สำเร็จ: ${formatFirebaseError(err)}`);
      }
    },
    [currentUser, showToast, usersCache]
  );

  const adminSetUserRoleTier = useCallback(
    async (rawUid: string, tier: 0 | 1 | 99): Promise<boolean> => {
      const uid = rawUid.trim();
      if (!isVerifiedVoteAdmin(currentUser) || !db) return false;
      if (!isSafeDbKey(uid)) {
        showToast('⚠️ รหัส UID ไม่ถูกต้อง (ต้องเป็นคีย์ Firebase ที่ปลอดภัย เช่น g_..., fb_... หรือ Discord UID)');
        return false;
      }
      if (tier !== 0 && tier !== 1 && tier !== 99) {
        showToast('⚠️ ระดับยศไม่ถูกต้อง');
        return false;
      }
      try {
        await set(ref(db, `users/${uid}/roleTier`), tier);
        setUsersCache((prev) => ({ ...prev, [uid]: { ...(prev[uid] || {}), roleTier: tier } }));
        const label =
          tier === 99 ? 'แอดมิน / ผู้แปล' : tier === 1 ? 'ผู้สนับสนุน VIP' : 'สมาชิก BGT';
        showToast(`✅ อัปเดตยศของ ${uid} เป็น "${label}" เรียบร้อย`);
        return true;
      } catch (err) {
        showToast(`⚠️ อัปเดตยศไม่สำเร็จ: ${formatFirebaseError(err)}`);
        return false;
      }
    },
    [currentUser, showToast]
  );

  const adminApproveSlip = useCallback(
    async (
      slip: DonateSlip,
      overrides?: {
        name?: string;
        amount?: number;
        tier?: SupporterTierId;
        note?: string;
        hideAmount?: boolean;
      }
    ): Promise<boolean> => {
      if (!isVerifiedVoteAdmin(currentUser)) {
        showToast('⛔ เฉพาะแอดมินเท่านั้นที่สามารถอนุมัติสลิปได้');
        return false;
      }
      if (!db) {
        showToast('⚠️ ยังไม่ได้เชื่อมต่อ Firebase');
        return false;
      }
      if (slip.status === 'approved') {
        showToast('สลิปนี้อนุมัติไปแล้วครับ');
        return false;
      }
      if (!isSafeDbKey(slip.id)) {
        showToast('⚠️ รหัสสลิปไม่ถูกต้อง');
        return false;
      }

      const rawAmt = Number(overrides?.amount ?? slip.amount);
      if (!Number.isFinite(rawAmt) || rawAmt <= 0) {
        showToast('⚠️ กรุณาระบุยอดเงินให้ถูกต้อง (มากกว่า 0 ฿)');
        return false;
      }
      const safeAmt = Math.min(1_000_000, Math.round(rawAmt * 100) / 100);
      const finalName = (overrides?.name ?? slip.name).trim().replace(/\s+/g, ' ').slice(0, 80) || 'ผู้สนับสนุน';
      const finalTier: SupporterTierId = overrides?.tier
        ? resolveSupporterTier(overrides.tier).id
        : calculateSupporterTierFromAmount(safeAmt);
      const finalNote = (overrides?.note ?? slip.note ?? '').trim().slice(0, 300);
      const hideAmount = Boolean(overrides?.hideAmount);
      const linkedUid = slip.uid && isSafeDbKey(slip.uid) ? slip.uid : undefined;
      const now = Date.now();
      const supporterCreatedAt = Number(slip.createdAt) > 0 ? Number(slip.createdAt) : now;
      const supporterId = generateSupporterId();

      const built = buildSupporterPayload(
        supporterId,
        {
          name: finalName,
          tier: finalTier,
          amount: safeAmt,
          hideAmount,
          note: finalNote,
          userId: linkedUid ?? null,
          slipId: slip.id,
          createdAt: supporterCreatedAt,
        },
        now,
        now
      );
      if (!built.ok) {
        showToast(`⚠️ ${built.error}`);
        return false;
      }

      try {
        const updates: Record<string, unknown> = {
          [`donate_slips/${slip.id}/status`]: 'approved',
          [`donate_slips/${slip.id}/name`]: finalName,
          [`donate_slips/${slip.id}/amount`]: safeAmt,
          [`donate_slips/${slip.id}/reviewedAt`]: now,
          [`donate_slips/${slip.id}/approvedTier`]: built.payload.tier,
          [`donate_slips/${slip.id}/approvedSupporterId`]: supporterId,
          [`supporters/${supporterId}`]: built.payload,
        };
        if (linkedUid) {
          updates[`users/${linkedUid}/donateAmount`] = increment(safeAmt);
        }

        await update(ref(db), updates);
        registerSupporterInCache(built.payload);
        setDonateSlips((prev) =>
          prev.map((s) =>
            s.id === slip.id
              ? {
                  ...s,
                  status: 'approved',
                  name: finalName,
                  amount: safeAmt,
                  reviewedAt: now,
                  approvedTier: built.payload.tier,
                  approvedSupporterId: supporterId,
                }
              : s
          )
        );
        if (linkedUid) {
          setUsersCache((prev) => {
            const cur = prev[linkedUid];
            if (!cur) return prev;
            return {
              ...prev,
              [linkedUid]: { ...cur, donateAmount: (Number(cur.donateAmount) || 0) + safeAmt },
            };
          });
        }
        const tierLabel = resolveSupporterTier(built.payload.tier).label.th;
        showToast(
          `✅ อนุมัติ +${safeAmt.toLocaleString()}฿ และลงชื่อ "${finalName}" (${tierLabel}) ในกระดานผู้สนับสนุนแล้ว!`
        );
        return true;
      } catch (err) {
        showToast(`⚠️ อนุมัติสลิปไม่สำเร็จ: ${formatFirebaseError(err)}`);
        return false;
      }
    },
    [currentUser, showToast]
  );

  const adminRejectSlip = useCallback(
    async (slip: DonateSlip): Promise<boolean> => {
      if (!isVerifiedVoteAdmin(currentUser)) {
        showToast('⛔ เฉพาะแอดมินเท่านั้นที่สามารถปฏิเสธสลิปได้');
        return false;
      }
      if (!db || !isSafeDbKey(slip.id)) {
        showToast('⚠️ รหัสสลิปไม่ถูกต้อง');
        return false;
      }
      if (slip.status === 'approved') {
        showToast('⚠️ สลิปนี้อนุมัติไปแล้ว ไม่สามารถเปลี่ยนเป็นปฏิเสธได้');
        return false;
      }
      const now = Date.now();
      try {
        await update(ref(db), {
          [`donate_slips/${slip.id}/status`]: 'rejected',
          [`donate_slips/${slip.id}/reviewedAt`]: now,
        });
        setDonateSlips((prev) =>
          prev.map((s) =>
            s.id === slip.id ? { ...s, status: 'rejected', reviewedAt: now } : s
          )
        );
        showToast(`ปฏิเสธสลิปของ "${slip.name}" แล้ว`);
        return true;
      } catch (err) {
        showToast(`⚠️ ปฏิเสธสลิปไม่สำเร็จ: ${formatFirebaseError(err)}`);
        return false;
      }
    },
    [currentUser, showToast]
  );

  const adminDeleteSlip = useCallback(
    async (slip: DonateSlip) => {
      if (!isVerifiedVoteAdmin(currentUser)) {
        showToast('⛔ เฉพาะแอดมินเท่านั้นที่สามารถลบสลิปได้');
        return;
      }
      if (!db || !isSafeDbKey(slip.id)) return;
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
        setDonateSlips((prev) => prev.filter((s) => s.id !== slip.id));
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
        setUsersCache((prev) => {
          const cur = prev[uid];
          if (!cur) return prev;
          return {
            ...prev,
            [uid]: {
              ...cur,
              donateAmount: mode === 'add' ? (Number(cur.donateAmount) || 0) + safeAmt : safeAmt,
            },
          };
        });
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

  const refreshCatalog = useCallback(async (force = false) => {
    setCatalogLoading(true);
    const result = await fetchThaiModHubCatalog({ forceRefresh: force });
    setCatalogGames(result.games);
    setCatalogError(result.error);
    setCatalogStale(result.stale);
    setCatalogUpdatedAt(result.cachedAt);
    setCatalogLoading(false);
  }, []);

  const refreshHubVersion = useCallback(async (force = false) => {
    setHubVersionLoading(true);
    const info = await fetchThaiModHubVersion({ forceRefresh: force });
    if (info) {
      setHubVersionInfo(info);
    }
    setHubVersionLoading(false);
    return info;
  }, []);

  useEffect(() => {
    void refreshCatalog(false);
    void refreshHubVersion(false);
  }, [refreshCatalog, refreshHubVersion]);

  const evalGames = useMemo<EvalGame[]>(() => {
    const seen = new Set<string>();
    const list: EvalGame[] = [];
    for (const g of customEvalGames) {
      if (g.hidden) continue;
      const key = g.name.replace(/^\[.*?\]\s*/, '').trim().toLowerCase().replace(/[\s_]+/g, ' ');
      if (!key || seen.has(key)) continue;
      seen.add(key);
      list.push(g);
    }
    return list;
  }, [customEvalGames]);

  const adminSaveEvalGame = useCallback(
    async (game: { id?: string; name: string; tag: 'VN' | 'RPG'; img: string; hidden?: boolean }): Promise<boolean> => {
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
      const nextHidden = game.hidden !== undefined ? Boolean(game.hidden) : Boolean(existing?.hidden);
      const payload = stripUndefinedDeep({
        name: formattedName,
        tag,
        img: cleanImg,
        hidden: nextHidden ? true : undefined,
        createdAt: existing?.createdAt || Date.now(),
      });
      try {
        await set(ref(db, `siteConfig/evalGames/${targetId}`), payload);
        setCustomEvalGames((prev) => {
          const item: EvalGame = {
            id: targetId,
            name: formattedName,
            tag,
            img: cleanImg,
            isCustom: true,
            hidden: nextHidden,
            createdAt: payload.createdAt,
          };
          return [item, ...prev.filter((g) => g.id !== targetId)].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        });
        showToast(
          existing
            ? nextHidden !== Boolean(existing.hidden)
              ? nextHidden
                ? `🙈 ซ่อน "${formattedName}" จากหน้าประเมินแล้ว`
                : `👁️ แสดง "${formattedName}" ในหน้าประเมินแล้ว`
              : '✅ แก้ไขเกมประเมินเรียบร้อยแล้ว'
            : `✅ เพิ่ม "${formattedName}" ในหน้าประเมินแล้ว`
        );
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
        setCustomEvalGames((prev) => prev.filter((g) => g.id !== id));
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
    async (post: Partial<CommunityPost> & { id?: string; bumpToNow?: boolean }): Promise<boolean> => {
      if (!isVerifiedVoteAdmin(currentUser)) {
        showToast('⛔ เฉพาะแอดมินเท่านั้นที่สามารถสร้างหรือแก้ไขโพสต์ได้');
        return false;
      }
      if (!db) {
        showToast('⚠️ ยังไม่ได้เชื่อมต่อ Firebase');
        return false;
      }
      const targetId = post.id || `post_${Date.now()}`;
      if (!isSafeDbKey(targetId)) {
        showToast('⚠️ รหัสโพสต์ไม่ถูกต้อง');
        return false;
      }
      const now = Date.now();
      const existing = posts.find((p) => p.id === targetId);
      const cleanTitle = String(post.title || 'ประกาศใหม่').trim().slice(0, 160);
      const cleanBody = String(post.body || '').trim().slice(0, 2000);
      const cleanLinkUrl = sanitizeSafeHref(post.linkUrl);
      const nextCreatedAt = post.bumpToNow
        ? now
        : typeof post.createdAt === 'number' && post.createdAt > 0
          ? post.createdAt
          : existing?.createdAt || now;
      const payload: CommunityPost = stripUndefinedDeep({
        id: targetId,
        title: cleanTitle,
        body: cleanBody,
        category: resolvePostCategory({
          category: post.category ?? existing?.category,
          title: cleanTitle,
          body: cleanBody,
          linkUrl: cleanLinkUrl,
        }),
        image: sanitizeSafeImageSrc(post.image, 400_000),
        linkUrl: cleanLinkUrl,
        linkLabel: String(post.linkLabel || 'เปิดลิงก์').trim().slice(0, 60),
        pinned: Boolean(post.pinned),
        createdAt: nextCreatedAt,
        updatedAt: now,
      });
      try {
        await set(ref(db, `posts/${targetId}`), payload);
        setPosts((prev) =>
          sortCommunityPosts([payload, ...prev.filter((p) => p.id !== targetId)], 'newest')
        );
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
      if (!isVerifiedVoteAdmin(currentUser)) {
        showToast('⛔ เฉพาะแอดมินเท่านั้นที่สามารถลบโพสต์ได้');
        return;
      }
      if (!db || !isSafeDbKey(id)) return;
      try {
        await remove(ref(db, `posts/${id}`));
        setPosts((prev) => prev.filter((p) => p.id !== id));
        showToast('ลบโพสต์เรียบร้อยแล้ว');
      } catch (err) {
        showToast(`⚠️ ลบโพสต์ไม่สำเร็จ: ${formatFirebaseError(err)}`);
      }
    },
    [currentUser, showToast]
  );

  // Legacy minigame quiz nodes have been completely decoupled from Firebase RTDB.
  // Kept as local-only state helpers so archived quiz files remain buildable for separate extraction.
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
      showToast('โหมดมินิเกมแยกออกจาก Firebase แล้ว (บันทึกเฉพาะในเครื่อง)');
      return true;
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
      return {
        imported: sanitized.length,
        failed,
        synced: 0,
        syncError: 'โหมดมินิเกมแยกออกจาก Firebase RTDB แล้ว',
      };
    },
    [currentUser]
  );

  const adminSyncPendingQuizQuestions = useCallback(async () => {
    if (!isVerifiedVoteAdmin(currentUser)) return;
    writeUnsyncedQuizIds([]);
    setQuizLoadDiagnostics((prev) => ({
      ...prev,
      unsyncedIds: [],
      syncError: 'โหมดมินิเกมแยกออกจาก Firebase RTDB แล้ว',
    }));
    showToast('ℹ️ โหนดมินิเกมถูกแยกออกจากเว็บหลักแล้ว จึงไม่ซิงก์ขึ้น Firebase');
  }, [currentUser, showToast]);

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
      showToast('ℹ️ บันทึกการตั้งค่ามินิเกมเฉพาะในเครื่อง (แยกออกจาก Firebase แล้ว)');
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
      showToast('📋 โคลนโจทย์ไว้ในเครื่องแล้ว (แยกออกจาก Firebase แล้ว)');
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
      showToast('ลบโจทย์ในเครื่องเรียบร้อยแล้ว');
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
            'ต้องตอบถูกอย่างน้อย 1 ข้อเพื่อบันทึกสถิติครับ',
            'Answer at least 1 question correctly to save your score.',
            '保存には1問以上の正解が必要です。'
          )
        );
        return;
      }
      const safeUid = currentUser ? currentUser.id : 'guest';
      const safeEntry: QuizLeaderboardEntry = {
        id: `qlb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        uid: safeUid,
        name: String(entry.name || currentUser?.name || 'ผู้เล่น BGT').trim().slice(0, 60) || 'ผู้เล่น BGT',
        avatar: sanitizeExternalImageUrl(entry.avatar),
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
      showToast(
        lt(
          `🏆 บันทึกคะแนน ${safeEntry.totalScore.toLocaleString()} แต้มในเครื่องแล้ว (แยกออกจาก Firebase แล้ว)`,
          `🏆 Saved ${safeEntry.totalScore.toLocaleString()} pts locally.`,
          `🏆 ${safeEntry.totalScore.toLocaleString()} 点を端末に保存しました。`
        )
      );
    },
    [currentUser, lt, showToast]
  );

  const submitQuizReport = useCallback(
    async (report: Omit<QuizReportItem, 'id' | 'ts'>) => {
      if (!currentUser) return false;
      const clean = sanitizeQuizReport(report);
      if (!clean) return false;
      setQuizReports((prev) => {
        const next = [clean, ...prev].slice(0, 100);
        try {
          localStorage.setItem(STORAGE_KEYS.quizReports, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      showToast('📨 บันทึกรายงานไว้ในเครื่องแล้ว (แยกออกจาก Firebase แล้ว)');
      return true;
    },
    [currentUser, showToast]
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
      showToast('✅ ลบรายงานในเครื่องเรียบร้อยแล้ว');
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
    showToast('✅ ล้างกล่องรายงานปัญหาในเครื่องแล้ว');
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
        hidden: proj.hidden !== undefined ? Boolean(proj.hidden) : undefined,
        note: String(proj.note || '').trim().slice(0, 500),
        genre: String(proj.genre || 'VN').trim().slice(0, 20),
        updatedAt: Date.now(),
      });
      try {
        await update(ref(db, `translation_projects/${targetId}`), payload);
        setProjects((prev) => {
          const old = prev.find((p) => p.id === targetId);
          const merged: TranslationProject = {
            id: targetId,
            title: payload.title,
            status: payload.status,
            progress: payload.progress,
            cover: payload.cover,
            url: payload.url,
            devName: payload.devName,
            pinned: payload.pinned,
            hidden: payload.hidden !== undefined ? Boolean(payload.hidden) : Boolean(old?.hidden),
            hypeCount: old?.hypeCount || 0,
            note: payload.note,
            licenseImg: old?.licenseImg || '',
            previewImgs: old?.previewImgs || [],
            updatedAt: payload.updatedAt,
            genre: payload.genre,
          };
          return [merged, ...prev.filter((p) => p.id !== targetId)].sort(
            (a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || (b.updatedAt || 0) - (a.updatedAt || 0)
          );
        });
        showToast('บันทึกโปรเจกต์เรียบร้อยแล้ว');
        return true;
      } catch (err) {
        showToast(`⚠️ บันทึกโปรเจกต์ไม่สำเร็จ: ${formatFirebaseError(err)}`);
        return false;
      }
    },
    [currentUser, showToast]
  );

  const adminToggleHideProject = useCallback(
    async (id: string): Promise<boolean> => {
      if (!isVerifiedVoteAdmin(currentUser) || !db || !isSafeDbKey(id)) return false;
      const target = projects.find((p) => p.id === id);
      if (!target) return false;
      const nextHidden = !Boolean(target.hidden);
      try {
        // Soft-hide only: keeps hypeCount and all metadata intact in Firebase
        await update(ref(db, `translation_projects/${id}`), {
          hidden: nextHidden,
          updatedAt: Date.now(),
        });
        setProjects((prev) =>
          prev.map((p) => (p.id === id ? { ...p, hidden: nextHidden } : p))
        );
        showToast(
          nextHidden
            ? `🙈 ซ่อน "${target.title}" ออกจากหน้าหลัก/แท็บทั้งหมดแล้ว (ยอดรอเล่นยังอยู่ครบ)`
            : `👁️ แสดง "${target.title}" กลับขึ้นหน้าหลักแล้ว`
        );
        return true;
      } catch (err) {
        showToast(`⚠️ เปลี่ยนสถานะการซ่อนไม่สำเร็จ: ${formatFirebaseError(err)}`);
        return false;
      }
    },
    [currentUser, projects, showToast]
  );

  const adminDeleteProject = useCallback(
    async (id: string) => {
      if (!isVerifiedVoteAdmin(currentUser) || !db || !isSafeDbKey(id)) return;
      try {
        await remove(ref(db, `translation_projects/${id}`));
        setProjects((prev) => prev.filter((p) => p.id !== id));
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
      const safeDevAvatar = dev.avatar ? sanitizeExternalImageUrl(dev.avatar) : '';
      if (dev.avatar && !safeDevAvatar) {
        showToast('⚠️ รูปโปรไฟล์ผู้พัฒนาต้องเป็นลิงก์ https:// เท่านั้น (ไม่รองรับ Base64)');
        return false;
      }
      const safeDevBanner = dev.banner ? sanitizeExternalImageUrl(dev.banner) : '';
      if (dev.banner && !safeDevBanner) {
        showToast('⚠️ รูปแบนเนอร์ผู้พัฒนาต้องเป็นลิงก์ https:// เท่านั้น (ไม่รองรับ Base64)');
        return false;
      }
      const payload = stripUndefinedDeep({
        name: String(dev.name || 'ผู้พัฒนาใหม่').trim().slice(0, 80),
        role: String(dev.role || 'Original Creator').trim().slice(0, 60),
        bio: String(dev.bio || '').trim().slice(0, 300),
        avatar: safeDevAvatar,
        banner: safeDevBanner,
        url: sanitizeSafeHref(dev.url),
        xUrl: sanitizeSafeHref(dev.xUrl),
      });
      try {
        await update(ref(db, `developers/${targetId}`), payload);
        setDevelopers((prev) => {
          const old = prev.find((d) => d.id === targetId);
          const merged: DeveloperItem = {
            id: targetId,
            name: payload.name,
            role: payload.role,
            bio: payload.bio,
            avatar: payload.avatar,
            banner: payload.banner,
            url: payload.url,
            xUrl: payload.xUrl,
            hearts: old?.hearts || 0,
            comments: old?.comments || {},
          };
          return [merged, ...prev.filter((d) => d.id !== targetId)].sort((a, b) => b.hearts - a.hearts);
        });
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
        setDevelopers((prev) => prev.filter((d) => d.id !== id));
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
      const safeCover = wish.cover ? sanitizeExternalImageUrl(wish.cover) : '';
      if (wish.cover && !safeCover) {
        showToast('⚠️ รูปปกเกมต้องเป็นลิงก์ https:// เท่านั้น (ไม่รองรับการเก็บ Base64 ลงฐานข้อมูล)');
        return false;
      }
      const payload = stripUndefinedDeep({
        title: safeTitle,
        url: sanitizeSafeHref(wish.url),
        hostLabel: String(wish.hostLabel || '').trim().slice(0, 40),
        cover: safeCover,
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
        if (newRef.key) {
          setWishes((prev) =>
            [{ ...payload, id: newRef.key as string }, ...prev].sort(
              (a, b) => b.votes - a.votes || (b.createdAt || 0) - (a.createdAt || 0)
            )
          );
        }
        audioEngine.playCoin();
        showToast('✨ ส่งคำขอเกมขึ้น Wish Board เรียบร้อยแล้ว!');
        return true;
      } catch (err) {
        showToast(`⚠️ ส่งคำขอเกมไม่สำเร็จ: ${formatFirebaseError(err)}`);
        return false;
      }
    },
    [currentUser, myUserRecord.customName, showToast]
  );

  const adminDeleteWish = useCallback(
    async (id: string) => {
      if (!isVerifiedVoteAdmin(currentUser) || !db || !isSafeDbKey(id)) return;
      try {
        await remove(ref(db, `game_requests/${id}`));
        setWishes((prev) => prev.filter((w) => w.id !== id));
        showToast('🗑️ ลบคำขอเกมออกจากกระดานเรียบร้อยแล้ว');
      } catch (err) {
        showToast(`⚠️ ลบคำขอเกมไม่สำเร็จ: ${formatFirebaseError(err)}`);
      }
    },
    [currentUser, showToast]
  );

  const dailyQuotaState = useMemo(
    () => getDailyQuotaState(myUserRecord, Date.now(), DAILY_SUPPORT_QUOTA_LIMIT),
    [myUserRecord]
  );

  const rollbackDailyQuotaUse = useCallback(
    async (prevDate: string, prevCount: number) => {
      if (!currentUser || !db || !isSafeDbKey(currentUser.id)) return;
      try {
        await update(ref(db, `users/${currentUser.id}`), {
          dailyQuotaDate: prevDate,
          dailyQuotaCount: prevCount,
        });
        setUsersCache((prev) => ({
          ...prev,
          [currentUser.id]: {
            ...(prev[currentUser.id] || {}),
            dailyQuotaDate: prevDate,
            dailyQuotaCount: prevCount,
          },
        }));
      } catch {
        // ignore rollback error
      }
    },
    [currentUser]
  );

  const recordDailyQuotaUse = useCallback(async (): Promise<{
    ok: boolean;
    remaining: number;
    prevDate: string;
    prevCount: number;
  }> => {
    if (!currentUser || !db) return { ok: false, remaining: 0, prevDate: '', prevCount: 0 };
    const quota = getDailyQuotaState(myUserRecord, Date.now(), DAILY_SUPPORT_QUOTA_LIMIT);
    const prevDate = String(myUserRecord.dailyQuotaDate || '');
    const prevCount = Math.max(0, Number(myUserRecord.dailyQuotaCount) || 0);
    if (quota.remaining <= 0) {
      showToast(
        lt(
          `⏳ ใช้สิทธิ์โหวต/ส่งหัวใจครบ ${quota.limit}/${quota.limit} ครั้งแล้ววันนี้ (รีเซ็ตเที่ยงคืน UTC+7)`,
          `⏳ You reached the daily limit of ${quota.limit}/${quota.limit} votes & hearts (resets midnight UTC+7).`,
          `⏳ 本日の上限（${quota.limit}/${quota.limit}回）に達しました（UTC+7 0時にリセット）。`
        )
      );
      return { ok: false, remaining: 0, prevDate, prevCount };
    }
    const nextCount = quota.used + 1;
    try {
      await update(ref(db, `users/${currentUser.id}`), {
        dailyQuotaDate: quota.dateKey,
        dailyQuotaCount: nextCount,
      });
      setUsersCache((prev) => ({
        ...prev,
        [currentUser.id]: {
          ...(prev[currentUser.id] || {}),
          dailyQuotaDate: quota.dateKey,
          dailyQuotaCount: nextCount,
        },
      }));
      return { ok: true, remaining: Math.max(0, quota.limit - nextCount), prevDate, prevCount };
    } catch (err) {
      showToast(
        lt(
          `⚠️ บันทึกโควตาไม่สำเร็จ กรุณาลองใหม่อีกครั้ง (${formatFirebaseError(err)})`,
          `⚠️ Failed to update daily quota. Please try again (${formatFirebaseError(err)}).`,
          `⚠️ 回数制限の更新に失敗しました。もう一度お試しください (${formatFirebaseError(err)})`
        )
      );
      return { ok: false, remaining: quota.remaining, prevDate, prevCount };
    }
  }, [currentUser, lt, myUserRecord, showToast]);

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
      if (!isSafeDbKey(wishId) || !db) return false;
      const quotaRes = await recordDailyQuotaUse();
      if (!quotaRes.ok) return false;
      try {
        await set(ref(db, `game_requests/${wishId}/votes`), increment(1));
        setWishes((prev) =>
          prev
            .map((w) => (w.id === wishId ? { ...w, votes: (Number(w.votes) || 0) + 1 } : w))
            .sort((a, b) => b.votes - a.votes || (b.createdAt || 0) - (a.createdAt || 0))
        );
        audioEngine.playCoin();
        showToast(
          lt(
            `🔥 โหวตดันเกมสำเร็จ (+1)! เหลือสิทธิ์วันนี้ ${quotaRes.remaining}/${DAILY_SUPPORT_QUOTA_LIMIT} ครั้ง`,
            `🔥 Vote recorded (+1)! ${quotaRes.remaining}/${DAILY_SUPPORT_QUOTA_LIMIT} left today`,
            `🔥 投票しました (+1)！ 本日の残り ${quotaRes.remaining}/${DAILY_SUPPORT_QUOTA_LIMIT} 回`
          )
        );
        return true;
      } catch (err) {
        await rollbackDailyQuotaUse(quotaRes.prevDate, quotaRes.prevCount);
        showToast(`⚠️ โหวตไม่สำเร็จ: ${formatFirebaseError(err)}`);
        return false;
      }
    },
    [currentUser, lt, recordDailyQuotaUse, rollbackDailyQuotaUse, showToast]
  );

  const voteDiscordRequest = useCallback(
    async (threadId: string, title: string): Promise<boolean> => {
      if (!currentUser) {
        setLoginInfoMsg(
          lt(
            '🔐 กรุณาเข้าสู่ระบบ (Google / Facebook / Discord) ก่อนกดใจโหวตโพสต์ Discord ครับ',
            '🔐 Please sign in before voting on a Discord game request.',
            '🔐 Discordリクエストに投票するには先にログインしてください。'
          )
        );
        return false;
      }
      const cleanId = String(threadId || '').trim();
      const dbKey = `dc_${cleanId}`;
      if (!isSafeDbKey(cleanId) || !isSafeDbKey(dbKey) || !db) return false;
      const quotaRes = await recordDailyQuotaUse();
      if (!quotaRes.ok) return false;
      const safeTitle = String(title || 'Discord Game Request').trim().slice(0, 120) || 'Discord Game Request';
      try {
        const nodeRef = ref(db, `game_requests/${dbKey}`);
        const snap = await get(nodeRef);
        if (snap.exists()) {
          await set(ref(db, `game_requests/${dbKey}/votes`), increment(1));
        } else {
          await set(
            nodeRef,
            stripUndefinedDeep({
              source: 'discord',
              threadId: cleanId,
              title: safeTitle,
              votes: 1,
              byUid: currentUser.id,
              byName: (myUserRecord.customName || currentUser.name).slice(0, 40),
              createdAt: Date.now(),
            })
          );
        }
        setDiscordRequestVotes((prev) => ({
          ...prev,
          [cleanId]: (Number(prev[cleanId]) || 0) + 1,
        }));
        audioEngine.playHeartPop(1);
        showToast(
          lt(
            `💖 กดใจโหวตโพสต์ Discord สำเร็จ! เหลือสิทธิ์วันนี้ ${quotaRes.remaining}/${DAILY_SUPPORT_QUOTA_LIMIT} ครั้ง`,
            `💖 Voted on Discord request! ${quotaRes.remaining}/${DAILY_SUPPORT_QUOTA_LIMIT} left today`,
            `💖 Discordリクエストに投票しました！ 本日の残り ${quotaRes.remaining}/${DAILY_SUPPORT_QUOTA_LIMIT} 回`
          )
        );
        return true;
      } catch (err) {
        await rollbackDailyQuotaUse(quotaRes.prevDate, quotaRes.prevCount);
        showToast(`⚠️ โหวตโพสต์ Discord ไม่สำเร็จ: ${formatFirebaseError(err)}`);
        return false;
      }
    },
    [currentUser, lt, myUserRecord.customName, recordDailyQuotaUse, rollbackDailyQuotaUse, showToast]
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
      if (!isSafeDbKey(devId) || !db) return false;
      const quotaRes = await recordDailyQuotaUse();
      if (!quotaRes.ok) return false;
      try {
        await set(ref(db, `developers/${devId}/hearts`), increment(1));
        setDevelopers((prev) =>
          prev
            .map((d) => (d.id === devId ? { ...d, hearts: (Number(d.hearts) || 0) + 1 } : d))
            .sort((a, b) => b.hearts - a.hearts)
        );
        audioEngine.playHeartPop(2);
        showToast(
          lt(
            `💖 ส่งกำลังใจให้ผู้พัฒนาสำเร็จ! เหลือสิทธิ์วันนี้ ${quotaRes.remaining}/${DAILY_SUPPORT_QUOTA_LIMIT} ครั้ง`,
            `💖 Heart sent to creator! ${quotaRes.remaining}/${DAILY_SUPPORT_QUOTA_LIMIT} left today`,
            `💖 開発者へハートを送りました！ 本日の残り ${quotaRes.remaining}/${DAILY_SUPPORT_QUOTA_LIMIT} 回`
          )
        );
        return true;
      } catch (err) {
        await rollbackDailyQuotaUse(quotaRes.prevDate, quotaRes.prevCount);
        showToast(`⚠️ ส่งหัวใจไม่สำเร็จ: ${formatFirebaseError(err)}`);
        return false;
      }
    },
    [currentUser, lt, recordDailyQuotaUse, rollbackDailyQuotaUse, showToast]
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
        const safeCommentAvatar = sanitizeExternalImageUrl(myUserRecord.customAvatar || currentUser.avatar);
        const newComment = {
          uid: currentUser.id,
          name: (myUserRecord.customName || currentUser.name).slice(0, 40),
          avatar: safeCommentAvatar,
          text: cleanText,
          ts: Date.now(),
        };
        await set(cRef, newComment);
        if (cRef.key) {
          setDevelopers((prev) =>
            prev.map((d) =>
              d.id === devId
                ? { ...d, comments: { ...(d.comments || {}), [cRef.key as string]: newComment } }
                : d
            )
          );
        }
        audioEngine.playCoin();
        showToast('💬 ส่งคอมเมนต์ให้กำลังใจเรียบร้อย!');
        return true;
      } catch (err) {
        showToast(`⚠️ ส่งคอมเมนต์ไม่สำเร็จ: ${formatFirebaseError(err)}`);
        return false;
      }
    },
    [currentUser, lt, myUserRecord.customAvatar, myUserRecord.customName, showToast]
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
          accountName: (currentUser.name || '').slice(0, 80),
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
    toggleXmasTheme: () => setXmasThemeEnabled(false),
    siteLang,
    setSiteLang: (lang) => {
      if (isValidSiteLang(lang)) setSiteLangState(lang);
    },
    toggleSiteLang: () => setSiteLangState((l) => nextSiteLang(l)),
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
            'กรุณาเข้าสู่ระบบเพื่อบันทึกการ์ดโปรไฟล์และแสดงยศของคุณ',
            'Please sign in to save your profile card and display your rank.',
            'プロフィールカードやランクを保存するにはログインしてください。'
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
    discordRequestVotes,
    dailyQuotaLimit: dailyQuotaState.limit,
    dailyQuotaUsed: dailyQuotaState.used,
    dailyQuotaRemaining: dailyQuotaState.remaining,
    developers,
    donateSlips,
    thaiModHub,
    catalogGames,
    catalogLoading,
    catalogError,
    catalogStale,
    catalogUpdatedAt,
    refreshCatalog,
    hubVersionInfo,
    hubVersionLoading,
    refreshHubVersion,
    isInThaiModHubApp,
    evalGames,
    customEvalGames,
    posts,
    quizQuestions,
    quizLoadDiagnostics,
    quizLeaderboard,
    quizCrystalToday,
    quizSettings,
    quizReports,
    dailyQuizDoneDate,
    quizTestMode,
    setQuizTestMode,
    lkArchive,
    dbConnected,

    myUserRecord,
    effectiveTier,
    clickCheerHeart,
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
    dismissToast,

    adminResetProfile,
    adminToggleBanProfile,
    adminSetUserRoleTier,
    adminApproveSlip,
    adminRejectSlip,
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
    adminToggleHideProject,
    adminDeleteProject,
    adminSaveDeveloper,
    adminDeleteDeveloper,
    adminAddWish,
    adminDeleteWish,
    voteWish,
    voteDiscordRequest,
    sendDevHeart,
    addDevComment,
    submitSlip,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
