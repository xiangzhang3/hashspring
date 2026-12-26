/**
 * HashSpring Local Worker
 *
 * 自动抓取 37+ 内容源，AI 翻译 + 分析 + 评论，写入 Supabase
 * 含错误自动检测 + 12小时内容补充
 *
 * 使用: cd worker && npm install && node index.js
 * 单次运行: node index.js --once
 */
import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';
import { ANALYSIS_SOURCE_NAMES, fetchAllSources, fetchRedditCrypto } from './sources.js';
import { aiClassifyBatch, aiTranslate, aiProcessBatch, aiFillEmpty } from './ai.js';

// ─── Config ─────────────────────────────────────────────────
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_KEY;
const FETCH_INTERVAL = parseInt(process.env.FETCH_INTERVAL || '60', 10) * 1000;
const ONCE = process.argv.includes('--once');

// Telegram 推送配置
const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
const TELEGRAM_CHANNEL_ID = process.env.TELEGRAM_CHANNEL_ID || '';
const telegramPushed = new Set(); // 已推送的 content_hash，防止重复

// IndexNow 配置 — 新内容发布后通知搜索引擎加速收录
const SITE_URL = process.env.SITE_URL || 'https://www.hashspring.com';
const INDEXNOW_API_URL = process.env.VERCEL_URL
  ? `https://${process.env.VERCEL_URL}/api/indexnow`
  : `${SITE_URL}/api/indexnow`;
const CRON_SECRET = process.env.CRON_SECRET || '';

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('❌ 缺少 SUPABASE_URL 或 SUPABASE_SERVICE_KEY，请检查 .env');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

// ─── 错误追踪 ───────────────────────────────────────────────
const errorTracker = {
  consecutive: 0,       // 连续失败次数
  lastError: null,
  sourceErrors: {},     // 每个源的失败统计
  totalSuccess: 0,
  totalFail: 0,
};

function reportError(stage, error, context = '') {
  const ts = new Date().toLocaleString('zh-CN', { hour12: false });
  console.error(`\n${'═'.repeat(60)}`);
  console.error(`❌ 错误报告 [${ts}]`);
  console.error(`   阶段: ${stage}`);
  console.error(`   错误: ${error}`);
  if (context) console.error(`   上下文: ${context}`);
  console.error(`   连续失败: ${errorTracker.consecutive} 次`);
  console.error(`${'═'.repeat(60)}\n`);
}

// ─── 标题清洗：去除末尾句号（快讯标题不需要句号） ────────────
function cleanTitle(title) {
  if (!title) return title;
  return title.replace(/[.。．]+\s*$/, '').trim();
}

function generateArticleSlug(title, hash) {
  const slug = (title || '')
    .toLowerCase()
    .replace(/\$([a-z0-9]+)/g, '$1')
    .replace(/[^\w\u4e00-\u9fff\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
  const shortHash = hash.replace(/^h/, '').slice(0, 8);
  return slug ? `${slug}-${shortHash}` : `analysis-${shortHash}`;
}

function buildHtmlParagraphs(text) {
  if (!text) return '';
  return text
    .split(/\n{2,}/)
    .map(part => part.trim())
    .filter(Boolean)
    .map(part => `<p>${part.replace(/\n/g, '<br/>')}</p>`)
    .join('\n');
}

function buildArticleExcerpt(description, bodyText) {
  const source = (description || bodyText || '').trim();
  if (!source) return '';
  return source.length > 180 ? `${source.slice(0, 177)}...` : source;
}

// ─── IndexNow：通知搜索引擎新 URL ─────────────────────────
function generateFlashSlug(titleEn, contentHash) {
  const slug = (titleEn || '')
    .toLowerCase()
    .replace(/\$([a-z0-9]+)/g, '$1')
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
  const shortHash = (contentHash || '').replace(/^h/, '').slice(0, 8);
  return slug ? `${slug}-${shortHash}` : contentHash;
}

async function notifyIndexNow(flashRecords, articleRecords) {
  const urls = [];
  const locales = ['en', 'zh', 'fil'];

  // Flash news URLs
  for (const rec of flashRecords) {
    const slug = generateFlashSlug(rec.title_en || rec.title, rec.content_hash);
    for (const loc of locales) {
      urls.push(`${SITE_URL}/${loc}/flash/${slug}`);
    }
  }

  // Article URLs
  for (const rec of articleRecords) {
    if (rec.slug) {
      for (const loc of locales) {
        urls.push(`${SITE_URL}/${loc}/analysis/${rec.slug}`);
      }
    }
  }

  if (urls.length === 0) return;

  // Cap at 100 URLs per submission (IndexNow limit per batch)
  const batch = urls.slice(0, 100);

  try {
    const res = await fetch(INDEXNOW_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(CRON_SECRET ? { 'x-api-key': CRON_SECRET } : {}),
      },
      body: JSON.stringify({ urls: batch }),
    });
    console.log(`  🔍 IndexNow: 提交 ${batch.length} 个 URL，状态 ${res.status}`);
  } catch (err) {
    console.warn(`  ⚠️ IndexNow 通知失败: ${err.message}`);
  }
}

async function upsertContentIntake(records) {
  if (!records.length) return { error: null };
  return await supabase
    .from('content_intake')
    .upsert(records, { onConflict: 'content_hash', ignoreDuplicates: false });
}

async function fetchExistingContentHashes(hashes) {
  try {
    const { data, error } = await supabase
      .from('content_intake')
      .select('content_hash, route_status')
      .in('content_hash', hashes);

    if (!error) {
      return new Set((data || [])
        .filter(row => row.route_status === 'published' || row.route_status === 'routed')
        .map(row => row.content_hash));
    }
  } catch {}

  const fallbackSet = new Set();
  try {
    const { data } = await supabase
      .from('flash_news')
      .select('content_hash')
      .in('content_hash', hashes);
    (data || []).forEach(row => fallbackSet.add(row.content_hash));
  } catch {}

  return fallbackSet;
}

async function markContentIntakePublished(hashes, routeMap, articleSlugMap = {}) {
  for (const hash of hashes) {
    const patch = {
      route_status: 'published',
      published_at: new Date().toISOString(),
      published_target: routeMap[hash] || null,
      article_slug: articleSlugMap[hash] || null,
    };
    await supabase
      .from('content_intake')
      .update(patch)
      .eq('content_hash', hash);
  }
}

