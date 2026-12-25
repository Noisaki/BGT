import { ExternalLink, Heart } from 'lucide-react';
import { OFFICIAL_LINKS } from '../lib/constants';
import { useApp } from '../contexts/AppContext';

export function Footer() {
  const { setPage } = useApp();

  return (
    <footer className="mt-16 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 md:grid-cols-3 gap-8 text-sm">
        <div>
          <div className="font-display font-bold text-base text-slate-900 dark:text-white">
            Ben the Game Translator
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 leading-relaxed max-w-xs">
            ชุมชนแปลเกมอิสระเป็นภาษาไทยที่ได้รับอนุญาตจากผู้พัฒนาต้นฉบับ เปิดให้ดาวน์โหลดและเล่นฟรี 100%
          </p>
        </div>

        <div>
          <div className="font-semibold text-xs uppercase tracking-wider text-slate-400 mb-3">
            เมนูหลัก
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-300">
            <button type="button" onClick={() => setPage('home')} className="text-left hover:text-emerald-500 cursor-pointer">หน้าหลัก</button>
            <button type="button" onClick={() => setPage('projects')} className="text-left hover:text-emerald-500 cursor-pointer">โปรเจกต์แปล</button>
            <button type="button" onClick={() => setPage('vote')} className="text-left hover:text-emerald-500 cursor-pointer">ขอเกมใหม่</button>
            <button type="button" onClick={() => setPage('eval')} className="text-left hover:text-emerald-500 cursor-pointer">ประเมินงานแปล</button>
            <button type="button" onClick={() => setPage('donate')} className="text-left hover:text-emerald-500 cursor-pointer">สนับสนุนทีมแปล</button>
            <button type="button" onClick={() => setPage('gacha')} className="text-left hover:text-emerald-500 cursor-pointer">มินิเกมทายปริศนา</button>
          </div>
        </div>

        <div>
          <div className="font-semibold text-xs uppercase tracking-wider text-slate-400 mb-3">
            ช่องทางทางการ
          </div>
          <div className="flex flex-col gap-2 text-xs text-slate-600 dark:text-slate-300">
            <a href={OFFICIAL_LINKS.itch} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 hover:text-emerald-500">
              <span>itch.io • คลังเกมทั้งหมด</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <a href={OFFICIAL_LINKS.discord} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 hover:text-emerald-500">
              <span>Discord • ชุมชน BGT</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <a href={OFFICIAL_LINKS.x} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 hover:text-emerald-500">
              <span>X (Twitter) • @Benzielovely</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      </div>
      <div className="border-t border-slate-100 dark:border-slate-800/80 py-4 text-center text-[11px] text-slate-400 flex items-center justify-center gap-1">
        <span>Made with</span>
        <Heart className="w-3 h-3 text-rose-500 fill-current" />
        <span>for the Thai VN & Indie Game Community</span>
      </div>
    </footer>
  );
}
