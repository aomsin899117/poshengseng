import{reportError}from'./errors';
// เปิดกล้องสำหรับตัวสแกน: เลือกเลนส์หลัง 1x และให้สลับเลนส์ได้ (จำไว้ต่อเครื่อง)
import{useEffect,useRef,useState}from'react';

const KEY='hengSengLens';
const saved=()=>{try{return localStorage.getItem(KEY)||''}catch{return ''}};
const save=id=>{try{id?localStorage.setItem(KEY,id):localStorage.removeItem(KEY)}catch{}};
// Android ตั้งชื่อกล้องแบบ "camera2 0, facing back" เลขน้อยสุดคือกล้องหลัก
const order=c=>{const m=/camera2?\s*(\d+)/i.exec(c.label);return m?Number(m[1]):999};
export const backCameras=list=>list.filter(c=>/back|rear|environment|หลัง/i.test(c.label)).sort((a,b)=>order(a)-order(b));

let released=Promise.resolve();

export function useCamera({options,config,onText,onError,ready}){
 const[message,setMessage]=useState('กำลังเปิดกล้อง…'),[lenses,setLenses]=useState([]),[pick,setPick]=useState(saved);
 const current=useRef(''),latest=useRef();latest.current={options,config,onText,onError,ready};
 useEffect(()=>{
  let scanner,closed=false;
  const stop=async()=>{const s=scanner;scanner=null;if(!s)return;try{await s.stop();s.clear()}catch{}};
  const started=(async()=>{
   await released;
   const lib=await import('html5-qrcode'),{Html5Qrcode}=lib;
   const open=async(source,size)=>{
    const s=new Html5Qrcode('qrview',{verbose:false,...latest.current.options?.(lib)});
    const config=size?{...latest.current.config,videoConstraints:{...source,width:{ideal:1280},height:{ideal:720}}}:latest.current.config;
    await s.start(source,config,text=>{if(!closed)latest.current.onText(text,stop)},()=>{});
    scanner=s;
   };
   // ลองเลนส์ที่เลือกไว้ก่อน ถ้าไม่ได้ให้เปิดกล้องหลังแบบธรรมดา
   const env={facingMode:'environment'},tries=[...(pick?[[{deviceId:{exact:pick}},true]]:[]),[env,true],[env,false]];
   for(let i=0;i<tries.length;i++){
    if(closed)return;
    try{await open(...tries[i]);break}
    catch(e){
     if(i===tries.length-1||/NotAllowed|Permission/i.test(String(e?.name||'')+String(e?.message||e)))throw e;
     if(pick&&i===0)save('');
     await new Promise(r=>setTimeout(r,500));
    }
   }
   if(closed)return stop();
   const running=()=>{try{return scanner.getRunningTrackSettings().deviceId}catch{return ''}};
   // เรียก enumerateDevices ตรง ๆ เพื่อไม่เปิดกล้องซ้อนอีกตัว
   let back=[];try{back=backCameras((await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='videoinput').map(d=>({id:d.deviceId,label:d.label})))}catch{}
   current.current=running()||pick;
   // เครื่องที่สั่งซูมได้ ให้เริ่มที่ 1x
   try{const z=scanner.getRunningTrackCapabilities().zoom;if(z)await scanner.applyVideoConstraints({advanced:[{zoom:Math.min(z.max,Math.max(z.min,1))}]})}catch{}
   setLenses(back);setMessage(latest.current.ready);
  })().catch(e=>{console.error('camera',e);reportError(e,'camera');if(!closed)setMessage(latest.current.onError(e))});
  return()=>{closed=true;released=started.then(stop).then(()=>new Promise(r=>setTimeout(r,300)))};
 },[pick]);
 const switchLens=()=>{const i=lenses.findIndex(c=>c.id===current.current),next=lenses[(i+1)%lenses.length].id;save(next);setMessage('กำลังสลับเลนส์…');setPick(next)};
 return{message,setMessage,switchLens:lenses.length>1?switchLens:null};
}