const ANALYSIS_TITLE_PATTERNS = [
  /\b(deep dive|in-depth|explained|comprehensive guide)\b/i,
  /\b(analysis|outlook|forecast|commentary|opinion)\b/i,
  /\b(weekly recap|monthly report|quarterly review|market review)\b/i,
  /\btruly (undervalued|overvalued)\b/i,
  /\b(bull case|bear case)\b/i,
  /\b(safe from quantum|quantum.resistant)\b/i,
  /\bway to make .+ safe\b/i,
  /\bpart [IVX\d]+:/i,
  /(研报|研究报告|深度解读|周报|月报|季报|市场展望)/i,
];

function isAnalysisLikeItem(item) {
  if (item?.source && ANALYSIS_SOURCE_NAMES.has(item.source)) return true;
  // Only check title for analysis patterns — description can be long for any item
  const title = item?.title || '';
  return ANALYSIS_TITLE_PATTERNS.some((pattern) => pattern.test(title));
}

// ─── Deduplication ──────────────────────────────────────────
function contentHash(title, source) {
  const str = `${title.toLowerCase().replace(/\s+/g, '')}:${source}`;
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const chr = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + chr;
    hash |= 0;
  }
  return `h${Math.abs(hash).toString(36)}`;
}

// ─── 交易所内容限流 ─────────────────────────────────────────
// ⚠️ 核心规则：只有 Binance 和 OKX 实时推送单条，其余所有交易所一律走日报汇总
// 实时推送（不限流）：Binance, OKX
// 日报交易所（完全不入库单条，靠日报汇总）：Bitget, LBank, KuCoin, MEXC, Gate.io, HTX, Coinbase, Bybit, Upbit, Bithumb, Hyperliquid, Aster
const RATE_LIMIT_HOURS = 4;
const rateLimitCache = {}; // { source: lastPushTimestamp }

function isListingNews(title) {
  const listingKeywords = [
    /list/i, /上线/i, /launch/i, /new\s+pair/i, /trading\s+pair/i,
    /开通.*交易/i, /open.*trading/i, /will\s+list/i, /spot.*listing/i,
    /perpetual.*listing/i, /futures.*listing/i, /新增.*交易对/i,
    /adds?\s+/i, /now\s+available/i,
  ];
  return listingKeywords.some(re => re.test(title));
}

function isDelistingNews(title) {
  const delistKeywords = [/delist/i, /下架/i, /remove/i, /removal/i, /下线/i];
  return delistKeywords.some(re => re.test(title));
}

function isFunctionalNews(title) {
  const funcKeywords = [
    /maintenance/i, /upgrade/i, /维护/i, /升级/i, /suspend/i, /resume/i,
    /暂停/i, /恢复/i, /deposit/i, /withdraw/i, /充值/i, /提币/i,
    /airdrop/i, /空投/i, /fork/i, /snapshot/i, /快照/i,
  ];
  return funcKeywords.some(re => re.test(title));
}

/**
 * 对限流交易所的内容进行过滤
 * @param {Array} items - 去重后的新内容
 * @returns {Array} - 过滤后的内容
 */
async function applyExchangeRateLimit(items, supabaseClient) {
  // 日报交易所：完全屏蔽单条入库，全部走日报汇总
  // maxPerWindow: 0 = 完全不推单条
  const RATE_LIMITED_SOURCES = {
    'Bitget':      { maxPerWindow: 0, listingOnly: false },
    'LBank':       { maxPerWindow: 0, listingOnly: false },
    'KuCoin':      { maxPerWindow: 0, listingOnly: false },
    'MEXC':        { maxPerWindow: 0, listingOnly: false },
    'Gate.io':     { maxPerWindow: 0, listingOnly: false },
    'HTX':         { maxPerWindow: 0, listingOnly: false },
    'Coinbase':    { maxPerWindow: 0, listingOnly: false },
    'Bybit':       { maxPerWindow: 0, listingOnly: false },
    'Upbit':       { maxPerWindow: 0, listingOnly: false },
    'Bithumb':     { maxPerWindow: 0, listingOnly: false },
    'Hyperliquid': { maxPerWindow: 0, listingOnly: false },
    'Aster':       { maxPerWindow: 0, listingOnly: false },
  };

  const rateLimitedItems = items.filter(item => item.source in RATE_LIMITED_SOURCES);
  const normalItems = items.filter(item => !(item.source in RATE_LIMITED_SOURCES));

  if (rateLimitedItems.length === 0) return items;

  // 查询过去4小时内已推送的限流源内容
  const fourHoursAgo = new Date(Date.now() - RATE_LIMIT_HOURS * 60 * 60 * 1000).toISOString();
  const recentPushed = {};

  for (const source of Object.keys(RATE_LIMITED_SOURCES)) {
    const { data } = await supabaseClient
      .from('flash_news')
      .select('title,pub_date')
      .eq('source', source)
      .gte('pub_date', fourHoursAgo)
      .order('pub_date', { ascending: false });

    recentPushed[source] = data || [];
  }

  const kept = [];
  const skipped = [];

  for (const source of Object.keys(RATE_LIMITED_SOURCES)) {
    const config = RATE_LIMITED_SOURCES[source];
    const sourceItems = rateLimitedItems.filter(item => item.source === source);
    const alreadyPushed = recentPushed[source].length;

    if (sourceItems.length === 0) continue;

    // LBank: 只推送上线信息
    let candidates = sourceItems;
    if (config.listingOnly) {
      candidates = sourceItems.filter(item => isListingNews(item.title));
      const lbankSkipped = sourceItems.filter(item => !isListingNews(item.title));
      skipped.push(...lbankSkipped);
    }

    // 已经在4小时窗口内推送过了 → 检查是否还有配额
    if (alreadyPushed >= config.maxPerWindow) {
      skipped.push(...candidates);
      console.log(`  🚫 ${source}: 4小时内已推送 ${alreadyPushed} 条，跳过 ${candidates.length} 条新内容`);
      continue;
    }

    const slotsLeft = config.maxPerWindow - alreadyPushed;

    // 优先级排序：上线 > 功能性 > 下架 > 其他
    candidates.sort((a, b) => {
      const priority = (item) => {
        if (isListingNews(item.title)) return 0;
        if (isFunctionalNews(item.title)) return 1;
        if (isDelistingNews(item.title)) return 2;
        return 3;
      };
      return priority(a) - priority(b);
    });

    const toKeep = candidates.slice(0, slotsLeft);
    const toSkip = candidates.slice(slotsLeft);
    kept.push(...toKeep);
    skipped.push(...toSkip);

    if (toKeep.length > 0) {
      console.log(`  ✅ ${source}: 推送 ${toKeep.length} 条 (${toKeep.map(i => i.title.slice(0, 30)).join('; ')})`);
    }
    if (toSkip.length > 0) {
      console.log(`  🚫 ${source}: 限流跳过 ${toSkip.length} 条`);
    }
  }

  if (skipped.length > 0) {
    console.log(`  📊 交易所限流: 保留 ${kept.length} 条, 跳过 ${skipped.length} 条`);
  }

  return [...normalItems, ...kept];
}

