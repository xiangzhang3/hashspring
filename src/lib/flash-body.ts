import {hasChinese} from '@/lib/brief-size';

export function pickLocalizedBody(row:{
  body_en?:string|null; body_zh?:string|null; body_fil?:string|null;
  description?:string|null; description_en?:string|null; description_zh?:string|null; description_fil?:string|null;
}, locale:string){
  if(locale==='zh'){
    for(const value of [row.body_zh, row.description_zh]){
      if(value && hasChinese(value)) return value;
    }
    return row.body_zh || row.description_zh || row.body_en || row.description_en || row.description || '';
  }
  if(locale==='fil'){
    return row.body_fil || row.description_fil || row.body_en || row.description_en || row.description || '';
  }
  return row.body_en || row.description_en || row.description || '';
}

export function chineseBodyNeedsTranslation(locale:string, body:string){
  return locale==='zh' && Boolean(body) && !hasChinese(body);
}
