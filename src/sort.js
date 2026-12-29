// เรียงสินค้าให้หมวดเดียวกัน หน่วยเดียวกัน อยู่ติดกัน
// ลำดับหมวดและหน่วยยึดตามรหัสตัวแรกของกลุ่ม สินค้าใหม่จึงไปต่อท้ายกลุ่มของตัวเอง
import{stripPack}from'./cost';
const named=p=>p.name?0:1;
const num=p=>{const n=parseInt(String(p.code||'').replace(/\D/g,''),10);return Number.isNaN(n)?Infinity:n};
const cat=p=>String(p.category||'').trim();
const unit=p=>cat(p)+'|'+stripPack(p.unit).replace(/[.\s]/g,'');
export const byCode=list=>[...list].sort((a,b)=>num(a)-num(b)||0);
export function byGroup(list){
 const first=key=>{const m=new Map();for(const p of list){const k=key(p);if(!m.has(k)||num(p)<m.get(k))m.set(k,num(p))}return m};
 const cats=first(cat),units=first(unit);
 return[...list].sort((a,b)=>named(a)-named(b)||cats.get(cat(a))-cats.get(cat(b))||cat(a).localeCompare(cat(b),'th')||units.get(unit(a))-units.get(unit(b))||unit(a).localeCompare(unit(b),'th')||num(a)-num(b)||0);
}
