// Keep historical author URLs even when the editorial pen name changes.
const profiles = [
  { key: 'atlas', name: 'Ethan Tan', zh: '新加坡 · 全球行情與金融市場', en: 'Singapore · Global markets and finance', fil: 'Singapore · Pandaigdigang merkado at pananalapi' },
  { key: 'nova', name: 'Chloe Chan', zh: '香港 · AI、Web3 與科技創新', en: 'Hong Kong · AI, Web3 and innovation', fil: 'Hong Kong · AI, Web3 at inobasyon' },
  { key: 'ryan', name: 'Narin Chai', zh: '曼谷 · 交易所與商業競爭', en: 'Bangkok · Exchanges and competition', fil: 'Bangkok · Mga palitan at kompetisyon' },
  { key: 'iris', name: 'Layla Noor', zh: '迪拜 · 宏觀經濟與中東金融', en: 'Dubai · Macroeconomics and Middle Eastern finance', fil: 'Dubai · Makroekonomiks at pananalapi sa Gitnang Silangan' },
  { key: 'leo', name: 'Min-jun Kim', zh: '首爾 · 鏈上數據與韓國市場', en: 'Seoul · On-chain data and Korean markets', fil: 'Seoul · Datos sa blockchain at merkado ng Korea' },
  { key: 'hashspring-research', name: 'HashSpring Research', zh: '東京 · 行業研究與深度報告', en: 'Tokyo · Industry research and in-depth reports', fil: 'Tokyo · Pananaliksik sa industriya at malalim na pag-uulat' },
];

export const editorialNames = ["HashSpring", ...profiles.map(p => p.name)];

function profileFor(value: string) {
  const key = value.toLowerCase();
  return profiles.find(p => p.key === key || p.name.toLowerCase() === key);
}

export function authorBio(name: string, locale: string) {
  const p = profileFor(name);
  if (!p) return '';
  const lang = locale === 'zh' || locale === 'fil' ? locale : 'en';
  if (p.key === 'hashspring-research') return p[lang];
  const label = { zh: 'AI 輔助專欄筆名', en: 'AI-assisted column · pen name', fil: 'Sagisag-panulat para sa kolum na tinutulungan ng AI' };
  return p[lang] + ' · ' + label[lang];
}

export function stripContributorPrefixFromLine(line: string | null | undefined): string {
  const clean = stripPrefix(line);
  if (clean === line && !/[|｜]/.test(clean)) return clean;
  return clean.replace(/^(\s*)([a-z]+)(?=\s*(?:[|｜]|$))/i,
    (original, space, alias) => space + (profileFor(alias)?.name || alias));
}

const CONTRIBUTING_PREFIX = /^(?:hashspring)?特[约約]作者\s*/i;

const ENGLISH_BYLINE_PREFIXES = [
  /^hashspring\s+special\s+contributor\s+/i,
  /^hashspring\s+contributor\s+/i,
  /^special\s+contributor\s+to\s+hashspring\s+/i,
];

export function normalizeAuthorName(name: string | null | undefined): string {
  return (name || '').replace(/\s+/g, ' ').trim();
}

