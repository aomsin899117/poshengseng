import{reportError}from'./errors';
// สรุปกำไรรายวัน และหน้ากรอกต้นทุนหลายรายการ
import React,{useEffect,useMemo,useState} from 'react';
import{X,Search}from'lucide-react';
import{db}from'./db';
import{supabase}from'./sync';
import{retailCosts,packOf,stripPack}from'./cost';

export const WAGE_PER_DAY=1500; // ค่าแรงต่อวัน
export const FUEL_RATE=0.03;    // ค่าน้ำมัน คิดเพิ่มจากต้นทุนสินค้า
const DAYS=30;
export const REPORT_START='2026-12-28'; // วันเริ่มขายจริง บิลก่อนหน้านี้เป็นการทดลอง
const money=n=>Number(n||0).toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2});
const hasCost=c=>c!==null&&c!==undefined&&c!=='';
// วันตามเวลาไทย
const dayKey=t=>new Date(new Date(t).getTime()+7*3600000).toISOString().slice(0,10);
const addDays=(key,n)=>new Date(Date.parse(key+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
const dayName=key=>new Date(key+'T12:00:00+07:00').toLocaleDateString('th-TH',{weekday:'short',day:'numeric',month:'short',timeZone:'Asia/Bangkok'});

// รวมสินค้าที่ยังไม่มีต้นทุนเป็นรายการละตัว
const addMissing=(list,item)=>{const found=list.find(m=>m.id===item.id);if(found){found.qty+=item.qty;found.amount+=item.amount}else list.push({...item})};
const mergeMissing=rows=>{const list=[];for(const d of rows)for(const m of d.missing)addMissing(list,m);return list.sort((a,b)=>b.amount-a.amount)};

// กำไรของบิลเดียว: ยอดบิล − ต้นทุน − ค่าน้ำมัน (ค่าแรงคิดเป็นรายวัน ไม่แบ่งลงบิล)
export function billProfit(sale,products){
 const byId=new Map(products.map(p=>[p.id,p]));let cost=0;const missing=[];
 for(const x of sale.items||[]){const c=hasCost(x.cost)?x.cost:byId.get(x.id)?.cost;if(hasCost(c))cost+=Number(c)*x.qty;else missing.push(x.name)}
 const fuel=cost*FUEL_RATE;
 return{cost,fuel,missing,profit:(Number(sale.total)||0)-cost-fuel};
}
export const profitText=n=>`${n<0?'ขาดทุน −':'กำไร '}฿${money(Math.abs(n))}`;

export function summarize(sales,products,today=dayKey(Date.now()),firstDay=''){
 const byId=new Map(products.map(p=>[p.id,p])),days=new Map();
 const valid=sales.filter(s=>!s.voidedAt);
 const first=[firstDay,...valid.map(s=>dayKey(s.createdAt))].filter(Boolean).sort()[0]||today;
 let start=addDays(today,-(DAYS-1));if(first>start)start=first;if(REPORT_START>start)start=REPORT_START;
 // ค่าแรงหักทุกวัน รวมวันที่ไม่มีบิล
 for(let k=today;k>=start;k=addDays(k,-1))days.set(k,{day:k,revenue:0,cost:0,bills:0,noCost:0,missing:[]});
 for(const s of valid){
  const d=days.get(dayKey(s.createdAt));if(!d)continue;
  d.bills++;d.revenue+=Number(s.total)||0;
  for(const x of s.items||[]){const p=byId.get(x.id),c=hasCost(x.cost)?x.cost:p?.cost;if(hasCost(c))d.cost+=Number(c)*x.qty;else{d.noCost+=x.price*x.qty;addMissing(d.missing,{id:x.id,code:p?.code??x.code,name:p?.name||x.name,unit:p?.unit??x.unit,qty:x.qty,amount:x.price*x.qty,gone:!p||p.active===false})}}
 }
 return[...days.values()].map(d=>{const fuel=d.cost*FUEL_RATE;return{...d,fuel,wage:WAGE_PER_DAY,net:d.revenue-d.cost-fuel-WAGE_PER_DAY}});
}
const sum=rows=>rows.reduce((t,d)=>({revenue:t.revenue+d.revenue,cost:t.cost+d.cost,fuel:t.fuel+d.fuel,wage:t.wage+d.wage,net:t.net+d.net,bills:t.bills+d.bills,noCost:t.noCost+d.noCost}),{revenue:0,cost:0,fuel:0,wage:0,net:0,bills:0,noCost:0});

// ดึงบิลจากคลาวด์ (ครบทุกเครื่อง) แล้วทับด้วยบิลในเครื่องที่ยังไม่ได้ซิงก์
async function loadSales(signedIn){
 const since=new Date(Date.parse(addDays(dayKey(Date.now()),-(DAYS-1))+'T00:00:00+07:00')).toISOString();
 const all=new Map(),local=await db.sales.toArray();let cloud=false,firstDay='';
 if(signedIn&&supabase&&navigator.onLine){
  try{
   for(let from=0;;from+=1000){
    const{data,error}=await supabase.from('sales').select('id,created_at,items,total,voided_at').gte('created_at',since).order('created_at').order('id').range(from,from+999);
    if(error)throw error;
    for(const s of data)all.set(s.id,{id:s.id,createdAt:s.created_at,items:s.items,total:Number(s.total),voidedAt:s.voided_at});
    if(data.length<1000)break;
   }
   const{data}=await supabase.from('sales').select('created_at').order('created_at').limit(1);
   if(data?.[0])firstDay=dayKey(data[0].created_at);
   cloud=true;
  }catch(e){console.error('report',e);reportError(e,'daily-report')}
 }
 for(const s of local)if(!all.has(s.id)||s.synced===false)all.set(s.id,s);
 const oldest=local.map(s=>s.createdAt).sort()[0];
 if(oldest&&(!firstDay||dayKey(oldest)<firstDay))firstDay=dayKey(oldest);
 return{sales:[...all.values()],cloud,firstDay};
}

const qtyLabel=n=>Number(n).toLocaleString('th-TH',{maximumFractionDigits:2});
const MissingList=({items,onFix})=><ul className="missinglist">{items.map(m=><li key={m.id}><button type="button" disabled={m.gone||!onFix} onClick={()=>onFix(m.code||m.name)}><span><b>{m.name}</b><small>{[m.code,m.unit,`ขายไป ${qtyLabel(m.qty)}`,`฿${money(m.amount)}`].filter(Boolean).join(' · ')}{m.gone?' · ลบจากรายการสินค้าแล้ว':''}</small></span>{!m.gone&&onFix&&<em>ใส่ต้นทุน</em>}</button></li>)}</ul>;

const Breakdown=({d,onFix})=><><dl>
 <div><dt>ยอดขาย ({d.bills} บิล)</dt><dd>฿{money(d.revenue)}</dd></div>
 <div><dt>ต้นทุนสินค้า</dt><dd>−฿{money(d.cost)}</dd></div>
 <div><dt>ค่าน้ำมัน 3% ของต้นทุน</dt><dd>−฿{money(d.fuel)}</dd></div>
 <div><dt>ค่าแรง</dt><dd>−฿{money(d.wage)}</dd></div>
</dl>{d.missing?.length>0&&onFix&&<div className="costwarn">สินค้ายังไม่มีต้นทุน {d.missing.length} รายการ<MissingList items={mergeMissing([d])} onFix={onFix}/></div>}</>;
const Net=({value})=><strong className={value<0?'loss':'gain'}>{value<0?'ขาดทุน −':'กำไร '}฿{money(Math.abs(value))}</strong>;

export function DailySummary({signedIn,products,version,onFixCost}){
 const[data,setData]=useState(null);
 useEffect(()=>{let live=true;loadSales(signedIn).then(x=>{if(live)setData(x)});return()=>{live=false}},[signedIn,version]);
 const rows=useMemo(()=>data?summarize(data.sales,products,undefined,data.firstDay):[],[data,products]);
 if(!rows.length)return <p className="loginhint">กำลังคำนวณ…</p>;
 const today=rows[0],month=sum(rows.filter(d=>d.day.slice(0,7)===today.day.slice(0,7))),missing=mergeMissing(rows),missingTotal=sum(rows).noCost;
 return <div className="report">
  {!data.cloud&&<p className="costwarn">คิดจากบิลในเครื่องนี้เท่านั้น เข้าสู่ระบบและต่อเน็ตเพื่อรวมทุกเครื่อง</p>}
  {missing.length>0&&<div className="costwarn"><b>สินค้า {missing.length} รายการ ยังไม่มีต้นทุน</b> (ยอดขาย ฿{money(missingTotal)}) กำไรจึงสูงเกินจริง แตะชื่อเพื่อใส่ต้นทุน<MissingList items={missing} onFix={onFixCost}/></div>}
  <div className="reportcard today"><h2>วันนี้ · {dayName(today.day)}</h2><Breakdown d={today}/><Net value={today.net}/></div>
  <div className="reportcard"><h2>รวมเดือนนี้</h2><Breakdown d={month}/><Net value={month.net}/></div>
  <h3>ย้อนหลัง (ไม่เกิน {DAYS} วัน)</h3><p className="loginhint">เริ่มนับตั้งแต่ {dayName(REPORT_START)}</p>
  {rows.slice(1).map(d=><details className="reportday" key={d.day}><summary><span>{dayName(d.day)}</span><Net value={d.net}/></summary><Breakdown d={d} onFix={onFixCost}/></details>)}
  {rows.length===1&&<p className="loginhint">ยังไม่มีข้อมูลวันก่อนหน้า</p>}
 </div>
}

export function CostEditor({products,onSave,onClose,initialQuery=''}){
 const[draft,setDraft]=useState({}),[packs,setPacks]=useState({}),[query,setQuery]=useState(initialQuery),[onlyMissing,setOnlyMissing]=useState(false),[busy,setBusy]=useState(false);
 const named=products.filter(p=>p.name&&p.active!==false);
 const shown=named.filter(p=>(!onlyMissing||!hasCost(p.cost))&&`${p.code} ${p.name} ${p.category}`.toLowerCase().includes(query.trim().toLowerCase()));
 const saved=p=>hasCost(p.cost)?String(p.cost):'';
 const savedPack=p=>String(packOf(p)?.size??''),packValue=p=>packs[p.id]??savedPack(p),packEdited=p=>packValue(p)!==savedPack(p);
 // สินค้าตามค่าที่กำลังกรอกจำนวนหน่วยย่อย
 const withPack=p=>packEdited(p)?{...p,packSize:Number(packValue(p))||null,unit:stripPack(p.unit),name:stripPack(p.name)}:p;
 // ต้นทุนปลีกที่คำนวณจากแบบส่ง: ถ้าเพิ่งแก้แบบส่งจะคำนวณใหม่ ถ้าไม่ได้แก้จะเติมเฉพาะที่ยังว่าง
 const auto=useMemo(()=>{const map=new Map(),list=named.map(withPack);for(const b of list){if(!packOf(b))continue;const edited=(draft[b.id]!==undefined&&draft[b.id]!==saved(b))||packs[b.id]!==undefined;for(const[id,x]of retailCosts(b,list,draft[b.id]??b.cost)){const p=named.find(p=>p.id===id);if(edited||!hasCost(p.cost))map.set(id,x)}}return map},[products,draft,packs]);
 const value=p=>draft[p.id]??(auto.has(p.id)?String(auto.get(p.id).cost):saved(p));
 const changed=named.filter(p=>value(p)!==saved(p)||packEdited(p));
 const bulky=p=>!!packOf(p)||packs[p.id]!==undefined||/กระสอบ|ลัง|โหล|แพ็ค|พวง/.test(p.unit||'');
 const close=()=>{if(!changed.length||window.confirm('ยังไม่ได้บันทึก ปิดเลยไหม?'))onClose()};
 const save=async()=>{setBusy(true);await onSave(changed.map(p=>({...p,...(packEdited(p)?{packSize:Number(packValue(p))>0?Number(packValue(p)):null,unit:stripPack(p.unit)}:{}),cost:value(p)===''?null:Math.max(0,Number(value(p)))})));setBusy(false)};
 return <div className="overlay"><div className="modal costmodal"><div className="modalhead"><h2>กรอกต้นทุนต่อหน่วย</h2><button className="iconbtn" aria-label="ปิด" onClick={close}><X size={18}/></button></div>
  <div className="search"><Search size={19}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="ค้นหาชื่อ รหัส หรือหมวด"/></div>
  <p className="loginhint">แบบส่ง ใส่ว่า 1 หน่วยมีกี่หน่วยย่อย แล้วต้นทุนปลีกจะคำนวณให้</p>
  <label className="onlymissing"><input type="checkbox" checked={onlyMissing} onChange={e=>setOnlyMissing(e.target.checked)}/> เฉพาะที่ยังไม่มีต้นทุน ({named.filter(p=>!hasCost(p.cost)).length})</label>
  <div className="costlist">{shown.map(p=>{const v=value(p),profit=v!==''&&p.price!=null?p.price-Number(v)*(1+FUEL_RATE):null;return <div className="costrow" key={p.id}><span><b>{p.name}</b><small>{p.code} · {p.unit} · ขาย ฿{p.price==null?'-':money(p.price)}</small>{draft[p.id]===undefined&&auto.has(p.id)&&<small className="gain">คิดจาก {auto.get(p.id).from.unit}</small>}{profit!==null&&<small className={profit<0?'loss':'gain'}>เหลือหน่วยละ ฿{money(profit)}</small>}{bulky(p)&&<span className="packfield">มี<input type="number" inputMode="decimal" min="0" step="any" aria-label={`จำนวนหน่วยย่อย ${p.name} ${p.unit}`} value={packValue(p)} onChange={e=>setPacks(d=>({...d,[p.id]:e.target.value}))}/>หน่วยย่อย</span>}</span><input type="number" inputMode="decimal" min="0" step="any" aria-label={`ต้นทุน ${p.name}`} value={v} onChange={e=>setDraft(d=>({...d,[p.id]:e.target.value}))} placeholder="ต้นทุน"/></div>})}</div>
  <button className="checkout" disabled={!changed.length||busy} onClick={save}>{changed.length?`บันทึก ${changed.length} รายการ`:'บันทึก'}</button>
 </div></div>
}
