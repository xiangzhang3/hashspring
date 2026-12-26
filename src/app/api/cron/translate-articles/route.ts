import { NextRequest, NextResponse } from 'next/server';
import {
  translateMissingArticleEnglish,
  translatePublishedArticleSlugs,
} from '@/lib/server/article-translate';

/**
 * Dedicated analysis-article English translation.
 *
 * Runs independently of flash translation so article bodies are not starved
 * by flash timeouts. Also accepts specific slugs so a publish path can start
 * translation immediately after an article is already published.
 */

export const maxDuration = 180;

const CRON_SECRET = process.env.CRON_SECRET || '';
const SUPABASE_URL = process.env.SUPABASE_URL || '';
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_KEY || '';
const OPENAI_API_KEY = process.env.OPENAI_API_KEY || '';

function authorized(request: NextRequest) {
  if (!CRON_SECRET) return false;
  const apiKey = request.headers.get('x-api-key') || '';
  const auth = request.headers.get('authorization');
  return apiKey === CRON_SECRET || auth === `Bearer ${CRON_SECRET}`;
}

async function handle(request: NextRequest) {
  if (!CRON_SECRET) return NextResponse.json({ error: 'Cron not configured' }, { status: 503 });
  if (!authorized(request)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!SUPABASE_URL || !SUPABASE_KEY || !OPENAI_API_KEY) {
    return NextResponse.json({ error: 'Missing config' }, { status: 500 });
  }

  const body = request.method === 'POST' ? await request.json().catch(() => ({})) : {};
  const slugs = Array.isArray(body?.slugs)
    ? body.slugs.map((slug: unknown) => String(slug || '').trim()).filter(Boolean)
    : [];

  const stats = slugs.length
    ? await translatePublishedArticleSlugs(slugs)
    : await translateMissingArticleEnglish(3, Date.now() + 150000);

  return NextResponse.json({
    message: slugs.length ? 'Published article English translation complete' : 'Article English catch-up complete',
    stats,
  });
}

export async function GET(request: NextRequest) {
  return handle(request);
}

export async function POST(request: NextRequest) {
  return handle(request);
}
