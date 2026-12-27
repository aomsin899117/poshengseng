// บัตรสมาชิก QR และตัวสแกน (สำหรับพนักงานใน POS)
import React,{useEffect,useRef,useState} from 'react';
import{X,Download}from'lucide-react';
export const memberId=token=>'HS-'+String(token).replace(/-/g,'').slice(0,8).toUpperCase();
// QR เก็บเฉพาะรหัสสุ่ม ไม่มีชื่อ เบอร์ หรือยอดสะสม
const PREFIX='HSM:';
export const parseCard=text=>/^HSM:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.exec(String(text).trim())?.[1].toLowerCase()||null;

async function drawCard(customer){
 const QR=(await import('qrcode')).default;
 const qr=document.createElement('canvas');await QR.toCanvas(qr,PREFIX+customer.qrToken,{width:520,margin:2,errorCorrectionLevel:'M'});
 const c=document.createElement('canvas');c.width=600;c.height=840;const g=c.getContext('2d');
 g.fillStyle='#ffffff';g.fillRect(0,0,600,840);g.fillStyle='#14563f';g.fillRect(0,0,600,130);
 g.textAlign='center';g.fillStyle='#ffffff';g.font='700 44px sans-serif';g.fillText('สมาชิกเฮงเซ้ง',300,82);
 g.drawImage(qr,40,150,520,520);
 g.fillStyle='#1f2a24';g.font='700 40px sans-serif';g.fillText(customer.name,300,730,540);
 g.fillStyle='#77857d';g.font='28px monospace';g.fillText(memberId(customer.qrToken),300,785);
 return c;
}
export function MemberCard({customer,onClose}){
 const[image,setImage]=useState(''),[error,setError]=useState('');
 useEffect(()=>{let live=true;if(customer.qrToken)drawCard(customer).then(c=>live&&setImage(c.toDataURL('image/png'))).catch(()=>live&&setError('สร้างบัตรไม่สำเร็จ ลองใหม่อีกครั้ง'));return()=>{live=false}},[customer.qrToken,customer.name]);
 const save=async()=>{
  const blob=await(await fetch(image)).blob(),file=new File([blob],`${memberId(customer.qrToken)}.png`,{type:'image/png'});
  if(navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file]})}catch(e){if(e.name!=='AbortError')setError('ส่งรูปไม่สำเร็จ แตะค้างที่รูปเพื่อบันทึกแทน')}return}
  const a=document.createElement('a');a.href=image;a.download=file.name;a.click();
 };
 return <div className="overlay" onClick={onClose}><div className="modal" onClick={e=>e.stopPropagation()}><div className="modalhead"><h2>บัตรสมาชิก</h2><button className="iconbtn" aria-label="ปิด" onClick={onClose}><X size={18}/></button></div>
  {!customer.qrToken?<p className="loginhint">ยังออกบัตรไม่ได้ ให้ต่อเน็ต เข้าสู่ระบบ แล้วกดซิงก์ 1 ครั้ง</p>:image?<><img className="cardimg" src={image} alt={`บัตรสมาชิกของ ${customer.name}`}/><button className="checkout confirm" onClick={save}><Download size={18}/>&nbsp;ส่ง / บันทึกรูปบัตร</button></>:<p className="loginhint">กำลังสร้างบัตร…</p>}
  {error&&<p className="error">{error}</p>}</div></div>
}
export const cameraError=(e,fallback='ให้ค้นหาชื่อลูกค้าแทน')=>{const t=String(e?.name||'')+' '+String(e?.message||e);
 if(!window.isSecureContext)return 'ต้องเปิดเว็บผ่าน https จึงจะใช้กล้องได้';
 if(/NotAllowed|Permission/i.test(t))return 'ยังไม่ได้อนุญาตให้ใช้กล้อง ให้อนุญาตในการตั้งค่าเบราว์เซอร์ แล้วลองใหม่';
 if(/NotFound|Overconstrained/i.test(t))return 'ไม่พบกล้องในเครื่องนี้';
 if(/NotReadable|in use/i.test(t))return 'กล้องถูกใช้อยู่โดยแอปอื่น ปิดแอปนั้นแล้วลองใหม่';
 return 'เปิดกล้องไม่สำเร็จ '+fallback;};
// onToken คืนข้อความเมื่อบัตรใช้ไม่ได้ หรือคืนค่าว่างเมื่อสำเร็จ
export function Scanner({onToken,onClose}){
 const[message,setMessage]=useState('กำลังเปิดกล้อง…'),handler=useRef(onToken);handler.current=onToken;
 useEffect(()=>{
  let scanner,closed=false,busy=false;
  const stop=async()=>{const s=scanner;scanner=null;if(!s)return;try{await s.stop();s.clear()}catch{}};
  const started=(async()=>{
   const{Html5Qrcode}=await import('html5-qrcode');
   if(closed)return;
   const s=new Html5Qrcode('qrview',{verbose:false});
   await s.start({facingMode:'environment'},{fps:10,qrbox:(w,h)=>{const n=Math.floor(Math.min(w,h)*0.7);return{width:n,height:n}}},async text=>{
    if(busy||closed)return;busy=true;
    const token=parseCard(text),problem=token?await handler.current(token):'QR นี้ไม่ใช่บัตรสมาชิกเฮงเซ้ง';
    if(problem){setMessage(problem);setTimeout(()=>{busy=false},1500)}else{closed=true;await stop();onClose()}
   },()=>{});
   scanner=s;
   if(closed)await stop();else setMessage('วางบัตร QR ให้อยู่ในกรอบ');
  })().catch(e=>{console.error('camera',e);if(!closed)setMessage(cameraError(e))});
  return()=>{closed=true;started.then(stop)};
 },[]);
 return <div className="overlay" onClick={onClose}><div className="modal" onClick={e=>e.stopPropagation()}><div className="modalhead"><h2>สแกนบัตรสมาชิก</h2><button className="iconbtn" aria-label="ปิดกล้อง" onClick={onClose}><X size={18}/></button></div><div id="qrview"/><p className="loginhint" role="status">{message}</p></div></div>
}
