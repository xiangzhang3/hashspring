import { sectionMetadata, sections } from '@/lib/sections';
import { notFound } from 'next/navigation';
import dynamic from 'next/dynamic';
import { getDictionary } from '@/lib/i18n';
import type { Locale } from '@/lib/i18n';
import { Sidebar } from '@/components/Sidebar';

const MarketTable = dynamic(() => import('@/components/MarketTable'), { ssr: false });
const TrendingCoins = dynamic(() => import('@/components/TrendingCoins'), { ssr: false });
const MarketOverview = dynamic(() => import('@/components/MarketOverview'), { ssr: false });

export function generateMetadata({ params }: { params: { locale: string } }) {
  return sectionMetadata(params.locale as Locale, '/market');
}

export default async function MarketPage({ params }: { params: { locale: string } }) {
  const locale = params.locale as Locale;
  if (!Object.hasOwn(sections['/market'], locale)) notFound();
  const [heading, description] = sections['/market'][locale];
  let dict;
  try {
    dict = await getDictionary(locale);
  } catch (error) {
    console.error('[MarketPage] getDictionary failed:', error);
    dict = await getDictionary('en');
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'WebPage',
            name: heading,
            url: `https://www.hashspring.com/${locale}/market`,
            description,
            isPartOf: { '@type': 'WebSite', name: 'HashSpring', url: 'https://www.hashspring.com' },
          }),
        }}
      />
      {/* Page Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">
          {heading}
        </h1>
        <p className="text-sm text-[var(--text-secondary)] mt-1">
          {description}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6">
        {/* Main Content */}
        <div className="space-y-6">
          {/* Market Overview Cards — live data from API */}
          <MarketOverview locale={locale} />

          {/* Full Market Table */}
          <MarketTable locale={locale} />

          {/* Trending Section */}
          <TrendingCoins locale={locale} />
        </div>

        {/* Sidebar */}
        <Sidebar dict={dict} locale={locale} />
      </div>
    </div>
  );
}

