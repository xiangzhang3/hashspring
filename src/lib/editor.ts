export const commands = ['快讯','新闻','分析','草稿'] as const;
export function parseCommand(text:string){
  const match=text.trim().match(/^(快讯|新闻|分析|草稿)[\s：:]+([\s\S]+)$/);
  if(!match) throw Error('请以快讯、新闻、分析或草稿开头');
  const kind=match[1], material=match[2].trim();
  if(material.length<20 || material.length>24000) throw Error('请提供 20 至 24000 字符的材料，长稿请分篇处理');
  if(kind==='分析' && material.length<600) throw Error('分析材料不足，请补充正文或改为快讯');
  return {kind,material};
}
export const keys=['title','title_en','content','content_en'] as const;
export type Copy=Record<typeof keys[number],string>;
export function validateCopy(value:Copy,kind:string){
  for(const k of keys){
    const v=value?.[k];
    if(typeof v!=='string'||!v.trim()||v.length>(k.startsWith('title')?250:30000)||/[<>]/.test(v)) throw Error('请检查中英文标题与纯文本正文');
  }
  if(!/[\u3400-\u9fff]/.test(value.content)||!/[a-z]/i.test(value.content_en)) throw Error('请补全双语内容');
  if(kind==='分析' && (value.content.length<350||value.content_en.length<600)) throw Error('分析过短，请补充证据或改发快讯');
  return Object.fromEntries(keys.map(k=>[k,value[k].trim()])) as Copy;
}
