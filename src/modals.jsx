import React, { useState } from 'react';
import {
  X, Package, CheckCircle2, XCircle, ClipboardList, Send, Loader2,
  Download, Layers, Save, User2, AlertTriangle, UserPlus, ShoppingCart,
  Pencil, Minus, Plus, Truck, Search
} from 'lucide-react';

// ============================================
// Order Detail Modal
//
// Flow:
//   pending  → Admin: "อนุมัติ" → APPROVED + แจ้ง user | "ปฏิเสธ"
//   APPROVED → Admin: แก้ไข/เพิ่ม items → "อนุมัติ & จ่ายของ" → DISPATCHED + แจ้ง user
//   User (pending): "ยกเลิก"
// ============================================
export const OrderDetailModal = ({
  order, onClose,
  onApprove,        // pending → APPROVED
  onReject,         // pending → rejected
  onCancel,         // pending → canceled (user)
  onDispatch,       // APPROVED → DISPATCHED (ส่ง editedItems + note)
  isAdmin, user, departments, products = [], lang
}) => {
  // dispatch edit state (ใช้เฉพาะ APPROVED)
  const [dispatchItems, setDispatchItems] = useState(null); // null = ยังไม่ได้กด edit
  const [productSearch, setProductSearch] = useState('');
  const [dispatchNote, setDispatchNote] = useState('');

  if (!order) return null;

  const baseItems = order.items || (order.productId ? [order] : []);
  const isPending    = order.status === 'pending';
  const isApproved   = order.status === 'APPROVED';
  const isDispatched = order.status === 'DISPATCHED';
  const isDone       = order.status === 'canceled' || order.status === 'rejected'; // DISPATCHED ไม่ใช่ isDone

  const statusBg =
    isPending    ? 'bg-[#f56522]' :
    isApproved   ? 'bg-emerald-500' :
    isDispatched ? 'bg-blue-500' : 'bg-slate-400';

  const statusLabel =
    isPending    ? (lang === 'th' ? 'รออนุมัติ' : 'Pending Approval') :
    isApproved   ? (lang === 'th' ? 'อนุมัติแล้ว — รอจ่ายของ' : 'Approved — Ready to Dispatch') :
    isDispatched ? (lang === 'th' ? 'จ่ายของแล้ว ✓' : 'Dispatched ✓') :
    order.status === 'canceled' ? (lang === 'th' ? 'ยกเลิกแล้ว' : 'Canceled') :
    (lang === 'th' ? 'ปฏิเสธแล้ว' : 'Rejected');

  // ── Dispatch edit helpers ──────────────────
  const startDispatchEdit = () => {
    setDispatchItems(baseItems.map(i => ({ ...i })));
    setDispatchNote('');
    setProductSearch('');
  };

  const changeDispatchQty = (idx, delta) => {
    setDispatchItems(prev => prev.map((item, i) => {
      if (i !== idx) return item;
      const newQty = Math.max(0, (item.quantity || 1) + delta);
      return { ...item, quantity: newQty, totalPrice: (item.price || 0) * newQty };
    }).filter(item => item.quantity > 0));
  };

  const setDispatchQtyDirect = (idx, val) => {
    const q = Math.max(0, parseInt(val) || 0);
    setDispatchItems(prev => {
      const updated = prev.map((item, i) => i === idx ? { ...item, quantity: q, totalPrice: (item.price || 0) * q } : item);
      return updated.filter(item => item.quantity > 0);
    });
  };

  const addProductToDispatch = (product) => {
    setDispatchItems(prev => {
      const existing = prev.findIndex(i => i.productId === product.id);
      if (existing >= 0) {
        return prev.map((item, i) => i === existing
          ? { ...item, quantity: item.quantity + 1, totalPrice: item.price * (item.quantity + 1) }
          : item);
      }
      return [...prev, {
        productId: product.id,
        productName: product.name,
        quantity: 1,
        price: product.price || 0,
        totalPrice: product.price || 0,
        imageUrl: product.imageUrl || '',
      }];
    });
    setProductSearch('');
  };

  const confirmDispatch = () => {
    const items = dispatchItems || baseItems;
    const newTotal = items.reduce((s, i) => s + (i.totalPrice || 0), 0);
    onDispatch({
      ...order,
      items,
      totalPrice: newTotal,
      totalItems: items.reduce((s, i) => s + i.quantity, 0),
      dispatchNote,
    });
  };

  // items แสดง — DISPATCHED/isDone บังคับ read-only ไม่ว่า state จะเป็นอะไร
  const isReadOnly = isDispatched || isDone;
  const displayItems = (!isReadOnly && dispatchItems !== null) ? dispatchItems : baseItems;
  const isEditingDispatch = !isReadOnly && dispatchItems !== null;

  // product search results
  const searchResults = isEditingDispatch && productSearch.length >= 1
    ? (products || []).filter(p =>
        p.name.toLowerCase().includes(productSearch.toLowerCase()) &&
        !dispatchItems?.find(i => i.productId === p.id)
      ).slice(0, 5)
    : [];

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center z-[150] p-0 sm:p-4">
      <div className="bg-white w-full sm:rounded-[28px] sm:max-w-lg shadow-2xl relative sm:my-auto overflow-hidden flex flex-col" style={{ maxHeight: 'min(95vh, 680px)' }}>

        {/* ── Header ── */}
        <div className={`px-6 py-4 flex justify-between items-center shrink-0 ${statusBg}`}>
          <div>
            <p className="text-white/75 text-[11px] font-semibold tracking-wide">{statusLabel}</p>
            <p className="text-white font-black text-[18px] tracking-tight">Order #{order.id.substring(0, 8).toUpperCase()}</p>
          </div>
          <button onClick={onClose} className="p-2 bg-white/20 hover:bg-white/30 rounded-full text-white transition-all"><X size={18} /></button>
        </div>

        {/* ── Scrollable body ── */}
        <div className="flex-1 overflow-y-auto custom-scrollbar">
          <div className="p-5 space-y-4">

            {/* Requester info */}
            <div className="flex gap-3 p-3.5 bg-slate-50 rounded-[14px]">
              <div className="w-10 h-10 rounded-full bg-orange-100 text-[#f56522] flex items-center justify-center font-bold text-sm shrink-0">
                {(order.requesterName || 'U').substring(0, 2).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[14px] font-bold text-slate-800 truncate">{order.requesterName || '-'}</p>
                <p className="text-[12px] text-slate-500">{departments[order.dept]?.name || order.dept}</p>
                {order.projectName && (
                  <p className="text-[11px] font-semibold text-[#f56522] mt-0.5 flex items-center gap-1">
                    📋 {order.projectName}
                  </p>
                )}
              </div>
              <div className="text-right shrink-0">
                <p className="text-[10px] text-slate-400">{lang === 'th' ? 'วันที่' : 'Date'}</p>
                <p className="text-[12px] font-semibold text-slate-700 font-mono">
                  {order.timestamp?.seconds
                    ? new Date(order.timestamp.seconds * 1000).toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-US', { day: 'numeric', month: 'short' })
                    : '-'}
                </p>
              </div>
            </div>

            {/* ── Items section ── */}
            <div>
              <div className="flex justify-between items-center mb-2.5">
                <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest">
                  {lang === 'th' ? 'รายการพัสดุ' : 'Items'}
                  <span className="ml-2 text-[#f56522]">{displayItems.length} {lang === 'th' ? 'รายการ' : 'items'}</span>
                </p>

                {/* Edit button — APPROVED หรือ PENDING (admin แก้ไขได้) */}
                {isAdmin && (isApproved || isPending) && !isEditingDispatch && (
                  <button onClick={startDispatchEdit}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-orange-50 text-[#f56522] hover:bg-orange-100 text-[11px] font-bold transition-all">
                    <Pencil size={12} /> {lang === 'th' ? 'แก้ไขรายการ' : 'Edit Items'}
                  </button>
                )}
                {isAdmin && (isApproved || isPending) && isEditingDispatch && (
                  <button onClick={() => setDispatchItems(null)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-slate-100 text-slate-500 hover:bg-slate-200 text-[11px] font-bold transition-all">
                    <X size={12} /> {lang === 'th' ? 'ยกเลิก' : 'Cancel'}
                  </button>
                )}
              </div>

              {/* Item rows */}
              <div className="space-y-2">
                {displayItems.map((item, idx) => (
                  <div key={idx} className={`flex items-center gap-3 p-3 rounded-[14px] border
                    ${isEditingDispatch ? 'bg-orange-50/30 border-orange-100' : 'bg-slate-50 border-slate-100'}`}>
                    <div className="w-10 h-10 rounded-[10px] bg-white overflow-hidden flex items-center justify-center shrink-0 border border-slate-100">
                      {item.imageUrl ? <img src={item.imageUrl} className="w-full h-full object-cover" /> : <Package size={15} className="text-slate-300" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className={`text-[14px] font-bold leading-snug line-clamp-1
                        ${isDone && !isDispatched ? 'text-slate-400' : 'text-slate-800'}`}>
                        {item.productName}
                      </p>
                      <p className="text-[10px] text-slate-400">฿{(item.price || 0).toLocaleString()} / {lang === 'th' ? 'ชิ้น' : 'pc'}</p>
                    </div>

                    {/* QTY — แสดง stepper เฉพาะ APPROVED + edit mode */}
                    {isEditingDispatch ? (
                      <div className="flex items-center gap-1.5 bg-white border-2 border-[#f56522] px-1.5 py-1 rounded-[10px] shrink-0">
                        <button onClick={() => changeDispatchQty(idx, -1)} className="w-6 h-6 flex items-center justify-center text-rose-400 hover:text-rose-600 active:scale-90 transition-all rounded-full hover:bg-rose-50">
                          <Minus size={13} />
                        </button>
                        <input
                          type="number"
                          value={item.quantity}
                          onChange={e => setDispatchQtyDirect(idx, e.target.value)}
                          className="w-10 text-center text-[15px] font-black font-mono text-slate-800 outline-none bg-transparent"
                        />
                        <button onClick={() => changeDispatchQty(idx, 1)} className="w-6 h-6 flex items-center justify-center text-[#f56522] hover:text-orange-600 active:scale-90 transition-all rounded-full hover:bg-orange-50">
                          <Plus size={13} />
                        </button>
                      </div>
                    ) : (
                      /* read-only qty badge — สีตามสถานะ */
                      <div className={`w-11 h-10 flex items-center justify-center rounded-[10px] font-black text-[20px] font-mono shrink-0
                        ${isDone && !isDispatched ? 'bg-slate-100 text-slate-300'
                          : isDispatched ? 'bg-blue-100 text-blue-600'
                          : isPending ? 'bg-orange-100 text-[#f56522]'
                          : 'bg-[#f56522] text-white'}`}>
                        {item.quantity}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Total qty */}
              <div className="mt-3 flex justify-between items-center px-1">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">{lang === 'th' ? 'รวมทั้งหมด' : 'Total'}</span>
                <span className="text-[16px] font-black font-mono text-slate-700">
                  {displayItems.reduce((s, i) => s + (i.quantity || 0), 0)}
                  <span className="text-[12px] font-bold text-slate-400 ml-1">{lang === 'th' ? 'ชิ้น' : 'pcs'}</span>
                </span>
              </div>

              {/* Add product search — APPROVED + edit mode เท่านั้น */}
              {isEditingDispatch && (
                <div className="mt-4 space-y-2">
                  <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-2">
                    {lang === 'th' ? '+ เพิ่มสินค้าอื่น' : '+ Add More Items'}
                  </p>
                  <div className="relative">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                    <input
                      type="text"
                      value={productSearch}
                      onChange={e => setProductSearch(e.target.value)}
                      placeholder={lang === 'th' ? 'ค้นหาพัสดุ...' : 'Search products...'}
                      className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-[12px] text-[13px] outline-none focus:border-[#f56522] transition-all"
                    />
                    {productSearch && <button onClick={() => setProductSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"><X size={13} /></button>}
                  </div>
                  {searchResults.length > 0 && (
                    <div className="bg-white border border-slate-200 rounded-[14px] shadow-md overflow-hidden">
                      {searchResults.map(p => (
                        <button key={p.id} onClick={() => addProductToDispatch(p)}
                          className="w-full flex items-center gap-3 px-4 py-3 hover:bg-orange-50 transition-all text-left border-b border-slate-50 last:border-0">
                          <div className="w-8 h-8 rounded-lg bg-slate-100 overflow-hidden flex items-center justify-center shrink-0">
                            {p.imageUrl ? <img src={p.imageUrl} className="w-full h-full object-cover" /> : <Package size={12} className="text-slate-400" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-[13px] font-semibold text-slate-800 truncate">{p.name}</p>
                            <p className="text-[10px] text-slate-400">฿{(p.price || 0).toLocaleString()} · เหลือ {p.stock}</p>
                          </div>
                          <Plus size={16} className="text-[#f56522] shrink-0" />
                        </button>
                      ))}
                    </div>
                  )}
                  <textarea
                    value={dispatchNote}
                    onChange={e => setDispatchNote(e.target.value)}
                    rows={2}
                    placeholder={lang === 'th' ? 'หมายเหตุ/เหตุผลที่แก้ไข (ส่งในเมลด้วย)...' : 'Note (will be sent in email)...'}
                    className="w-full bg-slate-50 border border-slate-200 rounded-[12px] px-3 py-2.5 text-[12px] outline-none focus:border-[#f56522] transition-all resize-none"
                  />
                </div>
              )}
            </div>

            {/* Reject reason */}
            {order.status === 'rejected' && order.rejectReason && (
              <div className="flex items-start gap-2 bg-rose-50 rounded-[12px] px-4 py-3">
                <XCircle size={16} className="text-rose-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-[11px] font-semibold text-rose-400 mb-0.5">{lang === 'th' ? 'เหตุผลที่ปฏิเสธ' : 'Reject Reason'}</p>
                  <p className="text-[13px] text-rose-700 font-medium">{order.rejectReason}</p>
                </div>
              </div>
            )}

            {/* Approved by / dispatch note */}
            {order.approvedBy && (
              <div className="flex items-start gap-2 bg-emerald-50 rounded-[12px] px-4 py-3">
                <CheckCircle2 size={16} className="text-emerald-500 shrink-0 mt-0.5" />
                <div>
                  <p className="text-[12px] font-semibold text-emerald-700">
                    {isDispatched ? (lang === 'th' ? 'จ่ายของโดย' : 'Dispatched by') : (lang === 'th' ? 'อนุมัติโดย' : 'Approved by')} {order.approvedBy}
                  </p>
                  {order.dispatchNote && <p className="text-[11px] text-emerald-600 mt-0.5">"{order.dispatchNote}"</p>}
                </div>
              </div>
            )}

          </div>
        </div>

        {/* ── Action buttons (always visible) ── */}
        {/* DISPATCHED = ไม่มีปุ่ม เป็นแค่ประวัติ */}
        {!isDispatched && !isDone && (
          <div className="shrink-0 px-5 pb-6 pt-3 border-t border-slate-100 space-y-2.5 bg-white">

            {/* PENDING + Admin: แก้ไข + อนุมัติ | ปฏิเสธ */}
            {isPending && isAdmin && order.requesterId !== user?.uid && (
              <div className="space-y-2.5">
                <div className="flex gap-2.5">
                <button onClick={() => onApprove({...order, items: dispatchItems || order.items, _editedItems: dispatchItems, dispatchNote})}
                  className="flex-1 py-4 rounded-[14px] font-black text-white bg-emerald-500 hover:bg-emerald-600 text-[13px] transition-all flex items-center justify-center gap-2 active:scale-95 shadow-lg shadow-emerald-100">
                  <CheckCircle2 size={18} /> {lang === 'th' ? 'อนุมัติ' : 'Approve'}
                </button>
                <button onClick={() => onReject(order.id)}
                  className="px-5 py-4 rounded-[14px] font-bold text-rose-500 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-[13px] transition-all flex items-center justify-center gap-2 active:scale-95">
                  <XCircle size={18} /> {lang === 'th' ? 'ปฏิเสธ' : 'Reject'}
                </button>
              </div>
              </div>
            )}

            {/* APPROVED + Admin: แก้ไขรายการ + จ่ายของ */}
            {isApproved && isAdmin && (
              <button onClick={confirmDispatch}
                className="w-full py-4 rounded-[14px] font-black text-white bg-blue-500 hover:bg-blue-600 text-[13px] transition-all flex items-center justify-center gap-2 active:scale-95 shadow-lg shadow-blue-100">
                <Truck size={18} />
                {isEditingDispatch
                  ? (lang === 'th' ? 'ยืนยันและจ่ายของ' : 'Confirm & Dispatch')
                  : (lang === 'th' ? 'จ่ายของ & ปิด Order' : 'Dispatch & Close Order')}
              </button>
            )}

            {/* PENDING + User: ยกเลิก */}
            {isPending && (!isAdmin || order.requesterId === user?.uid) && (
              <button onClick={() => onCancel(order.id)}
                className="w-full py-3.5 rounded-[14px] font-bold text-rose-500 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-[13px] transition-all flex items-center justify-center gap-2 active:scale-95">
                <XCircle size={18} /> {lang === 'th' ? 'ยกเลิกใบเบิก' : 'Cancel Request'}
              </button>
            )}

          </div>
        )}
      </div>
    </div>
  );
};

// ============================================
// Reject Reason Modal
// ============================================
export const RejectModal = ({ rejectModal, rejectReason, setRejectReason, onClose, onConfirm, processing, lang }) => {
  if (!rejectModal.open) return null;
  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center z-[200] p-0 sm:p-6 animate-in fade-in">
      <div className="bg-white rounded-[28px] p-8 w-full max-w-md shadow-2xl">
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-[18px] font-bold text-slate-800 flex items-center gap-2">
            <XCircle size={20} className="text-rose-500" />
            {lang === 'th' ? 'ระบุเหตุผลที่ปฏิเสธ' : 'Reason for Rejection'}
          </h3>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-full text-slate-400"><X size={18} /></button>
        </div>
        <textarea value={rejectReason} onChange={e => setRejectReason(e.target.value)}
          placeholder={lang === 'th' ? 'เช่น งบประมาณไม่เพียงพอ...' : 'e.g. Budget exceeded...'}
          rows={4} className="w-full bg-slate-50 border border-slate-200 rounded-[14px] px-4 py-3 text-[13px] outline-none focus:border-rose-300 transition-all resize-none mb-5" />
        <div className="flex gap-3">
          <button onClick={onClose} className="flex-1 py-3.5 rounded-[14px] font-semibold text-slate-500 bg-slate-100 hover:bg-slate-200 text-[13px] transition-all">
            {lang === 'th' ? 'ยกเลิก' : 'Cancel'}
          </button>
          <button onClick={onConfirm} disabled={processing}
            className="flex-1 py-3.5 rounded-[14px] font-bold text-white bg-rose-500 hover:bg-rose-600 text-[13px] transition-all active:scale-95 flex items-center justify-center gap-2 disabled:opacity-50">
            {processing ? <Loader2 size={16} className="animate-spin" /> : <XCircle size={16} />}
            {lang === 'th' ? 'ยืนยันปฏิเสธ' : 'Confirm Reject'}
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================
// Cart Summary Modal
// ============================================
export const CartSummaryModal = ({ show, cart, products, cartTotalAmount, userData, departments, processing, onClose, onSubmit, t, lang, saleMode, saleData }) => {
  const [projectName, setProjectName] = React.useState('');
  const [error, setError] = React.useState('');

  if (!show) return null;

  const handleSubmit = () => {
    if (saleMode) { onSubmit(projectName); return; }
    if (!projectName.trim()) {
      setError(lang === 'th' ? 'กรุณาระบุเหตุผล/ชื่อโครงการ' : 'Please enter a reason/project name');
      return;
    }
    setError('');
    onSubmit(projectName.trim());
  };

  const CATEGORIES = {
    training: 'อบรม', project: 'โครงการ', roadtrip: 'Road Trip', meeting: 'ประชุม', other: 'อื่นๆ'
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[120] p-6 animate-in fade-in font-sans">
      <div className="bg-white rounded-[24px] p-8 w-full max-w-xl shadow-2xl relative text-slate-800 flex flex-col max-h-[90vh] overflow-hidden">
        <div className="flex justify-between items-center mb-6 shrink-0">
          <h3 className="text-xl font-black uppercase tracking-widest flex items-center gap-3">
            <ClipboardList size={24} className={saleMode ? 'text-blue-500' : 'text-[#f56522]'} />
            {saleMode ? (lang === 'th' ? 'สรุปใบขาย' : 'Sale Summary') : t.summaryTitle}
          </h3>
          <button onClick={onClose} className="p-2.5 hover:bg-slate-50 rounded-xl text-slate-400 transition-all"><X size={24} /></button>
        </div>

        {/* ถ้าเป็น sale mode แสดงข้อมูลสรุปล้วน */}
        {saleMode && saleData ? (
          <div className="shrink-0 mb-4">
            {/* ผู้ซื้อ + ผู้ขาย */}
            <div className="grid grid-cols-2 gap-3 mb-4 pb-4 border-b border-slate-100">
              <div>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">ผู้ซื้อ</p>
                <p className="text-[15px] font-black text-slate-800">{saleData.buyerName}</p>
              </div>
              <div>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">ผู้ขาย</p>
                <p className="text-[15px] font-black text-slate-800">{saleData.soldBy}</p>
              </div>
              <div>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">ประเภท</p>
                <p className="text-[13px] font-bold text-blue-600">{CATEGORIES[saleData.category] || saleData.category}</p>
              </div>
              <div>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">ชื่องาน/โครงการ</p>
                <p className="text-[13px] font-bold text-slate-700">{saleData.eventName}</p>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* เบิกปกติ — แสดงชื่อ + แผนก */}
            <div className="flex gap-6 mb-4 border-b border-slate-100 pb-4 shrink-0">
              <div className="space-y-1">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t.fullname}</p>
                <p className="text-sm font-black uppercase">{userData?.name}</p>
              </div>
              <div className="space-y-1 border-l border-slate-100 pl-6">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t.dept}</p>
                <p className="text-sm font-black text-[#f56522] uppercase">{departments[userData?.dept]?.name || userData?.dept}</p>
              </div>
            </div>
            {/* ช่องกรอกเหตุผล */}
            <div className="mb-4 shrink-0">
              <label className="block text-[11px] font-black text-slate-700 uppercase tracking-widest mb-2 flex items-center gap-1">
                {lang === 'th' ? '📋 เหตุผล / ชื่อโครงการ' : '📋 Reason / Project Name'}
                <span className="text-rose-500 ml-1">*</span>
              </label>
              <input type="text" value={projectName} onChange={e => { setProjectName(e.target.value); setError(''); }}
                placeholder={lang === 'th' ? 'เช่น งาน Road Trip รร.XXX / ประชุมประจำเดือน...' : 'e.g. Road Trip Event / Monthly Meeting...'}
                className={`w-full px-4 py-3 rounded-[12px] border text-[13px] font-semibold outline-none transition-all
                  ${error ? 'border-rose-400 bg-rose-50' : 'border-slate-200 bg-slate-50 focus:border-[#f56522] focus:ring-2 focus:ring-orange-100'}`} />
              {error && <p className="text-[11px] text-rose-500 font-semibold mt-1">{error}</p>}
            </div>
          </>
        )}

        {/* รายการสินค้า */}
        <div className="space-y-2.5 overflow-y-auto custom-scrollbar pr-2 flex-1 min-h-[120px]">
          {Object.keys(cart).map(id => {
            const p = products.find(prod => prod.id === id); if (!p) return null;
            const qty = cart[id];
            return (
              <div key={id} className="flex items-center gap-3 p-3.5 bg-slate-50 rounded-[14px]">
                <div className="w-10 h-10 rounded-[10px] bg-white overflow-hidden flex items-center justify-center border border-slate-200 shrink-0">
                  {p.imageUrl ? <img src={p.imageUrl} className="w-full h-full object-cover" /> : <Package size={14} className="text-slate-300" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-bold text-slate-800 truncate">{p.name}</p>
                  <p className="text-[11px] font-semibold text-slate-400 font-mono">฿{(p.price * qty).toLocaleString()}</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">{lang === 'th' ? 'จำนวน' : 'Qty'}</p>
                  <p className="text-[24px] font-black font-mono text-[#f56522] leading-none">{qty}</p>
                  <p className="text-[10px] font-semibold text-slate-400">{p.unit}</p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex justify-between items-center border-t border-slate-100 mt-4 pt-4 shrink-0">
          <span className="text-[11px] font-black uppercase text-slate-400 tracking-widest">{t.netSummary}</span>
          <span className="text-[15px] font-bold font-mono text-slate-500">฿{cartTotalAmount.toLocaleString()}</span>
        </div>
        <div className="flex gap-4 mt-6 shrink-0">
          <button onClick={onClose} className="flex-1 py-5 rounded-[16px] font-black text-slate-400 bg-slate-50 hover:bg-slate-100 text-[12px] uppercase tracking-widest transition-all">{t.backEdit}</button>
          <button onClick={handleSubmit} disabled={processing} className="flex-[2] bg-slate-900 hover:bg-black disabled:opacity-50 py-5 rounded-[16px] font-black text-white text-[12px] uppercase tracking-widest shadow-xl active:scale-95 transition-all flex items-center justify-center gap-3">
            {processing ? <Loader2 className="animate-spin" size={18} /> : <><Send size={18} /> {t.confirmSubmit}</>}
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================
// POS Item Qty Modal
// ============================================
export const PosItemModal = ({ posItemModal, onClose, onUpdateQty, onSetQty, onConfirm, lang }) => {
  if (!posItemModal.isOpen || !posItemModal.product) return null;
  const p = posItemModal.product;
  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-[110] p-4 animate-in fade-in" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="bg-white w-full max-w-sm rounded-[28px] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
        <div className="relative bg-gradient-to-br from-orange-50 to-slate-50 px-6 pt-7 pb-5 text-center">
          <button onClick={onClose} className="absolute top-4 right-4 p-2 bg-white/80 hover:bg-white rounded-full text-slate-400 shadow-sm"><X size={16} /></button>
          <div className="w-16 h-16 rounded-[16px] overflow-hidden mx-auto mb-3 shadow-md border-2 border-white">
            {p.imageUrl ? <img src={p.imageUrl} className="w-full h-full object-cover" /> : <div className="w-full h-full bg-orange-100 flex items-center justify-center"><Package size={28} className="text-[#f56522]" /></div>}
          </div>
          <h3 className="font-bold text-[16px] text-slate-800 mb-1">{p.name}</h3>
          <div className="flex items-center justify-center gap-2 text-[12px]">
            <span className="font-bold font-mono text-[#f56522]">฿{(p.price || 0).toLocaleString()} / {p.unit}</span>
            <span className="text-slate-300">·</span>
            <span className={`font-semibold ${p.stock < 10 ? 'text-rose-500' : 'text-slate-400'}`}>
              {lang === 'th' ? `เหลือ ${p.stock} ${p.unit}` : `${p.stock} ${p.unit} left`}
            </span>
          </div>
        </div>
        <div className="px-6 pt-5 pb-6">
          <p className="text-center text-[11px] font-semibold text-slate-400 mb-4">{lang === 'th' ? 'จำนวนที่ต้องการเบิก' : 'Quantity'}</p>
          <div className="flex items-center justify-center gap-4 mb-4">
            <button onClick={() => onUpdateQty(-1)} disabled={posItemModal.qty <= 1}
              className="w-11 h-11 shrink-0 flex items-center justify-center bg-slate-100 hover:bg-slate-200 rounded-full text-slate-600 disabled:opacity-30 active:scale-90 text-lg font-bold transition-all">−</button>
            <input type="number" value={posItemModal.qty}
              onChange={(e) => {
                const raw = e.target.value;
                if (raw === '') { onSetQty(''); return; }
                let val = parseInt(raw) || 1;
                if (val < 1) val = 1;
                if (val > p.stock) val = p.stock;
                onSetQty(val);
              }}
              onBlur={(e) => {
                let val = parseInt(e.target.value) || 1;
                if (val < 1) val = 1;
                if (val > p.stock) val = p.stock;
                onSetQty(val);
              }}
              className="w-28 bg-slate-50 border-2 border-slate-200 focus:border-[#f56522] rounded-[14px] py-3 text-center text-[22px] font-bold font-mono text-slate-800 outline-none transition-colors" />
            <button onClick={() => onUpdateQty(1)} disabled={posItemModal.qty >= p.stock}
              className="w-11 h-11 shrink-0 flex items-center justify-center bg-slate-100 hover:bg-slate-200 rounded-full text-slate-600 disabled:opacity-30 active:scale-90 text-lg font-bold transition-all">+</button>
          </div>
          <div className="flex justify-between items-center bg-orange-50 rounded-[14px] px-4 py-3 mb-4">
            <span className="text-[12px] font-semibold text-slate-500">{lang === 'th' ? 'ยอดรวม' : 'Subtotal'}</span>
            <span className="text-[20px] font-bold font-mono text-[#f56522]">฿{((posItemModal.qty || 0) * p.price).toLocaleString()}</span>
          </div>
          <button onClick={onConfirm} className="w-full bg-[#f56522] hover:bg-orange-600 py-4 rounded-[16px] font-bold text-white text-[14px] shadow-lg active:scale-95 transition-all flex items-center justify-center gap-2">
            <ShoppingCart size={18} /> {lang === 'th' ? 'เพิ่มลงตะกร้า' : 'Add to Cart'}
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================
// Add Product Modal
// ============================================
export const AddProductModal = ({ show, onClose, onSave, t, lang }) => {
  if (!show) return null;
  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center z-[100] p-0 sm:p-6 animate-in fade-in">
      <div className="bg-white w-full sm:rounded-[28px] p-6 sm:p-8 sm:max-w-lg shadow-2xl relative text-slate-800 max-h-[92vh] overflow-y-auto custom-scrollbar">
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-[18px] font-bold flex items-center gap-2"><Package className="text-[#f56522]" /> {t.addProductTitle}</h3>
          <button onClick={onClose} className="p-2 hover:bg-slate-50 rounded-xl text-slate-400 transition-all"><X size={22} /></button>
        </div>
        <form onSubmit={onSave} className="space-y-5">
          <div className="space-y-2">
            <label className="block text-[12px] font-semibold text-slate-500">{lang === 'th' ? 'ชื่อพัสดุ' : 'Item Name'} <span className="text-rose-400">*</span></label>
            <input name="name" required placeholder={t.productNamePlaceholder} className="w-full bg-slate-50 border border-slate-200 rounded-[14px] px-4 py-3.5 text-[14px] outline-none focus:border-[#f56522] transition-all text-slate-800" />
          </div>
          <div className="space-y-2">
            <label className="block text-[12px] font-semibold text-slate-500">{lang === 'th' ? 'ลิงก์รูปภาพ (ไม่บังคับ)' : 'Image URL (optional)'}</label>
            <input name="imageUrl" placeholder="https://example.com/image.jpg" className="w-full bg-slate-50 border border-slate-200 rounded-[14px] px-4 py-3.5 text-[14px] outline-none focus:border-[#f56522] transition-all text-slate-800" />
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <label className="block text-[12px] font-semibold text-slate-500">{lang === 'th' ? 'หน่วยนับ' : 'Unit'} <span className="text-rose-400">*</span></label>
              <input name="unit" required placeholder={lang === 'th' ? 'เช่น ชิ้น, รีม' : 'e.g. piece'} className="w-full bg-slate-50 border border-slate-200 rounded-[14px] px-4 py-3.5 text-[14px] outline-none focus:border-[#f56522] transition-all text-slate-800" />
            </div>
            <div className="space-y-2">
              <label className="block text-[12px] font-semibold text-slate-500">{lang === 'th' ? 'ราคา/หน่วย (฿)' : 'Price/unit (฿)'} <span className="text-rose-400">*</span></label>
              <input name="price" type="number" step="0.01" min="0" required placeholder="0.00" className="w-full bg-slate-50 border border-slate-200 rounded-[14px] px-4 py-3.5 text-[14px] font-mono outline-none focus:border-[#f56522] transition-all text-slate-800" />
            </div>
            <div className="space-y-2">
              <label className="block text-[12px] font-semibold text-slate-500">{lang === 'th' ? 'จำนวนเริ่มต้น' : 'Initial Stock'} <span className="text-rose-400">*</span></label>
              <input name="stock" type="number" min="0" defaultValue="0" required className="w-full bg-slate-50 border border-slate-200 rounded-[14px] px-4 py-3.5 text-[14px] font-mono outline-none focus:border-[#f56522] transition-all text-slate-800" />
            </div>
          </div>
          <button type="submit" className="w-full bg-slate-900 hover:bg-[#f56522] py-4 rounded-[16px] font-bold text-white text-[14px] transition-all mt-4 shadow-lg active:scale-95 flex items-center justify-center gap-2">
            <Save size={18} /> {t.saveBtn}
          </button>
        </form>
      </div>
    </div>
  );
};

// ============================================
// Create User Modal
// ============================================
export const CreateUserModal = ({ show, onClose, onSave, processing, t, departments }) => {
  if (!show) return null;
  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-[100] p-6 animate-in fade-in font-sans">
      <div className="bg-white rounded-[32px] p-10 max-w-md w-full shadow-2xl relative text-slate-800 overflow-hidden">
        <div className="flex justify-between items-center mb-8">
          <h3 className="text-lg font-black uppercase tracking-widest flex items-center gap-2"><UserPlus className="text-[#f56522]" size={20} /> {t.registerStaff}</h3>
          <button onClick={onClose} className="p-2.5 hover:bg-slate-50 rounded-xl text-slate-400 transition-all"><X size={24} /></button>
        </div>
        <form onSubmit={onSave} className="space-y-5">
          {/* ชื่อ-นามสกุล */}
          <div className="space-y-2">
            <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest">ชื่อ-นามสกุล *</label>
            <input name="name" required placeholder="Full Name"
              className="w-full bg-slate-50 border border-slate-100 rounded-xl p-4 text-sm font-bold outline-none focus:border-[#f56522] transition-all" />
          </div>
          {/* แผนก */}
          <div className="space-y-2">
            <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest">{t.deptField} *</label>
            <select name="dept" required
              className="w-full bg-slate-50 border border-slate-100 rounded-xl p-4 text-sm font-bold outline-none focus:border-[#f56522] transition-all cursor-pointer">
              <option value="">-- เลือกแผนก --</option>
              {Object.entries(departments || {}).map(([id, d]) => (
                <option key={id} value={id}>{d.name || id}{id === 'pr' ? ' (Admin)' : ''}</option>
              ))}
            </select>
          </div>
          <div className="bg-emerald-50 p-4 rounded-xl border border-emerald-100">
            <p className="text-[11px] font-bold text-emerald-700 leading-relaxed">
              ✅ พนักงาน Login Google แล้วเลือกชื่อตัวเองเพื่อเข้าระบบได้เลย ไม่ต้องมี password
            </p>
          </div>
          <button type="submit" disabled={processing}
            className="w-full bg-slate-900 hover:bg-black disabled:opacity-50 py-4 rounded-xl font-black text-white text-[12px] uppercase tracking-widest transition-all shadow-xl active:scale-95 flex items-center justify-center gap-2">
            {processing ? <Loader2 className="animate-spin" size={16} /> : '+ เพิ่มพนักงาน'}
          </button>
        </form>
      </div>
    </div>
  );
};

// ============================================
// Export Report Modal
// ============================================
export const ExportModal = ({ show, onClose, departments, requests, onExport, lang }) => {
  if (!show) return null;
  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center z-[200] p-0 sm:p-6 animate-in fade-in">
      <div className="bg-white rounded-[28px] p-8 w-full max-w-md shadow-2xl relative">
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-[18px] font-bold text-slate-800 flex items-center gap-2">
            <Download size={20} className="text-[#f56522]" />
            {lang === 'th' ? 'ส่งออกรายงาน CSV' : 'Export CSV Report'}
          </h3>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-full text-slate-400 transition-all"><X size={20} /></button>
        </div>
        <p className="text-[13px] text-slate-500 mb-6">{lang === 'th' ? 'เลือกแผนกที่ต้องการออกรายงาน' : 'Select department to export'}</p>
        <div className="space-y-3 mb-6">
          <button onClick={() => onExport('all')} className="w-full flex items-center justify-between p-4 bg-slate-900 hover:bg-black text-white rounded-[14px] transition-all active:scale-95 group">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-[10px] bg-white/10 flex items-center justify-center"><Layers size={18} /></div>
              <div className="text-left">
                <p className="font-bold text-[14px]">{lang === 'th' ? 'ทุกแผนก' : 'All Departments'}</p>
                <p className="text-[11px] text-white/60">{requests.length} {lang === 'th' ? 'ใบเบิก' : 'orders'}</p>
              </div>
            </div>
            <Download size={16} className="text-white/60 group-hover:text-white" />
          </button>
          {Object.entries(departments).map(([id, d]) => {
            const count = requests.filter(r => r.dept === id).length;
            return (
              <button key={id} onClick={() => onExport(id)} className="w-full flex items-center justify-between p-4 bg-white border border-slate-200 hover:border-[#f56522] hover:bg-orange-50 rounded-[14px] transition-all active:scale-95 group">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-[10px] bg-orange-50 text-[#f56522] flex items-center justify-center font-bold text-sm">{d.name.substring(0,2)}</div>
                  <div className="text-left">
                    <p className="font-bold text-[14px] text-slate-800">{d.name}</p>
                    <p className="text-[11px] text-slate-400">{count} {lang === 'th' ? 'ใบเบิก' : 'orders'}</p>
                  </div>
                </div>
                <Download size={16} className="text-slate-300 group-hover:text-[#f56522]" />
              </button>
            );
          })}
        </div>
        <p className="text-[11px] text-slate-400 text-center">
          {lang === 'th' ? '* แต่ละสินค้าในใบเบิกแสดงแยกบรรทัด' : '* Each item in an order is shown on a separate row'}
        </p>
      </div>
    </div>
  );
};

// ============================================
// Dept Modal
// ============================================
export const DeptModal = ({ show, editDept, onClose, onSave, lang }) => {
  if (!show) return null;
  const { Layers: LayersIcon } = { Layers };
  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center z-[200] p-0 sm:p-6 animate-in fade-in">
      <div className="bg-white rounded-[28px] p-8 w-full max-w-md shadow-2xl">
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-[18px] font-bold text-slate-800 flex items-center gap-2">
            <Layers size={20} className="text-[#f56522]" />
            {editDept ? (lang === 'th' ? 'แก้ไขแผนก' : 'Edit Department') : (lang === 'th' ? 'เพิ่มแผนกใหม่' : 'Add Department')}
          </h3>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-full text-slate-400"><X size={18} /></button>
        </div>
        <form onSubmit={onSave} className="space-y-4">
          {!editDept && (
            <div className="space-y-2">
              <label className="block text-[12px] font-semibold text-slate-500">{lang === 'th' ? 'รหัสแผนก (ID)' : 'Department ID'} <span className="text-rose-400">*</span></label>
              <input name="id" required placeholder="e.g. hr, it, finance" className="w-full bg-slate-50 border border-slate-200 rounded-[14px] px-4 py-3 text-[13px] outline-none focus:border-[#f56522] transition-all" />
              <p className="text-[10px] text-slate-400">{lang === 'th' ? 'ตัวพิมเล็ก ไม่มีช่องว่าง' : 'Lowercase, no spaces'}</p>
            </div>
          )}
          <div className="space-y-2">
            <label className="block text-[12px] font-semibold text-slate-500">{lang === 'th' ? 'ชื่อแผนก' : 'Department Name'} <span className="text-rose-400">*</span></label>
            <input name="name" required defaultValue={editDept?.name || ''} placeholder={lang === 'th' ? 'เช่น ฝ่ายบุคคล' : 'e.g. Human Resources'} className="w-full bg-slate-50 border border-slate-200 rounded-[14px] px-4 py-3 text-[13px] outline-none focus:border-[#f56522] transition-all" />
          </div>

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 py-3.5 rounded-[14px] font-semibold text-slate-500 bg-slate-100 hover:bg-slate-200 text-[13px] transition-all">
              {lang === 'th' ? 'ยกเลิก' : 'Cancel'}
            </button>
            <button type="submit" className="flex-1 py-3.5 rounded-[14px] font-bold text-white bg-slate-900 hover:bg-[#f56522] text-[13px] transition-all active:scale-95 flex items-center justify-center gap-2">
              <Save size={16} /> {lang === 'th' ? 'บันทึก' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};