// ─── Main Fetch Cycle ───────────────────────────────────────
let cycleCount = 0;
let isRunning = false;

async function runCycle() {
  if (isRunning) {
    console.log('  ⏳ 上一轮还在运行，跳过...');
    return;
  }
  isRunning = true;
  cycleCount++;
  const start = Date.now();
  console.log(`\n🔄 [Cycle ${cycleCount}] ${new Date().toLocaleString()} — 开始抓取...`);

  try {
    // 1. 抓取所有源
    const rawItems = await fetchAllSources();
    console.log(`  📥 抓取到 ${rawItems.length} 条原始内容`);

    if (rawItems.length === 0) {
      errorTracker.consecutive++;
      reportError('抓取阶段', '所有源返回0条内容', '网络可能不通或所有源挂了');
      return;
    }

    // 过滤：只保留过去12小时内的内容
    const twelveHoursAgo = Date.now() - 12 * 60 * 60 * 1000;
    const recentItems = rawItems.filter(item => {
      try {
        const pubTime = new Date(item.pubDate).getTime();
        return pubTime > twelveHoursAgo || isNaN(pubTime); // 无日期的也保留
      } catch {
        return true;
      }
    });
    console.log(`  ⏰ ${recentItems.length} 条在12小时内（过滤掉 ${rawItems.length - recentItems.length} 条旧内容）`);

    const flashCandidates = recentItems.filter(item => !isAnalysisLikeItem(item));
    if (flashCandidates.length !== recentItems.length) {
      console.log(`  🧭 分类过滤: 拦截 ${recentItems.length - flashCandidates.length} 条分析型内容，不写入 flash_news`);
    }

    // 1.5 所有内容先进入统一内容库 content_intake
    const rawIntakeRecords = recentItems.map(item => {
      const hash = contentHash(item.title, item.source);
      const isEn = !/[\u4e00-\u9fff]/.test(item.title || '');
      return {
        content_hash: hash,
        raw_title: cleanTitle(item.title || ''),
        raw_description: item.description || '',
        source: item.source || '',
        source_type: item.sourceType || 'rss',
        link: item.link || '',
        pub_date: item.pubDate || new Date().toISOString(),
        lang: isEn ? 'en' : 'zh',
        route_status: 'pending',
      };
    });
    const { error: intakeErr } = await upsertContentIntake(rawIntakeRecords);
    if (intakeErr) {
      reportError('内容总库写入', intakeErr.message, `准备写入 ${rawIntakeRecords.length} 条 content_intake`);
    } else {
      console.log(`  🗂️ 统一内容库已接收 ${rawIntakeRecords.length} 条`);
    }

    // 2. 查询已有的 hash，避免重复发布（分批查询避免 URL 过长）
    const BATCH_QUERY = 50;
    const existingSet = new Set();
    for (let i = 0; i < flashCandidates.length; i += BATCH_QUERY) {
      const batch = flashCandidates.slice(i, i + BATCH_QUERY);
      const hashes = batch.map(item => contentHash(item.title, item.source));
      const existing = await fetchExistingContentHashes(hashes);
      existing.forEach(hash => existingSet.add(hash));
    }

    let newItems = flashCandidates.filter(item => {
      const hash = contentHash(item.title, item.source);
      return !existingSet.has(hash);
    });

    console.log(`  🆕 ${newItems.length} 条新内容（${flashCandidates.length - newItems.length} 条已存在）`);

    if (newItems.length === 0) {
      errorTracker.consecutive = 0; // 重置，因为流程正常只是没新内容
      console.log(`  ✅ 无新内容，耗时 ${Date.now() - start}ms`);
      return;
    }

    // 2.5 交易所限流（Bitget 4h最多1条优先上线，LBank 只推上线）
    newItems = await applyExchangeRateLimit(newItems, supabase);

    if (newItems.length === 0) {
      errorTracker.consecutive = 0;
      console.log(`  ✅ 限流后无新内容，耗时 ${Date.now() - start}ms`);
      return;
    }

    // 按时间排序：旧→新，先发旧的再发新的
    newItems.sort((a, b) => {
      try {
        return new Date(a.pubDate).getTime() - new Date(b.pubDate).getTime();
      } catch { return 0; }
    });

    // 3. AI 翻译（英文 ↔ 中文互译，批量高效）
    const enItems = newItems.filter(item => !/[\u4e00-\u9fff]/.test(item.title));
    const zhItems = newItems.filter(item => /[\u4e00-\u9fff]/.test(item.title));

    let zhTranslations = {};
    let enTranslations = {};

    try {
      if (enItems.length > 0) {
        console.log(`  🌐 翻译 ${enItems.length} 条英文 → 繁体中文...`);
        zhTranslations = await aiTranslate(enItems.map(i => i.title), 'zh');
      }
      if (zhItems.length > 0) {
        console.log(`  🌐 翻译 ${zhItems.length} 条中文 → 英文...`);
        enTranslations = await aiTranslate(zhItems.map(i => i.title), 'en');
      }
    } catch (aiErr) {
      reportError('AI 翻译', aiErr.message, `尝试翻译 ${enItems.length} 英 + ${zhItems.length} 中`);
    }

    // 4. AI 统一处理：分析 + 点评 + 中英正文（单次调用，替代原来的3次独立调用）
    //    先构建带翻译标题的 items，再统一调 aiProcessBatch
    const itemsForAI = newItems.map((item, idx) => {
      const isEn = !/[\u4e00-\u9fff]/.test(item.title);
      return {
        ...item,
        title_en: isEn ? item.title : (enTranslations[idx] || item.title),
        title_zh: isEn ? (zhTranslations[idx] || item.title) : item.title,
      };
    });

    let analyses = {};
    let comments = {};
    let bodies = {};
    let routeMap = {};
    let routeReasons = {};

    try {
      console.log(`  🧠 AI 分类 ${newItems.length} 条内容（flash / analysis）...`);
      const routeResult = await aiClassifyBatch(itemsForAI);
      routeMap = routeResult.routes;
      routeReasons = routeResult.reasons;
    } catch (classifyErr) {
      reportError('AI 分类', classifyErr.message, `尝试分类 ${newItems.length} 条内容`);
    }

    try {
      console.log(`  🤖 AI 全量处理 ${Math.min(newItems.length, 20)} 条（分析+点评+正文）...`);
      const aiResult = await aiProcessBatch(itemsForAI);
      analyses = aiResult.analyses;
      comments = aiResult.comments;
      bodies = aiResult.bodies;
    } catch (aiErr) {
      reportError('AI 处理', aiErr.message, 'AI 全量处理失败，使用空值继续');
    }

    // 5. 构建数据库记录
    const intakeRecords = newItems.map((item, idx) => {
      const hash = contentHash(item.title, item.source);
      const isEn = !/[\u4e00-\u9fff]/.test(item.title);

      // 来源信息已在前端文章底部的来源卡片中展示，body 里不再重复
      const desc = item.description || '';

      const bodyData = bodies[idx] || {};
      const route = routeMap[idx] || 'flash';

      return {
        content_hash: hash,
        raw_title: cleanTitle(item.title),
        title_en: cleanTitle(isEn ? item.title : (enTranslations[idx] || item.title)),
        title_zh: cleanTitle(isEn ? (zhTranslations[idx] || item.title) : item.title),
        raw_description: desc,
        body_en: bodyData.body_en || null,
        body_zh: bodyData.body_zh || null,
        link: item.link || '',
        source: item.source || '',
        source_type: item.sourceType || 'rss',
        category: classifyCategory(item.title),
        level: classifyLevel(item.title),
        pub_date: item.pubDate || new Date().toISOString(),
        analysis: analyses[idx] || null,
        comment: comments[idx] || null,
        lang: isEn ? 'en' : 'zh',
        ai_route: route,
        ai_route_reason: routeReasons[idx] || null,
        route_status: 'classified',
      };
    });

    const { error: classifyWriteErr } = await upsertContentIntake(intakeRecords);
    if (classifyWriteErr) {
      reportError('内容总库更新', classifyWriteErr.message, `回写 AI 分类结果 ${intakeRecords.length} 条`);
    }

    const flashRecords = [];
    const articleRecords = [];
    const articleSlugMap = {};
    const publishedRouteMap = {};

    intakeRecords.forEach((record) => {
      if(record.source_type==='rss'){
        const english=(record.body_en||'').split('\n\nSource:')[0];
        if((english.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g)||[]).length<200 ||
           ((record.body_zh||'').match(/[\u3400-\u9fff]/g)||[]).length<200)return;
      }
      if (record.ai_route === 'analysis') {
        const articleTitle = record.lang === 'zh' ? (record.title_zh || record.raw_title) : (record.title_en || record.raw_title);
        const articleBody = record.lang === 'zh'
          ? (record.body_zh || record.raw_description || record.analysis || '')
          : (record.body_en || record.raw_description || '');
        const articleSlug = generateArticleSlug(articleTitle, record.content_hash);
        const excerptZh = buildArticleExcerpt(record.raw_description, record.body_zh || record.analysis || '');
        const excerptEn = buildArticleExcerpt(record.raw_description, record.body_en || '');

        articleSlugMap[record.content_hash] = articleSlug;
        publishedRouteMap[record.content_hash] = 'analysis';

        articleRecords.push({
          slug: articleSlug,
          title: record.lang === 'zh' ? (record.title_zh || record.raw_title) : (record.title_en || record.raw_title),
          title_en: record.title_en || null,
          excerpt: record.lang === 'zh' ? excerptZh : excerptEn,
          excerpt_en: excerptEn || null,
          content: record.lang === 'zh' ? articleBody : (record.body_zh || ''),
          content_en: record.body_en || null,
          content_html: buildHtmlParagraphs(record.lang === 'zh' ? articleBody : (record.body_zh || '')),
          content_html_en: buildHtmlParagraphs(record.body_en || ''),
          category: 'analysis',
          author: record.source || 'HashSpring Desk',
          tags: [record.category || 'Crypto'].filter(Boolean),
          locale: record.lang === 'zh' ? 'zh' : 'en',
          source: record.source || '',
          source_url: record.link || '',
          published_at: record.pub_date,
          read_time: Math.max(1, Math.round((articleBody || '').length / 900)),
          views: 0,
          is_featured: false,
          is_published: true,
        });
      } else {
        publishedRouteMap[record.content_hash] = 'flash';
        flashRecords.push({
          content_hash: record.content_hash,
          title: record.raw_title,
          title_en: record.title_en,
          title_zh: record.title_zh,
          description: record.raw_description,
          body_en: record.body_en || null,
          body_zh: record.body_zh || null,
          link: record.link || '',
          source: record.source || '',
          source_type: record.source_type || 'rss',
          category: record.category || 'Crypto',
          level: record.level || 'blue',
          pub_date: record.pub_date || new Date().toISOString(),
          analysis: record.analysis || null,
          comment: record.comment || null,
          lang: record.lang || 'en',
        });
      }
    });

    let writeSuccess = 0;
    let writeFail = 0;
    const BATCH_WRITE = 50;

    for (let i = 0; i < flashRecords.length; i += BATCH_WRITE) {
      const batch = flashRecords.slice(i, i + BATCH_WRITE);
      const { error } = await supabase
        .from('flash_news')
        .upsert(batch, { onConflict: 'content_hash', ignoreDuplicates: true });

      if (error) {
        writeFail += batch.length;
        reportError('Flash 发布', error.message, `批次 ${i}-${i + batch.length}，共 ${batch.length} 条`);
      } else {
        writeSuccess += batch.length;
      }
    }

    for (let i = 0; i < articleRecords.length; i += BATCH_WRITE) {
      const batch = articleRecords.slice(i, i + BATCH_WRITE);
      const { error } = await supabase
        .from('articles')
        .upsert(batch, { onConflict: 'slug', ignoreDuplicates: true });

      if (error) {
        writeFail += batch.length;
        reportError('Analysis 发布', error.message, `批次 ${i}-${i + batch.length}，共 ${batch.length} 条`);
      } else {
        writeSuccess += batch.length;
        const missingEnglish = batch
          .filter(row => row.is_published && !(row.content_en || '').trim())
          .map(row => row.slug)
          .filter(Boolean);
        if (missingEnglish.length) {
          const site = (process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL || 'https://www.hashspring.com').replace(/\/$/, '');
          const secret = process.env.CRON_SECRET || '';
          if (secret) {
            fetch(site + '/api/cron/translate-articles', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + secret },
              body: JSON.stringify({ slugs: missingEnglish }),
            }).catch(err => console.warn('  ⚠️ Analysis English translation trigger failed:', err.message));
          } else {
            console.warn('  ⚠️ Analysis English translation skipped: CRON_SECRET is not set');
          }
        }
      }
    }

    await markContentIntakePublished(
      intakeRecords.map(record => record.content_hash),
      publishedRouteMap,
      articleSlugMap,
    );

    // 7. Telegram 推送（红色/橙色重要快讯立即推送到频道）
    try {
      await pushToTelegram(flashRecords);
    } catch (tgErr) {
      console.warn(`  ⚠️ Telegram 推送异常: ${tgErr.message}`);
    }

    // 8. IndexNow 通知搜索引擎抓取新页面（加速 Google/Bing 收录）
    if (writeSuccess > 0) {
      try {
        await notifyIndexNow(flashRecords, articleRecords);
      } catch (inErr) {
        console.warn(`  ⚠️ IndexNow 通知异常: ${inErr.message}`);
      }
    }

    const elapsed = Date.now() - start;
    console.log(`  ✅ 发布完成: flash ${flashRecords.length} 条, analysis ${articleRecords.length} 条, 成功 ${writeSuccess}, 失败 ${writeFail}, 耗时 ${elapsed}ms`);

    if (writeFail > 0) {
      errorTracker.consecutive++;
      errorTracker.totalFail += writeFail;
    } else {
      errorTracker.consecutive = 0;
    }
    errorTracker.totalSuccess += writeSuccess;

    // 连续失败报警
    if (errorTracker.consecutive >= 3) {
      console.error(`\n🚨🚨🚨 警告: 已连续 ${errorTracker.consecutive} 轮出错！请检查网络和 API 配置 🚨🚨🚨\n`);
    }

  } catch (err) {
    errorTracker.consecutive++;
    reportError('未知错误', err.message, err.stack?.split('\n')[1]?.trim());
  } finally {
    isRunning = false;
  }
}

