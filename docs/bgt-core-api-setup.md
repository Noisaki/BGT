# การเชื่อมต่อเว็บ BGT กับบอท `BGT-Core` บน Wispbyte

ไฟล์พร้อมใช้งานสำหรับบอทอยู่ที่ `bot-integration/bgt-core-post-discord.js`

## 1. ตั้งค่าในบอท `BGT-Core` (Wispbyte)
1. คัดลอกไฟล์ `bot-integration/bgt-core-post-discord.js` ไปวางข้าง `bot.js`
2. ติดตั้งแพ็กเกจ (ถ้ายังไม่มี):
   ```bash
   npm install express discord.js dotenv
   ```
3. เพิ่มค่าในไฟล์ `.env` ของบอท (อย่าแชร์หรือ push ขึ้น GitHub):
   ```env
   WEB_API_SECRET=<สุ่มข้อความยาวๆ เช่น openssl rand -hex 32>
   WEB_API_PORT=3001
   ```
4. เรียกใช้ใน `bot.js`:
   ```js
   const { registerPostDiscordApi } = require('./bgt-core-post-discord');

   client.once('ready', () => {
     registerPostDiscordApi(client);
   });
   ```

## 2. ตั้งค่า Secret บน Cloudflare Pages (`Noisaki/BGT`)
เพื่อให้ `WEB_API_SECRET` อยู่ฝั่งเซิร์ฟเวอร์เท่านั้น (ไม่หลุดไปฝั่งเบราว์เซอร์) ให้เพิ่ม Environment Variables บน Cloudflare Pages → Settings → Environment variables:
- `BGT_CORE_API_URL` = URL HTTPS ของบอทบน Wispbyte (เช่น `https://your-bot.wispbyte.app`)
- `WEB_API_SECRET` = ค่าเดียวกับใน `.env` ของบอท

> หากยังไม่ได้ตั้ง `BGT_CORE_API_URL` + `WEB_API_SECRET` ระบบ `/api/discord/announce` จะ fallback ไปส่งผ่าน Discord REST API โดยใช้ `DISCORD_BOT_TOKEN` อัตโนมัติ (รองรับทั้งเลือกห้อง สี `@everyone`/`@here` และแนบรูป PNG เช่นเดียวกัน)

## 3. เติม Channel ID จริงในหน้าเว็บ
เปิดไฟล์ `src/lib/discordAnnounce.ts` แล้วแก้ไข `DISCORD_CHANNELS`:
- `📣 ข่าวสารอัปเดต` (`1334788612763680849`) — ใส่แล้ว
- `🌐 เว็บฮับ` (`CHANNEL_ID_WEB_HUB`) — แทนที่ด้วย ID จริง
- `📈 ความคืบหน้า` (`CHANNEL_ID_PROGRESS`) — แทนที่ด้วย ID จริง
- `🔄 เกมอัปเดตเรื่อยๆ` (`CHANNEL_ID_UPDATES`) — แทนที่ด้วย ID จริง
- `💭 พูดคุยทั่วไป` (`CHANNEL_ID_GENERAL`) — แทนที่ด้วย ID จริง
