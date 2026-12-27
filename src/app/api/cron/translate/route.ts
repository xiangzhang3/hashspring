import { englishWords, FLASH_MIN } from '@/lib/brief-size';
import { requestTranslation } from '@/lib/api/translation-provider';
import { translateMissingArticleEnglish } from '@/lib/server/article-translate';
/**
 * Auto-translate cron endpoint
 *
 * Finds flash_news and articles with missing EN/FIL translations
 * and stores the translated copy. Article jobs save the full English
 * body, isolate per-item failures, and prioritize recently published
 * HashSpring analysis that still lacks stored English.
 *
 * Can be called:
 * - Via Vercel cron
 * - Manually: POST /api/cron/translate
 * - After an analysis article is published
 */

import { NextRequest, NextResponse } from 'next/server';

export const maxDuration = 180;

const SUPABASE_URL = process.env.SUPABASE_URL || '';
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_KEY || '';
const OPENAI_API_KEY = process.env.OPENAI_API_KEY || '';
const CRON_SECRET = process.env.CRON_SECRET || '';

const BATCH_LIMIT = 40;
const TRANSLATE_BATCH = 10;

interface TranslateResult {
  id: string;
  title: string;
  content: string;
}

async function callClaude(items: TranslateResult[], targetLang: string): Promise<TranslateResult[]> {
  const langName = targetLang === 'zh' ? 'Traditional Chinese (繁體中文)' : targetLang === 'en' ? 'English' : 'Filipino (Tagalog)';

  const res = await requestTranslation({
    method: 'POST',
    headers: {
      'x-api-key': OPENAI_API_KEY,
      'anthropic-version': '2023-06-01',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 8192,
      system: `You are a professional crypto/blockchain translator. Translate the supplied source text to ${langName}. Keep crypto terms in English. Keep HTML tags intact. Return ONLY a valid JSON array, no markdown fences.`,
      messages: [{
        role: 'user',
        content: `Translate these items to ${langName}. Return JSON array: [{"id":"...","title":"translated","content":"translated"}]\n\nInput:\n${JSON.stringify(items)}`,
      }],
    }),
  });

  if (!res.ok) throw new Error(`Translation API failed: ${res.status}`);
  const data = await res.json();
  let text = data.content?.[0]?.text || '[]';
  text = text.replace(/^```\w*\n?/, '').replace(/\n?```$/, '');
  return JSON.parse(text);
}

async function supabaseGet(table: string, params: Record<string, string>) {
  const qs = new URLSearchParams(params).toString();
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?${qs}`, {
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
    },
  });
  if (!res.ok) throw new Error(`Database read failed: ${res.status}`);
  return res.json();
}

async function supabasePatch(table: string, matchCol: string, matchVal: string, data: Record<string, string>) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${table}?${matchCol}=eq.${encodeURIComponent(matchVal)}`, {
    method: 'PATCH',
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal',
    },
    body: JSON.stringify(data),
  });
  if (!response.ok) throw new Error(`Database write failed: ${response.status}`);
}

