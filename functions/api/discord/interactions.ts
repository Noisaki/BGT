interface Env {
  DISCORD_PUBLIC_KEY?: string;
  DISCORD_BOT_TOKEN?: string;
  FIREBASE_SERVICE_ACCOUNT?: string;
  FIREBASE_DATABASE_URL?: string;
}

const DEFAULT_DB_URL =
  'https://bgt-temp-default-rtdb.asia-southeast1.firebasedatabase.app';

const DAILY_VOTE_LIMIT = 3; // โควตาโหวต 3 ครั้ง/คน/วัน

// ---------------- Helpers: Discord Signature (Ed25519) ----------------
function hexToUint8Array(hex: string): Uint8Array<ArrayBuffer> {
  const clean = hex.trim();
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < clean.length; i += 2) {
    bytes[i / 2] = parseInt(clean.substring(i, i + 2), 16);
  }
  return bytes;
}

async function verifyDiscordSignature(
  rawBody: string,
  signatureHex: string,
  timestamp: string,
  publicKeyHex: string
): Promise<boolean> {
  try {
    const publicKey = await crypto.subtle.importKey(
      'raw',
      hexToUint8Array(publicKeyHex),
      { name: 'Ed25519' },
      false,
      ['verify']
    );
    const encoder = new TextEncoder();
    const message = encoder.encode(timestamp + rawBody);
    return await crypto.subtle.verify(
      'Ed25519',
      publicKey,
      hexToUint8Array(signatureHex),
      message
    );
  } catch {
    return false;
  }
}

// ---------------- Helpers: Firebase OAuth2 Access Token ----------------
function base64UrlEncode(input: string | Uint8Array): string {
  const bytes =
    typeof input === 'string' ? new TextEncoder().encode(input) : input;
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function pemToArrayBuffer(pem: string): ArrayBuffer {
  const clean = pem
    .replace(/-----BEGIN PRIVATE KEY-----/, '')
    .replace(/-----END PRIVATE KEY-----/, '')
    .replace(/\\n/g, '')
    .replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

async function getFirebaseAccessToken(serviceAccountJson: string): Promise<string> {
  const sa = JSON.parse(serviceAccountJson);
  const now = Math.floor(Date.now() / 1000);

  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = base64UrlEncode(
    JSON.stringify({
      iss: sa.client_email,
      scope:
        'https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/firebase.database',
      aud: 'https://oauth2.googleapis.com/token',
      exp: now + 3600,
      iat: now,
    })
  );

  const signingInput = `${header}.${claim}`;
  const key = await crypto.subtle.importKey(
    'pkcs8',
    pemToArrayBuffer(sa.private_key),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const signature = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    key,
    new TextEncoder().encode(signingInput)
  );
  const jwt = `${signingInput}.${base64UrlEncode(new Uint8Array(signature))}`;

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }),
  });

  if (!tokenRes.ok) {
    throw new Error(`Firebase token error: ${await tokenRes.text()}`);
  }
  const tokenData: any = await tokenRes.json();
  return tokenData.access_token;
}

// ---------------- Helpers: สร้าง Embed & ปุ่มโหวต ----------------
function getTodayKey(): string {
  // เวลาไทย UTC+7 (YYYY-MM-DD)
  const thTime = new Date(Date.now() + 7 * 60 * 60 * 1000);
  return thTime.toISOString().slice(0, 10);
}

function buildProgressBar(percent: number): string {
  const filled = Math.max(0, Math.min(10, Math.round(percent / 10)));
  return '█'.repeat(filled) + '░'.repeat(10 - filled);
}

