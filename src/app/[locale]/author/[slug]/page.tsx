import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { unstable_noStore as noStore } from 'next/cache';

import { Sidebar } from '@/components/Sidebar';
import { localizeArticleList } from '@/lib/server/article-localization';
import { fetchAuthorArticles, fetchAuthorBySlug } from '@/lib/server/authors';
import { getDictionary } from '@/lib/i18n';
import type { Locale } from '@/lib/i18n';
import { authorBio, authorSlug, authorUrl } from '@/lib/authors';
import { NOINDEX_ROBOTS } from '@/lib/server/unavailable';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const PAGE_SIZE = 30;

function copy(locale: Locale) {
  if (locale === 'zh') {
    return {
      home: '首页',
      analysis: '分析',
      author: '作者',
      articles: '已发布文章',
      totalReads: '总阅读',
      newestFirst: '按发布时间排列，最新文章在前。',
      views: '阅读',
      minRead: '分钟阅读',
      empty: '这位作者暂无已发布文章。',
      unavailableTitle: '作者页面暂时无法加载',
      unavailableBody: '内容源暂时不可用，请稍后重试。此页面不会因为临时故障而被标记为不存在。',
      previous: '← 上一页',
      next: '下一页 →',
      pageLabel: (page: number, total: number, count: number) => `第 ${page}/${total} 页 · 共 ${count} 篇`,
    };
  }

  if (locale === 'fil') {
    return {
      home: 'Home',
      analysis: 'Pagsusuri',
      author: 'May-akda',
      articles: 'Mga nailathalang artikulo',
      totalReads: 'Kabuuang basa',
      newestFirst: 'Nakaayos ayon sa oras ng paglalathala, pinakabago muna.',
      views: 'basa',
      minRead: 'minutong basa',
      empty: 'Wala pang nailathalang artikulo ang may-akdang ito.',
      unavailableTitle: 'Pansamantalang hindi available ang pahina ng may-akda',
      unavailableBody: 'Pansamantalang hindi available ang pinagmulan ng nilalaman. Subukan muli mamaya.',
      previous: '← Nakaraan',
      next: 'Susunod →',
      pageLabel: (page: number, total: number, count: number) => `Pahina ${page} ng ${total} · ${count} artikulo`,
    };
  }

  return {
    home: 'Home',
    analysis: 'Analysis',
    author: 'Author',
    articles: 'Published articles',
    totalReads: 'Total reads',
    newestFirst: 'Ordered by publication time, newest first.',
    views: 'views',
    minRead: 'min read',
    empty: 'This author has no published articles yet.',
    unavailableTitle: 'Author page is temporarily unavailable',
    unavailableBody: 'The content source is temporarily unavailable. Please try again shortly.',
    previous: '← Previous',
    next: 'Next →',
    pageLabel: (page: number, total: number, count: number) => `Page ${page} of ${total} · ${count} articles`,
  };
}

