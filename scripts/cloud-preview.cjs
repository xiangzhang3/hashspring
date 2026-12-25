// In a proxy-only Cloud workspace, Next 14's Edge fetch ignores HTTPS_PROXY.
// Relay only public PostgREST reads through Node's proxy-aware fetch.
// Run with node --use-env-proxy --use-system-ca --env-file=.env.local scripts/cloud-preview.cjs
const http = require('node:http');
const upstream = new URL(process.env.SUPABASE_URL);
const key = process.env.SUPABASE_ANON_KEY;
if (upstream.protocol !== 'https:' || !upstream.hostname.endsWith('.supabase.co') ||
    !key?.startsWith('sb_publishable_') || process.env.SUPABASE_SERVICE_KEY) {
  throw new Error('Cloud preview requires a Supabase URL and only a publishable key');
}
const relay = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, upstream);
    if (req.method !== 'GET' || req.headers.apikey !== key ||
        url.origin !== upstream.origin || !/^\/rest\/v1\/[a-z_]+$/.test(url.pathname)) {
      return res.writeHead(403).end();
    }
    const headers = { apikey: key };
    if (req.headers.prefer === 'count=exact') headers.Prefer = 'count=exact';
    const response = await fetch(url, { headers, redirect: 'error', signal: AbortSignal.timeout(15000) });
    const body = Buffer.from(await response.arrayBuffer());
    for (const name of ['content-type', 'content-range']) {
      if (response.headers.has(name)) res.setHeader(name, response.headers.get(name));
    }
    res.writeHead(response.status).end(body);
  } catch {
    res.writeHead(502).end();
  }
});
relay.listen(0, '127.0.0.1', () => {
  process.env.SUPABASE_URL = 'http://127.0.0.1:' + relay.address().port;
  process.argv.splice(1, 1, require.resolve('next/dist/bin/next'), 'start', '-H', '0.0.0.0', '-p', '3000');
  require('next/dist/bin/next');
});
