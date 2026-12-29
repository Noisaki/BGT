interface Env {
  DISCORD_BOT_TOKEN?: string;
  DISCORD_REQUEST_CHANNEL?: string;
  DISCORD_VOTE_CHANNEL?: string;
  FIREBASE_SERVICE_ACCOUNT?: string;
  FIREBASE_DATABASE_URL?: string;
}

const DEFAULT_DB_URL =
  'https://bgt-temp-default-rtdb.asia-southeast1.firebasedatabase.app';

// ใส่ ID ห้องโหวตเกมแปลไทยไว้เป็นค่าเริ่มต้นเลย
const DEFAULT_VOTE_CHANNEL = '1587326454327414935';
const DAILY_VOTE_LIMIT = 3;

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

  const components: any[] = [];
  for (let i = 0; i < Math.min(topItems.length, 10); i += 5) {
    const rowItems = topItems.slice(i, i + 5);
    components.push({
      type: 1,
      components: rowItems.map((item, idx) => ({
        type: 2,
        style: 1,
        label: `${i + idx + 1}. ${item.title.slice(0, 60)}`,
        custom_id: `vote:${item.id}`,
      })),
    });
  }

  components.push({
    type: 1,
    components: [
      {
        type: 2,
        style: 5,
        label: 'เปิดหน้าโหวตบนเว็บ BGT',
        url: 'https://bgt-duz.pages.dev/',
      },
    ],
  });

  return { embeds: [embed], components };
}

// ---------------- Main Handler ----------------
export const onRequest = async (context: {
  request: Request;
  env: Env;
}): Promise<Response> => {
  const { env, request } = context;

  if (!env.DISCORD_BOT_TOKEN || !env.FIREBASE_SERVICE_ACCOUNT) {
    return new Response(
      JSON.stringify({
        error: 'Missing DISCORD_BOT_TOKEN or FIREBASE_SERVICE_ACCOUNT',
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const url = new URL(request.url);
  const channelId =
    url.searchParams.get('channelId') ||
    env.DISCORD_VOTE_CHANNEL ||
    DEFAULT_VOTE_CHANNEL;
  const forceNew = url.searchParams.get('new') === '1';

  try {
    const dbUrl = (env.FIREBASE_DATABASE_URL || DEFAULT_DB_URL).replace(
      /\/$/,
      ''
    );
    const accessToken = await getFirebaseAccessToken(
      env.FIREBASE_SERVICE_ACCOUNT
    );

    const reqRes = await fetch(
      `${dbUrl}/game_requests.json?access_token=${accessToken}`
    );
    const requestsMap: Record<string, any> = (await reqRes.json()) || {};

    const payload = buildVoteBoardPayload(requestsMap);

    // 1. ดึง messageId เดิมจาก Firebase (ถ้าไม่ได้สั่ง ?new=1)
    const savedMsgUrl = `${dbUrl}/siteConfig/discordVoteMessageId.json?access_token=${accessToken}`;
    let existingMessageId: string | null = null;
    if (!forceNew) {
      const savedRes = await fetch(savedMsgUrl);
      const savedVal = await savedRes.json();
      if (typeof savedVal === 'string' && savedVal.trim()) {
        existingMessageId = savedVal.trim();
      }
    }

    // 2. ถ้ามีข้อความเดิม ให้สั่งแก้ไข (PATCH) ข้อความเดิมก่อน
    if (existingMessageId) {
      const patchRes = await fetch(
        `https://discord.com/api/v10/channels/${channelId}/messages/${existingMessageId}`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        }
      );

      if (patchRes.ok) {
        return new Response(
          JSON.stringify({
            ok: true,
            mode: 'updated',
            message: 'อัปเดตบอร์ดโหวตข้อความเดิมใน Discord เรียบร้อยแล้ว!',
            channelId,
            messageId: existingMessageId,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      // ถ้าข้อความเดิมถูกลบไปแล้ว (เช่น 404) จะตกลงไปสร้างข้อความใหม่ด้านล่างอัตโนมัติ
    }

    // 3. โพสต์ข้อความใหม่ (POST) และบันทึก messageId เก็บไว้ใน Firebase
    const discordRes = await fetch(
      `https://discord.com/api/v10/channels/${channelId}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      }
    );

    const result: any = await discordRes.json();
    if (!discordRes.ok) {
      return new Response(JSON.stringify({ error: result }), {
        status: discordRes.status,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    await fetch(savedMsgUrl, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(result.id),
    });

    return new Response(
      JSON.stringify({
        ok: true,
        mode: 'created',
        message: 'สร้างบอร์ดโหวตใหม่และบันทึก messageId เรียบร้อยแล้ว!',
        channelId,
        messageId: result.id,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err?.message || String(err) }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
};
