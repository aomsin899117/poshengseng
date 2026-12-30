// ราคาพิเศษเมื่อซื้อครบจำนวน (promoMin / promoPrice)
// สินค้าในหมวดเดียวกันที่ราคาและโปรเหมือนกัน นับจำนวนรวมกัน เช่น อาหารนกเขาเล็ก 2 สูตร
const keyOf=x=>Number(x.promoMin)>0&&Number(x.promoPrice)>0&&Number(x.promoPrice)<Number(x.price)?`${x.category}|${x.price}|${x.promoMin}|${x.promoPrice}`:null;
export function applyPromo(cart){
 const count={};
 for(const x of cart){const k=keyOf(x);if(k)count[k]=(count[k]||0)+x.qty}
 return cart.map(x=>{const k=keyOf(x);return k&&count[k]>=Number(x.promoMin)?{...x,price:Number(x.promoPrice),listPrice:x.price}:x});
}
export const promoLabel=p=>keyOf(p)?`${p.promoMin} ${p.unit}ขึ้นไป ฿${Number(p.promoPrice)}`:'';
