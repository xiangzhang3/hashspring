import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GET as sitemap } from '../src/app/sections-sitemap.xml/route';
import { GET as robotsTxt } from '../src/app/robots.txt/route';
import { GET as discovery } from '../src/app/llms.txt/route';
import robots from '../src/app/robots';
import { SITE_LOCALES, SITE_URL } from '../src/lib/seo';
import { sectionMetadata } from '../src/lib/sections';

const paths = ['', '/flashnews', '/about', '/market', '/trending'] as const;

test('section sitemap works without database access, excludes archive URLs and has no artificial dates', async () => {
  const response = sitemap();
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type') || '', /application\/xml/);
  const xml = await response.text();
  const urls = Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g), match => match[1]);
  const expected = SITE_LOCALES.flatMap(code => paths.map(path => SITE_URL + '/' + code + path));
  assert.deepEqual(urls.sort(), expected.sort());
  assert.doesNotMatch(xml, /<lastmod>|\/analysis|\/api\//);
  for (const name of ['sitemap.xml', 'news-sitemap.xml', 'sitemap-archive/index.xml', 'sections-sitemap.xml']) {
    const url = SITE_URL + '/' + name;
    assert.ok((await (await robotsTxt()).text()).includes('Sitemap: ' + url));
    assert.ok(robots().sitemap?.includes(url));
    assert.ok((await (await discovery()).text()).includes(url));
  }
});

test('all section titles are distinct, localized, and aligned with the canonical and language set', () => {
  const titles = new Set();
  for (const code of SITE_LOCALES) {
    for (const path of paths) {
      const meta = sectionMetadata(code, path);
      const url = SITE_URL + '/' + code + path;
      assert.equal(meta.alternates?.canonical, url);
      assert.equal(meta.openGraph?.url, url);
      assert.equal(meta.twitter?.title, meta.title);
      assert.equal(String(meta.title).split('HashSpring').length, 2);
      assert.ok(!titles.has(meta.title));
      titles.add(meta.title);
      const languages = new Map(Object.entries(meta.alternates?.languages || {}));
      for (const alt of SITE_LOCALES) {
        assert.equal(languages.get(alt), SITE_URL + '/' + alt + path);
      }
      assert.equal(languages.get('x-default'), SITE_URL + '/en' + path);
    }
  }
});
