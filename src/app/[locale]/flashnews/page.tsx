import { sectionMetadata, sections } from '@/lib/sections';
import { getDictionary } from '@/lib/i18n';
import type { Locale } from '@/lib/i18n';
import { Sidebar } from '@/components/Sidebar';
import LiveFlashFeed from '@/components/LiveFlashFeed';
import { fetchFlashList } from '@/lib/server/flash-content';

export const revalidate = 30;

export function generateMetadata({ params }: { params: { locale: string } }) {
  return sectionMetadata(params.locale as Locale, '/flashnews');
}

export default async function FlashNewsPage({ params }: { params: { locale: string } }) {
  const locale = params.locale as Locale;
  const dict = await getDictionary(locale);
  const [heading, description] = sections['/flashnews'][locale];
  const { items: initialItems } = await fetchFlashList(locale, 30);

  return (
    <div className="max-w-7xl mx-auto px-4 py-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: heading,
            url: `https://www.hashspring.com/${locale}/flashnews`,
            description,
            isPartOf: { '@type': 'WebSite', name: 'HashSpring', url: 'https://www.hashspring.com' },
          }),
        }}
      />
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">
          {heading}
        </h1>
        <p className="text-sm text-[var(--text-secondary)] mt-1">
          {description}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6">
        <div>
          <LiveFlashFeed
            initialItems={initialItems}
            locale={locale}
            adLabel={dict.adLabel}
          />
        </div>
        <Sidebar dict={dict} locale={locale} />
      </div>
    </div>
  );
}
