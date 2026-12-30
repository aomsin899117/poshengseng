// แถบเลื่อนเลือกจำนวน (เลื่อนได้ 1–30, เกินนั้นกด + ต่อ)
import React from 'react';
export const QtySlider=({name,qty,onSet})=><input className="qtyslider" type="range" min="1" max={Math.max(30,Math.ceil(qty))} step="1" value={Math.max(1,Math.round(qty))} aria-label={`เลื่อนเลือกจำนวน ${name}`} onChange={e=>onSet(Number(e.target.value))}/>;
