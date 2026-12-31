// Keep subject selection separate from translation and publication checks.
type Candidate = {
  id: number; slug: string; title: string; title_en?: string;
  tags?: string[]; published_at: string;
};

const entities: Array<[string, RegExp]> = [
  ['trump-media', /trump media|特朗普媒[体體]|川普媒[体體]|\bdjt\b/i],
  ['wlfi', /world liberty financial|\bwlfi\b/i],
  ['trump-token', /\$trump\b|official trump|(?:特朗普|川普)代[币幣]/i],
  ['bitcoin', /\b(?:bitcoin|btc)\b|比特[币幣]/i],
  ['ethereum', /\b(?:ethereum|eth)\b|以太坊/i],
  ['solana', /\bsolana\b|索拉纳/i],
  ['nvidia', /\b(?:nvidia|nvda)\b|英[伟偉][达達]|輝達/i],
];
const events: Array<[string, RegExp]> = [
  ['transfer', /\b(?:transfers?|transferred|moves?|moved)\b|转账|轉帳|转入|轉入/i],
  ['treasury', /\b(?:holdings?|treasur(?:y|ies))\b|持[仓倉]|[储儲][备備]/i],
  ['payment-account', /\b(?:master accounts?|payment rails?)\b|支付[账帳][户戶]/i],
  ['etf', /\betfs?\b/i],
  ['pce', /\bpce\b|个人消费支出|個人消費支出/i],
  ['lawsuit', /\b(?:lawsuit|sued?|sues|litigation)\b|[诉訴][讼訟]|起[诉訴]/i],
];
const broad = /^(crypto|blockchain|news|markets?|analysis|hashspring|加密货币|加密貨幣|区块链|區塊鏈|分析|深度分析|新闻|新聞|市场|市場|快讯|快訊)$/i;
function signals(row: Candidate) {
  const text = [row.title, row.title_en].filter(Boolean).join(' ');
  const matches = (rules: typeof entities) => rules.filter(([, re]) => re.test(text)).map(([id]) => id);
  const subjects = matches(entities);
  // A token, company or family name alone is not a reference to the person.
  if (!subjects.some(x => ['trump-media', 'trump-token', 'wlfi'].includes(x)) &&
      !/trump family|donald trump jr|特朗普家族|川普家族/i.test(text) &&
      /donald trump|president trump|特朗普|川普/i.test(text)) subjects.push('donald-trump');
  const tags = (Array.isArray(row.tags) ? row.tags : []).filter(t => typeof t === 'string')
    .map(t => t.trim().toLowerCase()).filter(t => t && !broad.test(t) && !/^(trump|特朗普|川普)$/.test(t));
  return { subjects, events: matches(events), tags: Array.from(new Set(tags)) };
}

export function rankRelated<T extends Candidate>(current: Candidate, rows: T[]): T[] {
  const focus = signals(current);
  const overlap = (a: string[], b: string[]) => a.filter(x => b.includes(x)).length;
  const seen = new Set([current.slug]);
  return rows.flatMap(row => {
    if (!Number.isSafeInteger(row.id) || row.id === current.id || !row.slug || seen.has(row.slug)) return [];
    seen.add(row.slug);
    const other = signals(row);
    const subjects = overlap(focus.subjects, other.subjects);
    const tags = overlap(focus.tags, other.tags);
    if (!subjects && !tags) return [];
    const event = overlap(focus.events, other.events) > 0;
    const followUp = event && row.published_at > current.published_at;
    const score = 8 * subjects + Math.min(tags, 3) + (event ? 12 : 0) + (followUp ? 2 : 0);
    return [{ row, score }];
  }).sort((a,b) => b.score - a.score || b.row.published_at.localeCompare(a.row.published_at))
    .map(entry => entry.row);
}
