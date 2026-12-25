export type QuizCharacterTier = 'main' | 'supporting' | 'minor';
export type QuizAnswerType = 'game' | 'character';

export interface QuizGameItem {
  id: string;
  en: string;
  th: string;
  modDownloadUrl?: string;
}

export interface QuizCharacterItem {
  id: string;
  gameId: string;
  en: string;
  th: string;
  tier: QuizCharacterTier;
}

export const QUIZ_CHARACTER_TIER_META: Record<
  QuizCharacterTier,
  { id: QuizCharacterTier; label: string; shortLabel: string; badgeCls: string }
> = {
  main: {
    id: 'main',
    label: 'ตัวละครหลัก (Main)',
    shortLabel: 'Main',
    badgeCls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  },
  supporting: {
    id: 'supporting',
    label: 'ตัวละครสมทบ (Supporting)',
    shortLabel: 'Supporting',
    badgeCls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  },
  minor: {
    id: 'minor',
    label: 'ตัวละครประกอบ/รับเชิญ (Minor)',
    shortLabel: 'Minor',
    badgeCls: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
  },
};

export const QUIZ_ANSWER_TYPE_META: Record<
  QuizAnswerType,
  { id: QuizAnswerType; label: string; desc: string }
> = {
  game: {
    id: 'game',
    label: 'ทายชื่อเกม (gamePool)',
    desc: 'ดึงตัวเลือกหลอกจากคลัง 11 เกม',
  },
  character: {
    id: 'character',
    label: 'ทายชื่อตัวละคร (characterPool)',
    desc: 'ดึงจากเกมเดียวกันและระดับ tier ก่อน หากไม่พอจะดึงข้ามเกมอัตโนมัติ',
  },
};

/** รายชื่อ 11 เกมหลักของ BGT สำหรับ gamePool */
export const DEFAULT_GAME_POOL: QuizGameItem[] = [
  { id: 'flaming_flagon', en: 'Flaming Flagon', th: 'เฟลมมิง ฟลากอน' },
  { id: 'after_class', en: 'After Class', th: 'อาฟเตอร์ คลาส' },
  { id: 'the_smoke_room', en: 'The Smoke Room', th: 'เดอะ สโมก รูม' },
  { id: 'tavern_of_spear', en: 'Tavern of Spear', th: 'ทาเวิร์น ออฟ สเปียร์' },
  { id: 'arches', en: 'Arches', th: 'อาร์เชส' },
  { id: 'echo', en: 'Echo', th: 'เอคโค่' },
  { id: 'two_hours', en: '2 Hours', th: 'ทู อาวส์' },
  { id: 'promises_to_keep', en: 'Promises to Keep', th: 'พรอมิสเซส ทู คีพ' },
  { id: 'temptations_ballad', en: "Temptation's Ballad", th: 'เทมป์เทชันส์ บัลลาด' },
  { id: 'repeat', en: 'Repeat', th: 'รีพีท' },
  { id: 'do_not_kill_me_jacob', en: 'Do Not Kill Me Jacob!! Extra', th: 'ดู น็อต คิล มี เจคอบ!! เอ็กซ์ตร้า' },
];

type RawCharTuple = readonly [en: string, th: string];

function expandCharacters(
  gameId: string,
  tier: QuizCharacterTier,
  rows: readonly RawCharTuple[]
): QuizCharacterItem[] {
  return rows.map(([en, th], idx) => {
    const slug = en
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 32);
    return {
      id: `${gameId}_${tier}_${slug || idx}`,
      gameId,
      en,
      th,
      tier,
    };
  });
}

