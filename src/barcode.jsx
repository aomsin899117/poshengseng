// สแกนบาร์โค้ดสินค้าด้วยกล้อง (เปิดค้างไว้ ยิงต่อเนื่องได้)
import React,{useEffect,useRef} from 'react';
import{X}from'lucide-react';
import{cameraError}from'./member';
import{useCamera}from'./camera';

// UPC-A กับ EAN-13 ที่ขึ้นต้นด้วย 0 คือรหัสเดียวกัน
export const normalizeBarcode=text=>{const t=String(text||'').trim();return /^0\d{12}$/.test(t)?t.slice(1):t};

let audio;
// ต้องเรียกจากการกดปุ่ม ไม่งั้น iPhone จะไม่ยอมให้มีเสียง
export const primeBeep=()=>{try{audio=audio||new(window.AudioContext||window.webkitAudioContext)();audio.resume()}catch{}};
const beep=()=>{try{const o=audio.createOscillator(),g=audio.createGain();o.frequency.value=1100;g.gain.value=.15;o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+.09)}catch{}};

// onCode คืนข้อความที่จะแสดงใต้กล้อง
// hold = รหัสที่เพิ่งจัดการไป ยังไม่นับซ้ำจนกว่าจะเอาออกจากกล้อง
export function BarcodeScanner({onCode,onClose,summary,hold=''}){
 const frame=useRef(null),seen=useRef({code:hold,at:0});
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
   beep();navigator.vibrate?.(60);setMessage(onCode(code));
  }});
 return <div className="overlay" onClick={onClose}><div className="modal" onClick={e=>e.stopPropagation()}><div className="modalhead"><h2>ยิงบาร์โค้ดสินค้า</h2><button className="iconbtn" aria-label="ปิดกล้อง" onClick={onClose}><X size={18}/></button></div><div className="barview" ref={frame}><div id="qrview"/></div><p className="scanmsg" role="status">{message}</p>{switchLens&&<button className="secondary" onClick={switchLens}>สลับเลนส์</button>}<button className="checkout" onClick={onClose}>เสร็จ · {summary}</button></div></div>
}
