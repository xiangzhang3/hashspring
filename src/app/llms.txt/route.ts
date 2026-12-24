import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const BODY = `# HashSpring

> HashSpring is a crypto news and analysis site covering flash news, market moves, and long-form research in English, Chinese, and Filipino.

## What this site is
HashSpring publishes real-time cryptocurrency flash news and longer analysis articles. The canonical host is https://www.hashspring.com.

## Languages
- English: https://www.hashspring.com/en
- Chinese: https://www.hashspring.com/zh
- Filipino: https://www.hashspring.com/fil

## Main sections
- Home: /en, /zh, /fil
- Daily briefing: /en/daily, /zh/daily, /fil/daily
- Flash news: /en/flashnews, /zh/flashnews, /fil/flashnews
- Analysis: /en/analysis, /zh/analysis, /fil/analysis
- Market: /en/market, /zh/market, /fil/market
- Trending: /en/trending, /zh/trending, /fil/trending
- About: /en/about, /zh/about, /fil/about

## Discovery
- Sitemap: https://www.hashspring.com/sitemap.xml
- News sitemap: https://www.hashspring.com/news-sitemap.xml
- Archive index: https://www.hashspring.com/sitemap-archive/index.xml
- Section sitemap: https://www.hashspring.com/sections-sitemap.xml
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
