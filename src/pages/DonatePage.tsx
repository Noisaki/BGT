import { ExternalLink, Heart, Upload } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { OFFICIAL_LINKS } from '../lib/constants';
import { formatDonationAmount, formatThbAmount } from '../lib/currency';
import { pickLang, type SiteLang } from '../lib/i18n';
import { AdminSlipReviewPanel } from '../components/AdminSlipReviewPanel';
import { AllKindSupportersSection } from '../components/SupportersBoard';
import { SmartImage } from '../components/SmartImage';

const VIP_TIERS: {
  key: string;
  name: Record<SiteLang, string>;
  amountThb?: number;
  plusSuffix?: boolean;
  desc: Record<SiteLang, string>;
  accent: string;
}[] = [
  {
    key: 't1',
    name: { th: '🦴 ผู้สนับสนุนทั่วไป', en: '🦴 Community Supporter', ja: '🦴 サポーター', ko: '🦴 커뮤니티 서포터', zh: '🦴 社区支持者' },
    desc: {
      th: 'รับยศถาวรและกรอบโปรไฟล์ VIP เพื่อเป็นกำลังใจให้ทีมแปล',
      en: 'Permanent rank and VIP profile frame for supporting the team.',
      ja: '翻訳チーム応援の証として永久ランクとVIPフレームを付与。',
      ko: '번역팀 응원의 증표로 영구 등급과 VIP 프로필 프레임을 제공합니다.',
      zh: '获得永久身份组与 VIP 头像框，感谢支持翻译团队。',
    },
    accent: 'border-slate-200 dark:border-slate-700',
  },
  {
    key: 't2',
    name: { th: '📜 ผู้ร่วมจารึก', en: '📜 Chronicle Supporter', ja: '📜 記録支援者', ko: '📜 크로니클 서포터', zh: '📜 铭记支持者' },
    amountThb: 300,
    desc: {
      th: 'รับป้ายยศพิเศษและกรอบโปรไฟล์สำหรับผู้สนับสนุนระยะยาว',
      en: 'Special supporter rank badge and profile frame for ongoing support.',
      ja: '継続支援者向けの特別ランクバッジとフレーム。',
      ko: '지속적인 후원에 대한 특별 등급 배지와 프로필 프레임을 제공합니다.',
      zh: '面向长期支持者的专属等级徽章与头像框。',
    },
    accent: 'border-sky-500/40',
  },
  {
    key: 't3',
    name: { th: '💖 ผู้พิทักษ์หัวใจ', en: '💖 Heart Guardian', ja: '💖 ハートガーディアン', ko: '💖 하트 가디언', zh: '💖 爱心守护者' },
    amountThb: 500,
    desc: {
      th: 'รับยศผู้พิทักษ์หัวใจพร้อมกรอบโปรไฟล์เฉพาะระดับ',
      en: 'Heart Guardian permanent rank with a dedicated profile frame.',
      ja: 'ハートガーディアンの永久ランクと専用フレーム。',
      ko: '하트 가디언 영구 등급과 전용 프로필 프레임을 제공합니다.',
      zh: '获得爱心守护者永久等级与专属头像框。',
    },
    accent: 'border-pink-500/40',
  },
  {
    key: 't4',
    name: { th: '👑 ภาคีผู้พิทักษ์นิรันดร์', en: '👑 Eternal Guardian', ja: '👑 永遠の守護者', ko: '👑 이터널 가디언', zh: '👑 永恒守护者' },
    amountThb: 1000,
    plusSuffix: true,
    desc: {
      th: 'ยศผู้สนับสนุนสูงสุดตลอดกาล พร้อมกรอบโปรไฟล์ระดับสูงสุด',
      en: 'Highest lifetime supporter rank with our top-tier profile frame.',
      ja: '生涯最高位の支援者ランクと最上位フレーム。',
      ko: '최고 수준의 영구 후원자 등급과 최상위 프로필 프레임을 제공합니다.',
      zh: '终身最高支持者等级及顶级头像框。',
    },
    accent: 'border-amber-500/50',
  },
];

