import { authorAliasTarget, authorSlug, decodeAuthorParam, displayAuthorName, normalizeAuthorName, withPublicArticleDisplay } from '@/lib/authors';
import { supabaseSelect } from '@/lib/server/supabase';
import type { ArticleRecord } from '@/lib/server/articles';

const LIST_SELECT =
  'id,slug,title,excerpt,title_en,title_fil,excerpt_en,excerpt_fil,cover_image,category,author,tags,published_at,read_time,views,char_count,locale,source';

const DIRECTORY_PAGE_SIZE = 1000;
const DIRECTORY_MAX_ROWS = 20000;
const DIRECTORY_TTL_MS = 60 * 1000;

export interface AuthorProfile {
  name: string;
  slug: string;
  queryNames: string[];
  articleCount: number;
  totalViews: number;
  latestPublishedAt: string;
}

export type AuthorLookup =
  | { status: 'ok'; author: AuthorProfile }
  | { status: 'missing' }
  | { status: 'unavailable' };

type AuthorStatRow = {
  author: string | null;
  views: number | null;
  published_at: string | null;
};

type DirectoryCache = {
  expires: number;
  authors: AuthorProfile[];
};

let directoryCache: DirectoryCache | null = null;

function quoteFilterValue(value: string): string {
  return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

function shortDisambiguator(name: string): string {
  let hash = 2166136261;
  for (let i = 0; i < name.length; i += 1) {
    hash ^= name.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0').slice(0, 6);
}

async function fetchAuthorStatRows(): Promise<{ rows: AuthorStatRow[]; unavailable: boolean }> {
  const rows: AuthorStatRow[] = [];

  for (let offset = 0; offset < DIRECTORY_MAX_ROWS; offset += DIRECTORY_PAGE_SIZE) {
    const result = await supabaseSelect<AuthorStatRow[]>(
      `articles?select=author,views,published_at&category=eq.analysis&is_published=eq.true&order=id.asc&limit=${DIRECTORY_PAGE_SIZE}&offset=${offset}`,
      { revalidate: 120, timeoutMs: 15000 },
    );
    if (!result.ok || !Array.isArray(result.data)) {
      return { rows: [], unavailable: true };
    }
    rows.push(...result.data);
    if (result.data.length < DIRECTORY_PAGE_SIZE) break;
  }

  return { rows, unavailable: false };
}

function buildAuthorDirectory(rows: AuthorStatRow[]): AuthorProfile[] {
  type Bucket = {
    variants: Map<string, number>;
    articleCount: number;
    totalViews: number;
    latestPublishedAt: string;
  };

  const buckets = new Map<string, Bucket>();

  for (const row of rows) {
    const raw = (row.author || '').trim();
    const stored = normalizeAuthorName(raw);
    const name = displayAuthorName(stored);
    if (!name) continue;

    const key = name.toLowerCase();
    const views = Number.isFinite(row.views) ? Number(row.views) : 0;
    const publishedAt = row.published_at || '';
    const bucket = buckets.get(key) || {
      variants: new Map<string, number>(),
      articleCount: 0,
      totalViews: 0,
      latestPublishedAt: '',
    };

    bucket.variants.set(raw, (bucket.variants.get(raw) || 0) + 1);
    bucket.articleCount += 1;
    bucket.totalViews += views;
    if (publishedAt && (!bucket.latestPublishedAt || publishedAt > bucket.latestPublishedAt)) {
      bucket.latestPublishedAt = publishedAt;
    }
    buckets.set(key, bucket);
  }

  const authors: AuthorProfile[] = [];
  for (const bucket of Array.from(buckets.values())) {
    const ranked = Array.from(bucket.variants.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    const name = displayAuthorName(ranked[0][0]);
    authors.push({
      name,
      slug: authorSlug(name),
      queryNames: ranked.map(([variant]) => variant),
      articleCount: bucket.articleCount,
      totalViews: bucket.totalViews,
      latestPublishedAt: bucket.latestPublishedAt,
    });
  }

  const slugCounts = new Map<string, number>();
  for (const author of authors) {
    slugCounts.set(author.slug, (slugCounts.get(author.slug) || 0) + 1);
  }
  for (const author of authors) {
    if ((slugCounts.get(author.slug) || 0) > 1) {
      author.slug = `${authorSlug(author.name)}-${shortDisambiguator(author.name)}`;
    }
  }

  return authors.sort((a, b) => a.name.localeCompare(b.name, 'en'));
}

export async function fetchAuthorDirectory(): Promise<{ authors: AuthorProfile[]; unavailable: boolean }> {
  if (directoryCache && directoryCache.expires > Date.now()) {
    return { authors: directoryCache.authors, unavailable: false };
  }

  const { rows, unavailable } = await fetchAuthorStatRows();
  if (unavailable) {
    if (directoryCache) return { authors: directoryCache.authors, unavailable: false };
    return { authors: [], unavailable: true };
  }

  const authors = buildAuthorDirectory(rows);
  directoryCache = { expires: Date.now() + DIRECTORY_TTL_MS, authors };
  return { authors, unavailable: false };
}

function matchAuthor(authors: AuthorProfile[], rawParam: string): AuthorProfile | null {
  const param = decodeAuthorParam(rawParam);
  if (!param) return null;

  const lowered = param.toLowerCase();
  const bySlug = authors.find((author) => author.slug === lowered || author.slug === param);
  if (bySlug) return bySlug;

  const displayParam = displayAuthorName(param);
  const byName = authors.find(
    (author) =>
      author.name === param ||
      author.name.toLowerCase() === lowered ||
      author.name === displayParam ||
      author.name.toLowerCase() === displayParam.toLowerCase() ||
      author.queryNames.some((variant) => variant === param || variant.toLowerCase() === lowered),
  );
  if (byName) return byName;

  // Exact public slugs and historical bylines above win over display aliases.
  const alias = authorAliasTarget(rawParam);
  if (alias) {
    const profile = authors.find(author => author.slug === alias);
    if (profile) return profile;
  }

  const generated = authorSlug(param);
  const generatedMatches = authors.filter((author) => authorSlug(author.name) === generated);
  return generatedMatches.length === 1 ? generatedMatches[0] : null;
}

export async function fetchAuthorBySlug(rawSlug: string): Promise<AuthorLookup> {
  const directory = await fetchAuthorDirectory();
  if (directory.unavailable) return { status: 'unavailable' };
  const author = matchAuthor(directory.authors, rawSlug);
  return author ? { status: 'ok', author } : { status: 'missing' };
}

function authorSearchParams(queryNames: string[], limit: number, offset: number): URLSearchParams {
  const unique = Array.from(new Set(queryNames.map((name) => name.trim()).filter(Boolean)));
  const params = new URLSearchParams({
    select: LIST_SELECT,
    category: 'eq.analysis',
    is_published: 'eq.true',
    order: 'published_at.desc',
    limit: String(limit),
    offset: String(offset),
  });

  if (unique.length === 1) {
    params.set('author', `eq.${unique[0]}`);
  } else if (unique.length > 1) {
    params.set('or', `(${unique.map((name) => `author.eq.${quoteFilterValue(name)}`).join(',')})`);
  }

  return params;
}

export async function fetchAuthorArticles(
  author: AuthorProfile | string,
  limit = 30,
  offset = 0,
): Promise<{ articles: ArticleRecord[]; unavailable: boolean }> {
  const queryNames = typeof author === 'string' ? [normalizeAuthorName(author)] : author.queryNames;
  if (!queryNames.length || !queryNames[0]) return { articles: [], unavailable: false };

  const result = await supabaseSelect<ArticleRecord[]>(
    `articles?${authorSearchParams(queryNames, limit, offset).toString()}`,
    { revalidate: 120 },
  );

  if (!result.ok) return { articles: [], unavailable: true };
  const articles = Array.isArray(result.data) ? result.data.map((article) => withPublicArticleDisplay(article)) : [];
  return { articles, unavailable: false };
}
