const assert = require('node:assert/strict');
const http = require('node:http');
const { spawn } = require('node:child_process');

const flashRows = [
  {
    content_hash: 'old-flash-aaaa1111',
    title: 'Older flash story about bitcoin markets',
    title_en: 'Older flash story about bitcoin markets',
    pub_date: '2026-01-01T00:00:00.000Z',
  },
  {
    content_hash: 'new-flash-bbbb2222',
    title: 'Newer flash story about ether markets',
    title_en: 'Newer flash story about ether markets',
    pub_date: '2026-12-24T00:00:00.000Z',
  },
];

const articleRows = [
  {
    id: 1, title: '舊分析', title_en: 'Older analysis', title_fil: 'Lumang artikulo',
    content: '中文分析', content_html_en: '<p>Older analysis body</p>',
    slug: 'older-analysis-story',
    published_at: '2026-01-02T00:00:00.000Z',
    editorial_updated_at: '2026-01-03T00:00:00.000Z',
  },
  {
    id: 2, title: 'An imported article', content: 'Original English text',
    title_fil: 'Isang artikulo', content_fil: 'Ito ang salin sa Filipino.',
    slug: 'newer-analysis-story',
    published_at: '2026-12-23T00:00:00.000Z',
    editorial_updated_at: '2026-12-23T12:00:00.000Z',
  },
];

function sendJson(res, data, extra = {}) {
  res.writeHead(200, { 'Content-Type': 'application/json', ...extra });
  res.end(JSON.stringify(data));
}

const db = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  if (req.method === 'HEAD') {
    const flash = url.pathname.includes('flash_news');
    res.writeHead(200, { 'content-range': `0-0/${flash ? flashRows.length : articleRows.length}` });
    res.end();
    return;
  }

  if (url.pathname.includes('/flash_news')) {
    const select = url.searchParams.get('select') || '';
    const order = url.searchParams.get('order') || '';
    if (select.includes('content_hash') && !select.includes('title_zh')) {
      sendJson(res, order.includes('pub_date.desc') ? [flashRows[1]] : flashRows);
      return;
    }
    sendJson(res, flashRows.map((row) => ({
      ...row,
      title_zh: row.title,
      description: row.title,
      body_en: row.title,
      lang: 'en',
    })));
    return;
  }

  if (url.pathname.includes('/articles')) {
    const order = url.searchParams.get('order') || '';
    if (url.searchParams.get('select') === 'id') {
      const group = url.searchParams.get('id').slice(4, -1).split(',').map(Number);
      const suffix = url.searchParams.get('or').match(/^\(content(_en|_fil)?\.match/)[1] || '';
      sendJson(res, articleRows.filter(row => group.includes(row.id) &&
        (row['content' + suffix] || row['content_html' + suffix])).map(({ id }) => ({ id })));
      return;
    }
    sendJson(res, order.includes('published_at.desc') ? [articleRows[1]] : articleRows);
    return;
  }

  sendJson(res, []);
});

const host = 'http://127.0.0.1:34761';

function request(path, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({
      hostname: '127.0.0.1',
      port: 34761,
      path,
      method: 'GET',
      headers,
    }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => {
        const body = Buffer.concat(chunks).toString('utf8');
        resolve({
          status: res.statusCode,
          headers: { get: (name) => res.headers[name.toLowerCase()] || null },
          text: async () => body,
        });
      });
    });
    req.on('error', reject);
    req.end();
  });
}

function locs(xml) {
  return [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1]);
}

