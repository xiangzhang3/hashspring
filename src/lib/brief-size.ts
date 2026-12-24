export function chineseLength(text:string){
  return (text.match(/[\u3400-\u9fff]/g)||[]).length;
}
export function briefSize(material:string){
  const units=chineseLength(material)+material.replace(/[\u3400-\u9fff\s]/g,'').length/3;
  if(units>=3000)return {zh:'800–1000',words:'460–620',min:800};
  if(units>=1500)return {zh:'500–800',words:'300–460',min:500};
  if(units>=750)return {zh:'300–500',words:'180–300',min:300};
  return {zh:'200–300',words:'120–180',min:200};
}
