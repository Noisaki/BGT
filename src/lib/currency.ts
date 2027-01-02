import type { SiteLang } from './i18n';

export type CurrencyCode = 'THB' | 'USD' | 'JPY' | 'KRW' | 'CNY';

export interface CurrencyConfig {
  code: CurrencyCode;
  symbol: string;
  /** อัตราแลกเปลี่ยนโดยประมาณ: 1 บาท (THB) = กี่หน่วยของสกุลเงินนี้ (แก้ไขตัวเลขตรงนี้ได้เลย) */
  rateFromThb: number;
  decimals: number;
  /** ตำแหน่งสัญลักษณ์สกุลเงิน: หน้าตัวเลข (เช่น $8.70) หรือหลังตัวเลข (เช่น 300 ฿) */
  symbolPosition: 'prefix' | 'suffix';
}

export const CURRENCY_BY_LANG: Record<SiteLang, CurrencyConfig> = {
  th: {
    code: 'THB',
    symbol: '฿',
    rateFromThb: 1,
    decimals: 0,
    symbolPosition: 'suffix',
  },
  en: {
    code: 'USD',
    symbol: '$',
    rateFromThb: 0.029, // ~34.5 THB = 1 USD
    decimals: 2,
    symbolPosition: 'prefix',
  },
  ja: {
    code: 'JPY',
    symbol: '¥',
    rateFromThb: 4.4, // ~100 THB = 440 JPY
    decimals: 0,
    symbolPosition: 'prefix',
  },
  ko: {
    code: 'KRW',
    symbol: '₩',
    rateFromThb: 40, // ~100 THB = 4,000 KRW
    decimals: 0,
    symbolPosition: 'prefix',
  },
  zh: {
    code: 'CNY',
    symbol: '¥',
    rateFromThb: 0.21, // ~100 THB = 21 CNY
    decimals: 2,
    symbolPosition: 'prefix',
  },
};

export function getCurrencyForLang(lang: SiteLang): CurrencyConfig {
  return CURRENCY_BY_LANG[lang] ?? CURRENCY_BY_LANG.th;
}

export function formatThbAmount(thbAmount: number, plusSuffix = false): string {
  const safe = Number.isFinite(thbAmount) ? thbAmount : 0;
  const formatted = Math.round(safe).toLocaleString('en-US');
  return `${formatted}${plusSuffix ? '+' : ''} ฿`;
}

export function formatDonationAmount(
  thbAmount: number,
  lang: SiteLang,
  options?: { approxPrefix?: boolean; plusSuffix?: boolean }
): string {
  const safe = Number.isFinite(thbAmount) ? thbAmount : 0;
  const config = getCurrencyForLang(lang);
  const plus = options?.plusSuffix ? '+' : '';

  if (config.code === 'THB') {
    return formatThbAmount(safe, options?.plusSuffix);
  }

  const converted = safe * config.rateFromThb;
  const numText = converted.toLocaleString('en-US', {
    minimumFractionDigits: config.decimals,
    maximumFractionDigits: config.decimals,
  });
  const prefix = options?.approxPrefix === false ? '' : '≈ ';
  const core =
    config.symbolPosition === 'prefix'
      ? `${config.symbol}${numText}${plus}`
      : `${numText}${plus} ${config.symbol}`;
  return `${prefix}${core}`;
}

export function formatDonationTooltip(thbAmount: number, lang: SiteLang, plusSuffix = false): string | undefined {
  if (lang === 'th') return undefined;
  return formatThbAmount(thbAmount, plusSuffix);
}
