import { socialImage, X_ACCOUNT } from '@/lib/share-card';
import { OptionalPanel } from '@/components/OptionalPanel';
import { balanceArchiveFragment } from '@/lib/server/archive-fragment';
import { cache, Suspense } from 'react';
import Link from 'next/link';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';

import { AuthorLink } from '@/components/AuthorLink';
import { ArticleShareButtons } from '@/components/ArticleShareButtons';
import { DailyLinks } from '@/components/DailyLinks';
import { MarketHeatmap } from '@/components/MarketHeatmap';
import { MarketWidget } from '@/components/MarketWidget';
import {
  articleTopicLabel,
  prepareArticleBodyHtml,
  resolveCoverImage,
} from '@/lib/article-media';
import { archiveLabels, publicSource, localizeArticleDetail, localizeArticleList } from '@/lib/server/article-localization';
import { fetchArticleBySlug, readVerifiedArticle, fetchRelatedArticles as fetchRelatedArticleRows, type ArticleRecord } from '@/lib/server/articles';
import { getDictionary } from '@/lib/i18n';
import type { Locale } from '@/lib/i18n';
import { analysisDetailUrl, authorUrl } from '@/lib/seo';
import { editionLinks } from '@/lib/article-editions';
import { authorBio, displayAuthorName, stripContributorPrefixFromText } from '@/lib/authors';
import { NOINDEX_ROBOTS } from '@/lib/server/unavailable';
import { unstable_noStore as noStore } from 'next/cache';

// Run the article read near the Supabase primary (ap-southeast-2).
export const preferredRegion = 'syd1';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

type Article = ArticleRecord;
const lookupArticle = cache((id: string) =>
  headers().get('x-hs-analysis-checked') === '1' ? fetchArticleBySlug(id) : readVerifiedArticle(id)
);
const localizedDetail = cache(localizeArticleDetail<Article>);

async function incrementViews(articleId: number) {
  if (!SUPABASE_URL || !SUPABASE_KEY) return;

  try {
    await fetch(`${SUPABASE_URL}/rest/v1/rpc/increment_article_views`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        'Content-Type': 'application/json',
      },
      signal: AbortSignal.timeout(2000),
      body: JSON.stringify({ article_id: articleId }),
    });
  } catch {}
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

function formatDate(dateStr: string, locale: Locale): string {
  if (!dateStr) return '';

  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '';

  return locale === 'en'
    ? d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
    : d.toLocaleDateString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' });
}

function getReadTime(article: Article): number {
  return article.read_time || Math.max(3, Math.ceil((article.char_count || 1400) / 900));
}

function sanitizeContentHtml(html: string): string {
  return html
    .replace(/<div[^>]*>[\s\S]*?tuoniaox\.com[\s\S]*?hashspring\.com[\s\S]*?<\/div>/gi, '')
    .replace(/<p[^>]*>[\s\S]*?tuoniaox\.com[\s\S]*?hashspring\.com[\s\S]*?<\/p>/gi, '')
    .replace(/<div[^>]*>该文章更新于[\s\S]*?<\/div>/g, '')
    .replace(/<p[^>]*>该文章更新于[\s\S]*?<\/p>/g, '')
    .replace(/tuoniaox\.com\s*经主编授权[^<\n]*/g, '')
    .replace(/该文章更新于[^<\n]*/g, '')
    .replace(/\[该文章更新于[^\]]*\]\s*/g, '')
    .replace(/---\s*tuoniaox\.com[\s\S]*$/g, '')
    .replace(/<p[^>]*>[\s\S]*?yuanben\.io[\s\S]*?<\/p>/gi, '')
    .replace(/本文经[「「]原本[」」][^<\n]*/g, '');
}

function authorInitial(author: string): string {
  const trimmed = displayAuthorName(author);
  if (!trimmed) return 'H';
  const latinName = trimmed.match(/[A-Za-z]+$/);
  if (latinName) return latinName[0][0].toUpperCase();
  const latin = trimmed.match(/[A-Za-z]/);
  if (latin) return latin[0].toUpperCase();
  return trimmed.slice(-1);
}

