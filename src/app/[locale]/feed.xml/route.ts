/**
 * HashSpring RSS 2.0 Feed
 *
 * GET /en/feed.xml  — English crypto news feed
 * GET /zh/feed.xml  — Chinese crypto news feed
 * GET /fil/feed.xml — Filipino crypto news feed
 *
 * Includes both flash news AND analysis articles, sorted by date.
 *
 * Features:
 * - Direct Supabase query (no self-fetch issues on Vercel)
 * - Real pubDate per item from database
 * - CDATA-wrapped titles/descriptions for safe XML
 * - atom:link self-reference for feed readers
 * - Unique guid per item via content_hash or slug
 * - 50 most recent items (flash + articles combined), 2-minute cache
 * - dc:creator for author attribution (Google News requirement)
 */

import { fetchAnalysisList } from '@/lib/server/articles';
import { fetchFlashList } from '@/lib/server/flash-content';
import { supabaseSelect } from '@/lib/server/supabase';
import { SITE_URL, flashDetailUrl, generateSeoSlug } from '@/lib/seo';
import { displayAuthorName, stripContributorPrefixFromText } from '@/lib/authors';
import { publicExcerptForLocale, publicTitleForLocale, usablePublicText } from '@/lib/article-english';

export const revalidate = 120;

const SITE = SITE_URL;

interface FlashRow {
  type: 'flash';
  content_hash: string;
  title: string;
  title_en: string;
  title_zh: string;
  title_fil: string | null;
  description: string;
  description_en?:string; description_zh?:string; description_fil?:string;
  body_en: string | null;
  body_zh: string | null;
  body_fil: string | null;
  link: string;
  source: string;
  category: string;
  level: string;
  pub_date: string;
}

interface ArticleRow {
  type: 'article';
  slug: string;
  title: string;
  title_en: string | null;
  title_fil: string | null;
  excerpt: string;
  excerpt_en: string | null;
  excerpt_fil: string | null;
  category: string;
  author: string;
  source: string;
  published_at: string;
}

type FeedItem = {
  title: string;
  description: string;
  link: string;
  guid: string;
  pubDate: string;
  category: string;
  source: string;
  author: string;
  itemType: 'flash' | 'article';
};

