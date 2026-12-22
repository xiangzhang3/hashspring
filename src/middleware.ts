import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { extractShortHash } from '@/lib/seo';
import { supabaseSelect } from '@/lib/server/supabase';

const VALID_LOCALES = ['en', 'zh', 'fil'];
const DEFAULT_LOCALE = 'en';
const NOT_FOUND_SEGMENT = '__hashspring_not_found__';

async function flashExists(id: string): Promise<'yes' | 'no' | 'unknown'> {
  const decoded = decodeURIComponent(id);
  const shortHash = extractShortHash(decoded);
  const queries = [
    `flash_news?select=content_hash&content_hash=eq.${encodeURIComponent(decoded)}&limit=1`,
    `flash_news?select=content_hash&content_hash=like.*${encodeURIComponent(shortHash)}&limit=1`,
  ];
  let sawUnavailable = false;
  for (const query of queries) {
    const result = await supabaseSelect<Array<{ content_hash: string }>>(query, { timeoutMs: 4000 });
    if (!result.ok) {
      sawUnavailable = true;
      continue;
    }
    if (Array.isArray(result.data) && result.data.length > 0) return 'yes';
  }
  return sawUnavailable ? 'unknown' : 'no';
}

async function analysisExists(id: string): Promise<'yes' | 'no' | 'unknown'> {
  const slug = decodeURIComponent(id);
  const result = await supabaseSelect<Array<{ slug: string }>>(
    `articles?select=slug&slug=eq.${encodeURIComponent(slug)}&is_published=eq.true&limit=1`,
    { timeoutMs: 4000 },
  );
  if (!result.ok) return 'unknown';
  return Array.isArray(result.data) && result.data.length > 0 ? 'yes' : 'no';
}

export async function middleware(request: NextRequest) {
  const { pathname, host } = request.nextUrl;

  // 1. Non-www → www 301 redirect (single canonical domain)
  if (host === 'hashspring.com') {
    const url = request.nextUrl.clone();
    url.host = 'www.hashspring.com';
    return NextResponse.redirect(url, 301);
  }

  // 2. Root path → default locale
  if (pathname === '/') {
    return NextResponse.redirect(new URL(`/${DEFAULT_LOCALE}`, request.url), 301);
  }

  // 3. Paths without locale prefix → redirect to /en/...
  //    Skip: _next, api, s (short links), static files, sitemap, robots, feed
  const firstSegment = pathname.split('/')[1];
  const skipPrefixes = ['_next', 'api', 'admin', 's', 'sitemap', 'robots.txt', 'favicon.ico', 'hashspring2026indexnow.txt'];
  const isStaticFile = /\.(svg|png|jpg|jpeg|gif|webp|ico|xml|txt|json|js|css|woff2?)$/.test(pathname);

  if (
    !VALID_LOCALES.includes(firstSegment) &&
    !skipPrefixes.includes(firstSegment) &&
    !isStaticFile
  ) {
    // e.g. /flashnews → /en/flashnews, /analysis → /en/analysis
    return NextResponse.redirect(new URL(`/${DEFAULT_LOCALE}${pathname}`, request.url), 301);
  }

  const detailMatch = pathname.match(/^\/(en|zh|fil)\/(flash|analysis)\/([^/]+)$/);
  if (detailMatch && detailMatch[3] !== NOT_FOUND_SEGMENT) {
    const locale = detailMatch[1];
    const kind = detailMatch[2];
    const id = detailMatch[3];
    const exists = kind === 'flash' ? await flashExists(id) : await analysisExists(id);
    // Only emit a real 404 when the database confirms the record is absent.
    // Transient DB failures fall through so the page can degrade without noindex-by-404.
    if (exists === 'no') {
      return NextResponse.rewrite(new URL(`/${locale}/${NOT_FOUND_SEGMENT}`, request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
