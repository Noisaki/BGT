import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ArrowRight, Check, Copy, ExternalLink, Moon, ShieldCheck, Sparkles, Sun, X } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { getInAppBrowserName } from '../lib/auth';
import { GAMES_LIST } from '../lib/constants';
import { pickLang, type SiteLang } from '../lib/i18n';
import { LanguageSwitcher } from './LanguageSwitcher';
import { SmartImage } from './SmartImage';

const MASCOT_LINES: Record<SiteLang, string[]> = {
  th: [
    'ยินดีต้อนรับสู่บ้านเกมแปลไทย BGT ฮะ! เข้าสู่ระบบเพื่อตั้งโปรไฟล์และรับยศสมาชิกได้เลย 🦊',
    'เกมแปลไทยทุกเกมฟรี 100% ได้รับอนุญาตจากผู้พัฒนาต้นฉบับอย่างถูกต้องครับ ✨',
    'ล็อกอินด้วย Discord จะซิงค์ยศ VIP และยศแอดมินให้อัตโนมัติทันทีเลยนะ!',
  ],
  en: [
    'Welcome to the BGT Thai Game Hub! Sign in to customize your profile and earn member ranks 🦊',
    'Every Thai-translated game is 100% free and licensed from the original creators ✨',
    'Sign in with Discord to automatically sync your VIP and Admin roles right away!',
  ],
  ja: [
    'BGTタイ語ゲームコミュニティへようこそ！ログインしてプロフィール設定やランク表示を楽しもう 🦊',
    'すべての翻訳ゲームは原作開発者の許可を得た100%無料作品です ✨',
    'DiscordでログインするとVIPや管理者ロールが自動で同期されます！',
  ],
  ko: [
    'BGT 태국어 게임 허브에 오신 걸 환영해요! 로그인해서 프로필을 꾸미고 등급을 받아보세요 🦊',
    '모든 태국어 번역 게임은 원작 개발자의 허락을 받은 100% 무료 작품입니다 ✨',
    'Discord로 로그인하면 VIP와 관리자 역할이 자동으로 동기화돼요!',
  ],
  zh: [
    '欢迎来到 BGT 泰语游戏社区！登录后即可设置个人资料并领取会员等级 🦊',
    '所有泰语翻译游戏均获得原作开发者授权，100% 免费游玩 ✨',
    '使用 Discord 登录即可自动同步您的 VIP 与管理员身份组！',
  ],
};

function MascotGraphic({ talking, blinking }: { talking: boolean; blinking: boolean }) {
  const [imgFailed, setImgFailed] = useState(false);
  const src = talking
    ? 'images/mascot_talk.png'
    : blinking
      ? 'images/mascot_blink.png'
      : 'images/mascot.png';

  if (!imgFailed) {
    return (
      <img
        src={src}
        alt="BGT Mascot"
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className="w-40 h-40 sm:w-48 sm:h-48 object-contain drop-shadow-2xl animate-mascot-bob select-none"
      />
    );
  }

  return (
    <svg
      viewBox="0 0 180 180"
      className="w-40 h-40 sm:w-48 sm:h-48 drop-shadow-xl animate-mascot-bob select-none"
      aria-label="BGT Fox Mascot"
    >
      <defs>
        <linearGradient id="foxFur" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fb923c" />
          <stop offset="100%" stopColor="#ea580c" />
        </linearGradient>
      </defs>
      <polygon points="36,78 44,18 82,58" fill="url(#foxFur)" stroke="#9a3412" strokeWidth="3" strokeLinejoin="round" />
      <polygon points="46,66 50,34 72,56" fill="#ffedd5" />
      <polygon points="144,78 136,18 98,58" fill="url(#foxFur)" stroke="#9a3412" strokeWidth="3" strokeLinejoin="round" />
      <polygon points="134,66 130,34 108,56" fill="#ffedd5" />
      <ellipse cx="90" cy="102" rx="58" ry="50" fill="url(#foxFur)" stroke="#9a3412" strokeWidth="3" />
      <path d="M38,108 Q62,148 90,148 Q118,148 142,108 Q122,94 90,114 Q58,94 38,108 Z" fill="#fff7ed" />
      <path d="M48,142 Q90,164 132,142 L136,162 Q90,178 44,162 Z" fill="#10b981" stroke="#065f46" strokeWidth="2.5" />
      {blinking ? (
        <>
          <path d="M58,94 Q68,100 78,94" fill="none" stroke="#1e293b" strokeWidth="4" strokeLinecap="round" />
          <path d="M102,94 Q112,100 122,94" fill="none" stroke="#1e293b" strokeWidth="4" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="68" cy="94" r="7.5" fill="#1e293b" />
          <circle cx="65.5" cy="91.5" r="2.6" fill="#ffffff" />
          <circle cx="112" cy="94" r="7.5" fill="#1e293b" />
          <circle cx="109.5" cy="91.5" r="2.6" fill="#ffffff" />
        </>
      )}
      <ellipse cx="52" cy="108" rx="8" ry="4.5" fill="#fb7185" opacity="0.45" />
      <ellipse cx="128" cy="108" rx="8" ry="4.5" fill="#fb7185" opacity="0.45" />
      <polygon points="84,108 96,108 90,116" fill="#1e293b" />
      {talking ? (
        <ellipse cx="90" cy="126" rx="8" ry="6" fill="#be123c" />
      ) : (
        <path d="M78,122 Q84,129 90,122 Q96,129 102,122" fill="none" stroke="#7c2d12" strokeWidth="2.8" strokeLinecap="round" />
      )}
    </svg>
  );
}

