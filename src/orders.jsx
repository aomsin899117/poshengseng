// ออเดอร์ล่วงหน้าฝั่งร้าน
import React,{useCallback,useEffect,useRef,useState} from 'react';
import{supabase}from'./sync';
import{primeBeep,alertBeep}from'./barcode';

const LABEL={new:'ออเดอร์ใหม่',confirmed:'กำลังจัดของ',ready:'พร้อมรับ'};
const money=n=>Number(n||0).toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2});
const when=t=>new Date(t).toLocaleString('th-TH',{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});

export function useOrders(active){
 const[orders,setOrders]=useState([]),[error,setError]=useState(''),known=useRef(new Set());
 const reload=useCallback(async()=>{
  if(!supabase||!navigator.onLine){setError('ต้องต่ออินเทอร์เน็ตจึงจะเห็นออเดอร์');return}
  const{data,error}=await supabase.from('orders').select('*').in('status',['new','confirmed','ready']).order('pickup_at');
  if(error){setError('โหลดออเดอร์ไม่สำเร็จ');return}
  setError('');setOrders(data);
  const fresh=data.filter(o=>o.status==='new'&&!known.current.has(o.id));
  fresh.forEach(o=>known.current.add(o.id));
  if(fresh.length){alertBeep();navigator.vibrate?.([200,100,200])}
 },[]);
 useEffect(()=>{document.addEventListener('pointerdown',primeBeep,{once:true});return()=>document.removeEventListener('pointerdown',primeBeep)},[]);
 useEffect(()=>{if(!active){setOrders([]);known.current.clear();return}reload();const t=setInterval(reload,20000),seen=()=>{if(!document.hidden)reload()};document.addEventListener('visibilitychange',seen);return()=>{clearInterval(t);document.removeEventListener('visibilitychange',seen)}},[active,reload]);
 // เปลี่ยนเฉพาะเมื่อสถานะยังเป็นแบบที่เห็นอยู่ กันสองเครื่องกดชนกัน
 const setStatus=async(id,from,status,reason='')=>{const{data,error}=await supabase.from('orders').update({status,reason,updated_at:new Date().toISOString()}).eq('id',id).in('status',from).select('id');await reload();return !error&&data.length>0};
 return{orders,error,reload,setStatus,newCount:orders.filter(o=>o.status==='new').length};
}

export function ShareLink(){
 const link=location.origin+'/order',[qr,setQr]=useState(''),[copied,setCopied]=useState(false);
 const show=async e=>{if(!e.currentTarget.open||qr)return;const QR=(await import('qrcode')).default;setQr(await QR.toDataURL(link,{width:600,margin:2}))};
 return <details className="sharelink" onToggle={show}><summary>ลิงก์และ QR ให้ลูกค้าสั่งของ</summary><p>{link}</p><button className="secondary" onClick={async()=>{try{await navigator.clipboard.writeText(link);setCopied(true)}catch{}}}>{copied?'คัดลอกแล้ว':'คัดลอกลิงก์'}</button>{qr&&<img src={qr} alt="QR หน้าสั่งของ"/>}</details>
}

export function OrdersPage({signedIn,orders,error,reload,setStatus,onSell,notify}){
 const act=async(o,from,status,reason)=>{if(!await setStatus(o.id,from,status,reason))notify('เปลี่ยนสถานะไม่สำเร็จ อาจมีเครื่องอื่นกดไปแล้ว')};
 const reject=o=>{const reason=window.prompt(`ยกเลิกออเดอร์ #${o.order_no} ของ ${o.customer_name}\nเหตุผล (ลูกค้าจะเห็น)`,'ของหมด');if(reason!==null)act(o,['new','confirmed','ready'],'rejected',reason.slice(0,100))};
 return <main className="page"><div className="sectionhead"><div><h1>ออเดอร์ล่วงหน้า</h1><p>เรียงตามเวลามารับ · อัปเดตทุก 20 วินาที</p></div><button className="secondary" onClick={reload}>โหลดใหม่</button></div>
  <ShareLink/>
  {!signedIn?<p className="loginhint">เข้าสู่ระบบร้านก่อนจึงจะเห็นออเดอร์</p>:<>{error&&<p className="error">{error}</p>}
  {!orders.length&&!error&&<p className="loginhint">ยังไม่มีออเดอร์ค้าง</p>}
  <div className="orderlist">{orders.map(o=><div className={`ordercard ${o.status}`} key={o.id}>
   <div className="orderhead"><b>#{o.order_no} · {o.customer_name}</b><span>{LABEL[o.status]}</span></div>
   <small>มารับ {when(o.pickup_at)} · <a href={`tel:${o.phone}`}>โทร {o.phone}</a></small>
   {o.note&&<small>หมายเหตุ: {o.note}</small>}
   <ul>{o.items.map(x=><li key={x.id}><span>{x.name} × {x.qty} {x.unit}</span><span>฿{money(x.price*x.qty)}</span></li>)}</ul>
   <div className="ordersum"><span>ยอดรวม</span><b>฿{money(o.total)}</b></div>
   <div className="orderbtns">
    {o.status==='new'&&<button className="primary" onClick={()=>act(o,['new'],'confirmed')}>รับออเดอร์</button>}
    {o.status==='confirmed'&&<button className="primary" onClick={()=>act(o,['confirmed'],'ready')}>จัดเสร็จ พร้อมรับ</button>}
    {o.status!=='new'&&<button className="primary sell" onClick={()=>onSell(o)}>คิดเงิน</button>}
    {o.status!=='new'&&<button className="textbtn" onClick={()=>{if(window.confirm(`ปิดออเดอร์ #${o.order_no} โดยไม่บันทึกการขาย?`))act(o,['confirmed','ready'],'done')}}>ปิดออเดอร์</button>}
    <button className="textbtn" onClick={()=>reject(o)}>ยกเลิก</button>
   </div></div>)}</div></>}
 </main>
}
