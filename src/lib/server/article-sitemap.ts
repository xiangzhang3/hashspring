import { hasChinese, usablePublicText } from '@/lib/article-english';
import type { Locale } from '@/lib/i18n';
import { supabaseSelect } from '@/lib/server/supabase';

export const ARTICLE_MAP_FIELDS = 'id,slug,title,title_en,title_fil,published_at,editorial_updated_at';
export type ArticleMapRow = {
  id: number;
  slug: string;
  title: string;
  title_en?: string;
  title_fil?: string;
  published_at: string;
  editorial_updated_at?: string;
};
export type MappedArticle = Pick<ArticleMapRow, 'slug' | 'published_at' | 'editorial_updated_at'> & {
  editions: Locale[];
};

// Check for a stored body without pulling thousands of article bodies into each map.
// Use fixed ID groups from the original window so translations cannot shift pagination.
async function withBody(ids: number[], suffix: '' | '_en' | '_fil') {
  const found = new Set<number>();
  for (let start = 0; start < ids.length; start += 400) {
    const group = ids.slice(start, start + 400);
    const query = 'articles?select=id&category=eq.analysis&is_published=eq.true' +
      '&id=in.(' + group.join(',') + ')' +
      '&or=(content' + suffix + '.match.%5CS,content_html' + suffix + '.match.%5CS)';
    const result = await supabaseSelect<Array<{ id: number }>>(query, { revalidate: 600 });
    if (!result.ok || !Array.isArray(result.data)) return null;
    for (const row of result.data) found.add(row.id);
  }
  return found;
}

export async function mapArticleEditions(rows: ArticleMapRow[]): Promise<MappedArticle[] | null> {
  if (rows.some(row => !Number.isSafeInteger(row.id))) return null;
  const [original, english, filipino] = await Promise.all([
    withBody(rows.map(row => row.id), ''),
    withBody(rows.filter(row => usablePublicText(row.title_en, 'en')).map(row => row.id), '_en'),
    withBody(rows.filter(row => usablePublicText(row.title_fil, 'fil')).map(row => row.id), '_fil'),
  ]);
  if (!original || !english || !filipino) return null;
  return rows.map(({ id, slug, title, published_at, editorial_updated_at }) => {
    const editions: Locale[] = [];
    if ((original.has(id) && usablePublicText(title, 'en')) || english.has(id)) editions.push('en');
    if (original.has(id) && hasChinese(title)) editions.push('zh');
    if (filipino.has(id)) editions.push('fil');
    return { slug, published_at, editorial_updated_at, editions };
  });
}
