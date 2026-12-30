import'./errors';
// หน้าสั่งของล่วงหน้าสำหรับลูกค้า (ไม่ต้องเข้าสู่ระบบ, เข้าถึงฐานข้อมูลผ่านฟังก์ชันที่เปิดไว้เท่านั้น)
import React,{useEffect,useMemo,useState} from 'react';
import{createRoot}from'react-dom/client';
import{createClient}from'@supabase/supabase-js';
import'./shop.css';

const url=import.meta.env.VITE_SUPABASE_URL,key=import.meta.env.VITE_SUPABASE_ANON_KEY;
const api=url&&key?createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,storageKey:'hengSengShop'}}):null;
const money=n=>Number(n||0).toLocaleString('th-TH',{minimumFractionDigits:0,maximumFractionDigits:2});
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
const keep=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
const STATUS={new:'รอร้านยืนยัน',confirmed:'ร้านรับออเดอร์แล้ว กำลังจัดของ',ready:'ของพร้อมรับแล้ว',done:'รับของแล้ว',rejected:'ร้านยกเลิกออเดอร์'};
const day=offset=>{const d=new Date();d.setDate(d.getDate()+offset);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const when=t=>new Date(t).toLocaleString('th-TH',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});

const ICONS={'ข้าวสาร':'🍚','แป้ง':'🌾','น้ำตาล':'🍬','กะทิ':'🥥','น้ำมัน':'🛢️','ถั่ว':'🥜','เมล็ดผัก':'🌱','อาหารสัตว์':'🐔','เคมีภัณฑ์':'🧪','ยากันแมลง':'🦟','ผ้า':'🧵','เครื่องแต่งกาย':'👕','อุปกรณ์จับสัตว์':'🎣','เบ็ดเตล็ด':'🧰','อื่นๆ':'🧺','ทั้งหมด':'🏪'};
const icon=c=>ICONS[c]||'🛍️';
const ROW=10; // จำนวนสินค้าต่อแถวในหน้าแรก

