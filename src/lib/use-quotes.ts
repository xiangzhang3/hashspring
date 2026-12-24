'use client';
import {useSyncExternalStore} from 'react';
import {Quote,usable} from './quotes';

const initial={rows:[] as Quote[],loading:true,delayed:false};
let state=initial;
const listeners=new Set<()=>void>();
let timer:ReturnType<typeof setInterval>,pending=false;
function publish(rows:Quote[],failed=false){
  state={rows,loading:false,delayed:failed||rows.some(r=>Date.now()-Date.parse(r.last_updated)>=120000)};
  listeners.forEach(fn=>fn());
}
async function refresh(){
  if(pending)return;
  pending=true;
  try{
    const res=await fetch('/api/prices?type=markets',{cache:'no-store',signal:AbortSignal.timeout(12000)});
    if(!res.ok)throw Error();
    const rows=usable(await res.json());
    if(!rows.length)throw Error();
    publish(rows,res.headers.get('X-Price-Fresh')!=='true');
  }catch{publish(usable(state.rows),true)}
  finally{pending=false}
}
function subscribe(fn:()=>void){
  listeners.add(fn);
  if(listeners.size===1){
    if(state.rows.length)publish(usable(state.rows),state.delayed);
    void refresh();
    timer=setInterval(refresh,30000);
    window.addEventListener('focus',refresh);
  }
  return ()=>{
    listeners.delete(fn);
    if(!listeners.size){clearInterval(timer);window.removeEventListener('focus',refresh);state=initial}
  };
}
export function useQuotes(){return useSyncExternalStore(subscribe,()=>state,()=>initial)}
