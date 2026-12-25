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
      if (mapped.endsWith('.ts') || fs.existsSync(mapped + '.ts')) return load(mapped + (mapped.endsWith('.ts') ? '' : '.ts'), stubs);
      return load(mapped, stubs);
    }
    if (name.startsWith('./')) {
      const mapped = path.join(path.dirname(file), name);
      if (fs.existsSync(mapped + '.ts')) return load(mapped + '.ts', stubs);
      return load(mapped, stubs);
    }
    return require(name);
  };
  new Function('exports', 'require', js)(exports, localRequire);
  return exports;
}

const english = load('src/lib/article-english.ts');
const authors = load('src/lib/authors.ts');
let translateCalls = 0;
const localization = load('src/lib/server/article-localization.ts', {
  '@/lib/api/translate': {
    translateBatch: async () => {
      translateCalls += 1;
      throw new Error('detail pages must not translate on request');
    },
  },
  '@/lib/authors': authors,
  '@/lib/article-english': english,
  '@/lib/i18n': {},
});

const chineseArticle = {
  title: '链上美股有九家发行方，上市最多的为何不是规模最大的',
  excerpt: '特约作者Samir 的判断是：上市数量最多的发行方，不是市值最大的发行方。',
  content: '特约作者Samir 的判断是：上市数量最多的发行方，不是市值最大的发行方。链上美股也不能用一个成交额概括。',
  content_html: '<p>特约作者Samir 的判断是：上市数量最多的发行方，不是市值最大的发行方。</p>',
  locale: 'zh',
};