export async function GET(
  _request: Request,
  { params }: { params: { locale: string } }
) {
  const locale = params.locale === 'zh' ? 'zh' : params.locale === 'fil' ? 'fil' : 'en';
  const isEn = locale === 'en';
  const isFil = locale === 'fil';

  const feedItems: FeedItem[] = [];

  const flashResult = await supabaseSelect<FlashRow[]>(
    'flash_news?select=content_hash,title,title_en,title_zh,title_fil,description,description_en,description_zh,description_fil,body_en,body_zh,body_fil,link,source,category,level,pub_date&order=pub_date.desc&limit=30',
    { revalidate: 120 },
  );

  if (flashResult.ok && Array.isArray(flashResult.data) && flashResult.data.length > 0) {
    for (const row of flashResult.data) {
      const itemTitle = isEn
        ? usablePublicText(row.title_en, 'en') || usablePublicText(row.title, 'en')
        : isFil
          ? usablePublicText(row.title_fil, 'fil') || usablePublicText(row.title_en, 'fil') || usablePublicText(row.title, 'fil')
          : row.title_zh || row.title;
      const itemDesc = (isEn ? row.body_en : isFil ? (row.body_fil || row.body_en) : row.body_zh)
        || (isEn?row.description_en:isFil?row.description_fil:row.description_zh)
        || (locale === 'zh' ? row.description : '')
        || '';
      const seoSlug = generateSeoSlug(row.title_en || row.title || '', row.content_hash || '');
      const detailUrl = flashDetailUrl(locale, seoSlug);

      feedItems.push({
        title: itemTitle || 'Untitled',
        description: (itemDesc || '').slice(0, 500),
        link: detailUrl,
        guid: detailUrl,
        pubDate: row.pub_date || '',
        category: row.category || 'Crypto',
        source: row.source || 'HashSpring',
        author: 'HashSpring',
        itemType: 'flash',
      });
    }
  } else {
    const fallback = await fetchFlashList(locale, 30);
    for (const item of fallback.items) {
      const detailUrl = flashDetailUrl(locale, item.id);
      feedItems.push({
        title: item.title || 'Untitled',
        description: (item.body || item.description || '').slice(0, 500),
        link: detailUrl,
        guid: detailUrl,
        pubDate: item.publishedAt || '',
        category: item.category || 'Crypto',
        source: item.source || 'HashSpring',
        author: 'HashSpring',
        itemType: 'flash',
      });
    }
  }

  const articleResult = await fetchAnalysisList(20, 0, 'latest');
  for (const row of articleResult.articles) {
    const itemTitle = publicTitleForLocale(row, locale);
    const itemDesc = publicExcerptForLocale(row, locale);
    const articleUrl = `${SITE}/${locale}/analysis/${row.slug}`;

    feedItems.push({
      title: itemTitle || 'Untitled',
      description: stripContributorPrefixFromText(itemDesc || '').slice(0, 500),
      link: articleUrl,
      guid: articleUrl,
      pubDate: row.published_at || '',
      category: row.category || 'analysis',
      source: row.source === 'tuoniaox'
        ? (isEn ? 'Tuoniaox Archive' : isFil ? 'Tuoniaox Archive' : '鸵鸟区块链存档')
        : 'HashSpring',
      author: displayAuthorName(row.author) || 'HashSpring Desk',
      itemType: 'article',
    });
  }

  // ── 3. Sort by date (newest first) and limit to 50 ─────
  feedItems.sort((a, b) => {
    const da = a.pubDate ? new Date(a.pubDate).getTime() : 0;
    const db = b.pubDate ? new Date(b.pubDate).getTime() : 0;
    return db - da;
  });
  const items = feedItems.slice(0, 50);

  // ── Channel info ────────────────────────────────────────
  const channelTitle = isEn
    ? 'HashSpring — Crypto News & Analysis'
    : isFil
      ? 'HashSpring — Crypto Balita at Pagsusuri'
      : 'HashSpring — 加密货币快讯与深度分析';
  const channelDesc = isEn
    ? 'Real-time cryptocurrency news, in-depth analysis, and market intelligence from HashSpring.'
    : isFil
      ? 'Real-time na balita, malalimang pagsusuri, at market intelligence mula sa HashSpring.'
      : 'HashSpring 即时加密货币快讯、深度分析与市场情报。';
  const feedUrl = `${SITE}/${locale}/feed.xml`;
  const lastBuild = items.length
    ? new Date(items[0].pubDate || Date.now()).toUTCString()
    : new Date().toUTCString();

  // ── Build items XML ─────────────────────────────────────
  const itemsXml = items
    .map((item) => {
      const pubDate = item.pubDate
        ? new Date(item.pubDate).toUTCString()
        : '';

      return `    <item>
      <title><![CDATA[${item.title}]]></title>
      <link>${esc(item.link)}</link>
      <description><![CDATA[${item.description}]]></description>
      <guid isPermaLink="${item.itemType === 'article' ? 'true' : 'false'}">${esc(item.guid)}</guid>${
        pubDate ? `\n      <pubDate>${pubDate}</pubDate>` : ''
      }${
        item.category
          ? `\n      <category>${esc(item.category)}</category>`
          : ''
      }
      <dc:creator>${esc(item.author)}</dc:creator>
      <source url="${feedUrl}">${esc(item.source)}</source>
    </item>`;
    })
    .join('\n');

  // ── Full RSS document ───────────────────────────────────
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"
  xmlns:atom="http://www.w3.org/2005/Atom"
  xmlns:dc="http://purl.org/dc/elements/1.1/"
  xmlns:content="http://purl.org/rss/1.0/modules/content/">
  <channel>
    <title>${esc(channelTitle)}</title>
    <link>${SITE}/${locale}</link>
    <description>${esc(channelDesc)}</description>
    <language>${isEn ? 'en' : isFil ? 'fil' : 'zh-CN'}</language>
    <lastBuildDate>${lastBuild}</lastBuildDate>
    <ttl>5</ttl>
    <generator>HashSpring RSS</generator>
    <copyright>© 2026 HashSpring Global. All rights reserved.</copyright>
    <managingEditor>hello@hashspring.com (HashSpring)</managingEditor>
    <webMaster>hello@hashspring.com (HashSpring)</webMaster>
    <atom:link href="${feedUrl}" rel="self" type="application/rss+xml"/>
    <image>
      <url>${SITE}/icon.png</url>
      <title>${esc(channelTitle)}</title>
      <link>${SITE}/${locale}</link>
    </image>
${itemsXml}
  </channel>
</rss>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=300',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
