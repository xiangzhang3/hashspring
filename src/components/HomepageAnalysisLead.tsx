'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { Locale } from '@/lib/i18n';
import { generatedCoverPath } from '@/lib/generated-covers';
import { displayAuthorName } from '@/lib/authors';

export interface HomepageLeadArticle {
  id: number;
  pinned?: boolean;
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
  const [paused, setPaused] = useState(false);
  const isZh = locale === 'zh';

  useEffect(() => {
    if (items.length <= 1 || paused) return;
    const timer = setInterval(() => {
      setIndex((current) => (current + 1) % items.length);
    }, 7000);
    return () => clearInterval(timer);
  }, [items.length, paused]);

  if (items.length === 0) return null;
  const active = items[index] || items[0];
  const cover = generatedCoverPath(active.slug, { dark: true, locale });

  const go = (next: number) => {
    const total = items.length;
    setIndex(((next % total) + total) % total);
  };

  return (
    <div
      className="relative overflow-hidden rounded-[4px] bg-[#2a241c] text-[#f6f1e7]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="absolute inset-y-0 left-0 w-1.5 bg-[#c4a15a]" />
      <div className="grid min-h-[320px] items-center gap-6 px-12 py-8 md:min-h-[390px] md:grid-cols-[minmax(0,1.05fr)_minmax(240px,0.95fr)] md:px-14 md:py-10">
        <div>
          <div className="mb-2 text-[12px] font-bold tracking-[0.14em] text-[#c4a15a]">
            {active.pinned
              ? (isZh ? '置頂分析' : locale === 'fil' ? 'NAKA-PIN' : 'PINNED ANALYSIS')
              : (isZh ? '分析' : 'ANALYSIS')}
          </div>
          <Link prefetch={false} href={`/${locale}/analysis/${active.slug}`} className="no-underline">
            <h2 className="text-[28px] font-bold leading-[1.28] text-[#f6f1e7] md:text-[34px]">
              {active.title}
            </h2>
          </Link>
          <div className="mt-3 text-[13px] font-semibold text-[#e7dcc8]">
            {displayAuthorName(active.author) || (isZh ? 'HashSpring 编辑部' : 'HashSpring Desk')}
          </div>
          {active.excerpt ? (
            <p className="mt-2 max-w-[520px] text-sm leading-[1.65] text-[#d6cbb8] line-clamp-3">
              {active.excerpt}
            </p>
          ) : null}
        </div>
        <Link prefetch={false} href={`/${locale}/analysis/${active.slug}`} className="block no-underline">
          <img src={cover} alt="" className="h-auto w-full" />
        </Link>
      </div>

      {items.length > 1 ? (
        <>
          <button
            type="button"
            aria-label={isZh ? '上一篇' : 'Previous'}
            onClick={() => go(index - 1)}
            className="absolute left-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/35 text-lg text-white"
          >
            ‹
          </button>
          <button
            type="button"
            aria-label={isZh ? '下一篇' : 'Next'}
            onClick={() => go(index + 1)}
            className="absolute right-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/35 text-lg text-white"
          >
            ›
          </button>
          <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 gap-1.5">
            {items.map((item, itemIndex) => (
              <button
                key={item.slug}
                type="button"
                aria-label={item.title}
                onClick={() => go(itemIndex)}
                className={`h-1.5 rounded-full ${itemIndex === index ? 'w-4 bg-white' : 'w-1.5 bg-white/40'}`}
              />
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
