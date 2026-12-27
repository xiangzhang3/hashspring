'use client';
import {useQuotes} from '@/lib/use-quotes';
import {formatPrice} from '@/lib/quotes';

import type { Dictionary } from '@/lib/i18n';
import { useEffect, useState, useRef, useCallback } from 'react';

interface MarketCoin {
  s: string;      // symbol
  n: string;      // name
  p: string;      // price formatted
  pRaw: number;   // price raw for comparison
  c: string;      // 24h change
  u: boolean;     // up?
  flash?: 'up' | 'down' | null; // flash animation state
}

// No hardcoded fallback — show loading skeleton until real API data arrives

const COINGECKO_IDS = 'bitcoin,ethereum,solana,binancecoin,ripple';
const SYMBOL_MAP: Record<string, string> = {
  bitcoin: 'BTC', ethereum: 'ETH', solana: 'SOL', binancecoin: 'BNB', ripple: 'XRP',
};
const NAME_MAP: Record<string, string> = {
  bitcoin: 'Bitcoin', ethereum: 'Ethereum', solana: 'Solana', binancecoin: 'BNB', ripple: 'XRP',
};

export function MarketWidget({ dict }: { dict: Dictionary }) {
  const {rows,loading,delayed}=useQuotes();
  const list=COINGECKO_IDS.split(',').flatMap(id=>rows.filter(c=>c.id===id));
  const coins:MarketCoin[]=list.map(c=>({s:SYMBOL_MAP[c.id],n:NAME_MAP[c.id],
    p:c.display_currency==='USDT'?formatPrice(c.current_price)+' USDT':'$'+formatPrice(c.current_price),pRaw:c.current_price,u:c.price_change_percentage_24h>=0,
    c:Math.abs(c.price_change_percentage_24h).toFixed(2)}));
  // Loading skeleton
  if (loading && coins.length === 0) {
    return (
      <div className="bg-white dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700 flex justify-between items-center">
          <h3 className="text-base font-bold">{dict.sectionMarket}</h3>
          <span className="text-[10px] text-gray-400 tabular-nums">{!list.length?'—':(delayed?'⚠ ':'')+new Date(Math.min(...list.map(c=>Date.parse(c.last_updated)))).toLocaleTimeString()}</span>
        </div>
        <div className="divide-y divide-gray-100 dark:divide-gray-700">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-center justify-between px-4 py-3 animate-pulse">
              <div>
                <div className="w-10 h-4 bg-gray-200 dark:bg-gray-700 rounded mb-1" />
                <div className="w-16 h-3 bg-gray-200 dark:bg-gray-700 rounded" />
              </div>
              <div className="text-right">
                <div className="w-20 h-4 bg-gray-200 dark:bg-gray-700 rounded mb-1 ml-auto" />
                <div className="w-12 h-3 bg-gray-200 dark:bg-gray-700 rounded ml-auto" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
      {/* Header with live dot */}
      <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700 flex justify-between items-center">
        <div className="flex items-center gap-2">
          <h3 className="text-base font-bold">{dict.sectionMarket}</h3>
        </div>
        <span className="text-[10px] text-gray-400 tabular-nums">{!list.length?'—':(delayed?'⚠ ':'')+new Date(Math.min(...list.map(c=>Date.parse(c.last_updated)))).toLocaleTimeString()}</span>
      </div>

      <div className="text-xs text-center text-amber-600">{!list.length?'USD — N/A':delayed?'⚠ Delayed / 延遲':null}</div>
      <div>
        {coins.map((coin, i) => {
          // Flash background color
          const flashBg = coin.flash === 'up'
            ? 'animate-flash-green'
            : coin.flash === 'down'
              ? 'animate-flash-red'
              : '';

          return (
            <div
              key={coin.s}
              className={`flex items-center justify-between px-4 py-3 transition-colors duration-300 ${flashBg} ${
                i < coins.length - 1 ? 'border-b border-gray-100 dark:border-gray-700' : ''
              }`}
            >
              <div>
                <div className="font-bold text-sm">{coin.s}</div>
                <div className="text-[11px] text-gray-400">{coin.n}</div>
              </div>
              <div className="text-right">
                <div className={`font-semibold text-sm tabular-nums transition-colors duration-300 ${
                  coin.flash === 'up' ? 'text-green-500' : coin.flash === 'down' ? 'text-red-500' : ''
                }`}>
                  {coin.p}
                </div>
                <div className={`text-xs font-bold tabular-nums ${coin.u ? 'text-green-500' : 'text-red-500'}`}>
                  {coin.u ? '▲' : '▼'} {coin.c}%
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Inline keyframes for flash animations */}
      <style jsx>{`
        @keyframes flashGreen {
          0%   { background-color: transparent; }
          15%  { background-color: rgba(34, 197, 94, 0.15); }
          100% { background-color: transparent; }
        }
        @keyframes flashRed {
          0%   { background-color: transparent; }
          15%  { background-color: rgba(239, 68, 68, 0.15); }
          100% { background-color: transparent; }
        }
        .animate-flash-green {
          animation: flashGreen 1.2s ease-out;
        }
        .animate-flash-red {
          animation: flashRed 1.2s ease-out;
        }
      `}</style>
    </div>
  );
}