/** ฐานข้อมูลตัวละครครบทั้ง 11 เกม แยกตามระดับ Main / Supporting / Minor */
export const DEFAULT_CHARACTER_POOL: QuizCharacterItem[] = [
  // [1] Flaming Flagon
  ...expandCharacters('flaming_flagon', 'main', [
    ['Fen', 'เฟน'],
    ['Gunther', 'กันเธอร์'],
  ]),
  ...expandCharacters('flaming_flagon', 'supporting', [
    ['Mjolnik', 'มโยลนิก'],
    ['Odachi', 'โอดาจิ'],
    ['Khaleb', 'คาเล็บ'],
    ['Kamau', 'คามาอู'],
    ['Grimwald', 'กริมวอลด์'],
    ['Terrance', 'เทอร์แรนซ์'],
    ['Niall', 'ไนออล'],
    ['Murry', 'เมอร์รี'],
    ['Uriah', 'ยูไรอาห์'],
    ['Marcus', 'มาร์คัส'],
  ]),
  ...expandCharacters('flaming_flagon', 'minor', [
    ['Oran', 'โอแรน'],
    ['Brick', 'บริก'],
    ['Boulder', 'โบลเดอร์'],
    ['Wu Shan', 'อู๋ ซาน'],
    ['Noafimm', 'โนอาฟิมม์'],
    ['Arek', 'อาเร็ก'],
    ['Trei', 'เทรย์'],
    ['Grant', 'แกรนต์'],
    ['Onyx', 'โอนิกซ์'],
    ['Phellos & Stellos', 'เฟลลอส & สเตลลอส'],
    ['Caladronius Valor Galliard "Cal"', 'คาลาดรอเนียส แวลอร์ กัลเลียร์ด "แคล"'],
  ]),

  // [2] After Class
  ...expandCharacters('after_class', 'main', [
    ['Walter', 'วอลเตอร์'],
    ['Mr. Parker', 'คุณพาร์กเกอร์'],
    ['Mark', 'มาร์ก'],
    ['Lars', 'ลาร์ส'],
    ['Coach Gil', 'โค้ชกิล'],
    ['Anders', 'แอนเดอร์ส'],
  ]),
  ...expandCharacters('after_class', 'supporting', [
    ['Herbert', 'เฮอร์เบิร์ต'],
    ['Mr. Thornton', 'คุณธอร์นตัน'],
    ['Edgar', 'เอ็ดการ์'],
    ['Logan', 'โลแกน'],
    ['Talbot', 'ทัลบอต'],
    ['Wilfred', 'วิลเฟรด'],
  ]),
  ...expandCharacters('after_class', 'minor', [
    ['Alex', 'อเล็กซ์'],
    ['Tora', 'โทระ'],
    ['Braum', 'บรอม'],
    ['Gordon', 'กอร์ดอน'],
    ['Amos', 'เอมอส'],
    ['Blaid', 'เบลด'],
    ['Brock', 'บร็อก'],
  ]),

  // [3] The Smoke Room
  ...expandCharacters('the_smoke_room', 'main', [
    ['Samuel Ayers', 'ซามูเอล เอเยอร์ส'],
    ['William Adler', 'วิลเลียม แอดเลอร์'],
    ['Murdoch Byrnes', 'เมอร์ด็อก เบิร์นส'],
    ['Clifford Tibbits', 'คลิฟฟอร์ด ทิบบิตส์'],
    ['Nikolai Krol', 'นิโคไล โครล'],
  ]),
  ...expandCharacters('the_smoke_room', 'supporting', [
    ['Todd Bronson', 'ทอดด์ บรอนสัน'],
    ['Kane Dunbar', 'เคน ดันบาร์'],
    ['Feng Yaolin', 'เฟิง เหย้าหลิน'],
    ['Jack Abner', 'แจ็ก แอบเนอร์'],
    ['James Hendricks III', 'เจมส์ เฮนดริกส์ ที่ 3'],
    ['John Begay', 'จอห์น บีเกย์'],
    ['Harlan Perkins', 'ฮาร์แลน เพอร์กินส์'],
    ['Gregory Briggs', 'เกรกอรี บริกส์'],
    ['Huxley Greene', 'ฮักซ์ลีย์ กรีน'],
  ]),
  ...expandCharacters('the_smoke_room', 'minor', [
    ['Alfred Byrnes', 'อัลเฟรด เบิร์นส'],
    ['Dahlia Byrnes', 'ดาห์เลีย เบิร์นส'],
    ['Gretchen Byrnes', 'เกรตเชน เบิร์นส'],
    ['Holly Byrnes', 'ฮอลลี เบิร์นส'],
    ['Seamus Byrnes', 'เชมัส เบิร์นส'],
    ['Andy Adler', 'แอนดี แอดเลอร์'],
    ['Beckett Moore', 'เบกเกตต์ มัวร์'],
    ['Porter Moore', 'พอร์เตอร์ มัวร์'],
    ['Cordelia Hendricks', 'คอร์ดีเลีย เฮนดริกส์'],
    ['Cynthia Tsosie', 'ซินเธีย โซซี'],
    ['Tsela Begay', 'เซลา บีเกย์'],
    ['Dimitri Popov', 'ดิมิทรี โปปอฟ'],
    ['Dora Soranzo', 'ดอรา โซรันโซ'],
    ['Chang Fulin', 'ฉาง ฝูหลิน'],
    ['Franz Testerman', 'ฟรานซ์ เทสเตอร์แมน'],
    ['Jebediah Coles', 'เจเบไดอาห์ โคลส์'],
    ['Jim Sterling', 'จิม สเตอร์ลิง'],
    ['Marcy Greene', 'มาร์ซี กรีน'],
    ['Melissa Boike', 'เมลิสซา บอยก์'],
    ['Paul Frackson', 'พอล แฟรกสัน'],
    ['Ralph Walker', 'ราล์ฟ วอล์กเกอร์'],
    ['Reed Morris', 'รีด มอร์ริส'],
    ['Avery', 'เอเวอรี'],
    ['Benjamin Keyes', 'เบนจามิน คียส์'],
    ['Blithe Washington', 'ไบลธ์ วอชิงตัน'],
    ['Caldwell', 'คอลด์เวลล์'],
    ['Felipe', 'เฟลิเป'],
    ['Hattie', 'แฮตตี'],
    ['Nate', 'เนต'],
    ['Neil', 'นีล'],
    ['Reubin', 'รูบิน'],
  ]),

  // [4] Tavern of Spear
  ...expandCharacters('tavern_of_spear', 'main', [
    ['Eyvind', 'เอย์วินด์'],
    ['Snow', 'สโนว์'],
    ['Hakan', 'ฮาคาน'],
    ['Chet', 'เชต'],
    ['Witer', 'ไวเตอร์'],
    ['Boss', 'บอส'],
    ['Thane', 'เธน'],
    ['Nauxus', 'น็อกซัส'],
    ['Axel', 'แอกเซล'],
    ['Rasmus', 'รัสมุส'],
  ]),
  ...expandCharacters('tavern_of_spear', 'supporting', [
    ['Roushk', 'รูชก์'],
    ['Frode', 'โฟรเด'],
    ['Bread', 'เบรด'],
    ['Selye', 'เซลเย'],
    ['Atahkakoop', 'อาทาห์คาคูป'],
    ['Einar', 'ไอนาร์'],
    ['Jørgen', 'เยอร์เกน'],
    ['Horace', 'ฮอเรซ'],
    ['Asmund', 'อัสมุนด์'],
    ['King Harald', 'ราชาฮารัลด์'],
    ['Meko', 'เมโกะ'],
    ['Mikkel', 'มิกเคล'],
  ]),
  ...expandCharacters('tavern_of_spear', 'minor', [
    ['Pierro', 'ปิแอร์โร'],
    ['Mama Rose', 'มามา โรส'],
    ['Walden & Wally', 'วอลเดน & วอลลี'],
    ['Lana', 'ลานา'],
    ['Ebb', 'เอ็บบ์'],
    ['Parif', 'พาริฟ'],
    ['Flo', 'โฟล'],
    ['Red', 'เรด'],
    ['Blue', 'บลู'],
    ['Tomahawk', 'โทมาฮอว์ก'],
    ['Kin', 'คิน'],
    ['Kith', 'คิธ'],
    ['Pierce Dagon', 'เพียร์ซ ดากอน'],
    ['Máng', 'หมัง'],
    ['Leatherhead', 'เลเธอร์เฮด'],
  ]),

  // [5] Arches
  ...expandCharacters('arches', 'main', [
    ['Cameron Wilson', 'คาเมรอน วิลสัน'],
    ['Devon Ortega', 'เดวอน ออร์เตกา'],
    ['Arturo "Artie" Herrera', 'อาร์ตูโร "อาร์ตี" เอร์เรรา'],
  ]),
  ...expandCharacters('arches', 'supporting', [
    ['Brian Dubois', 'ไบรอัน ดูบัวส์'],
    ['Duke', 'ดยุก'],
    ['Maria', 'มาเรีย'],
  ]),
  ...expandCharacters('arches', 'minor', [
    ['Cody', 'โคดี'],
    ['Daniel Gallegos', 'แดเนียล กาเยโกส'],
    ['Socket Man', 'ซ็อกเก็ต แมน'],
  ]),

  // [6] Echo
  ...expandCharacters('echo', 'main', [
    ['Chase Hunter', 'เชส ฮันเตอร์'],
    ['Leo Alvarez', 'ลีโอ อัลวาเรซ'],
    ['Carl Hendricks', 'คาร์ล เฮนดริกส์'],
    ['Flynn Moore', 'ฟลินน์ มัวร์'],
    ['Jenna Begay', 'เจนนา บีเกย์'],
    ['Tobias "TJ" Hess', 'โทไบอัส "ทีเจ" เฮสส์'],
  ]),
  ...expandCharacters('echo', 'supporting', [
    ['Brian Dubois', 'ไบรอัน ดูบัวส์'],
    ['Clint', 'คลินต์'],
    ['Duke', 'ดยุก'],
    ['Kudzu Téngwàn', 'คุดซึ เถิงว่าน'],
    ['Mayor Moore', 'นายกเทศมนตรีมัวร์'],
    ['Sydney Bronson', 'ซิดนีย์ บรอนสัน'],
    ['Heather', 'เฮเธอร์'],
    ['Raven', 'เรเวน'],
    ['Jeremy Begay', 'เจเรมี บีเกย์'],
    ['John Begay', 'จอห์น บีเกย์'],
    ['James Hendricks I', 'เจมส์ เฮนดริกส์ ที่ 1'],
  ]),
  ...expandCharacters('echo', 'minor', [
    ['Daxton', 'แดกซ์ตัน'],
    ['Injy', 'อินจี'],
    ['Janice Adler', 'เจนิซ แอดเลอร์'],
    ['Julian', 'จูเลียน'],
    ['Keith', 'คีธ'],
    ['Micha', 'มิชา'],
    ['Mr. Bronson', 'คุณบรอนสัน'],
    ['Ryan', 'ไรอัน'],
    ['Socket Man', 'ซ็อกเก็ต แมน'],
  ]),

  // [7] 2 Hours
  ...expandCharacters('two_hours', 'main', [
    ['Jordan', 'จอร์แดน'],
    ['Greg', 'เกรก'],
  ]),

  // [8] Promises to Keep
  ...expandCharacters('promises_to_keep', 'main', [
    ['Leo', 'ลีโอ'],
    ['Rofi', 'โรฟี'],
    ['Artemis D. Ironson "Artie"', 'อาร์เทมิส ดี. ไอรอนสัน "อาร์ตี"'],
    ['Ollie / Olliver', 'ออลลี / ออลลิเวอร์'],
    ['Hunter', 'ฮันเตอร์'],
    ['Theodore "Theo" Donovan', 'ธีโอดอร์ "ธีโอ" โดโนแวน'],
  ]),

  // [9] Temptation's Ballad
  ...expandCharacters('temptations_ballad', 'main', [
    ['Cole / Collodi Bonebreaker', 'โคล / คอลโลดี โบนเบรกเกอร์'],
    ['Sidd Shrikewood', 'ซิดด์ ชไรก์วูด'],
    ['Artemi Johanna Gautier', 'อาร์เทมี โจแอนนา โกติเยร์'],
  ]),
  ...expandCharacters('temptations_ballad', 'supporting', [
    ['Marrow Bonebreaker', 'แมร์โรว์ โบนเบรกเกอร์'],
    ['Hamish', 'แฮมิช'],
    ['Clyde Bessemer', 'ไคลด์ เบสเซเมอร์'],
    ['Ilia Shrikewood', 'อิเลีย ชไรก์วูด'],
    ['Rennet Shrikewood', 'เรนเน็ต ชไรก์วูด'],
    ['Reinier', 'ไรเนียร์'],
    ["Calder O'Shannessy", 'คาลเดอร์ โอแชนเนสซี'],
    ['Wes', 'เวส'],
  ]),
  ...expandCharacters('temptations_ballad', 'minor', [
    ['Dorothea Arnault', 'โดโรเธีย อาร์โนลต์'],
  ]),

  // [10] Repeat
  ...expandCharacters('repeat', 'main', [
    ['Euca', 'ยูคา'],
    ['Sissel Bradley', 'ซิสเซล แบรดลีย์'],
    ['Owen Lorelei', 'โอเวน ลอเรไล'],
    ['Phillip Tan', 'ฟิลลิป แทน'],
    ['Jinevra "Jinny" Corlisse', 'จิเนฟรา "จินนี" คอร์ลิสส์'],
  ]),
  ...expandCharacters('repeat', 'supporting', [
    ['Halley', 'แฮลลีย์'],
    ['Samuel Clark', 'ซามูเอล คลาร์ก'],
    ['Hershel McDermott', 'เฮอร์เชล แมกเดอร์มอตต์'],
    ['Cecilia Bradley', 'เซซิเลีย แบรดลีย์'],
    ['Graham Belladona', 'เกรแฮม เบลลาโดนา'],
    ['Oleander Lorelei', 'โอเลอันเดอร์ ลอเรไล'],
    ['The Black Lady of Bradley Woods', 'สุภาพสตรีชุดดำแห่งป่าแบรดลีย์'],
  ]),
  ...expandCharacters('repeat', 'minor', [
    ['Heather Adlai', 'เฮเธอร์ แอดไล'],
    ['Mrs. Corlisse', 'คุณนายคอร์ลิสส์'],
    ['Mimir', 'มีมีร์'],
    ['Echo', 'เอคโค่'],
    ['Remnant', 'เรมแนนต์'],
  ]),

  // [11] Do Not Kill Me Jacob!! Extra
  ...expandCharacters('do_not_kill_me_jacob', 'main', [
    ['Jacob / Jacobs Ram', 'เจคอบ / เจคอบส์ แรม'],
  ]),
  ...expandCharacters('do_not_kill_me_jacob', 'supporting', [
    ['Hank', 'แฮงก์'],
    ['Joss', 'จอสส์'],
    ['James', 'เจมส์'],
  ]),
];

