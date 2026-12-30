import {generateSeoSlug} from './seo';

type Entry = {content_hash:string; title?:string|null; title_en?:string|null};
export function lookupFilter(slug:string) {
  if (!/^[a-zA-Z0-9_-]{1,200}$/.test(slug)) return null;
  const suffix = slug.split('-').pop()!;
  const prefix = slug.slice(0,50);
  const parts = ['content_hash.eq.'+slug];
  if (/^[a-zA-Z0-9_]{3,32}$/.test(suffix)) {
    parts.push('content_hash.like.*'+suffix, 'content_hash.like.h'+suffix+'*', 'content_hash.like.'+suffix+'*');
  }
  if(slug.length>8 && slug.at(-9)==='-') {
    const old = slug.slice(-8);
    parts.push('content_hash.like.'+old+'*','content_hash.like.h'+old+'*');
  }
  if(prefix.length===50) parts.push('content_hash.like.'+prefix+'*');
  return '('+parts.join(',')+')';
}

export function resolveFlash<T extends Entry>(rows:T[], slug:string):T|undefined {
  const direct = rows.find(r=>r.content_hash===slug);
  if(direct) return direct;
  const exact = rows.filter(r=>{
    const id=r.content_hash;
    const old=id.replace(/^h/,'').slice(0,8);
    return [r.title_en,r.title].some(title=>{
      if(!title) return false;
      const canonical=generateSeoSlug(title,id);
      return slug===canonical || slug===canonical.replace(/-[a-f0-9]{8}$/i,'-'+old);
    });
  });
  if(exact.length) return exact.length===1 ? exact[0] : undefined;
  const suffix=slug.split('-').pop()!;
  if(!/^[a-z0-9]{5,10}$/i.test(suffix)) return;
  const matches=rows.filter(r=>r.content_hash==='h'+suffix ||
    (/^[a-f0-9]{8}$/i.test(suffix) && r.content_hash.endsWith('-'+suffix)));
  return matches.length===1 ? matches[0] : undefined;
}

export async function findArchiveMatch<T extends Entry>(
  slug:string, read:(query:string)=>Promise<T[]|undefined>
): Promise<T|null|undefined> {
  const filter=lookupFilter(slug);
  if(!filter) return null;
  const candidates:T[]=[];
  for(let offset=0;;offset+=500){
    const params=new URLSearchParams({select:'content_hash,title,title_en',or:filter,order:'content_hash.asc',limit:'500',offset:String(offset)});
    const batch=await read('flash_news?'+params);
    if(!Array.isArray(batch)) return undefined;
    candidates.push(...batch);
    if(batch.length<500) break;
    if(offset>=9500) return undefined;
  }
  return resolveFlash(candidates,slug) ?? null;
}

export async function lookupArchive<T extends Entry>(
  slug:string, fields:string, read:(query:string)=>Promise<T[]|undefined>
): Promise<T|null|undefined> {
  const found=await findArchiveMatch(slug,read);
  if(!found) return found;
  const params=new URLSearchParams({select:fields,content_hash:'eq.'+found.content_hash,limit:'1'});
  const full=await read('flash_news?'+params);
  return full?.[0]?.content_hash===found.content_hash ? full[0] : undefined;
}
