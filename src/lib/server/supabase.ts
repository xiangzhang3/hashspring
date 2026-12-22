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

export async function supabaseSelect<T>(
  pathAndQuery: string,
  init?: { revalidate?: number; timeoutMs?: number },
): Promise<SupabaseReadResult<T>> {
  const url = getSupabaseUrl();
  const keys = getSupabaseReadKeys();
  if (!url || keys.length === 0) {
    return { ok: false, status: 0, data: null, unavailable: true, keySource: 'none' };
  }

  const query = pathAndQuery.replace(/^\//, '');
  let lastStatus = 0;
  let lastSource: 'service' | 'anon' | 'none' = 'none';

  for (const { key, source } of keys) {
    lastSource = source;
    try {
      const res = await fetch(`${url}/rest/v1/${query}`, {
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
        },
        next: init?.revalidate != null ? { revalidate: init.revalidate } : undefined,
        signal: AbortSignal.timeout(init?.timeoutMs ?? 8000),
      });
      lastStatus = res.status;
      if (res.ok) {
        const data = (await res.json()) as T;
        return { ok: true, status: res.status, data, keySource: source };
      }
      // Auth failures: try the next configured read key.
      if (res.status === 401 || res.status === 403) {
        continue;
      }
      return { ok: false, status: res.status, data: null, unavailable: true, keySource: source };
    } catch {
      lastStatus = 0;
    }
  }

  return {
    ok: false,
    status: lastStatus,
    data: null,
    unavailable: true,
    keySource: lastSource,
  };
}
