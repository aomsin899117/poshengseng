// หน้าบิล แยกรายวันและรายเดือน
import React,{useEffect,useMemo,useState} from 'react';
import{Receipt}from'lucide-react';
import{db}from'./db';
import{supabase}from'./sync';
import{reportError}from'./errors';
import{billProfit,profitText,REPORT_START,WAGE_PER_DAY}from'./report';
import{pieceCount}from'./amount';

const money=n=>Number(n||0).toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2});
const TZ='Asia/Bangkok';
const dayKey=t=>new Date(new Date(t).getTime()+7*3600000).toISOString().slice(0,10);
const at=key=>new Date(key+'T12:00:00+07:00');
const dayName=key=>{const now=dayKey(Date.now()),prev=dayKey(Date.now()-86400000);const d=at(key).toLocaleDateString('th-TH',{weekday:'short',day:'numeric',month:'short',timeZone:TZ});return key===now?`วันนี้ · ${d}`:key===prev?`เมื่อวาน · ${d}`:d};
const monthName=key=>at(key+'-01').toLocaleDateString('th-TH',{month:'long',year:'numeric',timeZone:TZ});
const fromCloud=s=>({id:s.id,createdAt:s.created_at,items:s.items,total:Number(s.total),paid:Number(s.paid),change:Number(s.change_amount),customerId:s.customer_id,customerName:s.customer_name,reward:s.reward,discount:Number(s.discount)||null,voidedAt:s.voided_at,voidReason:s.void_reason,voidedBy:s.voided_by,synced:true});

// ดึงบิลทั้งหมดจากคลาวด์ แล้วทับด้วยบิลในเครื่องที่ยังไม่ได้ซิงก์
async function loadBills(signedIn){
 const local=await db.sales.toArray(),all=new Map();let cloud=false;
 if(signedIn&&supabase&&navigator.onLine){
  try{
   for(let from=0;;from+=1000){
    const{data,error}=await supabase.from('sales').select('*').order('created_at').order('id').range(from,from+999);
    if(error)throw error;
    for(const s of data)all.set(s.id,fromCloud(s));
    if(data.length<1000)break;
   }
   cloud=true;
  }catch(e){console.error('bills',e);reportError(e,'bills')}
 }
 for(const s of local)if(!all.has(s.id)||s.synced===false)all.set(s.id,s);
 return{list:[...all.values()].sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt)),cloud};
}

// จำนวนวันที่ต้องจ่ายค่าแรงในเดือน: ทุกวันตั้งแต่วันเริ่มขายจริงถึงวันนี้ รวมวันที่ไม่มีบิล (ตรงกับหน้าสรุป)
export function wageDays(month,today=dayKey(Date.now())){
 const first=month+'-01',[y,m]=month.split('-').map(Number),last=new Date(Date.UTC(y,m,0)).toISOString().slice(0,10);
 const from=first>REPORT_START?first:REPORT_START,to=last<today?last:today;
 return to<from?0:Math.round((Date.parse(to)-Date.parse(from))/86400000)+1;
}

// ยอดรวมของกลุ่มบิล ไม่นับบิลที่ยกเลิก
const totals=rows=>rows.reduce((t,r)=>r.sale.voidedAt?t:{bills:t.bills+1,revenue:t.revenue+(Number(r.sale.total)||0),profit:t.profit+r.b.profit,missing:t.missing||r.b.missing.length>0},{bills:0,revenue:0,profit:0,missing:false});

function group(list,products){
 const months=new Map();
 for(const sale of list){
  const day=dayKey(sale.createdAt),key=day.slice(0,7);
  if(!months.has(key))months.set(key,new Map());
  const days=months.get(key);if(!days.has(day))days.set(day,[]);
  days.get(day).push({sale,b:billProfit(sale,products)});
 }
 return[...months].map(([key,days])=>{
  // รายวัน: กำไรหลังหักค่าแรง (วันทดลองไม่หัก)
  const rows=[...days].map(([day,bills])=>{const trial=day<REPORT_START,t=totals(bills);return{day,list:bills,trial,...t,profit:trial?t.profit:t.profit-WAGE_PER_DAY}});
  const real=rows.filter(d=>!d.trial),trial=!real.length;
  const t=totals((trial?rows:real).flatMap(d=>d.list)),worked=trial?0:wageDays(key);
  return{key,days:rows,trial,hasTrial:!trial&&real.length<rows.length,worked,...t,profit:t.profit-worked*WAGE_PER_DAY};
 });
}

