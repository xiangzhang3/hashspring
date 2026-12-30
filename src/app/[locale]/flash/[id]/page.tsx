import { getDictionary } from '@/lib/i18n';
import type { Locale } from '@/lib/i18n';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { headers } from 'next/headers';
import { cache } from 'react';
import FlashDetailClient from './FlashDetailClient';
import { fetchFlashBySlug } from '@/lib/server/flash-content';
import { unstable_noStore as noStore } from 'next/cache';
import { flashDetailUrl } from '@/lib/seo';

// Run the article read near the Supabase primary (ap-southeast-2).
export const preferredRegion = 'syd1';
export const revalidate = 60;

const getFlashLookup = cache(async (id: string, locale: string) => fetchFlashBySlug(id, locale));

export async function generateMetadata({ params }: { params: { locale: string; id: string } }): Promise<Metadata> {
  const locale = params.locale as Locale;
  const lookup = await getFlashLookup(params.id, locale);
  if (lookup.status === 'missing') notFound();

  const article = lookup.status === 'ok' ? lookup.item : null;
  const slugTitle = params.id.replace(/-[a-z0-9]{4,10}$/, '').replace(/-/g, ' ');
  const title = article?.title || slugTitle || 'Flash News';
  const rawDesc = article?.description || article?.body || '';
  const cleanDesc = rawDesc.replace(/\{[\s]*"@context"[\s\S]*?\}(?:\s*\})*\s*/g, '').replace(/<[^>]+>/g, '').trim().slice(0, 160);
  const description = (cleanDesc.length > 20 ? cleanDesc : null) || `Latest crypto flash news: ${title}`;
  const canonicalSlug = article?.id || params.id;
  const pageUrl = flashDetailUrl(locale, canonicalSlug);
  const category = article?.category || 'Crypto';
  const source = article?.source || 'HashSpring';
  // Per-article share image (same generator analysis pages use) instead of the shared brand image.
  const ogImage = `https://www.hashspring.com/api/og?title=${encodeURIComponent(title)}&type=flash`;

  return {
    title: title + ' | HashSpring',
    description,
    keywords: [category, 'crypto', 'blockchain', 'news', source].filter(Boolean),
    alternates: {
      canonical: pageUrl,
      languages: {
        'x-default': flashDetailUrl('en',canonicalSlug),
        en: `/en/flash/${canonicalSlug}`,
        zh: `/zh/flash/${canonicalSlug}`,
        fil: `/fil/flash/${canonicalSlug}`,
      } as Record<string, string>,
    },
    openGraph: {
      title,
      description,
      type: 'article',
      url: pageUrl,
      siteName: 'HashSpring',
      section: category,
      tags: [category, 'crypto', 'blockchain'],
      images: [{ url: ogImage, width: 1200, height: 630, alt: title }],
      locale: locale === 'zh' ? 'zh_TW' : locale === 'fil' ? 'fil_PH' : 'en_US',
    },
    twitter: {
      card: 'summary_large_image',
      site: '@hashspring',
      title,
      description,
      images: [ogImage],
    },
    robots: {
      index: true,
      follow: true,
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  };
}

function ArticleJsonLd({ title, description, url, datePublished, category, source }: {
  title: string; description: string; url: string;
  datePublished?: string; category: string; source: string;
}) {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: title,
    articleBody: description,
    description: description.slice(0,250),
    url,
    datePublished,
    dateModified: datePublished,
    author: { '@type': 'Organization', name: 'HashSpring', url: 'https://www.hashspring.com' },
    publisher: {
      '@type': 'Organization',
      name: 'HashSpring',
      url: 'https://www.hashspring.com',
      logo: { '@type': 'ImageObject', url: 'https://www.hashspring.com/logo.png' },
    },
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    articleSection: category,
    keywords: [category, 'crypto', 'blockchain', source].filter(Boolean).join(', '),
    inLanguage: url.includes('/zh/') ? 'zh-TW' : url.includes('/fil/') ? 'fil' : 'en',
    isAccessibleForFree: true,
    creditText: `Source: ${source}`,
  };

  return (
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g,'\\u003c') }} />
  );
}

function BreadcrumbJsonLd({ locale, title }: { locale: string; title: string }) {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `https://www.hashspring.com/${locale}` },
      {
        '@type': 'ListItem',
        position: 2,
        name: locale === 'zh' ? '快訊' : locale === 'fil' ? 'Flash Balita' : 'Flash News',
        item: `https://www.hashspring.com/${locale}/flashnews`,
      },
      { '@type': 'ListItem', position: 3, name: title },
    ],
  };

  return (
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g,'\\u003c') }} />
  );
}

export default async function FlashDetailPage({ params }: { params: { locale: string; id: string } }) {
  const locale = params.locale as Locale;
  const [dict, lookup] = await Promise.all([getDictionary(locale), getFlashLookup(params.id, locale)]);

  if (headers().get('x-hs-flash-probe') === 'unavailable' || lookup.status === 'unavailable') {
    console.warn('[flash-read-result]', JSON.stringify({
      locale, slug: params.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(-100),
      status: lookup.status, source: lookup.status === 'ok' ? lookup.source : undefined,
      bodyLength: lookup.status === 'ok' ? (lookup.item.body || lookup.item.description || '').length : 0,
    }));
  }
  if (lookup.status === 'missing') {
    notFound();
  }

  if (lookup.status === 'unavailable') {
    noStore();
    return (
      <div className="max-w-[800px] mx-auto px-5 py-16">
        <h1 className="text-2xl font-bold mb-4">
          {locale === 'zh' ? '快讯暂时无法加载' : 'Flash news is temporarily unavailable'}
        </h1>
        <p className="text-gray-500">
          {locale === 'zh'
            ? '内容源暂时不可用，请稍后重试。此页面不会因为临时故障而被标记为不存在。'
            : 'The content source is temporarily unavailable. Please try again shortly.'}
        </p>
      </div>
    );
  }

  const article = lookup.item;
  const pageUrl = flashDetailUrl(locale, article.id);
  const description = article.body || article.description || '';

  return (
    <>
      <ArticleJsonLd
        title={article.title}
        description={description}
        url={pageUrl}
        datePublished={article.publishedAt}
        category={article.category}
        source={article.source || 'HashSpring'}
      />
      <BreadcrumbJsonLd locale={locale} title={article.title} />
      <FlashDetailClient
        key={locale + article.id}
        locale={locale}
        articleId={params.id}
        dict={dict}
        initialArticle={article}
      />
    </>
  );
}
