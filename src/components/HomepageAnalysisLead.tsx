'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { Locale } from '@/lib/i18n';
import { coverStyleForArticle, generatedCoverPath } from '@/lib/generated-covers';

export interface HomepageLeadArticle {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  author: string;
}

export function HomepageAnalysisLead({
  items,
  locale,
}: {
  items: HomepageLeadArticle[];
  locale: Locale;
}) {
  const [index, setIndex] = useState(0);
  const isZh = locale === 'zh';

  useEffect(() => {
    if (items.length <= 1) return;
    const timer = setInterval(() => {
      setIndex((current) => (current + 1) % items.length);
    }, 7000);
    return () => clearInterval(timer);
  }, [items.length]);

  if (items.length === 0) return null;
  const active = items[index] || items[0];
  const cover = generatedCoverPath(active.slug, { hero: true });
  const style = coverStyleForArticle(active.id, active.slug);
  const lightCover = style === 'cream-green' || style === 'cream-amber';
  const titleClass = lightCover ? 'text-slate-950' : 'text-white';
  const metaClass = lightCover ? 'text-slate-800' : 'text-white';
  const excerptClass = lightCover ? 'text-slate-700' : 'text-[#e8e0d4]';
  const kickerClass = lightCover ? 'text-[#9a3412]' : 'text-[#f3e6c4]';
  const panelClass = lightCover ? 'bg-[#f7f4ef]' : 'bg-[#111814]';
  const dotOn = lightCover ? 'bg-slate-900' : 'bg-white';
  const dotOff = lightCover ? 'bg-slate-900/30' : 'bg-white/40';

  return (
    <div className={`relative min-h-[320px] overflow-hidden rounded-[4px] md:min-h-[452px] ${lightCover ? 'bg-[#f7f4ef] text-slate-950' : 'bg-[#1c1915] text-white'}`}>
      <img
        src={cover}
        alt=""
        className="absolute inset-0 h-full w-full object-cover"
      />
      <div className={`absolute inset-x-0 bottom-0 ${panelClass} px-6 pb-12 pt-5 md:px-7`}>
        <div className={`mb-2 text-[12px] font-bold tracking-[0.14em] ${kickerClass}`}>
          {isZh ? '分析' : 'ANALYSIS'}
        </div>
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <Link href={`/${locale}/analysis/${active.slug}`} className="no-underline">
            <h2 className={`max-w-[560px] text-[26px] font-bold leading-[1.28] md:text-[32px] ${titleClass}`}>
              {active.title}
            </h2>
          </Link>
          <div className={`shrink-0 text-[13px] font-semibold ${metaClass}`}>
            {active.author || (isZh ? 'HashSpring 编辑部' : 'HashSpring Desk')}
          </div>
        </div>
        {active.excerpt ? (
          <p className={`mt-2 max-w-[560px] text-sm leading-[1.65] line-clamp-2 ${excerptClass}`}>
            {active.excerpt}
          </p>
        ) : null}
      </div>
      <div className="absolute bottom-4 left-7 flex gap-1.5">
        {items.map((item, itemIndex) => (
          <button
            key={item.slug}
            type="button"
            aria-label={item.title}
            onClick={() => setIndex(itemIndex)}
            className={`h-1.5 rounded-full ${itemIndex === index ? `w-4 ${dotOn}` : `w-1.5 ${dotOff}`}`}
          />
        ))}
      </div>
    </div>
  );
}
