import { NextRequest, NextResponse } from 'next/server';
import { fetchArticleBySlug } from '@/lib/server/articles';
import {
  localizedCoverTitle,
  normalizeCoverLocale,
  renderGeneratedCoverSvg,
} from '@/lib/generated-covers';

export const revalidate = 300;

export async function GET(request: NextRequest) {
  const slug = (request.nextUrl.searchParams.get('slug') || '').trim();
  const fallbackTitle = (request.nextUrl.searchParams.get('title') || 'HashSpring Analysis').trim();
  const fallbackId = Number(request.nextUrl.searchParams.get('id') || '0');
  const locale = normalizeCoverLocale(
    request.nextUrl.searchParams.get('locale') || request.nextUrl.searchParams.get('lang'),
  );

  let id = fallbackId;
  let title = fallbackTitle;
  let resolvedSlug = slug || 'analysis';

  if (slug) {
    const lookup = await fetchArticleBySlug(slug);
    if (lookup.status === 'ok') {
      id = lookup.article.id;
      title = localizedCoverTitle(lookup.article, locale, fallbackTitle);
      resolvedSlug = lookup.article.slug;
    }
  }

  const hero = request.nextUrl.searchParams.get('hero') === '1';
  const dark = request.nextUrl.searchParams.get('dark') === '1';
  const { svg } = renderGeneratedCoverSvg({ id, slug: resolvedSlug, title, hero, dark, locale });
  return new NextResponse(svg, {
    headers: {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=300, stale-while-revalidate=3600',
    },
  });
}
