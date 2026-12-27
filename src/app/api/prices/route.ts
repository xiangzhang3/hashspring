import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

import {usable,Quote} from '@/lib/quotes';
import {fetchLBankSpot, nativeSpotRows, withLBankSpot} from '@/lib/server/lbank-quotes';
let attempted=0;
let spotCache: Awaited<ReturnType<typeof fetchLBankSpot>> = new Map();
let trendingCache: { data: unknown | null; ts: number } = { data: null, ts: 0 };
const TRENDING_TTL=300000;
let cached:Quote[]=[];
let fetched=0;
let pending:Promise<boolean>|undefined;

async function update(){
  const usd=updateUSD();
  const spots=await fetchLBankSpot();
  spotCache = spots;
  const ok=await usd;
  attempted=Date.now();
  return ok;
}

async function updateUSD(){
  try{
    const res=await fetch('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=100&page=1&sparkline=false&price_change_percentage=24h,7d',{
      cache:'no-store',signal:AbortSignal.timeout(9500),headers:{Accept:'application/json'}
    });
    if(!res.ok)return false;
    const rows=usable(await res.json());
    if(!rows.some(r=>r.id==='bitcoin'))return false;
    cached=rows;
    fetched=Date.now();
    return true;
  }catch{return false}
}

async function fetchTrending(): Promise<unknown | null> {
  const now = Date.now();
  if (trendingCache.data && now - trendingCache.ts < TRENDING_TTL) {
    return trendingCache.data;
  }
  try {
    const res = await fetch('https://api.coingecko.com/api/v3/search/trending', {
      headers: { 'Accept': 'application/json' },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return trendingCache.data;
    const data = await res.json();
    trendingCache = { data, ts: now };
    return data;
  } catch {
    return trendingCache.data;
  }
}

export async function GET(request: NextRequest) {
  const type = request.nextUrl.searchParams.get('type') || 'simple';

  try {
    if (type === 'trending') {
      const data = await fetchTrending();
      if (!data) {
        return NextResponse.json({ coins: [] }, {
          headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' },
        });
      }
      return NextResponse.json(data, {
        headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' },
      });
    }

    if(Date.now()-attempted>=30000){
      pending ??= update().finally(()=>{pending=undefined});
      if (type==='display' && !usable(cached).some(c=>c.id==='bitcoin')) {
        // On cold starts do not block a usable USDT quote on a slow USD feed.
        let timer: ReturnType<typeof setTimeout> | undefined;
        try {
          await Promise.race([pending,new Promise<void>(resolve=>{timer=setTimeout(resolve,2200)})]);
        } finally { clearTimeout(timer); }
        if (!nativeSpotRows(spotCache).length) await pending;
      } else await pending;
    }
    const rows=withLBankSpot(usable(cached),spotCache);
    const headers={'Cache-Control':'no-store','X-Price-Fresh':'stale'};
    if(type==='display' && !rows.some(c=>c.id==='bitcoin')){
      const native=nativeSpotRows(spotCache);
      if(native.length) return NextResponse.json(native,{headers:{...headers,'X-Price-Fresh':'true','X-Price-Currency':'USDT'}});
    }
    if(!rows.some(c=>c.id==='bitcoin')){
      return NextResponse.json({error:'Price data temporarily unavailable'},{status:503,headers});
    }
    if(Date.now()-fetched<30000 && rows.every(r=>Date.now()-Date.parse(r.last_updated)<120000)){
      headers['X-Price-Fresh']='true';
    }
    const data=(type==='markets'||type==='display')?rows.slice(0,50):Object.fromEntries(rows.map(c=>[c.id,{
      price_source:c.price_source ?? "coingecko",price_usdt:c.price_usdt,usdt_usd:c.usdt_usd,usd:c.current_price,usd_market_cap:c.market_cap,usd_24h_change:c.price_change_percentage_24h,
      last_updated_at:Math.floor(Date.parse(c.last_updated)/1000)
    }]));
    return NextResponse.json(data,{headers});
  } catch (error) {
    console.error('Prices API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
