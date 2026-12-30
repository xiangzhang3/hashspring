import { SITE_URL } from './seo';

export const X_ACCOUNT = '@HashSpring1';
export type StoryKind = 'analysis' | 'flash';

// A social crawler may reject SVG and must respect /api/ in robots.txt.
// Keep the image request independent of both the database and translation.
export function socialImage(kind: StoryKind, locale: string, title: string, cover?: string | null) {
  if (cover) {
    try {
      const image = new URL(cover, SITE_URL);
      if (image.origin === SITE_URL && !image.username && !image.password &&
          /^\/(?:figures|images|covers)\/[\w./-]+\.(?:png|jpe?g|webp)$/i.test(image.pathname)) {
        return image.href;
      }
    } catch { /* Invalid editorial cover. Render the title card instead. */ }
  }
  const url = new URL('/share/card.png', SITE_URL);
  url.searchParams.set('type', kind);
  url.searchParams.set('locale', locale);
  url.searchParams.set('title', cardTitle(title));
  return url.href;
}

export function cardTitle(title: string) {
  const chars = Array.from(title.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim());
  const limit = /[\u3400-\u9fff]/.test(title) ? 56 : 116;
  return chars.length > limit ? chars.slice(0, limit-1).join('') + '…' : chars.join('') || 'HashSpring';
}