export function DonatePage() {
  const {
    siteLang,
    currentUser,
    setSlipModalOpen,
    openLoginInfo,
  } = useApp();
  const t = <T,>(values: { th: T; en: T; ja: T; ko?: T; zh?: T }) => pickLang(siteLang, values);

  const handleOpenSlipModal = () => {
    if (!currentUser) {
      openLoginInfo(
        t({
          th: '🔐 กรุณาเข้าสู่ระบบก่อนแนบสลิปเพื่อรับยศผู้สนับสนุนครับ',
          en: '🔐 Please sign in before uploading a receipt to claim your supporter rank.',
          ja: '🔐 サポーターランク受け取りのため、先にログインしてから明細を添付してください。',
          ko: '🔐 후원자 등급을 받으려면 먼저 로그인한 후 영수증을 첨부해 주세요.',
          zh: '🔐 请先登录后再上传转账回执以领取支持者等级。',
        })
      );
      return;
    }
    setSlipModalOpen(true);
  };

  return (
    <div className="space-y-8">
      <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7 space-y-4">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-600 dark:text-rose-400">
            <Heart className="w-3.5 h-3.5 fill-current" />
            <span>SUPPORT & VIP ROLES</span>
          </div>
          <h1 className="font-display font-bold text-2xl sm:text-4xl text-slate-900 dark:text-white leading-tight">
            {t({ th: 'ร่วมสนับสนุนทีมแปล BGT', en: 'Support the BGT Team', ja: 'BGT翻訳チームを支援', ko: 'BGT 번역팀 후원하기', zh: '支持 BGT 翻译团队' })}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {t({
              th: 'เกมแปลไทยทุกเกมเปิดให้เล่นฟรี 100% หากชื่นชอบผลงานและอยากเลี้ยงกาแฟทีมแปล สามารถสแกน PromptPay QR ด้านข้าง และแนบสลิปหน้าเว็บเพื่อรับยศถาวรได้เลยครับ (ยอดโดเนทสะสมทบกันได้ตลอด!)',
              en: 'All games are 100% free! If you enjoy our work and want to buy us a coffee, scan the PromptPay QR and upload your receipt to receive permanent VIP ranks (donations stack forever!).',
              ja: 'すべてのゲームは完全無料です！活動を応援したい方はPromptPay QRを読み取り、振込明細をアップロードして永久VIPランクをお受け取りください（支援額は累計加算）。',
              ko: '모든 게임은 100% 무료로 제공됩니다! 번역이 마음에 드셨거나 팀에게 커피 한 잔을 선물하고 싶으시다면 PromptPay QR을 스캔해 영수증을 첨부하고 영구 VIP 등급을 받아보세요 (후원 금액은 계속 누적됩니다!).',
              zh: '所有游戏均 100% 免费游玩！如果您喜欢我们的作品、想请翻译团队喝杯咖啡，可扫描右侧 PromptPay 二维码并上传回执领取永久 VIP 等级（支持金额永久累计！）。',
            })}
          </p>
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-4 text-xs space-y-1.5">
            <div>
              {t({ th: '1. สแกน PromptPay QR ชื่อบัญชี:', en: '1. Scan PromptPay QR — Account:', ja: '1. PromptPay QRを読み取り（口座名義）:', ko: '1. PromptPay QR 스캔 — 예금주:', zh: '1. 扫描 PromptPay 二维码 — 收款户名：' })}{' '}
              <strong className="text-slate-900 dark:text-white">{OFFICIAL_LINKS.promptPayName}</strong>
            </div>
            <div>
              {t({
                th: '2. กดปุ่ม "แนบสลิปเพื่อรับยศหน้าเว็บ" (ไม่ต้องมี Discord ก็รับยศได้!)',
                en: '2. Click "Upload Receipt for VIP Rank" (no Discord required!).',
                ja: '2. 「明細を送信してランク受取」を押してください（Discord不要）。',
                ko: '2. "영수증 첨부하고 등급 받기" 버튼 클릭 (Discord 없이도 가능해요!)',
                zh: '2. 点击“上传回执领取等级”（无需 Discord 也可领取！）',
              })}
            </div>
            <div>
              {t({
                th: '3. แอดมินตรวจสอบและอัปยศถาวรพร้อมกรอบโปรไฟล์ VIP ให้ครับ',
                en: '3. Admins verify and grant your permanent rank & VIP profile frame.',
                ja: '3. 管理者が確認後、永久ランクとVIPフレームを付与します。',
                ko: '3. 관리자가 확인 후 영구 등급과 VIP 프로필 프레임을 부여해 드립니다.',
                zh: '3. 管理员核实后将为您发放永久等级与 VIP 头像框。',
              })}
            </div>
          </div>
          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleOpenSlipModal}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>{t({ th: 'แนบสลิปเพื่อรับยศหน้าเว็บ', en: 'Upload Receipt for VIP Rank', ja: '明細を送信してランク受取', ko: '영수증 첨부하고 등급 받기', zh: '上传回执领取等级' })}</span>
            </button>
            <a
              href={OFFICIAL_LINKS.discord}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium"
            >
              <span>{t({ th: 'แจ้งใน Discord', en: 'Notify on Discord', ja: 'Discordで連絡', ko: 'Discord로 알리기', zh: '前往 Discord 通知' })}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col items-center">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white p-4 shadow-sm max-w-[260px] w-full">
            <SmartImage src="images/qr.png" alt="PromptPay QR" variant="qr" className="w-full h-auto rounded-xl" />
            <div className="text-center mt-3">
              <div className="text-[11px] text-slate-500">
                {t({ th: 'ชื่อบัญชี PromptPay', en: 'PromptPay Account Name', ja: 'PromptPay口座名義', ko: 'PromptPay 예금주', zh: 'PromptPay 收款户名' })}
              </div>
              <div className="font-display font-bold text-base text-slate-900">
                {OFFICIAL_LINKS.promptPayName}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="font-display font-bold text-xl text-slate-900 dark:text-white">
          {t({ th: 'ระดับยศผู้สนับสนุนถาวร', en: 'Permanent Supporter Tiers', ja: '永久サポーターランク一覧', ko: '영구 후원자 등급 안내', zh: '永久支持者等级一览' })}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {VIP_TIERS.map((tier) => (
            <div key={tier.key} className={`rounded-2xl border ${tier.accent} bg-white dark:bg-[#111A2E] p-5 flex flex-col`}>
              <div className="font-display font-bold text-base text-slate-900 dark:text-white">
                {tier.name[siteLang]}
              </div>
              <div className="font-num font-bold text-xl text-emerald-600 dark:text-emerald-400 mt-2">
                {tier.amountThb ? (
                  <>
                    <div>
                      {siteLang === 'th'
                        ? `สะสม ${formatThbAmount(tier.amountThb, tier.plusSuffix)}`
                        : `${formatDonationAmount(tier.amountThb, siteLang, { plusSuffix: tier.plusSuffix })}`}
                    </div>
                    {siteLang !== 'th' && (
                      <div className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 mt-0.5">
                        {t({
                          th: '',
                          en: `${formatThbAmount(tier.amountThb, tier.plusSuffix)} total`,
                          ja: `累計 ${formatThbAmount(tier.amountThb, tier.plusSuffix)}`,
                          ko: `누적 ${formatThbAmount(tier.amountThb, tier.plusSuffix)}`,
                          zh: `累计 ${formatThbAmount(tier.amountThb, tier.plusSuffix)}`,
                        })}
                      </div>
                    )}
                  </>
                ) : (
                  t({
                    th: 'ไม่มีขั้นต่ำ',
                    en: 'Any amount',
                    ja: '金額自由',
                    ko: '금액 제한 없음',
                    zh: '不限金额',
                  })
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-3 leading-relaxed">
                {tier.desc[siteLang]}
              </p>
            </div>
          ))}
        </div>
      </section>

      <AllKindSupportersSection siteLang={siteLang} />

      <AdminSlipReviewPanel />
    </div>
  );
}
