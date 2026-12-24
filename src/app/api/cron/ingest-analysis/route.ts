import { NextRequest, NextResponse } from 'next/server';

const SUPABASE_URL = process.env.SUPABASE_URL || '';
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_KEY || '';

const CRON_SECRET = process.env.CRON_SECRET || '';

const MAX_ARTICLES = 10; // per run

// ── RSS Sources ─────────────────────────────────────────
const SOURCES = [
  { name: 'CoinDesk', url: 'https://www.coindesk.com/arc/outboundfeeds/rss/' },
  { name: 'CoinTelegraph', url: 'https://cointelegraph.com/rss' },
  { name: 'The Block', url: 'https://www.theblock.co/rss.xml' },
  { name: 'Decrypt', url: 'https://decrypt.co/feed' },
  { name: 'Bitcoin Magazine', url: 'https://bitcoinmagazine.com/.rss/full/' },
];

const ANALYSIS_KEYWORDS = [
  'analysis', 'opinion', 'insight', 'deep dive', 'explained',
  'outlook', 'forecast', 'review', 'report', 'commentary',
  'why', 'how', 'what it means', 'implications', 'strategy', 'guide',
];

const CATEGORY_MAP: Record<string, string[]> = {
  btc: ['bitcoin', 'btc', 'halving', 'mining'],
  eth: ['ethereum', 'eth', 'vitalik'],
  defi: ['defi', 'dex', 'lending', 'yield', 'tvl'],
  nft: ['nft', 'opensea', 'collection'],
  l2: ['layer 2', 'rollup', 'arbitrum', 'optimism'],
  policy: ['sec', 'regulation', 'law', 'compliance', 'congress'],
  sol: ['solana', 'sol'],
  ai: ['ai', 'artificial intelligence', 'machine learning'],
};

// ── Helpers ──────────────────────────────────────────────
function stripHtml(html: string): string {
  return html.replace(/<[^>]+>/g, '').replace(/&[a-z]+;/gi, ' ').trim();
}

function makeSlug(title: string, source: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .slice(0, 80);
  // short hash for uniqueness
  let hash = 0;
  const str = `${source}:${title}`;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash + str.charCodeAt(i)) | 0;
  }
  const hex = Math.abs(hash).toString(16).slice(0, 6);
  return base ? `${base}-${hex}` : hex;
}

function detectCategory(text: string): string {
  const lower = text.toLowerCase();
  for (const [cat, kws] of Object.entries(CATEGORY_MAP)) {
    if (kws.some((kw) => lower.includes(kw))) return cat;
  }
  return 'analysis';
}

function isAnalysis(title: string, desc: string): boolean {
  const text = `${title} ${desc}`.toLowerCase();
  if (desc.length >= 300) return true;
  return ANALYSIS_KEYWORDS.some((kw) => text.includes(kw));
}

interface RssItem {
  title: string;
  link: string;
  description: string;
  contentHtml: string;
  pubDate: string;
  author: string;
  source: string;
}

async function fetchRss(url: string, sourceName: string): Promise<RssItem[]> {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'HashSpring-Bot/1.0' },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return [];
    const xml = await res.text();

    const items: RssItem[] = [];
    // Simple regex-based XML parsing (Edge Runtime compatible)
    const itemMatches = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || [];

    for (const block of itemMatches) {
      const getTag = (tag: string) => {
        const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
        if (!m) return '';
        // Handle CDATA
        const val = m[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
        return val.trim();
      };

      const title = stripHtml(getTag('title'));
      const link = getTag('link').replace(/<[^>]*>/g, '').trim();
      const desc = stripHtml(getTag('description'));
      const contentEncoded = getTag('content:encoded');
      const pubDate = getTag('pubDate');
      const author = getTag('dc:creator') || getTag('author') || sourceName;

      if (title && /^https:\/\//i.test(link)) {
        items.push({
          title,
          link,
          description: desc,
          contentHtml: contentEncoded || getTag('description'),
          pubDate,
          author,
          source: sourceName,
        });
      }
    }
    return items;
  } catch {
    return [];
  }
}

