import { revalidatePath } from 'next/cache';
import { requestTranslation } from '@/lib/api/translation-provider';
import {
  PRIORITY_ENGLISH_BACKFILL_SLUGS,
  englishExcerptFromBody,
  englishHtmlFromText,
  hasStoredEnglishBody,
  isEnglishSourceArticle,
  needsStoredEnglish,
  stripHtml,
} from '@/lib/article-english';

const SUPABASE_URL = process.env.SUPABASE_URL || '';
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_KEY || '';
const ARTICLE_TRANSLATE_LIMIT = 3;
const ARTICLE_SELECT =
  'id,slug,title,excerpt,content,content_html,title_en,excerpt_en,content_en,content_html_en,locale,source,published_at,is_published,category,author';

export interface ArticleEnglishRow {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  content_html: string;
  title_en?: string | null;
  excerpt_en?: string | null;
  content_en?: string | null;
  content_html_en?: string | null;
  locale?: string | null;
  source?: string | null;
  published_at?: string | null;
  is_published?: boolean | null;
  category?: string | null;
  author?: string | null;
}

export interface ArticleTranslateStats {
  translated: number;
  skipped: number;
  errors: number;
  remainingPriority: number;
}

const inflight = new Map<string, Promise<'stored' | 'translated' | 'skipped'>>();

function headers() {
  return {
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${SUPABASE_KEY}`,
    'Content-Type': 'application/json',
  };
}

async function supabaseGet(params: Record<string, string>): Promise<ArticleEnglishRow[]> {
  const qs = new URLSearchParams(params).toString();
  const res = await fetch(`${SUPABASE_URL}/rest/v1/articles?${qs}`, {
    headers: headers(),
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Article read failed: ${res.status}`);
  const rows = await res.json();
  return Array.isArray(rows) ? rows : [];
}

