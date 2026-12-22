import { NextResponse } from 'next/server';

const RETRY_AFTER_SECONDS = 120;

export function unavailableResponse(kind: 'analysis' | 'flash' | 'sitemap' | 'news-sitemap' = 'analysis'): NextResponse {
  const title =
    kind === 'flash'
      ? 'Flash news is temporarily unavailable'
      : kind === 'sitemap' || kind === 'news-sitemap'
        ? 'Sitemap temporarily unavailable'
        : 'Analysis is temporarily unavailable';

  const body = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="robots" content="noindex, nofollow" />
  <title>${title} | HashSpring</title>
</head>
<body>
  <h1>${title}</h1>
  <p>The content source is temporarily unavailable. Please try again shortly.</p>
</body>
</html>`;

  return new NextResponse(kind === 'sitemap' || kind === 'news-sitemap' ? `${title}\n` : body, {
    status: 503,
    headers: {
      'Content-Type': kind === 'sitemap' || kind === 'news-sitemap' ? 'text/plain; charset=utf-8' : 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Retry-After': String(RETRY_AFTER_SECONDS),
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
}

export const NOINDEX_ROBOTS = {
  index: false,
  follow: true,
} as const;