function Shop(){
 const[items,setItems]=useState(null),[failed,setFailed]=useState(''),[query,setQuery]=useState(''),[cat,setCat]=useState('ทั้งหมด'),[cart,setCart]=useState(()=>load('hsCart',{})),[open,setOpen]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[tokens,setTokens]=useState(()=>load('hsOrders',[])),[orders,setOrders]=useState([]),[done,setDone]=useState(null),[who,setWho]=useState(()=>load('hsWho',{name:'',phone:''})),[zoom,setZoom]=useState(null),[broken,setBroken]=useState({});
 const catalog=async()=>{if(!api){setFailed('ระบบยังไม่พร้อมใช้งาน');return}const{data,error}=await api.rpc('shop_catalog');if(error){setFailed('โหลดสินค้าไม่สำเร็จ กรุณาตรวจอินเทอร์เน็ตแล้วลองใหม่');return}setFailed('');setItems(data)};
 useEffect(()=>{catalog()},[]);
 useEffect(()=>keep('hsCart',cart),[cart]);
 useEffect(()=>{
  if(!api||!tokens.length)return;
  const check=async()=>{if(document.hidden)return;const{data}=await api.rpc('order_status',{p_tokens:tokens});if(data)setOrders(data)};
  check();const t=setInterval(check,20000);document.addEventListener('visibilitychange',check);return()=>{clearInterval(t);document.removeEventListener('visibilitychange',check)};
 },[tokens]);
 const cats=useMemo(()=>['ทั้งหมด',...new Set((items||[]).map(p=>p.category).filter(Boolean))],[items]);
 const shown=(items||[]).filter(p=>(cat==='ทั้งหมด'||p.category===cat)&&`${p.name} ${p.category}`.toLowerCase().includes(query.trim().toLowerCase()));
 const lines=(items||[]).filter(p=>cart[p.id]).map(p=>({...p,qty:cart[p.id]}));
 const total=lines.reduce((s,x)=>s+x.price*x.qty,0);
 const set=(id,q)=>setCart(c=>{const n={...c};if(q>0)n[id]=Math.min(99,q);else delete n[id];return n});
 const stepper=p=>cart[p.id]?<div className="step"><button aria-label={`ลด ${p.name}`} onClick={()=>set(p.id,cart[p.id]-1)}>−</button><b>{cart[p.id]}</b><button aria-label={`เพิ่ม ${p.name}`} onClick={()=>set(p.id,cart[p.id]+1)}>+</button></div>:<button className="add" onClick={()=>set(p.id,1)}>+ ใส่</button>;
 const card=p=><div className="product" key={p.id}>{p.image_url&&!broken[p.id]?<button type="button" className="pic photo" aria-label={`ดูรูป ${p.name}`} onClick={()=>setZoom(p)}><img src={p.image_url} alt={p.name} loading="lazy" onError={()=>setBroken(b=>({...b,[p.id]:true}))}/></button>:<div className="pic" aria-hidden="true">{icon(p.category)}</div>}<div className="price"><b>฿{money(p.price)}</b><small>/ {p.unit}</small></div><p>{p.name}</p>{stepper(p)}</div>;
 const count=lines.reduce((n,x)=>n+x.qty,0),home=cat==='ทั้งหมด'&&!query.trim(),pick=c=>{setCat(c);window.scrollTo({top:0})},openCart=()=>{setError('');setOpen(true)};
 const send=async e=>{
  e.preventDefault();if(busy)return;setError('');
  const f=new FormData(e.currentTarget),name=f.get('name').trim(),phone=f.get('phone').trim(),at=new Date(`${f.get('day')}T${f.get('time')}`);
  if(!(at.getTime()>Date.now()-10*60000)){setError('เวลามารับผ่านมาแล้ว กรุณาเลือกเวลาใหม่');return}
  setBusy(true);
  const{data,error}=await api.rpc('place_order',{p_name:name,p_phone:phone,p_pickup:at.toISOString(),p_note:f.get('note'),p_items:lines.map(x=>({id:x.id,qty:x.qty}))});
  setBusy(false);
  if(error){setError(/[ก-๙]/.test(error.message)?error.message:'ส่งออเดอร์ไม่สำเร็จ กรุณาลองใหม่');if(/เลิกขาย/.test(error.message))catalog();return}
  const next=[data[0].token,...tokens].slice(0,10);keep('hsOrders',next);keep('hsWho',{name,phone});setWho({name,phone});setTokens(next);setDone({no:data[0].order_no,at});setCart({});setOpen(false);window.scrollTo(0,0);
 };
 const active=orders.filter(o=>!['done','rejected'].includes(o.status)||Date.now()-new Date(o.pickup_at)<2*86400000);
 return <div className="shop">
  <header><div className="top"><div><h1>ร้านเฮงเส็ง</h1><p>สั่งออนไลน์ รับที่ร้าน</p></div><button className="cartbtn" aria-label="ตะกร้าสินค้า" disabled={!lines.length} onClick={openCart}><span>🛒{count>0&&<i>{count}</i>}</span><small>฿{money(total)}</small></button></div><div className="searchbox"><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="ค้นหาสินค้าในร้าน" aria-label="ค้นหาสินค้า"/><span aria-hidden="true">🔍</span></div></header>
  {done&&<div className="card ok"><b>ส่งออเดอร์ #{done.no} แล้ว</b><p>รอร้านยืนยันก่อนมารับ ดูสถานะได้ที่หน้านี้</p><button onClick={()=>setDone(null)}>ปิด</button></div>}
  {active.length>0&&<section className="mine"><h2>ออเดอร์ของฉัน</h2>{active.map(o=><details key={o.token} className={`card ${o.status}`}><summary><b>#{o.order_no} · {STATUS[o.status]}</b><small>มารับ {when(o.pickup_at)} · ฿{money(o.total)}</small>{o.reason&&<small>เหตุผล: {o.reason}</small>}</summary>{o.items.map(x=><div className="line" key={x.id}><span>{x.name} × {x.qty} {x.unit}</span><span>฿{money(x.price*x.qty)}</span></div>)}</details>)}</section>}
  {failed?<div className="card"><p>{failed}</p><button onClick={catalog}>ลองใหม่</button></div>:!items?<p className="hint">กำลังโหลดสินค้า…</p>:<>
   <nav>{cats.map(c=><button key={c} className={c===cat?'on':''} aria-pressed={c===cat} onClick={()=>pick(c)}><span aria-hidden="true">{icon(c)}</span>{c}</button>)}</nav>
   {home?<>
    <div className="hero"><h2>สั่งล่วงหน้า ไม่ต้องรอคิว</h2><p>เลือกของ → ส่งออเดอร์ → มารับและจ่ายที่ร้าน</p></div>
    {cats.slice(1).map(c=>{const all=items.filter(p=>p.category===c);return <section key={c}><div className="rowhead"><h2>{c}</h2><button onClick={()=>pick(c)}>ดูทั้งหมด ({all.length})</button></div><div className="row">{all.slice(0,ROW).map(card)}</div></section>})}
   </>:<section><div className="rowhead"><h2>{query.trim()?'ผลการค้นหา':cat}</h2><small>{shown.length} รายการ</small></div><div className="grid">{shown.map(card)}</div>{!shown.length&&<p className="hint">ไม่พบสินค้า</p>}</section>}</>}
  {lines.length>0&&!open&&<button className="bar" onClick={openCart}><span>ตะกร้า {lines.length} รายการ</span><b>฿{money(total)} ›</b></button>}
  {zoom&&<button type="button" className="zoom" aria-label="ปิดรูป" onClick={()=>setZoom(null)}><img src={zoom.image_url} alt={zoom.name}/><b>{zoom.name}</b><span>฿{money(zoom.price)} / {zoom.unit} · แตะเพื่อปิด</span></button>}
  {open&&<div className="sheet"><form onSubmit={send}>
   <div className="head"><button type="button" onClick={()=>setOpen(false)}>‹ เลือกต่อ</button><h2>ยืนยันออเดอร์</h2></div>
   {lines.map(x=><div className="item" key={x.id}><div><b>{x.name}</b><small>฿{money(x.price)} / {x.unit}</small></div>{stepper(x)}</div>)}
   <div className="sum"><span>ยอดรวม (จ่ายที่ร้าน)</span><b>฿{money(total)}</b></div>
   <label>ชื่อ<input name="name" required maxLength={60} defaultValue={who.name} autoComplete="name"/></label>
   <label>เบอร์โทร<input name="phone" required type="tel" inputMode="tel" defaultValue={who.phone} autoComplete="tel"/></label>
   <div className="two"><label>มารับวัน<select name="day"><option value={day(0)}>วันนี้</option><option value={day(1)}>พรุ่งนี้</option><option value={day(2)}>มะรืนนี้</option></select></label><label>เวลา<input name="time" type="time" required/></label></div>
   <label>หมายเหตุ<input name="note" maxLength={200} placeholder="ถ้ามี"/></label>
   <p className="hint">ชื่อและเบอร์โทรใช้สำหรับออเดอร์นี้และให้ร้านติดต่อกลับ</p>
   {error&&<p className="error" role="alert">{error}</p>}
   <button className="send" disabled={busy||!lines.length}>{busy?'กำลังส่ง…':'ส่งออเดอร์'}</button>
  </form></div>}
 </div>
}
createRoot(document.getElementById('root')).render(<Shop/>);