async function supabasePatch(id: number, data: Record<string, string>) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/articles?id=eq.${id}`, {
    method: 'PATCH',
    headers: { ...headers(), Prefer: 'return=minimal' },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`Article write failed: ${response.status}`);
}

function parseTranslationJson(text: string): { title_en: string; excerpt_en: string; content_en: string } {
  const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) {
    throw new Error('Translation response was not JSON');
  }
  const parsed = JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
  const title_en = String(parsed.title_en || parsed.translatedTitle || '').trim();
  const content_en = String(parsed.content_en || parsed.translatedContent || '').trim();
  const excerpt_en = String(parsed.excerpt_en || '').trim() || englishExcerptFromBody(content_en);
  if (!title_en || !content_en) throw new Error('Translation missed title or body');
  return { title_en, excerpt_en, content_en };
}

function revalidateArticleEnglish(slug: string) {
  try {
    for (const locale of ['zh', 'en', 'fil']) {
      revalidatePath(`/${locale}/analysis/${encodeURIComponent(slug)}`);
      revalidatePath(`/${locale}/analysis`);
      revalidatePath(`/${locale}`);
    }
    revalidatePath('/sitemap.xml');
  } catch (error) {
    console.error('[Translate] Revalidate failed:', slug, error instanceof Error ? error.message : error);
  }
}

export function articleEnglishIsComplete(article: ArticleEnglishRow): boolean {
  if (article.is_published === false) return false;
  return isEnglishSourceArticle(article) || hasStoredEnglishBody(article);
}

export async function translateArticleToEnglish(article: ArticleEnglishRow): Promise<{
  title_en: string;
  excerpt_en: string;
  content_en: string;
  content_html_en: string;
}> {
  const sourceBody = (article.content || '').trim() || stripHtml(article.content_html || '');
  const response = await requestTranslation({
    method: 'POST',
    body: JSON.stringify({
      max_tokens: 8000,
      system:
        'You are a professional crypto media translator. Translate the Chinese analysis article into publication-quality English. Keep crypto terms, protocol names, exchange names, and ticker symbols unchanged. Preserve meaning and do not add facts. Return JSON only: {"title_en":"...","excerpt_en":"...","content_en":"..."}',
      messages: [
        {
          role: 'user',
          content: `Title:\n${article.title || ''}\n\nExcerpt:\n${article.excerpt || ''}\n\nContent:\n${sourceBody}`,
        },
      ],
    }),
    signal: AbortSignal.timeout(60000),
  });
  if (!response.ok) throw new Error(`Translation API failed: ${response.status}`);
  const data = await response.json();
  const parsed = parseTranslationJson(data.content?.[0]?.text || '');
  return {
    ...parsed,
    content_html_en: englishHtmlFromText(parsed.content_en),
  };
}

export async function saveArticleEnglish(
  article: ArticleEnglishRow,
  english: { title_en: string; excerpt_en: string; content_en: string; content_html_en?: string },
) {
  await supabasePatch(article.id, {
    title_en: english.title_en,
    excerpt_en: english.excerpt_en || englishExcerptFromBody(english.content_en),
    content_en: english.content_en,
    content_html_en: english.content_html_en || englishHtmlFromText(english.content_en),
  });
  revalidateArticleEnglish(article.slug);
}

async function readArticleBySlug(slug: string): Promise<ArticleEnglishRow | undefined> {
  const rows = await supabaseGet({
    select: ARTICLE_SELECT,
    slug: `eq.${slug}`,
    limit: '1',
  });
  return rows[0];
}

async function ensureArticleEnglishBySlugNow(slug: string): Promise<'stored' | 'translated' | 'skipped'> {
  if (!SUPABASE_URL || !SUPABASE_KEY) throw new Error('Missing database config');
  const article = await readArticleBySlug(slug);
  if (!article) return 'skipped';
  if (article.is_published === false) return 'skipped';
  if (isEnglishSourceArticle(article)) return 'skipped';
  if (hasStoredEnglishBody(article) && (article.title_en || '').trim()) {
    const patch: Record<string, string> = {};
    if (!(article.content_html_en || '').trim() && (article.content_en || '').trim()) {
      patch.content_html_en = englishHtmlFromText(article.content_en || '');
    }
    if (!(article.excerpt_en || '').trim() && (article.content_en || '').trim()) {
      patch.excerpt_en = englishExcerptFromBody(article.content_en || '');
    }
    if (Object.keys(patch).length) {
      await supabasePatch(article.id, patch);
      revalidateArticleEnglish(article.slug);
    }
    return 'stored';
  }
  const english = await translateArticleToEnglish(article);
  await saveArticleEnglish(article, english);
  return 'translated';
}

export async function ensureArticleEnglishBySlug(slug: string): Promise<'stored' | 'translated' | 'skipped'> {
  const existing = inflight.get(slug);
  if (existing) return existing;
  const job = ensureArticleEnglishBySlugNow(slug).finally(() => {
    inflight.delete(slug);
  });
  inflight.set(slug, job);
  return job;
}

export function scheduleArticleEnglishTranslation(slug: string) {
  if (!slug) return;
  void ensureArticleEnglishBySlug(slug).catch((error) => {
    console.error('[Translate] Immediate article English failed:', slug, error instanceof Error ? error.message : error);
  });
}

export function detectPublishedArticleMissingEnglish(article: {
  slug?: string | null;
  is_published?: boolean | null;
  title?: string | null;
  excerpt?: string | null;
  content?: string | null;
  content_html?: string | null;
  title_en?: string | null;
  excerpt_en?: string | null;
  content_en?: string | null;
  content_html_en?: string | null;
  locale?: string | null;
}) {
  if (!article?.slug || article.is_published === false) return;
  if (isEnglishSourceArticle(article)) return;
  if (hasStoredEnglishBody(article) && (article.title_en || '').trim()) return;
  const bodyFieldsPresent = article.content_en !== undefined || article.content_html_en !== undefined;
  if (!bodyFieldsPresent && (article.title_en || '').trim()) return;
  scheduleArticleEnglishTranslation(article.slug);
}

export async function completePublishedArticleEnglish(slug: string): Promise<ArticleEnglishRow> {
  await ensureArticleEnglishBySlug(slug);
  const article = await readArticleBySlug(slug);
  if (!article) throw new Error('Published article was not found for English translation');
  if (article.is_published === false) throw new Error('Refusing to complete English for an unpublished draft');
  if (!articleEnglishIsComplete(article)) {
    throw new Error('English body is still missing after translation');
  }
  if (!(article.title_en || '').trim() || !(article.excerpt_en || '').trim() || !(article.content_html_en || '').trim()) {
    if (isEnglishSourceArticle(article)) return article;
    throw new Error('English title, excerpt, or HTML is still missing after translation');
  }
  revalidateArticleEnglish(slug);
  return article;
}

async function fetchPriorityArticles(): Promise<ArticleEnglishRow[]> {
  const quoted = PRIORITY_ENGLISH_BACKFILL_SLUGS.map((slug) => `"${slug}"`).join(',');
  return supabaseGet({
    select: ARTICLE_SELECT,
    slug: `in.(${quoted})`,
    is_published: 'eq.true',
    limit: String(PRIORITY_ENGLISH_BACKFILL_SLUGS.length),
  });
}

async function fetchRecentMissingEnglish(limit: number): Promise<ArticleEnglishRow[]> {
  return supabaseGet({
    select: ARTICLE_SELECT,
    is_published: 'eq.true',
    category: 'eq.analysis',
    or: '(content_en.is.null,content_en.eq.)',
    order: 'published_at.desc',
    limit: String(Math.max(limit * 3, 12)),
  });
}

export async function translateMissingArticleEnglish(
  limit = ARTICLE_TRANSLATE_LIMIT,
  deadlineMs = Date.now() + 150000,
): Promise<ArticleTranslateStats> {
  const stats: ArticleTranslateStats = { translated: 0, skipped: 0, errors: 0, remainingPriority: 0 };
  const seen = new Set<number>();
  const queue: ArticleEnglishRow[] = [];

  const priorityRows = await fetchPriorityArticles();
  const priorityBySlug = new Map(priorityRows.map((row) => [row.slug, row]));
  for (const slug of PRIORITY_ENGLISH_BACKFILL_SLUGS) {
    const row = priorityBySlug.get(slug);
    if (!row) continue;
    if (!needsStoredEnglish(row)) {
      stats.skipped++;
      continue;
    }
    queue.push(row);
    seen.add(row.id);
  }
  stats.remainingPriority = queue.length;

  if (queue.length < limit) {
    const recent = await fetchRecentMissingEnglish(limit);
    for (const row of recent) {
      if (seen.has(row.id) || !needsStoredEnglish(row)) continue;
      queue.push(row);
      seen.add(row.id);
      if (queue.length >= limit) break;
    }
  }

  for (const article of queue.slice(0, limit)) {
    if (Date.now() >= deadlineMs) break;
    try {
      const english = await translateArticleToEnglish(article);
      await saveArticleEnglish(article, english);
      stats.translated++;
      if (PRIORITY_ENGLISH_BACKFILL_SLUGS.includes(article.slug as (typeof PRIORITY_ENGLISH_BACKFILL_SLUGS)[number])) {
        stats.remainingPriority = Math.max(0, stats.remainingPriority - 1);
      }
    } catch (error) {
      stats.errors++;
      console.error('[Translate] Article EN failed:', article.slug, error instanceof Error ? error.message : error);
    }
  }

  return stats;
}

export async function translatePublishedArticleSlugs(slugs: string[]): Promise<ArticleTranslateStats> {
  const stats: ArticleTranslateStats = { translated: 0, skipped: 0, errors: 0, remainingPriority: 0 };
  for (const slug of slugs.slice(0, 5)) {
    try {
      const result = await ensureArticleEnglishBySlug(slug);
      if (result === 'translated') stats.translated++;
      else stats.skipped++;
      const article = await readArticleBySlug(slug);
      if (article && article.is_published !== false && !articleEnglishIsComplete(article) && !isEnglishSourceArticle(article)) {
        stats.errors++;
      }
    } catch (error) {
      stats.errors++;
      console.error('[Translate] Article EN slug failed:', slug, error instanceof Error ? error.message : error);
    }
  }
  return stats;
}
