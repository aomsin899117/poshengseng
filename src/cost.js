// คำนวณต้นทุนสินค้าปลีกจากต้นทุนสินค้าส่ง
// สินค้าส่ง = แถวที่มีตัวเลขในวงเล็บ (ที่หน่วยหรือชื่อ) เช่น หน่วย "กระสอบ (48)" = 1 กระสอบมี 48 กก.
// สินค้าปลีก = แถวชื่อเดียวกัน หมวดเดียวกัน ที่ไม่มีวงเล็บตัวเลข
const PACK=/\(\s*(\d+(?:\.\d+)?)\s*([^)]*)\)/;
// ช่อง "จำนวนหน่วยย่อย" (packSize) มาก่อน วงเล็บแบบเดิมยังใช้ได้
export const stripPack=t=>String(t||'').replace(new RegExp(PACK.source,'g'),'').trim();
export const packOf=p=>{if(Number(p.packSize)>0)return{size:Number(p.packSize),text:''};const m=PACK.exec(p.unit||'')||PACK.exec(p.name||'');return m&&Number(m[1])>0?{size:Number(m[1]),text:m[2]}:null};
const baseName=p=>String(p.name||'').replace(new RegExp(PACK.source,'g'),'').replace(/\s+/g,' ').trim().replace(/\s(โหล|ลัง|กระสอบ)$/,'');
const unitOf=p=>String(p.unit||'').replace(new RegExp(PACK.source,'g'),'').trim();
const isKg=u=>/^(กก|กิโล)/.test(u),isHalf=u=>/^ครึ่ง/.test(u);
const round=n=>Math.round(n*10000)/10000;

// คืน Map: id สินค้าปลีก -> {cost, from: สินค้าส่ง} ของสินค้าส่งหนึ่งตัว
export function retailCosts(bulk,products,cost=bulk.cost){
 const result=new Map(),pack=packOf(bulk);
 if(!pack||cost===null||cost===undefined||cost===''||!(Number(cost)>=0))return result;
 const retail=products.filter(p=>p.id!==bulk.id&&p.active!==false&&p.category===bulk.category&&!packOf(p)&&baseName(p)===baseName(bulk)&&unitOf(p)!==unitOf(bulk));
 const countsKg=/กก|กิโล/.test(pack.text)||(!/ครึ่ง/.test(pack.text)&&retail.some(p=>isKg(unitOf(p))));
 for(const p of retail){
  let each=Number(cost)/pack.size;
  if(countsKg&&isHalf(unitOf(p)))each/=2;
  else if(!countsKg&&isKg(unitOf(p))&&/ครึ่ง/.test(pack.text))each*=2;
  result.set(p.id,{cost:round(each),from:bulk});
 }
 return result;
}
