export type SupabaseReadResult<T> =
  | { ok: true; status: number; data: T; keySource: 'service' | 'anon' }
  | { ok: false; status: number; data: null; unavailable: boolean; keySource: 'service' | 'anon' | 'none' };

function uniqueNonEmpty(values: Array<string | undefined>): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const value of values) {
    const trimmed = (value || '').trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
  }
  return out;
}

export function getSupabaseUrl(): string {
  return (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim();
}

export function getSupabaseReadKeys(): Array<{ key: string; source: 'service' | 'anon' }> {
  const keys: Array<{ key: string; source: 'service' | 'anon' }> = [];
  for (const key of uniqueNonEmpty([process.env.SUPABASE_SERVICE_KEY])) {
    keys.push({ key, source: 'service' });
  }
  for (const key of uniqueNonEmpty([
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    process.env.SUPABASE_ANON_KEY,
  ])) {
    keys.push({ key, source: 'anon' });
  }
  return keys;
}

export function getSupabaseConfigStatus() {
  return {
    urlConfigured: Boolean(getSupabaseUrl()),
    serviceKeyConfigured: Boolean((process.env.SUPABASE_SERVICE_KEY || '').trim()),
    anonKeyConfigured: Boolean(
      (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '').trim(),
    ),
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function supabaseSelect<T>(
  pathAndQuery: string,
  init?: { revalidate?: number; timeoutMs?: number; retries?: number },
): Promise<SupabaseReadResult<T>> {
  const url = getSupabaseUrl();
  const keys = getSupabaseReadKeys();
  if (!url || keys.length === 0) {
    return { ok: false, status: 0, data: null, unavailable: true, keySource: 'none' };
  }

  const query = pathAndQuery.replace(/^\//, '');
  const timeoutMs = init?.timeoutMs ?? 8000;
  const retries = Math.max(0, init?.retries ?? 1);
  let lastStatus = 0;
  let failure: 'http' | 'timeout' | 'network' = 'http';
  let lastSource: 'service' | 'anon' | 'none' = 'none';

  for (const { key, source } of keys) {
    lastSource = source;
    for (let attempt = 0; attempt <= retries; attempt += 1) {
      try {
        const res = await fetch(`${url}/rest/v1/${query}`, {
          headers: {
            apikey: key,
            Authorization: `Bearer ${key}`,
          },
          cache: init?.revalidate === 0 ? 'no-store' : undefined,
          next: init?.revalidate ? { revalidate: init.revalidate } : undefined,
          signal: AbortSignal.timeout(timeoutMs),
        });
        lastStatus = res.status;
        failure = 'http';
        if (res.ok) {
          const data = (await res.json()) as T;
          return { ok: true, status: res.status, data, keySource: source };
        }
        // Auth failures will not recover by retrying the same key.
        if (res.status === 401 || res.status === 403) {
          break;
        }
        // Retry transient upstream errors, then try the next configured key.
        if (res.status >= 500 && attempt < retries) {
          await sleep(150 * (attempt + 1));
          continue;
        }
        if (res.status >= 500) {
          break;
        }
        return { ok: false, status: res.status, data: null, unavailable: true, keySource: source };
      } catch (error) {
        failure = error instanceof Error && /Timeout|Abort/.test(error.name) ? 'timeout' : 'network';
        lastStatus = 0;
        if (attempt < retries) {
          await sleep(150 * (attempt + 1));
          continue;
        }
      }
    }
  }

  const table = query.split('?', 1)[0];
  if (table === 'articles' || table === 'flash_news') {
    console.warn('[article-read-failed]', JSON.stringify({ table, failure, status: lastStatus,
      phase: query.includes('select=slug&') || query.includes('select=content_hash%2Ctitle%2Ctitle_en') ? 'lookup' : 'content',
    }));
  }
  return {
    ok: false,
    status: lastStatus,
    data: null,
    unavailable: true,
    keySource: lastSource,
  };
}