// ─── Classification ─────────────────────────────────────────
const BREAKING_KW = ['hack', 'exploit', 'sec', 'etf', 'crash', 'surge', 'emergency', 'ban', 'approve', 'listing', 'delist', '暴跌', '暴涨', '被盗', '紧急', '批准', '上市'];
const IMPORTANT_KW = ['bitcoin', 'ethereum', 'btc', 'eth', 'regulation', 'fed', 'fomc', 'whale', 'airdrop', 'unlock', '比特币', '以太坊', '监管', '巨鲸'];

const CATEGORY_MAP = {
  BTC: ['bitcoin', 'btc', '$btc', '比特币'],
  ETH: ['ethereum', 'eth', '$eth', 'vitalik', '以太坊'],
  SOL: ['solana', 'sol', '$sol'],
  DeFi: ['defi', 'dex', 'tvl', 'aave', 'uniswap', 'lido', 'curve', 'compound'],
  NFT: ['nft', 'opensea', 'blur', 'ordinals', 'brc-20'],
  L2: ['layer 2', 'layer-2', 'l2', 'arbitrum', 'optimism', 'base', 'zksync', 'starknet'],
  Policy: ['sec', 'cftc', 'regulation', 'congress', 'senate', 'law', 'ban', 'policy', '监管', '法规'],
  Stable: ['stablecoin', 'usdt', 'usdc', 'tether', 'circle', 'dai'],
  AI: ['ai ', ' ai', 'artificial intelligence', 'chatgpt', 'openai', 'machine learning'],
  Exchange: ['binance', 'coinbase', 'okx', 'bybit', 'bitget', 'kraken', '交易所'],
  Meme: ['doge', 'shib', 'pepe', 'meme', 'floki', 'bonk', 'wif'],
};

