import Link from 'next/link';
import type { Locale } from '@/lib/i18n';
import { generatedCoverPath } from '@/lib/generated-covers';

export interface HomepageLeadArticle {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  author: string;
}

export function HomepageAnalysisLead({
  article,
  locale,
}: {
  article: HomepageLeadArticle;
  locale: Locale;
}) {
  const isZh = locale === 'zh';
  const cover = generatedCoverPath(article.slug);

  return (
    <div className="grid items-center gap-6 md:grid-cols-[minmax(0,1.05fr)_minmax(260px,0.95fr)]">
      <div>
        <div className="mb-2 text-[12px] font-bold tracking-[0.14em] text-[#9a3412]">
          {isZh ? '分析' : 'ANALYSIS'}
        </div>
        <Link href={`/${locale}/analysis/${article.slug}`} className="no-underline">
          <h2 className="text-[28px] font-bold leading-[1.28] text-slate-950 md:text-[34px]">
            {article.title}
          </h2>
        </Link>
        {article.excerpt ? (
          <p className="mt-3 max-w-[560px] text-sm leading-[1.65] text-slate-600 line-clamp-3">
            {article.excerpt}
          </p>
        ) : null}
        <div className="mt-3 text-[13px] font-semibold text-slate-700">
          {article.author || (isZh ? 'HashSpring 编辑部' : 'HashSpring Desk')}
        </div>
      </div>
      <Link href={`/${locale}/analysis/${article.slug}`} className="block no-underline">
        <img
          src={cover}
          alt={article.title}
          className="h-auto w-full rounded-[4px] border border-[#e8eaed] bg-[#f4efe6]"
        />
      </Link>
    </div>
  );
}
