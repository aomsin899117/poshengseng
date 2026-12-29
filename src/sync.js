import{reportError}from'./errors';
import { createClient } from '@supabase/supabase-js';
import { db } from './db';
const url=import.meta.env.VITE_SUPABASE_URL, key=import.meta.env.VITE_SUPABASE_ANON_KEY;
export const cloudReady=!!(url&&key&&!url.includes('YOUR_PROJECT')&&!key.includes('YOUR_'));
export const supabase=cloudReady?createClient(url,key):null;
export async function syncNow(){
 if(!supabase||!navigator.onLine) return {ok:false,reason:'offline-or-not-configured'};
 try{
  const {data:{session}}=await supabase.auth.getSession();
  if(!session) return {ok:false,reason:'กรุณาเข้าสู่ระบบร้านเดียวกันในทุกอุปกรณ์'};
  // Bootstrap: fetch shared catalogue first. Only the first device uploads its local seed catalogue.
  const {data:remoteBefore,error:pullError}=await supabase.from('products').select('*').order('code');
  if(pullError) throw pullError;
  if((remoteBefore||[]).length===0){
   const local=await db.products.toArray();
   if(local.length) await supabase.from('products').upsert(local.map(p=>({id:p.id,code:p.code,name:p.name,category:p.category,unit:p.unit,price:p.price,promo_min:p.promoMin,promo_price:p.promoPrice,note:p.note,data_status:p.dataStatus,active:p.active,updated_at:p.updatedAt,...(p.barcode!==undefined?{barcode:p.barcode}:{}),...(p.cost!==undefined?{cost:p.cost}:{}),...(p.packSize!==undefined?{pack_size:p.packSize}:{}),...(p.image!==undefined?{image_url:p.image||null}:{})})),{onConflict:'id'}).throwOnError();
  } else {
   for(const p of remoteBefore) await db.products.put({id:p.id,code:p.code,name:p.name,category:p.category,unit:p.unit,price:p.price,promoMin:p.promo_min,promoPrice:p.promo_price,note:p.note,dataStatus:p.data_status,active:p.active,updatedAt:p.updated_at,barcode:p.barcode||'',cost:p.cost==null?null:Number(p.cost),packSize:p.pack_size==null?null:Number(p.pack_size),image:p.image_url||''});
  }
  const queue=await db.outbox.orderBy('createdAt').toArray();
  let failed=0,pushed=0;
  for(const item of queue){
   try{
    if(item.kind==='sale'){
     const s=item.payload;
     await supabase.from('sales').upsert({id:s.id,created_at:s.createdAt,items:s.items,total:s.total,paid:s.paid,change_amount:s.change,customer_id:s.customerId||null,customer_name:s.customerName||null,reward:s.reward||null,discount:s.discount||null,...(s.voidedAt?{voided_at:s.voidedAt,void_reason:s.voidReason,voided_by:s.voidedBy}:{})},{onConflict:'id'}).throwOnError();
     await db.sales.update(s.id,{synced:true});
    }
    if(item.kind==='product'){
     const p=item.payload;
     // ถ้าเครื่องอื่นแก้สินค้านี้ใหม่กว่า ให้ใช้ของใหม่กว่า (ไม่เขียนทับ)
     const {data:cur}=await supabase.from('products').select('updated_at').eq('id',p.id).maybeSingle();
     if(!cur||!cur.updated_at||new Date(p.updatedAt)>=new Date(cur.updated_at)){
      await supabase.from('products').upsert({id:p.id,code:p.code,name:p.name,category:p.category,unit:p.unit,price:p.price,promo_min:p.promoMin,promo_price:p.promoPrice,note:p.note,data_status:p.dataStatus,active:p.active,updated_at:p.updatedAt,...(p.barcode!==undefined?{barcode:p.barcode}:{}),...(p.cost!==undefined?{cost:p.cost}:{}),...(p.packSize!==undefined?{pack_size:p.packSize}:{}),...(p.image!==undefined?{image_url:p.image||null}:{})},{onConflict:'id'}).throwOnError();
     }
    }
    if(item.kind==='customer'){
     const c=item.payload;
     const {data:cur,error:curError}=await supabase.from('customers').select('updated_at').eq('id',c.id).maybeSingle();
     if(curError) throw curError;
     if(!cur||!cur.updated_at||new Date(c.updatedAt)>=new Date(cur.updated_at)){
      await supabase.from('customers').upsert({id:c.id,name:c.name,phone:c.phone,note:c.note,active:c.active,updated_at:c.updatedAt,...(Array.isArray(c.favorites)?{favorites:c.favorites}:{})},{onConflict:'id'}).throwOnError();
     }
    }
    await db.outbox.delete(item.id);pushed++;
   }catch(err){failed++;console.error('push failed',item.kind,err);reportError(err,'sync-push-'+item.kind);}
  }
  const {data,error}=await supabase.from('products').select('*').order('code'); if(error) throw error;
  for(const p of data||[]) await db.products.put({id:p.id,code:p.code,name:p.name,category:p.category,unit:p.unit,price:p.price,promoMin:p.promo_min,promoPrice:p.promo_price,note:p.note,dataStatus:p.data_status,active:p.active,updatedAt:p.updated_at,barcode:p.barcode||'',cost:p.cost==null?null:Number(p.cost),packSize:p.pack_size==null?null:Number(p.pack_size),image:p.image_url||''});
  // ลบสินค้าในเครื่องที่ถูกลบจากฐานข้อมูลกลางแล้ว (ข้ามรายการที่ยังรอส่งขึ้น)
  if(data?.length&&data.length<1000){
   const keep=new Set(data.map(p=>p.id));
   for(const i of await db.outbox.toArray()) if(i.kind==='product') keep.add(i.recordId);
   for(const p of await db.products.toArray()) if(!keep.has(p.id)) await db.products.delete(p.id);
  }
  const {data:cloudCustomers,error:customerError}=await supabase.from('customers').select('*').order('name'); if(customerError) throw customerError;
  // ไม่ทับรายชื่อที่แก้ในเครื่องแต่ยังส่งขึ้นไม่สำเร็จ
  const pending=new Set((await db.outbox.toArray()).filter(i=>i.kind==='customer').map(i=>i.recordId));
  for(const c of cloudCustomers||[]) if(!pending.has(c.id)) await db.customers.put({id:c.id,name:c.name,phone:c.phone||'',note:c.note||'',favorites:c.favorites||[],qrToken:c.qr_token,active:c.active,updatedAt:c.updated_at});
  const {data:cloudSales,error:salesError}=await supabase.from('sales').select('*').order('created_at',{ascending:false}).limit(200); if(salesError) throw salesError;
  // ดึงบิลของลูกค้าทั้งหมด เพื่อให้ยอดสะสมตรงกันทุกเครื่อง
  const memberSales=[];
  for(let from=0;;from+=1000){
   const {data:page,error:memberError}=await supabase.from('sales').select('*').not('customer_id','is',null).order('created_at').range(from,from+999); if(memberError) throw memberError;
   memberSales.push(...(page||[])); if((page||[]).length<1000) break;
  }
  const unsent=new Set((await db.outbox.toArray()).filter(i=>i.kind==='sale').map(i=>i.recordId));
  for(const s of [...(cloudSales||[]),...memberSales]) if(!unsent.has(s.id)) await db.sales.put({id:s.id,createdAt:s.created_at,items:s.items,total:Number(s.total),paid:Number(s.paid),change:Number(s.change_amount),customerId:s.customer_id,customerName:s.customer_name,reward:s.reward,discount:Number(s.discount)||null,voidedAt:s.voided_at,voidReason:s.void_reason,voidedBy:s.voided_by,synced:true});
  return {ok:true,count:pushed,failed};
 }catch(e){console.error('sync failed',e);reportError(e,'sync');return {ok:false,reason:e.message};}
}
export async function queueRecord(kind,payload){await db.outbox.add({kind,recordId:payload.id,payload,createdAt:new Date().toISOString()});}
