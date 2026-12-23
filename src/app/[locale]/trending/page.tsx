import { sectionMetadata, sections } from '@/lib/sections';
import { getDictionary } from '@/lib/i18n';
import type { Locale } from '@/lib/i18n';
import TrendingTable from '@/components/TrendingTable';
import { Sidebar } from '@/components/Sidebar';

export function generateMetadata({ params }: { params: { locale: string } }) {
  return sectionMetadata(params.locale as Locale, '/trending');
}

export default async function TrendingPage({ params }: { params: { locale: string } }) {
  const locale = params.locale as Locale;
  const dict = await getDictionary(locale);
  const [heading, description] = sections['/trending'][locale];

  return (
    <div className="max-w-7xl mx-auto px-4 py-6">
      {/* Structured Data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'WebPage',
            name: heading,
            url: `https://www.hashspring.com/${locale}/trending`,
            description,
            isPartOf: { '@type': 'WebSite', name: 'HashSpring', url: 'https://www.hashspring.com' },
          }),
        }}
      />

      {/* Page Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-[var(--text-primary)] flex items-center gap-2">
          {heading}
        </h1>
        <p className="text-sm text-[var(--text-secondary)] mt-1">
          {description}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6">
        {/* Main */}
        <TrendingTable locale={locale} />

        {/* Sidebar */}
        <Sidebar dict={dict} locale={locale} />
      </div>
    </div>
  );
}