db.listen(34762, '127.0.0.1', async () => {
  const app = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', '34761', '-H', '127.0.0.1'], {
    env: {
      PATH: process.env.PATH,
      NODE_ENV: 'production',
      NEXT_TELEMETRY_DISABLED: '1',
      SUPABASE_URL: 'http://127.0.0.1:34762',
      SUPABASE_SERVICE_KEY: 'local-fixture',
    },
    stdio: 'inherit',
  });

  try {
    for (let i = 0; i < 80; i += 1) {
      try {
        await request('/robots.txt');
        break;
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
    }

    const robots = await request('/robots.txt');
    assert.equal(robots.status, 200);
    const robotsBody = await robots.text();
    for (const line of [
      'Sitemap: https://www.hashspring.com/sitemap.xml',
      'Sitemap: https://www.hashspring.com/news-sitemap.xml',
      'Sitemap: https://www.hashspring.com/sitemap-archive/index.xml',
      'Sitemap: https://www.hashspring.com/sitemap/0.xml',
    ]) {
      assert(robotsBody.includes(line), line);
    }
    assert(!robotsBody.includes('Sitemap: https://www.hashspring.com/sitemap/1.xml'));
    assert(!robotsBody.includes('Sitemap: https://www.hashspring.com/sitemap/2.xml'));
    assert(!robotsBody.includes('Sitemap: https://www.hashspring.com/sitemap/3.xml'));

    const apex = await request('/zh?foo=bar', {
      Host: 'hashspring.com',
      'X-Forwarded-Proto': 'https',
    });
    assert.equal(apex.status, 308, 'apex https redirect is permanent');
    assert.equal(apex.headers.get('location'), 'https://www.hashspring.com/zh?foo=bar');

    const sitemap = await request('/sitemap.xml');
    assert.equal(sitemap.status, 200);
    const sitemapXml = await sitemap.text();
    assert(sitemapXml.includes('<urlset'));
    const mainLocs = new Set(locs(sitemapXml));
    assert(mainLocs.has('https://www.hashspring.com/en/analysis/newer-analysis-story'));
    assert(!mainLocs.has('https://www.hashspring.com/zh/analysis/older-analysis-story'));

    assert(mainLocs.has('https://www.hashspring.com/fil/analysis/newer-analysis-story'));
    assert(!mainLocs.has('https://www.hashspring.com/zh/analysis/newer-analysis-story'));
    const numbered = await request('/sitemap/1.xml');
    assert.equal(numbered.status, 200);
    const numberedXml = await numbered.text();
    assert(numberedXml.includes('/fil/analysis/newer-analysis-story'));
    assert(!numberedXml.includes('/zh/analysis/newer-analysis-story'));
    const archiveIndex = await request('/sitemap-archive/index.xml');
    assert.equal(archiveIndex.status, 200);
    const archiveIndexXml = await archiveIndex.text();
    assert(archiveIndexXml.includes('<sitemapindex'));

    const archiveFlash = await request('/sitemap-archive/flash-0.xml');
    const archiveAnalysis = await request('/sitemap-archive/analysis-0.xml');
    assert.equal(archiveFlash.status, 200);
    assert.equal(archiveAnalysis.status, 200);
    const archiveLocs = [...locs(await archiveFlash.text()), ...locs(await archiveAnalysis.text())];
    for (const loc of archiveLocs) {
      assert(!mainLocs.has(loc), 'archive repeats ' + loc);
    }
    assert(archiveLocs.includes('https://www.hashspring.com/en/analysis/older-analysis-story'));
    assert(archiveLocs.includes('https://www.hashspring.com/zh/analysis/older-analysis-story'));
    assert(!archiveLocs.includes('https://www.hashspring.com/fil/analysis/older-analysis-story'));
    assert(archiveLocs.some((loc) => loc.includes('/flash/') && loc.includes('aaaa1111')));
    assert(!archiveLocs.includes('https://www.hashspring.com/en/analysis/newer-analysis-story'));

    const sitemap0 = await request('/sitemap/0.xml');
    assert.equal(sitemap0.status, 200);
    const sitemap0Xml = await sitemap0.text();
    assert(sitemap0Xml.includes('<urlset'));

    console.log('PASS robots sitemap declaration, permanent apex redirect, and archive overlap cleanup');
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  } finally {
    app.kill();
    db.close();
  }
});
