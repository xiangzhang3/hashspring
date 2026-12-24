import Link from 'next/link';

import { authorPath, displayAuthorName, normalizeAuthorName } from '@/lib/authors';
import { fetchAuthorDirectory } from '@/lib/server/authors';

export async function AuthorLink({
  author,
  locale,
  fallback,
  className,
}: {
  author?: string | null;
  locale: string;
  fallback: string;
  className?: string;
}) {
  const stored = normalizeAuthorName(author);
  const name = displayAuthorName(stored);
  const label = name || fallback;
  let href = name ? authorPath(locale, name) : '';

  if (name) {
    const directory = await fetchAuthorDirectory();
    const profile = directory.authors.find(
      (item) =>
        item.name === name ||
        item.name.toLowerCase() === name.toLowerCase() ||
        item.queryNames.includes(stored) ||
        item.queryNames.includes(name),
    );
    if (profile) href = `/${locale}/author/${encodeURIComponent(profile.slug)}`;
  }

  if (!href) {
    return <span className={className}>{label}</span>;
  }

  return (
    <Link href={href} className={className ? `${className} hover:text-blue-500 hover:underline` : 'hover:text-blue-500 hover:underline'}>
      {label}
    </Link>
  );
}
