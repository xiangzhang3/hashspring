import { cache } from 'react';
import Link from 'next/link';

import { Sidebar } from '@/components/Sidebar';
import { generatedCoverPath } from '@/lib/generated-covers';
import { localizeArticleList } from '@/lib/server/article-localization';
import { fetchAnalysisList, type ArticleRecord } from '@/lib/server/articles';
import { displayAuthorName, stripContributorPrefixFromText } from '@/lib/authors';
import { supabaseSelect } from '@/lib/server/supabase';
import { NOINDEX_ROBOTS } from '@/lib/server/unavailable';
import { getDictionary } from '@/lib/i18n';
import type { Locale } from '@/lib/i18n';
import { unstable_noStore as noStore } from 'next/cache';

// Run the article read near the Supabase primary (ap-southeast-2).
export const preferredRegion = 'syd1';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

// ── Featured article curation ──
// Exclude these slugs from the top 5 hero section
const EXCLUDED_FROM_HERO: string[] = [
  'midnight-night-on-verge-of-atl-up-from-there-shiba-inu-shib--579932cb',
];

type Article = ArticleRecord;

const fetchArticles = cache(async (page: number, pageSize: number) => {
  const offset = (page - 1) * pageSize;
  return fetchAnalysisList(pageSize, offset);
});

async function fetchArticleCount(): Promise<number> {
  const result = await supabaseSelect<Array<{ id: number }>>(
    'articles?select=id&category=eq.analysis&is_published=eq.true&limit=1000',
    { revalidate: 120, timeoutMs: 1500, retries: 0 },
  );
  if (!result.ok || !Array.isArray(result.data)) return 0;
  return result.data.length;
}

