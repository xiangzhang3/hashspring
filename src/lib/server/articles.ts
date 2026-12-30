import { ARTICLE_MAP_FIELDS, mapArticleEditions, type ArticleMapRow, type MappedArticle } from '@/lib/server/article-sitemap';
import { articleEditions } from '@/lib/article-editions';
import type { Locale } from '@/lib/i18n';
import { withPublicArticleDisplay } from '@/lib/authors';
import { supabaseSelect } from '@/lib/server/supabase';

export interface ArticleRecord {
  id: number;
  is_pinned?: boolean;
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

function publicArticle(row: ArticleRecord) {
  const tags = Array.isArray(row.tags) ? row.tags.filter(tag => typeof tag === 'string') : [];
  return withPublicArticleDisplay({ ...row, tags });
}

export async function fetchArticleBySlug(rawSlug: string): Promise<ArticleLookup> {
  let slug: string;
  try { slug = decodeURIComponent(rawSlug); } catch { return { status: 'missing' }; }
  const query =
    `articles?select=${DETAIL_SELECT}` +
    `&slug=eq.${encodeURIComponent(slug)}` +
    `&category=eq.analysis&is_published=eq.true&limit=1`;
  const result = await supabaseSelect<ArticleRecord[]>(query, { revalidate: 300, timeoutMs: 3000 });
  if (!result.ok || !Array.isArray(result.data)) return { status: 'unavailable' };
  const article = result.data[0];
  if (article) return { status: 'ok', article: publicArticle(article) };

  // Some historical URLs used a numeric id instead of the slug.
  if (/^\d+$/.test(slug)) {
    const byId = await supabaseSelect<ArticleRecord[]>(
      `articles?select=${DETAIL_SELECT}&id=eq.${encodeURIComponent(slug)}&category=eq.analysis&is_published=eq.true&limit=1`,
      { revalidate: 300, timeoutMs: 3000 },
    );
    if (!byId.ok || !Array.isArray(byId.data)) return { status: 'unavailable' };
    const found = byId.data[0];
    return found ? { status: 'ok', article: publicArticle(found) } : { status: 'missing' };
  }

  return { status: 'missing' };
}

export async function fetchAnalysisList(limit = 30, offset = 0, order: 'editorial' | 'latest' = 'editorial'): Promise<{ articles: ArticleRecord[]; unavailable: boolean }> {
  // Sort before pagination so the pinned article is not repeated on a later page.
  const query = (pin: boolean) => supabaseSelect<ArticleRecord[]>(
    `articles?select=${LIST_SELECT}${pin ? ',is_pinned' : ''}&category=eq.analysis&is_published=eq.true` +
    `&order=${pin ? 'is_pinned.desc.nullslast,' : ''}published_at.desc,id.desc&limit=${limit}&offset=${offset}`,
    { revalidate: 120, timeoutMs: 3000 },
  );
  const editorial = order === 'editorial';
  let result = await query(editorial);
  // Older preview databases and a stale REST schema cache may lack the column.
  if (editorial && !result.ok && result.status === 400) result = await query(false);
  if (!result.ok || !Array.isArray(result.data)) return { articles: [], unavailable: true };
  const articles = result.data.map(publicArticle);
  return { articles, unavailable: false };
}

export async function fetchRelatedArticles(currentId: number, locale: Locale, limit = 5): Promise<ArticleRecord[]> {
  const result = await supabaseSelect<ArticleRecord[]>(
    `articles?select=${DETAIL_SELECT}&id=neq.${currentId}&category=eq.analysis&is_published=eq.true&order=published_at.desc&limit=${limit}`,
    { revalidate: 300, timeoutMs: 1500, retries: 0 },
  );
  if (!result.ok || !Array.isArray(result.data)) return [];
  return result.data
    .filter(row => row.id !== currentId && articleEditions(row).includes(locale))
    .map(publicArticle);
}

const ARTICLE_SITEMAP_TTL_MS = 60 * 60 * 1000;
let lastGoodArticleSitemap: { expires: number; rows: MappedArticle[] } | null = null;

export async function fetchArticleSitemapRows(
  limit = 2000,
): Promise<{ rows: MappedArticle[]; unavailable: boolean }> {
  const result = await supabaseSelect<ArticleMapRow[]>(
    `articles?select=${ARTICLE_MAP_FIELDS}&category=eq.analysis&is_published=eq.true&order=published_at.desc&limit=${limit}`,
    { revalidate: 600 },
  );
  const rows = result.ok && Array.isArray(result.data)
    ? await mapArticleEditions(result.data.filter(row => row.slug))
    : null;
  if (rows && (!rows.length || rows.some(row => row.editions.length))) {
    lastGoodArticleSitemap = { expires: Date.now() + ARTICLE_SITEMAP_TTL_MS, rows };
    return { rows, unavailable: false };
  }
  if (lastGoodArticleSitemap && lastGoodArticleSitemap.expires > Date.now()) {
    return { rows: lastGoodArticleSitemap.rows, unavailable: false };
  }
  return { rows: [], unavailable: true };
}

export async function analysisExists(id: string): Promise<'yes' | 'no' | 'unknown'> {
  let slug: string;
  try { slug = decodeURIComponent(id); } catch { return 'no'; }
  const result = await supabaseSelect<Array<{ slug: string }>>(
    `articles?select=slug&slug=eq.${encodeURIComponent(slug)}&category=eq.analysis&is_published=eq.true&limit=1`,
    { timeoutMs: 1500, retries: 0, revalidate: 0 },
  );
  if (!result.ok) return 'unknown';
  if (!Array.isArray(result.data)) return 'unknown';
  if (result.data.length) return 'yes';
  // Match the historical numeric ID fallback in fetchArticleBySlug.
  if (!/^\d+$/.test(slug)) return 'no';
  const legacy = await supabaseSelect<Array<{ slug: string }>>(
    `articles?select=slug&id=eq.${slug}&category=eq.analysis&is_published=eq.true&limit=1`,
    { timeoutMs: 1500, retries: 0, revalidate: 0 },
  );
  if (!legacy.ok || !Array.isArray(legacy.data)) return 'unknown';
  return legacy.data.length ? 'yes' : 'no';
}

// Flight and direct reader requests skip the document middleware. An explicit
// withdrawal must override even a warm body. An unreachable probe must not.
export async function readVerifiedArticle(id: string): Promise<ArticleLookup> {
  const [exists, lookup] = await Promise.all([analysisExists(id), fetchArticleBySlug(id)]);
  if (exists === 'no') return { status: 'missing' };
  if (lookup.status === 'missing') return { status: 'unavailable' };
  return lookup;
}

export async function probeAnalysisStore(): Promise<'ok' | 'unavailable'> {
  const result = await supabaseSelect<Array<{ id: number }>>(
    'articles?select=id&category=eq.analysis&is_published=eq.true&limit=1',
    { timeoutMs: 1500, retries: 0 },
  );
  return result.ok && Array.isArray(result.data) ? 'ok' : 'unavailable';
}
