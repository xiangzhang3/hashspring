import { getDictionary } from '@/lib/i18n';
import type { Locale } from '@/lib/i18n';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { NextRequest } from 'next/server';
import { GET as getFlashNews } from '@/app/api/flash-news/route';
import { cache } from 'react';
import FlashDetailClient from './FlashDetailClient';

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

/* ─── Fetch article data for metadata ─── */
async function getStoredArticleData(id: string, locale: string) {
  try {
    if (!SUPABASE_URL || !SUPABASE_KEY) return null;
    // Extract the short hash from the slug (last segment after final hyphen)
    // content_hash uses base36 [a-z0-9], not just hex [a-f0-9]
    const shortHash = id.replace(/-[a-z0-9]{4,10}$/, '').length !== id.length
      ? id.match(/-([a-z0-9]{4,10})$/)?.[1] || id
      : id;

    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/flash_news?select=title_en,title_zh,description,category,source,pub_date,analysis,body_en,body_zh&content_hash=like.*${shortHash}&limit=1`,
      {
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
        },
        next: { revalidate: 60 },
      }
    );
    if (!res.ok) return null;
    const rows = await res.json();
    return rows?.[0] || null;
  } catch {
    return null;
  }
}

const getArticleData = cache(async (id: string, locale: string) => {
  const stored = await getStoredArticleData(id, locale);
  if (stored) return stored;
  const url = new URL('https://www.hashspring.com/api/flash-news');
  url.searchParams.set('slug', id);
  url.searchParams.set('locale', locale);
  const response = await getFlashNews(new NextRequest(url));
  if (!response.ok) return null;
  const item = await response.json();
  if (!item) return null;
  return {
    title_en: item.title, title_zh: item.title,
    description: item.body || item.description,
    category: item.category, source: item.source,
  };
});

/* ─── Metadata with real article data ─── */
export async function generateMetadata({ params }: { params: { locale: string; id: string } }): Promise<Metadata> {
  const locale = params.locale as Locale;
  const article = await getArticleData(params.id, locale);

  // Fallback: derive title from slug
  const slugTitle = decodeURIComponent(params.id).replace(/-[a-z0-9]{4,10}$/, '').replace(/-/g, ' ');

  const title = locale === 'zh'
    ? (article?.title_zh || slugTitle || 'Flash News')
    : (article?.title_en || slugTitle || 'Flash News');

  // 优先使用原文 description，不再使用 AI body 作为描述
  const rawDesc = article?.description || '';
  const cleanDesc = rawDesc.replace(/\{[\s]*"@context"[\s\S]*?\}(?:\s*\})*\s*/g, '').replace(/<[^>]+>/g, '').trim().slice(0, 160);
  const description = (cleanDesc.length > 20 ? cleanDesc : null)
    || `Latest crypto flash news: ${title}`;

  const publishDate = article?.pub_date || new Date().toISOString();
  const category = article?.category || 'Crypto';
  const source = article?.source || 'HashSpring';

  const pageUrl = `https://www.hashspring.com/${locale}/flash/${params.id}`;

  return {
    title: `${title} | HashSpring`,
    description,
    keywords: [category, 'crypto', 'blockchain', 'news', source].filter(Boolean),
    alternates: {
      canonical: pageUrl,
      languages: {
        en: `/en/flash/${params.id}`,
        zh: `/zh/flash/${params.id}`,
        fil: `/fil/flash/${params.id}`,
      } as Record<string, string>,
    },
    openGraph: {
      title: `${title} | HashSpring`,
      description,
      type: 'article',
      url: pageUrl,
      siteName: 'HashSpring',
      publishedTime: publishDate,
      modifiedTime: publishDate,
      section: category,
      tags: [category, 'crypto', 'blockchain'],
      images: [{ url: 'https://www.hashspring.com/og-image.png', width: 1200, height: 630, alt: title }],
      locale: locale === 'zh' ? 'zh_TW' : locale === 'fil' ? 'fil_PH' : 'en_US',
      alternateLocale: locale === 'zh' ? ['en_US', 'fil_PH'] : locale === 'fil' ? ['en_US', 'zh_TW'] : ['zh_TW', 'fil_PH'],
    },
    twitter: {
      card: 'summary',
      site: '@hashspring',
      title: `${title} | HashSpring`,
      description,
    },
    robots: {
      index: true,
      follow: true,
      'max-snippet': -1,
      'max-video-preview': -1,
    },
    other: {
      'article:published_time': publishDate,
      'article:section': category,
      'article:tag': category,
    },
  };
}

/* ─── JSON-LD Structured Data ─── */
function ArticleJsonLd({ title, description, url, datePublished, category, source }: {
  title: string; description: string; url: string;
  datePublished: string; category: string; source: string;
}) {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: title,
    description,
    url,
    datePublished,
    dateModified: datePublished,
    author: {
      '@type': 'Organization',
      name: 'HashSpring',
      url: 'https://www.hashspring.com',
    },
    publisher: {
      '@type': 'Organization',
      name: 'HashSpring',
      url: 'https://www.hashspring.com',
      logo: {
        '@type': 'ImageObject',
        url: 'https://www.hashspring.com/logo.png',
      },
    },
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': url,
    },
    articleSection: category,
    keywords: [category, 'crypto', 'blockchain', source].filter(Boolean).join(', '),
    inLanguage: url.includes('/zh/') ? 'zh-TW' : url.includes('/fil/') ? 'fil' : 'en',
    isAccessibleForFree: true,
    creditText: `Source: ${source}`,
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
}

/* ─── Breadcrumb JSON-LD ─── */
function BreadcrumbJsonLd({ locale, title }: { locale: string; title: string }) {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Home',
        item: `https://www.hashspring.com/${locale}`,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: locale === 'zh' ? '快訊' : locale === 'fil' ? 'Flash Balita' : 'Flash News',
        item: `https://www.hashspring.com/${locale}/flashnews`,
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: title,
      },
    ],
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
}

/* ─── Page Component ─── */
export default async function FlashDetailPage({ params }: { params: { locale: string; id: string } }) {
  const locale = params.locale as Locale;
  const dict = await getDictionary(locale);
  const article = await getArticleData(params.id, locale);

  // Fix: Return proper 404 instead of soft 404 when article not found
  if (!article) {
    notFound();
  }

  const slugTitle = decodeURIComponent(params.id).replace(/-[a-z0-9]{4,10}$/, '').replace(/-/g, ' ');
  const title = locale === 'zh'
    ? (article?.title_zh || slugTitle)
    : (article?.title_en || slugTitle);
  const description = article?.description || title;
  const pageUrl = `https://www.hashspring.com/${locale}/flash/${params.id}`;
  const publishDate = article?.pub_date || new Date().toISOString();
  const category = article?.category || 'Crypto';
  const source = article?.source || 'HashSpring';

  return (
    <>
      <ArticleJsonLd
        title={title}
        description={description}
        url={pageUrl}
        datePublished={publishDate}
        category={category}
        source={source}
      />
      <BreadcrumbJsonLd locale={locale} title={title} />
      <FlashDetailClient
        locale={locale}
        articleId={params.id}
        dict={dict}
      />
    </>
  );
}
