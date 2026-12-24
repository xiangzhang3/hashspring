import { DailyLinks } from '@/components/DailyLinks';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getDictionary } from '@/lib/i18n';
import type { Locale } from '@/lib/i18n';
import dynamic from 'next/dynamic';
import LiveFlashFeed from '@/components/LiveFlashFeed';
import { HomepageAnalysisLead } from '@/components/HomepageAnalysisLead';
import { MarketWidget } from '@/components/MarketWidget';

const FearGreedGauge = dynamic(() => import('@/components/FearGreedGauge'), { ssr: false });
const CoinGeckoTrending = dynamic(() => import('@/components/CoinGeckoTrending'), { ssr: false });
import type { FlashItem } from '@/components/FlashFeed';
import { localizeArticleList } from '@/lib/server/article-localization';
import { fetchAnalysisList } from '@/lib/server/articles';
import { fetchFlashList } from '@/lib/server/flash-content';

export const revalidate = 120;

interface Article {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  title_en?: string;
  excerpt_en?: string;
  cover_image: string;
  category: string;
  author: string;
  tags: string[];
  published_at: string;
  read_time: number;
  views: number;
  char_count?: number;
  source?: string;
}

function cleanExcerpt(text: string): string {
  if (!text) return '';
  return text
    .replace(/^来源[：:]\s*\S+[（(][^)）]*[)）]\s*/g, '')
    .replace(/^作者[：:]\s*\S+\s*/g, '')
    .replace(/^编者按[：:]\s*/g, '')
    .replace(/^文\s*[|/｜]\s*\S+\s*/g, '')
    .replace(/^原文标题[：:]\s*[^\n]+\s*/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

async function fetchArticles(limit = 9): Promise<Article[]> {
  const { articles } = await fetchAnalysisList(limit, 0);
  return articles as Article[];
}

async function fetchHomepageFlash(locale: Locale, limit = 30): Promise<FlashItem[]> {
  const { items } = await fetchFlashList(locale, limit);
  return items;
}

export async function generateMetadata({ params }: { params: { locale: string } }): Promise<Metadata> {
  const locale = params.locale as Locale;
  if (locale !== 'en' && locale !== 'zh' && locale !== 'fil') notFound();
  const isEn = locale === 'en';
  const isZh = locale === 'zh';

  const title = isEn ? 'Crypto News, Bitcoin Markets and Analysis | HashSpring'
    : isZh ? '加密貨幣快訊、比特幣行情與市場分析 | HashSpring' : 'Balita at Pagsusuri sa Crypto at Bitcoin | HashSpring';
  const description = isEn ? 'Follow Bitcoin and Ethereum markets, crypto news, on-chain activity and research from HashSpring.'
    : isZh ? '追蹤比特幣、以太坊行情與鏈上動態，閱讀全球加密貨幣快訊及市場研究。' : 'Subaybayan ang Bitcoin at Ethereum, mga balita sa crypto at pagsusuri ng merkado.';

  return {
    title,
    description,
    alternates: {
      canonical: `https://www.hashspring.com/${locale}`,
      languages: { en: '/en', zh: '/zh', fil: '/fil', 'x-default': '/en' } as Record<string, string> as Record<string, string>,
    },
    openGraph: {
      title,
      description,
      type: 'website',
      url: `https://www.hashspring.com/${locale}`,
      siteName: 'HashSpring',
      images: [{ url: 'https://www.hashspring.com/og-image.png', width: 1200, height: 630, alt: 'HashSpring' }],
    },
    twitter: {
      card: 'summary_large_image',
      site: '@hashspring',
      title,
      description,
      images: ['https://www.hashspring.com/og-image.png'],
    },
    robots: {
      index: true,
      follow: true,
      'max-snippet': -1,
      'max-image-preview': 'large' as const,
      'max-video-preview': -1,
    },
  };
}

export default async function HomePage({ params }: { params: { locale: string } }) {
  const locale = params.locale as Locale;
  if (locale !== 'en' && locale !== 'zh' && locale !== 'fil') notFound();
  const dict = await getDictionary(locale);
  const isZh = locale === 'zh';

  let rawArticles: Article[] = [];
  let flashItems: FlashItem[] = [];

  try {
    [rawArticles, flashItems] = await Promise.all([
      fetchArticles(9),
      fetchHomepageFlash(locale, 30),
    ]);
  } catch (err) {
    console.error('[HomePage] Data fetch failed:', err);
  }

  const articles = await localizeArticleList(rawArticles, locale);
  const leadItems = articles.slice(0, 5).map((article) => ({
    id: article.id,
    slug: article.slug,
    title: article.title,
    excerpt: cleanExcerpt(article.excerpt || ''),
    author: article.author,
  }));
  const stacked = articles.slice(1, 5);
  const breaking = flashItems.filter((item) => item.level === 'red').slice(0, 3);
  const important = flashItems.filter((item) => item.level === 'orange').slice(0, 5);

  return (
    <div className="min-h-screen bg-white">
      <div className="mx-auto max-w-[1200px] px-4 py-5 md:px-0 md:py-6">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'WebSite',
            name: 'HashSpring',
            url: `https://www.hashspring.com/${locale}`,
            inLanguage: locale === 'zh' ? 'zh-Hant' : locale,
          }) }}
        />

        {articles.length > 0 && (
          <section className="grid items-stretch gap-7 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
            <HomepageAnalysisLead items={leadItems} locale={locale} />
            <aside className="flex h-full flex-col">
              {stacked.map((article) => (
                <Link
                  key={article.slug}
                  href={`/${locale}/analysis/${article.slug}`}
                  className="flex flex-1 flex-col justify-center border-t border-[#e8eaed] py-3 no-underline first:border-t-0 first:pt-0"
                >
                  <h3 className="text-[17px] font-bold leading-[1.4] text-slate-950">{article.title}</h3>
                  <span className="mt-1.5 text-xs font-semibold text-gray-500">{article.author}</span>
                  {article.excerpt ? (
                    <p className="mt-1.5 line-clamp-2 text-[13px] leading-[1.55] text-gray-500">
                      {cleanExcerpt(article.excerpt)}
                    </p>
                  ) : null}
                </Link>
              ))}
            </aside>
          </section>
        )}

        {breaking.length > 0 && (
          <section className="mt-6 grid border-y border-[#e8eaed] md:grid-cols-3">
            {breaking.map((item, index) => (
              <Link
                key={item.id}
                href={`/${locale}/flash/${encodeURIComponent(item.id)}`}
                className={`block py-4 no-underline ${index > 0 ? 'md:border-l md:border-[#e8eaed] md:pl-5' : 'md:pr-5'}`}
              >
                <div className="text-[11px] font-extrabold tracking-[0.16em] text-red-600">BREAKING</div>
                <h2 className="mt-2 text-[17px] font-bold leading-[1.42] text-slate-950">{item.title}</h2>
                <div className="mt-2 flex justify-between text-xs text-gray-400">
                  <span>{item.source || item.category}</span>
                  <span>{item.time}</span>
                </div>
              </Link>
            ))}
          </section>
        )}

        <div className="mt-6">
          <h1 className="text-[22px] font-black leading-[1.15] tracking-[-0.025em] text-slate-950">
            {isZh ? 'HashSpring 快讯' : 'HashSpring Live'}
          </h1>
          <div className="mt-3 h-[3px] bg-blue-600" />
          <div className="mt-2.5 flex items-center justify-end">
            <Link href={`/${locale}/flashnews`} className="text-[13px] font-bold text-[#0066FF] no-underline">
              {isZh ? '查看全部快讯 →' : 'All flash news →'}
            </Link>
          </div>
        </div>

        <section className="mt-2 grid items-start gap-7 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
          <main className="min-w-0">
            <div className="mb-3 flex items-center justify-end border-b border-slate-200 pb-3">
              <div className="rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-600">
                {isZh ? '自动刷新' : 'Auto refresh'}
              </div>
            </div>
            <LiveFlashFeed initialItems={flashItems} locale={locale} />
          </main>

          <aside className="space-y-4">
            {important.length > 0 && (
              <div className="border-t border-[#e8eaed] pt-3">
                <div className="text-[11px] font-black uppercase tracking-[0.18em] text-red-600">
                  {isZh ? '重要关注' : 'IMPORTANT'}
                </div>
                <div className="mt-2">
                  {important.map((item) => (
                    <Link key={item.id} href={`/${locale}/flash/${encodeURIComponent(item.id)}`} className="block border-t border-[#f1f3f5] py-2.5 no-underline first:border-t-0">
                      <div className="text-sm font-bold leading-5 text-slate-900">{item.title}</div>
                      <div className="mt-1 text-[11px] text-slate-400">{item.source || item.category} · {item.time}</div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            <DailyLinks locale={locale} />
            <MarketWidget dict={dict} />
            <FearGreedGauge locale={locale} />
            <CoinGeckoTrending locale={locale} />

            {articles.length > 5 && (
              <div className="border-t border-[#e8eaed] pt-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-[13px] font-extrabold tracking-[0.08em] text-slate-950">
                    {isZh ? '深度分析' : 'Analysis'}
                  </h3>
                  <Link href={`/${locale}/analysis`} className="text-xs font-bold text-[#0066FF] no-underline">{dict.viewAll}</Link>
                </div>
                <div className="mt-2">
                  {articles.slice(5, 9).map((article) => (
                    <Link key={article.id} href={`/${locale}/analysis/${article.slug}`} className="block border-t border-[#f1f3f5] py-2.5 no-underline first:border-t-0">
                      <div className="text-sm font-bold leading-5 text-slate-900">{article.title}</div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </aside>
        </section>
      </div>
    </div>
  );
}