const Head=({title,g,tag})=><><span className="grouptitle"><b>{title}{tag&&<i>{tag}</i>}</b><small>{g.bills} บิล</small></span><span className="groupsum"><b>฿{money(g.revenue)}</b><small className={g.profit<0?'loss':'gain'}>{profitText(g.profit)}{g.missing?' *':''}</small></span></>;

export function BillsView({signedIn,products,version,onOpen}){
 const[data,setData]=useState(null),[mode,setMode]=useState('day'),[open,setOpen]=useState(null);
 useEffect(()=>{let live=true;loadBills(signedIn).then(x=>{if(live)setData(x)});return()=>{live=false}},[signedIn,version]);
 const months=useMemo(()=>data?group(data.list,products):[],[data,products]);
 if(!data)return <p className="loginhint">กำลังโหลดบิล…</p>;
 if(!months.length)return <div className="empty historyempty"><Receipt size={32}/><b>ยังไม่มีประวัติการขาย</b></div>;
 const opened=open??new Set([months[0].days[0].day]);
 const toggle=day=>{const next=new Set(opened);next.has(day)?next.delete(day):next.add(day);setOpen(next)};
 const showDay=day=>{setOpen(new Set([day]));setMode('day');setTimeout(()=>document.getElementById('day-'+day)?.scrollIntoView({block:'center'}),50)};
 return <div className="bills">
  <div className="billmode"><button className={mode==='day'?'on':''} onClick={()=>setMode('day')}>รายวัน</button><button className={mode==='month'?'on':''} onClick={()=>setMode('month')}>รายเดือน</button></div>
  {!data.cloud&&<p className="costwarn">แสดงเฉพาะบิลในเครื่องนี้ เข้าสู่ระบบและต่อเน็ตเพื่อดูทุกเครื่อง</p>}
  <p className="loginhint">กำไรรายวัน/รายเดือน หักต้นทุน ค่าใช้จ่ายแฝง 3% ของต้นทุน และค่าแรงวันละ ฿{money(WAGE_PER_DAY)} แล้ว · กำไรรายบิลไม่หักค่าแรง · * มีสินค้ายังไม่มีต้นทุน · ไม่นับบิลที่ยกเลิก</p>
  {mode==='month'?months.map(m=><section className="monthcard" key={m.key}>
    <div className="monthhead"><Head title={monthName(m.key)} g={m} tag={m.trial?'ทดลอง':''}/></div>
    {!m.trial&&<p className="loginhint">หักค่าแรง {m.worked} วัน (฿{money(m.worked*WAGE_PER_DAY)}) รวมวันที่ไม่มีบิล{m.hasTrial?' · ยอดเดือนไม่รวมวันทดลอง':''}</p>}
    {m.days.map(d=><button type="button" className="grouprow" key={d.day} onClick={()=>showDay(d.day)}><Head title={dayName(d.day)} g={d} tag={d.trial?'ทดลอง':''}/><em>›</em></button>)}
   </section>)
  :months.map(m=><section key={m.key}>
    <h3 className="monthlabel">{monthName(m.key)}</h3>
    {m.days.map(d=>{const isOpen=opened.has(d.day);return <div className={`daygroup ${isOpen?'open':''}`} key={d.day} id={'day-'+d.day}>
     <button type="button" className="grouprow" aria-expanded={isOpen} onClick={()=>toggle(d.day)}><Head title={dayName(d.day)} g={d} tag={d.trial?'ทดลอง':''}/><em>{isOpen?'▾':'▸'}</em></button>
     {isOpen&&<div className="saleslist">{d.list.map(({sale:s,b})=><button className={`sale salebtn ${s.voidedAt?'voided':''}`} key={s.id} onClick={()=>onOpen(s)}><div><b>{new Date(s.createdAt).toLocaleTimeString('th-TH',{hour:'2-digit',minute:'2-digit',timeZone:TZ})} น.{s.voidedAt&&<em>ยกเลิกแล้ว</em>}</b><small>บิล {s.id.slice(0,8).toUpperCase()}{s.customerName?` · ${s.customerName}`:''}</small><small>{s.items.length} รายการ · {pieceCount(s.items)} ชิ้น{s.synced===false?' · รอซิงก์':''}</small></div><strong>฿{money(s.total)} ›{!s.voidedAt&&<small className={`billprofit ${b.profit<0?'loss':'gain'}`}>{profitText(b.profit)}{b.missing.length?' *':''}</small>}</strong></button>)}</div>}
    </div>})}
   </section>)}
 </div>
}
