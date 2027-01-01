import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CAPSULE_POOL } from './constants.ts';
import {
  buildPageHash,
  checkHorrorEasterEggCondition,
  DAILY_SUPPORT_QUOTA_LIMIT,
  EVAL_COOLDOWN_MS,
  findFallbackGameCover,
  formatCompact,
  getBangkokDateStr,
  getDailyQuotaState,
  getDonateDailyPointBonus,
  getDonateTierFromAmount,
  getEffectiveRoleTier,
  getEvalCooldownRemainingMs,
  getEvalScoreTier,
  getFarmStepInfo,
  getHeartsForLevel,
  getLevelFromHearts,
  getNextVoteCost,
  getRarityByLevel,
  getTopApologyRequirement,
  getWorkshopStats,
  getXmasCommunityMilestone,
  getXmasLegacyPerk,
  hasBannedText,
  hasRepeatedSpamChars,
  isDecemberChristmasWindow,
  isDecorationUnlocked,
  isDiscordCdnUrlExpired,
  isExpiringDiscordCdnUrl,
  isLowEvaluationScore,
  isSafeDbKey,
  isVerifiedVoteAdmin,
  parsePageFromHash,
  pruneEvalCooldownMap,
  resolveEffectiveQuizCosmetics,
  resolveSafeCommunityCosmetics,
  rollGiftQuality,
  rollOneCapsule,
  sanitizeSafeHref,
  sanitizeSafeImageSrc,
  sanitizeThaiModHubConfig,
  sanitizeTrustedGameUrl,
  validateImageUploadFile,
} from './rules.ts';
import {
  THAI_MOD_HUB_PLATFORM_DOWNLOADS,
  THAI_MOD_HUB_RELEASE_URLS,
  resolveLegacyItchUrl,
  resolvePlatformDownloadUrl,
} from './thaiModHubCatalog.ts';
import { classifyDiscordTag, sanitizeDiscordRequestUrl } from './discordRequests.ts';
import { buildFacebookCaption, buildProgressExportFilename } from './progressCardExport.ts';
import {
  DISCORD_CHANNELS,
  DISCORD_EMBED_COLORS,
  buildDefaultDiscordDescription,
  hexColorToInt,
  isSnowflakeChannelId,
  normalizeHexColor,
} from './discordAnnounce.ts';

describe('BGT Level & Rarity Math', () => {
  it('returns level 1 for zero or negative hearts', () => {
    assert.equal(getLevelFromHearts(0), 1);
    assert.equal(getLevelFromHearts(-50), 1);
    assert.equal(getHeartsForLevel(1), 0);
  });

  it('keeps level threshold round-trip strictly consistent', () => {
    for (const lv of [1, 2, 5, 10, 20, 50, 100, 200]) {
      const minH = getHeartsForLevel(lv);
      assert.equal(getLevelFromHearts(minH), lv);
      if (lv > 1) {
        assert.equal(getLevelFromHearts(minH - 1), lv - 1);
      }
    }
  });

  it('assigns expected rarity tiers', () => {
    assert.equal(getRarityByLevel(1).name, 'COMMON');
    assert.equal(getRarityByLevel(20).name, 'UNCOMMON');
    assert.equal(getRarityByLevel(100).name, 'EPIC');
    assert.equal(getRarityByLevel(500).name, 'COSMIC');
    assert.equal(getRarityByLevel(1000).name, 'GOD');
  });
});

describe('Donate Tiers & Daily Crystal Bonuses', () => {
  it('maps donation amounts to tiers', () => {
    assert.equal(getDonateTierFromAmount(0), 0);
    assert.equal(getDonateTierFromAmount(50), 1);
    assert.equal(getDonateTierFromAmount(300), 2);
    assert.equal(getDonateTierFromAmount(500), 3);
    assert.equal(getDonateTierFromAmount(1200), 4);
  });

  it('preserves admin tier 99 over donation amount', () => {
    assert.equal(getEffectiveRoleTier(99, 0), 99);
    assert.equal(getEffectiveRoleTier(1, 500), 3);
  });

  it('computes daily bonus accurately', () => {
    assert.equal(getDonateDailyPointBonus(0), 0);
    assert.equal(getDonateDailyPointBonus(1), 100);
    assert.equal(getDonateDailyPointBonus(2), 200);
    assert.equal(getDonateDailyPointBonus(3), 350);
    assert.equal(getDonateDailyPointBonus(4), 500);
  });
});

