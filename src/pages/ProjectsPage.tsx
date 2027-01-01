import { useMemo, useState } from 'react';
import {
  Camera,
  ChevronDown,
  Clock,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Flame,
  Megaphone,
  MessageCircle,
  PartyPopper,
  Pencil,
  Pin,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Trophy,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { OFFICIAL_LINKS, PROJECT_STATUS_META } from '../lib/constants';
import {
  formatCompactLang,
  getProjectStatusLabel,
  getThaiModHubText,
  pickLang,
  type SiteLang,
} from '../lib/i18n';
import {
  findFallbackGameCover,
  isVerifiedVoteAdmin,
  sanitizeSafeHref,
  sanitizeSafeImageSrc,
} from '../lib/rules';
import { matchesArchive666Query } from '../lib/horror';
import {
  THAI_MOD_HUB_FALLBACK_VERSION,
  type ThaiModHubGame,
} from '../lib/thaiModHubCatalog';
import {
  STATUS_BAR_COLORS,
  STATUS_DOT_COLORS,
  formatRelativeUpdate,
  isActivelyWorkingStatus,
  isActiveWipStatus,
} from '../components/ActiveTranslationSpotlight';
import { SmartImage } from '../components/SmartImage';
import {
  CatalogErrorBanner,
  CatalogSkeletonGrid,
  ThaiModHubDownloadButtons,
  ThaiModHubGameCard,
  ThaiModHubGameModal,
  ThaiModHubReleaseNotesBar,
} from '../components/ThaiModHubCatalog';
import {
  DiscordAnnounceModal,
  type DiscordAnnounceCandidate,
} from '../components/DiscordAnnounceModal';
import {
  ProjectCompleteModal,
  isProjectCompleteOrReleased,
} from '../components/ProjectCompleteModal';
import { ProgressCardExportModal } from '../components/ProgressCardExportModal';
import { CatalogAdminControls } from '../components/CatalogAdminControls';
import { ProjectDevlogModal } from '../components/GameDevlogsSection';
import { buildCatalogGameAnnounceCandidate } from '../lib/discordAnnounce';
import { findUpdateForGame, useGameUpdates, type GameUpdateRecord } from '../lib/updates';
import type { TranslationProject } from '../lib/types';

type FilterStatus = 'all' | 'translating' | 'updating' | 'qc' | 'testing' | 'paused' | 'completed' | 'hidden';

const ACCORDION_ITEMS: Record<SiteLang, { title: string; body: string }[]> = {
  th: [
    {
      title: '🚀 วิธีติดตั้งเกมแปลไทยผ่าน Thai Mod Hub (PC & มือถือ)',
      body: '1. กดปุ่มดาวน์โหลดให้ตรงกับอุปกรณ์ของคุณ (Windows, macOS, Linux หรือ Android)\n2. เปิดตัวโหลด Thai Mod Hub แล้วเลือกเกมแปลไทยที่ต้องการ\n3. ระบบจะติดตั้งและอัปเดตแพตช์ภาษาไทยให้อัตโนมัติ ไม่ต้องแตกไฟล์เอง!',
    },
    {
      title: '🏷️ ความหมายของป้ายสถานะงานแปล',
      body: '• กำลังแปล: กำลังแปลเนื้อเรื่องและบทสนทนาเป็นภาษาไทย\n• ตรวจคำ / QC: แปลเสร็จแล้ว กำลังเกลาภาษาและเช็กคำผิด\n• ทดสอบบั๊ก: นำเข้าเกมเพื่อตรวจสระลอยและทดสอบการเล่นจริง\n• กำลังอัปเดต: ตัวเกมต้นฉบับออกเวอร์ชันใหม่ กำลังแปลเนื้อหาส่วนเพิ่ม',
    },
    {
      title: '📜 นโยบายลิขสิทธิ์ & การแจ้งคำผิด',
      body: 'ทุกโปรเจกต์แปลไทยได้รับอนุญาตจากผู้พัฒนาต้นฉบับอย่างถูกต้อง และเปิดให้เล่นฟรี 100% หากพบคำผิดหรือบั๊กสระลอย สามารถแจ้งได้ที่หน้า "ประเมิน" หรือใน Discord ได้ตลอดครับ',
    },
  ],
  en: [
    {
      title: '🚀 How to Install Thai Patches via Thai Mod Hub (PC & Mobile)',
      body: '1. Click the download button for your device (Windows, macOS, Linux, or Android).\n2. Open Thai Mod Hub and select the game you want to play in Thai.\n3. Patches are automatically installed and kept up to date—no manual extraction needed!',
    },
    {
      title: '🏷️ Translation Status Labels',
      body: '• Translating: Actively translating story and dialogue into Thai.\n• QC / Editing: First draft complete; polishing prose and proofreading.\n• Testing: Imported into the game for font alignment and QA playtesting.\n• Updating: Translating newly released content from the original game.',
    },
    {
      title: '📜 Licensing Policy & Bug Reports',
      body: 'Every translation is officially permitted by the original creators and 100% free. Report typos or display issues anytime on the Review page or in Discord.',
    },
  ],
  ja: [
    {
      title: '🚀 Thai Mod Hub でのインストール方法（PC・モバイル）',
      body: '1. お使いの端末（Windows・macOS・Linux・Android）のダウンロードボタンを押します。\n2. Thai Mod Hub を開き、遊びたいタイ語翻訳ゲームを選択します。\n3. パッチの適用と更新が自動で行われ、手動解凍は不要です！',
    },
    {
      title: '🏷️ ステータス表示の意味',
      body: '• 翻訳中：ストーリーと台詞をタイ語へ翻訳しています。\n• 校正 / QC：初稿完了後、表現の調整と誤字チェックを実施中。\n• テスト中：ゲームに組み込んで表示崩れや動作を確認中。\n• 更新中：原作アップデートに伴う追加テキストを翻訳中。',
    },
    {
      title: '📜 許諾ポリシーと不具合報告',
      body: 'すべての翻訳は原作開発者の許可を得て100%無料で公開しています。誤字や不具合は「評価」ページまたはDiscordからいつでもご報告ください。',
    },
  ],
  ko: [
    {
      title: '🚀 Thai Mod Hub로 태국어 패치 설치하기 (PC · 모바일)',
      body: '1. 사용 중인 기기(Windows, macOS, Linux 또는 Android)에 맞는 다운로드 버튼을 누르세요.\n2. Thai Mod Hub를 열고 태국어로 플레이할 게임을 선택하세요.\n3. 수동으로 압축을 풀 필요 없이 패치가 자동으로 설치되고 업데이트됩니다!',
    },
    {
      title: '🏷️ 번역 상태 라벨 안내',
      body: '• 번역 중: 스토리와 대사를 태국어로 번역하고 있습니다.\n• 교정 / QC: 초벌 번역 완료 후 문장을 다듬고 오타를 검수 중입니다.\n• 테스트 중: 게임에 적용해 폰트 깨짐과 실제 플레이를 점검 중입니다.\n• 업데이트 중: 원작 업데이트로 추가된 내용을 번역하고 있습니다.',
    },
    {
      title: '📜 라이선스 정책 및 오류 제보',
      body: '모든 번역 프로젝트는 원작 개발자의 공식 허가를 받아 100% 무료로 공개됩니다. 오타나 표시 오류는 "리뷰" 페이지 또는 Discord로 언제든 제보해 주세요.',
    },
  ],
  zh: [
    {
      title: '🚀 通过 Thai Mod Hub 安装泰语补丁（PC · 移动端）',
      body: '1. 点击适合你设备（Windows、macOS、Linux 或 Android）的下载按钮。\n2. 打开 Thai Mod Hub 并选择想要游玩的泰语汉化游戏。\n3. 补丁会自动安装并保持最新，无需手动解压！',
    },
    {
      title: '🏷️ 翻译状态标签说明',
      body: '• 翻译中：正在将剧情与对话翻译成泰语。\n• 校对 / 润色：初稿完成，正在润色语句与检查错字。\n• 测试中：已导入游戏进行字体排版与实机测试。\n• 更新中：原作已发布新版本，正在翻译新增内容。',
    },
    {
      title: '📜 授权政策与问题反馈',
      body: '所有汉化项目均获得原作开发者正式授权并 100% 免费发布。如发现错字或显示异常，可随时在“评价”页面或 Discord 反馈。',
    },
  ],
};

export function ProjectsPage() {
  const {
    siteLang,
    projects,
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
    hypeProject,
    currentUser,
    adminToggleHideProject,
    adminDeleteProject,
    openAdminEditor,
    openConfirm,
    triggerHorrorMode,
    showToast,
  } = useApp();
  const t = <T,>(values: { th: T; en: T; ja: T; ko?: T; zh?: T }) => pickLang(siteLang, values);

  type CatalogFilter = 'all' | 'vn' | 'rpg' | 'updated';
  const [catalogFilter, setCatalogFilter] = useState<CatalogFilter>('all');
  const [catalogSearch, setCatalogSearch] = useState('');
  const [filter, setFilter] = useState<FilterStatus>('all');
  const [search, setSearch] = useState('');
  const [openAcc, setOpenAcc] = useState<number | null>(0);
  const [selectedCatalogGame, setSelectedCatalogGame] = useState<ThaiModHubGame | null>(null);
  const [announceCandidate, setAnnounceCandidate] = useState<DiscordAnnounceCandidate | null>(null);
  const [celebrateProject, setCelebrateProject] = useState<TranslationProject | null>(null);
  const [exportProject, setExportProject] = useState<TranslationProject | null>(null);
  const [selectedDevlogRecord, setSelectedDevlogRecord] = useState<GameUpdateRecord | null>(null);
  const { bySlug: updatesBySlug } = useGameUpdates();
  const isAdmin = isVerifiedVoteAdmin(currentUser);
  const localizedHub = getThaiModHubText(thaiModHub, siteLang);

  const handleAnnounceCatalogGame = (game: ThaiModHubGame) => {
    const matchedUpdate = findUpdateForGame(updatesBySlug, {
      id: game.id,
      title: game.name,
      url: game.storeUrl || game.legacyItchUrl,
      storeUrl: game.storeUrl,
      legacyItchUrl: game.legacyItchUrl,
    });
    setSelectedCatalogGame(null);
    setAnnounceCandidate(buildCatalogGameAnnounceCandidate(game, matchedUpdate));
  };

  const catalogCounts = useMemo(() => {
    const isRpg = (cat: string) => /rpg/i.test(cat);
    const isVn = (cat: string) => /visual|vn/i.test(cat) || !isRpg(cat);
    return {
      all: catalogGames.length,
      vn: catalogGames.filter((g) => isVn(g.category)).length,
      rpg: catalogGames.filter((g) => isRpg(g.category)).length,
      updated: catalogGames.filter((g) => g.isNewUpdate).length,
    };
  }, [catalogGames]);

  const filteredCatalogGames = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    const isRpg = (cat: string) => /rpg/i.test(cat);
    const isVn = (cat: string) => /visual|vn/i.test(cat) || !isRpg(cat);
    return catalogGames
      .filter((g) => {
        if (catalogFilter === 'vn') return isVn(g.category);
        if (catalogFilter === 'rpg') return isRpg(g.category);
        if (catalogFilter === 'updated') return g.isNewUpdate;
        return true;
      })
      .filter((g) =>
        !q
          ? true
          : g.name.toLowerCase().includes(q) ||
            g.developer.toLowerCase().includes(q) ||
            g.category.toLowerCase().includes(q) ||
            g.tags.some((tag) => tag.toLowerCase().includes(q))
      )
      .sort((a, b) => Number(b.isNewUpdate) - Number(a.isNewUpdate));
  }, [catalogFilter, catalogGames, catalogSearch]);

  const catalogFilterItems: [CatalogFilter, string, number][] = [
    ['all', t({ th: 'ทั้งหมด', en: 'All', ja: 'すべて', ko: '전체', zh: '全部' }), catalogCounts.all],
    ['vn', 'VN', catalogCounts.vn],
    ['rpg', 'RPG', catalogCounts.rpg],
    ['updated', t({ th: 'อัปเดตล่าสุด', en: 'Updated', ja: '最新更新', ko: '최신 업데이트', zh: '最新更新' }), catalogCounts.updated],
  ];

  const handleCheckHubUpdate = async () => {
    const info = await refreshHubVersion(true);
    if (info) {
      showToast(
        t({
          th: `✅ Thai Mod Hub เวอร์ชันล่าสุดคือ ${info.version}`,
          en: `✅ Latest Thai Mod Hub version is ${info.version}`,
          ja: `✅ 最新バージョンは ${info.version} です`,
          ko: `✅ 최신 Thai Mod Hub 버전은 ${info.version}입니다`,
          zh: `✅ 最新版 Thai Mod Hub 为 ${info.version}`,
        })
      );
    } else {
      showToast(
        t({
          th: '⚠️ ตรวจสอบอัปเดตไม่สำเร็จ กรุณาลองใหม่อีกครั้ง',
          en: '⚠️ Could not check for updates right now.',
          ja: '⚠️ 更新を確認できませんでした。',
          ko: '⚠️ 업데이트를 확인할 수 없습니다. 다시 시도해 주세요.',
          zh: '⚠️ 暂时无法检查更新，请稍后重试。',
        })
      );
    }
  };

  const statusCounts = useMemo(() => {
    const visibleWip = projects.filter((p) => !p.hidden && isActiveWipStatus(p.status));
    const visibleCompleted = projects.filter(
      (p) =>
        !p.hidden &&
        (p.status === 'completed' || p.status === 'released' || p.status === 'updated')
    );
    const hiddenProjects = projects.filter((p) => Boolean(p.hidden));
    return {
      all: visibleWip.length,
      translating: visibleWip.filter((p) => p.status === 'translating').length,
      updating: visibleWip.filter((p) => p.status === 'updating').length,
      qc: visibleWip.filter((p) => p.status === 'qc').length,
      testing: visibleWip.filter((p) => p.status === 'testing').length,
      paused: visibleWip.filter((p) => p.status === 'paused').length,
      completed: visibleCompleted.length,
      hidden: hiddenProjects.length,
    };
  }, [projects]);

  const wipProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    const order: Record<string, number> = {
      translating: 0,
      testing: 1,
      qc: 2,
      updating: 3,
      paused: 4,
      completed: 5,
      released: 6,
      updated: 7,
    };
    return projects
      .filter((p) => {
        if (filter === 'hidden') return Boolean(p.hidden);
        if (p.hidden) return false;
        if (filter === 'completed') {
          return p.status === 'completed' || p.status === 'released' || p.status === 'updated';
        }
        if (!isActiveWipStatus(p.status)) return false;
        return filter === 'all' ? true : p.status === filter;
      })
      .filter((p) =>
        !q ? true : p.title.toLowerCase().includes(q) || (p.devName || '').toLowerCase().includes(q)
      )
      .sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
        const oa = order[a.status] ?? 9;
        const ob = order[b.status] ?? 9;
        if (oa !== ob) return oa - ob;
        return (b.progress || 0) - (a.progress || 0);
      });
  }, [filter, projects, search]);

  const filterItems: [FilterStatus, string, number][] = [
    ['all', t({ th: '🌟 ทั้งหมด', en: '🌟 All', ja: '🌟 すべて', ko: '🌟 전체', zh: '🌟 全部' }), statusCounts.all],
    ['translating', t({ th: '✍️ กำลังแปล', en: '✍️ Translating', ja: '✍️ 翻訳中', ko: '✍️ 번역 중', zh: '✍️ 翻译中' }), statusCounts.translating],
    ['updating', t({ th: '🔄 อัปเดต', en: '🔄 Updating', ja: '🔄 更新中', ko: '🔄 업데이트 중', zh: '🔄 更新中' }), statusCounts.updating],
    ['qc', '🔍 QC', statusCounts.qc],
    ['testing', t({ th: '🧪 ทดสอบ', en: '🧪 Testing', ja: '🧪 テスト', ko: '🧪 테스트 중', zh: '🧪 测试中' }), statusCounts.testing],
    ['paused', t({ th: '⏸️ พัก', en: '⏸️ Paused', ja: '⏸️ 停止', ko: '⏸️ 일시 중단', zh: '⏸️ 暂停' }), statusCounts.paused],
    ['completed', t({ th: '🏁 เสร็จแล้ว', en: '🏁 Completed', ja: '🏁 完了', ko: '🏁 완료', zh: '🏁 已完成' }), statusCounts.completed],
    ...(isAdmin
      ? ([['hidden', t({ th: '🙈 ซ่อนไว้', en: '🙈 Hidden', ja: '🙈 非表示', ko: '🙈 숨김', zh: '🙈 已隐藏' }), statusCounts.hidden]] as [FilterStatus, string, number][])
      : []),
  ];

  return (
    <div className="space-y-8">
      {/* Thai Mod Hub Hero Downloader */}
      <section className="rounded-3xl border border-emerald-500/35 bg-gradient-to-br from-emerald-950/90 via-slate-900 to-sky-950/85 text-white overflow-hidden relative shadow-xl">
        {sanitizeSafeImageSrc(thaiModHub.cover) && (
          <>
            <img
              src={sanitizeSafeImageSrc(thaiModHub.cover)}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 w-full h-full object-cover opacity-25 pointer-events-none"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/75 to-slate-950/55 pointer-events-none" />
          </>
        )}
        <div className="relative z-10 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[11px] font-bold">
                <Download className="w-3.5 h-3.5" />
                {t({ th: 'ศูนย์รวมดาวน์โหลดเกมแปลไทย', en: 'Thai Game Patch Hub', ja: 'タイ語パッチ配布ハブ', ko: '태국어 패치 다운로드 허브', zh: '泰语汉化补丁中心' })}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-white/15 border border-white/15 text-xs font-num font-bold text-sky-200">
                {hubVersionInfo?.version ||
                  (thaiModHub.version && thaiModHub.version !== 'Latest'
                    ? thaiModHub.version
                    : THAI_MOD_HUB_FALLBACK_VERSION)}
              </span>
              {isInThaiModHubApp && (
                <span className="px-2.5 py-0.5 rounded-full bg-sky-500/20 border border-sky-400/40 text-sky-200 text-[11px] font-semibold">
                  {t({ th: 'กำลังเปิดในแอป', en: 'In-App Mode', ja: 'アプリ内表示', ko: '앱 내 보기', zh: '应用内模式' })}
                </span>
              )}
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => openAdminEditor('hub')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/25 border border-amber-400/50 text-amber-200 text-[11px] font-bold hover:bg-amber-500/35 cursor-pointer"
                >
                  <Pencil className="w-3 h-3" />
                  <span>{t({ th: 'แก้ไข Thai Mod Hub', en: 'Edit Thai Mod Hub', ja: 'Hubを編集', ko: 'Thai Mod Hub 편집', zh: '编辑 Thai Mod Hub' })}</span>
                </button>
              )}
            </div>
            <h1 className="font-display font-bold text-3xl sm:text-4xl tracking-tight">
              {localizedHub.title}
            </h1>
            <p className="text-sm font-semibold text-emerald-300">{localizedHub.subtitle}</p>
            <p className="text-xs sm:text-sm text-slate-200/85 leading-relaxed">
              {localizedHub.description}
            </p>
          </div>

          <div className="shrink-0 w-full sm:w-auto lg:min-w-[290px]">
            {isInThaiModHubApp ? (
              <button
                type="button"
                onClick={() => void handleCheckHubUpdate()}
                disabled={hubVersionLoading}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-bold text-sm transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${hubVersionLoading ? 'animate-spin' : ''}`} />
                <span>{t({ th: 'เช็กอัปเดต', en: 'Check for Updates', ja: '更新を確認', ko: '업데이트 확인', zh: '检查更新' })}</span>
              </button>
            ) : (
              <div className="space-y-2">
                <p className="text-[11px] font-semibold text-emerald-200/90 lg:text-right">
                  {t({
                    th: 'ดาวน์โหลดตัวติดตั้ง Thai Mod Hub',
                    en: 'Download Thai Mod Hub',
                    ja: 'Thai Mod Hub をダウンロード',
                    ko: 'Thai Mod Hub 설치 파일 다운로드',
                    zh: '下载 Thai Mod Hub 安装包',
                  })}
                </p>
                <ThaiModHubDownloadButtons variant="hero" />
              </div>
            )}
          </div>
        </div>
        <ThaiModHubReleaseNotesBar fallbackVersion={thaiModHub.version} />
      </section>

      {/* Central Thai Mod Hub Game Catalog (GitHub games.json) */}
      <section className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold tracking-wide text-emerald-600 dark:text-emerald-400">
              THAI MOD HUB CATALOG
            </span>
            <h2 className="font-display font-bold text-xl sm:text-2xl text-slate-900 dark:text-white">
              {t({
                th: `🎮 เกมแปลไทยพร้อมติดตั้ง (${filteredCatalogGames.length})`,
                en: `🎮 Ready-to-Install Thai Games (${filteredCatalogGames.length})`,
                ja: `🎮 インストール可能なタイ語ゲーム (${filteredCatalogGames.length})`,
                ko: `🎮 설치 가능한 태국어 게임 (${filteredCatalogGames.length})`,
                zh: `🎮 可直接安装的泰语游戏 (${filteredCatalogGames.length})`,
              })}
            </h2>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full lg:w-auto">
            <div className="relative flex-1 sm:flex-none">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                placeholder={t({ th: 'ค้นหาเกมพร้อมติดตั้ง...', en: 'Search ready games...', ja: 'ゲームを検索...', ko: '설치 가능 게임 검색...', zh: '搜索可安装游戏...' })}
                className="pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2E] text-xs w-full sm:w-52 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>

            <button
              type="button"
              onClick={() => void refreshCatalog(true)}
              disabled={catalogLoading}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2E] hover:border-emerald-500/50 text-xs font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-60 cursor-pointer transition-colors shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${catalogLoading ? 'animate-spin' : ''}`} />
              <span>{t({ th: 'รีเฟรชรายการ', en: 'Refresh', ja: '更新', ko: '새로고침', zh: '刷新' })}</span>
            </button>
          </div>
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1 bgt-scroll">
          {catalogFilterItems.map(([key, label, count]) => (
            <button
              key={key}
              type="button"
              onClick={() => setCatalogFilter(key)}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                catalogFilter === key
                  ? 'bg-emerald-500 text-slate-950 shadow-sm'
                  : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2E] text-slate-600 dark:text-slate-300 hover:border-emerald-500/40'
              }`}
            >
              <span>{label}</span>
              <span
                className={`font-num text-[10px] font-bold px-1.5 py-0.2 rounded-full ${
                  catalogFilter === key
                    ? 'bg-slate-950/15 text-slate-950'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                }`}
              >
                {count}
              </span>
            </button>
          ))}
        </div>

        {catalogError && (
          <CatalogErrorBanner
            error={catalogError}
            stale={catalogStale}
            cachedAt={catalogUpdatedAt}
            loading={catalogLoading}
            onRetry={() => void refreshCatalog(true)}
          />
        )}

        {catalogLoading && catalogGames.length === 0 ? (
          <CatalogSkeletonGrid count={4} />
        ) : filteredCatalogGames.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            {catalogError
              ? t({
                  th: 'ยังไม่พบรายการเกมเนื่องจากเชื่อมต่อคลังข้อมูลไม่สำเร็จ กรุณากด "ลองใหม่" ด้านบนครับ',
                  en: 'No games loaded due to a connection error. Please click Retry above.',
                  ja: '接続エラーのためゲーム一覧を表示できません。上の「再試行」を押してください。',
                  ko: '연결 오류로 게임 목록을 불러오지 못했습니다. 위의 "다시 시도"를 눌러주세요.',
                  zh: '因连接失败暂无法加载游戏列表，请点击上方的“重试”。',
                })
              : t({
                  th: 'ไม่พบเกมที่ตรงกับคำค้นหาในขณะนี้',
                  en: 'No games matched your search.',
                  ja: '検索条件に一致するゲームが見つかりません。',
                  ko: '검색 조건과 일치하는 게임이 없습니다.',
                  zh: '未找到符合搜索条件的游戏。',
                })}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {filteredCatalogGames.map((game) => (
              <ThaiModHubGameCard
                key={game.id}
                game={game}
                onSelect={setSelectedCatalogGame}
                onAnnounceDiscord={isAdmin ? handleAnnounceCatalogGame : undefined}
              />
            ))}
          </div>
        )}
        <CatalogAdminControls />
      </section>

      {/* Active WIP Translation Tracker */}
      <section className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold tracking-wide text-emerald-600 dark:text-emerald-400">
              TRANSLATION TRACKER
            </span>
            <h2 className="font-display font-bold text-xl sm:text-2xl text-slate-900 dark:text-white">
              {t({
                th: `⚡ โปรเจกต์ที่กำลังแปล & อัปเดต (${wipProjects.length})`,
                en: `⚡ Active & Updating Projects (${wipProjects.length})`,
                ja: `⚡ 翻訳中・更新中プロジェクト (${wipProjects.length})`,
                ko: `⚡ 번역 및 업데이트 진행 중 (${wipProjects.length})`,
                zh: `⚡ 翻译与更新中项目 (${wipProjects.length})`,
              })}
            </h2>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full md:w-auto">
            <div className="relative flex-1 sm:flex-none">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearch(val);
                  if (matchesArchive666Query(val)) {
                    triggerHorrorMode(1, 'search_666', val);
                  }
                }}
                placeholder={t({ th: 'ค้นหาชื่อโปรเจกต์...', en: 'Search projects...', ja: 'プロジェクト検索...', ko: '프로젝트 검색...', zh: '搜索项目...' })}
                className="pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2E] text-xs w-full sm:w-56 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>
            {isAdmin && (
              <button
                type="button"
                onClick={() => openAdminEditor('projects')}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-700 dark:text-amber-300 text-xs font-bold cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t({ th: 'เพิ่ม/จัดการโปรเจกต์', en: 'Manage Projects', ja: 'プロジェクト管理', ko: '프로젝트 관리', zh: '管理项目' })}</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1 bgt-scroll">
          {filterItems.map(([key, label, count]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                filter === key
                  ? 'bg-emerald-600 text-white'
                  : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2E] text-slate-600 dark:text-slate-300 hover:border-emerald-500/40'
              }`}
            >
              <span>{label}</span>
              <span
                className={`font-num text-[10px] font-bold px-1.5 py-0.2 rounded-full ${
                  filter === key ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                }`}
              >
                {count}
              </span>
            </button>
          ))}
        </div>

        {wipProjects.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            {t({
              th: 'ยังไม่มีโปรเจกต์ในสถานะที่เลือกในขณะนี้ เกมที่แปลเสร็จทั้งหมดดาวน์โหลดได้ผ่าน Thai Mod Hub ด้านบนครับ',
              en: 'No projects in this status right now. All completed games are available via Thai Mod Hub above.',
              ja: 'このステータスのプロジェクトはありません。公開済みの作品は上のThai Mod Hubから入手できます。',
              ko: '현재 선택한 상태의 프로젝트가 없습니다. 완료된 게임은 위의 Thai Mod Hub에서 다운로드할 수 있습니다.',
              zh: '当前状态下暂无项目，已完成的作品均可通过上方 Thai Mod Hub 下载。',
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {wipProjects.map((p) => {
              const meta = PROJECT_STATUS_META[p.status] || PROJECT_STATUS_META.translating;
              const isWorking = isActivelyWorkingStatus(p.status);
              const clampedProgress = Math.max(0, Math.min(100, Math.round(Number(p.progress) || 0)));
              const isComplete = isProjectCompleteOrReleased({ status: p.status, progress: clampedProgress });
              const relTime = formatRelativeUpdate(p.updatedAt, siteLang);
              const matchedDevlog = findUpdateForGame(updatesBySlug, {
                id: p.id,
                title: p.title,
                url: p.url,
              });
              return (
                <article
                  key={p.id}
                  className={`group relative rounded-2xl border bg-gradient-to-br from-slate-900 via-slate-900 text-white overflow-hidden flex flex-col min-h-[250px] shadow-md hover:shadow-xl transition-all ${
                    isComplete
                      ? 'border-amber-400/55 to-amber-950/55 hover:border-amber-300/80 shadow-amber-500/10'
                      : 'border-slate-700/70 to-emerald-950/80 hover:border-emerald-400/60'
                  }`}
                >
                  {isComplete && (
                    <div
                      aria-hidden="true"
                      className="relative z-20 h-1 w-full overflow-hidden bgt-gold-sheen"
                      style={{
                        background: 'linear-gradient(90deg, #D4AF37 0%, #FDE047 45%, #10B981 100%)',
                      }}
                    />
                  )}
                  {/* Full-bleed cover background with dark readable overlay */}
                  {sanitizeSafeImageSrc(p.cover) || findFallbackGameCover(p.title) ? (
                    <div className="absolute inset-0 overflow-hidden pointer-events-none">
                      <SmartImage
                        src={p.cover}
                        fallbackSrc={findFallbackGameCover(p.title)}
                        alt={p.title}
                        variant="banner"
                        className="w-full h-full object-cover scale-[1.01] group-hover:scale-105 transition-transform duration-500"
                      />
                    </div>
                  ) : (
                    <div
                      aria-hidden="true"
                      className={`absolute inset-0 pointer-events-none ${
                        isComplete
                          ? 'bg-[radial-gradient(circle_at_top_right,rgba(212,175,55,0.32),transparent_55%),radial-gradient(circle_at_bottom_left,rgba(16,185,129,0.28),transparent_55%)]'
                          : 'bg-[radial-gradient(circle_at_top_right,rgba(16,185,129,0.28),transparent_55%),radial-gradient(circle_at_bottom_left,rgba(56,189,248,0.22),transparent_55%)]'
                      }`}
                    />
                  )}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/75 to-slate-950/45 pointer-events-none"
                  />

                  {/* Foreground content */}
                  <div className="relative z-10 p-4 sm:p-5 flex-1 flex flex-col">
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {isComplete && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-400/20 border border-amber-300/50 text-amber-200 text-[10px] font-bold backdrop-blur-md">
                            <Trophy className="w-3 h-3 text-amber-300" />
                            <span>{t({ th: 'สมบูรณ์', en: 'Complete', ja: '完了', ko: '완료', zh: '完成' })}</span>
                          </span>
                        )}
                        {p.pinned && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[10px] font-bold shadow-sm">
                            <Pin className="w-3 h-3" /> {t({ th: 'ปักหมุด', en: 'Pinned', ja: '固定', ko: '고정', zh: '置顶' })}
                          </span>
                        )}
                        {p.hidden && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-800/90 border border-slate-400/40 text-slate-200 text-[10px] font-bold shadow-sm">
                            <EyeOff className="w-3 h-3" /> {t({ th: 'ซ่อนอยู่', en: 'Hidden', ja: '非表示', ko: '숨김', zh: '已隐藏' })}
                          </span>
                        )}
                      </div>
                      <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md border text-[10px] font-bold backdrop-blur-md bg-slate-950/75 shrink-0 ${meta.badgeCls}`}>
                        {isWorking && !isComplete && (
                          <span className={`w-1.5 h-1.5 rounded-full animate-pulse ${STATUS_DOT_COLORS[p.status]}`} />
                        )}
                        <span>{getProjectStatusLabel(p.status, meta.label, siteLang)}</span>
                      </span>
                    </div>

                    <div className="mt-auto space-y-2.5">
                      <div>
                        <h3 className="font-display font-bold text-lg text-white leading-snug drop-shadow-sm">
                          {p.title}
                        </h3>
                        {p.note && (
                          <p className="text-xs text-slate-200/85 mt-1 line-clamp-2 leading-relaxed">
                            {p.note}
                          </p>
                        )}
                        {(p.devName || relTime) && (
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-1.5 text-[11px] text-slate-300/85">
                            {p.devName && (
                              <span className="truncate">
                                {t({ th: 'โดย', en: 'By', ja: '制作:', ko: '제작:', zh: '开发者：' })} {p.devName}
                              </span>
                            )}
                            {relTime && (
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                <span>
                                  {t({ th: 'อัปเดต', en: 'Updated', ja: '更新', ko: '업데이트', zh: '更新于' })} {relTime}
                                </span>
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      <div>
                        <div className="flex justify-between text-[11px] font-num mb-1">
                          <span className={isComplete ? 'text-amber-200 font-semibold' : 'text-slate-200/90'}>
                            {p.status === 'released'
                              ? t({ th: 'ปล่อยดาวน์โหลดแล้ว!', en: 'Released & playable!', ja: '公開済み!', ko: '배포 완료!', zh: '已发布可玩！' })
                              : p.status === 'updated'
                                ? t({ th: 'อัปเดตเสร็จแล้ว!', en: 'Update complete!', ja: '更新完了!', ko: '업데이트 완료!', zh: '更新完成！' })
                                : clampedProgress === 100 && isActiveWipStatus(p.status)
                                  ? t({ th: 'แปลครบแล้ว รอปล่อย!', en: 'Ready to release!', ja: '公開準備中!', ko: '배포 준비 중!', zh: '翻译完成，待发布！' })
                                  : isComplete
                                    ? t({ th: 'แปลเสร็จสมบูรณ์!', en: 'Translation complete!', ja: '翻訳完了!', ko: '번역 완료!', zh: '翻译完成！' })
                                    : t({ th: 'ความคืบหน้า', en: 'Progress', ja: '進捗', ko: '진행률', zh: '进度' })}
                          </span>
                          <span className={`font-bold ${isComplete ? 'text-amber-300' : 'text-emerald-300'}`}>
                            {clampedProgress}%
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-white/15 backdrop-blur-sm overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              isComplete ? '' : STATUS_BAR_COLORS[p.status] || STATUS_BAR_COLORS.translating
                            }`}
                            style={{
                              width: `${Math.max(clampedProgress > 0 ? 3 : 0, clampedProgress)}%`,
                              ...(isComplete
                                ? {
                                    background:
                                      'linear-gradient(90deg, #D4AF37 0%, #FACC15 45%, #10B981 100%)',
                                  }
                                : {}),
                            }}
                          />
                        </div>
                      </div>

                      <div className="pt-3 border-t border-white/15 flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            onClick={() => hypeProject(p.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/25 hover:bg-rose-500/35 border border-rose-400/30 text-rose-100 text-xs font-semibold cursor-pointer backdrop-blur-sm transition-colors"
                          >
                            <Flame className="w-3.5 h-3.5 text-rose-300" />
                            <span>
                              {t({ th: 'รอเล่น!', en: 'Hype!', ja: '楽しみ!', ko: '기대돼요!', zh: '期待！' })} ({formatCompactLang(p.hypeCount || 0, siteLang)})
                            </span>
                          </button>
                          <a
                            href={OFFICIAL_LINKS.discord}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-500/25 hover:bg-indigo-500/35 border border-indigo-400/35 text-indigo-100 text-xs font-semibold backdrop-blur-sm transition-colors"
                          >
                            <MessageCircle className="w-3.5 h-3.5 text-indigo-300" />
                            <span>{t({ th: 'คุยใน Discord', en: 'Discord', ja: 'Discord', ko: 'Discord', zh: 'Discord' })}</span>
                          </a>
                          {matchedDevlog && (
                            <button
                              type="button"
                              onClick={() => setSelectedDevlogRecord(matchedDevlog)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500/25 hover:bg-sky-500/35 border border-sky-400/40 text-sky-100 text-xs font-semibold backdrop-blur-sm transition-colors cursor-pointer"
                            >
                              <FileText className="w-3.5 h-3.5 text-sky-300" />
                              <span>{t({ th: 'รายละเอียด', en: 'Details', ja: '詳細', ko: '상세', zh: '详情' })}</span>
                            </button>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          {sanitizeSafeHref(p.url) && (
                            <a
                              href={sanitizeSafeHref(p.url)}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={t({ th: 'เปิดลิงก์โปรเจกต์', en: 'Open project link', ja: 'リンクを開く', ko: '프로젝트 링크 열기', zh: '打开项目链接' })}
                              className="p-1.5 rounded-lg border border-white/20 bg-white/10 hover:bg-white/20 text-white backdrop-blur-sm transition-colors"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                          {isAdmin && (
                            <>
                              <button
                                type="button"
                                onClick={() => void adminToggleHideProject(p.id)}
                                title={
                                  p.hidden
                                    ? t({ th: 'แสดงโปรเจกต์อีกครั้ง', en: 'Show project', ja: '再表示', ko: '다시 표시', zh: '重新显示' })
                                    : t({ th: 'ซ่อนโปรเจกต์ (เก็บยอดรอเล่นไว้)', en: 'Hide project (keep hype count)', ja: '非表示にする', ko: '프로젝트 숨기기 (기대 수 유지)', zh: '隐藏项目（保留期待数）' })
                                }
                                aria-label={
                                  p.hidden
                                    ? t({ th: 'แสดงโปรเจกต์อีกครั้ง', en: 'Show project', ja: '再表示', ko: '다시 표시', zh: '重新显示' })
                                    : t({ th: 'ซ่อนโปรเจกต์', en: 'Hide project', ja: '非表示にする', ko: '프로젝트 숨기기', zh: '隐藏项目' })
                                }
                                className="p-1.5 rounded-lg border border-white/20 bg-slate-900/60 text-slate-200 hover:bg-slate-800 cursor-pointer backdrop-blur-sm transition-colors"
                              >
                                {p.hidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                              </button>
                              <button
                                type="button"
                                onClick={() => openAdminEditor('projects', p.id)}
                                aria-label={t({ th: 'แก้ไขโปรเจกต์', en: 'Edit project', ja: '編集', ko: '프로젝트 편집', zh: '编辑项目' })}
                                className="p-1.5 rounded-lg border border-amber-400/30 bg-amber-500/20 text-amber-200 hover:bg-amber-500/35 cursor-pointer backdrop-blur-sm transition-colors"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  openConfirm({
                                    title: t({ th: 'ลบโปรเจกต์', en: 'Delete Project', ja: 'プロジェクト削除', ko: '프로젝트 삭제', zh: '删除项目' }),
                                    message: t({
                                      th: `ต้องการลบ "${p.title}" ใช่ไหม?`,
                                      en: `Delete "${p.title}"?`,
                                      ja: `「${p.title}」を削除しますか？`,
                                      ko: `"${p.title}" 프로젝트를 삭제할까요?`,
                                      zh: `确定删除「${p.title}」吗？`,
                                    }),
                                    danger: true,
                                    confirmText: t({ th: 'ลบเลย', en: 'Delete', ja: '削除', ko: '삭제', zh: '删除' }),
                                    onConfirm: () => {
                                      adminDeleteProject(p.id);
                                    },
                                  })
                                }
                                className="p-1.5 rounded-lg border border-rose-400/30 bg-rose-500/20 text-rose-200 hover:bg-rose-500/35 cursor-pointer backdrop-blur-sm transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                      {isAdmin && (
                        <div className="mt-2.5 flex items-center gap-1.5">
                          {isComplete && (
                            <button
                              type="button"
                              onClick={() => setCelebrateProject(p)}
                              title={t({ th: 'เปิดหน้าต่างฉลอง 100%', en: 'Celebrate 100%', ja: 'お祝い表示', ko: '100% 완료 축하 창 열기', zh: '打开 100% 庆祝窗' })}
                              aria-label={t({ th: 'เปิดหน้าต่างฉลอง 100%', en: 'Celebrate 100%', ja: 'お祝い表示', ko: '100% 완료 축하 창 열기', zh: '打开 100% 庆祝窗' })}
                              className="min-h-[38px] px-2.5 rounded-xl border border-amber-400/45 bg-amber-500/20 hover:bg-amber-500/35 text-amber-200 cursor-pointer backdrop-blur-sm transition-colors shrink-0"
                            >
                              <PartyPopper className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setExportProject(p)}
                            title={t({ th: 'ส่งออกการ์ด PNG', en: 'Export Card PNG', ja: 'PNG出力', ko: 'PNG 카드 내보내기', zh: '导出 PNG 卡片' })}
                            aria-label={t({ th: 'ส่งออกการ์ด PNG', en: 'Export Card PNG', ja: 'PNG出力', ko: 'PNG 카드 내보내기', zh: '导出 PNG 卡片' })}
                            className="min-h-[38px] px-2.5 rounded-xl border border-emerald-400/40 bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-200 cursor-pointer backdrop-blur-sm transition-colors shrink-0"
                          >
                            <Camera className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setAnnounceCandidate({
                                title: p.title,
                                status: p.status,
                                progress: clampedProgress,
                                note: p.note || '',
                                coverUrl: p.cover || '',
                                linkUrl: p.url || '',
                                genre: p.genre || '',
                              })
                            }
                            className={`flex-1 min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer backdrop-blur-sm transition-colors ${
                              isComplete
                                ? 'border-amber-400/45 bg-gradient-to-r from-amber-500/25 to-emerald-500/25 hover:from-amber-500/40 hover:to-emerald-500/40 text-amber-100'
                                : 'border-indigo-400/40 bg-indigo-500/25 hover:bg-indigo-500/40 text-indigo-100'
                            }`}
                          >
                            <Megaphone className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">
                              {isComplete
                                ? t({ th: 'ประกาศฉลองลง Discord', en: 'Celebrate on Discord', ja: 'Discordで祝う', ko: 'Discord에 완료 축하 공지', zh: '在 Discord 发布完成公告' })
                                : t({ th: 'ประกาศลง Discord', en: 'Announce to Discord', ja: 'Discordへ告知', ko: 'Discord에 공지', zh: '发布至 Discord' })}
                            </span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* How It Works Accordion */}
      <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-6 space-y-2.5">
        <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white mb-3">
          {t({
            th: '📌 วิธีโหลดเกมผ่าน Thai Mod Hub & ติดตามสถานะงานแปล',
            en: '📌 How Thai Mod Hub & Status Badges Work',
            ja: '📌 Thai Mod Hub の使い方・ステータス説明',
            ko: '📌 Thai Mod Hub 설치 방법 및 번역 상태 안내',
            zh: '📌 Thai Mod Hub 下载教程与翻译状态说明',
          })}
        </h3>
        {ACCORDION_ITEMS[siteLang].map((item, idx) => (
          <div key={item.title} className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <button
              type="button"
              onClick={() => setOpenAcc(openAcc === idx ? null : idx)}
              className="w-full flex items-center justify-between px-4 py-3 text-left text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer"
            >
              <span>{item.title}</span>
              <ChevronDown className={`w-4 h-4 transition-transform ${openAcc === idx ? 'rotate-180' : ''}`} />
            </button>
            {openAcc === idx && (
              <div className="px-4 pb-3.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300 whitespace-pre-line border-t border-slate-100 dark:border-slate-800 pt-3">
                {item.body}
              </div>
            )}
          </div>
        ))}
      </section>

      <ThaiModHubGameModal
        game={selectedCatalogGame}
        onClose={() => setSelectedCatalogGame(null)}
        onAnnounceDiscord={isAdmin ? handleAnnounceCatalogGame : undefined}
      />
      <ProjectDevlogModal
        record={selectedDevlogRecord}
        onClose={() => setSelectedDevlogRecord(null)}
      />
      {isAdmin && (
        <>
          <ProjectCompleteModal
            project={celebrateProject}
            siteLang={siteLang}
            onClose={() => setCelebrateProject(null)}
            onExportCard={(p) => {
              setCelebrateProject(null);
              setExportProject(p);
            }}
            onAnnounceDiscord={(p) => {
              setCelebrateProject(null);
              setAnnounceCandidate({
                title: p.title,
                status: p.status,
                progress: Math.max(0, Math.min(100, Math.round(Number(p.progress) || 0))),
                note: p.note || '',
                coverUrl: p.cover || '',
                linkUrl: p.url || '',
                genre: p.genre || '',
              });
            }}
          />
          <ProgressCardExportModal
            project={exportProject}
            siteLang={siteLang}
            onClose={() => setExportProject(null)}
            showToast={showToast}
            onPostToDiscord={(pngDataUrl) => {
              const target = exportProject;
              setExportProject(null);
              if (!target) return;
              setAnnounceCandidate({
                title: target.title,
                status: target.status,
                progress: Math.max(0, Math.min(100, Math.round(Number(target.progress) || 0))),
                note: target.note || '',
                coverUrl: target.cover || '',
                linkUrl: target.url || '',
                genre: target.genre || '',
                exportedPngDataUrl: pngDataUrl,
              });
            }}
          />
          <DiscordAnnounceModal
            candidate={announceCandidate}
            onClose={() => setAnnounceCandidate(null)}
            onSuccess={(msg) => showToast(msg)}
          />
        </>
      )}
    </div>
  );
}
