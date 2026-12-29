import { unstable_noStore as noStore } from 'next/cache';
import type { MetadataRoute } from 'next';
import { fetchArticleSitemapRows } from '@/lib/server/articles';
import { fetchAuthorDirectory } from '@/lib/server/authors';
import { fetchFlashSitemapRows } from '@/lib/server/flash-content';
import { analysisDetailUrl, generateSeoSlug } from '@/lib/seo';

const BASE_URL = 'https://www.hashspring.com';
const LOCALES = ['en', 'zh', 'fil'];

/**
 * Sitemap index — splits into 4 sitemaps:
 *   /sitemap/0.xml  →  static + category pages (~80 URLs)
 *   /sitemap/1.xml  →  analysis articles (~3000 URLs per 1000 articles × 3 locales)
 *   /sitemap/2.xml  →  flash news batch 1 (first 500 × 3 = 1500 URLs)
 *   /sitemap/3.xml  →  flash news batch 2 (next 500 × 3 = 1500 URLs)
 *
 * Google recommends max 50,000 URLs / 50MB per sitemap.
 */
export async function generateSitemaps() {
  // 0 = static, 1 = articles, 2 = flash batch 1, 3 = flash batch 2
  return [{ id: 0 }, { id: 1 }, { id: 2 }, { id: 3 }];
}

function localized(path: string, lastModified: Date, changeFrequency: MetadataRoute.Sitemap[0]['changeFrequency'], priority: number): MetadataRoute.Sitemap {
  return LOCALES.map((locale) => ({
    url: `${BASE_URL}/${locale}${path}`,
    lastModified,
    changeFrequency,
    priority,
    alternates: {
      languages: {
        en: `${BASE_URL}/en${path}`,
        zh: `${BASE_URL}/zh${path}`,
        fil: `${BASE_URL}/fil${path}`,
      },
    },
  }));
}

export default async function sitemap({ id }: { id: number }): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  // ── Sitemap 0: Static + Category pages ──
  if (id === 0) {
    const pages: MetadataRoute.Sitemap = [];

    const staticPages = [
      { path: '', priority: 1.0, freq: 'always' as const },
      { path: '/flashnews', priority: 0.9, freq: 'always' as const },
      { path: '/market', priority: 0.9, freq: 'hourly' as const },
      { path: '/trending', priority: 0.85, freq: 'hourly' as const },
      { path: '/analysis', priority: 0.8, freq: 'daily' as const },
      { path: '/about', priority: 0.5, freq: 'monthly' as const },
      { path: '/search', priority: 0.4, freq: 'weekly' as const },
    ];

    for (const page of staticPages) {
      pages.push(...localized(page.path, now, page.freq, page.priority));
    }

    const categories = [
      'bitcoin', 'ethereum', 'defi', 'nft', 'regulation', 'exchange',
      'solana', 'stablecoin', 'ai', 'l2', 'meme', 'rwa', 'gaming', 'policy',
    ];
    for (const slug of categories) {
      pages.push(...localized(`/category/${slug}`, now, 'daily', 0.6));
    }

    const { authors } = await fetchAuthorDirectory();
    for (const author of authors) {
      const lastModified = author.latestPublishedAt ? new Date(author.latestPublishedAt) : now;
      pages.push(...localized(`/author/${author.slug}`, lastModified, 'weekly', 0.55));
    }

    return pages;
  }

  // ── Sitemap 1: Analysis articles ──
  if (id === 1) {
    // Metadata routes otherwise freeze the set of available languages at build time.
    noStore();
    const { rows, unavailable } = await fetchArticleSitemapRows(2000);
    if (unavailable) throw new Error('Article sitemap is temporarily unavailable');
    const pages: MetadataRoute.Sitemap = [];
    for (const row of rows) {
      const languages = Object.fromEntries(row.editions.map(lang => [lang, analysisDetailUrl(lang, row.slug)]));
      for (const lang of row.editions) {
        pages.push({
          url: languages[lang], alternates: { languages },
          lastModified: new Date(row.editorial_updated_at || row.published_at),
          changeFrequency: 'weekly', priority: 0.75,
        });
      }
    }
    return pages;
  }

  // ── Sitemap 2: Flash news (batch 1, first 500) ──
  if (id === 2) {
    const rows = await fetchFlashSitemapRows(500, 0);
    const pages: MetadataRoute.Sitemap = [];
    for (const row of rows) {
      const slug = generateSeoSlug(row.title_en || row.title || '', row.content_hash || '');
      const pubDate = row.pub_date ? new Date(row.pub_date) : now;
      pages.push(...localized(`/flash/${slug}`, pubDate, 'weekly', 0.7));
    }
    return pages;
  }

  // ── Sitemap 3: Flash news (batch 2, 500-1000) ──
  if (id === 3) {
    const rows = await fetchFlashSitemapRows(500, 500);
    const pages: MetadataRoute.Sitemap = [];
    for (const row of rows) {
      const slug = generateSeoSlug(row.title_en || row.title || '', row.content_hash || '');
      const pubDate = row.pub_date ? new Date(row.pub_date) : now;
      pages.push(...localized(`/flash/${slug}`, pubDate, 'weekly', 0.7));
    }
    return pages;
  }

  return [];
}