export async function GET(request: NextRequest) {
  // Auth check
  const authHeader = request.headers.get('authorization');
  if (!CRON_SECRET || authHeader !== `Bearer ${CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!SUPABASE_URL || !SUPABASE_KEY) {
    return NextResponse.json({ error: 'Missing Supabase config' }, { status: 500 });
  }

  const logs: string[] = [];
  const log = (msg: string) => {
    logs.push(msg);
    console.log(`[ingest-analysis] ${msg}`);
  };

  log('Starting analysis article ingestion...');

  // 1. Fetch from all RSS sources
  const allItems: RssItem[] = [];
  for (const src of SOURCES) {
    const items = await fetchRss(src.url, src.name);
    const analysis = items.filter((it) => stripHtml(it.contentHtml).length >= 900 && stripHtml(it.contentHtml) !== it.description && isAnalysis(it.title, it.description));
    log(`${src.name}: ${items.length} total → ${analysis.length} analysis`);
    allItems.push(...analysis);
  }

  if (allItems.length === 0) {
    log('No analysis articles found.');
    return NextResponse.json({ ok: true, inserted: 0, logs });
  }

  // 2. Dedup against existing source_urls
  const candidates = Array.from(new Map(allItems.map(item=>[item.link,item])).values());
  const existingUrls = new Set<string>();
  try {
    for(let i=0;i<candidates.length;i+=20){
      const urls=candidates.slice(i,i+20).map(item=>JSON.stringify(item.link));
      const params=new URLSearchParams({select:'source_url',source_url:'in.('+urls.join(',')+')'});
      const response=await fetch(SUPABASE_URL+'/rest/v1/articles?'+params,{
        headers:{apikey:SUPABASE_KEY, Authorization:'Bearer '+SUPABASE_KEY},
        cache:'no-store',signal:AbortSignal.timeout(8000)
      });
      if(!response.ok) throw Error('Archive unavailable');
      for(const row of await response.json())existingUrls.add(row.source_url);
    }
  }catch{
    return NextResponse.json({ok:false,error:'Cannot check duplicates'},{status:503});
  }
  const newItems = candidates.filter(a => !existingUrls.has(a.link));
  log(`${allItems.length} candidates, ${existingUrls.size} exist, ${newItems.length} new`);

  // Sort newest first and limit
  newItems.sort((a, b) => {
    const da = a.pubDate ? new Date(a.pubDate).getTime() : 0;
    const db = b.pubDate ? new Date(b.pubDate).getTime() : 0;
    return db - da;
  });
  const batch = newItems.slice(0, MAX_ARTICLES);

  // 3. Process each article
  let inserted = 0;
  for (const item of batch) {
    const slug = makeSlug(item.title, item.source);
    const category = detectCategory(`${item.title} ${item.description}`);
    const contentText = stripHtml(item.contentHtml);
    const charCount = contentText.length;
    const readTime = Math.max(1, Math.ceil(charCount / 1000));

    // Parse date
    let publishedAt: string | null = null;
    try {
      const d = new Date(item.pubDate);
      if (!isNaN(d.getTime())) publishedAt = d.toISOString();
    } catch { /* skip */ }

    const row = {
      slug,
      title: item.title,
      title_en: item.title,
      excerpt: item.description.slice(0,500),
      excerpt_en: item.description.slice(0,500),
      content: contentText,
      content_html: '',
      cover_image: '',
      category: 'analysis',
      author: item.author || item.source,
      tags: ['editor-review',category],
      locale: 'en',
      source: item.source.toLowerCase().replace(/\s+/g, ''),
      source_url: item.link,
      published_at: publishedAt || new Date().toISOString(),
      char_count: charCount,
      read_time: readTime,
      is_published: false,
      is_featured: false,
    };

    try {
      const insertRes = await fetch(`${SUPABASE_URL}/rest/v1/articles`, {
        method: 'POST',
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        },
        body: JSON.stringify(row),
        signal: AbortSignal.timeout(10000),
      });

      if (insertRes.ok) {
        inserted++;
        log(`✓ ${item.title.slice(0, 50)}...`);
      } else {
        const err = await insertRes.text();
        log(`✗ ${slug}: ${err.slice(0, 100)}`);
      }
    } catch (e) {
      log(`✗ ${slug}: ${e}`);
    }

    // Small delay for rate limiting
    await new Promise((r) => setTimeout(r, 300));
  }

  log(`Done: ${inserted}/${batch.length} articles ingested`);

  return NextResponse.json({
    ok: inserted === batch.length,
    inserted,
    total: batch.length,
    logs,
  }, {status: inserted===batch.length ? 200 : 503});
}