export function formatGameLabel(game: Pick<QuizGameItem, 'en' | 'th'>): string {
  const en = String(game.en || '').trim();
  const th = String(game.th || '').trim();
  if (en && th && en.toLowerCase() !== th.toLowerCase()) {
    return `${en} (${th})`;
  }
  return en || th;
}

export function formatCharLabel(char: Pick<QuizCharacterItem, 'en' | 'th'>): string {
  const en = String(char.en || '').trim();
  const th = String(char.th || '').trim();
  if (en && th && en.toLowerCase() !== th.toLowerCase()) {
    return `${en} (${th})`;
  }
  return en || th;
}

export function getGameById(
  gameId: string | undefined | null,
  gamePool: readonly QuizGameItem[] = DEFAULT_GAME_POOL
): QuizGameItem | undefined {
  if (!gameId) return undefined;
  return gamePool.find((g) => g.id === gameId);
}

export function getCharactersForGame(
  gameId: string | undefined | null,
  characterPool: readonly QuizCharacterItem[] = DEFAULT_CHARACTER_POOL,
  allowedTiers?: readonly QuizCharacterTier[]
): QuizCharacterItem[] {
  const pool = gameId ? characterPool.filter((c) => c.gameId === gameId) : [...characterPool];
  if (!allowedTiers || allowedTiers.length === 0) return pool;
  return pool.filter((c) => allowedTiers.includes(c.tier));
}

