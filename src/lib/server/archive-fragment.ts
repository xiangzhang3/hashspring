// Some imported HTML ends inside a paragraph in a news_detail div. If left
// open, it swallows the following React boundary when the browser parses the
// initial HTML. Only repair unbalanced blocks. Do not rewrite healthy copy.
export function balanceArchiveFragment(html: string): string {
  const unbalanced = ['div', 'p'].some(tag =>
    (html.match(new RegExp('<' + tag + '(?=\\s|>)', 'gi'))?.length || 0) !==
    (html.match(new RegExp('</' + tag + '\\s*>', 'gi'))?.length || 0));
  if (!unbalanced) return html;
  const {parse} = require('next/dist/compiled/node-html-parser');
  const root = parse(html);
  const repaired = root.toString();
  // Preserve readable text if a broken wrapper cannot be reconstructed.
  if (!repaired.trim() || root.textContent.trim() !== parse(repaired).textContent.trim()) {
    return html;
  }
  return repaired;
}
