/**
 * Health Check API
 *
 * GET /api/health — Returns service status, DB connectivity, and worker info.
 * Never includes secret values.
 */

import { getSupabaseConfigStatus, supabaseSelect } from '@/lib/server/supabase';

export async function GET() {
  const checks: Record<string, unknown> = {
    status: 'ok',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
  };

  const config = getSupabaseConfigStatus();
  checks.databaseConfig = config;

  if (config.urlConfigured && (config.serviceKeyConfigured || config.anonKeyConfigured)) {
    const result = await supabaseSelect<Array<{ content_hash: string }>>(
      'flash_news?select=content_hash&limit=1&order=pub_date.desc',
      { timeoutMs: 5000 },
    );
    if (result.ok) {
      checks.database = {
        status: 'connected',
        latestNews: result.data?.[0]?.content_hash ? 'available' : 'empty',
        keySource: result.keySource,
      };
    } else {
      checks.database = {
        status: result.status ? 'error' : 'unreachable',
        code: result.status || undefined,
        keySource: result.keySource,
      };
      checks.status = 'degraded';
    }
  } else {
    checks.database = { status: 'not_configured' };
    checks.status = 'degraded';
  }

  const statusCode = checks.status === 'ok' ? 200 : 503;

  return new Response(JSON.stringify(checks, null, 2), {
    status: statusCode,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
  });
}
