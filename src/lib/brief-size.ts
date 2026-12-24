export const FLASH_MIN = 200;

export function chineseLength(text:string){
  return (text.match(/[\u3400-\u9fff]/g)||[]).length;
}
export function briefSize(material:string){
  const units=chineseLength(material)+material.replace(/[\u3400-\u9fff\s]/g,'').length/3;
  if(units>=3000)return {zh:'800–1000',words:'460–620',min:800};
  if(units>=1500)return {zh:'500–800',words:'300–460',min:500};
  if(units>=750)return {zh:'300–500',words:'240–320',min:300};
  return {zh:'200–300',words:'210–260',min:200};
}

export function englishWords(text:string){
  return (text.replace(/https?:\/\/\S+/g,'').match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g)||[]).length;
}

export function hasChinese(text:string){
  return /[\u3400-\u9fff]/.test(text||'');
}

/** Chinese flashes are counted in Han characters. English flashes stay on the existing word count. */
export function flashUnits(text:string, lang:'zh'|'en'){
  return lang==='zh' ? chineseLength(text||'') : englishWords(text||'');
}

export function sourceMeasure(text:string){
  const zh=chineseLength(text||'');
  const en=englishWords(text||'');
  if(zh>=20 && zh>=en) return {lang:'zh' as const, units:zh};
  return {lang:'en' as const, units:en};
}

/** Under 200: keep the actual length. Over 200: published body must be at least 200. Never pad. */
export function bodyMeetsLengthRule(source:string, body:string, lang:'zh'|'en'){
  const sourceUnits=sourceMeasure(source).units;
  const bodyUnits=flashUnits(body, lang);
  if(!String(body||'').trim() || bodyUnits<=0) return false;
  if(sourceUnits<FLASH_MIN) return true;
  return bodyUnits>=FLASH_MIN;
}
