// สแกนบาร์โค้ดสินค้าด้วยกล้อง (เปิดค้างไว้ ยิงต่อเนื่องได้)
import React,{useEffect,useRef,useState} from 'react';
import{X}from'lucide-react';
import{cameraError}from'./member';

// UPC-A กับ EAN-13 ที่ขึ้นต้นด้วย 0 คือรหัสเดียวกัน
export const normalizeBarcode=text=>{const t=String(text||'').trim();return /^0\d{12}$/.test(t)?t.slice(1):t};

let audio;
// ต้องเรียกจากการกดปุ่ม ไม่งั้น iPhone จะไม่ยอมให้มีเสียง
export const primeBeep=()=>{try{audio=audio||new(window.AudioContext||window.webkitAudioContext)();audio.resume()}catch{}};
const beep=()=>{try{const o=audio.createOscillator(),g=audio.createGain();o.frequency.value=1100;g.gain.value=.15;o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+.09)}catch{}};

// onCode คืนข้อความที่จะแสดงใต้กล้อง
// hold = รหัสที่เพิ่งจัดการไป ยังไม่นับซ้ำจนกว่าจะเอาออกจากกล้อง
export function BarcodeScanner({onCode,onClose,summary,hold=''}){
 const[message,setMessage]=useState('กำลังเปิดกล้อง…'),handler=useRef(onCode),frame=useRef(null);handler.current=onCode;
 useEffect(()=>{
  // ตัวอ่านใช้ความละเอียดเท่าขนาดกล่องบนจอ จึงวาดกล่องใหญ่ 2 เท่าแล้วย่อลง ให้อ่านแถบเล็กได้
  const view=frame.current.firstChild,fit=new ResizeObserver(()=>{if(frame.current)frame.current.style.height=view.offsetHeight/2+'px'});fit.observe(view);
  let scanner,closed=false,last=hold,seen=0;
  const stop=async()=>{const s=scanner;scanner=null;if(!s)return;try{await s.stop();s.clear()}catch{}};
  const started=(async()=>{
   const{Html5Qrcode,Html5QrcodeSupportedFormats:F}=await import('html5-qrcode');
   if(closed)return;
   const s=new Html5Qrcode('qrview',{verbose:false,formatsToSupport:[F.EAN_13,F.EAN_8,F.UPC_A,F.UPC_E,F.CODE_128,F.CODE_39,F.ITF],experimentalFeatures:{useBarCodeDetectorIfSupported:true}});
   await s.start({facingMode:'environment'},{fps:10,videoConstraints:{facingMode:'environment',width:{ideal:1280},height:{ideal:720}},qrbox:(w,h)=>({width:Math.max(50,Math.floor(w*.9)),height:Math.max(50,Math.floor(Math.min(h*.6,w*.45)))})},text=>{
    if(closed)return;
    const code=normalizeBarcode(text),now=Date.now(),held=code===last&&now-seen<1500;
    last=code;seen=now;
    // ถือของค้างหน้ากล้องจะนับครั้งเดียว เอาออกแล้วยิงใหม่จึงนับเพิ่ม
    if(held)return;
    beep();navigator.vibrate?.(60);setMessage(handler.current(code));
   },()=>{});
   scanner=s;seen=Date.now();
   if(closed)await stop();else setMessage('วางบาร์โค้ดให้อยู่ในกรอบ');
  })().catch(e=>{console.error('camera',e);if(!closed)setMessage(cameraError(e,'ให้ค้นหาชื่อสินค้าแทน'))});
  return()=>{closed=true;fit.disconnect();started.then(stop)};
 },[]);
 return <div className="overlay" onClick={onClose}><div className="modal" onClick={e=>e.stopPropagation()}><div className="modalhead"><h2>ยิงบาร์โค้ดสินค้า</h2><button className="iconbtn" aria-label="ปิดกล้อง" onClick={onClose}><X size={18}/></button></div><div className="barview" ref={frame}><div id="qrview"/></div><p className="scanmsg" role="status">{message}</p><button className="checkout" onClick={onClose}>เสร็จ · {summary}</button></div></div>
}
