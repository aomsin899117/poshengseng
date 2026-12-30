// ปุ่มใส่รูปสินค้า: ย่อรูปในเครื่องก่อน แล้วอัปโหลดขึ้น Supabase Storage (พนักงานเท่านั้น)
import React,{useState} from 'react';
import{Camera,Trash2}from'lucide-react';
import{supabase}from'./sync';
import{reportError}from'./errors';

const SIZE=1200; // ด้านยาวสุด (พิกเซล)
async function shrink(file){
 const url=URL.createObjectURL(file);
 try{
  const img=new Image();img.src=url;await img.decode();
  const k=Math.min(1,SIZE/Math.max(img.naturalWidth,img.naturalHeight)),c=document.createElement('canvas');
  c.width=Math.round(img.naturalWidth*k);c.height=Math.round(img.naturalHeight*k);
  const g=c.getContext('2d');g.imageSmoothingQuality='high';g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(img,0,0,c.width,c.height);
  return await new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(new Error('ย่อรูปไม่สำเร็จ')),'image/jpeg',0.85));
 }finally{URL.revokeObjectURL(url)}
}

export function PhotoField({initial,signedIn}){
 const[image,setImage]=useState(initial||''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const pick=async e=>{
  const file=e.target.files?.[0];e.target.value='';if(!file)return;
  if(!signedIn||!navigator.onLine){setError('ใส่รูปได้เมื่อเข้าสู่ระบบและต่อเน็ตอยู่');return}
  setBusy(true);setError('');
  try{
   const blob=await shrink(file),path=`${crypto.randomUUID()}.jpg`,bucket=supabase.storage.from('product-images');
   const{error}=await bucket.upload(path,blob,{contentType:'image/jpeg',cacheControl:'31536000'});
   if(error)throw error;
   setImage(bucket.getPublicUrl(path).data.publicUrl);
  }catch(err){console.error('photo',err);reportError(err,'photo-upload');setError('อัปโหลดรูปไม่สำเร็จ ลองใหม่อีกครั้ง')}
  setBusy(false);
 };
 return <div className="photofield">
  <input type="hidden" name="image" value={image}/>{busy&&<input type="hidden" name="imageBusy" value="1"/>}
  <span>รูปสินค้า</span>
  {image&&<img src={image} alt="รูปสินค้า"/>}
  <div className="photobtns">
   <label className="photobtn"><Camera size={17}/> {busy?'กำลังอัปโหลด…':image?'เปลี่ยนรูป':'ใส่รูป'}<input type="file" accept="image/*" disabled={busy} onChange={pick}/></label>
   {image&&!busy&&<button type="button" className="photobtn remove" onClick={()=>setImage('')}><Trash2 size={17}/> เอารูปออก</button>}
  </div>
  {error&&<small className="loss" role="alert">{error}</small>}
 </div>
}