export async function generateMetadata({ params }: { params: { locale: string; id: string } }) {
  const locale = params.locale as Locale;
  const lookup = await lookupArticle(params.id);

  if (lookup.status === 'missing') {
    return {
      title: 'Article Not Found | HashSpring',
      robots: { index: false, follow: true },
      alternates: { canonical: analysisDetailUrl(params.locale, params.id) },
    };
  }

  if (lookup.status === 'unavailable') {
    noStore();
    const canonicalUrl = analysisDetailUrl(params.locale, params.id);
    return {
      title: 'Analysis temporarily unavailable | HashSpring',
      alternates: { canonical: canonicalUrl },
      robots: NOINDEX_ROBOTS,
    };
  }

  const article = lookup.article;
  const localizedArticle = await localizedDetail(article, locale);
  const seoTitle = localizedArticle.title + ' | HashSpring';
  const rawDesc = cleanExcerpt(localizedArticle.excerpt || '') || localizedArticle.title;
  const seoDesc = rawDesc.length > 155 ? rawDesc.slice(0, 155) + '…' : rawDesc;
  const { contentLocale, editions } = localizedArticle;
  const canonicalUrl = analysisDetailUrl(locale, article.slug);
  const ogImage = socialImage('analysis', locale, localizedArticle.title, article.cover_image);

  return {
    title: seoTitle,
    description: seoDesc,
    keywords: localizedArticle.tags?.join(', ') || undefined,
    alternates: {
      canonical: canonicalUrl,
      languages: contentLocale === locale ? editionLinks(article.slug, editions) : undefined,
    },
    openGraph: {
      title: localizedArticle.title,
      description: seoDesc,
      type: 'article',
      url: canonicalUrl,
      siteName: 'HashSpring',
      locale: contentLocale === 'zh' ? 'zh_CN' : contentLocale === 'fil' ? 'fil_PH' : 'en_US',
      publishedTime: article.published_at,
      authors: [displayAuthorName(article.author) || 'HashSpring Research'],
      section: 'Analysis',
      tags: localizedArticle.tags || [],
      images: [{ url: ogImage, width: 1200, height: 630, alt: localizedArticle.title }],
    },
    twitter: {
      card: 'summary_large_image',
      site: X_ACCOUNT,
      title: localizedArticle.title,
      description: seoDesc,
      images: [{ url: ogImage, alt: localizedArticle.title }],
    },
    robots: {
      // Preserve the requested URL while translations are reviewed. Never index a pending shell.
      index: !localizedArticle.englishPending,
      follow: true,
      'max-snippet': -1,
      'max-image-preview': 'large' as const,
      'max-video-preview': -1,
    },
  };
}