function classifyLevel(title) {
  const lower = title.toLowerCase();
  if (BREAKING_KW.some(kw => lower.includes(kw))) return 'red';
  if (IMPORTANT_KW.some(kw => lower.includes(kw))) return 'orange';
  return 'blue';
}

function classifyCategory(title) {
  const lower = title.toLowerCase();
  for (const [cat, keywords] of Object.entries(CATEGORY_MAP)) {
    if (keywords.some(kw => lower.includes(kw))) return cat;
  }
  return 'Crypto';
}

// ─── Telegram 推送（全量推送：所有新内容同步到频道） ────────────────
async function pushToTelegram(records) {
  if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHANNEL_ID) return;

  // 全量推送：所有未推送过的新内容
  const toPush = records.filter(r => !telegramPushed.has(r.content_hash));
  if (toPush.length === 0) return;

  let pushed = 0;

  for (const item of toPush) {
    const levelLabel = item.level === 'red' ? '🔴 BREAKING | 突發'
      : item.level === 'orange' ? '🟠 IMPORTANT | 重要'
      : '🔵 NEWS | 快訊';
    const slug = (item.title_en || item.title || '')
      .toLowerCase().replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-').slice(0, 60);
    const shortHash = item.content_hash.replace(/^h/, '').slice(0, 8);
    const seoSlug = slug ? `${slug}-${shortHash}` : item.content_hash;

    const enUrl = `https://www.hashspring.com/en/flash/${encodeURIComponent(seoSlug)}`;
    const zhUrl = `https://www.hashspring.com/zh/flash/${encodeURIComponent(seoSlug)}`;
    const tag = `#${(item.category || 'Crypto').replace(/\s+/g, '')} #Crypto`;

    // 短链接：用 hashspring.com/s/ 重定向
    const shortUrl = `https://www.hashspring.com/s/${shortHash}`;
    const msg = [
      `${levelLabel} | ${item.category || 'Crypto'}`,
      '',
      `📰 ${item.title_zh || item.title}`,
      '',
      item.source ? `📌 來源：${item.source}` : '',
      `🔗 ${shortUrl}`,
    ].filter(Boolean).join('\n');

    try {
      const res = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: TELEGRAM_CHANNEL_ID,
          text: msg,
          disable_web_page_preview: false,
        }),
      });
      if (res.ok) {
        pushed++;
        telegramPushed.add(item.content_hash);
        // 控制缓存大小
        if (telegramPushed.size > 500) {
          const arr = Array.from(telegramPushed);
          for (let i = 0; i < 100; i++) telegramPushed.delete(arr[i]);
        }
      } else {
        const err = await res.text();
        console.warn(`    ⚠️ Telegram 推送失败: ${err.slice(0, 100)}`);
      }
      // Rate limit: 1 msg/sec
      await new Promise(r => setTimeout(r, 1100));
    } catch (e) {
      console.warn(`    ⚠️ Telegram 发送错误: ${e.message}`);
    }
  }

  if (pushed > 0) {
    console.log(`  📢 Telegram 推送 ${pushed} 条到 ${TELEGRAM_CHANNEL_ID}`);
  }
}

