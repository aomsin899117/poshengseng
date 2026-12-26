// สะสมยอดซื้อ: ครบ 2,000 แลกคืน 0.5% เป็นส่วนลด, ครบ 3,000 เลือกส่วนลดหรือของแถม แลกแล้วเริ่มนับใหม่
// ยอดรีเซ็ตทุกไตรมาส (เวลาไทย) ยอดก่อนปี 2027 ยกไปรวมกับไตรมาสแรกของปี 2027
export const CASH_MIN=2000, GIFT_MIN=3000, RATE=0.005;
const NO_POINTS=['บุหรี่']; // ยาสูบห้ามส่งเสริมการขาย
export const eligibleAmount=(items,products)=>Math.round(items.reduce((s,x)=>{const cat=x.category??products.find(p=>p.id===x.id)?.category;return NO_POINTS.includes(cat)?s:s+x.price*x.qty},0)*100)/100;
// ไตรมาสของวันที่ คิดตามเวลาไทย (UTC+7)
export function periodOf(date){
 const d=new Date(new Date(date).getTime()+7*3600000),y=d.getUTCFullYear(),q=Math.floor(d.getUTCMonth()/3)+1;
 return y<2027?'2027Q1':`${y}Q${q}`;
}
// วันแรกที่ยอดของรอบปัจจุบันจะถูกรีเซ็ต
export function nextReset(now=new Date()){
 const [y,q]=periodOf(now).split('Q').map(Number);
 return new Date(Date.UTC(q===4?y+1:y,q===4?0:q*3,1,-7));
}
// ยอดสะสมในรอบปัจจุบัน (บิลที่แลกรางวัลคือบิลสุดท้ายของรอบเดิม)
export function progressOf(sales,customerId,products,now=new Date()){
 const period=periodOf(now);
 let sum=0;
 for(const s of sales.filter(s=>s.customerId===customerId&&!s.voidedAt&&periodOf(s.createdAt)===period).sort((a,b)=>new Date(a.createdAt)-new Date(b.createdAt))){
  if(s.reward){sum=0;continue}
  sum+=eligibleAmount(s.items,products);
 }
 return Math.round(sum*100)/100;
}
export const cashFor=base=>Math.floor(base*RATE+1e-9);
