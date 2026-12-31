import { useState } from 'react';
import {
  Minus,
  Music,
  Pause,
  Play,
  Plus,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { pickLang } from '../lib/i18n';
import { MUSIC_TRACKS } from '../lib/musicConfig';

export function AudioToolbar() {
  const {
    soundOn,
    toggleSound,
    bgmEnabled,
    bgmTrackId,
    bgmVolume,
    bgmStatus,
    toggleBgm,
    selectBgmTrack,
    setBgmVolume,
    loginGateOpen,
    isHorrorTriggered,
    siteLang,
  } = useApp();
  const [expanded, setExpanded] = useState(false);

  const t = (th: string, en: string, ja: string, ko?: string, zh?: string) => pickLang(siteLang, { th, en, ja, ko, zh });

  if (loginGateOpen || isHorrorTriggered) return null;

  const visibleTracks = MUSIC_TRACKS.filter((track) => track.visibleInPicker);
  const volPct = Math.round(bgmVolume * 100);

  return (
    <div className="fixed bottom-4 left-3 sm:left-5 z-30 flex flex-col items-start gap-2">
      {expanded && (
        <div className="w-[290px] max-w-[calc(100vw-24px)] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md shadow-2xl p-3.5 text-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-display font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Music className="w-3.5 h-3.5 text-emerald-500" />
              <span>{t('เพลงประกอบ & ปรับเสียง', 'Music & Audio', 'BGM・音量設定', '음악 및 오디오 설정', '背景音乐与音效')}</span>
            </span>
            <button
              type="button"
              onClick={() => setExpanded(false)}
              aria-label={t('ปิดแถบเพลง', 'Close audio panel', 'オーディオパネルを閉じる', '오디오 패널 닫기', '关闭音频面板')}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Play/Pause + Volume % + -/+ */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={toggleBgm}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-semibold cursor-pointer transition-colors shrink-0 ${
                  bgmEnabled
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100'
                }`}
              >
                {bgmEnabled ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>
                  {bgmEnabled
                    ? t('หยุดเพลง', 'Pause', '一時停止', '일시정지', '暂停')
                    : t('เปิดเพลง', 'Play Music', '再生', '재생', '播放音乐')}
                </span>
              </button>
              <span className="font-num font-bold text-emerald-600 dark:text-emerald-400">
                {t(`เสียง ${volPct}%`, `Vol ${volPct}%`, `音量 ${volPct}%`, `음량 ${volPct}%`, `音量 ${volPct}%`)}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setBgmVolume(Math.max(0, +(bgmVolume - 0.1).toFixed(2)))}
                aria-label={t('ลดเสียง', 'Decrease volume', '音量を下げる', '음량 줄이기', '降低音量')}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Minus className="w-3 h-3" />
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={bgmVolume}
                aria-label={t('ระดับเสียงเพลง', 'Music volume', 'BGM音量', '배경음악 음량', '背景音乐音量')}
                onChange={(e) => setBgmVolume(Number(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer"
              />
              <button
                type="button"
                onClick={() => setBgmVolume(Math.min(1, +(bgmVolume + 0.1).toFixed(2)))}
                aria-label={t('เพิ่มเสียง', 'Increase volume', '音量を上げる', '음량 높이기', '提高音量')}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Track List (driven by single src/lib/musicConfig.ts) */}
          <div className="space-y-1 max-h-36 overflow-y-auto bgt-scroll pr-0.5">
            {visibleTracks.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 px-3 py-3 text-center text-[11px] text-slate-500 dark:text-slate-400">
                {t(
                  'ยังไม่มีเพลงประกอบในขณะนี้ — พร้อมเพิ่มเพลงใหม่ใน src/lib/musicConfig.ts',
                  'No background tracks configured — add new songs in src/lib/musicConfig.ts',
                  'BGMはまだ設定されていません — src/lib/musicConfig.ts に追加できます',
                  '현재 등록된 배경음악이 없습니다 — src/lib/musicConfig.ts에서 추가할 수 있습니다',
                  '暂无背景音乐 — 可在 src/lib/musicConfig.ts 中添加'
                )}
              </div>
            ) : (
              visibleTracks.map((track) => {
                const active = bgmTrackId === track.id && bgmEnabled;
                return (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => selectBgmTrack(track.id)}
                    className={`w-full text-left px-2.5 py-1.5 rounded-xl border transition-colors cursor-pointer ${
                      active
                        ? 'border-emerald-500/50 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                        : 'border-transparent hover:bg-slate-100 dark:hover:bg-slate-800/80 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div className="font-semibold truncate">{track.title}</div>
                    <div className="text-[10px] text-slate-400 truncate">{track.subtitle}</div>
                  </button>
                );
              })
            )}
          </div>

          {/* Quick Toggles */}
          <div className="grid grid-cols-1 gap-1.5 pt-2 border-t border-slate-200/70 dark:border-slate-800">
            <button
              type="button"
              onClick={toggleSound}
              className={`flex items-center justify-center gap-1.5 py-1.5 rounded-xl text-[11px] font-semibold cursor-pointer ${
                soundOn
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
              }`}
            >
              {soundOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span>{soundOn ? t('เสียงเอฟเฟกต์ (SFX): เปิด', 'Sound Effects (SFX): ON', '効果音 (SFX): ON', '효과음 (SFX): 켜짐', '音效 (SFX)：开') : t('เสียงเอฟเฟกต์ (SFX): ปิด', 'Sound Effects (SFX): OFF', '効果音 (SFX): OFF', '효과음 (SFX): 꺼짐', '音效 (SFX)：关')}</span>
            </button>
          </div>

          {/* Honest audio status if file isn't present in this preview or blocked by browser */}
          {bgmEnabled && bgmStatus === 'missing' && (
            <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-2 text-[10.5px] leading-relaxed text-amber-700 dark:text-amber-200">
              {t(
                'ยังไม่พบไฟล์เสียงนี้ในหน้าทดสอบปัจจุบัน — บนเว็บจริงที่มีไฟล์ในโฟลเดอร์ images/ เพลงจะเล่นอัตโนมัติ (ไม่มีเสียงสังเคราะห์ซ้อนครับ)',
                'Audio file not found in this preview. On the live site with files in images/, playback starts automatically.',
                'このプレビューでは音声ファイルが見つかりません。images/ フォルダにファイルがある本番環境では自動再生されます。',
                '현재 미리보기에서 오디오 파일을 찾을 수 없습니다. images/ 폴더에 파일이 있는 실제 사이트에서는 자동 재생됩니다.',
                '当前预览中未找到音频文件。在包含 images/ 音频文件的正式站点中会自动播放。'
              )}
            </div>
          )}
          {bgmEnabled && bgmStatus === 'blocked' && (
            <div className="rounded-xl border border-sky-500/35 bg-sky-500/10 p-2 text-[10.5px] leading-relaxed text-sky-700 dark:text-sky-200">
              {t(
                'เบราว์เซอร์รอบนี้บล็อกการเล่นอัตโนมัติ — กดปุ่มหยุดแล้วกดเปิดเพลงอีกครั้งได้เลยครับ',
                'Autoplay was blocked by your browser — click Pause and Play again to start audio.',
                'ブラウザが自動再生をブロックしました。一度停止して再度再生ボタンを押してください。',
                '브라우저가 자동 재생을 차단했습니다. 일시정지 후 다시 재생 버튼을 눌러주세요.',
                '浏览器阻止了自动播放，请点击暂停后再次点击播放。'
              )}
            </div>
          )}

          {/* Concise Guide */}
          <div className="rounded-xl bg-slate-100 dark:bg-slate-800/70 p-2 text-[10.5px] leading-relaxed text-slate-600 dark:text-slate-300">
            <strong>
              {t('ใช้เพลงจริงของคุณเท่านั้น:', 'Real audio files only:', '実ファイルのみ使用：', '실제 오디오 파일만 사용:', '仅使用真实音频文件：')}
            </strong>{' '}
            {t(
              'วางไฟล์ .mp3 ในโฟลเดอร์ images/ แล้วเพิ่มรายการที่ตำแหน่ง // TODO: ใส่เพลงใหม่ที่นี่ ใน src/lib/musicConfig.ts',
              'Place .mp3 files in images/ and register them in src/lib/musicConfig.ts.',
              '.mp3 ファイルを images/ に配置し、src/lib/musicConfig.ts に登録してください。',
              '.mp3 파일을 images/에 추가하고 src/lib/musicConfig.ts에 등록하세요.',
              '将 .mp3 文件放入 images/ 并在 src/lib/musicConfig.ts 中登记。'
            )}
          </div>
        </div>
      )}

      {/* Prominent labeled Music Pill */}
      <button
        type="button"
        id="musicToolbarBtn"
        onClick={() => setExpanded((v) => !v)}
        aria-label={t('เปิดตั้งค่าเพลงและเสียง', 'Open music & audio settings', 'BGM・音量設定を開く', '음악 및 오디오 설정 열기', '打开音乐与音频设置')}
        title={t('ตั้งค่าเพลงประกอบ & เสียง', 'Music & audio settings', 'BGM・効果音設定', '음악 및 오디오 설정', '音乐与音效设置')}
        className={`h-10 px-3.5 rounded-full border backdrop-blur-md shadow-lg flex items-center gap-2 text-xs font-semibold transition-all cursor-pointer ${
          bgmEnabled
            ? 'border-emerald-400/80 bg-emerald-600 hover:bg-emerald-500 text-white'
            : 'border-slate-300 dark:border-slate-600 bg-white/95 dark:bg-[#0F172A]/95 text-slate-800 dark:text-slate-100 hover:border-emerald-500/60'
        }`}
      >
        {bgmEnabled ? (
          <Music className="w-4 h-4 animate-pulse shrink-0" />
        ) : soundOn ? (
          <Volume2 className="w-4 h-4 text-emerald-500 shrink-0" />
        ) : (
          <VolumeX className="w-4 h-4 text-slate-400 shrink-0" />
        )}
        <span>
          {bgmEnabled
            ? t(`เพลง ${volPct}%`, `Music ${volPct}%`, `BGM ${volPct}%`, `음악 ${volPct}%`, `音乐 ${volPct}%`)
            : t('เปิดเพลง', 'Play Music', 'BGM再生', '음악 재생', '播放音乐')}
        </span>
      </button>
    </div>
  );
}