function buildVoteBoardPayload(requestsMap: Record<string, any>) {
  const items = Object.entries(requestsMap || {})
    .map(([id, data]) => ({
      id,
      title: String(data?.title || 'ไม่ระบุชื่อเกม'),
      votes: Number(data?.votes || 0),
    }))
    .sort((a, b) => b.votes - a.votes);

  const totalVotes = items.reduce((sum, item) => sum + item.votes, 0);
  const topItems = items.slice(0, 10);

  const descriptionLines = topItems.map((item, idx) => {
    const pct = totalVotes > 0 ? Math.round((item.votes / totalVotes) * 100) : 0;
    const bar = buildProgressBar(pct);
    return `**${idx + 1}. ${item.title}**\n\`${bar}\` **${item.votes.toLocaleString()}** โหวต (${pct}%)`;
  });

  const embed = {
    title: '🗳️ โพลโหวตเกมแปลไทย (ซิงก์เรียลไทม์กับเว็บ BGT)',
    description:
      descriptionLines.length > 0
        ? descriptionLines.join('\n\n')
        : 'ยังไม่มีรายการเกมที่เปิดโหวต',
    color: 0xf1c40f,
    footer: {
      text: `รวมทั้งหมด ${totalVotes.toLocaleString()} โหวต • โควตา ${DAILY_VOTE_LIMIT} โหวต/คน/วัน • bgt-duz.pages.dev`,
    },
    timestamp: new Date().toISOString(),
  };

  // สร้างปุ่มโหวต (Discord จำกัด 5 ปุ่มต่อแถว / ไม่เกิน 25 ปุ่มต่อข้อความ)
  const components: any[] = [];
  for (let i = 0; i < Math.min(topItems.length, 10); i += 5) {
    const rowItems = topItems.slice(i, i + 5);
    components.push({
      type: 1, // ACTION_ROW
      components: rowItems.map((item, idx) => ({
        type: 2, // BUTTON
        style: 1, // PRIMARY (น้ำเงิน)
        label: `${i + idx + 1}. ${item.title.slice(0, 60)}`,
        custom_id: `vote:${item.id}`,
      })),
    });
  }

  // แถวปุ่มลิงก์เปิดหน้าเว็บ
  components.push({
    type: 1,
    components: [
      {
        type: 2,
        style: 5, // LINK
        label: 'เปิดหน้าโหวตบนเว็บ BGT',
        url: 'https://bgt-duz.pages.dev/',
      },
    ],
  });

  return { embeds: [embed], components };
}

