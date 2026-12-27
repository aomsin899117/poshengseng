// สแกนบาร์โค้ดสินค้าด้วยกล้อง (เปิดค้างไว้ ยิงต่อเนื่องได้)
import React,{useEffect,useRef,useState} from 'react';
import{X,Check,AlertTriangle}from'lucide-react';
import{cameraError}from'./member';
import{useCamera}from'./camera';

// UPC-A กับ EAN-13 ที่ขึ้นต้นด้วย 0 คือรหัสเดียวกัน
export const normalizeBarcode=text=>{const t=String(text||'').trim();return /^0\d{12}$/.test(t)?t.slice(1):t};

let audio;
// ต้องเรียกจากการกดปุ่ม ไม่งั้น iPhone จะไม่ยอมให้มีเสียง
export const primeBeep=()=>{try{audio=audio||new(window.AudioContext||window.webkitAudioContext)();audio.resume()}catch{}};
const tone=(freq,at,len)=>{const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+at;o.type='square';o.frequency.value=freq;g.gain.value=.4;o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+len)};
// สำเร็จ = ติ๊ดสูงสั้น, มีปัญหา = ตื๊ดต่ำสองครั้ง
const beep=ok=>{try{if(ok)tone(1760,0,.16);else{tone(330,0,.18);tone(330,.25,.18)}}catch{}};

// เสียงเตือนออเดอร์ใหม่
export const alertBeep=()=>{try{tone(1320,0,.18);tone(1760,.22,.18);tone(1320,.55,.18);tone(1760,.77,.25)}catch{}};

// onCode คืนข้อความที่จะแสดงใต้กล้อง
// hold = รหัสที่เพิ่งจัดการไป ยังไม่นับซ้ำจนกว่าจะเอาออกจากกล้อง
export function BarcodeScanner({onCode,onClose,summary,hold=''}){
 const frame=useRef(null),seen=useRef({code:hold,at:0}),[flash,setFlash]=useState(null);
 useEffect(()=>{if(!flash)return;const t=setTimeout(()=>setFlash(null),1100);return()=>clearTimeout(t)},[flash]);
 // ตัวอ่านใช้ความละเอียดเท่าขนาดกล่องบนจอ จึงวาดกล่องใหญ่ 2 เท่าแล้วย่อลง ให้อ่านแถบเล็กได้
 useEffect(()=>{const view=frame.current.firstChild,fit=new ResizeObserver(()=>{if(frame.current)frame.current.style.height=view.offsetHeight/2+'px'});fit.observe(view);return()=>fit.disconnect()},[]);
 const{message,setMessage,switchLens}=useCamera({
  options:({Html5QrcodeSupportedFormats:F})=>({formatsToSupport:[F.EAN_13,F.EAN_8,F.UPC_A,F.UPC_E,F.CODE_128,F.CODE_39,F.ITF],experimentalFeatures:{useBarCodeDetectorIfSupported:true}}),
  config:{fps:10,qrbox:(w,h)=>({width:Math.max(50,Math.floor(w*.9)),height:Math.max(50,Math.floor(Math.min(h*.6,w*.45)))})},
  ready:'วางบาร์โค้ดให้อยู่ในกรอบ',onError:e=>cameraError(e,'ให้ค้นหาชื่อสินค้าแทน'),
  onText:text=>{
   const code=normalizeBarcode(text),now=Date.now(),last=seen.current;
   // รหัสที่เพิ่งจัดการไป (hold) จะไม่นับจนกว่าจะเอาออกจากกล้อง
   const held=code===last.code&&(!last.at||now-last.at<1500);
   seen.current={code,at:now};
   // ถือของค้างหน้ากล้องจะนับครั้งเดียว เอาออกแล้วยิงใหม่จึงนับเพิ่ม
   if(held)return;
   const result=onCode(code),ok=!result.includes('ยังไม่มีราคา');
   beep(ok);navigator.vibrate?.(ok?180:[120,80,120]);setMessage(result);
   if(result)setFlash({ok,text:result,id:now});
  }});
 return <div className="overlay" onClick={onClose}><div className="modal" onClick={e=>e.stopPropagation()}><div className="modalhead"><h2>ยิงบาร์โค้ดสินค้า</h2><button className="iconbtn" aria-label="ปิดกล้อง" onClick={onClose}><X size={18}/></button></div><div className="barview" ref={frame}><div id="qrview"/>{flash&&<div key={flash.id} className={`scanflash ${flash.ok?'':'bad'}`} aria-hidden="true">{flash.ok?<Check size={64} strokeWidth={3.5}/>:<AlertTriangle size={56}/>}<b>{flash.text}</b></div>}</div><p className="scanmsg" role="status">{message}</p>{switchLens&&<button className="secondary" onClick={switchLens}>สลับเลนส์</button>}<button className="checkout" onClick={onClose}>เสร็จ · {summary}</button></div></div>
}