function formatDate(dateStr: string, locale: Locale): string {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return '';
  if (locale === 'zh') {
    return date.toLocaleDateString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' });
  }
  if (locale === 'fil') {
    return date.toLocaleDateString('fil-PH', { year: 'numeric', month: 'short', day: 'numeric' });
  }
  return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function readTimeLabel(article: { read_time?: number; char_count?: number }, locale: Locale, minRead: string): string {
  const minutes = article.read_time || Math.max(3, Math.ceil((article.char_count || 1200) / 900));
  return `${minutes} ${minRead}`;
}

function pageHref(locale: string, slug: string, page: number): string {
  return page <= 1 ? `/${locale}/author/${encodeURIComponent(slug)}` : `/${locale}/author/${encodeURIComponent(slug)}?page=${page}`;
}

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: { locale: string; slug: string };
  searchParams: { page?: string };
}) {
  const locale = params.locale as Locale;
  const lookup = await fetchAuthorBySlug(params.slug);
  const page = Math.max(1, parseInt(searchParams.page || '1', 10) || 1);
  const suffix = page > 1 ? `?page=${page}` : '';

  if (lookup.status === 'missing') {
    return {
      title: 'Author Not Found | HashSpring',
      robots: { index: false, follow: true },
    };
  }

  if (lookup.status === 'unavailable') {
    noStore();
    return {
      title: 'Author temporarily unavailable | HashSpring',
      robots: NOINDEX_ROBOTS,
    };
  }

  const author = lookup.author;
  const canonicalSlug = author.slug || authorSlug(author.name);
  const title = `${author.name} | HashSpring`;
  const description =
    locale === 'zh'
      ? `${author.name} 在 HashSpring 已发布 ${author.articleCount} 篇文章，总阅读 ${author.totalViews}。`
      : locale === 'fil'
        ? `${author.articleCount} nailathalang artikulo ni ${author.name} sa HashSpring, ${author.totalViews} kabuuang basa.`
        : `${author.articleCount} published articles by ${author.name} on HashSpring, ${author.totalViews} total reads.`;
  const pageUrl = (lang: string) => `https://www.hashspring.com/${lang}/author/${encodeURIComponent(canonicalSlug)}${suffix}`;

  return {
    title,
    description,
    alternates: {
      canonical: pageUrl(locale),
      languages: {
        en: pageUrl('en'),
        zh: pageUrl('zh'),
        fil: pageUrl('fil'),
        'x-default': pageUrl('en'),
      },
    },
    openGraph: {
      title,
      description,
      type: 'profile',
      url: pageUrl(locale),
      siteName: 'HashSpring',
    },
    robots: { index: true, follow: true },
  };
}

