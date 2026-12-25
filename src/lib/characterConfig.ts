// =============================================================================
// 🎭 BGT CHARACTER SPRITE CONFIG — ไฟล์เดียวรวมรูปตัวละครทุกอารมณ์ & ขยับปากพูด
// -----------------------------------------------------------------------------
// วิธีใส่รูปตัวละครแบบเปิดปาก/ปิดปากสลับกันตอนพูด:
//   1. นำไฟล์ภาพ .png หรือ .webp (พื้นใส) ไปวางในโฟลเดอร์ images/
//   2. ตั้งชื่อให้ตรงกับรายการด้านล่าง หรือแก้ชื่อไฟล์ในไฟล์นี้ได้ทันที
//   3. ขณะตัวละครพิมพ์ข้อความ ระบบจะสลับ mouthOpen <-> mouthClosed อัตโนมัติ!
//   4. หากยังไม่ได้อัปโหลดไฟล์ใหม่ ระบบจะใช้ภาพสำรองเดิม หรือภาพเวกเตอร์แทนโดยไม่บัค
// =============================================================================

export interface TalkingSpriteSet {
  /** ภาพตอนนิ่ง (ไม่พูด) */
  idle: string;
  /** ภาพตอนกระพริบตา (ถ้ามี) */
  blink?: string;
  /** ภาพตอนอ้าปากพูด (สลับกับ mouthClosed ระหว่างพิมพ์ข้อความ) */
  mouthOpen: string;
  /** ภาพตอนปิดปากพูด (สลับกับ mouthOpen ระหว่างพิมพ์ข้อความ) */
  mouthClosed: string;
  /** ภาพอารมณ์พิเศษ (ถ้ามี) */
  blush?: string;
  cheer?: string;
  /** ภาพตอนจั้มสแกร์ (สำหรับผี VN) */
  jumpscare?: string;
  /** ภาพตอนบิดเบี้ยว/โดนคำสาป (สำหรับ PROTO-AI) */
  corruptedIdle?: string;
  corruptedOpen?: string;
  corruptedClosed?: string;
  /** พาธสำรองกรณีไฟล์ mouthOpen/mouthClosed ยังไม่ถูกอัปโหลด */
  fallbackIdle?: string;
  fallbackTalk?: string;
}

export const CHARACTER_SPRITES: Record<'proto' | 'horror', TalkingSpriteSet> = {
  // 🤖 ผู้ช่วย AI: PROTO-AI
  proto: {
    idle: 'images/proto_idle.png',
    blink: 'images/proto_blink.png',
    mouthOpen: 'images/proto_open.png', // ← วางไฟล์อ้าปากที่นี่ (ถ้ายังไม่มีจะใช้ proto_talk.png แทน)
    mouthClosed: 'images/proto_closed.png', // ← วางไฟล์ปิดปากที่นี่ (ถ้ายังไม่มีจะใช้ proto_idle.png แทน)
    blush: 'images/proto_blush.png',
    cheer: 'images/proto_cheer.png',
    corruptedIdle: 'images/proto_corrupt_idle.png', // ← รูป PROTO-AI โดนคำสาปตอนนิ่ง
    corruptedOpen: 'images/proto_corrupt_open.png', // ← รูป PROTO-AI โดนคำสาปตอนอ้าปาก
    corruptedClosed: 'images/proto_corrupt_closed.png', // ← รูป PROTO-AI โดนคำสาปตอนปิดปาก
    fallbackIdle: 'images/proto_idle.png',
    fallbackTalk: 'images/proto_talk.png',
  },

  // 👁️ ตัวละครผี / บอส VN โหมดคำสาป (.EXE)
  horror: {
    idle: 'images/horror_idle.png', // ← รูปผีตอนนิ่ง (ถ้ายังไม่มีจะใช้ curse_1.png แทน)
    mouthOpen: 'images/horror_open.png', // ← รูปผีตอนอ้าปากพูด
    mouthClosed: 'images/horror_closed.png', // ← รูปผีตอนปิดปากพูด
    jumpscare: 'images/horror_jumpscare.png', // ← รูปผีตอนจั้มสแกร์เต็มจอ
    fallbackIdle: 'images/curse_1.png',
    fallbackTalk: 'images/curse_2.png',
  },
};

