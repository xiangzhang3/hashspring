import { NextResponse } from 'next/server';
import { runPublicationChecks } from '@/lib/server/publication-check';

export const dynamic = 'force-dynamic';
export const maxDuration = 150;
export const preferredRegion = 'syd1';

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== 'Bearer ' + secret) {
    return new Response(null, {status:401});
  }
  if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== 'production') {
    return new Response(null, {status:403});
  }
  try {
    const result = await runPublicationChecks();
    console.info('[publication-check] completed',JSON.stringify(result));
    return NextResponse.json(result,{status:result.unfinished ? 503 : 200});
  } catch {
    console.error('[publication-check] queue unavailable');
    return NextResponse.json({error:'queue unavailable'}, {status:503});
  }
}
