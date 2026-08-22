import React from 'react';
import { CheckCircle2, AlertCircle, X, Trash2, Package } from 'lucide-react';

// ============================================
// Toast Notification
// ============================================
export const Toast = ({ toasts, removeToast }) => (
  <div className="fixed top-6 right-6 z-[999] flex flex-col gap-3 pointer-events-none">
    {toasts.map(toast => (
      <div key={toast.id} className={`pointer-events-auto flex items-center gap-3 px-5 py-4 rounded-[16px] shadow-2xl font-sans min-w-[280px] max-w-[380px] animate-in slide-in-from-right-4 duration-300
        ${toast.type === 'success' ? 'bg-emerald-500 text-white' : toast.type === 'error' ? 'bg-rose-500 text-white' : 'bg-slate-800 text-white'}`}>
        {toast.type === 'success' && <CheckCircle2 size={18} className="shrink-0" />}
        {(toast.type === 'error' || toast.type === 'info') && <AlertCircle size={18} className="shrink-0" />}
        <p className="text-[13px] font-black uppercase tracking-widest flex-1">{toast.message}</p>
        <button onClick={() => removeToast(toast.id)} className="opacity-70 hover:opacity-100 transition-opacity shrink-0">
          <X size={14} />
        </button>
      </div>
    ))}
  </div>
);

