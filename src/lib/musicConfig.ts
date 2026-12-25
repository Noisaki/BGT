// =============================================================================
// 🎵 BGT MUSIC & SFX CONFIG — ไฟล์เดียวรวมเพลงและเสียงทั้งหมด
// -----------------------------------------------------------------------------
// วิธีเพิ่มหรือเปลี่ยนเพลง:
//   1. นำไฟล์ .mp3 ไปวางไว้ในโฟลเดอร์ images/ ของโปรเจกต์
//   2. แก้ไข path (src) หรือเพิ่มรายการใหม่ใน MUSIC_TRACKS ด้านล่าง
//   3. หากยังไม่วางไฟล์ .mp3 ระบบจะเล่นเสียงดนตรีสำรอง (Web Audio Chime) ให้อัตโนมัติ
// =============================================================================

export interface MusicTrackConfig {
  id: string;
  title: string;
  subtitle: string;
  /** พาธไฟล์เสียง เช่น 'images/xmas_bgm.mp3' หรือลิงก์ https://...mp3 */
  src: string;
  /** ระดับเสียงเริ่มต้น (0.0 - 1.0) */
  volume: number;
  /** โทนเสียงสำรองกรณีไฟล์ .mp3 ยังไม่ถูกอัปโหลด */
  fallbackMood: 'xmas' | 'cozy' | 'thai' | 'horror' | 'none';
  /** แสดงในตัวเลือกเพลงหน้าเว็บหรือไม่ */
  visibleInPicker: boolean;
}

export const MUSIC_TRACKS: MusicTrackConfig[] = [
  {
    id: 'xmas',
    title: '🎄 เพลงคริสต์มาส BGT',
    subtitle: 'บรรยากาศหิมะ & ระฆังฤดูหนาว',
    src: 'images/xmas_bgm.mp3',
    volume: 0.32,
    fallbackMood: 'xmas',
    visibleInPicker: true,
  },
  {
    id: 'default',
    title: '🎧 เพลงหลัก BGT',
    subtitle: 'ฟังสบายระหว่างเลือกเกมแปลไทย',
    src: 'images/bgm1.mp3',
    volume: 0.32,
    fallbackMood: 'cozy',
    visibleInPicker: true,
  },
  {
    id: 'loykrathong',
    title: '🪷 เพลงเทศกาลลอยกระทง',
    subtitle: 'ธีมเทศกาลย้อนหลัง',
    src: 'images/loykrathong.mp3',
    volume: 0.28,
    fallbackMood: 'thai',
    visibleInPicker: true,
  },
  // ⬇️ สามารถก๊อปปี้บล็อกนี้เพื่อเพิ่มเพลงใหม่ในอนาคตได้เลยครับ!
  // {
  //   id: 'custom_1',
  //   title: '🎵 เพลงใหม่ของผม',
  //   subtitle: 'ใส่คำอธิบายสั้นๆ',
  //   src: 'images/my_song.mp3',
  //   volume: 0.35,
  //   fallbackMood: 'cozy',
  //   visibleInPicker: true,
  // },
  {
    id: 'curse_1',
    title: '🩸 เสียงหลอนรอบแรก',
    subtitle: 'ระบบคำสาป .EXE',
    src: 'images/curse_bgm.mp3',
    volume: 0.42,
    fallbackMood: 'horror',
    visibleInPicker: false,
  },
  {
    id: 'curse_2',
    title: '👁️ เสียงราชาคำสาป',
    subtitle: 'TRUE CURSE .EXE',
    src: 'images/curse_bgm2.mp3',
    volume: 0.45,
    fallbackMood: 'horror',
    visibleInPicker: false,
  },
];

export const SFX_FILES = {
  jumpscare: 'images/jumpscare.mp3',
  cry: 'images/cry.mp3',
} as const;

export const HORROR_IMAGES = Array.from(
  { length: 10 },
  (_, i) => `images/curse_${i + 1}.png`
);

export function getMusicTrackById(id: string): MusicTrackConfig {
  return MUSIC_TRACKS.find((t) => t.id === id) || MUSIC_TRACKS[0];
}
