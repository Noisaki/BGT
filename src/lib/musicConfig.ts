// =============================================================================
// 🎵 BGT MUSIC & SFX CONFIG — ไฟล์เดียวรวมเพลงจริงทั้งหมด (ไม่มีเพลงสังเคราะห์)
// -----------------------------------------------------------------------------
// วิธีเพิ่มหรือเปลี่ยนเพลงในอนาคต:
//   1. นำไฟล์ .mp3 ไปวางไว้ในโฟลเดอร์ images/ ของโปรเจกต์
//   2. แก้ไข path (src) หรือก๊อปปี้บล็อกเพิ่มรายการใหม่ใน MUSIC_TRACKS ด้านล่าง
//   3. ระบบจะเล่นเฉพาะไฟล์เสียงจริงของคุณเท่านั้น ไม่สร้างเสียงดนตรีสังเคราะห์ซ้อนทับ
// =============================================================================

export interface MusicTrackConfig {
  id: string;
  title: string;
  subtitle: string;
  /** พาธไฟล์เสียงจริง เช่น 'images/bgm1.mp3' หรือลิงก์ https://...mp3 */
  src: string;
  /** ระดับเสียงอ้างอิงเริ่มต้น (0.0 - 1.0) */
  volume: number;
  /** แสดงในตัวเลือกเพลงหน้าเว็บหรือไม่ */
  visibleInPicker: boolean;
}

export const MUSIC_TRACKS: MusicTrackConfig[] = [
  {
    id: 'xmas',
    title: '🎄 เพลงคริสต์มาส BGT',
    subtitle: 'เพลงหลัก (images/bgm1.mp3)',
    src: 'images/bgm1.mp3',
    volume: 0.35,
    visibleInPicker: true,
  },
  {
    id: 'loykrathong',
    title: '🪷 เพลงเทศกาลลอยกระทง',
    subtitle: 'ธีมเทศกาลย้อนหลัง (images/loykrathong.mp3)',
    src: 'images/loykrathong.mp3',
    volume: 0.35,
    visibleInPicker: true,
  },
  // ⬇️ ในอนาคตเมื่อใส่ไฟล์เพลงเพิ่มในโฟลเดอร์ images/ ให้เอาเครื่องหมาย // ออกแล้วแก้ชื่อไฟล์ได้เลยครับ
  // {
  //   id: 'custom_1',
  //   title: '🎵 เพลงใหม่ของผม 1',
  //   subtitle: 'images/song2.mp3',
  //   src: 'images/song2.mp3',
  //   volume: 0.35,
  //   visibleInPicker: true,
  // },
  // {
  //   id: 'custom_2',
  //   title: '🎵 เพลงใหม่ของผม 2',
  //   subtitle: 'images/song3.mp3',
  //   src: 'images/song3.mp3',
  //   volume: 0.35,
  //   visibleInPicker: true,
  // },
  {
    id: 'minigame',
    title: '🎮 เพลงประกอบมินิเกม',
    subtitle: 'images/minigame_bgm.mp3',
    src: 'images/minigame_bgm.mp3',
    volume: 0.3,
    visibleInPicker: false,
  },
  {
    id: 'curse_1',
    title: '🩸 เสียงหลอนรอบแรก',
    subtitle: 'ระบบคำสาป .EXE',
    src: 'images/curse_bgm.mp3',
    volume: 0.45,
    visibleInPicker: false,
  },
  {
    id: 'curse_2',
    title: '👁️ เสียงราชาคำสาป',
    subtitle: 'TRUE CURSE .EXE',
    src: 'images/curse_bgm2.mp3',
    volume: 0.45,
    visibleInPicker: false,
  },
];

export const MINIGAME_BGM_SRC = 'images/minigame_bgm.mp3';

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