// ---------------- Main Handler ----------------
export const onRequestPost = async (context: {
  request: Request;
  env: Env;
}): Promise<Response> => {
  const { request, env } = context;
  const publicKey = env.DISCORD_PUBLIC_KEY?.trim();
  if (!publicKey) {
    return new Response('Service unavailable', { status: 503 });
  }

  const signature = request.headers.get('X-Signature-Ed25519') || '';
  const timestamp = request.headers.get('X-Signature-Timestamp') || '';
  const rawBody = await request.text();

  if (
    !signature ||
    !timestamp ||
    !(await verifyDiscordSignature(rawBody, signature, timestamp, publicKey))
  ) {
    return new Response('Invalid request signature', { status: 401 });
  }

  let interaction: any;
  try {
    interaction = JSON.parse(rawBody);
  } catch {
    return new Response('Invalid JSON', { status: 400 });
  }

  // 1) PING
  if (interaction.type === 1) {
    return new Response(JSON.stringify({ type: 1 }), {
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // 2) กดปุ่มโหวต (MESSAGE_COMPONENT)
  if (interaction.type === 3) {
    const customId: string = interaction.data?.custom_id || '';
    const userId: string =
      interaction.member?.user?.id || interaction.user?.id || 'unknown';

    if (customId.startsWith('vote:')) {
      const gameId = customId.replace('vote:', '').trim();

      if (!/^\d{15,22}$/.test(userId)) {
        return new Response(
          JSON.stringify({
            type: 4,
            data: {
              content: '❌ ไม่สามารถระบุตัวตนผู้ใช้ Discord ได้ครับ',
              flags: 64,
            },
          }),
          { headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (!env.FIREBASE_SERVICE_ACCOUNT) {
        return new Response(
          JSON.stringify({
            type: 4,
            data: {
              content: '❌ ระบบโหวตยังไม่พร้อมใช้งานชั่วคราวครับ',
              flags: 64,
            },
          }),
          { headers: { 'Content-Type': 'application/json' } }
        );
      }

      try {
        const dbUrl = (env.FIREBASE_DATABASE_URL || DEFAULT_DB_URL).replace(
          /\/$/,
          ''
        );
        const accessToken = await getFirebaseAccessToken(
          env.FIREBASE_SERVICE_ACCOUNT
        );
        const rtdbAuthHeader = { Authorization: `Bearer ${accessToken}` };
        const rtdbWriteHeaders = {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        };
        const todayKey = getTodayKey();

        // 1. เช็กโควตาโหวตรายวันของ Discord user คนนี้ (3 ครั้ง/วัน)
        const quotaUrl = `${dbUrl}/discord_vote_quota/${encodeURIComponent(todayKey)}/${encodeURIComponent(userId)}.json`;
        const quotaRes = await fetch(quotaUrl, { headers: rtdbAuthHeader });
        const quotaData: any = await quotaRes.json();

        // รองรับทั้งรูปแบบเก่า (มีข้อมูลแค่ 1 ครั้ง) และรูปแบบใหม่ (เก็บเป็น count)
        const usedVotes =
          typeof quotaData?.count === 'number'
            ? quotaData.count
            : quotaData
            ? 1
            : 0;

        if (usedVotes >= DAILY_VOTE_LIMIT) {
          return new Response(
            JSON.stringify({
              type: 4,
              data: {
                content: `⚠️ วันนี้คุณใช้โควตาโหวตครบ **${DAILY_VOTE_LIMIT}/${DAILY_VOTE_LIMIT}** ครั้งแล้วครับ กลับมาโหวตใหม่ได้พรุ่งนี้นะ!`,
                flags: 64,
              },
            }),
            { headers: { 'Content-Type': 'application/json' } }
          );
        }

        const nextUsedVotes = usedVotes + 1;
        const remainingVotes = DAILY_VOTE_LIMIT - nextUsedVotes;

        // 2. อ่านข้อมูลเกมทั้งหมดใน game_requests
        const reqUrl = `${dbUrl}/game_requests.json`;
        const reqRes = await fetch(reqUrl, { headers: rtdbAuthHeader });
        const requestsMap: Record<string, any> = (await reqRes.json()) || {};

        if (!requestsMap[gameId]) {
          return new Response(
            JSON.stringify({
              type: 4,
              data: {
                content: '❌ ไม่พบรายการเกมนี้ในฐานข้อมูลครับ',
                flags: 64,
              },
            }),
            { headers: { 'Content-Type': 'application/json' } }
          );
        }

        const currentVotes = Number(requestsMap[gameId].votes || 0);
        const newVotes = currentVotes + 1;
        const gameTitle = String(requestsMap[gameId].title || gameId);

        // 3. อัปเดตคะแนนโหวต + บันทึกโควตาผู้ใช้
        await Promise.all([
          fetch(
            `${dbUrl}/game_requests/${encodeURIComponent(gameId)}/votes.json`,
            {
              method: 'PUT',
              headers: rtdbWriteHeaders,
              body: JSON.stringify(newVotes),
            }
          ),
          fetch(quotaUrl, {
            method: 'PUT',
            headers: rtdbWriteHeaders,
            body: JSON.stringify({
              count: nextUsedVotes,
              lastGameId: gameId,
              at: Date.now(),
            }),
          }),
        ]);

        // อัปเดตค่าในหน่วยความจำเพื่อสร้าง Embed ใหม่ทันที
        requestsMap[gameId].votes = newVotes;

        // 4. สั่งแก้ไขข้อความ Embed เดิมใน Discord แบบเรียลไทม์
        const channelId = String(interaction.channel_id || '');
        const messageId = String(interaction.message?.id || '');
        if (
          env.DISCORD_BOT_TOKEN &&
          /^\d{15,22}$/.test(channelId) &&
          /^\d{15,22}$/.test(messageId)
        ) {
          const updatedBoard = buildVoteBoardPayload(requestsMap);
          await fetch(
            `https://discord.com/api/v10/channels/${channelId}/messages/${messageId}`,
            {
              method: 'PATCH',
              headers: {
                Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify(updatedBoard),
            }
          );
        }

        return new Response(
          JSON.stringify({
            type: 4,
            data: {
              content: `✅ คุณได้โหวตให้ **${gameTitle}** สำเร็จแล้ว! (คะแนนล่าสุด: **${newVotes.toLocaleString()}** โหวต • โควตาวันนี้เหลือ: **${remainingVotes}/${DAILY_VOTE_LIMIT}**)`,
              flags: 64,
            },
          }),
          { headers: { 'Content-Type': 'application/json' } }
        );
      } catch {
        return new Response(
          JSON.stringify({
            type: 4,
            data: {
              content: '❌ เกิดข้อผิดพลาดในการบันทึกคะแนน กรุณาลองใหม่อีกครั้งครับ',
              flags: 64,
            },
          }),
          { headers: { 'Content-Type': 'application/json' } }
        );
      }
    }
  }

  return new Response('Unhandled interaction type', { status: 400 });
};
