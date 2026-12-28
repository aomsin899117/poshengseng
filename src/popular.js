// สินค้าขายดี: นับจำนวนบิลที่มีสินค้านั้นใน 30 วันล่าสุด (นับบิล ไม่นับน้ำหนัก กก. กับกระสอบจึงเทียบกันได้)
import{useEffect,useState}from'react';
import{db}from'./db';
import{supabase}from'./sync';
import{REPORT_START}from'./report';

const KEY='hengSengPopular';
export const HOT_COUNT=10; // จำนวนอันดับแรกที่ติดป้าย "ขายดี"

export function countBills(sales,now=Date.now()){
 const since=Math.max(now-30*86400000,Date.parse(REPORT_START+'T00:00:00+07:00')),score={};
 for(const s of sales){if(s.voidedAt||Date.parse(s.createdAt)<since)continue;for(const id of new Set((s.items||[]).map(x=>x.id)))score[id]=(score[id]||0)+1}
 return score;
}

// อัปเดตตอนเปิดแอปและทุก 30 นาที ลำดับจะได้ไม่ขยับระหว่างขาย
export function usePopularity(signedIn){
 const[score,setScore]=useState(()=>{try{return JSON.parse(localStorage.getItem(KEY))||{}}catch{return{}}});
 useEffect(()=>{
  let live=true;
  const load=async()=>{
   let next=null;
   if(signedIn&&supabase&&navigator.onLine){const{data,error}=await supabase.rpc('product_popularity');if(!error)next=Object.fromEntries(data.map(x=>[x.id,Number(x.bills)]))}
   if(!next){if(signedIn&&Object.keys(score).length)return;next=countBills(await db.sales.toArray())}
   if(!live)return;setScore(next);try{localStorage.setItem(KEY,JSON.stringify(next))}catch{}
  };
  load();const t=setInterval(load,30*60000);return()=>{live=false;clearInterval(t)};
 },[signedIn]);
 return score;
}

// เรียงตามคะแนน ที่คะแนนเท่ากันคงลำดับรหัสเดิม
export const byPopularity=(list,score)=>[...list].sort((a,b)=>(score[b.id]||0)-(score[a.id]||0));
export const hotIds=(list,score)=>new Set(byPopularity(list.filter(p=>score[p.id]),score).slice(0,HOT_COUNT).map(p=>p.id));
