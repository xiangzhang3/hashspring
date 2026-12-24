import {createHash} from 'crypto';
import {NextRequest, NextResponse} from 'next/server';
import {parseSeenIds, serializeSeenIds, shouldShowToast, TOAST_COOKIE} from '@/lib/flash-toast';

export const dynamic = 'force-dynamic';

const SUPABASE_URL = process.env.SUPABASE_URL || '';
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_KEY || '';

function visitorIp(req: NextRequest) {
  const forwarded = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || '';
  return forwarded.split(',')[0].trim() || 'unknown';
}

function ipKey(ip: string) {
  return createHash('sha256').update(ip).digest('hex').slice(0, 24);
}

async function supabaseSeen(ipHash: string, flashId: string) {
  if (!SUPABASE_URL || !SUPABASE_KEY) return false;
  try {
    const qs = new URLSearchParams({
      select: 'flash_id',
      ip_hash: 'eq.' + ipHash,
      flash_id: 'eq.' + flashId,
      limit: '1',
    });
    const res = await fetch(`${SUPABASE_URL}/rest/v1/flash_toast_seen?${qs}`, {
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return false;
    const rows = await res.json();
    return Array.isArray(rows) && rows.length > 0;
  } catch {
    return false;
  }
}

async function rememberSupabase(ipHash: string, flashId: string) {
  if (!SUPABASE_URL || !SUPABASE_KEY) return;
  try {
    await fetch(`${SUPABASE_URL}/rest/v1/flash_toast_seen`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal',
      },
      body: JSON.stringify({ ip_hash: ipHash, flash_id: flashId }),
      signal: AbortSignal.timeout(3000),
    });
  } catch {
    // Cookie storage still records the visit for this browser.
  }
}

function seenFor(req: NextRequest) {
  return parseSeenIds(req.cookies.get(TOAST_COOKIE)?.value);
}

function rememberCookie(req: NextRequest, flashId: string, seen: Set<string>, show: boolean) {
  seen.add(flashId);
  const res = NextResponse.json({ show, id: flashId });
  res.cookies.set(TOAST_COOKIE, serializeSeenIds(seen), {
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
    sameSite: 'lax',
  });
  return res;
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const flashId = String(body.id || '').trim();
  if (!flashId) return NextResponse.json({ error: 'id required' }, { status: 400 });
  const ipHash = ipKey(visitorIp(req));
  const seen = seenFor(req);
  const stored = await supabaseSeen(ipHash, flashId);
  if (stored) seen.add(flashId);
  if (!shouldShowToast(flashId, seen) || body.markSeen) {
    await rememberSupabase(ipHash, flashId);
    return rememberCookie(req, flashId, seen, false);
  }
  return NextResponse.json({ show: true, id: flashId });
}