export default async function AuthorPage({
  params,
  searchParams,
}: {
  params: { locale: string; slug: string };
  searchParams: { page?: string };
}) {
  const locale = params.locale as Locale;
  const dict = await getDictionary(locale);
  const t = copy(locale);
  const currentPage = Math.max(1, parseInt(searchParams.page || '1', 10) || 1);

  const lookup = await fetchAuthorBySlug(params.slug);
  if (lookup.status === 'missing') notFound();
  if (lookup.status === 'unavailable') {
    noStore();
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-3xl font-semibold tracking-tight">{t.unavailableTitle}</h1>
        <p className="mt-4 text-[var(--text-secondary)]">{t.unavailableBody}</p>
      </div>
    );
  }

  const author = lookup.author;
  if (decodeURIComponent(params.slug) !== author.slug && params.slug !== author.slug) {
    const suffix = currentPage > 1 ? `?page=${currentPage}` : '';
    redirect(`/${locale}/author/${encodeURIComponent(author.slug)}${suffix}`);
  }
  const offset = (currentPage - 1) * PAGE_SIZE;
  const listResult = await fetchAuthorArticles(author, PAGE_SIZE, offset);
  if (listResult.unavailable) noStore();

  const localizedArticles = await localizeArticleList(listResult.articles, locale);
  const articles =
    locale === 'en'
      ? localizedArticles.map((article) => ({
          ...article,
          title: article.title_en || article.title,
          excerpt: article.excerpt_en || article.excerpt,
        }))
      : localizedArticles;
  const totalPages = Math.max(1, Math.ceil(author.articleCount / PAGE_SIZE));
  const canonicalSlug = author.slug;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 md:py-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'ProfilePage',
            name: author.name,
            url: `https://www.hashspring.com/${locale}/author/${encodeURIComponent(canonicalSlug)}`,
            mainEntity: {
              '@type': 'Person',
              name: author.name,
              url: `https://www.hashspring.com/${locale}/author/${encodeURIComponent(canonicalSlug)}`,
            },
            isPartOf: { '@type': 'WebSite', name: 'HashSpring', url: 'https://www.hashspring.com' },
          }),
        }}
      />

      <nav className="mb-5 flex items-center gap-2 text-sm text-[var(--text-secondary)]">
        <Link href={`/${locale}`} className="hover:text-blue-500">
          {t.home}
        </Link>
        <span>/</span>
        <Link href={`/${locale}/analysis`} className="hover:text-blue-500">
          {t.analysis}
        </Link>
        <span>/</span>
        <span>{t.author}</span>
      </nav>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <div>
          <header className="mb-8 border-b border-[var(--border-color)] pb-6">
            <div className="mb-3 text-[11px] font-semibold uppercase tracking-[0.22em] text-blue-500">{t.author}</div>
            <h1 className="text-3xl font-semibold tracking-tight text-[var(--text-primary)] md:text-[2.5rem]">{author.name}</h1>
            {authorBio(author.name, locale) && <p className="mt-2 text-sm">{authorBio(author.name, locale)}</p>}
            <p className="mt-3 max-w-3xl text-sm leading-7 text-[var(--text-secondary)]">{t.newestFirst}</p>
            <div className="mt-6 grid grid-cols-2 gap-3 sm:max-w-md">
              <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-secondary)] px-4 py-3">
                <div className="text-xs uppercase tracking-[0.16em] text-[var(--text-secondary)]">{t.articles}</div>
                <div className="mt-1 text-2xl font-semibold tabular-nums text-[var(--text-primary)]">{author.articleCount.toLocaleString()}</div>
              </div>
              <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-secondary)] px-4 py-3">
                <div className="text-xs uppercase tracking-[0.16em] text-[var(--text-secondary)]">{t.totalReads}</div>
                <div className="mt-1 text-2xl font-semibold tabular-nums text-[var(--text-primary)]">{author.totalViews.toLocaleString()}</div>
              </div>
            </div>
          </header>

          {listResult.unavailable ? (
            <div className="rounded-[24px] border border-[var(--border-color)] bg-[var(--bg-secondary)] px-6 py-16 text-center">
              <p className="text-[var(--text-secondary)]">{t.unavailableBody}</p>
            </div>
          ) : articles.length === 0 ? (
            <div className="rounded-[24px] border border-[var(--border-color)] bg-[var(--bg-secondary)] px-6 py-16 text-center">
              <p className="text-[var(--text-secondary)]">{t.empty}</p>
            </div>
          ) : (
            <section>
              {articles.map((article) => (
                <Link
                  key={article.id}
                  href={`/${locale}/analysis/${article.slug}`}
                  className="group block border-b border-[var(--border-color)] py-6 last:border-b-0"
                >
                  <h2 className="text-[1.35rem] font-semibold leading-8 tracking-tight text-[var(--text-primary)] transition-colors group-hover:text-blue-500">
                    {article.title}
                  </h2>
                  {article.excerpt ? (
                    <p className="mt-3 line-clamp-3 text-sm leading-7 text-[var(--text-secondary)]">{article.excerpt}</p>
                  ) : null}
                  <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-[var(--text-secondary)]">
                    <span>{formatDate(article.published_at, locale)}</span>
                    <span>{readTimeLabel(article, locale, t.minRead)}</span>
                    <span>
                      {(article.views || 0).toLocaleString()} {t.views}
                    </span>
                  </div>
                </Link>
              ))}
            </section>
          )}

          {totalPages > 1 && (
            <nav className="mt-10 flex flex-wrap items-center justify-center gap-2 border-t border-[var(--border-color)] pt-6">
              {currentPage > 1 && (
                <Link
                  href={pageHref(locale, canonicalSlug, currentPage - 1)}
                  className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] no-underline transition-colors hover:bg-blue-500 hover:text-white"
                >
                  {t.previous}
                </Link>
              )}
              {currentPage < totalPages && (
                <Link
                  href={pageHref(locale, canonicalSlug, currentPage + 1)}
                  className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] no-underline transition-colors hover:bg-blue-500 hover:text-white"
                >
                  {t.next}
                </Link>
              )}
              <span className="ml-3 text-xs text-[var(--text-secondary)]">{t.pageLabel(currentPage, totalPages, author.articleCount)}</span>
            </nav>
          )}
        </div>

        <div className="lg:sticky lg:top-20 lg:max-h-[calc(100vh-100px)] lg:overflow-y-auto lg:scrollbar-none">
          <Sidebar dict={dict} locale={locale} />
        </div>
      </div>
    </div>
  );
}
