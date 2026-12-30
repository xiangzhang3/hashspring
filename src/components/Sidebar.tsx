import { OptionalPanel } from '@/components/OptionalPanel';
import { DailyLinks } from '@/components/DailyLinks';
import Link from 'next/link';
import { MarketWidget } from './MarketWidget';
import { MarketHeatmap } from './MarketHeatmap';
import { MarketIndicators } from './MarketIndicators';
import { EventCalendar } from './EventCalendar';
import FearGreedGauge from './FearGreedGauge';
import DefiTVLWidget from './DefiTVLWidget';
import CoinGeckoTrending from './CoinGeckoTrending';
import type { Dictionary } from '@/lib/i18n';
import type { Locale } from '@/lib/i18n';

export function Sidebar({ dict, locale = 'en' }: { dict: Dictionary; locale?: Locale }) {
  return (
    <aside className="flex flex-col gap-6">

      {/* Fear & Greed Index — 恐惧贪婪指数 */}
      <OptionalPanel name="FearGreedGauge"><FearGreedGauge locale={locale} /></OptionalPanel>

      {/* Market Widget — 实时币价 */}
      <OptionalPanel name="MarketWidget"><MarketWidget dict={dict} /></OptionalPanel>

      {/* Key Indicators — 行业关键指标 (参照 PANews) */}
      <OptionalPanel name="MarketIndicators"><MarketIndicators locale={locale as Locale} /></OptionalPanel>

      {/* DeFi TVL — DeFi 总锁仓量 */}
      <OptionalPanel name="DefiTVLWidget"><DefiTVLWidget locale={locale} /></OptionalPanel>

      {/* Market Heatmap */}
      <OptionalPanel name="MarketHeatmap"><MarketHeatmap locale={locale} /></OptionalPanel>

      {/* CoinGecko Trending Searches — 热搜币种 */}
      <OptionalPanel name="CoinGeckoTrending"><CoinGeckoTrending locale={locale} /></OptionalPanel>

      {/* Event Calendar — 事件日历 (参照 PANews) */}
      <OptionalPanel name="EventCalendar"><EventCalendar locale={locale as Locale} /></OptionalPanel>

      {/* Daily briefing */}
      <DailyLinks locale={locale} />

      {/* Trending */}
      <div className="bg-white dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 rounded-lg p-4">
        <h3 className="text-sm font-bold mb-3">{dict.sectionTrending}</h3>
        <div className="flex flex-wrap gap-2">
          {dict.trending.map((tag) => (
            <Link key={tag} href={`/${locale}/flashnews?q=${encodeURIComponent(tag)}`} prefetch={false} className="text-xs font-medium text-[#0066FF] bg-blue-50 dark:bg-blue-900/20 px-2.5 py-1 rounded-full no-underline hover:bg-blue-100 dark:hover:bg-blue-900/30 transition-colors">
              {tag}
            </Link>
          ))}
        </div>
      </div>

    </aside>
  );
}
