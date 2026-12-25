import type { SiteLocale } from '@/lib/seo';

export const BRAND_NAME = 'HashSpring';

/** Stable brand definition used in titles, metadata, structured data, and llms.txt. */
export const BRAND_DEFINITION: Record<SiteLocale, string> = {
  en: 'HashSpring is a global crypto intelligence platform for real-time news, market data, and analysis.',
  zh: 'HashSpring 是全球加密貨幣情報平台，提供即時新聞、市場數據與分析。',
  fil: 'Ang HashSpring ay isang pandaigdigang crypto intelligence platform para sa real-time na balita, market data, at pagsusuri.',
};

export const HOME_TITLES: Record<SiteLocale, string> = {
  en: 'HashSpring | Crypto News, Bitcoin Markets and Analysis',
  zh: 'HashSpring | 加密貨幣快訊、比特幣行情與市場分析',
  fil: 'HashSpring | Balita at Pagsusuri sa Crypto at Bitcoin',
};

export const ABOUT_TITLES: Record<SiteLocale, string> = {
  en: 'About HashSpring',
  zh: '關於 HashSpring',
  fil: 'Tungkol sa HashSpring',
};

export function isSiteLocale(locale: string): locale is SiteLocale {
  return locale === 'en' || locale === 'zh' || locale === 'fil';
}
