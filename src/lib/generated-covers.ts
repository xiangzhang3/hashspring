export const COVER_STYLES = ['brown-gold', 'cream-green', 'dark-green', 'cream-amber'] as const;
export type CoverStyle = (typeof COVER_STYLES)[number];

export const ATLAS_BITCOIN_SLUG =
  'bitcoin-falls-back-to-47000-market-reprices-cooling-expectations-atlas';
export const PCE_RESEARCH_SLUG = 'how-much-can-one-pce-rewrite-2027-research';

const STYLE_OVERRIDES: Record<string, CoverStyle> = {
  [ATLAS_BITCOIN_SLUG]: 'brown-gold',
  [PCE_RESEARCH_SLUG]: 'cream-green',
};

export function coverStyleForArticle(id: number, slug?: string): CoverStyle {
  if (slug && STYLE_OVERRIDES[slug]) return STYLE_OVERRIDES[slug];
  const index = Math.abs(Number(id) || 0) % COVER_STYLES.length;
  return COVER_STYLES[index];
}

export function generatedCoverPath(slug: string, options?: { hero?: boolean; dark?: boolean }): string {
  const params = new URLSearchParams({ slug });
  if (options?.hero) params.set('hero', '1');
  if (options?.dark) params.set('dark', '1');
  return `/api/covers?${params.toString()}`;
}