// ─── 交易所日报模型（Daily Digest） ──────────────────────────
/**
 * ⚠️ 核心规则：只有 Binance 和 OKX 实时推送单条新闻
 * 其余所有交易所一律走日报汇总，不入库单条
 * 日报汇总的交易所：每家独立时间槽，间隔5分钟，错峰推送
 *
 * 时间表（UTC）：
 *   09:00 Bybit
 *   09:05 Bitget
 *   09:10 Coinbase
 *   09:15 Gate.io
 *   09:20 KuCoin
 *   09:25 HTX
 *   09:30 LBank
 *   09:35 MEXC
 *   09:40 Upbit
 *   09:45 Bithumb
 *   09:50 Hyperliquid
 *   09:55 Aster
 *
 * 每家查询前24小时公告，分四类（上架/下架/公告/活动），写入 Supabase + 推 Telegram
 */
// ⚠️ 核心规则：只有 Binance 和 OKX 实时推送，其余一律走日报
const REALTIME_EXCHANGES = new Set(['Binance', 'Binance Alpha', 'Binance Futures', 'OKX']);

// 每家交易所独立调度：{ name, startHour, startMinute }
const DIGEST_SCHEDULE = [
  { name: 'Bybit',        hour: 9, minute: 0  },
  { name: 'Bitget',       hour: 9, minute: 5  },
  { name: 'Coinbase',     hour: 9, minute: 10 },
  { name: 'Gate.io',      hour: 9, minute: 15 },
  { name: 'KuCoin',       hour: 9, minute: 20 },
  { name: 'HTX',          hour: 9, minute: 25 },
  { name: 'LBank',        hour: 9, minute: 30 },
  { name: 'MEXC',         hour: 9, minute: 35 },
  { name: 'Upbit',        hour: 9, minute: 40 },
  { name: 'Bithumb',      hour: 9, minute: 45 },
  { name: 'Hyperliquid',  hour: 9, minute: 50 },
  { name: 'Aster',        hour: 9, minute: 55 },
];

// 记录每家交易所当天是否已生成日报: { 'Bybit': '2026-03-29', ... }
const digestGeneratedMap = {};

/**
 * 生成单个交易所的日报
 */
