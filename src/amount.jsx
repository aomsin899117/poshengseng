// ซื้อเป็นจำนวนเงิน: แปลงเงินเป็นน้ำหนัก (ข้าว)
import React,{useState} from 'react';
import{X}from'lucide-react';

// ซื้อเป็นเงินได้: ข้าวสารขายเป็นกก. และสินค้าชั่งอื่นที่เจ้าของร้านระบุ (P161 = สารส้ม)
const ALSO_BY_WEIGHT=new Set(['P161']);
export const byWeight=p=>(p.category==='ข้าวสาร'||ALSO_BY_WEIGHT.has(p.id))&&/^กก/.test((p.unit||'').trim());
export const lineAmount=x=>Math.round(x.price*x.qty*100)/100;
export const sumAmount=items=>Math.round(items.reduce((s,x)=>s+lineAmount(x),0)*100)/100;
export const qtyText=q=>String(Number(Number(q).toFixed(2)));
// ของที่ชั่งเป็นเศษ นับเป็น 1 ชิ้น
export const pieceCount=items=>Math.round(items.reduce((n,x)=>n+(Math.abs(x.qty-Math.round(x.qty))<1e-4?x.qty:1),0));
// ทศนิยม 6 ตำแหน่ง เพื่อให้ ราคา × จำนวน ปัดกลับได้ตรงกับเงินที่ลูกค้าบอก
export const qtyFor=(amount,price)=>Math.round(amount/price*1e6)/1e6;

const money=n=>Number(n||0).toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2});

export function AmountModal({product,inCart,onAdd,onClose}){
 const[text,setText]=useState(''),[notes,setNotes]=useState([]),amount=Number(text),price=Number(product.price),ok=amount>0&&amount<=100000;
 const qty=ok?qtyFor(amount,price):0;
 // กดเงินซ้ำเพื่อบวกเพิ่ม ลบครั้งล่าสุด หรือล้างได้ เหมือนตอนรับเงิน
 const put=next=>{setNotes(next);setText(next.length?String(next.reduce((a,b)=>a+b,0)):'')};
 const addNote=n=>{const base=notes.length||!ok?notes:[amount];put([...base,n])};
 return <div className="overlay" onClick={onClose}><form className="modal" onClick={e=>e.stopPropagation()} onSubmit={e=>{e.preventDefault();if(ok)onAdd(qty)}}>
  <div className="modalhead"><h2>{product.name}</h2><button type="button" className="iconbtn" aria-label="ปิด" onClick={onClose}><X size={18}/></button></div>
  <p className="loginhint">{product.unit}ละ ฿{money(price)}</p>
  <label>ลูกค้าขอซื้อเป็นเงิน (บาท)<input className="amountinput" type="number" inputMode="decimal" min="1" step="any" value={text} onChange={e=>{setNotes([]);setText(e.target.value)}} placeholder="กดปุ่มเงินด้านล่าง"/></label>
  <div className="money">{[5,10,20,50,100,500].map(n=>{const k=notes.filter(v=>v===n).length;return <button type="button" key={n} className={`note n${n}`} onClick={()=>addNote(n)}>{n}{k>0&&<em>×{k}</em>}</button>})}</div>
  <div className="moneytools"><button type="button" disabled={!notes.length} onClick={()=>put(notes.slice(0,-1))}>↶ ลบครั้งล่าสุด</button><button type="button" disabled={!text} onClick={()=>put([])}>ล้าง</button></div>
  <div className="amountresult" role="status">{ok?<>ชั่งให้ <b>{qtyText(qty)}</b> {product.unit}</>:'ใส่จำนวนเงินเพื่อคำนวณ'}</div>
  {inCart>0&&<p className="loginhint">ในตะกร้ามีอยู่ {qtyText(inCart)} {product.unit} แล้ว จะบวกเพิ่มเข้าไป</p>}
  <button className="checkout" disabled={!ok}>ใส่ตะกร้า{ok?` · ฿${money(amount)}`:''}</button>
 </form></div>
}
