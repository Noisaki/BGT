import { CheckCircle2, ExternalLink, Heart, Trash2, Upload } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { OFFICIAL_LINKS, POINT_UNIT } from '../lib/constants';
import { formatNum, isVerifiedVoteAdmin, sanitizeSafeImageSrc } from '../lib/rules';
import { SmartImage } from '../components/SmartImage';

const VIP_TIERS = [
  {
    name: '🦴 ผู้สนับสนุนทั่วไป',
    amount: 'ไม่มีขั้นต่ำ',
    bonus: `+100 ${POINT_UNIT}/วัน`,
    desc: 'รับยศถาวรและกรอบโปรไฟล์ VIP เพื่อเป็นกำลังใจให้ทีมแปล',
    accent: 'border-slate-200 dark:border-slate-700',
  },
  {
    name: '📜 ผู้ร่วมจารึก',
    amount: 'สะสม 300 ฿',
    bonus: `+200 ${POINT_UNIT}/วัน`,
    desc: 'จารึกชื่อในทำเนียบผู้สนับสนุนและรับโบนัสเช็กอินเพิ่มทุกวัน',
    accent: 'border-sky-500/40',
  },
  {
    name: '💖 ผู้พิทักษ์หัวใจ',
    amount: 'สะสม 500 ฿',
    bonus: `+350 ${POINT_UNIT}/วัน`,
    desc: 'รับโบนัสผลึก BGT รายวันสูงขึ้น พร้อมป้ายยศโดดเด่นบนอันดับ',
    accent: 'border-pink-500/40',
  },
  {
    name: '👑 ภาคีผู้พิทักษ์นิรันดร์',
    amount: 'สะสม 1,000 ฿+',
    bonus: `+500 ${POINT_UNIT}/วัน`,
    desc: 'ยศผู้สนับสนุนสูงสุดตลอดกาล พร้อมโบนัสผลึกสูงสุดทุกวัน',
    accent: 'border-amber-500/50',
  },
];

export function DonatePage() {
  const {
    currentUser,
    donateSlips,
    setSlipModalOpen,
    adminApproveSlip,
    adminDeleteSlip,
    openConfirm,
  } = useApp();

  return (
    <div className="space-y-8">
      {/* Hero */}
      <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7 space-y-4">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-600 dark:text-rose-400">
            <Heart className="w-3.5 h-3.5 fill-current" />
            <span>SUPPORT & VIP ROLES</span>
          </div>
          <h1 className="font-display font-bold text-2xl sm:text-4xl text-slate-900 dark:text-white leading-tight">
            ร่วมสนับสนุนทีมแปล BGT
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            เกมแปลไทยทุกเกมเปิดให้เล่นฟรี 100% หากชื่นชอบผลงานและอยากเลี้ยงกาแฟทีมแปล สามารถสแกน PromptPay QR ด้านข้าง และแนบสลิปหน้าเว็บเพื่อรับยศถาวรได้เลยครับ (ยอดโดเนทสะสมทบกันได้ตลอด!)
          </p>
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-4 text-xs space-y-1.5">
            <div>1. สแกน PromptPay QR ชื่อบัญชี: <strong className="text-slate-900 dark:text-white">{OFFICIAL_LINKS.promptPayName}</strong></div>
            <div>2. กดปุ่ม <strong>"แนบสลิปเพื่อรับยศหน้าเว็บ"</strong> (ไม่ต้องมี Discord ก็รับยศได้!)</div>
            <div>3. แอดมินตรวจสอบและอัปยศพร้อมโบนัสผลึก BGT รายวันให้อัตโนมัติ</div>
          </div>
          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setSlipModalOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>แนบสลิปเพื่อรับยศหน้าเว็บ</span>
            </button>
            <a
              href={OFFICIAL_LINKS.discord}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium"
            >
              <span>แจ้งใน Discord</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col items-center">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white p-4 shadow-sm max-w-[260px] w-full">
            <SmartImage
              src="images/qr.png"
              alt="PromptPay QR"
              variant="qr"
              className="w-full h-auto rounded-xl"
            />
            <div className="text-center mt-3">
              <div className="text-[11px] text-slate-500">ชื่อบัญชี PromptPay</div>
              <div className="font-display font-bold text-base text-slate-900">
                {OFFICIAL_LINKS.promptPayName}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* VIP Tiers */}
      <section className="space-y-4">
        <h2 className="font-display font-bold text-xl text-slate-900 dark:text-white">
          ระดับยศผู้สนับสนุนถาวร
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {VIP_TIERS.map((t) => (
            <div
              key={t.name}
              className={`rounded-2xl border ${t.accent} bg-white dark:bg-[#111A2E] p-5 flex flex-col`}
            >
              <div className="font-display font-bold text-base text-slate-900 dark:text-white">
                {t.name}
              </div>
              <div className="font-num font-bold text-xl text-emerald-600 dark:text-emerald-400 mt-2">
                {t.amount}
              </div>
              <div className="text-xs font-semibold text-sky-600 dark:text-sky-400 mt-1">
                โบนัสเช็กอิน {t.bonus}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-3 leading-relaxed">
                {t.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Admin Slip Review Panel */}
      {isVerifiedVoteAdmin(currentUser) && (
        <section className="rounded-3xl border border-amber-500/35 bg-amber-500/5 p-6 space-y-4">
          <h2 className="font-display font-bold text-lg text-amber-800 dark:text-amber-300">
            [Admin] รายการสลิปรอตรวจสอบ ({donateSlips.length})
          </h2>
          {donateSlips.length === 0 ? (
            <p className="text-xs text-slate-500">ไม่มีสลิปค้างตรวจในขณะนี้</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {donateSlips.map((s) => (
                <div
                  key={s.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-4 flex gap-3"
                >
                  <img
                    src={sanitizeSafeImageSrc(s.imageData, 2_000_000)}
                    alt={s.name}
                    className="w-20 h-28 object-cover rounded-xl border border-slate-200 dark:border-slate-700 shrink-0"
                  />
                  <div className="flex-1 min-w-0 flex flex-col">
                    <div className="font-semibold text-sm truncate">{s.name}</div>
                    <div className="font-num font-bold text-base text-emerald-600 dark:text-emerald-400">
                      {formatNum(s.amount)} ฿
                    </div>
                    {s.note && <div className="text-xs text-slate-500 truncate">{s.note}</div>}
                    <div className="text-[11px] font-semibold mt-1 text-slate-400">
                      สถานะ: {s.status}
                    </div>
                    <div className="mt-auto pt-2 flex gap-2">
                      {s.status !== 'approved' && (
                        <button
                          type="button"
                          onClick={() => adminApproveSlip(s)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-semibold cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> อนุมัติ
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          openConfirm({
                            title: 'สำรองและลบสลิป',
                            message: 'ระบบจะดาวน์โหลดรูปสลิปสำรองเก็บไว้ก่อนลบออกจากฐานข้อมูล ยืนยันไหมครับ?',
                            danger: true,
                            confirmText: 'สำรอง & ลบ',
                            onConfirm: () => {
                              adminDeleteSlip(s);
                            },
                          })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/15 text-rose-600 dark:text-rose-400 text-[11px] font-semibold cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> ลบ
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
