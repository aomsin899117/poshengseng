// สะสมยอดซื้อ: ครบ 2,000 แลกคืน 0.5% เป็นส่วนลด, ครบ 3,000 เลือกส่วนลดหรือของแถม แลกแล้วเริ่มนับใหม่
export const CASH_MIN=2000, GIFT_MIN=3000, RATE=0.005;
const NO_POINTS=['บุหรี่']; // ยาสูบห้ามส่งเสริมการขาย
export const eligibleAmount=(items,products)=>Math.round(items.reduce((s,x)=>{const cat=x.category??products.find(p=>p.id===x.id)?.category;return NO_POINTS.includes(cat)?s:s+x.price*x.qty},0)*100)/100;
// ยอดสะสมในรอบปัจจุบัน (บิลที่แลกรางวัลคือบิลสุดท้ายของรอบเดิม)
export function progressOf(sales,customerId,products){
 let sum=0;
 for(const s of sales.filter(s=>s.customerId===customerId).sort((a,b)=>new Date(a.createdAt)-new Date(b.createdAt))){
  if(s.reward){sum=0;continue}
  sum+=eligibleAmount(s.items,products);
 }
 return Math.round(sum*100)/100;
}
export const cashFor=base=>Math.floor(base*RATE+1e-9);