function decodeCoverTitle(text: string): string {
  const decodePoint = (raw: string, radix: number, fallback: string) => {
    const code = Number.parseInt(raw, radix);
    if (!Number.isFinite(code)) return fallback;
    try {
      return String.fromCodePoint(code);
    } catch {
      return fallback;
    }
  };

  return (text || '')
    .replace(/&#x([0-9a-f]+);/gi, (match, hex: string) => decodePoint(hex, 16, match))
    .replace(/&#(\d+);/g, (match, dec: string) => decodePoint(dec, 10, match))
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function escapeXml(text: string): string {
  return (text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapTitle(title: string, maxChars: number, maxLines = 3): string[] {
  const clean = (title || '').replace(/\s+/g, ' ').trim();
  if (!clean) return ['HashSpring Analysis'];

  const lines: string[] = [];
  let remaining = clean;
  while (remaining && lines.length < maxLines) {
    if (remaining.length <= maxChars) {
      lines.push(remaining);
      remaining = '';
      break;
    }
    let cut = maxChars;
    const slice = remaining.slice(0, maxChars + 1);
    const breakAt = Math.max(
      slice.lastIndexOf('，'),
      slice.lastIndexOf('。'),
      slice.lastIndexOf('？'),
      slice.lastIndexOf('、'),
      slice.lastIndexOf(' '),
      slice.lastIndexOf('：'),
    );
    if (breakAt >= Math.floor(maxChars * 0.45)) cut = breakAt + 1;
    lines.push(remaining.slice(0, cut).trim());
    remaining = remaining.slice(cut).trim();
  }
  if (remaining && lines.length) {
    const last = lines[lines.length - 1];
    lines[lines.length - 1] = `${last.slice(0, Math.max(1, maxChars - 1))}…`;
  }
  return lines;
}

function titleBlock(
  lines: string[],
  x: number,
  y: number,
  fill: string,
  size: number,
  lineHeight: number,
): string {
  return lines
    .map(
      (line, index) =>
        `<text x="${x}" y="${y + index * lineHeight}" fill="${fill}" font-family="Noto Sans CJK SC, Noto Sans TC, Inter, sans-serif" font-size="${size}" font-weight="800">${escapeXml(line)}</text>`,
    )
    .join('');
}

function brownGoldCover(title: string, slug: string, hero = false): string {
  const isAtlas = slug === ATLAS_BITCOIN_SLUG;
  const titleLines = wrapTitle(title, 16, 3);
  const headline = isAtlas ? '47,000' : titleLines[0] || title;
  const subtitleLines = isAtlas ? ['市场重新定价的是降温预期'] : titleLines.slice(1);
  const kicker = isAtlas ? 'BTC · USD' : 'HASHSPRING ANALYSIS';
  const copy = hero
    ? ''
    : `<text x="64" y="230" fill="#f6f1e7" font-family="Inter, Noto Sans CJK SC, sans-serif" font-size="${isAtlas ? 92 : 52}" font-weight="800">${escapeXml(headline)}</text>
  <text x="68" y="282" fill="#c4a15a" font-family="Inter, sans-serif" font-size="26" font-weight="700">${escapeXml(kicker)}</text>
  ${subtitleLines.length ? titleBlock(subtitleLines, 64, isAtlas ? 370 : 360, '#f6f1e7', 34, 46) : ''}
  <text x="64" y="500" fill="#b7aa90" font-family="Inter, sans-serif" font-size="20">Illustration, not a market series</text>
  <text x="64" y="620" fill="#8d8270" font-family="Inter, sans-serif" font-size="18">HASHSPRING · 装饰示意，非真实行情</text>`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="675" viewBox="0 0 1200 675" role="img" aria-label="${escapeXml(title)}">
  <rect width="1200" height="675" fill="#1c1915"/>
  <rect x="0" y="0" width="1200" height="8" fill="#c4a15a"/>
  <g opacity="0.18" stroke="#e7d7b1" stroke-width="1">
    <path d="M0 135 H1200 M0 270 H1200 M0 405 H1200 M0 540 H1200"/>
  </g>
  <g stroke-width="3">
    <line x1="760" y1="150" x2="760" y2="430" stroke="#d6c7a1"/>
    <rect x="742" y="210" width="36" height="150" fill="#b4533a"/>
    <line x1="830" y1="180" x2="830" y2="470" stroke="#d6c7a1"/>
    <rect x="812" y="250" width="36" height="140" fill="#3f7d5a"/>
    <line x1="900" y1="120" x2="900" y2="400" stroke="#d6c7a1"/>
    <rect x="882" y="170" width="36" height="170" fill="#b4533a"/>
    <line x1="970" y1="200" x2="970" y2="500" stroke="#d6c7a1"/>
    <rect x="952" y="280" width="36" height="150" fill="#3f7d5a"/>
    <line x1="1040" y1="160" x2="1040" y2="455" stroke="#d6c7a1"/>
    <rect x="1022" y="220" width="36" height="160" fill="#c4a15a"/>
  </g>
  <circle cx="1040" cy="118" r="34" fill="#c4a15a"/>
  <text x="1040" y="128" text-anchor="middle" fill="#1c1915" font-family="Inter, sans-serif" font-size="32" font-weight="800">₿</text>
  <text x="64" y="86" fill="#c4a15a" font-family="Inter, sans-serif" font-size="18" font-weight="700" letter-spacing="3">HASHSPRING ANALYSIS</text>
  ${copy}
</svg>`;
}

function creamGreenCover(title: string, slug: string, hero = false): string {
  const isPce = slug === PCE_RESEARCH_SLUG;
  const lines = isPce ? ['一次 PCE，能改写多少', '关于 2027 年的判断？'] : wrapTitle(title, 14, 3);
  const copy = hero
    ? ''
    : `${titleBlock(lines, 64, 170, '#1c1915', 42, 56)}
  ${isPce ? '<text x="64" y="290" fill="#6b6256" font-family="Inter, sans-serif" font-size="22">Inflation data and the 2027 rate path</text>' : '<text x="64" y="360" fill="#6b6256" font-family="Inter, sans-serif" font-size="20">Comparison bars are decorative, not a data series</text>'}
  <text x="64" y="620" fill="#8d8270" font-family="Inter, sans-serif" font-size="18">HASHSPRING · 自动生成配图示意</text>`;
  const bars = isPce
    ? `<g font-family="Inter, Noto Sans CJK SC, sans-serif">
    <text x="720" y="150" fill="#6b6256" font-size="18">11 月整体 PCE</text>
    <rect x="720" y="172" width="300" height="46" fill="#e4dccb"/>
    <rect x="720" y="172" width="250" height="46" fill="#1f6b4a"/>
    <text x="980" y="204" fill="#1c1915" font-size="26" font-weight="800">3.8%</text>
    <text x="720" y="280" fill="#6b6256" font-size="18">市场此前预期</text>
    <rect x="720" y="302" width="300" height="46" fill="#e4dccb"/>
    <rect x="720" y="302" width="236" height="46" fill="#c4a15a"/>
    <text x="966" y="334" fill="#1c1915" font-size="26" font-weight="800">3.7%</text>
    <text x="720" y="410" fill="#6b6256" font-size="18">上个月整体通胀</text>
    <rect x="720" y="432" width="300" height="46" fill="#e4dccb"/>
    <rect x="720" y="432" width="250" height="46" fill="#8a6232"/>
    <text x="980" y="464" fill="#1c1915" font-size="26" font-weight="800">3.8%</text>
  </g>`
    : `<g font-family="Inter, sans-serif">
    <text x="720" y="150" fill="#6b6256" font-size="18">示意对照 A</text>
    <rect x="720" y="172" width="300" height="46" fill="#e4dccb"/>
    <rect x="720" y="172" width="250" height="46" fill="#1f6b4a"/>
    <text x="720" y="280" fill="#6b6256" font-size="18">示意对照 B</text>
    <rect x="720" y="302" width="300" height="46" fill="#e4dccb"/>
    <rect x="720" y="302" width="210" height="46" fill="#c4a15a"/>
    <text x="720" y="410" fill="#6b6256" font-size="18">示意对照 C</text>
    <rect x="720" y="432" width="300" height="46" fill="#e4dccb"/>
    <rect x="720" y="432" width="250" height="46" fill="#8a6232"/>
  </g>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="675" viewBox="0 0 1200 675" role="img" aria-label="${escapeXml(title)}">
  <rect width="1200" height="675" fill="#f4efe6"/>
  <rect x="0" y="0" width="16" height="675" fill="#1f6b4a"/>
  <text x="64" y="78" fill="#1f6b4a" font-family="Inter, sans-serif" font-size="18" font-weight="700" letter-spacing="3">HASHSPRING ANALYSIS</text>
  ${copy}
  ${bars}
</svg>`;
}

function darkGreenCover(title: string, hero = false): string {
  const lines = wrapTitle(title, 14, 3);
  const copy = hero ? '' : `${titleBlock(lines, 64, 180, '#f4efe6', 42, 56)}
  <text x="64" y="620" fill="#9aab9c" font-family="Inter, sans-serif" font-size="18">装饰曲线与柱形 · 非真实行情 · HASHSPRING</text>`;
  const curveShift = hero ? -90 : 0;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="675" viewBox="0 0 1200 675" role="img" aria-label="${escapeXml(title)}">
  <rect width="1200" height="675" fill="#243028"/>
  <g transform="translate(0,${curveShift})">
  <path d="M0 520 C 180 500, 280 430, 420 450 S 700 360, 860 300 S 1080 250, 1200 210" fill="none" stroke="#d7b56d" stroke-width="5"/>
  <path d="M0 560 C 200 545, 340 520, 500 500 S 780 470, 940 430 S 1100 400, 1200 380" fill="none" stroke="#8fbf9f" stroke-width="3" stroke-dasharray="8 8"/>
  <circle cx="860" cy="300" r="8" fill="#f3e6c4"/>
  <circle cx="1080" cy="236" r="8" fill="#f3e6c4"/>
  </g>
  <text x="64" y="78" fill="#d7b56d" font-family="Inter, sans-serif" font-size="18" font-weight="700" letter-spacing="3">HASHSPRING ANALYSIS</text>
  ${copy}
  <g transform="translate(760,${hero ? 250 : 430})">
    <rect x="0" y="40" width="54" height="110" fill="#d7b56d"/>
    <rect x="74" y="10" width="54" height="140" fill="#8fbf9f"/>
    <rect x="148" y="70" width="54" height="80" fill="#c46b4a"/>
    <rect x="222" y="28" width="54" height="122" fill="#e7d7b1"/>
  </g>
</svg>`;
}

function creamAmberCover(title: string, hero = false): string {
  const lines = wrapTitle(title, 16, 3);
  const copy = hero
    ? ''
    : `${titleBlock(lines, 64, 180, '#1c1915', 40, 54)}
  <text x="64" y="600" fill="#8d8270" font-family="Inter, sans-serif" font-size="18">HASHSPRING · 自动生成配图示意</text>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="675" viewBox="0 0 1200 675" role="img" aria-label="${escapeXml(title)}">
  <rect width="1200" height="675" fill="#f7f4ef"/>
  <rect x="0" y="650" width="1200" height="25" fill="#9a3412"/>
  <text x="64" y="78" fill="#9a3412" font-family="Inter, sans-serif" font-size="18" font-weight="700" letter-spacing="3">HASHSPRING ANALYSIS</text>
  ${copy}
  <g>
    <ellipse cx="930" cy="430" rx="150" ry="34" fill="#b45309"/>
    <rect x="780" y="360" width="300" height="70" fill="#d97706"/>
    <ellipse cx="930" cy="360" rx="150" ry="34" fill="#f59e0b"/>
    <rect x="780" y="300" width="300" height="60" fill="#ea8a12"/>
    <ellipse cx="930" cy="300" rx="150" ry="34" fill="#fbbf24"/>
    <rect x="780" y="248" width="300" height="52" fill="#f0a51a"/>
    <ellipse cx="930" cy="248" rx="150" ry="34" fill="#fcd34d"/>
  </g>
</svg>`;
}

function darkHeroArt(slug: string, title: string): string {
  const isPce = slug === PCE_RESEARCH_SLUG;
  const bars = isPce
    ? `<g font-family="Inter, Noto Sans CJK SC, sans-serif">
    <text x="70" y="78" fill="#c4b49a" font-size="18">11 月整体 PCE</text>
    <rect x="70" y="98" width="360" height="42" fill="#3a332b"/>
    <rect x="70" y="98" width="300" height="42" fill="#1f6b4a"/>
    <text x="448" y="128" fill="#f6f1e7" font-size="26" font-weight="800">3.8%</text>
    <text x="70" y="198" fill="#c4b49a" font-size="18">市场此前预期</text>
    <rect x="70" y="218" width="360" height="42" fill="#3a332b"/>
    <rect x="70" y="218" width="282" height="42" fill="#c4a15a"/>
    <text x="448" y="248" fill="#f6f1e7" font-size="26" font-weight="800">3.7%</text>
    <text x="70" y="318" fill="#c4b49a" font-size="18">上个月整体通胀</text>
    <rect x="70" y="338" width="360" height="42" fill="#3a332b"/>
    <rect x="70" y="338" width="300" height="42" fill="#8a6232"/>
    <text x="448" y="368" fill="#f6f1e7" font-size="26" font-weight="800">3.8%</text>
  </g>`
    : `<g>
    <rect x="80" y="120" width="70" height="220" fill="#c4a15a"/>
    <rect x="180" y="70" width="70" height="270" fill="#8fbf9f"/>
    <rect x="280" y="170" width="70" height="170" fill="#c46b4a"/>
    <rect x="380" y="100" width="70" height="240" fill="#e7d7b1"/>
  </g>`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="640" height="520" viewBox="0 0 640 520" role="img" aria-label="${escapeXml(title)}">
  <rect width="640" height="520" fill="#2a241c"/>
  <text x="70" y="42" fill="#c4a15a" font-family="Inter, sans-serif" font-size="14" font-weight="700" letter-spacing="2">HASHSPRING ANALYSIS</text>
  ${bars}
  <text x="70" y="470" fill="#8d8270" font-family="Inter, sans-serif" font-size="14">HASHSPRING · 自动生成配图示意</text>
</svg>`;
}

export function renderGeneratedCoverSvg(options: {
  id: number;
  slug: string;
  title: string;
  hero?: boolean;
  dark?: boolean;
}): { style: CoverStyle; svg: string } {
  const style = coverStyleForArticle(options.id, options.slug);
  const title = decodeCoverTitle(options.title || 'HashSpring Analysis') || 'HashSpring Analysis';
  if (options.dark) {
    return { style, svg: darkHeroArt(options.slug, title) };
  }
  const hero = Boolean(options.hero);
  const svg =
    style === 'brown-gold'
      ? brownGoldCover(title, options.slug, hero)
      : style === 'cream-green'
        ? creamGreenCover(title, options.slug, hero)
        : style === 'dark-green'
          ? darkGreenCover(title, hero)
          : creamAmberCover(title, hero);
  return { style, svg };
}
