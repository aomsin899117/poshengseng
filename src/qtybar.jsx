// แถบเลื่อนเลือกจำนวน: ของที่ขายเป็นกก. เลื่อนทีละ 0.5 ได้ถึง 40, อย่างอื่นทีละ 1 ได้ถึง 30 (เกินนั้นกด + ต่อ)
import React from 'react';
export function QtySlider({name,unit,qty,onSet}){
 const kg=/^กก/.test((unit||'').trim()),step=kg?0.5:1,top=kg?40:30;
 return <input className="qtyslider" type="range" min={step} max={Math.max(top,Math.ceil(qty))} step={step} value={Math.max(step,Math.round(qty/step)*step)} aria-label={`เลื่อนเลือกจำนวน ${name}`} onChange={e=>onSet(Number(e.target.value))}/>;
}