export function getAllCharacterNames(
  characterPool: readonly QuizCharacterItem[] = DEFAULT_CHARACTER_POOL
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const c of characterPool) {
    const label = formatCharLabel(c);
    const key = label.toLowerCase();
    if (!label || seen.has(key)) continue;
    seen.add(key);
    out.push(label);
  }
  return out;
}

export function slugifyGameId(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 48);
}

export function parseCustomGameLines(raw: string): QuizGameItem[] {
  const seen = new Set<string>();
  const out: QuizGameItem[] = [];
  for (const line of String(raw || '').split(/\r?\n/)) {
    const clean = line.trim();
    if (!clean) continue;
    const parts = clean.split('|').map((s) => s.trim());
    const en = (parts[0] || '').slice(0, 100);
    if (!en) continue;
    const th = (parts[1] || en).slice(0, 100);
    const id = slugifyGameId(en) || `game_${out.length + 1}`;
    if (seen.has(id)) continue;
    seen.add(id);
    const modDownloadUrl = parts[2] ? parts[2].slice(0, 300) : undefined;
    out.push({ id, en, th, modDownloadUrl });
    if (out.length >= 100) break;
  }
  return out;
}

export function sanitizeQuizGamePool(raw: unknown): QuizGameItem[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return DEFAULT_GAME_POOL.map((g) => ({ ...g }));
  }
  const seen = new Set<string>();
  const out: QuizGameItem[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Partial<QuizGameItem>;
    const en = String(obj.en || '').trim().slice(0, 100);
    const th = String(obj.th || en).trim().slice(0, 100);
    if (!en) continue;
    const id = slugifyGameId(String(obj.id || en)) || `game_${out.length + 1}`;
    if (seen.has(id)) continue;
    seen.add(id);
    const modDownloadUrl = obj.modDownloadUrl ? String(obj.modDownloadUrl).trim().slice(0, 300) : undefined;
    out.push({ id, en, th, ...(modDownloadUrl ? { modDownloadUrl } : {}) });
    if (out.length >= 100) break;
  }
  return out.length > 0 ? out : DEFAULT_GAME_POOL.map((g) => ({ ...g }));
}

export function sanitizeQuizCharacterPool(raw: unknown): QuizCharacterItem[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return DEFAULT_CHARACTER_POOL.map((c) => ({ ...c }));
  }
  const validTiers: QuizCharacterTier[] = ['main', 'supporting', 'minor'];
  const seen = new Set<string>();
  const out: QuizCharacterItem[] = [];
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const obj = item as Partial<QuizCharacterItem>;
    const en = String(obj.en || '').trim().slice(0, 100);
    const th = String(obj.th || en).trim().slice(0, 100);
    const gameId = slugifyGameId(String(obj.gameId || ''));
    if (!en || !gameId) continue;
    const tier: QuizCharacterTier = validTiers.includes(obj.tier as QuizCharacterTier)
      ? (obj.tier as QuizCharacterTier)
      : 'main';
    const id = String(obj.id || `${gameId}_${tier}_${slugifyGameId(en) || i}`).trim().slice(0, 80);
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({ id, gameId, en, th, tier });
    if (out.length >= 1500) break;
  }
  return out.length > 0 ? out : DEFAULT_CHARACTER_POOL.map((c) => ({ ...c }));
}