function cleanExcerpt(text: string): string {
  if (!text) return '';

  return stripContributorPrefixFromText(text)
    .replace(/^来源[：:]\s*\S+[（(][^)）]*[)）]\s*/g, '')
    .replace(/^作者[：:]\s*\S+\s*/g, '')
    .replace(/^编者按[：:]\s*/g, '')
    .replace(/^文\s*[|/｜]\s*\S+\s*/g, '')
    .replace(/^原文标题[：:]\s*[^\n]+\s*/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function formatDateByLocale(dateStr: string, locale: Locale): string {
  if (!dateStr) return '';

  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '';

  const now = new Date();
  const diff = now.getTime() - d.getTime();
  const hours = Math.floor(diff / 3600000);

  if (locale === 'en') {
    if (hours < 1) return 'Just now';
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days}d ago`;
    return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  }

  if (hours < 1) return '刚刚';
  if (hours < 24) return `${hours}小时前`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}天前`;
  return d.toLocaleDateString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' });
}

function getReadLabel(article: Article, locale: Locale): string {
  const readTime = article.read_time || Math.max(3, Math.ceil((article.char_count || 1200) / 900));
  return locale === 'en' ? `${readTime} min read` : `${readTime} 分钟阅读`;
}

function getSourceLabel(article: Article, locale: Locale): string {
  if (article.source === 'tuoniaox') {
    return locale === 'en' ? 'Tuoniaox Archive' : '鸵鸟区块链存档';
  }
  return locale === 'en' ? 'HashSpring' : 'HashSpring 编辑部';
}

export async function generateMetadata({ params, searchParams }: { params: { locale: string }; searchParams: {page?:string} }) {
  const locale = params.locale as Locale;
  const isEn = locale === 'en';
  const n = Math.max(1,parseInt(searchParams.page || '1',10)||1);
  const { unavailable } = await fetchArticles(n, 30);
  if (unavailable) noStore();
  const suffix = n>1 ? '?page='+n : '';
  const heading = isEn ? 'Crypto Market Analysis' : locale==='zh' ? '加密市場深度分析' : 'Pagsusuri sa Merkado ng Crypto';
  const title = heading + (n>1 ? ' · '+n : '') + ' | HashSpring';
  const description = isEn ? 'Explore research on Bitcoin, DeFi, on-chain activity and digital asset regulation.'
    : locale==='zh' ? '探索比特幣、去中心化金融、鏈上數據及數位資產監管的研究。' : 'Basahin ang pagsusuri sa Bitcoin, DeFi at mga patakaran sa digital asset.';
  const pageUrl = (lang:string) => 'https://www.hashspring.com/'+lang+'/analysis'+suffix;

  return {
    title, description,
    alternates: {
      canonical: pageUrl(locale),
      languages: { en:pageUrl('en'),zh:pageUrl('zh'),fil:pageUrl('fil'),'x-default':pageUrl('en') },
    },
    openGraph: {
      title,
      description,
      type: 'website',
      url: pageUrl(locale),
      siteName: 'HashSpring',
    },
    robots: unavailable ? NOINDEX_ROBOTS : { index: true, follow: true },
  };
}

export default async function AnalysisPage({ params, searchParams }: { params: { locale: string }; searchParams: { page?: string } }) {
  const locale = params.locale as Locale;
  const dict = await getDictionary(locale);
  const pageSize = 30;
  const currentPage = Math.max(1, parseInt(searchParams.page || '1', 10) || 1);

  let rawArticles: Article[] = [];
  let totalCount = 0;
  let unavailable = false;

  try {
    const [listResult, count] = await Promise.all([
      fetchArticles(currentPage, pageSize),
      fetchArticleCount(),
    ]);
    rawArticles = listResult.articles;
    unavailable = listResult.unavailable;
    totalCount = count;
  } catch (err) {
    console.error('[AnalysisPage] Data fetch failed:', err);
    unavailable = true;
  }

  if (unavailable) noStore();

  const articles = await localizeArticleList(rawArticles, locale);
  const isEn = locale === 'en';
  const totalPages = Math.ceil(totalCount / pageSize);

  const heroPool = articles.filter(a => a.is_pinned || !EXCLUDED_FROM_HERO.includes(a.slug));
  const featured = heroPool[0];
  const topColumn = heroPool.slice(1, 3);
  const feed = heroPool.slice(3);

  return (
    <div className="min-h-screen bg-[#f3f4f6]">
    <div className="mx-auto max-w-[1200px] bg-white px-4 py-5 md:px-6 md:py-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: isEn ? 'Crypto Analysis & Research' : '深度分析与研究',
            url: `https://www.hashspring.com/${locale}/analysis`,
            isPartOf: { '@type': 'WebSite', name: 'HashSpring', url: 'https://www.hashspring.com' },
          }),
        }}
      />

      <div className="mb-8 border-b border-[var(--border-color)] pb-5">
        <div className="mb-3 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#8a6232]">
          <span>{isEn ? 'Analysis Desk' : '分析栏目'}</span>
          <span className="h-1 w-1 rounded-full bg-[#c4a15a]" />
          <span>{isEn ? 'Published & Archived' : '正式发布与存档'}</span>
        </div>
        <h1 className="text-3xl font-semibold tracking-tight text-[var(--text-primary)] md:text-[2.5rem]">
          {isEn ? 'Research, features, and event analysis' : '研究、解读与分析稿件'}
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-7 text-[var(--text-secondary)] md:text-[15px]">
          {isEn
            ? 'All published analysis pieces live here, including translated Tuoniaox archive features and new HashSpring reports.'
            : '所有正式发布的分析稿都会进入这里，包括鸵鸟区块链迁移存档，以及 HashSpring 后续持续发布的深度内容。'}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <div>
          {featured && (
            <section className="mb-6 grid gap-5 border-b border-[var(--border-color)] pb-5 lg:grid-cols-[minmax(0,1.45fr)_280px]">
              <Link
                prefetch={false}
                href={`/${locale}/analysis/${featured.slug}`}
                className="group overflow-hidden rounded-2xl border border-[var(--border-color)] bg-white"
              >
                <div className="relative aspect-[16/9] overflow-hidden bg-[#f4efe6] xl:aspect-[12/5]">
                  <img
                    src={generatedCoverPath(featured.slug, { locale })}
                    alt={featured.title}
                    className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="px-4 py-4 md:px-5 md:py-4">
                  <div className="mb-2 flex flex-wrap items-center gap-2 text-[11px] font-medium uppercase tracking-[0.18em] text-[#8a6232]">
                    <span className="rounded-full border border-[#c4a15a]/40 bg-[#c4a15a]/15 px-3 py-1">
                      {featured.is_pinned
                        ? (isEn ? 'Pinned' : locale === 'fil' ? 'Naka-pin' : '置頂')
                        : (isEn ? 'Featured' : '精选')}
                    </span>
                    <span className="rounded-full border border-[var(--border-color)] px-3 py-1 text-[var(--text-secondary)]">
                      {getSourceLabel(featured, locale)}
                    </span>
                  </div>
                  <h2 className="text-[1.35rem] font-semibold leading-snug tracking-tight text-[var(--text-primary)] transition-colors group-hover:text-[#8a6232] md:text-[1.5rem] xl:text-[1.65rem]">
                    {featured.title}
                  </h2>
                  <p className="mt-2 line-clamp-2 text-sm leading-6 text-[var(--text-secondary)] md:text-[15px]">
                    {cleanExcerpt(featured.excerpt)}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-[var(--text-secondary)]">
                    <span>{displayAuthorName(featured.author) || (isEn ? 'HashSpring Desk' : 'HashSpring 编辑部')}</span>
                    <span>{formatDateByLocale(featured.published_at, locale)}</span>
                    <span>{getReadLabel(featured, locale)}</span>
                    {featured.views > 0 && (
                      <span>{featured.views.toLocaleString()} {isEn ? 'views' : '阅读'}</span>
                    )}
                  </div>
                </div>
              </Link>

              <div className="rounded-[24px] border border-[var(--border-color)] bg-[var(--bg-secondary)] p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-sm font-semibold uppercase tracking-[0.16em] text-[var(--text-primary)]">
                    {isEn ? 'Latest Analysis' : '最新分析'}
                  </h3>
                  <span className="text-xs text-[var(--text-secondary)]">{totalCount > 0 ? totalCount : articles.length} {isEn ? 'total' : '篇'}</span>
                </div>
                <div className="space-y-3">
                  {topColumn.map((article, index) => (
                    <Link
                      prefetch={false}
                      key={article.id}
                      href={`/${locale}/analysis/${article.slug}`}
                      className="group block border-t border-[var(--border-color)] pt-3 first:border-t-0 first:pt-0"
                    >
                      <div className="mb-1.5 text-[11px] font-medium uppercase tracking-[0.16em] text-[#8a6232]">
                        {String(index + 1).padStart(2, '0')}
                      </div>
                      <h4 className="text-base font-semibold leading-6 text-[var(--text-primary)] transition-colors group-hover:text-[#8a6232]">
                        {article.title}
                      </h4>
                      <p className="mt-1.5 line-clamp-2 text-sm leading-6 text-[var(--text-secondary)]">
                        {cleanExcerpt(article.excerpt)}
                      </p>
                      <div className="mt-1.5 text-xs text-[var(--text-secondary)]">
                        {formatDateByLocale(article.published_at, locale)}
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            </section>
          )}

          <section>
            <div className="mb-4 flex items-end justify-between gap-4 border-b border-[var(--border-color)] pb-3">
              <div>
                <h2 className="text-xl font-semibold text-[var(--text-primary)]">
                  {isEn ? 'All Published Analysis' : '全部已发布分析'}
                </h2>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  {isEn
                    ? 'Event breakdowns, long-form research, and translated archive features.'
                    : '事件解读、长篇研究，以及同步迁移和翻译后的分析内容。'}
                </p>
              </div>
            </div>

            <div>
              {feed.map((article) => (
                <Link
                  prefetch={false}
                  key={article.id}
                  href={`/${locale}/analysis/${article.slug}`}
                  className="group block border-b border-[var(--border-color)] py-6 last:border-b-0"
                >
                  <div className="flex flex-col gap-4 md:flex-row md:items-start">
                    <div className="min-w-0 flex-1">
                      <div className="mb-2 flex flex-wrap items-center gap-2 text-[11px] font-medium uppercase tracking-[0.16em] text-[#8a6232]">
                        <span>{getSourceLabel(article, locale)}</span>
                        {article.tags?.[0] && (
                          <>
                            <span className="h-1 w-1 rounded-full bg-[#c4a15a]" />
                            <span>{article.tags[0]}</span>
                          </>
                        )}
                      </div>
                      <h3 className="text-[1.35rem] font-semibold leading-8 tracking-tight text-[var(--text-primary)] transition-colors group-hover:text-[#8a6232]">
                        {article.title}
                      </h3>
                      <p className="mt-3 line-clamp-3 text-sm leading-7 text-[var(--text-secondary)] md:text-[15px]">
                        {cleanExcerpt(article.excerpt)}
                      </p>
                      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-[var(--text-secondary)]">
                        <span>{displayAuthorName(article.author) || (isEn ? 'HashSpring Desk' : 'HashSpring 编辑部')}</span>
                        <span>{formatDateByLocale(article.published_at, locale)}</span>
                        <span>{getReadLabel(article, locale)}</span>
                        {article.views > 0 && (
                          <span>{article.views.toLocaleString()} {isEn ? 'views' : '阅读'}</span>
                        )}
                      </div>
                    </div>

                    <div className="relative overflow-hidden rounded-2xl border border-[var(--border-color)] bg-[#f4efe6] md:w-[240px]">
                      <img
                        src={generatedCoverPath(article.slug, { locale })}
                        alt=""
                        width={240}
                        height={135}
                        className="aspect-[16/9] h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                        loading="lazy"
                      />
                    </div>
                  </div>
                </Link>
              ))}
            </div>

            {articles.length === 0 && (
              <div className="rounded-[24px] border border-[var(--border-color)] bg-[var(--bg-secondary)] px-6 py-16 text-center">
                <p className="mt-3 text-[var(--text-secondary)]">
                  {unavailable
                    ? (isEn ? 'Analysis is temporarily unavailable.' : '分析内容暂时无法加载。')
                    : (isEn ? 'No analysis articles are published yet.' : '暂无已发布的分析文章。')}
                </p>
              </div>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
              <nav className="mt-10 flex items-center justify-center gap-2 border-t border-[var(--border-color)] pt-6">
                {currentPage > 1 && (
                  <Link
                    prefetch={false}
                    href={`/${locale}/analysis${currentPage === 2 ? '' : `?page=${currentPage - 1}`}`}
                    className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] no-underline transition-colors hover:bg-[#8a6232] hover:text-white"
                  >
                    {isEn ? '← Previous' : '← 上一页'}
                  </Link>
                )}

                {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
                  let pageNum: number;
                  if (totalPages <= 7) {
                    pageNum = i + 1;
                  } else if (currentPage <= 4) {
                    pageNum = i + 1;
                  } else if (currentPage >= totalPages - 3) {
                    pageNum = totalPages - 6 + i;
                  } else {
                    pageNum = currentPage - 3 + i;
                  }
                  return (
                    <Link
                      prefetch={false}
                      key={pageNum}
                      href={`/${locale}/analysis${pageNum === 1 ? '' : `?page=${pageNum}`}`}
                      className={`rounded-lg px-3.5 py-2 text-sm font-medium no-underline transition-colors ${
                        pageNum === currentPage
                          ? 'bg-[#8a6232] text-white'
                          : 'border border-[var(--border-color)] bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:bg-[#c4a15a]/15 hover:text-[#8a6232]'
                      }`}
                    >
                      {pageNum}
                    </Link>
                  );
                })}

                {currentPage < totalPages && (
                  <Link
                    prefetch={false}
                    href={`/${locale}/analysis?page=${currentPage + 1}`}
                    className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] no-underline transition-colors hover:bg-[#8a6232] hover:text-white"
                  >
                    {isEn ? 'Next →' : '下一页 →'}
                  </Link>
                )}

                <span className="ml-3 text-xs text-[var(--text-secondary)]">
                  {isEn
                    ? `Page ${currentPage} of ${totalPages} · ${totalCount} articles`
                    : `第 ${currentPage}/${totalPages} 页 · 共 ${totalCount} 篇`}
                </span>
              </nav>
            )}
          </section>
        </div>

        <div className="lg:sticky lg:top-20 lg:max-h-[calc(100vh-100px)] lg:overflow-y-auto lg:scrollbar-none">
          <Sidebar dict={dict} locale={locale} />
        </div>
      </div>
    </div>
    </div>
  );
}
