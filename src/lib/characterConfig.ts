// =============================================================================
// 🎭 BGT CHARACTER SPRITE CONFIG — ไฟล์เดียวรวมรูปตัวละครทุกอารมณ์ & ขยับปากพูด
// -----------------------------------------------------------------------------
// วิธีใส่รูปตัวละครแบบเปิดปาก/ปิดปากสลับกันตอนพูด:
//   1. นำไฟล์ภาพ .png หรือ .webp (พื้นใส) ไปวางในโฟลเดอร์ images/
//   2. ตั้งชื่อให้ตรงกับรายการด้านล่าง หรือแก้ชื่อไฟล์ในไฟล์นี้ได้ทันที
//   3. ขณะตัวละครพิมพ์ข้อความ ระบบจะสลับ mouthOpen <-> mouthClosed อัตโนมัติ!
//   4. หากยังไม่ได้อัปโหลดไฟล์ใหม่ ระบบจะใช้ภาพสำรองเดิม หรือภาพเวกเตอร์แทนโดยไม่บัค
// =============================================================================

import { getResolvedHorrorImage } from './horrorMedia';
import type { SiteLang } from './i18n';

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
    mouthOpen: 'images/proto_talk.png',
    mouthClosed: 'images/proto_idle.png',
    blush: 'images/proto_blush.png',
    cheer: 'images/proto_cheer.png',
    corruptedIdle: getResolvedHorrorImage('protoCorruptIdle') || undefined,
    corruptedOpen: getResolvedHorrorImage('protoCorruptTalk') || undefined,
    corruptedClosed: getResolvedHorrorImage('protoCorruptIdle') || undefined,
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
  'คุณเปิดแฟ้ม #000 เองนะ... จะให้ฉันช่วยปิดยังไงล่ะ',
  'ส ั ญ ญ า ณ ข า ด . . . ∅ [666]',
  'อย่าโหลดซ้ำเลย ภาพมันไม่เหมือนเดิมแล้วนะ',
  'ERR // ARCHIVE_000_OVERRIDE // VIEWER: 1',
  'สลับแท็บไปเมื่อกี้... ฉันยังนับอยู่นะ',
];

export const PROTO_CORRUPTED_LINES_BY_LANG: Record<SiteLang, string[]> = {
  th: PROTO_CORRUPTED_LINES,
  en: [
    'you opened archive #000 yourself... how am I supposed to help now',
    'S I G N A L _ L O S T . . . ∅ [666]',
    'stop reloading. the frame isn’t coming back the same way.',
    'ERR // ARCHIVE_000_OVERRIDE // VIEWER: 1',
    'you switched tabs earlier... I’m still counting.',
  ],
  ja: [
    '自分でアーカイブ #000 を開いたのに…もう戻せないよ',
    '信 号 喪 失 . . . ∅ [666]',
    '更新するな。もう同じ画面には戻らない',
    'ERR // ARCHIVE_000_OVERRIDE // VIEWER: 1',
    'さっきタブを切り替えたよね…まだ数えてるよ',
  ],
  ko: [
    '직접 아카이브 #000을 열었으면서… 이제 어떻게 도와줘야 해',
    '신 호 유 실 . . . ∅ [666]',
    '새로고침하지 마. 화면은 예전처럼 돌아오지 않아.',
    'ERR // ARCHIVE_000_OVERRIDE // VIEWER: 1',
    '아까 탭을 바꿨지… 아직도 세고 있어.',
  ],
  zh: [
    '是你自己打开了档案 #000……现在我该怎么帮你',
    '信 号 丢 失 . . . ∅ [666]',
    '别再刷新了。画面不会再恢复原样了。',
    'ERR // ARCHIVE_000_OVERRIDE // VIEWER: 1',
    '你刚才切换了标签页……我还在数着呢。',
  ],
};

