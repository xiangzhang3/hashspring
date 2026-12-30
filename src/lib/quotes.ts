export interface Quote {
  display_currency?: "USDT";
  price_source?:'lbank'|'coingecko'; quote_currency?:'USDT'; price_usdt?:number;
  spot_updated_at?:string; usdt_usd?:number; fx_source?:'coingecko';
  id:string; symbol:string; name:string; image:string; last_updated:string;
  current_price:number; price_change_percentage_24h:number;
  market_cap?:number; total_volume?:number; market_cap_rank?:number;
  price_change_percentage_7d_in_currency?:number;
}
export function usable(rows:Quote[], now=Date.now()){
  if (!Array.isArray(rows)) return [];
  return rows.filter(c=>{
    const age=now-Date.parse(c?.last_updated);
    return age>=-30000 && age<300000 && Number.isFinite(c.current_price) && c.current_price>0
      && typeof c.id === "string" && !!c.id && Number.isFinite(c.price_change_percentage_24h);
  });
}
export function formatPrice(p:number){
  if(p<0.0001)return p.toPrecision(4);
  const digits=p>=1?2:4;
  return p.toLocaleString('en-US',{minimumFractionDigits:digits,maximumFractionDigits:digits});
}
