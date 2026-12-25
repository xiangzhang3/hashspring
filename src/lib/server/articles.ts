import { withPublicArticleDisplay } from '@/lib/authors';
import { detectPublishedArticleMissingEnglish } from '@/lib/server/article-translate';
import { supabaseSelect } from '@/lib/server/supabase';

export interface ArticleRecord {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  title_en?: string;
  title_fil?: string;
  excerpt_en?: string;
  excerpt_fil?: string;
  content: string;
  content_html: string;
  content_en?: string;
  content_html_en?: string;
  content_fil?: string;
  content_html_fil?: string;
  cover_image: string;
  category: string;
  author: string;
  tags: string[];
  locale: string;
  source: string;
  source_url: string;
  published_at: string;
  editorial_updated_at?:string;
  read_time: number;
  views: number;
  char_count: number;
}

export type ArticleLookup =
  | { status: 'ok'; article: ArticleRecord }
  | { status: 'missing' }
  | { status: 'unavailable' };

const DETAIL_SELECT =
  'id,slug,title,title_en,title_fil,excerpt,excerpt_en,excerpt_fil,content,content_en,content_fil,content_html,content_html_en,content_html_fil,cover_image,category,author,tags,locale,source,source_url,published_at,editorial_updated_at,read_time,views,char_count';

const LIST_SELECT =
  'id,slug,title,excerpt,title_en,title_fil,excerpt_en,excerpt_fil,cover_image,category,author,tags,published_at,read_time,views,char_count,locale,source';

export async function fetchArticleBySlug(rawSlug: string): Promise<ArticleLookup> {
  const slug = decodeURIComponent(rawSlug);
  const query =
    `articles?select=${DETAIL_SELECT}` +
    `&slug=eq.${encodeURIComponent(slug)}` +
    `&category=eq.analysis&is_published=eq.true&limit=1`;
  const result = await supabaseSelect<ArticleRecord[]>(query, { revalidate: 300 });
  if (!result.ok) return { status: 'unavailable' };
  const article = Array.isArray(result.data) ? result.data[0] : null;
  if (article) {
    detectPublishedArticleMissingEnglish(article);
    return { status: 'ok', article: withPublicArticleDisplay(article) };
  }

  // Some historical URLs used a numeric id instead of the slug.
  if (/^\d+$/.test(slug)) {
    const byId = await supabaseSelect<ArticleRecord[]>(
      `articles?select=${DETAIL_SELECT}&id=eq.${encodeURIComponent(slug)}&is_published=eq.true&limit=1`,
      { revalidate: 300 },
    );
    if (!byId.ok) return { status: 'unavailable' };
    const found = Array.isArray(byId.data) ? byId.data[0] : null;
    if (found) detectPublishedArticleMissingEnglish(found);
    return found ? { status: 'ok', article: withPublicArticleDisplay(found) } : { status: 'missing' };
  }

  return { status: 'missing' };
}

export async function fetchAnalysisList(limit = 30, offset = 0): Promise<{ articles: ArticleRecord[]; unavailable: boolean }> {
  const result = await supabaseSelect<ArticleRecord[]>(
    `articles?select=${LIST_SELECT}&category=eq.analysis&is_published=eq.true&order=published_at.desc&limit=${limit}&offset=${offset}`,
    { revalidate: 120 },
  );
  if (!result.ok) return { articles: [], unavailable: true };
  const articles = Array.isArray(result.data) ? result.data.map((article) => withPublicArticleDisplay(article)) : [];
  for (const article of articles) detectPublishedArticleMissingEnglish(article);
  return { articles, unavailable: false };
}

export async function fetchRelatedArticles(currentId: number, limit = 5): Promise<ArticleRecord[]> {
  const result = await supabaseSelect<ArticleRecord[]>(
    `articles?select=${LIST_SELECT}&id=neq.${currentId}&category=eq.analysis&is_published=eq.true&order=published_at.desc&limit=${limit}`,
    { revalidate: 300 },
  );
  if (!result.ok || !Array.isArray(result.data)) return [];
  return result.data.map((article) => withPublicArticleDisplay(article));
}

const ARTICLE_SITEMAP_TTL_MS = 60 * 60 * 1000;
let lastGoodArticleSitemap: { expires: number; rows: Array<{ slug: string; published_at: string; editorial_updated_at?: string }> } | null = null;

export async function fetchArticleSitemapRows(
  limit = 2000,
): Promise<{ rows: Array<{ slug: string; published_at: string; editorial_updated_at?: string }>; unavailable: boolean }> {
  const result = await supabaseSelect<Array<{ slug: string; published_at: string; editorial_updated_at?: string }>>(
    `articles?select=slug,published_at,editorial_updated_at&category=eq.analysis&is_published=eq.true&order=published_at.desc&limit=${limit}`,
    { revalidate: 600 },
  );
  if (result.ok && Array.isArray(result.data)) {
    const rows = result.data.filter((row) => row.slug);
    lastGoodArticleSitemap = { expires: Date.now() + ARTICLE_SITEMAP_TTL_MS, rows };
    return { rows, unavailable: false };
  }
  if (lastGoodArticleSitemap && lastGoodArticleSitemap.expires > Date.now()) {
    return { rows: lastGoodArticleSitemap.rows, unavailable: false };
  }
  return { rows: [], unavailable: true };
}

export async function probeAnalysisStore(): Promise<'ok' | 'unavailable'> {
  const result = await supabaseSelect<Array<{ id: number }>>(
    'articles?select=id&category=eq.analysis&is_published=eq.true&limit=1',
    { timeoutMs: 4000, retries: 1 },
  );
  return result.ok ? 'ok' : 'unavailable';
}
