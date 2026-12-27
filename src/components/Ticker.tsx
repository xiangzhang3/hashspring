'use client';
import {useQuotes} from '@/lib/use-quotes';
import {formatPrice} from '@/lib/quotes';

import { useEffect, useState, useRef, useCallback } from 'react';

interface CoinPrice {
  symbol: string;
  name: string;
  price: string;
  priceRaw: number;
  change24h: string;
  up: boolean;
  flash: 'up' | 'down' | null;
}

// Placeholder shown only during initial load — replaced as soon as first API call succeeds
const LOADING_COINS: CoinPrice[] = [
  { symbol: 'BTC', name: 'Bitcoin', price: '—', priceRaw: 0, change24h: '—', up: true, flash: null },
  { symbol: 'ETH', name: 'Ethereum', price: '—', priceRaw: 0, change24h: '—', up: true, flash: null },
  { symbol: 'SOL', name: 'Solana', price: '—', priceRaw: 0, change24h: '—', up: true, flash: null },
  { symbol: 'BNB', name: 'BNB', price: '—', priceRaw: 0, change24h: '—', up: true, flash: null },
  { symbol: 'XRP', name: 'XRP', price: '—', priceRaw: 0, change24h: '—', up: true, flash: null },
  { symbol: 'ADA', name: 'Cardano', price: '—', priceRaw: 0, change24h: '—', up: true, flash: null },
  { symbol: 'DOGE', name: 'Dogecoin', price: '—', priceRaw: 0, change24h: '—', up: true, flash: null },
  { symbol: 'AVAX', name: 'Avalanche', price: '—', priceRaw: 0, change24h: '—', up: true, flash: null },
];

const COINGECKO_IDS = 'bitcoin,ethereum,solana,binancecoin,ripple,cardano,dogecoin,avalanche-2';
const SYMBOL_MAP: Record<string, string> = {
  bitcoin: 'BTC', ethereum: 'ETH', solana: 'SOL', binancecoin: 'BNB',
  ripple: 'XRP', cardano: 'ADA', dogecoin: 'DOGE', 'avalanche-2': 'AVAX',
};
const NAME_MAP: Record<string, string> = {
  bitcoin: 'Bitcoin', ethereum: 'Ethereum', solana: 'Solana', binancecoin: 'BNB',
  ripple: 'XRP', cardano: 'Cardano', dogecoin: 'Dogecoin', 'avalanche-2': 'Avalanche',
};

export function Ticker() {
  const {rows,loading,delayed}=useQuotes();
  const list=COINGECKO_IDS.split(',').flatMap(id=>rows.filter(c=>c.id===id));
  const [x,setX]=useState(0);
  const isLive=!delayed;
  const coins:CoinPrice[]=list.length?list.map(c=>({symbol:SYMBOL_MAP[c.id],name:NAME_MAP[c.id],
    price:c.display_currency==='USDT'?formatPrice(c.current_price)+' USDT':'$'+formatPrice(c.current_price),priceRaw:c.current_price,up:c.price_change_percentage_24h>=0,
    change24h:Math.abs(c.price_change_percentage_24h).toFixed(2),flash:null})):LOADING_COINS;
  useEffect(() => {
    const id = setInterval(() => setX((p) => p - 0.8), 20);
    return () => clearInterval(id);
  }, []);

  const items = [...coins, ...coins, ...coins, ...coins];

  return (
    <div className="bg-[#0f1419] h-10 overflow-hidden flex items-center relative">
      {!isLive && coins[0]?.price !== '—' && (
        <div className="absolute right-2 top-1/2 -translate-y-1/2 z-10 text-yellow-500/60 text-[10px] animate-pulse">
          reconnecting...
        </div>
      )}
      <div
        className="flex items-center whitespace-nowrap will-change-transform"
        style={{ transform: `translateX(${x % 2000}px)` }}
      >
        {items.map((coin, i) => {
          const isLoading = coin.price === '—';
          // Flash color classes
          const priceColor = isLoading
            ? 'text-gray-600 animate-pulse'
            : coin.flash === 'up'
              ? 'text-green-400 ticker-flash-up'
              : coin.flash === 'down'
                ? 'text-red-400 ticker-flash-down'
                : 'text-gray-200';

          return (
            <div key={i} className="inline-flex items-center gap-2 px-5 border-r border-gray-800">
              <span className="text-gray-500 text-xs font-bold">{coin.symbol}</span>
              <span className={`text-[13px] font-semibold tabular-nums transition-colors duration-300 ${priceColor}`}>
                {isLoading ? '—' : coin.price}
              </span>
              {!isLoading && (
                <span className={`text-xs font-bold tabular-nums ${coin.up ? 'text-green-500' : 'text-red-500'}`}>
                  {coin.up ? '▲' : '▼'} {coin.up ? '+' : '-'}{coin.change24h}%
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Flash animation styles */}
      <style jsx>{`
        @keyframes tickerFlashUp {
          0%   { text-shadow: none; }
          20%  { text-shadow: 0 0 8px rgba(34, 197, 94, 0.6); }
          100% { text-shadow: none; }
        }
        @keyframes tickerFlashDown {
          0%   { text-shadow: none; }
          20%  { text-shadow: 0 0 8px rgba(239, 68, 68, 0.6); }
          100% { text-shadow: none; }
        }
        .ticker-flash-up {
          animation: tickerFlashUp 1.5s ease-out;
        }
        .ticker-flash-down {
          animation: tickerFlashDown 1.5s ease-out;
        }
      `}</style>
    </div>
  );
}
