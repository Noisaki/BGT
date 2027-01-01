export type PageId =
  | 'home'
  | 'projects'
  | 'updates'
  | 'vote'
  | 'rank'
  | 'eval'
  | 'donate'
  | 'dev'
  | 'quiz';

export type AuthProviderType = 'discord' | 'google' | 'facebook';

export interface CurrentUser {
  id: string;
  provider: AuthProviderType;
  name: string;
  username?: string;
  avatar: string;
  roleTier: number;
  roleName: string;
  roleShort: string;
  roles?: string[];
  isVoteAdmin: boolean;
  isGuest?: false;
}

export interface UserRecord {
  name?: string;
  customName?: string;
  avatar?: string;
  customAvatar?: string;
  banner?: string;
  bannerPosX?: number;
  bannerPosY?: number;
  bannerZoom?: number;
  cardBg?: string;
  cardFrameStyle?: string;
  lowRatingStrikes?: number;
  bio?: string;
  decoration?: string;
  equippedTitle?: string;
  roleTier?: number;
  donateAmount?: number;
  heartsClicked?: number;
  votePoints?: number;
  devHeartsGiven?: number;
  devSupporter?: boolean;
  pawPoints?: number;
  ecoDate?: string;
  ecoFarmToday?: number;
  ecoVotesToday?: number;
  dailyQuotaDate?: string;
  dailyQuotaCount?: number;
  ecoCommentBonus?: boolean;
  ecoEvalBonus?: boolean;
  ecoMigrated?: boolean;
  lastCheckinDate?: string;
  checkinStreak?: number;
  totalCheckins?: number;
  unlockedHorrorRole?: boolean;
  horrorTier?: number;
  unlockedCurseKing?: boolean;
  autoClickTier?: number;
  quizCrystalDate?: string;
  quizCrystalToday?: number;
  quizBestScore?: number;
  profileBanned?: boolean;
  achievements?: {
    unlocked?: Record<string, boolean | number>;
    claimed?: Record<string, boolean | number>;
    pinned?: string[];
  };
  xmasGiftCountV2?: number;
  xmasWorkshopBonusExp?: number;
  xmasBagLv?: number;
  xmasLuckLv?: number;
  xmasElfSpeedLv?: number;
  xmasElfCountLv?: number;
  xmasAdventLastDate?: string;
  xmasSendDate?: string;
  xmasSendCountToday?: number;
  xmasStars?: number;
  xmasInbox?: Record<string, XmasInboxGift>;
  xmasInboxDate?: string;
  xmasInboxCount?: number;
  lkPoints?: number;
  [key: string]: unknown;
}

export interface XmasInboxGift {
  id?: string;
  fromUid: string;
  fromName: string;
  tier: 'common' | 'rare' | 'epic' | 'legend' | 'mythic';
  label: string;
  pts: number;
  wishMsg?: string;
  ts: number;
  opened?: boolean;
}

export interface RoleTier {
  tier: number;
  id: string;
  name: string;
  short: string;
  need: string;
}

export interface EvalGame {
  id?: string;
  name: string;
  tag: 'VN' | 'RPG';
  img: string;
  isCustom?: boolean;
  hidden?: boolean;
  createdAt?: number;
}

export interface ItchGame {
  id: string | number;
  title: string;
  url: string;
  cover?: string;
  downloads?: number;
  views?: number;
  likes?: number;
  shortText?: string;
  tag?: string;
}

export interface ItchStats {
  totalGames?: number;
  totalViews?: number;
  totalDownloads?: number;
  memberCount?: number;
  updatedAt?: number;
  games?: ItchGame[];
}

export type ProjectStatus =
  | 'translating'
  | 'qc'
  | 'testing'
  | 'updating'
  | 'paused'
  | 'completed'
  | 'released'
  | 'updated';

export interface TranslationProject {
  id: string;
  title: string;
  status: ProjectStatus;
  progress: number;
  cover?: string;
  url?: string;
  devName?: string;
  pinned?: boolean;
  hidden?: boolean;
  hypeCount?: number;
  note?: string;
  licenseImg?: string;
  previewImgs?: string[];
  updatedAt?: number;
  genre?: string;
}

export interface ThaiModHubConfig {
  title: string;
  subtitle: string;
  description: string;
  version: string;
  pcUrl: string;
  mobileUrl: string;
  cover: string;
  updatedAt?: number;
}

export type CommunityPostCategory = 'game' | 'app' | 'general';

export interface CommunityPost {
  id: string;
  title: string;
  body: string;
  category?: CommunityPostCategory;
  image?: string;
  linkUrl?: string;
  linkLabel?: string;
  pinned?: boolean;
  createdAt: number;
  updatedAt?: number;
}

export interface GameWishItem {
  id: string;
  title: string;
  cover?: string;
  url?: string;
  hostLabel?: string;
  note?: string;
  genre?: string;
  votes: number;
  byUid?: string;
  byName?: string;
  createdAt?: number;
  source?: 'web' | 'discord';
  threadId?: string;
}

export interface DeveloperItem {
  id: string;
  name: string;
  role?: string;
  bio?: string;
  avatar?: string;
  banner?: string;
  url?: string;
  xUrl?: string;
  hearts: number;
  comments?: Record<string, DevComment>;
}

export interface DevComment {
  id?: string;
  uid: string;
  name: string;
  avatar?: string;
  text: string;
  ts: number;
}

export interface DonateSlip {
  id: string;
  uid: string;
  name: string;
  accountName?: string;
  amount: number;
  note?: string;
  imageData: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: number;
  reviewedAt?: number;
  approvedTier?: string;
  approvedSupporterId?: string;
}

export interface AvatarDecoration {
  id: string;
  name: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary' | 'limited' | 'mythic';
  rarityLabel: string;
  reqText: string;
  isSecret?: boolean;
  svg: string;
  image?: string;
  imageClassName?: string;
}

export interface AchievementItem {
  id: string;
  icon: string;
  title: string;
  desc: string;
  reward: number;
  rarity: 'common' | 'rare' | 'epic' | 'secret';
  secret: boolean;
}

export interface CapsuleItem {
  id: string;
  group: 'more' | 'less' | 'lose';
  ballCls: string;
  badge: string;
  name: string;
  pts: number;
  weight: number;
}

export interface GachaPullLog {
  id: string;
  badge: string;
  name: string;
  pts: number;
  group: 'more' | 'less' | 'lose';
  ts: number;
}

export interface WorkshopStats {
  realGifts: number;
  bonusExp: number;
  exp: number;
  lv: number;
  craftMs: number;
  craftSec: string;
  rareChance: number;
  commonPts: number;
  bagLv: number;
  maxBag: number;
  luckLv: number;
  epicChance: number;
  legChance: number;
  elfSpeedLv: number;
  elfCountLv: number;
  elfIntervalSec: number;
  elfBatch: number;
}

export interface ConfirmDialogState {
  open: boolean;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
  promptPlaceholder?: string;
  promptDefault?: string;
  onConfirm: (inputValue?: string) => void;
}
