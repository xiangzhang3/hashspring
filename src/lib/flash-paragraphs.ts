// ── Sanitize article body: strip JSON-LD, HTML, scripts ──
function sanitizeBody(raw: string): string {
  if (!raw) return '';
  let text = raw;
  // Remove <script> and <style> blocks
  text = text.replace(/<script[\s\S]*?<\/script>/gi, '');
  text = text.replace(/<style[\s\S]*?<\/style>/gi, '');
  // Remove JSON-LD blocks {"@context":"https://schema.org",...}
  text = text.replace(/\{[\s]*"@context"\s*:\s*"https?:\/\/schema\.org"[\s\S]*?\}(?:\s*\})*\s*/g, '');
  text = text.replace(/\{[\s]*"@type"\s*:[\s\S]*?\}(?:\s*\})*\s*/g, '');
  // Remove large JSON-like blobs (>200 chars inside braces)
  text = text.replace(/\{[^{}]{200,}\}/g, '');
  // Convert block HTML to newlines, strip remaining tags
  text = text.replace(/<br\s*\/?>/gi, '\n');
  text = text.replace(/<\/p>/gi, '\n\n');
  text = text.replace(/<\/div>/gi, '\n');
  text = text.replace(/<li[^>]*>/gi, '• ');
  text = text.replace(/<[^>]+>/g, '');
  // Decode HTML entities
  text = text.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ');
  // Clean whitespace
  text = text.replace(/\n{3,}/g, '\n\n').trim();
  return text.length < 20 ? '' : text;
}

function splitLongParagraph(text: string): string[] {
  if (text.length < 160 || /[\n#*]|^[-•]|^\d+[.)、]|https?:/.test(text)) return [text];
  const parts: string[] = [];
  let start = 0;
  for (const match of Array.from(text.matchAll(/[。！？][」』”’）]*|[.!?](?=\s+[A-Z])/g))) {
    const end = (match.index ?? 0) + match[0].length;
    const chinese = /[。！？]/.test(match[0]);
    if (end - start >= (chinese ? 85 : 300) && text.length - end >= (chinese ? 45 : 110)) {
      parts.push(text.slice(start, end));
      start = end;
    }
  }
  return [...parts, text.slice(start)];
}

export function paragraphsFromBody(body?: string): string[] {
  const cleanBody = sanitizeBody(body || '');
  if (cleanBody.length <= 30) return [];
  return cleanBody.split(/\n\s*\n/).map((p: string) => p.trim()).filter((p: string) => p.length > 0).flatMap(splitLongParagraph);
}
