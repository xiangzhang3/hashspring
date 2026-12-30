import { parseFragment, serialize } from 'parse5';

// Some imported HTML ends inside a paragraph in a news_detail div. If left
// open, it swallows the following React boundary when the browser parses the
// initial HTML. Only repair unbalanced blocks. Do not rewrite healthy copy.
export function balanceArchiveFragment(html: string): string {
  const unbalanced = (html.match(/<div(?=\s|>)/gi)?.length || 0) !== (html.match(/<\/div\s*>/gi)?.length || 0)
    || (html.match(/<p(?=\s|>)/gi)?.length || 0) !== (html.match(/<\/p\s*>/gi)?.length || 0);
  return unbalanced ? serialize(parseFragment(html)) : html;
}