export interface HorrorVnChoice {
  id: string;
  label: string;
  replyLines: string[];
  nextStep: 'reaction_1' | 'final_verdict';
}

export const HORROR_VN_SCRIPT = {
  intro: [
    'เดี๋ยวก่อนนะ... อย่าเพิ่งปิดหน้านี้สิ',
    'ฉันเห็นนะว่าคุณกดให้คะแนนน้อย... บ่อยไปแล้ว',
    'ฉันนั่งแปลเกมพวกนี้จนดึกทุกคืน... คุณมีอะไรจะแก้ตัวไหม?',
  ],
  choices1: [
    {
      id: 'missclick',
      label: 'ผมกดพลาดครับ ไม่ได้ตั้งใจจริงๆ',
      replyLines: [
        'กดพลาด...? หึ อย่ามาโกหกฉันเลย',
        'คนกดพลาดไม่กดคะแนนต่ำซ้ำแล้วซ้ำเล่าแบบนี้หรอก',
      ],
      nextStep: 'reaction_1' as const,
    },
    {
      id: 'just_testing',
      label: 'ผมแค่ลองระบบเว็บเฉยๆ',
      replyLines: [
        'ลองระบบงั้นเหรอ... เอาความตั้งใจของฉันมาเป็นของเล่นสินะ',
        'ตลกดีนี่... แต่ฉันไม่ขำด้วยหรอกนะ',
      ],
      nextStep: 'reaction_1' as const,
    },
    {
      id: 'honest',
      label: 'ผมขอโทษครับ ครั้งหน้าจะบอกเหตุผลดีๆ',
      replyLines: [
        'คำขอโทษเหรอ...? พูดง่ายจังเลยนะ',
        'ฉันไม่เชื่อคำพูดสวยหรูของคุณอีกต่อไปแล้ว',
      ],
      nextStep: 'reaction_1' as const,
    },
  ],
  choices2: [
    {
      id: 'promise',
      label: 'สาบานเลย ผมจะไม่ทำอีกแล้ว',
      replyLines: [
        'สาบาน...? คำสัญญาของมนุษย์มันเชื่อถือไม่ได้หรอก',
        'ฉันไม่เชื่อคุณ... ไม่เคยเชื่อเลยแม้แต่นิดเดียว',
      ],
      nextStep: 'final_verdict' as const,
    },
    {
      id: 'spare_me',
      label: 'ปล่อยผมไปเถอะครับ ขอร้องล่ะ',
      replyLines: [
        'ปล่อยไปงั้นเหรอ...? แล้วใครจะรับผิดชอบความรู้สึกฉันล่ะ',
        'สายเกินไปแล้วล่ะ... ฉันไม่เชื่อคุณหรอก',
      ],
      nextStep: 'final_verdict' as const,
    },
    {
      id: 'refuse',
      label: 'ก็เกมมันไม่ถูกใจผมจริงๆ นี่',
      replyLines: [
        'อย่างนั้นสินะ... ในที่สุดก็ยอมรับความจริงจนได้',
        'ดีเลย... ฉันจะได้ไม่ต้องฟังคำแก้ตัวปลอมๆ ของคุณอีก',
      ],
      nextStep: 'final_verdict' as const,
    },
  ],
  finalLine: 'สมควรแล้ว... ลาก่อนนะ',
};

export const PROTO_CORRUPTED_LINES = [
  'ส ม ค ว ร แ ล้ ว . . . ล า ก่ อ น น ะ',
  'ห นี ไ ม่ พ้ น ห ร อ ก . . . ฉั น อ ยู่ ข้ า ง ห ลั ง คุ ณ',
  'E R R 0 R // P R 0 T 0 - A I _ O V E R R I D E',
  'ใ ห้ ค ะ แ น น น้ อ ย . . . บ่ อ ย ไ ป แ ล้ ว น ะ',
  'เ ข า ไ ม่ เ ชื่ อ คุ ณ ห ร อ ก . . . ฉั น ก็ เ ห มื อ น กั น',
];
