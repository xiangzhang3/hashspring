import { NextResponse } from 'next/server';
import { fetchFlashList } from '@/lib/server/flash-content';
import { supabaseSelect } from '@/lib/server/supabase';
import { unavailableResponse } from '@/lib/server/unavailable';
import { SITE_LOCALES, escapeXml, flashDetailUrl, generateSeoSlug } from '@/lib/seo';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const TWO_DAYS_MS = 2 * 24 * 60 * 60 * 1000;

type NewsItem = {
  id: string;
  title: string;
  category: string;
  time: string;
};

function alternateLinks(slug: string, currentLang: string): string {
  return SITE_LOCALES.filter((lang) => lang !== currentLang)
    .map(
      (lang) =>
        `<xhtml:link rel="alternate" hreflang="${lang}" href="${escapeXml(flashDetailUrl(lang, slug))}" />`,
    )
    .join('\n    ');
}

export async function GET() {
  const cutoff = new Date(Date.now() - TWO_DAYS_MS).toISOString();
  let flashItems: NewsItem[] = [];
  let sourceUnavailable = false;

  const result = await supabaseSelect<Array<{
    content_hash: string;
    title: string;
    title_en: string;
    category: string;
    pub_date: string;
  }>>(
    `flash_news?select=content_hash,title,title_en,category,pub_date&order=pub_date.desc&limit=500&pub_date=gte.${encodeURIComponent(cutoff)}`,
    { revalidate: 300 },
  );

  if (result.ok && Array.isArray(result.data) && result.data.length > 0) {
    flashItems = result.data.map((row) => ({
      id: generateSeoSlug(row.title_en || row.title || '', row.content_hash || ''),
      title: row.title_en || row.title || '',
      category: row.category || 'Crypto',
      time: row.pub_date || new Date().toISOString(),
    }));
  } else if (!result.ok) {
    sourceUnavailable = true;
  }

  if (flashItems.length === 0) {
    const fallback = await fetchFlashList('en', 50);
    if (fallback.items.length > 0) {
      flashItems = fallback.items.map((item) => ({
        id: item.id,
        title: item.title,
        category: item.category || 'Crypto',
        time: new Date().toISOString(),
      }));
      sourceUnavailable = false;
    } else if (fallback.unavailable) {
      sourceUnavailable = true;
    }
  }

  if (flashItems.length === 0 && sourceUnavailable) {
    return unavailableResponse('news-sitemap');
  }

  const entries = flashItems.flatMap((item) => {
    const pubDate = item.time ? new Date(item.time).toISOString() : new Date().toISOString();
    return SITE_LOCALES.map((lang) => ({
      loc: flashDetailUrl(lang, item.id),
      lang,
      slug: item.id,
      title: item.title,
      pubDate,
      keywords: `${item.category}, crypto, blockchain`,
    }));
  });

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:news="http://www.google.com/schemas/sitemap-news/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entries.map((e) => `  <url>
    <loc>${escapeXml(e.loc)}</loc>
    ${alternateLinks(e.slug, e.lang)}
    <news:news>
      <news:publication>
        <news:name>HashSpring</news:name>
        <news:language>${e.lang}</news:language>
      </news:publication>
      <news:publication_date>${e.pubDate}</news:publication_date>
      <news:title>${escapeXml(e.title)}</news:title>
      <news:keywords>${escapeXml(e.keywords)}</news:keywords>
    </news:news>
  </url>`).join('\n')}
</urlset>`;

  return new NextResponse(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
    },
  });
}