// ============================================
// ImageGallery — แกลเลอรีรูปสินค้าหลายรูป
// --------------------------------------------
// รูปเดียว = แสดงเฉย ๆ · หลายรูป = เลื่อนอัตโนมัติ + ลูกศรซ้ายขวา + จุดบอกตำแหน่ง + แถบรูปย่อ
// autoPlayMs = 0 เพื่อปิดการเลื่อนอัตโนมัติ
// ============================================
export const ImageGallery = ({ images = [], alt = '', heightClass = 'h-44', rounded = 'rounded-[18px]', autoPlayMs = 3500, showThumbs = true, fit = 'cover' }) => {
  const list = (images || []).filter(Boolean);
  const [idx, setIdx] = React.useState(0);
  const [paused, setPaused] = React.useState(false);
  const [manual, setManual] = React.useState(false); // ผู้ใช้เลื่อนเองแล้ว → หยุดเลื่อนอัตโนมัติถาวร
  const touch = React.useRef(null);

  React.useEffect(() => { setIdx(0); setManual(false); }, [list.length, list[0]]);
  React.useEffect(() => {
    if (list.length <= 1 || !autoPlayMs || paused || manual) return;
    const t = setInterval(() => setIdx(i => (i + 1) % list.length), autoPlayMs);
    return () => clearInterval(t);
  }, [list.length, autoPlayMs, paused, manual]);

  if (list.length === 0) {
    return (
      <div className={`w-full ${heightClass} ${rounded} overflow-hidden bg-orange-50 border border-orange-100 flex items-center justify-center`}>
        <Package size={40} className="text-[#f56522] opacity-40" />
      </div>
    );
  }

  const jump = (i) => { setManual(true); setIdx((i + list.length) % list.length); };
  const go = (d, e) => { e?.stopPropagation(); jump(idx + d); };

  // ปัดนิ้วซ้าย/ขวาเพื่อเลื่อนรูป (มือถือ)
  const onTouchStart = (e) => { touch.current = e.touches[0].clientX; };
  const onTouchEnd = (e) => {
    if (touch.current == null) return;
    const dx = e.changedTouches[0].clientX - touch.current;
    if (Math.abs(dx) > 40) jump(idx + (dx < 0 ? 1 : -1));
    touch.current = null;
  };

  return (
    <div>
      <div className={`relative w-full ${heightClass} ${rounded} overflow-hidden border border-slate-100 group select-none ${fit === 'contain' ? 'bg-slate-100' : 'bg-slate-50'}`}
        onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
        onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        {/* contain = เห็นรูปเต็มใบไม่ถูกตัดขอบ · cover = เต็มกรอบแต่ครอป */}
        <img src={list[idx]} alt={alt} draggable={false}
          className={`w-full h-full ${fit === 'contain' ? 'object-contain' : 'object-cover'}`}/>
        {list.length > 1 && (
          <>
            <button type="button" onClick={e => go(-1, e)} aria-label="รูปก่อนหน้า"
              className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/40 hover:bg-black/60 text-white flex items-center justify-center transition opacity-70 sm:opacity-0 sm:group-hover:opacity-100">‹</button>
            <button type="button" onClick={e => go(1, e)} aria-label="รูปถัดไป"
              className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/40 hover:bg-black/60 text-white flex items-center justify-center transition opacity-70 sm:opacity-0 sm:group-hover:opacity-100">›</button>
            <span className="absolute top-2 right-2 bg-black/50 text-white text-[10px] font-black px-2 py-0.5 rounded-full">{idx + 1}/{list.length}</span>
            <div className="absolute bottom-2 inset-x-0 flex justify-center gap-1.5">
              {list.map((_, i) => (
                <button key={i} type="button" onClick={e => { e.stopPropagation(); jump(i); }} aria-label={`ไปรูปที่ ${i + 1}`}
                  className={`h-1.5 rounded-full transition-all ${i === idx ? 'w-5 bg-white shadow' : 'w-1.5 bg-white/70 hover:bg-white'}`}/>
              ))}
            </div>
          </>
        )}
      </div>

      {showThumbs && list.length > 1 && (
        <div className="flex gap-2 mt-2 overflow-x-auto pb-1">
          {list.map((img, i) => (
            <button key={i} type="button" onClick={() => jump(i)}
              className={`w-14 h-14 rounded-[10px] overflow-hidden shrink-0 border-2 transition bg-slate-50 ${i === idx ? 'border-[#f56522]' : 'border-slate-100 hover:border-slate-300'}`}>
              <img src={img} alt="" className="w-full h-full object-cover"/>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

// ============================================
// Confirm Modal
// ============================================
export const ConfirmModal = ({ confirm, onConfirm, onCancel }) => {
  if (!confirm) return null;
  return (
    <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center z-[200] p-6 font-sans animate-in fade-in duration-200">
      <div className="bg-white rounded-[24px] p-8 w-full max-w-sm shadow-2xl animate-in zoom-in-95 duration-200">
        <div className={`w-14 h-14 rounded-[16px] flex items-center justify-center mx-auto mb-5
          ${confirm.type === 'danger' ? 'bg-rose-50 text-rose-500' : 'bg-orange-50 text-[#f56522]'}`}>
          {confirm.type === 'danger' ? <Trash2 size={24} /> : <AlertCircle size={24} />}
        </div>
        <h3 className="text-[16px] font-black text-slate-900 uppercase tracking-widest text-center mb-2">{confirm.title}</h3>
        <p className="text-[12px] font-bold text-slate-400 text-center leading-relaxed mb-8">{confirm.message}</p>
        <div className="flex gap-3">
          <button onClick={onCancel} className="flex-1 py-3.5 rounded-[14px] font-black text-slate-500 bg-slate-100 hover:bg-slate-200 text-[11px] uppercase tracking-widest transition-all active:scale-95">
            ยกเลิก
          </button>
          <button onClick={onConfirm} className={`flex-1 py-3.5 rounded-[14px] font-black text-white text-[11px] uppercase tracking-widest transition-all active:scale-95
            ${confirm.type === 'danger' ? 'bg-rose-500 hover:bg-rose-600' : 'bg-slate-900 hover:bg-black'}`}>
            {confirm.confirmText || 'ยืนยัน'}
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================
// BarChart (SVG) — ใช้ซ้ำทั้ง admin และ user
// ============================================
export const BarChart = ({ data, height = 160, lang = 'th' }) => {
  const W = 700;
  const H = height;
  const PAD_L = 55; const PAD_B = 26; const PAD_T = 14;
  const chartW = W - PAD_L;
  const chartH = H - PAD_B - PAD_T;
  const maxVal = Math.max(...data.map(d => d.total), 1);
  const barW = Math.max(8, (chartW / data.length) - 6);
  const ticks = [0, 0.5, 1].map(r => ({ val: Math.round(maxVal * r), y: PAD_T + chartH * (1 - r) }));
  const fmt = (v) => v >= 1000000 ? `${(v/1000000).toFixed(1)}M` : v >= 1000 ? `${(v/1000).toFixed(0)}k` : String(v);

  return (
    <div className="overflow-x-auto">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ minWidth: 300, height: H + 20 }}>
        {ticks.map((t, i) => (
          <g key={i}>
            <line x1={PAD_L} y1={t.y} x2={W} y2={t.y} stroke="#f1f5f9" strokeWidth="1" strokeDasharray={i === 0 ? "0" : "4 3"} />
            <text x={PAD_L - 5} y={t.y + 4} textAnchor="end" fontSize="10" fill="#94a3b8" fontFamily="Inter,monospace">{fmt(t.val)}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const barH = maxVal > 0 ? Math.max(3, (d.total / maxVal) * chartH) : 3;
          const x = PAD_L + (chartW / data.length) * i + (chartW / data.length - barW) / 2;
          const y = PAD_T + chartH - barH;
          const isNow = i === data.length - 1;
          return (
            <g key={i} className="group">
              <rect x={PAD_L + (chartW / data.length) * i} y={PAD_T} width={chartW / data.length} height={chartH} fill="transparent" className="cursor-pointer" />
              <rect x={x} y={y} width={barW} height={barH} rx="3" fill={isNow ? '#f56522' : '#e2e8f0'} className="transition-colors group-hover:fill-orange-300" />
              {d.total > 0 && (
                <g className="opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                  <rect x={x + barW/2 - 28} y={y - 26} width={56} height={20} rx="5" fill="#1e293b" />
                  <text x={x + barW/2} y={y - 13} textAnchor="middle" fontSize="9" fill="white" fontFamily="Inter,monospace" fontWeight="700">฿{fmt(d.total)}</text>
                </g>
              )}
              <text x={x + barW/2} y={H - 4} textAnchor="middle" fontSize="9" fill="#94a3b8" fontFamily="Sarabun,sans-serif">{d.label}</text>
            </g>
          );
        })}
        <line x1={PAD_L} y1={PAD_T} x2={PAD_L} y2={PAD_T + chartH} stroke="#e2e8f0" strokeWidth="1" />
      </svg>
    </div>
  );
};
