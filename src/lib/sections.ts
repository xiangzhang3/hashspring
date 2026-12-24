import type { Metadata } from 'next';
import { SITE_URL, SITE_LOCALES, type SiteLocale } from './seo';

type Edition = Record<SiteLocale, [string, string]>;

// Stable entry points only. Article availability is handled by the separate
// archive sitemap, which must retain its retry behavior during outages.
export const sections = {
  '': {
    en: ['Crypto News, Bitcoin Markets and Analysis', 'Follow Bitcoin and Ethereum markets, crypto news, on-chain activity and research from HashSpring.'],
    zh: ['加密貨幣快訊、比特幣行情與市場分析', '追蹤比特幣、以太坊行情與鏈上動態，閱讀全球加密貨幣快訊及市場研究。'],
    fil: ['Balita at Pagsusuri sa Crypto at Bitcoin', 'Subaybayan ang Bitcoin at Ethereum, mga balita sa crypto at pagsusuri ng merkado.'],
  },
  '/flashnews': {
    en: ['Crypto Flash News', 'Browse recent cryptocurrency headlines, exchange notices and regulatory developments. Open an update to check the source and context.'],
    zh: ['加密貨幣快訊', '瀏覽加密貨幣市場快訊、交易所公告和監管動態。開啟快訊查看消息來源與背景。'],
    fil: ['Maiikling Balita sa Crypto', 'Basahin ang mga bagong ulat at anunsiyo ng mga palitan. Buksan ang bawat balita para makita ang pinagmulan at konteksto.'],
  },
  '/market': {
    en: ['Cryptocurrency Prices and Market Data', 'Compare cryptocurrency prices, market capitalization and trading volume using market data from CoinGecko.'],
    zh: ['加密貨幣價格與行情', '使用 CoinGecko 市場資料，對照加密貨幣價格、市值與交易量。'],
    fil: ['Presyo at Datos ng Merkado ng Crypto', 'Ihambing ang presyo, laki ng merkado at dami ng kalakalan ng mga cryptocurrency gamit ang datos ng CoinGecko.'],
  },
  '/trending': {
    en: ['Trending Tokens on OKX', 'Explore tokens ranked by 24-hour trading volume and price momentum on OKX.'],
    zh: ['OKX 熱門代幣排行', '依據 OKX 的 24 小時交易量與價格動能查看熱門代幣排名。'],
    fil: ['Mga Patok na Token sa OKX', 'Tingnan ang ranggo ng mga token batay sa dami ng kalakalan sa loob ng 24 na oras at galaw ng presyo sa OKX.'],
  },
  '/about': {
    en: ['About HashSpring', 'Learn what HashSpring covers, how to verify the original source of a crypto headline and how to contact us about a correction.'],
    zh: ['關於 HashSpring', '了解 HashSpring 的報導範圍、如何查核快訊的原始來源，以及如何聯繫我們提出更正。'],
    fil: ['Tungkol sa HashSpring', 'Alamin ang saklaw ng HashSpring, kung paano suriin ang pinagmulan ng balita at kung paano humiling ng pagwawasto.'],
  },
} satisfies Record<string, Edition>;

type Section = keyof typeof sections;

export function sectionMetadata(locale: SiteLocale, path: Section): Metadata {
  if (!SITE_LOCALES.includes(locale)) return { robots: { index: false } };
  const [heading, description] = sections[path][locale];
  const title = path === '/about' ? heading : `${heading} | HashSpring`;
  const url = (code: SiteLocale) => `${SITE_URL}/${code}${path}`;
  const image = `${SITE_URL}/og-image.png`;
  return {
    title, description,
    robots: { index: true, follow: true, 'max-snippet': -1, 'max-image-preview': 'large', 'max-video-preview': -1 },
    alternates: {
      canonical: url(locale),
      languages: { ...Object.fromEntries(SITE_LOCALES.map(code => [code, url(code)])), 'x-default': url('en') },
    },
    openGraph: {
      title, description, type: 'website', url: url(locale), siteName: 'HashSpring',
      images: [{ url: image, width: 1200, height: 630, alt: 'HashSpring' }],
    },
    twitter: { card: 'summary_large_image', site: '@hashspring', title, description, images: [image] },
  };
}
