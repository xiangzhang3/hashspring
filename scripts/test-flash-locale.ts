import assert from 'node:assert/strict';
import {
  pickLocalizedBody,
  pickLocalizedExcerpt,
  pickLocalizedTitle,
} from '../src/lib/flash-body';

const recentChineseSourceRow = {
  title: '数据：MOVE 现货价格约 29 分钟内飙升逾 20% 后回落',
  title_en: 'Data: MOVE spot surged over 20% within about 29 minutes before retreating',
  title_zh: '數據：MOVE 現貨價格約 29 分鐘內飆升逾 20% 後回落',
  description: 'PANews 12月26日消息，据OKX行情数据，MOVE/USDT现货价格从8:39分钟线收盘价0.00386 USDT上涨至9:08最高价0.004647 USDT，涨幅约20.39%。',
  description_en: '',
  description_zh: 'PANews 12月26日消息，據OKX行情數據，MOVE/USDT 現貨價格從8:39分鐘線收盤價0.00386 USDT上漲至9:08最高價0.004647 USDT，漲幅約20.39%。',
  body_en: 'PANews, December 26 — According to OKX market data, the spot price of MOVE/USDT rose from the 8:39 minute close price of 0.00386 USDT to the highest price of 0.004647 USDT at 9:08, an increase of approximately 20.39%.',
  body_zh: 'PANews 12月26日消息，据OKX行情数据，MOVE/USDT现货价格从8:39分钟线收盘价0.00386 USDT上涨至9:08最高价0.004647 USDT，涨幅约20.39%。',
};

const englishExcerpt = pickLocalizedExcerpt(recentChineseSourceRow, 'en');
assert.equal(pickLocalizedTitle(recentChineseSourceRow, 'en'), recentChineseSourceRow.title_en);
assert.match(englishExcerpt, /According to OKX market data/);
assert.doesNotMatch(englishExcerpt, /[\u4e00-\u9fff]/);
assert.equal(pickLocalizedBody(recentChineseSourceRow, 'en'), recentChineseSourceRow.body_en);

const chineseExcerpt = pickLocalizedExcerpt(recentChineseSourceRow, 'zh');
assert.equal(pickLocalizedTitle(recentChineseSourceRow, 'zh'), recentChineseSourceRow.title_zh);
assert.match(chineseExcerpt, /[\u4e00-\u9fff]/);
assert.equal(pickLocalizedBody(recentChineseSourceRow, 'zh'), recentChineseSourceRow.body_zh);

const missingEnglish = {
  title: '仅有中文标题',
  title_en: '',
  title_zh: '僅有中文標題',
  description: '这是一段中文摘要，英文页不得回退显示。',
  description_en: '',
  description_zh: '這是一段中文摘要。',
  body_en: '',
  body_zh: '这是一段中文正文，英文页不得回退显示。',
};

assert.equal(pickLocalizedTitle(missingEnglish, 'en'), '');
assert.equal(pickLocalizedExcerpt(missingEnglish, 'en'), '');
assert.equal(pickLocalizedBody(missingEnglish, 'en'), '');
assert.equal(pickLocalizedTitle(missingEnglish, 'zh'), missingEnglish.title_zh);
assert.equal(pickLocalizedExcerpt(missingEnglish, 'zh'), missingEnglish.description_zh);
assert.equal(pickLocalizedBody(missingEnglish, 'zh'), missingEnglish.body_zh);

const storedEnglishExcerpt = {
  ...recentChineseSourceRow,
  description_en: 'MOVE spot jumped more than 20% in about 29 minutes before easing.',
};
assert.equal(
  pickLocalizedExcerpt(storedEnglishExcerpt, 'en'),
  storedEnglishExcerpt.description_en,
);

const englishBodyWithChineseName = {
  ...recentChineseSourceRow,
  body_en: 'PANews, December 25 — Vitalik commented on the bilingual poem and compared it with the Xuanji Tu (璇玑图).',
};
assert.equal(pickLocalizedBody(englishBodyWithChineseName, 'en'), englishBodyWithChineseName.body_en);
assert.match(pickLocalizedExcerpt(englishBodyWithChineseName, 'en'), /Vitalik commented/);

const chineseEnglishBody = {
  ...recentChineseSourceRow,
  title_en: 'Important News from Last Night and This Morning (December 25 - December 26)',
  body_en: '某钱包数小时内从Coinbase提取约8000万美元资产，兑换3.8万枚ETH及1870万枚DAI。过去数小时内，某钱包从Coinbase提取约8000万美元资产，其中主要为USDC。',
};
assert.equal(pickLocalizedTitle(chineseEnglishBody, 'en'), chineseEnglishBody.title_en);
assert.equal(pickLocalizedBody(chineseEnglishBody, 'en'), '');
assert.equal(pickLocalizedExcerpt(chineseEnglishBody, 'en'), '');
assert.equal(pickLocalizedBody(chineseEnglishBody, 'zh'), chineseEnglishBody.body_zh);

console.log('flash locale pickers passed');
