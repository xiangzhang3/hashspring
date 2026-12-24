import { fetchArticleSitemapRows } from '@/lib/server/articles';
import { fetchFlashList, fetchFlashSitemapRows } from '@/lib/server/flash-content';
import {
  SITE_LOCALES,
  SITE_URL,
  analysisDetailUrl,
  flashDetailUrl,
  generateSeoSlug,
} from '@/lib/seo';

export type MainSitemapPage = {
  url: string;
  lastmod?: string;
  priority: string;
  changefreq: string;
};

function today(): string {
  return new Date().toISOString().split('T')[0];
}

function isoDate(value?: string): string {
  if (!value) return today();
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? today() : date.toISOString().split('T')[0];
}

export async function buildMainSitemapPages(): Promise<{
  pages: MainSitemapPage[];
  unavailable: boolean;
}> {
  const pages: MainSitemapPage[] = [];

  const staticPages = [
    { path: '', priority: '1.0', changefreq: 'hourly' },
    { path: '/daily', priority: '0.8', changefreq: 'hourly' },
    { path: '/flashnews', priority: '0.9', changefreq: 'hourly' },
    { path: '/market', priority: '0.8', changefreq: 'daily' },
    { path: '/analysis', priority: '0.8', changefreq: 'daily' },
    { path: '/about', priority: '0.5', changefreq: 'monthly' },
    { path: '/trending', priority: '0.7', changefreq: 'hourly' },
  ];

  for (const locale of SITE_LOCALES) {
    for (const page of staticPages) {
      pages.push({
        url: `${SITE_URL}/${locale}${page.path}`,
        priority: page.priority,
        changefreq: page.changefreq,
      });
    }
  }

  const categories = [
    'bitcoin', 'ethereum', 'defi', 'nft', 'solana', 'regulation',
    'exchange', 'ai', 'layer-2', 'stablecoin', 'meme',
  ];
  for (const locale of SITE_LOCALES) {
    for (const cat of categories) {
      pages.push({
        url: `${SITE_URL}/${locale}/category/${cat}`,
        priority: '0.6',
        changefreq: 'daily',
      });
    }
  }

  const flashRows = await fetchFlashSitemapRows(500, 0);
  if (flashRows.length > 0) {
    for (const row of flashRows) {
      const slug = generateSeoSlug(row.title_en || row.title || '', row.content_hash || '');
      const lastmod = isoDate(row.pub_date);
      for (const locale of SITE_LOCALES) {
        pages.push({
          url: flashDetailUrl(locale, slug),
          lastmod,
          priority: '0.7',
          changefreq: 'weekly',
        });
      }
    }
  } else {
    const fallback = await fetchFlashList('en', 50);
    for (const item of fallback.items) {
      for (const locale of SITE_LOCALES) {
        pages.push({
          url: flashDetailUrl(locale, item.id),
          priority: '0.7',
          changefreq: 'weekly',
        });
      }
    }
  }

  const articles = await fetchArticleSitemapRows(2000);
  if (articles.unavailable) {
    return { pages: [], unavailable: true };
  }
  for (const row of articles.rows) {
    const lastmod = isoDate(row.editorial_updated_at || row.published_at);
    for (const locale of SITE_LOCALES) {
      pages.push({
        url: analysisDetailUrl(locale, row.slug),
        lastmod,
        priority: '0.75',
        changefreq: 'weekly',
      });
    }
  }

  return { pages, unavailable: false };
}

export async function loadMainSitemapUrlSet(): Promise<{
  urls: Set<string>;
  unavailable: boolean;
}> {
  const built = await buildMainSitemapPages();
  if (built.unavailable) return { urls: new Set(), unavailable: true };
  return { urls: new Set(built.pages.map((page) => page.url)), unavailable: false };
}