/** Strip HashSpring contributor prefixes from a single byline line, keeping the author name and any region/time. */
function stripPrefix(line: string | null | undefined): string {
  const original = line || '';
  const leading = original.match(/^\s*/)?.[0] || '';
  let rest = original.slice(leading.length);
  if (!rest) return original;

  if (CONTRIBUTING_PREFIX.test(rest)) {
    rest = rest.replace(CONTRIBUTING_PREFIX, '');
    return rest ? leading + rest : original;
  }

  for (const pattern of ENGLISH_BYLINE_PREFIXES) {
    if (pattern.test(rest)) {
      rest = rest.replace(pattern, '');
      return rest ? leading + rest : original;
    }
  }

  const special = rest.match(
    /^special\s+contributor\s+(?:to\s+hashspring\s+)?([A-Za-z][\w'-]*)(?:\s+(?:for|from)\s+hashspring\b)?(.*)$/i,
  );
  if (special) {
    const name = special[1];
    const after = special[2] || '';
    const tail = after.trim();
    const bylineTail =
      !tail ||
      /^[|｜]/.test(tail) ||
      /^(?:for|from)\s+hashspring\b/i.test(tail) ||
      /\blocal time\b/i.test(tail);
    if (bylineTail) {
      return leading + name + after.replace(/^\s*(?:for|from)\s+hashspring\b/i, '');
    }
  }

  return original;
}

/** Drop the leading HashSpring brand from a first-published footer line, keeping the region. */
export function rewriteFirstPublishedFooterLine(line: string | null | undefined): string {
  const original = line || '';
  if (!original) return original;

  const match = original.match(/^(\s*)([\s\S]*?)(\s*)$/);
  const leading = match?.[1] || '';
  const core = match?.[2] || '';
  const trailing = match?.[3] || '';
  if (!core) return original;

  const chinese = core.match(/^(?:hashspring\s+)?(于.+首发)$/i);
  if (chinese && /hashspring/i.test(core)) return leading + chinese[1] + trailing;

  const englishPeriod = core.endsWith('.') ? '.' : '';
  const englishCore = englishPeriod ? core.slice(0, -1).trim() : core;
  const englishRegion = englishFirstPublishedRegion(englishCore);
  if (englishRegion) return leading + 'first published in ' + englishRegion + englishPeriod + trailing;

  return original;
}

const ENGLISH_FOOTER_REGIONS = ['Hong Kong', 'Singapore', 'Seoul', 'Dubai', 'Bangkok', 'Tokyo'];

function englishFirstPublishedRegion(core: string): string | null {
  if (!core || core.length > 90 || !/hashspring/i.test(core)) return null;
  if (
    !/\b(publish(?:ed|ing)?|launch(?:ed|ing)?|premier(?:e|ed|ing)?|debut(?:ed|ing)?|releas(?:e|ed|ing)|exclusive(?:ly)?|originally|first)\b/i.test(
      core,
    )
  ) {
    return null;
  }

  for (const region of ENGLISH_FOOTER_REGIONS) {
    const regionPattern = region.replace(/\s+/g, '\\s+');
    if (new RegExp(regionPattern + '$', 'i').test(core)) return region;
  }
  return null;
}

function publicCopyLine(line: string | null | undefined): string {
  return rewriteFirstPublishedFooterLine(stripContributorPrefixFromLine(line));
}

export function stripContributorPrefixFromText(text: string | null | undefined): string {
  if (!text) return '';
  return text
    .split('\n')
    .map((line) => publicCopyLine(line))
    .join('\n');
}

export function stripContributorPrefixFromHtml(html: string | null | undefined): string {
  if (!html) return '';
  return html.replace(/<(p|div|h[1-6]|li|span)(\b[^>]*)>([\s\S]*?)<\/\1>/gi, (full, tag, attrs, inner) => {
    if (/<[a-z]/i.test(inner)) {
      const strippedInner = inner.replace(/^(\s*)([^<]+)/, (_match: string, space: string, text: string) => {
        return space + publicCopyLine(text);
      });
      return strippedInner === inner ? full : `<${tag}${attrs}>${strippedInner}</${tag}>`;
    }
    const stripped = publicCopyLine(inner);
    return stripped === inner ? full : `<${tag}${attrs}>${stripped}</${tag}>`;
  });
}

/** Public author label: stored name without the HashSpring contributor prefix. */
export function displayAuthorName(name: string | null | undefined): string {
  const normalized = normalizeAuthorName(name);
  if (!normalized) return '';
  const stripped = normalizeAuthorName(stripContributorPrefixFromLine(normalized));
  return profileFor(stripped)?.name || stripped || normalized;
}

export function withPublicArticleDisplay<
  T extends {
    author?: string | null;
    excerpt?: string | null;
    excerpt_en?: string | null;
    excerpt_fil?: string | null;
    content?: string | null;
    content_en?: string | null;
    content_fil?: string | null;
    content_html?: string | null;
    content_html_en?: string | null;
    content_html_fil?: string | null;
  },
>(article: T): T {
  return {
    ...article,
    author: article.author != null ? displayAuthorName(article.author) : article.author,
    excerpt: article.excerpt != null ? stripContributorPrefixFromText(article.excerpt) : article.excerpt,
    excerpt_en: article.excerpt_en != null ? stripContributorPrefixFromText(article.excerpt_en) : article.excerpt_en,
    excerpt_fil: article.excerpt_fil != null ? stripContributorPrefixFromText(article.excerpt_fil) : article.excerpt_fil,
    content: article.content != null ? stripContributorPrefixFromText(article.content) : article.content,
    content_en: article.content_en != null ? stripContributorPrefixFromText(article.content_en) : article.content_en,
    content_fil: article.content_fil != null ? stripContributorPrefixFromText(article.content_fil) : article.content_fil,
    content_html: article.content_html != null ? stripContributorPrefixFromHtml(article.content_html) : article.content_html,
    content_html_en:
      article.content_html_en != null ? stripContributorPrefixFromHtml(article.content_html_en) : article.content_html_en,
    content_html_fil:
      article.content_html_fil != null ? stripContributorPrefixFromHtml(article.content_html_fil) : article.content_html_fil,
  };
}

function shortHash(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function slugifyAscii(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

/** A display-name path is an alias only for a known column, never a new profile. */
export function authorAliasTarget(raw: string): string | undefined {
  const param = decodeAuthorParam(raw).toLowerCase();
  if (!param) return undefined;
  const matches = profiles.filter(profile => profile.key !== param && slugifyAscii(profile.name) === param);
  return matches.length === 1 ? matches[0].key : undefined;
}

/** Stable public slug for an author byline. */
export function authorSlug(name: string | null | undefined): string {
  const normalized = normalizeAuthorName(name);
  if (!normalized) return '';

  const display = displayAuthorName(normalized);
  const source = profileFor(display)?.key || display || normalized;
  const ascii = slugifyAscii(source);
  if (ascii) return ascii;
  return `author-${shortHash(normalized)}`;
}

export function authorPath(locale: string, name: string): string {
  const slug = authorSlug(name);
  return slug ? `/${locale}/author/${encodeURIComponent(slug)}` : '';
}

export function authorUrl(locale: string, name: string): string {
  const path = authorPath(locale, name);
  return path ? `https://www.hashspring.com${path}` : '';
}

export function decodeAuthorParam(raw: string): string {
  try {
    return decodeURIComponent(raw || '').trim();
  } catch {
    return (raw || '').trim();
  }
}