describe('Soft-Cap Farming & Progressive Vote Costs', () => {
  it('steps down farm rate across daily brackets', () => {
    assert.equal(getFarmStepInfo(0).rate, 1.0);
    assert.equal(getFarmStepInfo(500).rate, 0.5);
    assert.equal(getFarmStepInfo(1000).rate, 0.25);
    assert.equal(getFarmStepInfo(1500).rate, 0.1);
    assert.equal(getFarmStepInfo(2000).rate, 0.02);
  });

  it('scales vote cost progressively', () => {
    assert.equal(getNextVoteCost(0).cost, 50);
    assert.equal(getNextVoteCost(4).cost, 50);
    assert.equal(getNextVoteCost(5).cost, 100);
    assert.equal(getNextVoteCost(10).cost, 250);
    assert.equal(getNextVoteCost(15).cost, 500);
  });
});

describe('Security: Trusted URL Whitelist & Banned Words', () => {
  it('allows trusted game store domains and upgrades to https', () => {
    const itch = sanitizeTrustedGameUrl('http://ben-the-game-translator.itch.io/echo');
    assert.equal(itch.ok, true);
    assert.equal(itch.hostLabel, 'itch.io');
    assert.ok(itch.url.startsWith('https://'));

    const steam = sanitizeTrustedGameUrl('store.steampowered.com/app/123');
    assert.equal(steam.ok, true);
    assert.equal(steam.hostLabel, 'Steam');

    const vndb = sanitizeTrustedGameUrl('https://vndb.org/v1');
    assert.equal(vndb.ok, true);
    assert.equal(vndb.hostLabel, 'VNDB');
  });

  it('rejects untrusted hosts and user:pass@ spoofing attacks', () => {
    assert.equal(sanitizeTrustedGameUrl('https://itch.io@evil.example/game').ok, false);
    assert.equal(sanitizeTrustedGameUrl('https://evil.example/game').ok, false);
    assert.equal(sanitizeTrustedGameUrl('javascript:alert(1)').ok, false);
  });

  it('detects banned words ignoring whitespace and case', () => {
    assert.equal(hasBannedText('สวัสดีครับผม'), false);
    assert.equal(hasBannedText('N A Z I'), true);
  });
});

describe('Gacha Pool & Workshop V3 Rules', () => {
  it('sums gacha weights to exactly 100%', () => {
    const total = CAPSULE_POOL.reduce((acc, c) => acc + c.weight, 0);
    assert.ok(Math.abs(total - 100) < 1e-6);
  });

  it('guarantees R+ or higher on guaranteed pulls', () => {
    const res = rollOneCapsule(true, 0.999);
    assert.ok(['jackpot', 'ssr', 'sr', 'r_plus'].includes(res.id));
  });

  it('caps workshop speed at 3.0s and upgrades bag/luck correctly', () => {
    const base = getWorkshopStats({});
    assert.equal(base.lv, 1);
    assert.equal(base.craftSec, '15.0');
    assert.equal(base.maxBag, 5);

    const maxed = getWorkshopStats({
      xmasGiftCountV2: 500,
      xmasBagLv: 5,
      xmasLuckLv: 5,
      xmasElfSpeedLv: 5,
      xmasElfCountLv: 5,
    });
    assert.equal(maxed.lv, 25);
    assert.equal(maxed.craftSec, '3.0');
    assert.equal(maxed.maxBag, 15);
    assert.equal(maxed.elfIntervalSec, 30);
    assert.equal(maxed.elfBatch, 6);

    const mythic = rollGiftQuality(maxed, 0.00005);
    assert.equal(mythic.tier, 'mythic');
    assert.equal(mythic.pts, 10000);
  });
});

