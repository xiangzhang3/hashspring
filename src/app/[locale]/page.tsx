import {DailyLinks} from '@/components/DailyLinks';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getDictionary } from '@/lib/i18n';
import type { Locale } from '@/lib/i18n';
import dynamic from 'next/dynamic';
import LiveFlashFeed from '@/components/LiveFlashFeed';
import HomepageLeadCarousel from '@/components/HomepageLeadCarousel';
import { TrendingBar } from '@/components/TrendingBar';
import { MarketWidget } from '@/components/MarketWidget';

const FearGreedGauge = dynamic(() => import('@/components/FearGreedGauge'), { ssr: false });
const CoinGeckoTrending = dynamic(() => import('@/components/CoinGeckoTrending'), { ssr: false });
import type { FlashItem } from '@/components/FlashFeed';
import { getHomepageCuration } from '@/lib/server/homepage-curation';
import { localizeArticleList } from '@/lib/server/article-localization';
import { fetchAnalysisList } from '@/lib/server/articles';
import { fetchFlashList } from '@/lib/server/flash-content';
import { resolveCoverImage } from '@/lib/article-media';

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

interface FlashRow {
  content_hash: string;
  title: string;
  title_en: string;
  title_zh: string;
  title_fil?: string;
  description: string;
  source: string;
  category: string;
  level: string;
  pub_date: string;
  analysis: string | null;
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

function cleanTitle(text: string): string {
  return text ? text.replace(/[.。．]+\s*$/, '').trim() : text;
}

function relativeTime(pubDate: string, locale: Locale): string {
  try {
    const diff = Date.now() - new Date(pubDate).getTime();
    const mins = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (locale === 'zh') {
      if (mins < 1) return '刚刚';
      if (mins < 60) return `${mins}分鐘前`;
      if (hours < 24) return `${hours}小時前`;
      return `${days}天前`;
    }

    if (mins < 1) return 'now';
    if (mins < 60) return `${mins}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return `${days}d ago`;
  } catch {
    return locale === 'zh' ? '剛剛' : 'now';
  }
}

function formatPublishedDate(dateStr: string, locale: Locale): string {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(locale === 'zh' ? 'zh-TW' : 'en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function generateSeoSlug(title: string, hashId: string): string {
  const slug = title
    .toLowerCase()
    .replace(/\$([a-z0-9]+)/g, '$1')
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);

  const shortHash = hashId.replace(/^h/, '').slice(0, 8);
  return slug ? `${slug}-${shortHash}` : hashId;
}

function levelStyles(level: FlashItem['level']) {
  if (level === 'red') {
    return {
      badge: 'bg-red-500/10 text-red-600 dark:text-red-400',
      dot: 'bg-red-500',
    };
  }
  if (level === 'orange') {
    return {
      badge: 'bg-orange-500/10 text-orange-600 dark:text-orange-400',
      dot: 'bg-orange-500',
    };
  }
  return {
    badge: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
    dot: 'bg-blue-500',
  };
}

function getEditorialKicker(article: Article | undefined, locale: Locale) {
  if (!article) {
    return locale === 'zh' ? '首页焦点' : 'Front Page';
  }

  const category = (article.category || '').toLowerCase();
  if (category.includes('policy') || category.includes('regulation')) {
    return locale === 'zh' ? '监管焦点' : 'Policy Brief';
  }
  if (category.includes('market')) {
    return locale === 'zh' ? '市场判断' : 'Market View';
  }
  if (category.includes('research')) {
    return locale === 'zh' ? '研究笔记' : 'Research Note';
  }

  return locale === 'zh' ? '首页焦点' : 'Front Page';
}

async function fetchArticles(limit = 8): Promise<Article[]> {
  const { articles } = await fetchAnalysisList(limit, 0);
  return articles as Article[];
}

async function fetchHomepageFlash(locale: Locale, limit = 8): Promise<FlashItem[]> {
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
      fetchArticles(6),
      fetchHomepageFlash(locale, 30),
    ]);
  } catch (err) {
    console.error('[HomePage] Data fetch failed:', err);
  }

  const articles = (await localizeArticleList(rawArticles, locale)).map((article) => ({
    ...article,
    cover_image: resolveCoverImage(article.slug, article.cover_image),
  }));
  const leadCover = articles[0]?.cover_image || '';
  const breaking = flashItems.filter((item) => item.level === 'red').slice(0, 3);
  const important = flashItems.filter((item) => item.level === 'orange').slice(0, 5);

  return (
    <div className="min-h-screen bg-[#f6f7f9] dark:bg-[#07090d]">
      <div className="mx-auto max-w-[1440px] px-4 py-5 md:px-6 md:py-7">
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

        <div className="mb-5 flex flex-col gap-4 border-b border-slate-200 pb-5 dark:border-slate-800 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.2em] text-red-600">
              <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-red-600" />
              {isZh ? '实时 · 加密行业快讯' : 'LIVE · CRYPTO BREAKING NEWS'}
            </div>
            <h1 className="mt-2 text-3xl font-black tracking-tight text-slate-950 dark:text-white md:text-5xl">
              {isZh ? 'HashSpring 快讯' : 'HashSpring Live'}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500 dark:text-slate-400">
              {isZh ? '过滤噪音，只保留影响市场、资产、监管与行业结构的重要信息。' : 'High-signal crypto news across markets, regulation, exchanges, assets and infrastructure.'}
            </p>
          </div>
          <Link href={`/${locale}/flashnews`} className="text-sm font-bold text-[#0066FF] no-underline">
            {isZh ? '查看全部快讯 →' : 'All flash news →'}
          </Link>
        </div>

        {articles.length > 0 && <section className="mb-7 border-t-4 border-blue-600 bg-white p-5 dark:bg-slate-900 md:p-8">
          <Link className="text-sm font-bold uppercase tracking-widest text-blue-600" href={`/${locale}/analysis`}>{isZh ? '最新分析' : 'Latest analysis'} →</Link>
          <div className="mt-4 grid gap-6 lg:grid-cols-3">
          {articles.slice(0,3).map((a,i) => {
            if (i === 0) {
              return (
                <Link key={a.slug} className="group lg:col-span-2 lg:row-span-2" href={`/${locale}/analysis/${a.slug}`}>
                  <div className={leadCover ? 'grid items-center gap-6 md:grid-cols-[minmax(0,1.15fr)_minmax(220px,0.85fr)]' : ''}>
                    <div>
                      <h2 className="text-3xl font-black tracking-tight group-hover:text-blue-600 md:text-[42px] md:leading-[1.12]">{a.title}</h2>
                      <p className="mt-4 line-clamp-3 text-lg leading-7 text-slate-600 dark:text-slate-300">{a.excerpt}</p>
                      <time className="mt-3 block text-xs text-slate-500">{relativeTime(a.published_at,locale)}</time>
                    </div>
                    {leadCover ? (
                      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-950 dark:border-slate-700">
                        <img src={leadCover} alt={a.title} className="aspect-[16/10] h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" />
                      </div>
                    ) : null}
                  </div>
                </Link>
              );
            }

            return (
              <Link key={a.slug} className="group border-t pt-3" href={`/${locale}/analysis/${a.slug}`}>
                <h2 className="text-xl font-black leading-snug tracking-tight group-hover:text-blue-600">{a.title}</h2>
                <time className="mt-3 block text-xs text-slate-500">{relativeTime(a.published_at,locale)}</time>
              </Link>
            );
          })}</div>
        </section>}

        {breaking.length > 0 && (
          <section className="mb-5 grid gap-3 lg:grid-cols-3">
            {breaking.map((item) => (
              <Link key={item.id} href={`/${locale}/flash/${encodeURIComponent(item.id)}`} className="group rounded-2xl border border-red-200 bg-red-50 p-4 no-underline transition hover:-translate-y-0.5 hover:shadow-md dark:border-red-950 dark:bg-red-950/20">
                <div className="text-[10px] font-black tracking-[0.18em] text-red-600">BREAKING</div>
                <h2 className="mt-2 text-xl font-black leading-7 text-slate-950 group-hover:text-red-700 dark:text-white">{item.title}</h2>
                <div className="mt-3 flex justify-between text-xs text-slate-500"><span>{item.source || item.category}</span><span>{item.time}</span></div>
              </Link>
            ))}
          </section>
        )}

        <section className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px] xl:items-start">
          <main className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/70 md:p-5">
            <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
              <div>
                <div className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">{isZh ? '24/7 NEWSWIRE' : '24/7 NEWSWIRE'}</div>
                <h2 className="mt-1 text-2xl font-black text-slate-950 dark:text-white">{isZh ? '最新快讯' : 'Latest Updates'}</h2>
              </div>
              <div className="rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-600">{isZh ? '自动刷新' : 'Auto refresh'}</div>
            </div>
            <LiveFlashFeed initialItems={flashItems} locale={locale} />
          </main>

          <aside className="space-y-5 xl:sticky xl:top-20">
            {important.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/70">
                <div className="text-[11px] font-black uppercase tracking-[0.18em] text-orange-500">{isZh ? '重要关注' : 'IMPORTANT'}</div>
                <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
                  {important.map(item => (
                    <Link key={item.id} href={`/${locale}/flash/${encodeURIComponent(item.id)}`} className="block py-3 no-underline">
                      <div className="text-sm font-bold leading-5 text-slate-900 dark:text-slate-100">{item.title}</div>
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

            {articles.length > 3 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/70">
                <div className="flex items-center justify-between">
                  <h3 className="font-black text-slate-950 dark:text-white">{isZh ? '深度分析' : 'Analysis'}</h3>
                  <Link href={`/${locale}/analysis`} className="text-xs font-bold text-[#0066FF] no-underline">{dict.viewAll}</Link>
                </div>
                <div className="mt-3 space-y-4">
                  {articles.slice(3,6).map(article => (
                    <Link key={article.id} href={`/${locale}/analysis/${article.slug}`} className="block border-t border-slate-100 pt-3 first:border-0 first:pt-0 no-underline dark:border-slate-800">
                      <div className="text-sm font-bold leading-5 text-slate-900 dark:text-slate-100">{article.title}</div>
                      <div className="mt-1 text-[11px] text-slate-400">{relativeTime(article.published_at, locale)}</div>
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
