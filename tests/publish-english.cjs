const ts = require('typescript');
const fs = require('fs');
const assert = require('node:assert/strict');
const path = require('path');

function load(file, stubs = {}) {
  const exports = {};
  const source = fs.readFileSync(file, 'utf8');
  const js = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const localRequire = (name) => {
    if (stubs[name]) return stubs[name];
    if (name.startsWith('@/')) {
      const mapped = path.join('src', name.slice(2));
      if (fs.existsSync(mapped + '.ts')) return load(mapped + '.ts', stubs);
      return load(mapped, stubs);
    }
    if (name.startsWith('./')) {
      const mapped = path.join(path.dirname(file), name);
      if (fs.existsSync(mapped + '.ts')) return load(mapped + '.ts', stubs);
      return load(mapped, stubs);
    }
    return require(name);
  };
  new Function('exports', 'require', 'process', 'fetch', js)(exports, localRequire, process, global.fetch);
  return exports;
}

const published = {
  id: 11,
  slug: 'christmas-bitcoin-breaks-50000-ethan-tan',
  title: '圣诞节行情，比特币突破50000美金',
  excerpt: '冲过5万，是真的站稳了吗？',
  content: '冲过5万，是真的站稳了吗？比特币回到5万下面。',
  content_html: '<p>冲过5万，是真的站稳了吗？比特币回到5万下面。</p>',
  title_en: '',
  excerpt_en: '',
  content_en: '',
  content_html_en: '',
  locale: 'zh',
  source: 'HashSpring',
  published_at: '2026-12-25T11:02:42.000Z',
  is_published: true,
  category: 'analysis',
  author: 'Ethan Tan',
};

const draft = {
  ...published,
  id: 12,
  slug: 'unpublished-draft-fixture',
  is_published: false,
};

async function testTranslateHelpers() {
  const rows = [{ ...published }, { ...draft }];
  const patches = [];
  global.fetch = async (url, opts = {}) => {
    const href = String(url);
    if (href.includes('api.openai.com')) {
      return Response.json({
        choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({
          title_en: 'Christmas rally: did Bitcoin really hold 50,000?',
          excerpt_en: 'Bitcoin moved back below 50,000 after the break.',
          content_en: 'Did Bitcoin really hold 50,000? Price moved back below that level.',
        }) } }],
      });
    }
    if (opts.method === 'PATCH') {
      const body = JSON.parse(opts.body);
      patches.push({ url: href, body });
      const id = Number((href.match(/id=eq\.(\d+)/) || [])[1]);
      const row = rows.find((item) => item.id === id);
      if (row) Object.assign(row, body);
      return new Response('', { status: 200 });
    }
    const parsed = new URL(href);
    const slugEq = parsed.searchParams.get('slug');
    if (slugEq && slugEq.startsWith('eq.')) {
      return Response.json(rows.filter((row) => row.slug === decodeURIComponent(slugEq.slice(3))));
    }
    if (parsed.searchParams.get('is_published') === 'eq.true') {
      return Response.json(rows.filter((row) => row.is_published));
    }
    return Response.json(rows);
  };

  process.env.SUPABASE_URL = 'https://fixture.invalid';
  process.env.SUPABASE_SERVICE_KEY = 'fixture';
  process.env.OPENAI_API_KEY = 'fixture';

  const translate = load('src/lib/server/article-translate.ts', {
    'next/cache': { revalidatePath() {} },
  });

  assert.equal(await translate.ensureArticleEnglishBySlug(draft.slug), 'skipped');
  assert.equal(patches.length, 0);

  const status = await translate.ensureArticleEnglishBySlug(published.slug);
  assert.equal(status, 'translated');
  assert.equal(rows[0].author, 'Ethan Tan');
  assert.match(rows[0].title, /圣诞节/);
  assert.match(rows[0].content_en, /Did Bitcoin really hold/);
  assert.match(rows[0].content_html_en, /<p>/);
  assert.equal(rows[0].title_en, 'Christmas rally: did Bitcoin really hold 50,000?');

  const completed = await translate.completePublishedArticleEnglish(published.slug);
  assert.equal(completed.content_en, rows[0].content_en);

  rows[0].content_en = '';
  rows[0].content_html_en = '';
  rows[0].title_en = '';
  process.env.OPENAI_API_KEY = '';
  await assert.rejects(() => translate.completePublishedArticleEnglish(published.slug));
  process.env.OPENAI_API_KEY = 'fixture';
}

