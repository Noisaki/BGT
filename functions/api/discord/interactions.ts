interface Env {
  DISCORD_PUBLIC_KEY?: string;
  DISCORD_BOT_TOKEN?: string;
  FIREBASE_SERVICE_ACCOUNT?: string;
  DISCORD_GUILD_ID?: string;
}

// แปลง Hex String เป็น Uint8Array สำหรับตรวจลายเซ็น Ed25519
function hexToUint8Array(hex: string): Uint8Array {
  const clean = hex.trim();
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < clean.length; i += 2) {
    bytes[i / 2] = parseInt(clean.substring(i, i + 2), 16);
  }
  return bytes;
}

// ตรวจสอบลายเซ็นความปลอดภัยจาก Discord (Ed25519)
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
    const signature = hexToUint8Array(signatureHex);

    return await crypto.subtle.verify('Ed25519', publicKey, signature, message);
  } catch {
    return false;
  }
}

export const onRequestPost = async (context: {
  request: Request;
  env: Env;
}): Promise<Response> => {
  const { request, env } = context;

  const publicKey = env.DISCORD_PUBLIC_KEY?.trim();
  if (!publicKey) {
    return new Response('Missing DISCORD_PUBLIC_KEY in environment variables', {
      status: 500,
    });
  }

  const signature = request.headers.get('X-Signature-Ed25519') || '';
  const timestamp = request.headers.get('X-Signature-Timestamp') || '';
  const rawBody = await request.text();

  if (!signature || !timestamp) {
    return new Response('Missing signature headers', { status: 401 });
  }

  const isValid = await verifyDiscordSignature(
    rawBody,
    signature,
    timestamp,
    publicKey
  );

  if (!isValid) {
    return new Response('Invalid request signature', { status: 401 });
  }

  let interaction: any;
  try {
    interaction = JSON.parse(rawBody);
  } catch {
    return new Response('Invalid JSON body', { status: 400 });
  }

  // 1) ตอบกลับ PING จาก Discord ตอนกด Save Changes ในหน้า Portal
  if (interaction.type === 1) {
    return new Response(JSON.stringify({ type: 1 }), {
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // 2) รับอีเวนต์เมื่อผู้ใช้กดปุ่ม (MESSAGE_COMPONENT)
  if (interaction.type === 3) {
    const customId: string = interaction.data?.custom_id || '';
    const userId: string =
      interaction.member?.user?.id || interaction.user?.id || 'unknown';

    if (customId.startsWith('vote:')) {
      const gameId = customId.replace('vote:', '').trim();

      // TODO: เชื่อมต่อ Firebase Realtime Database เพื่อเช็กโควตาและบวกคะแนนโหวตจริง
      return new Response(
        JSON.stringify({
          type: 4, // CHANNEL_MESSAGE_WITH_SOURCE
          data: {
            content: `✅ รับคำสั่งโหวตเกม **${gameId}** จากคุณ (<@${userId}>) เรียบร้อยแล้ว!\n*(ขั้นตอนถัดไป: เชื่อมต่อบันทึกคะแนนลง Firebase)*`,
            flags: 64, // EPHEMERAL (เห็นเฉพาะคนที่กด)
          },
        }),
        { headers: { 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({
        type: 4,
        data: {
          content: `รับคำสั่งปุ่ม: \`${customId}\``,
          flags: 64,
        },
      }),
      { headers: { 'Content-Type': 'application/json' } }
    );
  }

  return new Response('Unhandled interaction type', { status: 400 });
};
