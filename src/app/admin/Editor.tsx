'use client';
import {displayAuthorName,editorialNames} from '@/lib/authors';
import {useState} from 'react';
import {Copy,keys} from '@/lib/editor';
type Entry={author:string;is_published:boolean;slug:string;title:string;source_url:string;published_at:string;content:string;content_en:string;editorial_updated_at:string|null};
const box='w-full rounded-lg bg-slate-950 p-3 text-slate-100 border border-slate-700';
export default function Editor(){
 const [text,setText]=useState(''),[source,setSource]=useState(''),[busy,setBusy]=useState(false);
 const [copy,setCopy]=useState<Copy>(),[original,setOriginal]=useState<Entry>(),[list,setList]=useState<Entry[]>([]);
 const [author,setAuthor]=useState("HashSpring");
 const [mode,setMode]=useState("archive");
 const [offset,setOffset]=useState(0),[message,setMessage]=useState(''),[link,setLink]=useState('');
 const [reviewed,setReviewed]=useState(false);
 function reset(){setCopy(undefined);setReviewed(false);setMessage('');setLink('')}
 async function action(action:string,start=0){
   setBusy(true);setMessage('');setLink('');
   try{
     const r=await fetch('/api/admin/editor',{method:'POST',headers:{'Content-Type':'application/json'},
       body:JSON.stringify({action,text,source,copy,author,reviewed,offset:start,original:original&&{slug:original.slug,editorial_updated_at:original.editorial_updated_at}})});
     const data=await r.json();
     if(!r.ok)throw Error(data.error);
     if(action==='archive'||action==='queue'){setMode(action);setList(data);setOffset(start);if(!data.length)setMessage('没有更多历史稿')}
     if(action==='prepare'){setCopy(data);setReviewed(false)}
     if(action==='publish'){setLink(data.path);setReviewed(false);setCopy(undefined)}
   }catch(e){setMessage(e instanceof Error?e.message:'操作失败')}finally{setBusy(false)}
 }
 return <details className="my-5 rounded-xl border border-slate-700 p-5">
 <summary className="cursor-pointer text-xl font-bold">编辑台 · 新闻、快讯、分析与历史修订</summary>
 <fieldset disabled={busy} className="mt-5 space-y-4 disabled:opacity-60">
 <div className="flex gap-4 text-blue-300">
 <button type="button" onClick={()=>action('archive')}>历史稿库</button><button onClick={()=>action('queue')}>新分析待审</button>
 {offset>0&&<button onClick={()=>action(mode,offset-10)}>上一页</button>}
 {list.length===10&&<button onClick={()=>action(mode,offset+10)}>下一页</button>}
 <button onClick={()=>{reset();setOriginal(undefined);setAuthor('HashSpring');setText('');setSource('')}}>新建稿件</button></div>
 {list.map(a=><button key={a.slug} className="block text-left text-sm" onClick={()=>{
 reset();setOriginal(a);setSource(a.source_url||'');setText(['分析',a.published_at,a.title,a.content_en||a.content||''].join('\n'))}}>
 {a.published_at?.slice(0,10)} · {(a.content||'').length<500?'需核对原文':'待复核'} · {displayAuthorName(a.author)} · {a.title}</button>)}
 {original&&<p className="text-amber-300">{original.is_published?'修订 · 保留原网址和首发时间':'新稿待审 · 核实来源后再生成分析'} · {displayAuthorName(original.author)} · {original.title}</p>}
 <textarea className={box} rows={7} placeholder="第一行输入 新闻 / 快讯 / 分析 / 草稿，下一行粘贴材料" value={text} onChange={e=>{reset();setText(e.target.value)}}/>
 {!original && /^(分析|新闻)[\s：:]/.test(text.trim()) && <label>发布署名<select className={box} value={author} onChange={e=>{setAuthor(e.target.value);setReviewed(false)}}>
 {editorialNames.map(name=><option key={name}>{name}</option>)}</select></label>}
 <input className={box} placeholder="HTTPS 原文链接" readOnly={!!original} value={source} onChange={e=>{reset();setSource(e.target.value)}}/>
 <div className="flex gap-5"><button className="rounded bg-blue-600 px-4 py-2" onClick={()=>action('prepare')}>生成双语预览</button>
 <button onClick={()=>{sessionStorage.setItem('hsDraft',JSON.stringify({text,source,original,copy,author}));setMessage('已保存至当前标签页，关闭后清除')}}>暂存草稿</button>
 <button onClick={()=>{const d=sessionStorage.getItem('hsDraft');if(d){const a=JSON.parse(d);reset();setText(a.text);setSource(a.source);setOriginal(a.original);setCopy(a.copy);setAuthor(a.author||"HashSpring")}}}>恢复暂存</button></div>
 {copy&&<><div className="grid gap-3 md:grid-cols-2">{keys.map((k,i)=><label key={k}>{['繁中标题','英文标题','繁中正文','英文正文'][i]}
 <textarea className={box} rows={i<2?2:12} value={copy[k]} onChange={e=>{setReviewed(false);setCopy({...copy,[k]:e.target.value})}}/></label>)}</div>
 {!text.trim().startsWith('草稿')&&<div className="flex flex-wrap gap-4"><label><input type="checkbox" checked={reviewed} onChange={e=>setReviewed(e.target.checked)}/> 已核对事实、来源授权、日期及两个语言版本</label>
 <button disabled={!reviewed} className="rounded bg-blue-600 px-4 py-2 disabled:opacity-40" onClick={()=>action('publish')}>{original?.is_published?'保存修订并重新发布':'确认发布到 HashSpring'}</button></div>}</>}
 <p role="status">{busy?'处理中…':message}{link&&<a className="text-blue-300" href={link}>查看已发布内容 →</a>}</p>
 </fieldset></details>
}