async function test() {
  assert.equal(english.PRIORITY_ENGLISH_BACKFILL_SLUGS[0], 'tokenized-equities-nine-issuers-most-listings-not-largest-samir');
  assert.equal(english.PRIORITY_ENGLISH_BACKFILL_SLUGS.length, 13);
  assert.equal(english.hasStoredEnglishBody({ title_en: 'English title', excerpt_en: 'English excerpt' }), false);
  assert.equal(english.needsStoredEnglish(chineseArticle), true);

  const pending = await localization.localizeArticleDetail({
    ...chineseArticle,
    title_en: 'There Are Nine Issuers of On-Chain US Stocks',
    excerpt_en: 'The issuer with the most listings is not the largest.',
  }, 'en');
  assert.equal(pending.englishPending, true);
  assert.equal(pending.title, 'There Are Nine Issuers of On-Chain US Stocks');
  assert.equal(pending.content, '');
  assert.equal(pending.content_html, '');
  assert.equal(/[\u4e00-\u9fff]/.test(pending.content + pending.content_html + pending.excerpt), false);
  assert.equal(translateCalls, 0);

  const missingAll = await localization.localizeArticleDetail(chineseArticle, 'en');
  assert.equal(missingAll.englishPending, true);
  assert.equal(missingAll.title, 'English translation pending');
  assert.equal(/[\u4e00-\u9fff]/.test(missingAll.title + missingAll.content + missingAll.excerpt), false);
  assert.equal(translateCalls, 0);

  const stored = await localization.localizeArticleDetail({
    ...chineseArticle,
    title_en: 'There Are Nine Issuers of On-Chain US Stocks',
    excerpt_en: 'The issuer with the most listings is not the largest.',
    content_en: 'Guest author Samir argues that listing count is not the same as scale.',
    content_html_en: '<p>Guest author Samir argues that listing count is not the same as scale.</p>',
  }, 'en');
  assert.equal(stored.englishPending, undefined);
  assert.equal(stored.title, 'There Are Nine Issuers of On-Chain US Stocks');
  assert.match(stored.content, /Guest author Samir/);
  assert.match(stored.content_html, /Guest author Samir/);
  assert.equal(/[\u4e00-\u9fff]/.test(stored.title + stored.excerpt + stored.content), false);

  const englishSource = await localization.localizeArticleDetail({
    title: 'Bitcoin traders cling to hedges',
    excerpt: 'Traders kept hedges in place.',
    content: 'Bitcoin traders clung to hedges as expiry approached.',
    content_html: '<p>Bitcoin traders clung to hedges as expiry approached.</p>',
    locale: 'zh',
  }, 'en');
  assert.equal(englishSource.title, 'Bitcoin traders cling to hedges');
  assert.match(englishSource.content, /Bitcoin traders clung/);

  const zh = await localization.localizeArticleDetail(chineseArticle, 'zh');
  assert.equal(zh.title, chineseArticle.title);
  assert.match(zh.content, /链上美股|特约作者Samir/);

  const filFromEnglish = await localization.localizeArticleDetail({
    ...chineseArticle,
    title_en: 'There Are Nine Issuers of On-Chain US Stocks',
    excerpt_en: 'The issuer with the most listings is not the largest.',
    content_en: 'Guest author Samir argues that listing count is not the same as scale.',
    content_html_en: '<p>Guest author Samir argues that listing count is not the same as scale.</p>',
  }, 'fil');
  assert.equal(filFromEnglish.title, 'There Are Nine Issuers of On-Chain US Stocks');
  assert.match(filFromEnglish.content, /Guest author Samir/);
  assert.equal(/[\u4e00-\u9fff]/.test(filFromEnglish.title + filFromEnglish.content), false);

  const listed = await localization.localizeArticleList([{
    ...chineseArticle,
    title_en: 'There Are Nine Issuers of On-Chain US Stocks',
    excerpt_en: 'The issuer with the most listings is not the largest.',
    tags: ['分析'],
    author: '特约作者Samir',
  }], 'en');
  assert.equal(listed[0].title, 'There Are Nine Issuers of On-Chain US Stocks');
  assert.equal(listed[0].excerpt, 'The issuer with the most listings is not the largest.');
  assert.deepEqual(listed[0].tags, ['Analysis']);
  assert.equal(listed[0].author, 'Samir');
  assert.equal(translateCalls, 0);

  const listedWithoutBody = await localization.localizeArticleList([{
    title: chineseArticle.title,
    excerpt: chineseArticle.excerpt,
    title_en: 'There Are Nine Issuers of On-Chain US Stocks',
    excerpt_en: 'The issuer with the most listings is not the largest.',
    locale: 'zh',
    tags: ['分析'],
  }], 'en');
  assert.equal(listedWithoutBody[0].title, 'There Are Nine Issuers of On-Chain US Stocks');
  assert.equal(listedWithoutBody[0].excerpt, 'The issuer with the most listings is not the largest.');
  assert.equal(translateCalls, 0);

  const listedMissingEnglish = await localization.localizeArticleList([{
    ...chineseArticle,
    tags: ['分析'],
  }], 'en');
  assert.equal(listedMissingEnglish[0].title, 'English translation pending');
  assert.equal(/[\u4e00-\u9fff]/.test(listedMissingEnglish[0].title + listedMissingEnglish[0].excerpt), false);
  assert.deepEqual(listedMissingEnglish[0].tags, ['Analysis']);
  assert.equal(translateCalls, 0);

  const zhListed = await localization.localizeArticleList([{
    ...chineseArticle,
    tags: ['分析'],
    author: '特约作者Samir',
  }], 'zh');
  assert.equal(zhListed[0].title, chineseArticle.title);
  assert.deepEqual(zhListed[0].tags, ['分析']);
  assert.equal(zhListed[0].author, 'Samir');

  const taggedDetail = await localization.localizeArticleDetail({
    ...chineseArticle,
    title_en: 'There Are Nine Issuers of On-Chain US Stocks',
    excerpt_en: 'The issuer with the most listings is not the largest.',
    content_en: 'Guest author Samir argues that listing count is not the same as scale.',
    tags: ['分析'],
    author: '特约作者Samir',
  }, 'en');
  assert.deepEqual(taggedDetail.tags, ['Analysis']);
  assert.equal(taggedDetail.author, 'Samir');
  assert.equal(english.localizeTag('分析', 'en'), 'Analysis');
  assert.equal(english.localizeTag('分析', 'zh'), '分析');

  console.log('English article localization checks passed');
}

test().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
