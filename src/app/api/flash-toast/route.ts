import {createHash} from 'crypto';
import {NextRequest, NextResponse} from 'next/server';
import {parseSeenIds, serializeSeenIds, shouldShowToast, TOAST_COOKIE} from '@/lib/flash-toast';

export const dynamic = 'force-dynamic';

const ipSeen = new Map<string, Set<string>>();

function visitorIp(req: NextRequest) {
  const forwarded = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || '';
  return forwarded.split(',')[0].trim() || 'unknown';
}

function ipKey(ip: string) {
  return createHash('sha256').update(ip).digest('hex').slice(0, 24);
}

function seenFor(req: NextRequest) {
  const cookieSeen = parseSeenIds(req.cookies.get(TOAST_COOKIE)?.value);
  const memorySeen = ipSeen.get(ipKey(visitorIp(req))) || new Set<string>();
  return new Set(Array.from(cookieSeen).concat(Array.from(memorySeen)));
}

function remember(req: NextRequest, flashId: string, seen: Set<string>) {
  seen.add(flashId);
  const key = ipKey(visitorIp(req));
  ipSeen.set(key, new Set(Array.from(ipSeen.get(key) || []).concat(flashId)));
  const res = NextResponse.json({ show: false, id: flashId });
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
  const seen = seenFor(req);
  if (!shouldShowToast(flashId, seen)) {
    return remember(req, flashId, seen);
  }
  if (body.markSeen) return remember(req, flashId, seen);
  return NextResponse.json({ show: true, id: flashId });
}