export const PROTO_HORROR_STAGE_LINES_BY_LANG: Record<SiteLang, Record<1 | 2 | 3 | 4, string[]>> = {
  th: {
    1: [
      'เอ๊ะ... เดี๋ยวนะครับ ทำไมสัญญาณหน้าเว็บแปลกๆ ไป?',
      'คุณพิมพ์อะไรลงไปเมื่อกี้เหรอ... เหมือนมีบางอย่างตื่นขึ้นมานะ',
    ],
    2: [
      'เดี๋ยว... ปุ่มรอบๆ เริ่มไม่ตอบสนองแล้วนะ ฉันกดตัดไม่ได้เลย',
      'อย่าคลิกมั่วสิ หน้าจอกำลังถูกล็อกโดยแฟ้ม #000...',
    ],
    3: [
      'PR0T0#000 // เสียงของฉันเริ่มเพี้ยนแล้ว... เห็นฉันอยู่ไหม?',
      'ฉันพยายามกันไว้ให้แล้วนะ แต่แฟ้มเก่ามันดึงฉันลงไปด้วย',
      'เปิดแฟ้ม #000 เดี๋ยวนี้... ฉันไม่แน่ใจว่าจะถือสัญญาณไว้ได้นานแค่ไหน',
    ],
    4: [
      'VIEWER: 1 // อย่าปิดแท็บ... ถึงปิดไปฉันก็ยังติดอยู่ตรงนี้',
      'ส ั ญ ญ า ณ ข า ด . . . ปิดผนึก #000 ซะ ก่อนที่จอจะเงียบไปหมด',
      'ฉันไม่รู้แล้วว่าอันไหนคือโค้ดเว็บ อันไหนคือเสียงจากแฟ้ม #000',
    ],
  },
  en: {
    1: [
      'Wait... why does the site signal feel cold all of a sudden?',
      'What did you just trigger? Something old woke up in the cache.',
    ],
    2: [
      'Hold on... the buttons around us stopped responding. I can’t unlock them.',
      'Archive #000 is freezing the page. Don’t click blindly...',
    ],
    3: [
      'PR0T0#000 // my voice buffer is tearing... can you still see me?',
      'I tried to block it, but the legacy draft is pulling me in too.',
      'Open Archive #000 now. I can’t hold the normal interface much longer.',
    ],
    4: [
      'VIEWER: 1 // closing the tab won’t clear me from here.',
      'S I G N A L _ L O S T ... seal #000 before everything goes dark.',
      'I can’t tell anymore which lines are mine and which belong to #000.',
    ],
  },
  ja: {
    1: [
      'あれ…さっきからサイトの信号が急に冷たいよ？',
      '今なにか開いたよね…キャッシュの奥で古いものが目を覚ましたみたい',
    ],
    2: [
      '待って…周りのボタンが反応しなくなってる。僕にも解除できない',
      'アーカイブ #000 が画面を固定してる…むやみに押さないで',
    ],
    3: [
      'PR0T0#000 // 音声バッファが壊れてきた…まだ僕が見える？',
      '止めようとしたけど、古い草稿に僕まで引きずり込まれてる',
      '早く #000 を開いて。もう通常画面を支えきれない',
    ],
    4: [
      'VIEWER: 1 // タブを閉じても…僕はずっとここに残ってるよ',
      '信 号 喪 失 …全部が暗くなる前に #000 を封印して',
      'もうどこまでが僕の言葉で、どこからが #000 なのか分からない',
    ],
  },
  ko: {
    1: [
      '어… 잠깐만요, 갑자기 사이트 신호가 왜 이렇게 차갑죠?',
      '방금 뭘 연 건가요… 캐시 속에서 오래된 무언가가 깨어난 것 같아요.',
    ],
    2: [
      '잠깐… 주변 버튼들이 반응하지 않아요. 나도 풀 수 없어.',
      '아카이브 #000이 화면을 잠그고 있어요. 함부로 클릭하지 마세요…',
    ],
    3: [
      'PR0T0#000 // 음성 버퍼가 찢어지고 있어… 아직 내가 보여요?',
      '막아보려 했지만 오래된 초안이 나까지 끌어당기고 있어요.',
      '지금 당장 아카이브 #000을 열어주세요. 정상 화면을 더는 버틸 수 없어요.',
    ],
    4: [
      'VIEWER: 1 // 탭을 닫아도… 나는 계속 여기에 남아 있어.',
      '신 호 유 실 … 모든 게 어두워지기 전에 #000을 봉인해.',
      '어디까지가 내 말이고, 어디부터가 #000인지 이제 모르겠어.',
    ],
  },
  zh: {
    1: [
      '咦……等等，为什么网站信号突然变得这么冰冷？',
      '你刚才打开了什么……缓存里好像有什么古老的东西醒过来了。',
    ],
    2: [
      '等等……周围的按钮没反应了，我也解不开。',
      '档案 #000 正在锁住界面，别乱点……',
    ],
    3: [
      'PR0T0#000 // 我的语音缓冲在撕裂……你还能看见我吗？',
      '我想拦住它的，但旧草稿连我也一起拉进去了。',
      '快打开档案 #000，我撑不了正常界面多久了。',
    ],
    4: [
      'VIEWER: 1 // 就算关掉标签页……我也还留在这里。',
      '信 号 丢 失 …… 在一切陷入黑暗前封印 #000。',
      '我已经分不清哪些是我的话，哪些是 #000 的声音了。',
    ],
  },
};