export function LoginGate() {
  const {
    loginGateOpen,
    dismissLoginGate,
    loginWithDiscord,
    loginWithGoogle,
    loginWithFacebook,
    loginError,
    clearLoginError,
    xmasThemeEnabled,
    darkMode,
    toggleDarkMode,
    siteLang,
    itchStats,
    catalogGames,
  } = useApp();

  const [lineIdx, setLineIdx] = useState(0);
  const [talking, setTalking] = useState(true);
  const [blinking, setBlinking] = useState(false);
  const [busyProvider, setBusyProvider] = useState<'discord' | 'google' | 'facebook' | null>(null);
  const [slideIdx, setSlideIdx] = useState(0);
  const [bgImgFailed, setBgImgFailed] = useState(false);
  const [copiedDomain, setCopiedDomain] = useState(false);

  const lines = MASCOT_LINES[siteLang];
  const inAppBrowserName = useMemo(() => getInAppBrowserName(), []);
  const currentHostname = typeof window !== 'undefined' ? window.location.hostname : '';
  const isDomainError = Boolean(loginError && /Authorized domains|ยังไม่ได้อนุญาต/i.test(loginError));

  const snowFlakes = useMemo(
    () =>
      Array.from({ length: 22 }, (_, i) => ({
        id: i,
        left: (i * 4.7 + (i % 4) * 3.1) % 100,
        size: 3 + (i % 3) * 2,
        dur: 9 + (i % 6) * 2.1,
        delay: -(i * 0.8),
        opacity: 0.35 + (i % 4) * 0.14,
      })),
    []
  );

  const carouselGames =
    catalogGames.length > 0
      ? catalogGames.map((g) => ({
          name: `[${/rpg/i.test(g.category) ? 'RPG' : 'VN'}] ${g.name}`,
          tag: (/rpg/i.test(g.category) ? 'RPG' : 'VN') as 'VN' | 'RPG',
          img: g.bannerUrl || g.iconUrl || '',
        }))
      : GAMES_LIST.map((g) => {
          const clean = g.name.replace(/^\[.*?\]\s*/, '').toLowerCase();
          const matched = itchStats?.games?.find((ig) => {
            const t = (ig.title || '').toLowerCase();
            return t.includes(clean.slice(0, 8)) || clean.includes(t.slice(0, 8));
          });
          return { ...g, img: matched?.cover || g.img };
        });

  useEffect(() => {
    if (!loginGateOpen) return;
    const talkTimer = setTimeout(() => setTalking(false), 1800);
    const rotate = setInterval(() => {
      setLineIdx((i) => (i + 1) % lines.length);
      setTalking(true);
      setTimeout(() => setTalking(false), 1600);
    }, 5200);
    const blink = setInterval(() => {
      setBlinking(true);
      setTimeout(() => setBlinking(false), 180);
    }, 3600);
    const slide = setInterval(() => {
      setSlideIdx((s) => (s + 1) % carouselGames.length);
    }, 3400);
    return () => {
      clearTimeout(talkTimer);
      clearInterval(rotate);
      clearInterval(blink);
      clearInterval(slide);
    };
  }, [carouselGames.length, lines.length, loginGateOpen]);

  if (!loginGateOpen) return null;

  const currentSlide = carouselGames[slideIdx % carouselGames.length];
  const marqueeGames = [...carouselGames, ...carouselGames];
  const t = <T,>(values: { th: T; en: T; ja: T; ko?: T; zh?: T }) => pickLang(siteLang, values);

  return (
    <div
      id="loginGateOverlay"
      className="fixed inset-0 z-50 overflow-y-auto bg-[#0b1022] dark:bg-[#070B18] text-slate-900 dark:text-slate-100 flex flex-col"
    >
      {/* Atmospheric Layered Background */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div
          className="absolute inset-0 transition-opacity duration-500"
          style={{
            background: darkMode
              ? 'radial-gradient(circle at 18% 22%, rgba(16,185,129,0.28), transparent 44%), radial-gradient(circle at 82% 28%, rgba(56,189,248,0.26), transparent 46%), radial-gradient(circle at 52% 88%, rgba(244,63,94,0.24), transparent 52%), linear-gradient(135deg, #0b1124 0%, #141a36 48%, #251336 100%)'
              : 'radial-gradient(circle at 18% 22%, rgba(16,185,129,0.22), transparent 45%), radial-gradient(circle at 82% 28%, rgba(56,189,248,0.24), transparent 46%), radial-gradient(circle at 52% 88%, rgba(244,114,182,0.18), transparent 52%), linear-gradient(135deg, #ecfdf5 0%, #e0f2fe 48%, #fae8ff 100%)',
          }}
        />
        {!bgImgFailed && currentSlide?.img && (
          <img
            src={currentSlide.img}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setBgImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-28 dark:opacity-32 blur-[3px] scale-105 saturate-125 transition-all duration-1000"
          />
        )}
        <div
          className={`absolute inset-0 ${
            darkMode
              ? 'bg-gradient-to-br from-[#070B18]/72 via-[#0B1228]/52 to-[#170D24]/72'
              : 'bg-gradient-to-br from-white/75 via-white/55 to-sky-50/72'
          }`}
        />
        <div
          className="absolute inset-0 opacity-[0.06] dark:opacity-[0.08]"
          style={{
            backgroundImage:
              'linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)',
            backgroundSize: '44px 44px',
          }}
        />
        {xmasThemeEnabled &&
          snowFlakes.map((f) => (
            <span
              key={f.id}
              className="xmas-snowflake"
              style={{
                left: `${f.left}%`,
                width: `${f.size}px`,
                height: `${f.size}px`,
                opacity: f.opacity,
                animationDuration: `${f.dur}s`,
                animationDelay: `${f.delay}s`,
              }}
            />
          ))}
      </div>

      {/* Top minimal controls with explicit TH / EN / JA switcher */}
      <div className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl overflow-hidden border border-emerald-500/30 bg-emerald-500/10">
            <SmartImage src="images/logo.png" alt="BGT" variant="avatar" fallbackLabel="B" className="w-full h-full object-cover" />
          </div>
          <div>
            <div className="font-display font-bold text-sm leading-none">Ben the Game Translator</div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {t({ th: 'ชุมชนเกมแปลไทยฟรี', en: 'BGT Community Hub', ja: 'BGTコミュニティハブ', ko: 'BGT 커뮤니티 허브', zh: 'BGT 社区中心' })}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <LanguageSwitcher variant="pills" />
          <button
            type="button"
            onClick={toggleDarkMode}
            aria-label={t({ th: 'สลับโหมดสว่าง/มืด', en: 'Toggle theme', ja: 'テーマ切替', ko: '테마 전환', zh: '切换主题' })}
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 cursor-pointer"
          >
            {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Main split hero */}
      <div className="relative z-10 flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left: Showcase & Mascot */}
        <div className="lg:col-span-7 flex flex-col gap-5">
          <div className="inline-flex items-center gap-2 self-start px-3 py-1 rounded-full bg-emerald-500/12 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              {t({
                th: 'คลังเกมแปลไทยลิขสิทธิ์แท้ ฟรี 100%',
                en: '100% Free Licensed Thai Translations',
                ja: '公式許諾・100%無料のタイ語翻訳ゲーム',
                ko: '공식 허가 · 100% 무료 태국어 번역 게임',
                zh: '官方授权 · 100% 免费泰语汉化游戏',
              })}
            </span>
          </div>

          <h1 className="font-display font-bold text-3xl sm:text-5xl leading-[1.15] tracking-tight">
            {siteLang === 'th' ? (
              <>
                บ้านของคนรัก
                <span className="text-emerald-600 dark:text-emerald-400"> เกมแปลไทย</span>
                <br />
                ครบจบในที่เดียว
              </>
            ) : siteLang === 'en' ? (
              <>
                Home for fans of
                <span className="text-emerald-600 dark:text-emerald-400"> Thai-translated games</span>
                <br />
                All in one place
              </>
            ) : siteLang === 'ko' ? (
              <>
                <span className="text-emerald-600 dark:text-emerald-400">태국어 번역 게임</span>
                을 사랑하는
                <br />
                팬들의 커뮤니티 아지트
              </>
            ) : siteLang === 'zh' ? (
              <>
                热爱
                <span className="text-emerald-600 dark:text-emerald-400">泰语汉化游戏</span>
                的
                <br />
                一站式玩家社区
              </>
            ) : (
              <>
                <span className="text-emerald-600 dark:text-emerald-400">タイ語翻訳ゲーム</span>
                好きの
                <br />
                コミュニティ拠点
              </>
            )}
          </h1>

          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-xl leading-relaxed">
            {t({
              th: 'ติดตามสถานะงานแปลเกม โหวตขอเกมที่อยากเล่น ประเมินคุณภาพงานแปล สนับสนุนทีมแปล และพูดคุยกับผู้ช่วย PROTO-AI ประจำเว็บ',
              en: 'Track translation progress, vote on requested games, review translations, support the team, and chat with PROTO-AI.',
              ja: '翻訳の進捗確認、ゲームのリクエスト投票、翻訳レビュー、チーム支援、PROTO-AIとの交流がここで楽しめます。',
              ko: '번역 진행 상황 확인, 게임 요청 투표, 번역 리뷰, 팀 후원, PROTO-AI와의 대화를 한곳에서 즐기세요.',
              zh: '实时追踪翻译进度、投票求汉化、评价翻译品质、支持团队，并随时与 PROTO-AI 互动。',
            })}
          </p>

          {/* Featured Carousel + Mascot dialogue */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
            <div className="sm:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] overflow-hidden shadow-sm">
              <div className="aspect-[16/9] relative">
                <SmartImage
                  src={currentSlide.img}
                  alt={currentSlide.name}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent" />
                <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 text-white">
                  <div>
                    <span className="inline-block px-2 py-0.5 rounded-md bg-emerald-500 text-[10px] font-bold uppercase mb-1">
                      {currentSlide.tag}
                    </span>
                    <div className="font-display font-semibold text-sm truncate">
                      {currentSlide.name.replace(/^\[.*?\]\s*/, '')}
                    </div>
                  </div>
                  <span className="font-num text-[11px] opacity-80">
                    {slideIdx + 1}/{carouselGames.length}
                  </span>
                </div>
              </div>
            </div>

            <div className="sm:col-span-5 flex flex-col items-center text-center">
              <MascotGraphic talking={talking} blinking={blinking} />
              <div className="relative -mt-2 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2E] px-3.5 py-2.5 text-xs leading-relaxed text-slate-700 dark:text-slate-200 shadow-sm">
                {lines[lineIdx % lines.length]}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Login Card */}
        <div className="lg:col-span-5">
          <div className="rounded-3xl border border-white/60 dark:border-slate-700/70 bg-white/88 dark:bg-[#0F172A]/86 backdrop-blur-xl p-6 sm:p-8 shadow-2xl shadow-slate-950/20 dark:shadow-black/50">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400 mb-2">
              <ShieldCheck className="w-4 h-4" />
              <span>{t({ th: 'เข้าสู่ระบบอย่างปลอดภัย', en: 'Secure Sign In', ja: '安全なログイン', ko: '안전한 로그인', zh: '安全登录' })}</span>
            </div>
            <h2 className="font-display font-bold text-2xl text-slate-900 dark:text-white">
              {t({ th: 'ยินดีต้อนรับสู่ BGT', en: 'Welcome to BGT', ja: 'BGTへようこそ', ko: 'BGT에 오신 것을 환영합니다', zh: '欢迎来到 BGT' })}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1 mb-5">
              {t({
                th: 'เลือกช่องทางเข้าสู่ระบบเพื่อตั้งค่าการ์ดโปรไฟล์ กรอบรูป และแสดงยศสมาชิก/VIP ของคุณ',
                en: 'Choose a sign-in method to customize your profile card, avatar frame, and member/VIP rank.',
                ja: 'ログイン方法を選択して、プロフィールカード・フレーム・メンバー/VIPランクを設定しましょう。',
                ko: '로그인 방법을 선택해 프로필 카드, 아바타 프레임, 멤버/VIP 등급을 설정하세요.',
                zh: '选择登录方式即可自定义个人资料卡、头像框并展示成员 / VIP 等级。',
              })}
            </p>

            {inAppBrowserName && (
              <div className="mb-4 rounded-2xl border border-amber-500/45 bg-amber-500/12 p-3 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2 leading-relaxed">
                <ExternalLink className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
                <div className="flex-1 break-words">
                  {t({
                    th: `คุณกำลังเปิดเว็บผ่านแอป ${inAppBrowserName} ซึ่งอาจบล็อกหน้าต่างล็อกอิน Google / Facebook แนะนำกดปุ่ม ⋮ หรือ ⋯ แล้วเลือก "เปิดในเบราว์เซอร์" (Chrome / Safari)`,
                    en: `You are viewing this site inside ${inAppBrowserName}, which may block Google / Facebook sign-in. Tap ⋮ / ⋯ and choose "Open in Browser" (Chrome / Safari).`,
                    ja: `${inAppBrowserName}アプリ内ブラウザではGoogle / Facebookログインがブロックされる場合があります。メニューからChrome / Safariで開いてください。`,
                    ko: `${inAppBrowserName} 앱 내 브라우저에서는 Google / Facebook 로그인이 차단될 수 있습니다. Chrome / Safari에서 열어주세요.`,
                    zh: `您正在 ${inAppBrowserName} 应用内浏览，可能会拦截 Google / Facebook 登录。请点击菜单并选择在 Chrome / Safari 中打开。`,
                  })}
                </div>
              </div>
            )}

            {loginError && (
              <div className="mb-4 rounded-2xl border border-rose-500/40 bg-rose-500/12 p-3 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2 leading-relaxed">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
                <div className="flex-1 break-words space-y-2">
                  <div>{loginError}</div>
                  {isDomainError && currentHostname && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(currentHostname);
                          setCopiedDomain(true);
                          setTimeout(() => setCopiedDomain(false), 1800);
                        } catch {
                          // ignore clipboard errors
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-rose-400/50 bg-white/75 dark:bg-slate-900/75 text-rose-700 dark:text-rose-200 text-[11px] font-semibold cursor-pointer"
                    >
                      {copiedDomain ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span className="font-mono">{currentHostname}</span>
                      <span>
                        {copiedDomain
                          ? t({ th: '(คัดลอกแล้ว)', en: '(Copied)', ja: '(コピー済)', ko: '(복사됨)', zh: '(已复制)' })
                          : t({ th: 'คัดลอกโดเมน', en: 'Copy domain', ja: 'コピー', ko: '도메인 복사', zh: '复制域名' })}
                      </span>
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={clearLoginError}
                  aria-label={t({ th: 'ปิดข้อความแจ้งเตือน', en: 'Dismiss error', ja: '通知を閉じる', ko: '오류 알림 닫기', zh: '关闭提示' })}
                  className="p-0.5 rounded hover:bg-rose-500/20 cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="flex flex-col gap-3">
              {/* Discord OAuth2 */}
              <button
                type="button"
                id="btnGateDiscord"
                disabled={busyProvider !== null}
                onClick={async () => {
                  setBusyProvider('discord');
                  try {
                    await loginWithDiscord();
                  } finally {
                    setBusyProvider(null);
                  }
                }}
                className="w-full h-12 rounded-xl bg-[#5865F2] hover:bg-[#4752C4] text-white font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-60"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
                </svg>
                <span>
                  {busyProvider === 'discord'
                    ? t({ th: 'กำลังเชื่อมต่อ Discord...', en: 'Connecting to Discord...', ja: 'Discordに接続中...', ko: 'Discord 연결 중...', zh: '正在连接 Discord...' })
                    : t({
                        th: 'เข้าสู่ระบบด้วย Discord (ซิงค์ยศอัตโนมัติ)',
                        en: 'Sign in with Discord (Auto-sync Roles)',
                        ja: 'Discordでログイン（ロール自動同期）',
                        ko: 'Discord로 로그인 (역할 자동 동기화)',
                        zh: '使用 Discord 登录（自动同步身份组）',
                      })}
                </span>
              </button>

              {/* Google */}
              <button
                type="button"
                id="btnGateGoogle"
                disabled={busyProvider !== null}
                onClick={async () => {
                  setBusyProvider('google');
                  await loginWithGoogle();
                  setBusyProvider(null);
                }}
                className="w-full h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-60"
              >
                <span className="font-bold text-base text-rose-500">G</span>
                <span>
                  {busyProvider === 'google'
                    ? t({ th: 'กำลังเชื่อมต่อ...', en: 'Connecting...', ja: '接続中...', ko: '연결 중...', zh: '正在连接...' })
                    : t({ th: 'เข้าสู่ระบบด้วย Google', en: 'Sign in with Google', ja: 'Googleでログイン', ko: 'Google로 로그인', zh: '使用 Google 登录' })}
                </span>
              </button>

              {/* Facebook */}
              <button
                type="button"
                id="btnGateFacebook"
                disabled={busyProvider !== null}
                onClick={async () => {
                  setBusyProvider('facebook');
                  await loginWithFacebook();
                  setBusyProvider(null);
                }}
                className="w-full h-11 rounded-xl bg-[#1877F2] hover:bg-[#166FE5] text-white font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-60"
              >
                <span className="font-bold text-base">f</span>
                <span>
                  {busyProvider === 'facebook'
                    ? t({ th: 'กำลังเชื่อมต่อ...', en: 'Connecting...', ja: '接続中...', ko: '연결 중...', zh: '正在连接...' })
                    : t({ th: 'เข้าสู่ระบบด้วย Facebook', en: 'Sign in with Facebook', ja: 'Facebookでログイン', ko: 'Facebook으로 로그인', zh: '使用 Facebook 登录' })}
                </span>
              </button>

              <div className="relative my-2">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-200 dark:border-slate-800" />
                </div>
                <div className="relative flex justify-center text-[11px]">
                  <span className="bg-white dark:bg-[#111A2E] px-2 text-slate-400">
                    {t({ th: 'หรือ', en: 'or', ja: 'または', ko: '또는', zh: '或' })}
                  </span>
                </div>
              </div>

              {/* Guest Preview */}
              <button
                type="button"
                id="btnGateGuest"
                onClick={dismissLoginGate}
                className="w-full h-11 rounded-xl border border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <span>
                  {t({
                    th: 'เข้าชมเว็บไซต์แบบผู้เยี่ยมชม (Guest)',
                    en: 'Continue as Guest',
                    ja: 'ゲストとして閲覧する',
                    ko: '게스트로 둘러보기',
                    zh: '以访客身份浏览',
                  })}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <p className="text-[11px] text-slate-400 text-center mt-5 leading-relaxed">
              {t({
                th: 'ระบบใช้ OAuth2 ของ Discord / Firebase Auth โดยไม่จัดเก็บรหัสผ่านของคุณไว้บนเซิร์ฟเวอร์ BGT',
                en: 'Powered by Discord OAuth2 & Firebase Auth. Your password is never stored on BGT servers.',
                ja: 'Discord OAuth2 / Firebase Auth を使用しており、パスワードはBGTサーバーに保存されません。',
                ko: 'Discord OAuth2 / Firebase Auth로 안전하게 연동되며, 비밀번호는 BGT 서버에 저장되지 않습니다.',
                zh: '采用 Discord OAuth2 与 Firebase Auth 安全验证，BGT 服务器不会存储您的密码。',
              })}
            </p>
          </div>
        </div>
      </div>

      {/* Bottom Game Marquee */}
      <div className="relative z-10 border-t border-white/40 dark:border-slate-800/80 py-3 overflow-hidden bg-white/60 dark:bg-slate-950/60 backdrop-blur-md">
        <div className="animate-marquee flex gap-4">
          {marqueeGames.map((g, i) => (
            <div
              key={`${g.name}-${i}`}
              className="flex items-center gap-2 px-3 py-1 rounded-full border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap"
            >
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                {g.tag}
              </span>
              <span>{g.name.replace(/^\[.*?\]\s*/, '')}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
