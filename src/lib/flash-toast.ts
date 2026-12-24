export const TOAST_COOKIE = 'hs_flash_toast';
export const TOAST_STORAGE = 'hs_flash_toast_seen';

export function parseSeenIds(raw: string | undefined | null) {
  return new Set(String(raw || '').split(',').map((id) => id.trim()).filter(Boolean).slice(-40));
}

export function serializeSeenIds(ids: Iterable<string>) {
  return Array.from(new Set(ids)).slice(-40).join(',');
}

export function shouldShowToast(flashId: string, seen: Set<string>) {
  return Boolean(flashId) && !seen.has(flashId);
}
