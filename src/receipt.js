// ใบเสร็จ 58 มม. (384 จุด) วาดเป็นรูปเพื่อให้ภาษาไทยออกถูกต้องทุกเครื่อง
// บน Android ส่งเข้าแอป RawBT ซึ่งต่อกับเครื่องพิมพ์ (เช่น เครื่องในตัว Sunmi V2 Pro)
import{lineAmount,qtyText,pieceCount}from'./amount';

const W=384,PAD=6;
const money=n=>Number(n||0).toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2});
const font=(size,bold)=>`${bold?'700':'500'} ${size}px "IBM Plex Sans Thai","Noto Sans Thai",sans-serif`;

// ตัดบรรทัดตามคำไทย
function wrap(ctx,text,width){
 const words=typeof Intl.Segmenter==='function'?[...new Intl.Segmenter('th',{granularity:'word'}).segment(text)].map(s=>s.segment):[...text];
 const lines=[];let line='';
 for(const w of words){
  if(line&&ctx.measureText(line+w).width>width){lines.push(line.trimEnd());line=''}
  for(const ch of (ctx.measureText(w).width>width?w:[w])){if(line&&ctx.measureText(line+ch).width>width){lines.push(line);line=''}line+=ch}
 }
 if(line.trim())lines.push(line.trimEnd());
 return lines;
}

export function receiptCanvas(bill){
 const ops=[];let y=8;
 const measure=document.createElement('canvas').getContext('2d');
 const text=(t,size=22,{bold=false,align='left',right=''}={})=>{
  measure.font=font(size,bold);
  const room=W-PAD*2-(right?measure.measureText(right).width+10:0),lines=wrap(measure,String(t),room);
  lines.forEach((l,i)=>{y+=Math.round(size*1.45);ops.push({t:l,y,size,bold,align,right:i===lines.length-1?right:''})});
 };
 const rule=()=>{y+=14;ops.push({rule:true,y});y+=2};
 text('ร้านเฮงเส็ง',34,{bold:true,align:'center'});
 text(new Date(bill.createdAt).toLocaleString('th-TH',{dateStyle:'medium',timeStyle:'short'}),20,{align:'center'});
 text(`บิล ${bill.id.slice(0,8).toUpperCase()}`,20,{align:'center'});
 if(bill.customerName)text(`ลูกค้า: ${bill.customerName}`,20,{align:'center'});
 if(bill.voidedAt)text('*** บิลนี้ถูกยกเลิก ***',26,{bold:true,align:'center'});
 rule();
 for(const x of bill.items){
  text(x.name,23,{bold:true});
  text(`${qtyText(x.qty)} ${x.unit} x ${money(x.price)}`,21,{right:money(lineAmount(x))});
 }
 rule();
 text(`รวม ${bill.items.length} รายการ ${pieceCount(bill.items)} ชิ้น`,20);
 if(bill.reward?.type==='cash')text('ส่วนลดคืนเงิน',22,{right:`-${money(bill.reward.amount)}`});
 if(bill.discount>0)text('ส่วนลด',22,{right:`-${money(bill.discount)}`});
 text('ยอดสุทธิ',28,{bold:true,right:money(bill.total)});
 text('รับเงิน',22,{right:money(bill.paid)});
 text('เงินทอน',24,{bold:true,right:money(bill.change)});
 if(bill.reward&&bill.reward.type!=='cash')text(`ของแถมมูลค่า ${bill.reward.value||50} บาท`,21);
 rule();
 text('ขอบคุณที่อุดหนุน',23,{align:'center'});
 const c=document.createElement('canvas');c.width=W;c.height=y+48;
 const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,W,c.height);ctx.fillStyle='#000';ctx.strokeStyle='#000';
 for(const o of ops){
  if(o.rule){ctx.setLineDash([6,4]);ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(PAD,o.y);ctx.lineTo(W-PAD,o.y);ctx.stroke();continue}
  ctx.font=font(o.size,o.bold);ctx.textAlign=o.align;ctx.fillText(o.t,o.align==='center'?W/2:PAD,o.y);
  if(o.right){ctx.textAlign='right';ctx.fillText(o.right,W-PAD,o.y)}
 }
 return c;
}

export const rawbtUrl=dataUrl=>`intent:${dataUrl}#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;end;`;

export function printReceipt(bill){
 const image=receiptCanvas(bill).toDataURL('image/png');
 if(/android/i.test(navigator.userAgent)){window.location.href=rawbtUrl(image);return}
 // เครื่องอื่น: ใช้หน้าพิมพ์ของระบบ
 document.getElementById('printarea')?.remove();
 const area=document.createElement('div'),img=new Image();area.id='printarea';area.append(img);document.body.append(area);
 img.onload=()=>window.print();img.src=image;
}