describe('Horror Easter Egg, Formatting & Unlocks', () => {
  it('triggers curse only when all 4 ratings are 1 and both comments empty', () => {
    assert.equal(checkHorrorEasterEggCondition([1, 1, 1, 1], '', '   '), true);
    assert.equal(checkHorrorEasterEggCondition([1, 1, 1, 1], 'ok', ''), false);
    assert.equal(checkHorrorEasterEggCondition([1, 2, 1, 1], '', ''), false);
  });

  it('scales top apology clicks across rounds', () => {
    assert.equal(getTopApologyRequirement(1), 5);
    assert.equal(getTopApologyRequirement(2), 7);
    assert.equal(getTopApologyRequirement(4), 11);
  });

  it('computes eval score tiers and Thai compact formatting', () => {
    assert.equal(getEvalScoreTier(20).badge, 'S+');
    assert.equal(getEvalScoreTier(15).badge, 'A');
    assert.equal(getEvalScoreTier(10).badge, 'B');
    assert.equal(getEvalScoreTier(4).badge, 'C');
    assert.equal(formatCompact(1500), '1.5 พัน');
    assert.equal(getBangkokDateStr(0, Date.UTC(2026, 11, 24, 20, 0, 0)), '2026-12-25');
  });

  it('checks avatar decoration unlock rules under the 3-tier community rank system', () => {
    // Member free frames
    for (const id of ['none', 'fox_ears', 'sakura', 'xmas', 'cyber', 'fire']) {
      assert.equal(isDecorationUnlocked(id, {}), true, `${id} should be free for members`);
    }
    // VIP frames
    for (const id of ['celestial', 'ac_frame_3', 'krathong_supreme']) {
      assert.equal(isDecorationUnlocked(id, {}), false, `${id} should be locked for members`);
      assert.equal(isDecorationUnlocked(id, { roleTier: 1 }), true, `${id} should unlock for VIP tier 1`);
      assert.equal(isDecorationUnlocked(id, { donateAmount: 50 }), true, `${id} should unlock for donators`);
      assert.equal(isDecorationUnlocked(id, { devSupporter: true }), true, `${id} should unlock for devSupporter`);
    }
    // Admin frames
    for (const id of ['admin_cosmic', 'admin_fox_cyber']) {
      assert.equal(isDecorationUnlocked(id, { roleTier: 4 }, { isVoteAdmin: false }), false);
      assert.equal(isDecorationUnlocked(id, { roleTier: 99 }, { isVoteAdmin: false }), true);
      assert.equal(isDecorationUnlocked(id, {}, { isVoteAdmin: true }), true);
    }
    // Retired minigame / quiz / cursed frames are locked
    assert.equal(isDecorationUnlocked('cursed_4', { roleTier: 99 }, { isVoteAdmin: true }), false);
    assert.equal(isDecorationUnlocked('quiz_fan_1', { roleTier: 99 }, { quizTopRank: 1 }), false);
  });

  it('falls back retired or unearned legacy titles and frames non-destructively', () => {
    const legacy = resolveSafeCommunityCosmetics({
      decoration: 'cursed_4',
      equippedTitle: '▓▒░ ARCHIVE #000 • ผู้เฝ้าดูรอยร้าว',
      roleTier: 0,
    });
    assert.equal(legacy.decoration, 'none');
    assert.equal(legacy.equippedTitle, '✨ สมาชิก BGT');
    assert.equal(legacy.rank, 'member');
    assert.equal(legacy.usedFallback, true);

    const legacyQuiz = resolveSafeCommunityCosmetics({
      decoration: 'quiz_fan_1',
      equippedTitle: '🏆 แฟนตัวยงอันดับ 1 BGT',
      roleTier: 0,
    });
    assert.equal(legacyQuiz.decoration, 'none');
    assert.equal(legacyQuiz.equippedTitle, '✨ สมาชิก BGT');
    assert.equal(legacyQuiz.usedFallback, true);

    const vip = resolveSafeCommunityCosmetics({
      decoration: 'krathong_supreme',
      equippedTitle: '👑 ผู้พิทักษ์ VIP',
      roleTier: 1,
    });
    assert.equal(vip.decoration, 'krathong_supreme');
    assert.equal(vip.equippedTitle, '👑 ผู้พิทักษ์ VIP');
    assert.equal(vip.rank, 'vip');
    assert.equal(vip.usedFallback, false);

    const admin = resolveSafeCommunityCosmetics(
      { decoration: 'admin_fox_cyber', equippedTitle: '✍️ นักแปล BGT', roleTier: 0 },
      { isVoteAdmin: true }
    );
    assert.equal(admin.decoration, 'admin_fox_cyber');
    assert.equal(admin.equippedTitle, '✍️ นักแปล BGT');
    assert.equal(admin.rank, 'admin');
    assert.equal(admin.usedFallback, false);

    // Non-VIP user with saved VIP frame/title falls back safely
    const demoted = resolveSafeCommunityCosmetics({
      decoration: 'celestial',
      equippedTitle: '👑 ผู้พิทักษ์ VIP',
      roleTier: 0,
    });
    assert.equal(demoted.decoration, 'none');
    assert.equal(demoted.equippedTitle, '✨ สมาชิก BGT');
    assert.equal(demoted.usedFallback, true);
  });
});

