// แท็บ "เว็บลูกค้า": เจ้าของดูหน้าสั่งของ สรุปออเดอร์ค้าง และแชร์ลิงก์ได้จากในแอพ
import React,{useState} from 'react';
import{ExternalLink,RefreshCw}from'lucide-react';
import{ShareLink}from'./orders';

const TOBACCO=/(บุหรี่|ยาเส้น|ยาสูบ)/;
// ต้องตรงกับฟังก์ชัน shop_catalog ในฐานข้อมูล
const listed=p=>p.active!==false&&String(p.name||'').trim()&&Number(p.price)>0&&p.category!=='บุหรี่'&&!TOBACCO.test(p.name);

export function Storefront({signedIn,products,orders,onOrders,onProducts}){
 const[version,setVersion]=useState(0),shown=products.filter(listed),photos=shown.filter(p=>p.image).length;
 const count=s=>orders.filter(o=>o.status===s).length;
 return <main className="page"><div className="sectionhead"><div><h1>เว็บลูกค้า</h1><p>หน้าที่ลูกค้าใช้สั่งของล่วงหน้า</p></div><a className="secondary openshop" href="/order" target="_blank" rel="noopener"><ExternalLink size={16}/> เปิดเต็มจอ</a></div>
  {signedIn?<div className="shopstats">{[['new','ออเดอร์ใหม่'],['confirmed','กำลังจัดของ'],['ready','รอลูกค้ามารับ']].map(([s,t])=><button key={s} className={s==='new'&&count(s)?'hot':''} onClick={onOrders}><b>{count(s)}</b><span>{t}</span></button>)}</div>:<p className="loginhint">เข้าสู่ระบบร้านก่อนจึงจะเห็นจำนวนออเดอร์</p>}
  <button className="shopphotos" onClick={onProducts}><span>สินค้าบนเว็บ <b>{shown.length}</b> รายการ · มีรูปแล้ว <b>{photos}</b></span><em>ไปใส่รูป ›</em></button>
  <ShareLink/>
  <div className="previewhead"><h2>ตัวอย่างหน้าจอลูกค้า</h2><button className="secondary" onClick={()=>setVersion(v=>v+1)}><RefreshCw size={15}/> โหลดใหม่</button></div>
  <p className="loginhint">หน้านี้ใช้งานได้จริง ถ้ากดส่งออเดอร์จะเข้าร้านจริง</p>
  <iframe key={version} className="shoppreview" src="/order" title="ตัวอย่างหน้าสั่งของของลูกค้า"/>
 </main>
}