async function testCronOrderAndAuth() {
  const calls = [];
  global.fetch = async (url, opts = {}) => {
    const href = String(url);
    calls.push({ href, method: opts.method || 'GET' });
    if (href.includes('/articles')) {
      if (opts.method === 'PATCH') return new Response('', { status: 200 });
      return Response.json([]);
    }
    if (href.includes('/flash_news')) return Response.json([]);
    if (href.includes('api.openai.com')) {
      return Response.json({ choices: [{ finish_reason: 'stop', message: { content: '[]' } }] });
    }
    return Response.json([]);
  };

  process.env.SUPABASE_URL = 'https://fixture.invalid';
  process.env.SUPABASE_SERVICE_KEY = 'fixture';
  process.env.OPENAI_API_KEY = 'fixture';
  process.env.CRON_SECRET = 'fixture-cron';

  const articlesCron = load('src/app/api/cron/translate-articles/route.ts', {
    'next/cache': { revalidatePath() {} },
    'next/server': require('next/server'),
  });
  const unauthorized = await articlesCron.GET(new Request('http://localhost/api/cron/translate-articles'));
  assert.equal(unauthorized.status, 401);

  const authorized = await articlesCron.GET(new Request('http://localhost/api/cron/translate-articles', {
    headers: { authorization: 'Bearer fixture-cron' },
  }));
  assert.equal(authorized.status, 200);
  assert.equal(calls.some((call) => call.href.includes('/flash_news')), false);
  assert.equal(calls.some((call) => call.href.includes('/articles')), true);

  calls.length = 0;
  const hourly = load('src/app/api/cron/translate/route.ts', {
    'next/cache': { revalidatePath() {} },
    'next/server': require('next/server'),
  });
  const hourlyRes = await hourly.GET(new Request('http://localhost/api/cron/translate', {
    headers: { authorization: 'Bearer fixture-cron' },
  }));
  assert.equal(hourlyRes.status, 200);
  const firstArticles = calls.findIndex((call) => call.href.includes('/articles'));
  const firstFlash = calls.findIndex((call) => call.href.includes('/flash_news'));
  assert.ok(firstArticles !== -1, 'hourly cron should query articles');
  assert.ok(firstFlash === -1 || firstArticles < firstFlash, 'article English must run before flash translation');
}

async function testImmediateDetect() {
  let started = 0;
  const translate = {
    detectPublishedArticleMissingEnglish: null,
  };
  process.env.SUPABASE_URL = 'https://fixture.invalid';
  process.env.SUPABASE_SERVICE_KEY = 'fixture';
  process.env.OPENAI_API_KEY = 'fixture';
  global.fetch = async (url, opts = {}) => {
    const href = String(url);
    if (href.includes('/articles') && (!opts.method || opts.method === 'GET')) {
      started += 1;
      return Response.json([{ ...published }]);
    }
    if (href.includes('api.openai.com')) {
      return Response.json({
        choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({
          title_en: 'English title',
          excerpt_en: 'English excerpt',
          content_en: 'English body for the published analysis article.',
        }) } }],
      });
    }
    return new Response('', { status: 200 });
  };
  const helpers = load('src/lib/server/article-translate.ts', {
    'next/cache': { revalidatePath() {} },
  });
  helpers.detectPublishedArticleMissingEnglish(published);
  await new Promise((resolve) => setTimeout(resolve, 50));
  assert.ok(started >= 1, 'direct published inserts should start English translation when detected');
  helpers.detectPublishedArticleMissingEnglish(draft);
  translate.detectPublishedArticleMissingEnglish = helpers.detectPublishedArticleMissingEnglish;
}

async function run() {
  await testTranslateHelpers();
  await testCronOrderAndAuth();
  await testImmediateDetect();
  console.log('Publish and cron English translation checks passed');
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