export async function GET(request: NextRequest) {
  if (!CRON_SECRET) return NextResponse.json({ error: 'Cron not configured' }, { status: 503 });
  const auth = request.headers.get('authorization');
  if (auth !== `Bearer ${CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  return handleTranslate();
}

export async function POST(request: NextRequest) {
  if (!CRON_SECRET) return NextResponse.json({ error: 'Cron not configured' }, { status: 503 });
  const apiKey = request.headers.get('x-api-key') || '';
  const auth = request.headers.get('authorization');
  if (apiKey !== CRON_SECRET && auth !== `Bearer ${CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  return handleTranslate();
}

async function translateFlashZh(stats: { flash_zh: number; errors: number }) {
  const flashNeedZh = await supabaseGet('flash_news', {
    select: 'id,title,title_en,description,description_en,body_en',
    or: '(title_zh.is.null,title_zh.eq.,description_zh.is.null,description_zh.eq.)',
    order: 'pub_date.desc',
    limit: String(BATCH_LIMIT),
  });
  for (let i = 0; i < flashNeedZh.length; i += TRANSLATE_BATCH) {
    const batch = flashNeedZh.slice(i, i + TRANSLATE_BATCH);
    try {
      const translated = await callClaude(batch.map((row: any) => ({
        id: String(row.id),
        title: row.title_en || row.title || '',
        content: row.description_en || row.description || row.body_en || '',
      })), 'zh');
      for (const row of batch) {
        try {
          const item = translated.find((entry) => entry.id === String(row.id));
          if (!item?.title || !item.content) {
            stats.errors++;
            continue;
          }
          await supabasePatch('flash_news', 'id', String(row.id), {
            title_zh: item.title,
            description_zh: item.content,
          });
          stats.flash_zh++;
        } catch (error) {
          stats.errors++;
          console.error('[Translate] Flash ZH item error:', error);
        }
      }
    } catch (error) {
      stats.errors++;
      console.error('[Translate] Flash ZH batch error:', error);
    }
  }
}

async function translateFlashEn(stats: { flash_en: number; errors: number }) {
  const flashNeedEn: any[] = await supabaseGet('flash_news', {
    select: 'id,content_hash,title,title_zh,body_zh,description,title_en,body_en',
    or: '(title_en.is.null,title_en.eq.,body_en.is.null,body_en.eq.)',
    order: 'pub_date.desc',
    limit: String(BATCH_LIMIT),
  });

  for (let i = 0; i < flashNeedEn.length; i += TRANSLATE_BATCH) {
    const batch = flashNeedEn.slice(i, i + TRANSLATE_BATCH);
    const items = batch.map((row: any) => ({
      id: String(row.id),
      title: row.title || row.title_zh || '',
      content: (row.body_zh || row.description || '').slice(0, 1500),
    }));

    try {
      const en = await callClaude(items, 'en');
      for (let j = 0; j < batch.length; j++) {
        try {
          const row = batch[j];
          const matches = en.filter(item => String(item?.id) === String(row.id));
          const translated = matches[0];
          const patch: Record<string, string> = {};
          if (matches.length !== 1 || typeof translated?.title !== 'string' || !translated.title.trim()) {
            stats.errors++;
            continue;
          }
          if (!row.title_en?.trim()) patch.title_en = translated.title.trim();
          if (!row.body_en?.trim()) {
            if (typeof translated.content !== 'string' || englishWords(translated.content) < FLASH_MIN) {
              stats.errors++;
              continue;
            }
            patch.body_en = translated.content;
          }
          await supabasePatch('flash_news', 'id', String(row.id), patch);
          stats.flash_en++;
        } catch (error) {
          stats.errors++;
          console.error('[Translate] Flash EN item error:', error);
        }
      }
    } catch (error) {
      stats.errors++;
      console.error('[Translate] Flash EN batch error:', error);
    }
  }
  return flashNeedEn.length;
}

async function translateFlashFil(stats: { flash_fil: number; errors: number }) {
  const flashNeedFil: any[] = await supabaseGet('flash_news', {
    select: 'id,content_hash,title,title_en,title_zh,description_en,body_en,body_zh,body_fil',
    title_fil: 'is.null',
    title_en: 'not.is.null',
    order: 'pub_date.desc',
    limit: String(BATCH_LIMIT),
  });

  for (let i = 0; i < flashNeedFil.length; i += TRANSLATE_BATCH) {
    const batch = flashNeedFil.slice(i, i + TRANSLATE_BATCH);
    const items = batch.map((row: any) => ({
      id: String(row.id),
      title: row.title_en || '',
      content: (row.body_en || row.description_en || '').slice(0, 1500),
    }));

    try {
      const fil = await callClaude(items, 'fil');
      for (let j = 0; j < batch.length; j++) {
        try {
          const translated = fil[j];
          if (!translated) {
            stats.errors++;
            continue;
          }
          await supabasePatch('flash_news', 'id', String(batch[j].id), {
            title_fil: translated.title,
            ...(batch[j].body_fil || !translated.content ? {} : { body_fil: translated.content }),
          });
          stats.flash_fil++;
        } catch (error) {
          stats.errors++;
          console.error('[Translate] Flash FIL item error:', error);
        }
      }
    } catch (error) {
      stats.errors++;
      console.error('[Translate] Flash FIL batch error:', error);
    }
  }
  return flashNeedFil.length;
}

async function translateArticleFil(stats: { article_fil: number; errors: number }) {
  const articlesNeedFil: any[] = await supabaseGet('articles', {
    select: 'id,slug,title,title_en,excerpt,excerpt_en',
    is_published: 'eq.true',
    title_fil: 'is.null',
    title_en: 'not.is.null',
    order: 'published_at.desc',
    limit: String(BATCH_LIMIT),
  });

  for (let i = 0; i < articlesNeedFil.length; i += TRANSLATE_BATCH) {
    const batch = articlesNeedFil.slice(i, i + TRANSLATE_BATCH);
    const items = batch.map((article: any) => ({
      id: String(article.id),
      title: article.title_en || '',
      content: (article.excerpt_en || '').slice(0, 1500),
    }));

    try {
      const fil = await callClaude(items, 'fil');
      for (let j = 0; j < batch.length; j++) {
        try {
          const translated = fil[j];
          if (!translated) {
            stats.errors++;
            continue;
          }
          await supabasePatch('articles', 'id', String(batch[j].id), {
            title_fil: translated.title,
            excerpt_fil: translated.content,
          });
          stats.article_fil++;
        } catch (error) {
          stats.errors++;
          console.error('[Translate] Article FIL item error:', error);
        }
      }
    } catch (error) {
      stats.errors++;
      console.error('[Translate] Article FIL batch error:', error);
    }
  }
  return articlesNeedFil.length;
}

async function handleTranslate() {
  if (!SUPABASE_URL || !SUPABASE_KEY || !OPENAI_API_KEY) {
    return NextResponse.json({ error: 'Missing config' }, { status: 500 });
  }

  const stats = { flash_zh: 0, flash_en: 0, flash_fil: 0, article_en: 0, article_fil: 0, errors: 0 };
  let flashNeedEn = 0;
  let flashNeedFil = 0;
  let articlesNeedFil = 0;
  let articleEnglish = { translated: 0, skipped: 0, errors: 0, remainingPriority: 0 };

  const articleJob = (async () => {
    try {
      articleEnglish = await translateMissingArticleEnglish();
      stats.article_en = articleEnglish.translated;
      stats.errors += articleEnglish.errors;
    } catch (error) {
      stats.errors++;
      console.error('[Translate] Article EN stage error:', error);
    }
  })();

  try {
    await translateFlashZh(stats);
  } catch (error) {
    stats.errors++;
    console.error('[Translate] Flash ZH stage error:', error);
  }

  try {
    flashNeedEn = await translateFlashEn(stats);
  } catch (error) {
    stats.errors++;
    console.error('[Translate] Flash EN stage error:', error);
  }

  try {
    flashNeedFil = await translateFlashFil(stats);
  } catch (error) {
    stats.errors++;
    console.error('[Translate] Flash FIL stage error:', error);
  }

  await articleJob;

  try {
    articlesNeedFil = await translateArticleFil(stats);
  } catch (error) {
    stats.errors++;
    console.error('[Translate] Article FIL stage error:', error);
  }

  console.log('[Translate] Done:', stats);
  return NextResponse.json({
    message: 'Translation cron complete',
    stats,
    remaining: {
      flash_en: Math.max(0, flashNeedEn - stats.flash_en),
      flash_fil: Math.max(0, flashNeedFil - stats.flash_fil),
      article_en: articleEnglish.remainingPriority,
      article_fil: Math.max(0, articlesNeedFil - stats.article_fil),
    },
  });
}
