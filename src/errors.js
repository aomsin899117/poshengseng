// ส่งเฉพาะข้อผิดพลาดของแอพไปที่ PostHog (Error Tracking)
// ไม่อัดหน้าจอ ไม่เก็บการกด ไม่ส่งชื่อ เบอร์ อีเมล หรือข้อมูลบิล
const TOKEN='phc_A5LgfP2r5oyeWPQxaQA7jqSmEQk3ypGmUAp4cGeNCCBb'; // คีย์สาธารณะสำหรับส่งข้อมูลเข้าเท่านั้น
const URL_='https://us.i.posthog.com/i/v0/e/';
const MAX=20,sent=new Set();
const has=typeof window!=='undefined';
const flag=k=>{try{return localStorage.getItem(k)}catch{return null}};
const enabled=()=>has&&(!/^(localhost|127\.)/.test(location.hostname)||flag('hengSengReportTest')==='1');

// ปิดบังอีเมล เลขยาว (เบอร์โทร) และค่าที่ฐานข้อมูลแนบมาในข้อความ
export const scrub=t=>String(t??'').replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g,'[อีเมล]').replace(/=\([^)]*\)/g,'=([ซ่อน])').replace(/\d[\d\s-]{5,}\d/g,'[ตัวเลข]').replace(/([?#])[^\s:)]*/g,'$1[ซ่อน]').slice(0,500);

function frames(stack){
 const list=[];
 for(const line of String(stack||'').split('\n')){
  const m=/^\s*at (?:(.*?) \()?(.*?):(\d+):(\d+)\)?$/.exec(line)||/^(.*?)@(.*?):(\d+):(\d+)$/.exec(line);
  if(m)list.push({platform:'custom',lang:'javascript',function:m[1]||'?',filename:m[2].split(/[?#]/)[0],lineno:Number(m[3]),colno:Number(m[4]),in_app:true});
 }
 return list.slice(0,30).reverse();
}
const deviceId=()=>{let id=flag('hengSengDevice');if(!id){id='device-'+Math.random().toString(36).slice(2,10);try{localStorage.setItem('hengSengDevice',id)}catch{}}return id};

export function reportError(error,area,handled=true){
 try{
  if(!enabled())return;
  const value=scrub(error?.message||error),type=String(error?.name||error?.code||'Error').slice(0,60);
  // เน็ตหลุดเป็นเรื่องปกติของแอพออฟไลน์ ไม่ต้องรายงาน
  if(/failed to fetch|networkerror|load failed|network request failed/i.test(value))return;
  const key=`${area}|${type}|${value}`;
  if(sent.has(key)||sent.size>=MAX)return;sent.add(key);
  const stack=frames(error?.stack);
  fetch(URL_,{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({token:TOKEN,event:'$exception',properties:{
   distinct_id:deviceId(),$process_person_profile:false,$geoip_disable:true,
   $exception_list:[{type,value,mechanism:{handled,synthetic:false},...(stack.length?{stacktrace:{type:'raw',frames:stack}}:{})}],
   area,page:location.pathname,online:navigator.onLine,$raw_user_agent:navigator.userAgent
  }})}).catch(()=>{});
 }catch{}
}

if(has){
 window.addEventListener('error',e=>reportError(e.error||e.message,'uncaught',false));
 window.addEventListener('unhandledrejection',e=>reportError(e.reason,'unhandled-promise',false));
 // เปิดลิงก์ ?testerror เพื่อทดสอบว่าส่งถึง PostHog
 if(new URLSearchParams(location.search).has('testerror'))reportError(new Error('ทดสอบระบบแจ้งข้อผิดพลาด'),'test');
}
