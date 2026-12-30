import { generateSeoSlug, SITE_URL, SITE_LOCALES, type SiteLocale } from '@/lib/seo';
import { getSupabaseUrl } from '@/lib/server/supabase';

import { parse, type DefaultTreeAdapterTypes as Tree } from 'parse5';

function attr(node:Tree.Element, name:string) {
  return node.attrs.find(a=>a.name===name)?.value;
}
function visible(node:Tree.Element) {
  return !['script','style','noscript','template'].includes(node.tagName) && attr(node,'hidden')===undefined;
}
function find(root:Tree.ParentNode, match:(node:Tree.Element)=>boolean): Tree.Element | undefined {
  for (const child of root.childNodes) {
    if (!('tagName' in child) || !visible(child)) continue;
    if (match(child)) return child;
    const nested = find(child,match);
    if (nested) return nested;
  }
}
function text(root?:Tree.Element):string {
  if (!root) return '';
  return root.childNodes.map(child => 'value' in child ? child.value :
    ('tagName' in child && visible(child) ? text(child) : '')).join('');
}
export const CHECK_AGENT = 'HashSpring-ReaderCheck/1.0';
type Outcome = 'ok' | 'summary' | 'fallback' | 'pending' | 'failed' | 'slow';
type Result = { outcome: Outcome; reason: string; chars: number };
type Job = {
  check_id: number; item_id: number; attempt: number; kind: 'flash' | 'analysis';
  locale: SiteLocale; live_at: string; slug: string; source_title: string; content_hash: string; details: object[];
};
export function storyPath(j: Pick<Job,'kind'|'locale'|'slug'|'source_title'|'content_hash'>) {
  if (!SITE_LOCALES.includes(j.locale) || !['flash','analysis'].includes(j.kind)) throw Error('Invalid route');
  const slug = j.kind === 'flash' ? generateSeoSlug(j.source_title, j.content_hash) : j.slug;
  if (!slug || slug === '.' || slug === '..' || /[\/\\]/.test(slug)) throw Error('Invalid story');
  return '/' + j.locale + '/' + j.kind + '/' + encodeURIComponent(slug);
}

export function inspectDocument(html:string, path:string, fallback:boolean):Result {
  const doc = parse(html);
  const failed = (reason:string):Result => ({outcome:'failed',reason,chars:0});
  const area = find(doc,el=>el.tagName==='main') || doc;
  const title = text(find(area,el=>el.tagName==='h1')).trim();
  if (!title || /Something went wrong|An unexpected error occurred|temporarily unavailable|发生了意外错误|出了一些问题|暫時無法載入|暂时无法加载|出问题了/i.test(title)) return failed('error-or-title');
  const link = find(doc,el=>el.tagName==='link' && attr(el,'rel')==='canonical');
  const canonical = link && attr(link,'href');
  if (!canonical || decodeURIComponent(canonical) !== decodeURIComponent(SITE_URL+path)) return failed('wrong-canonical');
  const story = find(area,el=>el.tagName==='article');
  if (!story) return failed('no-article');
  if (!fallback && attr(story,'data-hs-story') !== decodeURIComponent(path.split('/').pop()!)) return failed('wrong-article');
  if (attr(story,'data-hs-pending') || /English translation pending/i.test(title)) return {outcome:'pending',reason:'translation',chars:0};
  const summary = find(story,el=>attr(el,'data-hs-summary')==='true');
  const body = find(story,el=>attr(el,'class')?.split(/\s+/).includes('article-body')===true);
  const chars = text(summary || body).replace(/\s+/g,' ').trim().length || 0;
  if (!chars) return failed('empty-body');
  if (fallback) return {outcome:'fallback',reason:'reader',chars};
  return summary ? {outcome:'summary',reason:'archived-excerpt',chars} : {outcome:'ok',reason:'body',chars};
}

async function database(path:string,method:'POST'|'PATCH',data:unknown) {
  const key = process.env.SUPABASE_SERVICE_KEY?.trim();
  const url = getSupabaseUrl();
  if (!url || !key) throw Error('missing database configuration');
  const res = await fetch(url+'/rest/v1/'+path, {
    method, body:JSON.stringify(data), cache:'no-store', redirect:'error', signal:AbortSignal.timeout(9000),
    headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json',Prefer:'return=representation'},
  });
  if (!res.ok) throw Error('check store returned '+res.status);
  return res.json();
}

async function check(job: Job) {
  const start = Date.now();
  let path = '', status = 0, requestId = '';
  let result:Result;
  try {
    path = storyPath(job);
    const res = await fetch(SITE_URL+path,{cache:'no-store',redirect:'manual',signal:AbortSignal.timeout(11500),
      headers:{'User-Agent':CHECK_AGENT,Accept:'text/html'}});
    status = res.status;
    requestId = (res.headers.get('x-vercel-id') || '').slice(0,120);
    result = status === 200 ? inspectDocument(await res.text(),path,res.headers.get('x-hashspring-reader')==='1')
      : {outcome:'failed',reason:'http-'+status,chars:0};
  } catch (e) {
    const timedOut = e instanceof Error && /Timeout|Abort/.test(e.name);
    result = {outcome:'failed',reason:timedOut?'timeout':!path?'invalid-route':status?'invalid-html':'network',chars:0};
  }
  const ms = Date.now()-start;
  if (ms>=8000 && result.outcome==='ok') result = {...result,outcome:'slow',reason:'over-8s'};
  const checked_at = new Date().toISOString();
  const detail = {checked_at,ms,status,requestId,...result};
  const updated = await database('hs_publication_checks?id=eq.'+job.check_id+'&attempt=eq.'+job.attempt+
    '&outcome=eq.running&select=id','PATCH',{checked_at,path,outcome:result.outcome,details:[...job.details,detail]});
  if (updated.length!==1) throw Error('check lease lost');
  if (!['ok','summary'].includes(result.outcome)) {
    console.warn('[publication-check]',JSON.stringify({kind:job.kind,id:job.item_id,lang:job.locale,attempt:job.attempt,...detail}));
  }
  return result.outcome;
}

export async function runPublicationChecks() {
  const jobs: Job[] = await database('rpc/hs_claim_publication_checks','POST',{});
  if (!Array.isArray(jobs)) throw Error('invalid job queue');
  const totals:Record<string,number>={};
  let lost=0;
  const start = Date.now();
  // Keep a bounded number of public requests in flight, even after an outage.
  async function work() {
    while (jobs.length && Date.now()-start < 106000) {
      const job = jobs.shift()!;
      try {
        const label = await check(job);
        totals[label]=(totals[label] || 0)+1;
      } catch { lost++; } // Unfinished leases are recovered on the next tick.
    }
  }
  await Promise.all(Array.from({length:4},work));
  const unfinished = lost + jobs.length;
  if (unfinished) console.error('[publication-check] incomplete', unfinished);
  return {totals,unfinished};
}
