import type { Quote } from '@/lib/quotes';

type Spot = { last:number; open:number; timestamp:number };
const pairs = new Map([['BTCUSDT','bitcoin'], ['ETHUSDT','ethereum']]);

export async function fetchLBankSpot(): Promise<Map<string, Spot>> {
  const quotes = new Map<string, Spot>();
  try {
    const res = await fetch('https://openapi.lbank.com/api/v3/market/tickers', {
      method:'POST', cache:'no-store', signal:AbortSignal.timeout(2000),
      headers:{'Content-Type':'application/json','ex-timestamp':String(Date.now())+'000000'},
      body:JSON.stringify({category:'spot', symbols:Array.from(pairs.keys())}),
    });
    if (!res.ok) return quotes;
    const payload = await res.json();
    if (payload?.code !== 200 || !Array.isArray(payload.data?.list)) return quotes;
    for (const row of payload.data.list) {
      const id = pairs.get(String(row?.symbol).toUpperCase().replace('_',''));
      if (!id) continue;
      const last = Number(row.lastPrice), open = Number(row.openPrice24), timestamp = Number(row.ts);
      if (![last,open,timestamp].every(n=>Number.isFinite(n) && n>0)) continue;
      if ((quotes.get(id)?.timestamp ?? 0) < timestamp) quotes.set(id,{last,open,timestamp});
    }
  } catch { /* The existing USD provider remains available independently. */ }
  return quotes;
}

// Never treat one USDT as one USD. Use the older timestamp of the two inputs.
export function withLBankSpot(rows: Quote[], spots: Map<string, Spot>): Quote[] {
  const fx = rows.find(row=>row.id==='tether');
  if (!fx || fx.price_change_percentage_24h <= -100) return rows;
  const now = Date.now();
  return rows.map(row=>{
    const spot = spots.get(row.id);
    if (!spot || now-spot.timestamp >= 120000 || spot.timestamp > now+30000) return row;
    const usd = spot.last * fx.current_price;
    const change = (spot.last / spot.open * (1+fx.price_change_percentage_24h/100)-1)*100;
    if (!Number.isFinite(change) || !Number.isFinite(usd) || usd<=0) return row;
    // Reject large outliers against the independently sourced USD quote.
    if (Math.abs(usd / row.current_price - 1) > 0.05) return row;
    return {...row, current_price:usd, price_change_percentage_24h:change,
      price_source:'lbank', quote_currency:'USDT', price_usdt:spot.last,
      spot_updated_at:new Date(spot.timestamp).toISOString(),
      usdt_usd:fx.current_price, fx_source:'coingecko',
      last_updated:new Date(Math.min(spot.timestamp,Date.parse(fx.last_updated))).toISOString()};
  });
}

// Native USDT only for clients that explicitly opt into currency-aware rows.
export function nativeSpotRows(spots: Map<string, Spot>): Quote[] {
  const rows: Quote[] = [];
  for (const [pair,id] of Array.from(pairs)) {
    const spot=spots.get(id);
    if (!spot || Date.now()-spot.timestamp >= 120000 || spot.timestamp > Date.now()+30000) continue;
    const change=(spot.last/spot.open-1)*100;
    if (!Number.isFinite(change)) continue;
    rows.push({
      id, symbol:pair.slice(0,3).toLowerCase(), name:id==='bitcoin'?'Bitcoin':'Ethereum', image:'',
      price_source:'lbank', display_currency:'USDT', quote_currency:'USDT', price_usdt:spot.last,
      current_price:spot.last, price_change_percentage_24h:change,
      last_updated:new Date(spot.timestamp).toISOString(),
    });
  }
  return rows;
}