export default async function AnalysisDetailPage({ params }: { params: { locale: string; id: string } }) {
  const locale = params.locale as Locale;
  const [dict, lookup] = await Promise.all([getDictionary(locale), lookupArticle(params.id)]);
  const isEn = locale === 'en' || locale === 'fil';

  if (lookup.status === 'missing') notFound();
  if (lookup.status === 'unavailable') {
    noStore();
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-3xl font-semibold tracking-tight">
          {locale === 'zh' ? '分析文章暂时无法加载' : 'Analysis is temporarily unavailable'}
        </h1>
        <p className="mt-4 text-[var(--text-secondary)]">
          {locale === 'zh'
            ? '内容源暂时不可用，请稍后重试。此页面不会因为临时故障而被标记为不存在。'
            : 'The content source is temporarily unavailable. Please try again shortly.'}
        </p>
      </div>
    );
  }
  const article = lookup.article;

  const localizedArticle = await localizedDetail(article, locale);
  if (headers().get('user-agent') !== 'HashSpring-ReaderCheck/1.0') incrementViews(localizedArticle.id);

  const related = fetchRelatedArticleRows(article, locale, 4)
    .then(rows => localizeArticleList(rows, locale)).catch(() => []);
  const { contentLocale, editions, englishPending, isAiTranslated, translatedContent } = localizedArticle;
  const originalInEnglish = contentLocale === 'en' && locale !== 'en';
  const bio = authorBio(localizedArticle.author, locale);
  const deck = cleanExcerpt(localizedArticle.excerpt || '');
  const archiveOnly = Boolean(deck && !localizedArticle.englishPending &&
    !localizedArticle.content?.trim() && !localizedArticle.content_html?.trim() && !translatedContent);
  const sourceUrl = archiveOnly ? publicSource(localizedArticle.source_url) : undefined;
  const readTime = getReadTime(localizedArticle);
  const coverImage = resolveCoverImage(localizedArticle.slug, localizedArticle.cover_image, locale);
  const topic = articleTopicLabel(localizedArticle.title, locale);
  const pageUrl = analysisDetailUrl(locale, localizedArticle.slug);
  const pendingText = locale === 'fil'
    ? 'Inihahanda pa ang salin sa Filipino.'
    : 'The English version of this analysis is being prepared. Please check back shortly.';
  const bodyHtml = englishPending ? `<p>${pendingText}</p>` : prepareArticleBodyHtml({
    slug: localizedArticle.slug,
    locale: contentLocale || locale,
    author: localizedArticle.author,
    excerpt: deck,
    contentHtml: localizedArticle.content_html ? sanitizeContentHtml(localizedArticle.content_html) : '',
    content: localizedArticle.content,
    translatedContent,
    isAiTranslated,
  });

  return (
    <div className="bg-[#f6f8fb]">
      {editions.includes(locale) && !archiveOnly && <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'NewsArticle',
            headline: localizedArticle.title,
            description: cleanExcerpt(localizedArticle.excerpt || '') || localizedArticle.excerpt,
            datePublished: localizedArticle.published_at,
            dateModified: localizedArticle.editorial_updated_at || localizedArticle.published_at,
            author: {
              '@type': 'Organization',
              name: displayAuthorName(localizedArticle.author) || 'HashSpring Research',
              url: authorUrl(locale, localizedArticle.author || '') || 'https://www.hashspring.com',
            },
            publisher: {
              '@type': 'Organization',
              name: 'HashSpring',
              url: 'https://www.hashspring.com',
              logo: { '@type': 'ImageObject', url: 'https://www.hashspring.com/logo.png', width: 600, height: 60 },
            },
            mainEntityOfPage: {
              '@type': 'WebPage',
              '@id': `https://www.hashspring.com/${locale}/analysis/${localizedArticle.slug}`,
            },
            url: `https://www.hashspring.com/${locale}/analysis/${localizedArticle.slug}`,
            inLanguage: locale,
            articleSection: 'Crypto Analysis',
            wordCount: localizedArticle.char_count || undefined,
            image: { '@type': 'ImageObject', url: socialImage('analysis', locale, localizedArticle.title, localizedArticle.cover_image) },
            keywords: (localizedArticle.tags || []).join(', '),
            isAccessibleForFree: true,
          }).replace(/</g, '\\u003c'),
        }}
      />}

      <div className="mx-auto max-w-[1200px] px-5 pt-4">
        <nav className="flex items-center gap-2 text-sm text-gray-400">
          <Link href={`/${locale}`} className="text-gray-400 no-underline hover:text-gray-600">
            {isEn ? 'Home' : '首页'}
          </Link>
          <span>/</span>
          <Link prefetch={false} href={`/${locale}/analysis`} className="text-[#0066FF] no-underline hover:underline">
            {isEn ? 'Analysis' : '分析'}
          </Link>
          <span>/</span>
          <span className="text-[#0066FF]">{topic}</span>
        </nav>
      </div>

      <div className="mx-auto grid max-w-[1200px] grid-cols-1 gap-6 px-5 py-6 lg:grid-cols-[1fr_340px] lg:gap-10">
        <article data-hs-story={localizedArticle.slug} data-hs-pending={localizedArticle.englishPending || undefined}>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <span className="rounded bg-red-500 px-3 py-1 text-[11px] font-extrabold text-white">
              {isEn ? 'ANALYSIS' : '分析'}
            </span>
            <span className="text-sm font-medium text-[#0066FF]">{topic}</span>
            <span className="text-sm text-gray-400">{formatDate(localizedArticle.published_at, locale)}</span>
          </div>

          {originalInEnglish && (
            <p className="mb-4 rounded-lg bg-blue-50 p-3 text-sm text-slate-700">
              {locale === 'zh' ? '中文譯本尚未完成，以下顯示英文原文。' : 'Wala pang salin sa Filipino. Ang nasa ibaba ay ang bersiyon sa Ingles. '}
              <Link prefetch={false} className="text-blue-700 underline" href={pageUrl} hrefLang="en">
                {locale === 'zh' ? '閱讀英文版' : 'Basahin sa Ingles'}
              </Link>
            </p>
          )}
          <h1 lang={contentLocale} className="mb-5 max-w-[760px] text-2xl font-extrabold leading-snug tracking-tight text-slate-950 sm:text-3xl">
            {localizedArticle.title}
          </h1>

          {!englishPending && <div className="mb-5 overflow-hidden rounded-lg">
            <img src={coverImage} alt={localizedArticle.title} className="block h-auto w-full" />
          </div>}

          <div className="mb-6 flex max-w-[760px] flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#2563eb] text-sm font-extrabold text-white">
                {authorInitial(localizedArticle.author || '')}
              </div>
              <div>
                <AuthorLink
                  author={localizedArticle.author}
                  locale={locale}
                  fallback={isEn ? 'HashSpring Desk' : 'HashSpring 编辑部'}
                  className="text-sm font-bold text-slate-950 no-underline"
                />
                {bio && <p className="text-xs text-slate-600">{bio}</p>}
                <div className="text-xs text-gray-400">
                  {isEn ? `${readTime} min read` : `${readTime} 分钟阅读`}
                </div>
              </div>
            </div>
            <OptionalPanel name="ArticleShareButtons"><ArticleShareButtons title={localizedArticle.title} url={pageUrl} locale={locale} /></OptionalPanel>
          </div>

          {deck ? (
            <div data-hs-summary={archiveOnly || undefined} className="mb-4 rounded-xl border border-gray-200 bg-slate-100 px-4 py-4 text-[15px] leading-7 text-slate-700">
              <b className="mb-1.5 block text-[13px] text-slate-500">{archiveOnly ? archiveLabels[locale][0] : isEn ? 'Summary' : '摘要'}</b>
              <div lang={contentLocale}>{deck}</div>
              {sourceUrl && (
                <a className="mt-2 inline-block text-blue-700 underline" href={sourceUrl} rel="noopener noreferrer">
                  {archiveLabels[locale][1]}
                </a>
              )}
            </div>
          ) : null}

          <div className="mb-5 flex flex-wrap gap-4 text-[13px]">
            <Link prefetch={false} href={`/${locale}/analysis`} className="text-[#2563eb] no-underline hover:underline">
              {isEn ? 'More analysis →' : '更多分析 →'}
            </Link>
            <Link prefetch={false} href={`/${locale}/analysis`} className="text-[#2563eb] no-underline hover:underline">
              {isEn ? 'All analysis →' : '全部分析 →'}
            </Link>
            <Link href={`/${locale}/market`} className="text-[#2563eb] no-underline hover:underline">
              {isEn ? 'Market →' : '行情 →'}
            </Link>
          </div>

          {englishPending && editions.includes('zh') && (
            <Link prefetch={false} href={`/zh/analysis/${encodeURIComponent(article.slug)}`} hrefLang="zh"
              className="mb-4 inline-block text-[#0066FF] underline">
              {locale === 'fil' ? 'Basahin ang orihinal sa Tsino' : 'Read the original in Chinese'}
            </Link>
          )}

          {isAiTranslated && (
            <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              This English version is AI translated from the original Chinese article and has been published alongside the archive entry.
            </div>
          )}

          <div
            lang={contentLocale}
            className="article-body max-w-[760px] text-[16px] leading-[1.85] text-slate-800"
            dangerouslySetInnerHTML={{ __html: balanceArchiveFragment(bodyHtml) }}
          />

          {Array.isArray(localizedArticle.tags) && localizedArticle.tags.length > 0 && (
            <div className="mt-6 flex flex-wrap gap-2">
              {localizedArticle.tags.map((tag) => (
                <span key={tag} className="rounded-full bg-indigo-50 px-3 py-1 text-xs text-indigo-800">
                  #{tag}
                </span>
              ))}
            </div>
          )}

          <OptionalPanel name="BottomRelated"><Suspense fallback={null}><BottomRelated rows={related} locale={locale} /></Suspense></OptionalPanel>
        </article>

        <aside className="flex flex-col gap-4">
          <OptionalPanel name="SidebarRelated"><Suspense fallback={null}><SidebarRelated rows={related} locale={locale} /></Suspense></OptionalPanel>
          <OptionalPanel name="MarketWidget"><MarketWidget dict={dict} /></OptionalPanel>
          <OptionalPanel name="MarketHeatmap"><MarketHeatmap locale={locale} /></OptionalPanel>
          <DailyLinks locale={locale} />
        </aside>
      </div>
    </div>
  );
}