async function generateSingleExchangeDigest(exchange, todayStr, nowUTC) {
  console.log(`  📋 生成 ${exchange} 日报 (${todayStr})...`);

  const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  const { data: recentItems, error } = await supabase
    .from('flash_news')
    .select('title, title_en, title_zh, source, link, pub_date, category')
    .eq('source', exchange)
    .gte('pub_date', twentyFourHoursAgo)
    .order('pub_date', { ascending: true });

  if (error) {
    console.warn(`  ⚠️ ${exchange} 日报查询失败: ${error.message}`);
    return;
  }

  if (!recentItems || recentItems.length === 0) {
    console.log(`  ℹ️ ${exchange}: 过去24小时无公告，跳过`);
    return;
  }

  // 分类
  const data = { listings: [], delistings: [], special: [], activities: [] };
  for (const item of recentItems) {
    const t = (item.title || '').toLowerCase();
    if (/list|launch|new\s+(pair|token)|上线|上架|trading\s+pair|spot.*listing|perpetual.*listing|adds?\s+/i.test(t)) {
      data.listings.push(item);
    } else if (/delist|下架|remove|removal|下线/i.test(t)) {
      data.delistings.push(item);
    } else if (/event|campaign|reward|bonus|competition|活动|奖励|赛/i.test(t)) {
      data.activities.push(item);
    } else {
      data.special.push(item);
    }
  }

  const totalCount = data.listings.length + data.delistings.length + data.special.length + data.activities.length;
  if (totalCount === 0) return;

  // 构建结构化内容（带 section 标记，前端可解析渲染）
  const titleEn = `${exchange} Daily Digest — ${todayStr}`;
  const titleZh = `${exchange} 每日公告匯總 — ${todayStr}`;

  // 统计摘要
  const summaryEn = `${exchange} published ${totalCount} announcements in the past 24 hours: ${data.listings.length} new listings, ${data.delistings.length} delistings, ${data.special.length} announcements, and ${data.activities.length} events.`;
  const summaryZh = `${exchange} 過去 24 小時共發布 ${totalCount} 條公告：${data.listings.length} 項新上架、${data.delistings.length} 項下架、${data.special.length} 條公告、${data.activities.length} 項活動。`;

  // 生成分区内容，用 <!--SECTION:xxx--> 标记方便前端解析
  const sections = [];
  const sectionsZh = [];

  // 开头摘要段
  sections.push(`${summaryEn}`);
  sectionsZh.push(`${summaryZh}`);

  if (data.listings.length > 0) {
    const itemsEn = data.listings.map(i => {
      const title = i.title_en || i.title;
      const link = i.link ? ` [→](${i.link})` : '';
      return `• ${title}${link}`;
    }).join('\n');
    const itemsZh = data.listings.map(i => {
      const title = i.title_zh || i.title;
      const link = i.link ? ` [→](${i.link})` : '';
      return `• ${title}${link}`;
    }).join('\n');
    sections.push(`<!--SECTION:listings-->\n## 📈 New Listings (${data.listings.length})\n\n${itemsEn}`);
    sectionsZh.push(`<!--SECTION:listings-->\n## 📈 新上架 (${data.listings.length})\n\n${itemsZh}`);
  }
  if (data.delistings.length > 0) {
    const itemsEn = data.delistings.map(i => `• ${i.title_en || i.title}`).join('\n');
    const itemsZh = data.delistings.map(i => `• ${i.title_zh || i.title}`).join('\n');
    sections.push(`<!--SECTION:delistings-->\n## 📉 Delistings (${data.delistings.length})\n\n${itemsEn}`);
    sectionsZh.push(`<!--SECTION:delistings-->\n## 📉 下架 (${data.delistings.length})\n\n${itemsZh}`);
  }
  if (data.special.length > 0) {
    const itemsEn = data.special.map(i => `• ${i.title_en || i.title}`).join('\n');
    const itemsZh = data.special.map(i => `• ${i.title_zh || i.title}`).join('\n');
    sections.push(`<!--SECTION:announcements-->\n## 📌 Announcements (${data.special.length})\n\n${itemsEn}`);
    sectionsZh.push(`<!--SECTION:announcements-->\n## 📌 公告 (${data.special.length})\n\n${itemsZh}`);
  }
  if (data.activities.length > 0) {
    const itemsEn = data.activities.map(i => `• ${i.title_en || i.title}`).join('\n');
    const itemsZh = data.activities.map(i => `• ${i.title_zh || i.title}`).join('\n');
    sections.push(`<!--SECTION:activities-->\n## 🎯 Events & Activities (${data.activities.length})\n\n${itemsEn}`);
    sectionsZh.push(`<!--SECTION:activities-->\n## 🎯 活動 (${data.activities.length})\n\n${itemsZh}`);
  }

  // 尾部免责
  sections.push(`*Data sourced from ${exchange} official announcements. For reference only, not investment advice.*`);
  sectionsZh.push(`*資料來源於 ${exchange} 官方公告，僅供參考，不構成投資建議。*`);

  const bodyEn = sections.join('\n\n');
  const bodyZh = sectionsZh.join('\n\n');
  const digestHash = contentHash(`${exchange}-digest-${todayStr}`, 'digest');

  // 写入 Supabase
  const { error: writeErr } = await supabase
    .from('flash_news')
    .upsert({
      content_hash: digestHash,
      title: titleEn,
      title_en: titleEn,
      title_zh: titleZh,
      description: `Daily summary of ${exchange} announcements: ${data.listings.length} listings, ${data.delistings.length} delistings, ${data.special.length} announcements, ${data.activities.length} activities.`,
      body_en: bodyEn,
      body_zh: bodyZh,
      link: '',
      source: `${exchange} Digest`,
      source_type: 'digest',
      category: 'Exchange',
      level: 'blue',
      pub_date: nowUTC.toISOString(),
      analysis: null,
      comment: null,
      lang: 'en',
    }, { onConflict: 'content_hash', ignoreDuplicates: true });

  if (writeErr) {
    console.warn(`  ⚠️ ${exchange} 日报写入失败: ${writeErr.message}`);
  } else {
    console.log(`  ✅ ${exchange} 日报: ${data.listings.length} 上架, ${data.delistings.length} 下架, ${data.special.length} 公告, ${data.activities.length} 活动`);
  }

  // Telegram 推送
  if (TELEGRAM_BOT_TOKEN && TELEGRAM_CHANNEL_ID) {
    const slug = `${exchange.toLowerCase().replace(/[^a-z0-9]/g, '')}-daily-digest-${todayStr}`;
    const shortHash = digestHash.replace(/^h/, '').slice(0, 8);
    const seoSlug = `${slug}-${shortHash}`;

    const tgMsg = [
      `📋 ${exchange} 每日匯總 | Daily Digest`,
      `📅 ${todayStr}`,
      '',
      bodyZh.slice(0, 800),
      '',
      `🔗 中文: https://www.hashspring.com/zh/flash/${encodeURIComponent(seoSlug)}`,
      `🔗 EN: https://www.hashspring.com/en/flash/${encodeURIComponent(seoSlug)}`,
      '',

    ].join('\n');

    try {
      await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: TELEGRAM_CHANNEL_ID,
          text: tgMsg,
          disable_web_page_preview: true,
        }),
      });
    } catch (e) {
      console.warn(`  ⚠️ ${exchange} 日报 Telegram 推送失败: ${e.message}`);
    }
  }
}

/**
 * 调度器：每轮检查当前 UTC 时间，到了某家交易所的时间槽就生成该家日报
 * 每家每天只生成一次，5分钟间隔错峰推送到 Telegram，不刷屏
 */
async function generateExchangeDigest() {
  const nowUTC = new Date();
  const todayStr = nowUTC.toISOString().slice(0, 10);
  const h = nowUTC.getUTCHours();
  const m = nowUTC.getUTCMinutes();

  for (const slot of DIGEST_SCHEDULE) {
    // 还没到这家的时间
    if (h < slot.hour || (h === slot.hour && m < slot.minute)) continue;

    // 今天已经生成过了
    if (digestGeneratedMap[slot.name] === todayStr) continue;

    // 到点了且今天还没生成 → 执行
    digestGeneratedMap[slot.name] = todayStr;
    await generateSingleExchangeDigest(slot.name, todayStr, nowUTC);

    // 一轮只处理一家，下一家等下一轮 cycle（避免一次推太多）
    break;
  }
}

