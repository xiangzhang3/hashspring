import { locales, type Locale } from '@/lib/i18n';
import { ABOUT_TITLES, BRAND_DEFINITION, isSiteLocale } from '@/lib/brand';

// Language editions the site actually publishes (en, zh, fil).
const SITE_LANGUAGE_COUNT = locales.length;

export async function generateMetadata({ params }: { params: { locale: string } }) {
  const locale = (isSiteLocale(params.locale) ? params.locale : 'en') as Locale;
  const title = ABOUT_TITLES[locale];
  const description = BRAND_DEFINITION[locale];
  return {
    title,
    description,
    alternates: {
      canonical: `https://www.hashspring.com/${locale}/about`,
      languages: {
        en: '/en/about',
        zh: '/zh/about',
        fil: '/fil/about',
        'x-default': '/en/about',
      },
    },
    openGraph: {
      title,
      description,
      type: 'website',
      url: `https://www.hashspring.com/${locale}/about`,
      siteName: 'HashSpring',
    },
    twitter: {
      card: 'summary_large_image',
      site: '@HashSpring1',
      title,
      description,
    },
    robots: {
      index: true,
      follow: true,
    },
  };
}

export default async function AboutPage({ params }: { params: { locale: string } }) {
  const locale = params.locale as Locale;
  const isEn = locale === 'en';
  const heading = isSiteLocale(locale) ? ABOUT_TITLES[locale] : ABOUT_TITLES.en;

  return (
    <div className="max-w-4xl mx-auto px-4 py-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'AboutPage',
            name: ABOUT_TITLES[isSiteLocale(locale) ? locale : 'en'],
            url: `https://www.hashspring.com/${locale}/about`,
            description: BRAND_DEFINITION[isSiteLocale(locale) ? locale : 'en'],
            isPartOf: { '@type': 'WebSite', name: 'HashSpring', url: 'https://www.hashspring.com' },
            about: {
              '@type': 'Organization',
              name: 'HashSpring',
              url: 'https://www.hashspring.com',
              description: BRAND_DEFINITION.en,
            },
          }),
        }}
      />
      <h1 className="text-3xl font-bold text-[var(--text-primary)] mb-6">
        {heading}
      </h1>

      <div className="space-y-6 text-[var(--text-secondary)] text-base leading-relaxed">
        <p>
          {isEn
            ? 'HashSpring is a global crypto intelligence platform delivering real-time news, market data, and in-depth analysis to crypto enthusiasts, traders, and institutions worldwide.'
            : 'HashSpring 是一個全球加密貨幣情報平台，為全球的加密貨幣愛好者、交易員和機構提供即時新聞、市場數據和深度分析。'}
        </p>

        <p>
          {isEn
            ? 'Our mission is to democratize access to high-quality crypto information. We believe that informed participants make better decisions, leading to a healthier and more transparent crypto ecosystem.'
            : '我們的使命是讓每個人都能獲取高品質的加密貨幣資訊。我們相信，資訊充分的參與者能做出更好的決策，從而建立更健康、更透明的加密生態系統。'}
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 py-6">
          <div className="bg-[var(--bg-secondary)] rounded-lg p-6 border border-[var(--border-color)] text-center">
            <p className="text-3xl font-bold text-blue-500 mb-2">24/7</p>
            <p className="text-sm">{isEn ? 'Real-time Coverage' : '即時報導'}</p>
          </div>
          <div className="bg-[var(--bg-secondary)] rounded-lg p-6 border border-[var(--border-color)] text-center">
            <p className="text-3xl font-bold text-blue-500 mb-2">{SITE_LANGUAGE_COUNT}</p>
            <p className="text-sm">{isEn ? 'Language Editions' : '語言版本'}</p>
          </div>
          <div className="bg-[var(--bg-secondary)] rounded-lg p-6 border border-[var(--border-color)] text-center">
            <p className="text-3xl font-bold text-blue-500 mb-2">50+</p>
            <p className="text-sm">{isEn ? 'Data Sources' : '數據來源'}</p>
          </div>
        </div>

        <h2 className="text-xl font-bold text-[var(--text-primary)] mt-8">
          {isEn ? 'What We Cover' : '我們的報導範圍'}
        </h2>
        <p>
          {isEn
            ? 'From Bitcoin and Ethereum to DeFi, NFTs, Layer 2 solutions, and emerging blockchain ecosystems — our editorial team and AI-powered pipeline monitor hundreds of sources to deliver breaking news within minutes.'
            : '從比特幣和以太坊到 DeFi、NFT、Layer 2 解決方案和新興區塊鏈生態 — 我們的編輯團隊和 AI 驅動的內容管道監控數百個來源，在數分鐘內發佈突發新聞。'}
        </p>

        <h2 className="text-xl font-bold text-[var(--text-primary)] mt-8">
          {isEn ? 'Contact Us' : '聯繫我們'}
        </h2>
        <p>
          {isEn
            ? 'For press inquiries, partnerships, or advertising, reach us at:'
            : '如有媒體查詢、合作或廣告需求，請聯繫：'}
        </p>
        <p className="text-blue-500 font-medium">quanqiukefei1@Gmail.com</p>
      </div>
    </div>
  );
}