async function SidebarRelated({ rows, locale }: { rows: Promise<Article[]>; locale: Locale }) {
  const sidebarRelated = (await rows).slice(0, 2);
  if (!sidebarRelated.length) return null;
  const isEn = locale !== 'zh';
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4">
      <h3 className="mb-2 text-base font-bold">{isEn ? 'Related analysis' : '相关分析'}</h3>
      {sidebarRelated.map((relatedArticle) => (
        <Link
          prefetch={false}
          key={relatedArticle.id}
          href={`/${locale}/analysis/${relatedArticle.slug}`}
          className="block border-t border-slate-100 py-2.5 no-underline first:border-t-0 first:pt-0"
        >
          <b className="block text-sm leading-[1.45] text-slate-950">{relatedArticle.title}</b>
          <small className="text-xs text-slate-400">
            {displayAuthorName(relatedArticle.author)} · {formatDate(relatedArticle.published_at, locale)}
          </small>
        </Link>
      ))}
    </div>
  );
}

async function BottomRelated({ rows, locale }: { rows: Promise<Article[]>; locale: Locale }) {
  const bottomRelated = (await rows).slice(0, 4);
  if (!bottomRelated.length) return null;
  const isEn = locale !== 'zh';
  return (
    <section className="mt-10">
      <h2 className="border-b-2 border-slate-950 pb-2 text-xl font-extrabold">
        {isEn ? 'Related analysis' : '相关分析'}
      </h2>
      <div className="mt-3 space-y-3">
        {bottomRelated.map((relatedArticle) => (
          <Link
            prefetch={false}
            key={relatedArticle.id}
            href={`/${locale}/analysis/${relatedArticle.slug}`}
            className="block rounded-xl border border-gray-200 bg-white px-4 py-3.5 no-underline"
          >
            <span className="rounded-full bg-[#e8f1ff] px-2 py-0.5 text-xs text-[#2563eb]">
              {isEn ? 'Analysis' : '分析'}
            </span>
            <b className="mt-1.5 block text-slate-950">{relatedArticle.title}</b>
            <p className="mt-1 text-[13px] text-slate-500">{displayAuthorName(relatedArticle.author)}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}
