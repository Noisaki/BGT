import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  SITE_LANGS,
  formatCompactLang,
  getAchievementText,
  getCapsuleName,
  getDecorationText,
  getDocumentTitle,
  getEvalTierLocalized,
  getLocalizedLevelTitle,
  getNavLabel,
  getProfileBgLabel,
  getProjectStatusLabel,
  getProtoBlushLines,
  getProtoCheerLines,
  getProtoScriptLocalized,
  getQuizDifficultyDesc,
  getQuizDifficultyLabel,
  getQuizPowerUpText,
  getQuizReportReasonLabel,
  getRoleShortLabel,
  getRoleTierLabel,
  getThaiModHubText,
  getVoteTierLocalized,
  getWorkshopRankLocalized,
  isValidSiteLang,
  nextSiteLang,
  pickLang,
} from './i18n';

describe('i18n helpers', () => {
  it('supports TH, EN, JA, KO, and ZH options with flags and strict validation', () => {
    assert.deepEqual(
      SITE_LANGS.map((l) => l.id),
      ['th', 'en', 'ja', 'ko', 'zh']
    );
    assert.equal(
      SITE_LANGS.every((l) => l.flag.length > 0),
      true
    );
    assert.equal(isValidSiteLang('th'), true);
    assert.equal(isValidSiteLang('en'), true);
    assert.equal(isValidSiteLang('ja'), true);
    assert.equal(isValidSiteLang('ko'), true);
    assert.equal(isValidSiteLang('zh'), true);
    assert.equal(isValidSiteLang('fr'), false);
    assert.equal(isValidSiteLang(null), false);
    assert.equal(isValidSiteLang(undefined), false);
  });

  it('cycles languages th -> en -> ja -> ko -> zh -> th', () => {
    assert.equal(nextSiteLang('th'), 'en');
    assert.equal(nextSiteLang('en'), 'ja');
    assert.equal(nextSiteLang('ja'), 'ko');
    assert.equal(nextSiteLang('ko'), 'zh');
    assert.equal(nextSiteLang('zh'), 'th');
  });

  it('picks localized value cleanly with en fallback for omitted ko/zh', () => {
    const sample = { th: 'สวัสดี', en: 'Hello', ja: 'こんにちは', ko: '안녕하세요', zh: '你好' };
    assert.equal(pickLang('th', sample), 'สวัสดี');
    assert.equal(pickLang('en', sample), 'Hello');
    assert.equal(pickLang('ja', sample), 'こんにちは');
    assert.equal(pickLang('ko', sample), '안녕하세요');
    assert.equal(pickLang('zh', sample), '你好');

    const fallbackSample = { th: 'สวัสดี', en: 'Hello', ja: 'こんにちは' };
    assert.equal(pickLang('ko', fallbackSample), 'Hello');
    assert.equal(pickLang('zh', fallbackSample), 'Hello');
  });

  it('formats compact numbers per language convention', () => {
    assert.equal(formatCompactLang(10000, 'th'), '1 หมื่น');
    assert.equal(formatCompactLang(48000, 'th'), '4.8 หมื่น');
    assert.equal(formatCompactLang(10000, 'en'), '10K');
    assert.equal(formatCompactLang(1500000, 'en'), '1.5M');
    assert.equal(formatCompactLang(10000, 'ja'), '1万');
    assert.equal(formatCompactLang(48000, 'ja'), '4.8万');
    assert.equal(formatCompactLang(10000, 'ko'), '1만');
    assert.equal(formatCompactLang(48000, 'ko'), '4.8만');
    assert.equal(formatCompactLang(10000, 'zh'), '1万');
    assert.equal(formatCompactLang(48000, 'zh'), '4.8万');
    assert.equal(formatCompactLang(100000000, 'zh'), '1亿');
    assert.equal(formatCompactLang(81, 'en'), '81');
  });

  it('returns distinct non-empty titles and nav labels across languages', () => {
    const tTh = getDocumentTitle('th');
    const tEn = getDocumentTitle('en');
    const tJa = getDocumentTitle('ja');
    const tKo = getDocumentTitle('ko');
    const tZh = getDocumentTitle('zh');
    assert.ok(tTh && tEn && tJa && tKo && tZh);
    assert.notEqual(tEn, tTh);
    assert.notEqual(tJa, tEn);
    assert.notEqual(tKo, tEn);
    assert.notEqual(tKo, tJa);
    assert.notEqual(tZh, tEn);
    assert.notEqual(tZh, tJa);
    assert.notEqual(tZh, tKo);

    const pages = ['home', 'projects', 'vote', 'rank', 'eval', 'donate', 'dev', 'quiz'] as const;
    for (const p of pages) {
      assert.ok(getNavLabel(p, 'th').length > 0);
      assert.ok(getNavLabel(p, 'en').length > 0);
      assert.ok(getNavLabel(p, 'ja').length > 0);
      assert.ok(getNavLabel(p, 'ko').length > 0);
      assert.ok(getNavLabel(p, 'zh').length > 0);
      assert.notEqual(getNavLabel(p, 'en'), getNavLabel(p, 'th'));
      assert.notEqual(getNavLabel(p, 'ja'), getNavLabel(p, 'en'));
      assert.notEqual(getNavLabel(p, 'ko'), getNavLabel(p, 'en'));
      assert.notEqual(getNavLabel(p, 'ko'), getNavLabel(p, 'ja'));
      assert.notEqual(getNavLabel(p, 'zh'), getNavLabel(p, 'en'));
      assert.notEqual(getNavLabel(p, 'zh'), getNavLabel(p, 'ko'));
    }
  });

  it('localizes default Thai Mod Hub copy while preserving custom admin edits', () => {
    const defaultHub = {
      title: 'Thai Mod Hub',
      subtitle: 'ตัวโหลดเกมแปลไทยอัตโนมัติ (PC & Mobile)',
      description: 'รวมทุกเกมแปลไทยฟรีไว้ในที่เดียว ติดตั้งอัตโนมัติง่ายๆ',
    };
    assert.match(getThaiModHubText(defaultHub, 'en').subtitle, /Automatic/i);
    assert.match(getThaiModHubText(defaultHub, 'ja').subtitle, /インストーラー/);
    assert.match(getThaiModHubText(defaultHub, 'ko').subtitle, /자동/);
    assert.match(getThaiModHubText(defaultHub, 'zh').subtitle, /自动/);
    assert.equal(getThaiModHubText(defaultHub, 'th').subtitle, defaultHub.subtitle);

    const customHub = {
      title: 'Custom Hub',
      subtitle: 'Custom Subtitle v2',
      description: 'Custom admin copy',
    };
    assert.equal(getThaiModHubText(customHub, 'en').subtitle, 'Custom Subtitle v2');
    assert.equal(getThaiModHubText(customHub, 'ja').description, 'Custom admin copy');
    assert.equal(getThaiModHubText(customHub, 'ko').description, 'Custom admin copy');
    assert.equal(getThaiModHubText(customHub, 'zh').description, 'Custom admin copy');
  });

  it('localizes quiz, roles, titles, achievements, frames, and assistant scripts', () => {
    assert.equal(getQuizDifficultyLabel('easy', 'en'), 'Easy');
    assert.equal(getQuizDifficultyLabel('hard', 'ja'), 'むずかしい');
    assert.equal(getQuizDifficultyLabel('hard', 'ko'), '어려움');
    assert.equal(getQuizDifficultyLabel('hard', 'zh'), '困难');
    assert.notEqual(getQuizDifficultyDesc('medium', 'ปานกลาง', 'en'), 'ปานกลาง');
    assert.notEqual(getQuizDifficultyDesc('medium', 'ปานกลาง', 'ko'), 'ปานกลาง');
    assert.notEqual(getQuizDifficultyDesc('medium', 'ปานกลาง', 'zh'), 'ปานกลาง');
    assert.notEqual(getQuizReportReasonLabel('broken_image', 'รูปเสีย', 'ja'), 'รูปเสีย');
    assert.notEqual(getQuizReportReasonLabel('broken_image', 'รูปเสีย', 'ko'), 'รูปเสีย');
    assert.notEqual(getQuizReportReasonLabel('broken_image', 'รูปเสีย', 'zh'), 'รูปเสีย');
    assert.notEqual(getQuizPowerUpText('freeze', 'แช่เวลา', 'หยุดเวลา', 'en').name, 'แช่เวลา');
    assert.notEqual(getQuizPowerUpText('freeze', 'แช่เวลา', 'หยุดเวลา', 'ko').name, 'แช่เวลา');
    assert.notEqual(getQuizPowerUpText('freeze', 'แช่เวลา', 'หยุดเวลา', 'zh').name, 'แช่เวลา');

    assert.notEqual(getRoleTierLabel(99, 'ผู้สร้าง', 'en'), 'ผู้สร้าง');
    assert.notEqual(getRoleTierLabel(99, 'ผู้สร้าง', 'ko'), 'ผู้สร้าง');
    assert.notEqual(getRoleTierLabel(99, 'ผู้สร้าง', 'zh'), 'ผู้สร้าง');
    assert.notEqual(getRoleShortLabel(4, 'ผู้พิทักษ์', 'ja'), 'ผู้พิทักษ์');
    assert.notEqual(getRoleShortLabel(4, 'ผู้พิทักษ์', 'ko'), 'ผู้พิทักษ์');
    assert.notEqual(getRoleShortLabel(4, 'ผู้พิทักษ์', 'zh'), 'ผู้พิทักษ์');
    assert.notEqual(getLocalizedLevelTitle(130, 'จักรพรรดิซากุระ', 'en'), 'จักรพรรดิซากุระ');
    assert.notEqual(getLocalizedLevelTitle(130, 'จักรพรรดิซากุระ', 'ko'), 'จักรพรรดิซากุระ');
    assert.notEqual(getLocalizedLevelTitle(130, 'จักรพรรดิซากุระ', 'zh'), 'จักรพรรดิซากุระ');
    assert.notEqual(getAchievementText('first_checkin', 'ก้าวแรก', 'เช็กอิน', 'en').title, 'ก้าวแรก');
    assert.notEqual(getAchievementText('first_checkin', 'ก้าวแรก', 'เช็กอิน', 'ko').title, 'ก้าวแรก');
    assert.notEqual(getAchievementText('first_checkin', 'ก้าวแรก', 'เช็กอิน', 'zh').title, 'ก้าวแรก');
    assert.notEqual(getDecorationText('sakura', 'ซากุระ', '3 วัน', 'ja').name, 'ซากุระ');
    assert.notEqual(getDecorationText('sakura', 'ซากุระ', '3 วัน', 'ko').name, 'ซากุระ');
    assert.notEqual(getDecorationText('sakura', 'ซากุระ', '3 วัน', 'zh').name, 'ซากุระ');
    assert.notEqual(getProfileBgLabel('xmas_frost', 'หิมะ', 'en'), 'หิมะ');
    assert.notEqual(getProfileBgLabel('xmas_frost', 'หิมะ', 'ko'), 'หิมะ');
    assert.notEqual(getProfileBgLabel('xmas_frost', 'หิมะ', 'zh'), 'หิมะ');
    assert.notEqual(getProjectStatusLabel('translating', 'กำลังแปล', 'ja'), 'กำลังแปล');
    assert.notEqual(getProjectStatusLabel('translating', 'กำลังแปล', 'ko'), 'กำลังแปล');
    assert.notEqual(getProjectStatusLabel('translating', 'กำลังแปล', 'zh'), 'กำลังแปล');
    assert.notEqual(getCapsuleName('jackpot', 'แจ็คพอต', 'en'), 'แจ็คพอต');
    assert.notEqual(getCapsuleName('jackpot', 'แจ็คพอต', 'ko'), 'แจ็คพอต');
    assert.notEqual(getCapsuleName('jackpot', 'แจ็คพอต', 'zh'), 'แจ็คพอต');
    assert.notEqual(getEvalTierLocalized(19, { label: 'สุดยอด', message: 'ขอบคุณ' }, 'en').label, 'สุดยอด');
    assert.notEqual(getEvalTierLocalized(19, { label: 'สุดยอด', message: 'ขอบคุณ' }, 'ko').label, 'สุดยอด');
    assert.notEqual(getEvalTierLocalized(19, { label: 'สุดยอด', message: 'ขอบคุณ' }, 'zh').label, 'สุดยอด');
    assert.notEqual(getWorkshopRankLocalized(350, 'ปรมาจารย์', 'ja'), 'ปรมาจารย์');
    assert.notEqual(getWorkshopRankLocalized(350, 'ปรมาจารย์', 'ko'), 'ปรมาจารย์');
    assert.notEqual(getWorkshopRankLocalized(350, 'ปรมาจารย์', 'zh'), 'ปรมาจารย์');
    assert.notEqual(getVoteTierLocalized(2, 'ปกติ', 'en'), 'ปกติ');
    assert.notEqual(getVoteTierLocalized(2, 'ปกติ', 'ko'), 'ปกติ');
    assert.notEqual(getVoteTierLocalized(2, 'ปกติ', 'zh'), 'ปกติ');

    assert.notEqual(getProtoScriptLocalized('home', { role: 'ไกด์', lines: ['สวัสดี'] }, 'en').role, 'ไกด์');
    assert.notEqual(getProtoScriptLocalized('home', { role: 'ไกด์', lines: ['สวัสดี'] }, 'ko').role, 'ไกด์');
    assert.notEqual(getProtoScriptLocalized('home', { role: 'ไกด์', lines: ['สวัสดี'] }, 'zh').role, 'ไกด์');
    assert.ok(getProtoBlushLines('en').length > 0);
    assert.ok(getProtoBlushLines('ja').length > 0);
    assert.ok(getProtoBlushLines('ko').length > 0);
    assert.ok(getProtoBlushLines('zh').length > 0);
    assert.ok(getProtoCheerLines('en').length > 0);
    assert.ok(getProtoCheerLines('ja').length > 0);
    assert.ok(getProtoCheerLines('ko').length > 0);
    assert.ok(getProtoCheerLines('zh').length > 0);
  });
});
