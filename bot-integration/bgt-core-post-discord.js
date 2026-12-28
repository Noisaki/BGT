/**
 * Drop-in Express route for BGT-Core bot (`bot.js`) hosted on Wispbyte.
 *
 * Dependencies (install in your bot project):
 *   npm install express discord.js dotenv
 *
 * Required `.env` variables in BGT-Core:
 *   DISCORD_BOT_TOKEN=<your-bot-token>
 *   WEB_API_SECRET=<long-random-shared-secret>
 *   WEB_API_PORT=3001
 *
 * Usage inside `bot.js`:
 *   const { registerPostDiscordApi } = require('./bgt-core-post-discord');
 *   client.once('ready', () => {
 *     registerPostDiscordApi(client);
 *   });
 */
const crypto = require('crypto');
const express = require('express');
const {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
} = require('discord.js');

const ALLOWED_ORIGIN = 'https://bgt-duz.pages.dev';
const DEFAULT_BGT_PROJECTS_URL = 'https://bgt-duz.pages.dev/#/projects';
const DEFAULT_BGT_LOGO_URL = 'https://bgt-duz.pages.dev/images/logo.png';
const DISCORD_BRAND_NAME = 'BGT • Ben the Game Translator';

const SNOWFLAKE_RE = /^\d{15,22}$/;
const HEX_COLOR_RE = /^#?([0-9a-f]{6})$/i;
const IMAGE_DATA_URI_RE = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=\s]+)$/i;
const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // 4 MB

function timingSafeSecretMatch(provided, expected) {
  if (typeof provided !== 'string' || typeof expected !== 'string') return false;
  if (!expected) return false;
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function parseColorInt(raw, fallback = 0x38bdf8) {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const n = Math.floor(raw);
    if (n >= 0 && n <= 0xffffff) return n;
  }
  if (typeof raw === 'string') {
    const m = raw.trim().match(HEX_COLOR_RE);
    if (m) return parseInt(m[1], 16);
  }
  return fallback;
}

function safeHttpsUrl(raw, maxLen = 800) {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().slice(0, maxLen);
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return '';
    if (parsed.username || parsed.password) return '';
    return parsed.href;
  } catch {
    return '';
  }
}

function parseImageDataUri(raw) {
  if (typeof raw !== 'string') return null;
  const match = raw.trim().match(IMAGE_DATA_URI_RE);
  if (!match) return null;
  const sub = match[1].toLowerCase() === 'jpg' ? 'jpeg' : match[1].toLowerCase();
  const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
  if (!buffer.length || buffer.length > MAX_IMAGE_BYTES) return null;
  return {
    buffer,
    filename: `bgt-progress.${sub === 'jpeg' ? 'jpg' : sub}`,
  };
}

function createPostDiscordApp(client) {
  const app = express();
  app.use(express.json({ limit: '6mb' }));

  // Strict CORS: allow only the official BGT web origin
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin === ALLOWED_ORIGIN) {
      res.setHeader('Access-Control-Allow-Origin', ALLOWED_ORIGIN);
      res.setHeader('Vary', 'Origin');
    }
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-api-key');
    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
    return next();
  });

  app.post('/api/post-discord', async (req, res) => {
    try {
      const secret = (process.env.WEB_API_SECRET || '').trim();
      if (!secret) {
        return res.status(503).json({
          ok: false,
          error: 'WEB_API_SECRET is not configured on BGT-Core.',
        });
      }

      const providedKey = String(req.headers['x-api-key'] || '').trim();
      if (!timingSafeSecretMatch(providedKey, secret)) {
        return res.status(401).json({
          ok: false,
          error: 'Unauthorized: invalid x-api-key.',
        });
      }

      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const channelId = String(body.channelId || '').trim();
      if (!SNOWFLAKE_RE.test(channelId)) {
        return res.status(400).json({
          ok: false,
          error: 'Invalid channelId (expected 15-22 digit Discord Snowflake ID).',
        });
      }

      const title = String(body.title || '').trim().slice(0, 256);
      const description = String(body.description || '').trim().slice(0, 4096);
      if (!title) {
        return res.status(400).json({ ok: false, error: 'Missing embed title.' });
      }

      const color = parseColorInt(body.color, 0x38bdf8);
      const mention =
        body.mention === 'everyone' || body.mention === '@everyone'
          ? 'everyone'
          : body.mention === 'here' || body.mention === '@here'
            ? 'here'
            : 'none';

      const imageUrl = safeHttpsUrl(body.imageUrl, 800);
      const parsedFile = body.imageBase64 ? parseImageDataUri(body.imageBase64) : null;
      if (body.imageBase64 && !parsedFile) {
        return res.status(400).json({
          ok: false,
          error: 'Invalid imageBase64 (PNG/JPEG/WebP data URI, max 4 MB).',
        });
      }

      const safeBgtUrl = safeHttpsUrl(body.bgtUrl, 500) || DEFAULT_BGT_PROJECTS_URL;
      const safeLinkUrl = safeHttpsUrl(body.linkUrl, 500);

      const channel = await client.channels.fetch(channelId);
      if (!channel || typeof channel.send !== 'function') {
        return res.status(404).json({
          ok: false,
          error: 'Channel not found or bot cannot send messages there.',
        });
      }

      const embed = new EmbedBuilder()
        .setAuthor({ name: DISCORD_BRAND_NAME })
        .setTitle(title)
        .setColor(color)
        .setURL(safeLinkUrl || safeBgtUrl)
        .setFooter({ text: DISCORD_BRAND_NAME, iconURL: DEFAULT_BGT_LOGO_URL })
        .setTimestamp();

      if (description) {
        embed.setDescription(description);
      }

      const files = [];
      if (parsedFile) {
        files.push(new AttachmentBuilder(parsedFile.buffer, { name: parsedFile.filename }));
        embed.setImage(`attachment://${parsedFile.filename}`);
      } else if (imageUrl) {
        embed.setImage(imageUrl);
      }

      const buttons = [
        new ButtonBuilder()
          .setStyle(ButtonStyle.Link)
          .setLabel('เปิดหน้าเว็บ BGT')
          .setEmoji('🌐')
          .setURL(safeBgtUrl),
      ];
      if (safeLinkUrl && safeLinkUrl !== safeBgtUrl) {
        buttons.push(
          new ButtonBuilder()
            .setStyle(ButtonStyle.Link)
            .setLabel('หน้าเกม / ดาวน์โหลด')
            .setEmoji('📥')
            .setURL(safeLinkUrl)
        );
      }

      const payload = {
        embeds: [embed],
        components: [new ActionRowBuilder().addComponents(buttons)],
        files,
        allowedMentions: {
          parse: mention === 'everyone' || mention === 'here' ? ['everyone'] : [],
        },
      };
      if (mention === 'everyone') payload.content = '@everyone';
      if (mention === 'here') payload.content = '@here';

      const sent = await channel.send(payload);
      return res.json({
        ok: true,
        channelId: sent.channelId,
        messageId: sent.id,
        messageUrl: sent.url,
      });
    } catch (err) {
      console.error('[BGT-Core] /api/post-discord error:', err);
      return res.status(500).json({
        ok: false,
        error: 'Failed to post Discord message via BGT-Core.',
      });
    }
  });

  return app;
}

function registerPostDiscordApi(client, port = Number(process.env.WEB_API_PORT || process.env.PORT || 3001)) {
  const app = createPostDiscordApp(client);
  return app.listen(port, '0.0.0.0', () => {
    console.log(`[BGT-Core] Web API listening on port ${port} (POST /api/post-discord)`);
  });
}

module.exports = { createPostDiscordApp, registerPostDiscordApi };