describe('Deep Links, Christmas Window, Low-Score EXE Trigger & Security Sanitizers', () => {
  it('parses and builds shareable hash routes while ignoring OAuth tokens', () => {
    assert.equal(parsePageFromHash('#/eval'), 'eval');
    assert.equal(parsePageFromHash('#/review'), 'eval');
    assert.equal(parsePageFromHash('#/games'), 'projects');
    assert.equal(parsePageFromHash('#/rank'), 'home');
    assert.equal(parsePageFromHash('#/quiz'), 'home');
    assert.equal(parsePageFromHash('#/gacha'), 'home');
    assert.equal(parsePageFromHash('#/minigame'), 'home');
    assert.equal(parsePageFromHash('#/'), 'home');
    assert.equal(parsePageFromHash('#access_token=abc&state=123'), null);
    assert.equal(parsePageFromHash('#/unknown_xyz'), null);
    assert.equal(buildPageHash('home'), '#/');
    assert.equal(buildPageHash('eval'), '#/eval');
    assert.equal(buildPageHash('projects'), '#/projects');
  });

  it('detects December / early January Christmas window in Bangkok time', () => {
    assert.equal(isDecemberChristmasWindow(Date.UTC(2026, 11, 25, 0, 0, 0)), true);
    assert.equal(isDecemberChristmasWindow(Date.UTC(2027, 0, 4, 12, 0, 0)), true);
    assert.equal(isDecemberChristmasWindow(Date.UTC(2026, 6, 15, 0, 0, 0)), false);
  });

  it('blocks dangerous hrefs, credentials, and SVG uploads/data-URIs', () => {
    assert.equal(sanitizeSafeHref('https://itch.io/game'), 'https://itch.io/game');
    assert.equal(sanitizeSafeHref('javascript:alert(1)'), '');
    assert.equal(sanitizeSafeHref('https://user:pass@itch.io/game'), '');
    assert.equal(sanitizeSafeHref('data:text/html,<script>alert(1)</script>'), '');

    assert.equal(sanitizeSafeImageSrc('images/xmas.png'), 'images/xmas.png');
    assert.equal(sanitizeSafeImageSrc('images/quiz/bg/bg_01.webp'), 'images/quiz/bg/bg_01.webp');
    assert.equal(sanitizeSafeImageSrc('images/quiz/../secret.txt'), '');
    assert.equal(sanitizeSafeImageSrc('images/../secret.txt'), '');
    assert.equal(sanitizeSafeImageSrc('data:image/svg+xml;base64,PHN2Zz4='), '');
    assert.equal(sanitizeSafeImageSrc('data:image/png;base64,iVBORw0KGgo='), 'data:image/png;base64,iVBORw0KGgo=');

    assert.equal(validateImageUploadFile({ type: 'image/png', size: 1024 }).ok, true);
    assert.equal(validateImageUploadFile({ type: 'image/svg+xml', size: 1024 }).ok, false);
    assert.equal(validateImageUploadFile({ type: 'image/jpeg', size: 6 * 1024 * 1024 }).ok, false);
  });

  it('enforces verified Discord VoteAdmin guard and detects low ratings', () => {
    assert.equal(isVerifiedVoteAdmin({ provider: 'discord', isVoteAdmin: true }), true);
    assert.equal(isVerifiedVoteAdmin({ provider: 'google', isVoteAdmin: true }), false);
    assert.equal(isVerifiedVoteAdmin({ provider: 'discord', isVoteAdmin: false }), false);
    assert.equal(isVerifiedVoteAdmin(null), false);

    assert.equal(isLowEvaluationScore([1, 2, 2, 3]), true);
    assert.equal(isLowEvaluationScore([2, 2, 2, 2]), true);
    assert.equal(isLowEvaluationScore([3, 3, 2, 2]), false);
    assert.equal(isLowEvaluationScore([5, 5, 5, 5]), false);
  });

  it('sanitizes Thai Mod Hub config links and cover images safely', () => {
    const clean = sanitizeThaiModHubConfig({
      title: 'Thai Mod Hub',
      pcUrl: 'https://ben-the-game-translator.itch.io/hub',
      mobileUrl: 'javascript:alert(1)',
      cover: 'data:image/svg+xml;base64,PHN2Zz4=',
      version: 'v2.0',
    });
    assert.equal(clean.pcUrl, 'https://ben-the-game-translator.itch.io/hub');
    assert.equal(clean.mobileUrl, '');
    assert.equal(clean.cover, '');
    assert.equal(clean.version, 'v2.0');
  });

  it('rejects unsafe Firebase Realtime Database key paths', () => {
    assert.equal(isSafeDbKey('post_1735000000'), true);
    assert.equal(isSafeDbKey('g_abc123-XYZ'), true);
    assert.equal(isSafeDbKey('../users/admin'), false);
    assert.equal(isSafeDbKey('a/b'), false);
    assert.equal(isSafeDbKey('a.b'), false);
    assert.equal(isSafeDbKey('a#b$c[d]'), false);
    assert.equal(isSafeDbKey('__proto__'), false);
    assert.equal(isSafeDbKey(''), false);
    assert.equal(isSafeDbKey('a'.repeat(129)), false);
  });

  it('auto-revokes legacy Top 3 Superfan quiz cosmetics via helper', () => {
    assert.equal(isDecorationUnlocked('quiz_fan_1', {}, { quizTopRank: 1 }), false);
    assert.equal(isDecorationUnlocked('quiz_fan_2', {}, { quizTopRank: 2 }), false);
    assert.equal(isDecorationUnlocked('quiz_fan_3', {}, { quizTopRank: 3 }), false);
    assert.equal(isDecorationUnlocked('quiz_fan_3', {}, { quizTopRank: null }), false);

    // Still #1 -> kept
    assert.deepEqual(
      resolveEffectiveQuizCosmetics('quiz_fan_1', '🏆 แฟนตัวยงอันดับ 1 BGT', 1),
      { decoration: 'quiz_fan_1', equippedTitle: '🏆 แฟนตัวยงอันดับ 1 BGT', revoked: false }
    );
    // Overtaken from #1 -> #2 -> #1 frame & title immediately revoked
    assert.deepEqual(
      resolveEffectiveQuizCosmetics('quiz_fan_1', '🏆 แฟนตัวยงอันดับ 1 BGT', 2),
      { decoration: 'none', equippedTitle: '', revoked: true }
    );
    // Dropped out of Top 3 -> revoked
    assert.deepEqual(
      resolveEffectiveQuizCosmetics('quiz_fan_3', '🥉 แฟนตัวยงอันดับ 3 BGT', null),
      { decoration: 'none', equippedTitle: '', revoked: true }
    );
    // Normal frames untouched
    assert.deepEqual(
      resolveEffectiveQuizCosmetics('fox_ears', '🌱 ลูกจิ้งจอกฝึกหัด', null),
      { decoration: 'fox_ears', equippedTitle: '🌱 ลูกจิ้งจอกฝึกหัด', revoked: false }
    );
  });

  it('preserves legacy workshop investments as luck/star perks and computes tree milestones', () => {
    const empty = getXmasLegacyPerk({});
    assert.equal(empty.hasLegacyPerk, false);
    assert.equal(empty.bonusLuckPct, 0);
    assert.equal(empty.bonusStars, 0);

    const invested = getXmasLegacyPerk({
      xmasBagLv: 5,
      xmasLuckLv: 5,
      xmasElfSpeedLv: 2,
      xmasElfCountLv: 2,
      xmasWorkshopBonusExp: 50,
    });
    assert.equal(invested.hasLegacyPerk, true);
    assert.equal(invested.bonusLuckPct, 14);
    assert.ok(invested.bonusStars > 0);

    assert.equal(getXmasCommunityMilestone(0).tier, 0);
    assert.equal(getXmasCommunityMilestone(125).tier, 1);
    assert.equal(getXmasCommunityMilestone(250).tier, 2);
    assert.equal(getXmasCommunityMilestone(375).tier, 3);
    assert.equal(getXmasCommunityMilestone(600).tier, 4);
    assert.equal(getXmasCommunityMilestone(600).pct, 100);
  });

  it('blocks repeated spam characters and enforces 30-minute per-game eval cooldown', () => {
    assert.equal(hasRepeatedSpamChars(''), false);
    assert.equal(hasRepeatedSpamChars('   '), false);
    assert.equal(hasRepeatedSpamChars('แปลดีมากครับ สนุกสุดๆ'), false);
    assert.equal(hasRepeatedSpamChars('55555'), false);
    assert.equal(hasRepeatedSpamChars('      '), false);
    assert.equal(hasRepeatedSpamChars('111111'), true);
    assert.equal(hasRepeatedSpamChars('666666'), true);
    assert.equal(hasRepeatedSpamChars('แปลดี aaaaaa จริงๆ'), true);
    assert.equal(hasRepeatedSpamChars('กๆๆๆๆๆๆ'), true);

    const now = 1_700_000_000_000;
    const map = {
      'Game A': now - 5 * 60 * 1000,
      'Game B': now - 35 * 60 * 1000,
      'Bad Entry': Number.NaN,
    };
    assert.equal(getEvalCooldownRemainingMs(map, 'Game A', now), 25 * 60 * 1000);
    assert.equal(getEvalCooldownRemainingMs(map, 'Game B', now), 0);
    assert.equal(getEvalCooldownRemainingMs(map, 'Game C', now), 0);

    const pruned = pruneEvalCooldownMap(map, now, EVAL_COOLDOWN_MS);
    assert.deepEqual(pruned, { 'Game A': now - 5 * 60 * 1000 });
  });

  it('validates legacy itch.io links and classifies Discord Forum request tags safely', () => {
    assert.equal(
      resolveLegacyItchUrl('https://ben-the-game-translator.itch.io/arcane-shop'),
      'https://ben-the-game-translator.itch.io/arcane-shop'
    );
    assert.equal(resolveLegacyItchUrl('https://evil.example/arcane-shop'), '');
    assert.equal(resolveLegacyItchUrl('javascript:alert(1)'), '');

    assert.equal(classifyDiscordTag('แปลแล้ว'), 'translated');
    assert.equal(classifyDiscordTag('กำลังแปล'), 'translating');
    assert.equal(classifyDiscordTag('ยังไม่ได้แปล'), 'untranslated');
    assert.equal(classifyDiscordTag('พักโปรเจกต์ชั่วคราว'), 'paused');
    assert.equal(classifyDiscordTag('ยกเลิกโปรเจกต์'), 'dropped');
    assert.equal(classifyDiscordTag("Ren'Py"), 'engine');
    assert.equal(classifyDiscordTag('RPG Maker'), 'engine');
    assert.equal(classifyDiscordTag('NSFW'), 'nsfw');

    assert.equal(
      sanitizeDiscordRequestUrl('https://discord.com/channels/561512623116386304/1336047052114886808'),
      'https://discord.com/channels/561512623116386304/1336047052114886808'
    );
    assert.equal(sanitizeDiscordRequestUrl('https://evil.example/channels/1/2'), '');
  });

  it('enforces shared 5-per-day support quota with midnight UTC+7 reset', () => {
    assert.equal(DAILY_SUPPORT_QUOTA_LIMIT, 5);
    // 2026-12-27 16:59:59 UTC == 2026-12-27 23:59:59 UTC+7
    const beforeMidnightBkk = Date.UTC(2026, 11, 27, 16, 59, 59);
    // 2026-12-27 17:00:00 UTC == 2026-12-28 00:00:00 UTC+7
    const afterMidnightBkk = Date.UTC(2026, 11, 27, 17, 0, 0);

    const fresh = getDailyQuotaState(null, beforeMidnightBkk);
    assert.equal(fresh.used, 0);
    assert.equal(fresh.remaining, 5);
    assert.equal(fresh.dateKey, '2026-12-27');

    const partial = getDailyQuotaState({ dailyQuotaDate: '2026-12-27', dailyQuotaCount: 3 }, beforeMidnightBkk);
    assert.equal(partial.used, 3);
    assert.equal(partial.remaining, 2);

    const capped = getDailyQuotaState({ dailyQuotaDate: '2026-12-27', dailyQuotaCount: 99 }, beforeMidnightBkk);
    assert.equal(capped.used, 5);
    assert.equal(capped.remaining, 0);

    const reset = getDailyQuotaState({ dailyQuotaDate: '2026-12-27', dailyQuotaCount: 5 }, afterMidnightBkk);
    assert.equal(reset.dateKey, '2026-12-28');
    assert.equal(reset.used, 0);
    assert.equal(reset.remaining, 5);
  });

  it('detects expiring Discord CDN links and resolves local fallback covers', () => {
    const expiredDiscord =
      'https://cdn.discordapp.com/attachments/1490772562869882890/1490772563062685767/acgoyr.png?ex=6b31fa64&is=6b30a8e4&hm=abc123&';
    const mediaDiscord =
      'https://media.discordapp.net/attachments/1/2/pic.png?ex=ffffffff&is=6b30a8e4&hm=abc123';
    const itchUrl = 'https://img.itch.zone/aW1nLzMyNjAxNDU0LnBuZw==/315x250%23c/r%2Fm5ya.png';
    const avatarUrl = 'https://cdn.discordapp.com/avatars/123456/abcdef.png?size=64';

    assert.equal(isExpiringDiscordCdnUrl(expiredDiscord), true);
    assert.equal(isExpiringDiscordCdnUrl(mediaDiscord), true);
    assert.equal(isExpiringDiscordCdnUrl(itchUrl), false);
    assert.equal(isExpiringDiscordCdnUrl(avatarUrl), false);
    assert.equal(isExpiringDiscordCdnUrl('images/smoke.jpg'), false);

    // 0x6b31fa64 == 2026-12-28T05:57:56Z
    assert.equal(isDiscordCdnUrlExpired(expiredDiscord, Date.UTC(2026, 11, 28, 6, 0, 0)), true);
    assert.equal(isDiscordCdnUrlExpired(expiredDiscord, Date.UTC(2026, 11, 28, 5, 0, 0)), false);
    assert.equal(isDiscordCdnUrlExpired(itchUrl, Date.UTC(2026, 11, 28, 6, 0, 0)), false);

    assert.equal(findFallbackGameCover('The Smoke Room Holiday Specials'), 'images/smoke.jpg');
    assert.equal(findFallbackGameCover('Tavern of Spear v0.39.4 (Thai Ver.)'), 'images/tavern.jpg');
    assert.equal(findFallbackGameCover('Unknown Indie VN'), '');
  });

  it('matches Thai Mod Hub release asset filenames and resolves trusted live URLs', () => {
    assert.equal(
      THAI_MOD_HUB_RELEASE_URLS.windows,
      'https://github.com/Noisaki/thai-mod-hub-assets/releases/download/v2.4.2/Thai_Mod_Hub.exe'
    );
    assert.equal(
      THAI_MOD_HUB_RELEASE_URLS.android,
      'https://github.com/Noisaki/thai-mod-hub-assets/releases/download/v2.4.2/Thai_Mod_Hub_Android.apk'
    );
    assert.equal(
      THAI_MOD_HUB_RELEASE_URLS.linux,
      'https://github.com/Noisaki/thai-mod-hub-assets/releases/download/v2.4.2/Thai_Mod_Hub_Linux'
    );
    assert.equal(
      THAI_MOD_HUB_RELEASE_URLS.macos,
      'https://github.com/Noisaki/thai-mod-hub-assets/releases/download/v2.4.2/Thai_Mod_Hub_macOS.zip'
    );

    const names = Object.fromEntries(THAI_MOD_HUB_PLATFORM_DOWNLOADS.map((d) => [d.id, d.filename]));
    assert.deepEqual(names, {
      windows: 'Thai_Mod_Hub.exe',
      macos: 'Thai_Mod_Hub_macOS.zip',
      linux: 'Thai_Mod_Hub_Linux',
      android: 'Thai_Mod_Hub_Android.apk',
    });

    // Prefers trusted version.json / android_version.json release URLs and rejects untrusted hosts
    assert.equal(
      resolvePlatformDownloadUrl('windows', {
        exeUrl: 'https://github.com/Noisaki/thai-mod-hub-assets/releases/download/2.4.1/Thai_Mod_Hub.exe',
        linuxUrl: '',
        macUrl: '',
        androidUrl: 'https://github.com/Noisaki/thai-mod-hub-assets/releases/download/2.4.1/Thai_Mod_Hub_Android.apk',
      }),
      'https://github.com/Noisaki/thai-mod-hub-assets/releases/download/2.4.1/Thai_Mod_Hub.exe'
    );
    assert.equal(
      resolvePlatformDownloadUrl('android', {
        exeUrl: '',
        linuxUrl: '',
        macUrl: '',
        androidUrl: 'https://github.com/Noisaki/thai-mod-hub-assets/releases/download/2.4.1/Thai_Mod_Hub_Android.apk',
      }),
      'https://github.com/Noisaki/thai-mod-hub-assets/releases/download/2.4.1/Thai_Mod_Hub_Android.apk'
    );
    assert.equal(
      resolvePlatformDownloadUrl('windows', {
        exeUrl: 'https://evil.example/Thai_Mod_Hub.exe',
        linuxUrl: '',
        macUrl: '',
      }),
      THAI_MOD_HUB_RELEASE_URLS.windows
    );
  });

  it('builds safe progress card PNG filenames and Facebook captions', () => {
    assert.equal(
      buildProgressExportFilename('The Smoke Room Holiday Specials'),
      'BGT-Progress-The-Smoke-Room-Holiday-Specials.png'
    );
    assert.equal(
      buildProgressExportFilename('Tavern/of:Spear? *v0.39*'),
      'BGT-Progress-Tavern-of-Spear-v0-39.png'
    );
    assert.equal(buildProgressExportFilename('   '), 'BGT-Progress-Project.png');

    const caption = buildFacebookCaption(
      {
        title: 'The Smoke Room Holiday Specials',
        status: 'translating',
        progress: 42,
        hypeCount: 106,
        note: 'กำลังเร่งแปลบทคริสต์มาส',
        devName: 'The Goodnight Fellowship',
      },
      'กำลังแปล',
      'https://bgt-duz.pages.dev/'
    );
    assert.match(caption, /The Smoke Room Holiday Specials/);
    assert.match(caption, /กำลังแปล \(42%\)/);
    assert.match(caption, /106/);
    assert.match(caption, /https:\/\/bgt-duz\.pages\.dev\/#\/projects/);
  });

  it('validates BGT-Core Discord channels, embed colors, and default description builder', () => {
    assert.equal(DISCORD_CHANNELS.length, 5);
    assert.deepEqual(
      DISCORD_EMBED_COLORS.map((c) => c.hex),
      ['#D4AF37', '#8B1E3F', '#14532D', '#7C3AED', '#38BDF8']
    );

    assert.equal(normalizeHexColor('d4af37'), '#D4AF37');
    assert.equal(normalizeHexColor('#8b1e3f'), '#8B1E3F');
    assert.equal(normalizeHexColor('invalid', '#38BDF8'), '#38BDF8');
    assert.equal(hexColorToInt('#D4AF37'), 0xd4af37);

    assert.equal(isSnowflakeChannelId('1334788612763680849'), true);
    assert.equal(isSnowflakeChannelId('CHANNEL_ID_WEB_HUB'), false);

    const desc = buildDefaultDiscordDescription({
      title: 'The Smoke Room Holiday Specials',
      note: 'ย้ายจาก Discord: กำลังแปลบทพิเศษ',
      progress: 55,
      statusLabel: 'กำลังแปล',
      linkUrl: 'https://thegoodnightfellowship.itch.io/the-smoke-room-holiday-specials',
      bgtUrl: 'https://bgt-duz.pages.dev/#/projects',
    });
    assert.match(desc, /กำลังแปลบทพิเศษ/);
    assert.doesNotMatch(desc, /ย้ายจาก Discord/);
    assert.match(desc, /55%/);
    assert.match(desc, /https:\/\/bgt-duz\.pages\.dev\/#\/projects/);
  });
});
