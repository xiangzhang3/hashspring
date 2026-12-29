export const previews = {
  ko: ['한국어','최신 분석','영어 원문','홈','속보','시장','현재 분석을 불러올 수 없습니다.'],
  ja: ['日本語','最新の分析','英語の原文','ホーム','速報','市場','現在、分析を読み込めません。'],
  ru: ['Русский','Последняя аналитика','Статьи на английском','Главная','Новости','Рынок','Не удалось загрузить статьи.'],
  es: ['Español','Últimos análisis','Artículos en inglés','Inicio','Noticias','Mercados','No hay artículos disponibles.'],
  pt: ['Português','Análises recentes','Artigos em inglês','Início','Notícias','Mercados','Artigos indisponíveis no momento.'],
  ar: ['العربية','أحدث التحليلات','المقالات باللغة الإنجليزية','الرئيسية','أخبار عاجلة','الأسواق','تعذر تحميل المقالات حاليًا.'],
} as const;
export type Preview = keyof typeof previews;
export function isPreview(value: string): value is Preview {
  return Object.prototype.hasOwnProperty.call(previews, value);
}
const countries = {
  zh: 'CN TW HK MO', ko: 'KR', ja: 'JP', ru: 'RU BY KZ KG TJ UZ AM AZ MD TM',
  pt: 'BR', es: 'AR BO CL CO CR CU DO EC SV GT HN MX NI PA PY PE PR UY VE',
  ar: 'AE BH DZ EG IQ JO KW LB LY MA OM PS QA SA SD SY TN YE',
  fil: 'PH',
};
export function preferred(region: string, language: string, saved: string) {
  if (Object.prototype.hasOwnProperty.call(countries, saved) || saved === 'en') return saved;
  for (const [code, list] of Object.entries(countries)) {
    if (list.split(' ').includes(region.toUpperCase())) return code;
  }
  if (region) return 'en';
  const first = language.toLowerCase().split(/[-,;]/)[0].trim();
  return Object.prototype.hasOwnProperty.call(countries, first) ? first : 'en';
}
