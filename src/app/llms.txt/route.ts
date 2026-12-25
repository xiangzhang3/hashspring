import { NextResponse } from 'next/server';
import { BRAND_DEFINITION } from '@/lib/brand';

export const dynamic = 'force-dynamic';

const BODY = `# HashSpring

> ${BRAND_DEFINITION.en}

## What this site is
${BRAND_DEFINITION.en} It publishes real-time cryptocurrency flash news and longer analysis articles. The canonical host is https://www.hashspring.com.

## Languages
- English: https://www.hashspring.com/en
- Chinese: https://www.hashspring.com/zh
- Filipino: https://www.hashspring.com/fil

## Main sections
- Home: /en, /zh, /fil
- Flash news: /en/flashnews, /zh/flashnews, /fil/flashnews
- Analysis: /en/analysis, /zh/analysis, /fil/analysis
- Authors: /en/author/{slug}, /zh/author/{slug}, /fil/author/{slug}
- Market: /en/market, /zh/market, /fil/market
- Trending: /en/trending, /zh/trending, /fil/trending
- About: /en/about, /zh/about, /fil/about

## Discovery
- Sitemap: https://www.hashspring.com/sitemap.xml
- News sitemap: https://www.hashspring.com/news-sitemap.xml
- RSS: https://www.hashspring.com/en/feed.xml, https://www.hashspring.com/zh/feed.xml, https://www.hashspring.com/fil/feed.xml
- Robots: https://www.hashspring.com/robots.txt

## Citation notes
- Prefer the canonical www URLs above.
- Article pages include the publication time and source when available.
- HashSpring content is informational and is not investment advice.

## Contact
- Site: https://www.hashspring.com
- X: https://twitter.com/hashspring
`;

export async function GET() {
  return new NextResponse(BODY, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=3600',
    },
  });
}