// ─── Reddit 每日热帖汇编（Top 10） ──────────────────────────
/**
 * 每天 UTC 10:00 汇编 Reddit r/cryptocurrency 热帖 Top 10
 * 按综合热度排序：upvotes + comments * 2 + awards * 10
 */
let lastRedditDigestDate = '';

async function generateRedditDigest() {
  const nowUTC = new Date();
  const todayStr = nowUTC.toISOString().slice(0, 10);

  if (todayStr === lastRedditDigestDate) return;
  if (nowUTC.getUTCHours() < 10) return;

  console.log(`\n📋 [Reddit Daily] 生成 ${todayStr} Reddit 热帖 Top 10...`);
  lastRedditDigestDate = todayStr;

  const posts = await fetchRedditCrypto();
  if (posts.length === 0) {
    console.log(`  ℹ️ Reddit 无法获取数据，跳过`);
    return;
  }

  // 取 Top 10
  const top10 = posts.slice(0, 10);

  const titleEn = `Reddit r/Cryptocurrency Daily Hot — ${todayStr}`;
  const titleZh = `Reddit 加密貨幣每日熱帖 — ${todayStr}`;

  const bodyEn = top10.map((p, i) =>
    `${i + 1}. ${p.title}\n   ⬆️ ${p.upvotes} upvotes | 💬 ${p.comments} comments | by u/${p.author}\n   🔗 ${p.link}`
  ).join('\n\n');

  const bodyZh = top10.map((p, i) =>
    `${i + 1}. ${p.title}\n   ⬆️ ${p.upvotes} 點讚 | 💬 ${p.comments} 評論 | by u/${p.author}\n   🔗 ${p.link}`
  ).join('\n\n');

  const digestHash = contentHash(`reddit-daily-${todayStr}`, 'reddit-digest');

  const { error } = await supabase
    .from('flash_news')
    .upsert({
      content_hash: digestHash,
      title: titleEn,
      title_en: titleEn,
      title_zh: titleZh,
      description: `Daily compilation of top 10 Reddit r/cryptocurrency posts by engagement.`,
      body_en: bodyEn,
      body_zh: bodyZh,
      link: 'https://reddit.com/r/cryptocurrency',
      source: 'Reddit Daily',
      source_type: 'digest',
      category: 'Crypto',
      level: 'blue',
      pub_date: nowUTC.toISOString(),
      analysis: null,
      comment: null,
      lang: 'en',
    }, { onConflict: 'content_hash', ignoreDuplicates: true });

  if (error) {
    console.warn(`  ⚠️ Reddit 日报写入失败: ${error.message}`);
  } else {
    console.log(`  ✅ Reddit Top 10 日报生成完成`);
  }

  // Telegram 推送
  if (TELEGRAM_BOT_TOKEN && TELEGRAM_CHANNEL_ID) {
    const shortList = top10.slice(0, 5).map((p, i) =>
      `${i + 1}. ${p.title.slice(0, 60)}${p.title.length > 60 ? '...' : ''} (⬆️${p.upvotes} 💬${p.comments})`
    ).join('\n');

    const slug = `reddit-cryptocurrency-daily-hot-${todayStr}`;
    const shortHash = digestHash.replace(/^h/, '').slice(0, 8);
    const seoSlug = `${slug}-${shortHash}`;

    const tgMsg = [
      `🔥 Reddit r/Cryptocurrency 每日熱帖`,
      `📅 ${todayStr}`,
      '',
      `熱門 Top 5:`,
      shortList,
      '',
      `🔗 完整榜單: https://www.hashspring.com/zh/flash/${encodeURIComponent(seoSlug)}`,
      `🔗 Full Top 10: https://www.hashspring.com/en/flash/${encodeURIComponent(seoSlug)}`,
      '',

    ].join('\n');

    try {
      await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: TELEGRAM_CHANNEL_ID,
          text: tgMsg,
          disable_web_page_preview: true,
        }),
      });
    } catch (e) {
      console.warn(`  ⚠️ Reddit 日报 Telegram 推送失败: ${e.message}`);
    }
  }
}

// ─── Startup ────────────────────────────────────────────────
console.log('');
console.log('╔══════════════════════════════════════════════════╗');
console.log('║  HashSpring Worker v3.0                          ║');
console.log('║  60+ 源 | AI翻译 | 去重 | 日报 | 自动发布      ║');
console.log('╚══════════════════════════════════════════════════╝');
console.log(`   Supabase: ${SUPABASE_URL}`);
console.log(`   抓取间隔: ${FETCH_INTERVAL / 1000}s`);
console.log(`   AI: ${process.env.ANTHROPIC_API_KEY ? '✅ 已配置' : '⚠️ 未配置（跳过翻译/分析）'}`);
console.log(`   Telegram: ${TELEGRAM_BOT_TOKEN ? '✅ ' + TELEGRAM_CHANNEL_ID : '⚠️ 未配置（跳过推送）'}`);
console.log(`   OpenNews: ${process.env.OPENNEWS_TOKEN ? '✅ 已配置' : '⚠️ 未配置（使用公开接口）'}`);
console.log(`   模式: ${ONCE ? '单次运行' : '持续运行'}`);
console.log('');

// 首轮：补充过去12小时的内容
console.log('📋 首轮运行：补充过去12小时未收录的内容...\n');
await runCycle();

// 首轮检查日报 + AI 回填
await generateExchangeDigest();
await generateRedditDigest();
await aiFillEmpty(supabase);

if (!ONCE) {
  console.log(`\n⏱️  每 ${FETCH_INTERVAL / 1000} 秒自动运行...（Ctrl+C 停止）`);
  console.log('   含交易所日报（UTC 09:00-09:30）+ Reddit 汇编（UTC 10:00）');
  console.log('   AI 回填每 100 轮执行一次（约5分钟）');
  console.log('   错误会自动检测并在终端报告\n');

  let loopCount = 0;
  setInterval(async () => {
    loopCount++;
    await runCycle();
    await generateExchangeDigest();
    await generateRedditDigest();
    // 每 100 轮执行一次 AI 回填（约5分钟一次，每次最多2条，避免 429）
    if (loopCount % 100 === 0) {
      try {
        await aiFillEmpty(supabase);
      } catch (e) {
        console.warn(`  ⚠️ AI 回填异常: ${e.message}`);
      }
    }
  }, FETCH_INTERVAL);
}
