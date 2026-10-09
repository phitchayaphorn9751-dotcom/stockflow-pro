import React, { useState } from 'react';
import {
  X, Package, CheckCircle2, XCircle, ClipboardList, Send, Loader2,
  Download, Layers, Save, User2, UserPlus, ShoppingCart, Upload,
  Pencil, Minus, Plus, Truck, Search, ChevronDown, RefreshCw, PlusCircle, Mail
} from 'lucide-react';
import { compressImageFile, dataUrlKB, itemImage, productImage, getReturnableLines, roundMoney } from './utils';
import { PERMISSIONS, ROLES } from './permissions';
import { getPaymentMethods, hasPaymentImage } from './config';

const CATEGORIES = [
  { id: 'training', th: 'อบรม',     en: 'Training' },
  { id: 'project',  th: 'โครงการ',  en: 'Project' },
  { id: 'roadtrip', th: 'Road Trip', en: 'Road Trip' },
  { id: 'meeting',  th: 'ประชุม',   en: 'Meeting' },
  { id: 'other',    th: 'อื่นๆ',    en: 'Other' },
];

const ProjectAutocomplete = ({ value, onChange, suggestions, placeholder, hasError }) => {
  const [show, setShow] = React.useState(false);
  const filtered = React.useMemo(() =>
    suggestions.filter(s => s && s.toLowerCase().includes(value.toLowerCase()) && s !== value),
    [suggestions, value]
  );
  return (
    <div className="relative">
      <input type="text" value={value}
        onChange={e => { onChange(e.target.value); setShow(true); }}
        onFocus={() => setShow(true)}
        onBlur={() => setTimeout(() => setShow(false), 150)}
        placeholder={placeholder}
        className={`w-full px-4 py-3 border rounded-[12px] text-[13px] font-semibold outline-none transition-all
          ${hasError ? 'border-rose-400 bg-rose-50' : 'border-slate-200 bg-slate-50 focus:border-[#f56522]'}`}
      />
      {show && filtered.length > 0 && (
        <div className="absolute z-50 left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded-[12px] shadow-lg overflow-hidden max-h-44 overflow-y-auto">
          {filtered.slice(0, 8).map((s, i) => (
            <button key={i} type="button" onMouseDown={() => { onChange(s); setShow(false); }}
              className="w-full text-left px-4 py-2.5 text-[13px] font-semibold text-slate-700 hover:bg-orange-50 hover:text-[#f56522] transition-colors flex items-center gap-2">
              <span className="text-slate-300 text-[10px]">📋</span> {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

// ============================================
// Order Detail Modal
// รองรับ: rejected → user แก้ไขและ resubmit
// ============================================
export const OrderDetailModal = ({
  order, onClose,
  onApprove, onReject, onCancel, onDispatch,
  onResubmit,   // (orderId, editedItems) → resubmit rejected order
  onDelete,     // (order) → ลบใบเบิกถาวรทุกสถานะ + คืนสต๊อก
  onReturn,     // (order) → เปิดหน้าคืน/เปลี่ยนสินค้า (ใบที่จ่ายของแล้ว)
  onUpdateInfo, // (order, form) → Promise<boolean> บันทึกวันที่/ชื่อ/แผนก/โครงการ/ประเภท/หมายเหตุ ของใบ (ทุกสถานะ)
  fiscalHelper, // { yearOf(date) → ปีงบ, isClosed(year) → bool } ไว้เตือนตอนแก้วันที่ข้ามปีงบ
  isAdmin, user, departments, products = [], lang
}) => {
const [dispatchItems, setDispatchItems] = useState(null);
const [productSearch, setProductSearch] = useState('');
const [dispatchNote, setDispatchNote] = useState('');
const [isEditing, setIsEditing] = useState(false);
const [editItems, setEditItems] = useState(null);
const [userProductSearch, setUserProductSearch] = useState('');

// ➕ เพิ่มส่วนนี้
const [isEditingInfo, setIsEditingInfo] = useState(false);
const [savingInfo, setSavingInfo] = useState(false);
const [headerForm, setHeaderForm] = useState({
  dateStr: '',
  requesterName: '',
  projectName: '',
  dept: '',
  category: '',
  note: '',
});

React.useEffect(() => {
  if (order) {
    let dStr = '';
    if (order.timestamp?.seconds) {
      const d = new Date(order.timestamp.seconds * 1000);
      const pad = (n) => String(n).padStart(2, '0');
      dStr = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    }
    setHeaderForm({
      dateStr: dStr,
      requesterName: order.requesterName || '',
      projectName: order.projectName || '',
      dept: order.dept || '',
      category: order.category || '',
      note: order.note || '',
    });
    setIsEditingInfo(false);
  }
}, [order]);

  if (!order) return null;

  const baseItems = order.items || (order.productId ? [order] : []);
  const isPending    = order.status === 'pending';
  const isApproved   = order.status === 'APPROVED';
  const isDispatched = order.status === 'DISPATCHED';
  const isRejected   = order.status === 'rejected';
  const isCanceled   = order.status === 'canceled';
  const isDone       = isCanceled || isRejected;

  const canUserResubmit = isRejected && !isAdmin && order.requesterId === user?.uid;

  // แก้ข้อมูลใบเบิก (วันที่/ชื่อ/แผนก/โครงการ/ประเภท/หมายเหตุ) — แอดมินแก้ได้ทุกสถานะ รวมใบที่จ่ายของแล้ว
  // เพราะ "ใบนี้นับงบปีไหน" ตัดสินจากวันที่ของใบ · เจ้าของใบแก้ได้เฉพาะใบที่ยังรออนุมัติ/ถูกปฏิเสธ
  const canEditInfo = !!onUpdateInfo && (isAdmin || (order.requesterId === user?.uid && (isPending || isRejected)));
  const infoDirty = isEditingInfo && (
    headerForm.dateStr !== (order.timestamp?.seconds ? (() => {
      const d = new Date(order.timestamp.seconds * 1000); const pad = (n) => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    })() : '') ||
    headerForm.requesterName !== (order.requesterName || '') ||
    headerForm.projectName !== (order.projectName || '') ||
    headerForm.dept !== (order.dept || '') ||
    headerForm.category !== (order.category || '') ||
    headerForm.note !== (order.note || '')
  );

  // เตือนเมื่อแก้วันที่แล้วใบนี้ย้ายข้ามปีงบ
  const oldFY = fiscalHelper && order.timestamp?.seconds ? fiscalHelper.yearOf(new Date(order.timestamp.seconds * 1000)) : null;
  const newDateObj = headerForm.dateStr ? new Date(headerForm.dateStr) : null;
  const newFY = fiscalHelper && newDateObj && !isNaN(newDateObj.getTime()) ? fiscalHelper.yearOf(newDateObj) : null;
  const fyMoves = !!(oldFY && newFY && oldFY !== newFY);
  const countsBudget = isPending || isApproved || isDispatched;
  const fyBlocked = isEditingInfo && countsBudget && fiscalHelper && (
    (fyMoves && (fiscalHelper.isClosed(oldFY) || fiscalHelper.isClosed(newFY))) ||
    (headerForm.dept !== (order.dept || '') && oldFY && fiscalHelper.isClosed(oldFY))
  );

  const saveInfo = async () => {
    if (!onUpdateInfo || savingInfo) return;
    setSavingInfo(true);
    try {
      const ok = await onUpdateInfo(order, headerForm);
      if (ok) setIsEditingInfo(false);
    } finally { setSavingInfo(false); }
  };
  const cancelInfo = () => {
    setIsEditingInfo(false);
    if (order) {
      let dStr = '';
      if (order.timestamp?.seconds) {
        const d = new Date(order.timestamp.seconds * 1000); const pad = (n) => String(n).padStart(2, '0');
        dStr = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
      }
      setHeaderForm({ dateStr: dStr, requesterName: order.requesterName || '', projectName: order.projectName || '', dept: order.dept || '', category: order.category || '', note: order.note || '' });
    }
  };

  const statusBg =
    isPending    ? 'bg-[#f56522]' :
    isApproved   ? 'bg-emerald-500' :
    isDispatched ? 'bg-blue-500' :
    isRejected   ? 'bg-rose-500' : 'bg-slate-400';

  const statusLabel =
    isPending    ? (lang === 'th' ? 'รออนุมัติ' : 'Pending Approval') :
    isApproved   ? (lang === 'th' ? 'อนุมัติแล้ว — รอจ่ายของ' : 'Approved — Ready to Dispatch') :
    isDispatched ? (lang === 'th' ? 'จ่ายของแล้ว ✓' : 'Dispatched ✓') :
    isRejected   ? (lang === 'th' ? 'ถูกปฏิเสธ' : 'Rejected') :
    (lang === 'th' ? 'ยกเลิกแล้ว' : 'Canceled');

  // ── dispatch edit helpers (admin) ──
  const startDispatchEdit = () => { setDispatchItems(baseItems.map(i => ({ ...i }))); setDispatchNote(''); setProductSearch(''); };

  const changeDispatchQty = (idx, delta) => {
    setDispatchItems(prev => prev.map((item, i) => {
      if (i !== idx) return item;
      const newQty = Math.max(0, (item.quantity || 1) + delta);
      return { ...item, quantity: newQty, totalPrice: (item.price || 0) * newQty };
    }).filter(item => item.quantity > 0));
  };

  const setDispatchQtyDirect = (idx, val) => {
    const q = Math.max(0, parseInt(val) || 0);
    setDispatchItems(prev => prev.map((item, i) => i === idx
      ? { ...item, quantity: q, totalPrice: (item.price || 0) * q } : item
    ).filter(item => item.quantity > 0));
  };

  const addProductToDispatch = (product) => {
    setDispatchItems(prev => {
      const existing = prev.findIndex(i => i.productId === product.id);
      if (existing >= 0) {
        return prev.map((item, i) => i === existing
          ? { ...item, quantity: item.quantity + 1, totalPrice: item.price * (item.quantity + 1) } : item);
      }
      return [...prev, { productId: product.id, productName: product.name, quantity: 1, price: (product.priceRequisition ?? product.price ?? 0), totalPrice: (product.priceRequisition ?? product.price ?? 0), imageUrl: product.imageUrl || '' }];
    });
    setProductSearch('');
  };

const confirmDispatch = () => {
  const items = dispatchItems || baseItems;
  // แปลงวันที่กลับเป็น Timestamp หรือ Date object
  const newTimestamp = headerForm.dateStr 
    ? { seconds: Math.floor(new Date(headerForm.dateStr).getTime() / 1000) } 
    : order.timestamp;

  onDispatch({ 
    ...order, 
    requesterName: headerForm.requesterName,
    projectName: headerForm.projectName,
    timestamp: newTimestamp,
    items, 
    totalPrice: items.reduce((s, i) => s + (i.totalPrice || 0), 0), 
    totalItems: items.reduce((s, i) => s + i.quantity, 0), 
    dispatchNote 
  });
};

  // ── user edit rejected order ──
  const startUserEdit = () => setEditItems(baseItems.map(i => ({ ...i })));
  const cancelUserEdit = () => setEditItems(null);

  const changeEditQty = (idx, delta) => {
    setEditItems(prev => prev.map((item, i) => {
      if (i !== idx) return item;
      const newQty = Math.max(0, (item.quantity || 1) + delta);
      return { ...item, quantity: newQty, totalPrice: (item.price || 0) * newQty };
    }).filter(item => item.quantity > 0));
  };

const confirmResubmit = () => {
  const items = editItems || baseItems;
  if (items.length === 0) return;

  const newTimestamp = headerForm.dateStr 
    ? { seconds: Math.floor(new Date(headerForm.dateStr).getTime() / 1000) } 
    : order.timestamp;

  onResubmit(order.id, items, {
    requesterName: headerForm.requesterName,
    projectName: headerForm.projectName,
    timestamp: newTimestamp
  });
};

  const isReadOnly = isDispatched || isDone && !isRejected;
  const isAdminEditing = !isReadOnly && dispatchItems !== null;

  const displayItems = isAdminEditing ? dispatchItems
    : (editItems !== null ? editItems : baseItems);

  const searchResults = isAdminEditing && productSearch.length >= 1
    ? (products || []).filter(p => p.name.toLowerCase().includes(productSearch.toLowerCase()) && !dispatchItems?.find(i => i.productId === p.id)).slice(0, 5)
    : [];

  // product search สำหรับ user edit (rejected)
  const userSearchResults = editItems !== null && canUserResubmit && userProductSearch.length >= 1
    ? (products || []).filter(p =>
        p.name.toLowerCase().includes(userProductSearch.toLowerCase()) &&
        !editItems?.find(i => i.productId === p.id) &&
        p.stock > 0
      ).slice(0, 5)
    : [];

  const addProductToUserEdit = (product) => {
    setEditItems(prev => {
      const existing = prev.findIndex(i => i.productId === product.id);
      if (existing >= 0) {
        return prev.map((item, i) => i === existing
          ? { ...item, quantity: item.quantity + 1, totalPrice: item.price * (item.quantity + 1) } : item);
      }
      return [...prev, { productId: product.id, productName: product.name, quantity: 1, price: (product.priceRequisition ?? product.price ?? 0), totalPrice: (product.priceRequisition ?? product.price ?? 0), imageUrl: product.imageUrl || '' }];
    });
    setUserProductSearch('');
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center z-[150] p-0 sm:p-4">
      <div className="bg-white w-full sm:rounded-[28px] sm:max-w-lg shadow-2xl relative sm:my-auto overflow-hidden flex flex-col" style={{ maxHeight: 'min(95vh, 700px)' }}>

{/* Header */}
<div className={`px-6 py-3 flex justify-between items-center shrink-0 ${statusBg}`}>
  <div className="flex-1">
    <p className="text-white/75 text-[11px] font-semibold tracking-wide">{statusLabel}</p>
    {isEditingInfo ? (
      <input
        type="datetime-local"
        value={headerForm.dateStr}
        onChange={(e) => setHeaderForm({ ...headerForm, dateStr: e.target.value })}
        className="mt-1 px-2 py-1 rounded bg-white/20 text-white font-bold text-[13px] outline-none border border-white/40 focus:bg-white/30"
      />
    ) : (
      <p className="text-white font-black text-[15px] tracking-tight">
        {order.timestamp?.seconds
          ? new Date(order.timestamp.seconds * 1000).toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' })
          : '-'}
        {order.timestamp?.seconds
          ? '  ' + new Date(order.timestamp.seconds * 1000).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) + ' น.'
          : ''}
      </p>
    )}
  </div>
  <div className="flex items-center gap-2">
    {canEditInfo && (
      <button
        onClick={() => (isEditingInfo ? cancelInfo() : setIsEditingInfo(true))}
        className="px-2.5 py-1 bg-white/20 hover:bg-white/30 rounded-lg text-white text-[12px] font-bold transition-all flex items-center gap-1"
      >
        <Pencil size={12} /> {isEditingInfo ? (lang === 'th' ? 'ยกเลิกการแก้' : 'Cancel') : (lang === 'th' ? 'แก้ไขข้อมูล' : 'Edit info')}
      </button>
    )}
    
    {/* ปุ่มปิด Modal */}
    <button onClick={onClose} className="p-2 bg-white/20 hover:bg-white/30 rounded-full text-white transition-all">
      <X size={18} />
    </button>
  </div>
</div>

<div className="flex-1 overflow-y-auto custom-scrollbar">
  <div className="p-5 space-y-4">

    {/* Requester info */}
    <div className="flex gap-3 p-3.5 bg-slate-50 rounded-[14px]">
      <div className="w-10 h-10 rounded-full bg-orange-100 text-[#f56522] flex items-center justify-center font-bold text-sm shrink-0">
        {(headerForm.requesterName || 'U').substring(0, 2).toUpperCase()}
      </div>
      <div className="flex-1 min-w-0 space-y-1.5">
        {isEditingInfo ? (
          <>
            <div>
              <label className="text-[10px] text-slate-400 font-bold uppercase">ชื่อผู้เบิก</label>
              <input
                type="text"
                value={headerForm.requesterName}
                onChange={(e) => setHeaderForm({ ...headerForm, requesterName: e.target.value })}
                className="w-full px-2 py-1 bg-white border border-slate-200 rounded-lg text-[13px] font-bold text-slate-800 outline-none focus:border-[#f56522]"
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-400 font-bold uppercase">ชื่อโครงการ/รายละเอียด</label>
              <input
                type="text"
                value={headerForm.projectName}
                onChange={(e) => setHeaderForm({ ...headerForm, projectName: e.target.value })}
                placeholder="ระบุชื่อโครงการ..."
                className="w-full px-2 py-1 bg-white border border-slate-200 rounded-lg text-[12px] font-semibold text-[#f56522] outline-none focus:border-[#f56522]"
              />
            </div>
          </>
        ) : (
          <>
            <p className="text-[14px] font-bold text-slate-800 truncate">{headerForm.requesterName || '-'}</p>
            <p className="text-[12px] text-slate-500">{departments[order.dept]?.name || order.dept}</p>
            {headerForm.projectName && <p className="text-[11px] font-semibold text-[#f56522] mt-0.5 flex items-center gap-1">📋 {headerForm.projectName}</p>}
          </>
        )}
        {order.orderedByAdmin && <p className="text-[10px] text-slate-500 font-semibold mt-0.5">เบิกแทนโดย {order.orderedByAdmin}</p>}
      </div>
    </div>

    {/* แผงแก้ไขข้อมูลใบเบิก */}
    {isEditingInfo && (
      <div className="bg-amber-50/70 border border-amber-200 rounded-[14px] p-3.5 space-y-3">
        <p className="text-[11px] font-black text-amber-700 uppercase tracking-widest flex items-center gap-1.5"><Pencil size={12} /> {lang === 'th' ? 'แก้ไขข้อมูลใบเบิก' : 'Edit order info'}</p>
        <p className="text-[11px] text-slate-500 leading-relaxed">
          {lang === 'th' ? 'วันที่ด้านบนคือวันที่ที่ใช้นับงบ — ใบนี้จะนับในปีงบตามวันที่ที่ตั้ง · ชื่อ/โครงการแก้ในช่องด้านบนได้เลย' : 'The date above decides which fiscal year this order counts toward.'}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {isAdmin && (
            <div>
              <label className="text-[10px] text-slate-400 font-bold uppercase">{lang === 'th' ? 'แผนก' : 'Department'}</label>
              <div className="relative">
                <select value={headerForm.dept} onChange={(e) => setHeaderForm({ ...headerForm, dept: e.target.value })}
                  className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-[13px] font-bold text-slate-800 outline-none focus:border-[#f56522] appearance-none cursor-pointer pr-7">
                  {Object.entries(departments || {}).map(([id, d]) => <option key={id} value={id}>{d.name || id}</option>)}
                </select>
                <ChevronDown size={13} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              </div>
            </div>
          )}
          <div>
            <label className="text-[10px] text-slate-400 font-bold uppercase">{lang === 'th' ? 'ประเภท' : 'Category'}</label>
            <div className="relative">
              <select value={headerForm.category} onChange={(e) => setHeaderForm({ ...headerForm, category: e.target.value })}
                className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-[13px] font-bold text-slate-800 outline-none focus:border-[#f56522] appearance-none cursor-pointer pr-7">
                <option value="">{lang === 'th' ? '— ไม่ระบุ —' : '— none —'}</option>
                {CATEGORIES.map(c => <option key={c.id} value={c.id}>{lang === 'th' ? c.th : c.en}</option>)}
              </select>
              <ChevronDown size={13} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            </div>
          </div>
          <div className={isAdmin ? 'sm:col-span-2' : ''}>
            <label className="text-[10px] text-slate-400 font-bold uppercase">{lang === 'th' ? 'หมายเหตุ' : 'Note'}</label>
            <input type="text" value={headerForm.note} onChange={(e) => setHeaderForm({ ...headerForm, note: e.target.value })}
              className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-[13px] font-semibold text-slate-800 outline-none focus:border-[#f56522]" />
          </div>
        </div>

        {fyMoves && countsBudget && (
          <p className={`text-[11px] font-bold rounded-[10px] px-3 py-2 ${fyBlocked ? 'bg-rose-50 border border-rose-200 text-rose-600' : 'bg-white border border-amber-200 text-amber-700'}`}>
            {fyBlocked
              ? `🔒 ปีงบ ${fiscalHelper.isClosed(newFY) ? newFY : oldFY} ปิดรอบอยู่ — เปิดสวิตช์ปีนั้นที่ ตั้งค่า → วงจรปีงบ ก่อนจึงย้ายได้`
              : `⚠ วันที่ใหม่อยู่ปีงบ ${newFY} (เดิมปีงบ ${oldFY}) — ยอดของใบนี้จะย้ายไปนับในปีงบ ${newFY}`}
          </p>
        )}
        {!fyMoves && fyBlocked && (
          <p className="text-[11px] font-bold rounded-[10px] px-3 py-2 bg-rose-50 border border-rose-200 text-rose-600">
            🔒 ปีงบ {oldFY} ปิดรอบอยู่ — เปิดสวิตช์ปีนั้นก่อนจึงย้ายแผนกได้
          </p>
        )}

        <div className="flex gap-2.5 pt-1">
          <button type="button" onClick={cancelInfo} disabled={savingInfo}
            className="flex-1 py-2.5 rounded-[12px] font-bold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 text-[13px] transition-all">
            {lang === 'th' ? 'ยกเลิก' : 'Cancel'}
          </button>
          <button type="button" onClick={saveInfo} disabled={savingInfo || !infoDirty || fyBlocked}
            className="flex-[2] py-2.5 rounded-[12px] font-black text-white bg-[#f56522] hover:bg-orange-600 disabled:opacity-40 text-[13px] transition-all flex items-center justify-center gap-2 active:scale-95">
            {savingInfo ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} {lang === 'th' ? 'บันทึกข้อมูล' : 'Save'}
          </button>
        </div>
      </div>
    )}

    {/* ประวัติการแก้ไขข้อมูลใบ */}
    {!isEditingInfo && (order.editLog || []).length > 0 && (() => {
      const last = order.editLog[order.editLog.length - 1];
      return (
        <div className="text-[11px] text-slate-500 bg-slate-50 border border-slate-100 rounded-[12px] px-3 py-2">
          <p className="font-bold text-slate-600">✏️ {lang === 'th' ? 'แก้ไขข้อมูลล่าสุด' : 'Last edited'} · {new Date(last.atMs).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' })} · {last.by}{(order.editLog || []).length > 1 ? ` (${order.editLog.length} ครั้ง)` : ''}</p>
          {Object.entries(last.changes || {}).map(([k, v]) => (
            <p key={k}>{k}: <span className="line-through text-slate-400">{v.from || '—'}</span> → <span className="font-semibold text-slate-700">{v.to || '—'}</span></p>
          ))}
        </div>
      );
    })()}
            {/* Items */}
            <div>
              <div className="flex justify-between items-center mb-2.5">
                <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest">
                  {lang === 'th' ? 'รายการพัสดุ' : 'Items'} <span className="ml-2 text-[#f56522]">{displayItems.length} {lang === 'th' ? 'รายการ' : 'items'}</span>
                </p>
                {/* admin edit button */}
                {isAdmin && (isApproved || isPending) && !isAdminEditing && (
                  <button onClick={startDispatchEdit} className="flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-orange-50 text-[#f56522] hover:bg-orange-100 text-[11px] font-bold transition-all">
                    <Pencil size={12} /> {lang === 'th' ? 'แก้ไขรายการ' : 'Edit Items'}
                  </button>
                )}
                {isAdmin && (isApproved || isPending) && isAdminEditing && (
                  <button onClick={() => setDispatchItems(null)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-slate-100 text-slate-500 hover:bg-slate-200 text-[11px] font-bold">
                    <X size={12} /> {lang === 'th' ? 'ยกเลิก' : 'Cancel'}
                  </button>
                )}
                {/* user edit rejected */}
                {canUserResubmit && editItems === null && (
                  <button onClick={startUserEdit} className="flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-rose-50 text-rose-500 hover:bg-rose-100 text-[11px] font-bold transition-all">
                    <Pencil size={12} /> {lang === 'th' ? 'แก้ไขรายการ' : 'Edit Items'}
                  </button>
                )}
                {canUserResubmit && editItems !== null && (
                  <button onClick={cancelUserEdit} className="flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-slate-100 text-slate-500 hover:bg-slate-200 text-[11px] font-bold">
                    <X size={12} /> {lang === 'th' ? 'ยกเลิก' : 'Cancel'}
                  </button>
                )}
              </div>

              <div className="space-y-2">
                {displayItems.map((item, idx) => {
                  const isUserEditMode = editItems !== null && canUserResubmit;
                  const isAdminEditMode = isAdminEditing;
                  const editMode = isAdminEditMode || isUserEditMode;
                  return (
                    <div key={idx} className={`flex items-center gap-3 p-3 rounded-[14px] border
                      ${editMode ? 'bg-orange-50/30 border-orange-100' : 'bg-slate-50 border-slate-100'}`}>
                      <div className="w-10 h-10 rounded-[10px] bg-white overflow-hidden flex items-center justify-center shrink-0 border border-slate-100">
                        {itemImage(item, products) ? <img src={itemImage(item, products)} className="w-full h-full object-cover" /> : <Package size={15} className="text-slate-300" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={`text-[14px] font-bold leading-snug line-clamp-1 ${isDone && !isRejected ? 'text-slate-400' : 'text-slate-800'}`}>{item.productName}</p>
                        <p className="text-[10px] text-slate-400">฿{(item.price || 0).toLocaleString()} / {lang === 'th' ? 'ชิ้น' : 'pc'}</p>
                      </div>
                      {editMode ? (
                        <div className="flex items-center gap-1.5 bg-white border-2 border-[#f56522] px-1.5 py-1 rounded-[10px] shrink-0">
                          <button onClick={() => isAdminEditMode ? changeDispatchQty(idx, -1) : changeEditQty(idx, -1)}
                            className="w-6 h-6 flex items-center justify-center text-rose-400 hover:text-rose-600 active:scale-90 rounded-full hover:bg-rose-50"><Minus size={13} /></button>
                          <input type="number" value={item.quantity}
                            onChange={e => isAdminEditMode ? setDispatchQtyDirect(idx, e.target.value) : setEditItems(prev => prev.map((it, i) => i === idx ? { ...it, quantity: parseInt(e.target.value) || 0, totalPrice: (it.price || 0) * (parseInt(e.target.value) || 0) } : it).filter(it => it.quantity > 0))}
                            className="w-10 text-center text-[15px] font-black font-mono text-slate-800 outline-none bg-transparent" />
                          <button onClick={() => isAdminEditMode ? changeDispatchQty(idx, 1) : changeEditQty(idx, 1)}
                            className="w-6 h-6 flex items-center justify-center text-[#f56522] hover:text-orange-600 active:scale-90 rounded-full hover:bg-orange-50"><Plus size={13} /></button>
                        </div>
                      ) : (
                        <div className={`w-11 h-10 flex items-center justify-center rounded-[10px] font-black text-[20px] font-mono shrink-0
                          ${isDone && !isRejected ? 'bg-slate-100 text-slate-300' : isDispatched ? 'bg-blue-100 text-blue-600' : isRejected ? 'bg-rose-100 text-rose-500' : isPending ? 'bg-orange-100 text-[#f56522]' : 'bg-[#f56522] text-white'}`}>
                          {item.quantity}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="mt-3 flex justify-between items-center px-1">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">{lang === 'th' ? 'รวมทั้งหมด' : 'Total'}</span>
                <span className="text-[16px] font-black font-mono text-slate-700">
                  {displayItems.reduce((s, i) => s + (i.quantity || 0), 0)} <span className="text-[12px] font-bold text-slate-400 ml-1">{lang === 'th' ? 'ชิ้น' : 'pcs'}</span>
                </span>
              </div>

              {/* Admin: add product */}
              {isAdminEditing && (
                <div className="mt-4 space-y-2">
                  <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-2">{lang === 'th' ? '+ เพิ่มสินค้าอื่น' : '+ Add More Items'}</p>
                  <div className="relative">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                    <input type="text" value={productSearch} onChange={e => setProductSearch(e.target.value)}
                      placeholder={lang === 'th' ? 'ค้นหาพัสดุ...' : 'Search products...'}
                      className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-[12px] text-[13px] outline-none focus:border-[#f56522]" />
                    {productSearch && <button onClick={() => setProductSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"><X size={13} /></button>}
                  </div>
                  {searchResults.length > 0 && (
                    <div className="bg-white border border-slate-200 rounded-[14px] shadow-md overflow-hidden">
                      {searchResults.map(p => (
                        <button key={p.id} onClick={() => addProductToDispatch(p)} className="w-full flex items-center gap-3 px-4 py-3 hover:bg-orange-50 transition-all text-left border-b border-slate-50 last:border-0">
                          <div className="w-8 h-8 rounded-lg bg-slate-100 overflow-hidden flex items-center justify-center shrink-0">
                            {productImage(p) ? <img src={productImage(p)} className="w-full h-full object-cover" /> : <Package size={12} className="text-slate-400" />}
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
                  <textarea value={dispatchNote} onChange={e => setDispatchNote(e.target.value)} rows={2}
                    placeholder={lang === 'th' ? 'หมายเหตุ/เหตุผลที่แก้ไข...' : 'Note / reason for edit...'}
                    className="w-full bg-slate-50 border border-slate-200 rounded-[12px] px-3 py-2.5 text-[12px] outline-none focus:border-[#f56522] resize-none" />
                </div>
              )}

              {/* User: เพิ่มสินค้าตอน edit rejected */}
              {editItems !== null && canUserResubmit && (
                <div className="mt-4 space-y-2">
                  <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-2">{lang === 'th' ? '+ เพิ่มสินค้าอื่น' : '+ Add More Items'}</p>
                  <div className="relative">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                    <input type="text" value={userProductSearch} onChange={e => setUserProductSearch(e.target.value)}
                      placeholder={lang === 'th' ? 'ค้นหาพัสดุ...' : 'Search products...'}
                      className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-rose-200 rounded-[12px] text-[13px] outline-none focus:border-rose-400" />
                    {userProductSearch && <button onClick={() => setUserProductSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"><X size={13} /></button>}
                  </div>
                  {userSearchResults.length > 0 && (
                    <div className="bg-white border border-slate-200 rounded-[14px] shadow-md overflow-hidden">
                      {userSearchResults.map(p => (
                        <button key={p.id} onClick={() => addProductToUserEdit(p)} className="w-full flex items-center gap-3 px-4 py-3 hover:bg-rose-50 transition-all text-left border-b border-slate-50 last:border-0">
                          <div className="w-8 h-8 rounded-lg bg-slate-100 overflow-hidden flex items-center justify-center shrink-0">
                            {productImage(p) ? <img src={productImage(p)} className="w-full h-full object-cover" /> : <Package size={12} className="text-slate-400" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-[13px] font-semibold text-slate-800 truncate">{p.name}</p>
                            <p className="text-[10px] text-slate-400">฿{(p.price || 0).toLocaleString()} · เหลือ {p.stock}</p>
                          </div>
                          <Plus size={16} className="text-rose-400 shrink-0" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Reject reason */}
            {isRejected && order.rejectReason && (
              <div className="flex items-start gap-2 bg-rose-50 rounded-[12px] px-4 py-3">
                <XCircle size={16} className="text-rose-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-[11px] font-semibold text-rose-400 mb-0.5">{lang === 'th' ? 'เหตุผลที่ปฏิเสธ' : 'Reject Reason'}</p>
                  <p className="text-[13px] text-rose-700 font-medium">{order.rejectReason}</p>
                  {canUserResubmit && (
                    <p className="text-[11px] text-slate-500 mt-1.5">{lang === 'th' ? '💡 คุณสามารถแก้ไขรายการแล้วส่งใบเบิกใหม่ได้' : '💡 You can edit items and resubmit.'}</p>
                  )}
                </div>
              </div>
            )}

            {/* ประวัติการคืน/เปลี่ยนสินค้า */}
            {isDispatched && (order.returnLog || []).length > 0 && (
              <div className="bg-amber-50 border border-amber-200 rounded-[14px] px-4 py-3 space-y-2.5">
                <p className="text-[11px] font-black text-amber-700 uppercase tracking-widest flex items-center gap-1.5">
                  <RefreshCw size={12} /> {lang === 'th' ? 'ประวัติการคืน/เปลี่ยนสินค้า' : 'Returns & exchanges'}
                </p>
                {(order.returnLog || []).map((e, i) => (
                  <div key={i} className="bg-white/70 rounded-[10px] px-3 py-2 text-[12px] space-y-0.5">
                    <p className="font-black text-slate-700">
                      {e.type === 'exchange' ? (lang === 'th' ? 'เปลี่ยนสินค้า' : 'Exchange') : (lang === 'th' ? 'คืนสินค้า' : 'Return')}
                      <span className="font-semibold text-slate-400"> · {new Date(e.atMs).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' })} · {e.by}</span>
                    </p>
                    <p className="text-slate-600">↩ {(e.returned || []).map(x => `${x.productName} ×${x.quantity}`).join(', ')}
                      {e.condition === 'damaged' && <span className="text-rose-500 font-bold"> ({lang === 'th' ? 'ชำรุด/เสีย' : 'damaged'})</span>}
                    </p>
                    {(e.taken || []).length > 0 && (
                      <p className="text-slate-600">➜ {(e.taken || []).map(x => `${x.productName} ×${x.quantity}`).join(', ')}</p>
                    )}
                    {e.reason && <p className="text-slate-400">“{e.reason}”</p>}
                    <p className={`font-black font-mono ${e.adjustment > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                      {e.adjustment > 0 ? '+' : e.adjustment < 0 ? '−' : ''}฿{Math.abs(e.adjustment || 0).toLocaleString()}
                      <span className="font-semibold text-slate-400"> {e.adjustment > 0 ? (lang === 'th' ? 'ใช้งบเพิ่ม' : 'extra budget') : e.adjustment < 0 ? (lang === 'th' ? 'คืนงบ' : 'budget credit') : ''}</span>
                    </p>
                  </div>
                ))}
                <p className="text-[12px] font-black text-slate-700 pt-1 border-t border-amber-200">
                  {lang === 'th' ? 'ยอดสุทธิหลังคืน/เปลี่ยน' : 'Net total'}: ฿{((order.totalPrice || 0) + (order.returnAdjustment || 0)).toLocaleString()}
                  <span className="font-semibold text-slate-400"> ({lang === 'th' ? 'เดิม' : 'was'} ฿{(order.totalPrice || 0).toLocaleString()})</span>
                </p>
              </div>
            )}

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

        {/* Action buttons */}
        <div className="shrink-0 px-5 pb-6 pt-3 border-t border-slate-100 space-y-2.5 bg-white">
          {isEditingInfo && (
            <p className="text-[11px] font-bold text-amber-600 text-center">
              {lang === 'th' ? '✏️ กำลังแก้ไขข้อมูล — กด "บันทึกข้อมูล" หรือ "ยกเลิก" ก่อนทำรายการอื่น' : 'Save or cancel your edits first'}
            </p>
          )}
          <div className={`space-y-2.5 ${isEditingInfo ? 'pointer-events-none opacity-40' : ''}`}>
          {/* Admin: approve/reject pending */}
          {isPending && isAdmin && (
            <div className="flex gap-2.5">
              <button onClick={() => onApprove({ ...order, items: dispatchItems || order.items, _editedItems: dispatchItems, dispatchNote })}
                className="flex-1 py-4 rounded-[14px] font-black text-white bg-emerald-500 hover:bg-emerald-600 text-[13px] transition-all flex items-center justify-center gap-2 active:scale-95 shadow-lg shadow-emerald-100">
                <CheckCircle2 size={18} /> {lang === 'th' ? 'อนุมัติ' : 'Approve'}
              </button>
              {/* ปฏิเสธ — แสดงเฉพาะใบคนอื่น ไม่ใช่ใบตัวเอง */}
              {order.requesterId !== user?.uid && (
                <button onClick={() => onReject(order.id)}
                  className="px-5 py-4 rounded-[14px] font-bold text-rose-500 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-[13px] transition-all flex items-center justify-center gap-2 active:scale-95">
                  <XCircle size={18} /> {lang === 'th' ? 'ปฏิเสธ' : 'Reject'}
                </button>
              )}
            </div>
          )}
          {/* Admin: dispatch approved */}
          {isApproved && isAdmin && (
            <button onClick={confirmDispatch}
              className="w-full py-4 rounded-[14px] font-black text-white bg-blue-500 hover:bg-blue-600 text-[13px] transition-all flex items-center justify-center gap-2 active:scale-95 shadow-lg shadow-blue-100">
              <Truck size={18} />
              {isAdminEditing ? (lang === 'th' ? 'ยืนยันและจ่ายของ' : 'Confirm & Dispatch') : (lang === 'th' ? 'จ่ายของ & ปิด Order' : 'Dispatch & Close Order')}
            </button>
          )}
          {/* Admin: ยกเลิกใบที่อนุมัติไปแล้ว (คืนของที่จองไว้) — เดิมอนุมัติผิดแล้วแก้ไม่ได้เลย */}
          {isApproved && isAdmin && (
            <button onClick={() => onCancel(order.id)}
              className="w-full py-3.5 rounded-[14px] font-bold text-rose-500 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-[13px] transition-all flex items-center justify-center gap-2 active:scale-95">
              <XCircle size={18} /> {lang === 'th' ? 'ยกเลิกใบเบิกนี้ (คืนสต๊อก)' : 'Cancel & Return Stock'}
            </button>
          )}
          {/* ยกเลิกใบเบิกตัวเอง — ทั้ง user ปกติและ PR */}
          {isPending && order.requesterId === user?.uid && (
            <button onClick={() => onCancel(order.id)}
              className="w-full py-3.5 rounded-[14px] font-bold text-rose-500 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-[13px] transition-all flex items-center justify-center gap-2 active:scale-95">
              <XCircle size={18} /> {lang === 'th' ? 'ยกเลิกใบเบิกของฉัน' : 'Cancel My Request'}
            </button>
          )}
          {/* User: resubmit rejected */}
          {canUserResubmit && editItems !== null && (
            <button onClick={confirmResubmit} disabled={editItems.length === 0}
              className="w-full py-4 rounded-[14px] font-black text-white bg-[#f56522] hover:bg-orange-600 text-[13px] transition-all flex items-center justify-center gap-2 active:scale-95 disabled:opacity-40">
              <RefreshCw size={18} /> {lang === 'th' ? 'ส่งใบเบิกใหม่อีกครั้ง' : 'Resubmit Request'}
            </button>
          )}
          {/* User: start editing if not yet editing */}
          {canUserResubmit && editItems === null && (
            <button onClick={startUserEdit}
              className="w-full py-3.5 rounded-[14px] font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-[13px] transition-all flex items-center justify-center gap-2 active:scale-95">
              <RefreshCw size={17} /> {lang === 'th' ? 'แก้ไขและส่งใหม่' : 'Edit & Resubmit'}
            </button>
          )}
          {/* Admin: คืน/เปลี่ยนสินค้า — เฉพาะใบที่จ่ายของแล้ว */}
          {isDispatched && isAdmin && onReturn && (
            <button onClick={() => onReturn(order)}
              className="w-full py-3.5 rounded-[14px] font-black text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 text-[13px] transition-all flex items-center justify-center gap-2 active:scale-95">
              <RefreshCw size={17} /> {lang === 'th' ? 'คืน / เปลี่ยนสินค้า' : 'Return / Exchange'}
            </button>
          )}
          {/* Admin: ลบใบเบิกถาวร — ทุกสถานะรวม DISPATCHED · คืนสต๊อกอัตโนมัติ */}
          {isAdmin && onDelete && (
            <button onClick={() => onDelete(order)}
              className="w-full py-3 rounded-[14px] font-bold text-slate-400 bg-white hover:bg-rose-50 hover:text-rose-500 border border-slate-200 hover:border-rose-200 text-[12px] transition-all flex items-center justify-center gap-2">
              <XCircle size={15} /> {lang === 'th' ? 'ลบใบเบิกถาวร (คืนสต๊อก)' : 'Delete permanently (return stock)'}
            </button>
          )}
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================
// ReturnExchangeModal — คืน / เปลี่ยนสินค้าหลังจ่ายของแล้ว
// เครดิต/ส่วนต่างลงปีงบของใบเดิม · สภาพดี → กลับเข้าคลัง · ชำรุด → ไม่เข้าคลัง (ตัดทิ้ง)
// ============================================
const reqPriceOf = (p) => Number(p?.priceRequisition ?? p?.price ?? 0);

export const ReturnExchangeModal = ({ order, products = [], departments = {}, budgetInfo, processing, onClose, onSubmit, lang }) => {
  const [retQty, setRetQty] = React.useState({});     // {productId: จำนวนที่คืน}
  const [condition, setCondition] = React.useState('good');
  const [takeQty, setTakeQty] = React.useState({});   // {productId: จำนวนที่เปลี่ยนให้}
  const [search, setSearch] = React.useState('');
  const [reason, setReason] = React.useState('');

  React.useEffect(() => {
    setRetQty({}); setCondition('good'); setTakeQty({}); setSearch(''); setReason('');
  }, [order?.id]);

  if (!order) return null;

  const lines = getReturnableLines(order);
  const retTotal = roundMoney(lines.reduce((s, l) => s + (retQty[l.productId] || 0) * l.unitPrice, 0));
  const retCount = lines.reduce((s, l) => s + (retQty[l.productId] || 0), 0);

  // จำนวนที่เปลี่ยนให้ได้สูงสุด = สต๊อกปัจจุบัน (+ ที่คืนเข้าคลังถ้าเป็นสินค้าเดียวกันและสภาพดี)
  const maxTake = (p) => (p.stock || 0) + (condition === 'good' ? (retQty[p.id] || 0) : 0);
  const takeIds = Object.keys(takeQty);
  const takeProducts = takeIds.map(id => products.find(p => p.id === id)).filter(Boolean);
  const takeTotal = roundMoney(takeProducts.reduce((s, p) => s + reqPriceOf(p) * (takeQty[p.id] || 0), 0));
  const takeCount = takeProducts.reduce((s, p) => s + (takeQty[p.id] || 0), 0);

  const adjustment = roundMoney(takeTotal - retTotal);
  const remainingAfter = budgetInfo ? budgetInfo.remaining - adjustment : null;
  const overBudget = budgetInfo && budgetInfo.quota > 0 && adjustment > 0 && remainingAfter < 0;
  const closed = !!budgetInfo?.yearClosed;
  const overTake = takeProducts.some(p => (takeQty[p.id] || 0) > maxTake(p));

  const q = search.trim().toLowerCase();
  const results = q
    ? products.filter(p => p.active !== false && (p.stock || 0) > 0 && !takeQty[p.id] && (p.name || '').toLowerCase().includes(q)).slice(0, 6)
    : [];

  const setRet = (pid, v, max) => setRetQty(prev => ({ ...prev, [pid]: Math.max(0, Math.min(max, v)) }));
  const canSubmit = !processing && !closed && retCount > 0 && !overTake;

  const submit = () => {
    onSubmit({
      order,
      condition,
      reason,
      returnLines: lines.filter(l => (retQty[l.productId] || 0) > 0).map(l => ({ productId: l.productId, quantity: retQty[l.productId] })),
      takeLines: takeProducts.filter(p => (takeQty[p.id] || 0) > 0).map(p => ({ productId: p.id, quantity: takeQty[p.id] })),
    });
  };

  const stepBtn = 'w-8 h-8 rounded-full bg-white border border-slate-200 hover:bg-slate-50 flex items-center justify-center text-slate-600 active:scale-95 disabled:opacity-30';

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center z-[130] sm:p-4 animate-in fade-in"
      onClick={e => { if (e.target === e.currentTarget && !processing) onClose(); }}>
      <div className="bg-white rounded-t-[28px] sm:rounded-[28px] w-full max-w-lg shadow-2xl flex flex-col max-h-[94vh]">

        {/* Header */}
        <div className="flex items-center gap-3 px-6 pt-6 pb-4 shrink-0 border-b border-slate-100">
          <div className="w-11 h-11 rounded-[14px] bg-amber-50 text-amber-600 flex items-center justify-center shrink-0"><RefreshCw size={21} /></div>
          <div className="flex-1 min-w-0">
            <h3 className="text-[17px] font-black text-slate-900 leading-tight">{lang === 'th' ? 'คืน / เปลี่ยนสินค้า' : 'Return / Exchange'}</h3>
            <p className="text-[12px] text-slate-400 font-semibold mt-0.5 truncate">
              {order.requesterName || '—'} · {departments[order.dept]?.name || order.dept}
            </p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-full text-slate-400"><X size={20} /></button>
        </div>

        <div className="overflow-y-auto custom-scrollbar flex-1 px-6 py-5 space-y-5">

          {closed && (
            <div className="bg-rose-50 border border-rose-200 rounded-[14px] px-4 py-3 text-[12px] font-bold text-rose-600">
              🔒 {lang === 'th'
                ? `ปีงบ ${budgetInfo.yearKey} ปิดรอบอยู่ — เปิดสวิตช์ปีนี้ที่ ตั้งค่า → วงจรปีงบ ก่อนจึงจะคืน/เปลี่ยนได้`
                : `Fiscal year ${budgetInfo.yearKey} is closed. Reopen it in settings first.`}
            </div>
          )}

          {/* 1. สินค้าที่คืน */}
          <div>
            <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-2">1 · {lang === 'th' ? 'สินค้าที่คืน' : 'Items to return'}</p>
            <div className="border border-slate-100 rounded-[16px] divide-y divide-slate-100 overflow-hidden">
              {lines.map(l => {
                const v = retQty[l.productId] || 0;
                const done = l.maxQty === 0;
                return (
                  <div key={l.productId} className={`flex items-center gap-3 px-3.5 py-3 ${done ? 'opacity-50' : ''}`}>
                    <div className="flex-1 min-w-0">
                      <p className="text-[14px] font-bold text-slate-800 truncate">{l.productName}</p>
                      <p className="text-[11px] font-semibold text-slate-400 mt-0.5">
                        {lang === 'th' ? 'เบิกไป' : 'Taken'} {l.totalQty}
                        {l.returnedQty > 0 && ` · ${lang === 'th' ? 'คืนแล้ว' : 'returned'} ${l.returnedQty}`}
                        {' · '}{done ? (lang === 'th' ? 'คืนครบแล้ว' : 'all returned') : `${lang === 'th' ? 'คืนได้' : 'max'} ${l.maxQty} ${l.unit}`}
                        {' · ฿'}{l.unitPrice.toLocaleString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button disabled={done || v <= 0} onClick={() => setRet(l.productId, v - 1, l.maxQty)} className={stepBtn}><Minus size={14} /></button>
                      <input type="number" min="0" max={l.maxQty} value={v} disabled={done}
                        onChange={e => setRet(l.productId, parseInt(e.target.value) || 0, l.maxQty)}
                        className="w-12 text-center text-[16px] font-black font-mono bg-transparent outline-none border-b-2 border-slate-200 focus:border-[#f56522]" />
                      <button disabled={done || v >= l.maxQty} onClick={() => setRet(l.productId, v + 1, l.maxQty)} className={stepBtn}><Plus size={14} /></button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 2. สภาพสินค้าที่คืน */}
          <div>
            <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-2">2 · {lang === 'th' ? 'สภาพสินค้าที่คืน' : 'Condition'}</p>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'good', th: 'สภาพดี', hint: 'กลับเข้าคลัง', en: 'Good', hintEn: 'Back to stock' },
                { id: 'damaged', th: 'ชำรุด/เสีย', hint: 'ไม่เข้าคลัง (ตัดทิ้ง)', en: 'Damaged', hintEn: 'Written off' },
              ].map(c => (
                <button key={c.id} type="button" onClick={() => setCondition(c.id)}
                  className={`text-left px-3.5 py-2.5 rounded-[12px] border transition-all ${condition === c.id
                    ? (c.id === 'good' ? 'bg-emerald-50 border-emerald-400 ring-2 ring-emerald-100' : 'bg-rose-50 border-rose-400 ring-2 ring-rose-100')
                    : 'bg-white border-slate-200 hover:border-slate-300'}`}>
                  <p className="text-[13px] font-black text-slate-800">{lang === 'th' ? c.th : c.en}</p>
                  <p className="text-[11px] font-semibold text-slate-400">{lang === 'th' ? c.hint : c.hintEn}</p>
                </button>
              ))}
            </div>
          </div>

          {/* 3. เปลี่ยนเป็นสินค้า */}
          <div>
            <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-2">
              3 · {lang === 'th' ? 'เปลี่ยนเป็นสินค้า' : 'Exchange for'} <span className="normal-case font-semibold text-slate-300">({lang === 'th' ? 'ไม่เปลี่ยนก็ข้ามได้' : 'optional'})</span>
            </p>
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input value={search} onChange={e => setSearch(e.target.value)}
                placeholder={lang === 'th' ? 'ค้นหาสินค้าที่จะเปลี่ยนให้...' : 'Search products...'}
                className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-[12px] text-[13px] outline-none focus:border-[#f56522]" />
            </div>
            {results.length > 0 && (
              <div className="mt-2 bg-white border border-slate-200 rounded-[14px] shadow-md overflow-hidden">
                {results.map(p => (
                  <button key={p.id} onClick={() => { setTakeQty(prev => ({ ...prev, [p.id]: 1 })); setSearch(''); }}
                    className="w-full flex items-center gap-3 px-3.5 py-2.5 hover:bg-orange-50 transition-all text-left border-b border-slate-50 last:border-0">
                    <div className="w-9 h-9 rounded-lg bg-slate-100 overflow-hidden flex items-center justify-center shrink-0">
                      {productImage(p) ? <img src={productImage(p)} alt={p.name} className="w-full h-full object-cover" /> : <Package size={13} className="text-slate-400" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-semibold text-slate-800 truncate">{p.name}</p>
                      <p className="text-[11px] text-slate-400">฿{reqPriceOf(p).toLocaleString()} · {lang === 'th' ? 'เหลือ' : 'left'} {p.stock} {p.unit}</p>
                    </div>
                    <Plus size={16} className="text-[#f56522] shrink-0" />
                  </button>
                ))}
              </div>
            )}
            {takeProducts.length > 0 && (
              <div className="mt-2 border border-slate-100 rounded-[16px] divide-y divide-slate-100 overflow-hidden">
                {takeProducts.map(p => {
                  const v = takeQty[p.id] || 0; const mx = maxTake(p);
                  return (
                    <div key={p.id} className="flex items-center gap-3 px-3.5 py-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-[14px] font-bold text-slate-800 truncate">{p.name}</p>
                        <p className={`text-[11px] font-semibold mt-0.5 ${v > mx ? 'text-rose-500' : 'text-slate-400'}`}>
                          ฿{reqPriceOf(p).toLocaleString()} × {v} · {lang === 'th' ? 'เหลือ' : 'left'} {mx} {p.unit}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button disabled={v <= 1} onClick={() => setTakeQty(prev => ({ ...prev, [p.id]: v - 1 }))} className={stepBtn}><Minus size={14} /></button>
                        <input type="number" min="1" value={v}
                          onChange={e => setTakeQty(prev => ({ ...prev, [p.id]: Math.max(1, parseInt(e.target.value) || 1) }))}
                          className="w-12 text-center text-[16px] font-black font-mono bg-transparent outline-none border-b-2 border-slate-200 focus:border-[#f56522]" />
                        <button disabled={v >= mx} onClick={() => setTakeQty(prev => ({ ...prev, [p.id]: v + 1 }))} className={stepBtn}><Plus size={14} /></button>
                        <button onClick={() => setTakeQty(prev => { const n = { ...prev }; delete n[p.id]; return n; })}
                          className="p-1.5 rounded-lg text-slate-300 hover:text-rose-500 hover:bg-rose-50 ml-1"><X size={15} /></button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 4. เหตุผล */}
          <div>
            <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-2">4 · {lang === 'th' ? 'เหตุผล (ถ้ามี)' : 'Reason (optional)'}</p>
            <input value={reason} onChange={e => setReason(e.target.value)}
              placeholder={lang === 'th' ? 'เช่น สั่งผิดรุ่น / สินค้าชำรุด' : 'e.g. wrong item / defective'}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-[12px] text-[13px] font-semibold outline-none focus:border-[#f56522]" />
          </div>
        </div>

        {/* Footer: สรุป + ปุ่ม */}
        <div className="px-6 pb-6 pt-4 shrink-0 border-t border-slate-100 bg-white rounded-b-[28px] space-y-3">
          <div className="space-y-1 text-[13px]">
            <div className="flex justify-between"><span className="font-semibold text-slate-500">{lang === 'th' ? 'เครดิตสินค้าที่คืน' : 'Return credit'} ({retCount})</span>
              <span className="font-black font-mono text-emerald-600">−฿{retTotal.toLocaleString()}</span></div>
            <div className="flex justify-between"><span className="font-semibold text-slate-500">{lang === 'th' ? 'สินค้าที่เปลี่ยนให้' : 'New items'} ({takeCount})</span>
              <span className="font-black font-mono text-slate-700">+฿{takeTotal.toLocaleString()}</span></div>
            <div className="flex justify-between items-baseline pt-1.5 border-t border-slate-100">
              <span className="font-black text-slate-700">{adjustment > 0 ? (lang === 'th' ? 'แผนกใช้งบเพิ่ม' : 'Extra budget') : (lang === 'th' ? 'คืนงบให้แผนก' : 'Budget credit')}</span>
              <span className={`text-[22px] font-black font-mono leading-none ${adjustment > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                {adjustment > 0 ? '+' : adjustment < 0 ? '−' : ''}฿{Math.abs(adjustment).toLocaleString()}
              </span>
            </div>
            {budgetInfo && budgetInfo.quota > 0 && (
              <p className={`text-[11px] font-semibold ${overBudget ? 'text-amber-600' : 'text-slate-400'}`}>
                {lang === 'th' ? `ลงปีงบ ${budgetInfo.yearKey} · งบแผนกคงเหลือหลังทำรายการ ` : `FY ${budgetInfo.yearKey} · remaining after `}
                <span className="font-mono font-black">฿{remainingAfter.toLocaleString()}</span>
                {overBudget && (lang === 'th' ? ' · ⚠ เกินงบ (ยังบันทึกได้)' : ' · over budget')}
              </p>
            )}
            {overTake && <p className="text-[11px] font-bold text-rose-500">{lang === 'th' ? 'จำนวนที่เปลี่ยนให้เกินสต๊อก' : 'Exchange quantity exceeds stock'}</p>}
          </div>
          <div className="flex gap-3">
            <button onClick={onClose} disabled={processing}
              className="flex-1 py-3.5 rounded-[14px] font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 text-[14px] transition-all">
              {lang === 'th' ? 'ยกเลิก' : 'Cancel'}
            </button>
            <button onClick={submit} disabled={!canSubmit}
              className="flex-[2] py-3.5 rounded-[14px] font-black text-white bg-[#f56522] hover:bg-orange-600 disabled:opacity-40 text-[14px] shadow-lg shadow-orange-200 active:scale-95 transition-all flex items-center justify-center gap-2">
              {processing ? <Loader2 className="animate-spin" size={18} /> : <RefreshCw size={17} />}
              {takeCount > 0 ? (lang === 'th' ? 'ยืนยันคืน + เปลี่ยน' : 'Confirm exchange') : (lang === 'th' ? 'ยืนยันการคืน' : 'Confirm return')}
            </button>
          </div>
        </div>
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
          <h3 className="text-[18px] font-bold text-slate-800 flex items-center gap-2"><XCircle size={20} className="text-rose-500" />{lang === 'th' ? 'ระบุเหตุผลที่ปฏิเสธ' : 'Reason for Rejection'}</h3>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-full text-slate-400"><X size={18} /></button>
        </div>
        <textarea value={rejectReason} onChange={e => setRejectReason(e.target.value)}
          placeholder={lang === 'th' ? 'เช่น งบประมาณไม่เพียงพอ...' : 'e.g. Budget exceeded...'}
          rows={4} className="w-full bg-slate-50 border border-slate-200 rounded-[14px] px-4 py-3 text-[13px] outline-none focus:border-rose-300 transition-all resize-none mb-5" />
        <div className="flex gap-3">
          <button onClick={onClose} className="flex-1 py-3.5 rounded-[14px] font-semibold text-slate-500 bg-slate-100 hover:bg-slate-200 text-[13px]">{lang === 'th' ? 'ยกเลิก' : 'Cancel'}</button>
          <button onClick={onConfirm} disabled={processing}
            className="flex-1 py-3.5 rounded-[14px] font-bold text-white bg-rose-500 hover:bg-rose-600 text-[13px] active:scale-95 flex items-center justify-center gap-2 disabled:opacity-50">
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
// self / non-admin → ชื่อ+แผนก + หมายเหตุ (ไม่บังคับ)
// admin self / sale → category + projectName บังคับ
// proxy → ชื่อผู้รับ + หมายเหตุ
// ============================================
export const CartSummaryModal = ({
  show, cart, products, cartTotalAmount,
  userData, departments, processing,
  onClose, onSubmit, t, lang,
  isProxy, proxyUser, proxyNote,
  isSale, isAdmin, customSalePrices,
  projectSuggestions, allUsers, appSettings,
}) => {
  const [category, setCategory] = React.useState('');
  const [projectName, setProjectName] = React.useState('');
  const [buyerName, setBuyerName] = React.useState('');
  const [note, setNote] = React.useState('');
  const [discountPercent, setDiscountPercent] = React.useState(0); // ส่วนลดใบขาย: 0 หรือ 10 (%)
  const [errors, setErrors] = React.useState({});

  // วันที่เบิก — default วันนี้ แก้ได้ · ชื่อคนเบิก+แผนก — พิมพ์ได้อิสระ มีไกด์ไลน์จากรายชื่อในระบบ
  const todayStr = () => {
    const d = new Date();
    const pad = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  };
  const [requestDate, setRequestDate] = React.useState(todayStr());
  const [requesterName, setRequesterName] = React.useState('');
  const [requesterDept, setRequesterDept] = React.useState('');
    // auto-fill ชื่อ+แผนกเริ่มต้นตอนเปิด modal ใหม่แต่ละครั้ง (ตาม self/proxy)
  React.useEffect(() => {
    if (!show) return;
    setRequestDate(todayStr());
    setDiscountPercent(0);
    if (isProxy) {
      setRequesterName(proxyUser?.name || '');
      setRequesterDept(proxyUser?.dept || '');
    } else {
      setRequesterName(userData?.name || '');
      setRequesterDept(userData?.dept || '');
    }
  }, [show, isProxy, proxyUser, userData]);

  // รายชื่อไกด์ไลน์จากระบบ — ใช้ตอนพิมพ์ชื่อคนเบิก (พิมพ์อิสระได้ ไม่บังคับเลือก)
  const nameSuggestions = React.useMemo(() =>
    [...new Set((allUsers || []).map(u => u.name).filter(Boolean))].sort(),
    [allUsers]
  );
  const payMethods = React.useMemo(() => getPaymentMethods(appSettings), [appSettings]);
  const filteredSuggestions = React.useMemo(() => [...new Set(projectSuggestions || [])].sort(), [projectSuggestions]);

  // reset เฉพาะตอน submit สำเร็จ ไม่ reset ตอนปิด modal
  const handleClose = () => { onClose(); };

  // ซ่อน modal โดยไม่ unmount (ป้องกัน state หาย)
  if (!show) return (
    <div style={{display:'none'}} aria-hidden="true"/>
  );

  // admin self หรือ sale → บังคับ category+project
  // non-admin self → แค่ note ไม่บังคับ
  const requireProject = isAdmin && !isProxy;
  const isSelf = !isProxy && !isSale;

  // ราคาขาย(ที่อาจแก้) ต่อ item
  const _salePriceS = (p) => {
    const c = customSalePrices && customSalePrices[p.id];
    return (c != null && c !== '') ? Number(c) : (p.priceSale ?? p.price ?? 0);
  };
  const _lineP = (p, qty) => (isSale ? _salePriceS(p) : (p.priceRequisition ?? p.price ?? 0)) * qty;
  const subTotal = isSale
    ? Object.keys(cart).reduce((sum, id) => { const p = products.find(pr => pr.id === id); return sum + (p ? _salePriceS(p) * cart[id] : 0); }, 0)
    : cartTotalAmount;
  // ส่วนลดคิดจากยอดรวมทั้งใบ ปัดเป็นทศนิยม 2 ตำแหน่ง
  const discountAmount = isSale && discountPercent > 0 ? Math.round(subTotal * discountPercent) / 100 : 0;
  const summaryTotal = subTotal - discountAmount;

  const handleSubmit = () => {
    const newErrors = {};
    if (isSale && !buyerName.trim()) newErrors.buyerName = lang === 'th' ? 'กรุณาระบุชื่อผู้ซื้อ' : 'Enter buyer name';
    if (requireProject) {
      if (!category) newErrors.category = lang === 'th' ? 'กรุณาเลือกประเภท' : 'Select category';
      if (!projectName.trim()) newErrors.projectName = lang === 'th' ? 'กรุณาระบุชื่อโครงการ' : 'Enter project name';
    }
    if (!isSale) {
      if (!requestDate) newErrors.requestDate = lang === 'th' ? 'กรุณาเลือกวันที่เบิก' : 'Select requisition date';
    }
    if (isProxy && !isSale) {
      if (!requesterName.trim()) newErrors.requesterName = lang === 'th' ? 'กรุณาระบุชื่อผู้เบิก' : 'Enter requester name';
      if (!requesterDept) newErrors.requesterDept = lang === 'th' ? 'กรุณาเลือกแผนก' : 'Select department';
    }
    if (Object.keys(newErrors).length > 0) { setErrors(newErrors); return; }
    setErrors({});
    // เบิกให้ตัวเอง → ใช้ชื่อ+แผนกของผู้ login เสมอ (ไม่ให้แก้)
    onSubmit({
      projectName: projectName.trim() || note.trim(), category, buyerName: buyerName.trim(), note: note.trim(),
      requestDate,
      requesterName: isSelf ? (userData?.name || '') : requesterName.trim(),
      requesterDept: isSelf ? (userData?.dept || '') : requesterDept,
      discountPercent: isSale ? discountPercent : 0,
    });
    // reset หลัง submit
    setCategory(''); setProjectName(''); setBuyerName(''); setNote(''); setErrors({});
    setRequestDate(todayStr()); setRequesterName(''); setRequesterDept(''); setDiscountPercent(0);
  };

  const labelCls = 'text-[11px] font-bold text-slate-500 block mb-1.5';
  const inputCls = (err) => `w-full px-3.5 py-2.5 border rounded-[12px] text-[14px] font-semibold outline-none transition-all ${err ? 'border-rose-400 bg-rose-50' : 'border-slate-200 bg-white focus:border-[#f56522] focus:ring-2 focus:ring-[#f56522]/15'}`;
  const accent = isSale ? 'text-blue-500 bg-blue-50' : 'text-[#f56522] bg-orange-50';
  const itemCount = Object.values(cart).reduce((sum, q) => sum + q, 0);
  const selfDeptName = departments[userData?.dept]?.name || userData?.dept || '—';

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center z-[120] sm:p-4 animate-in fade-in font-sans">
      <div className="bg-white rounded-t-[28px] sm:rounded-[28px] w-full max-w-lg shadow-2xl flex flex-col max-h-[94vh]">

        {/* Header */}
        <div className="flex items-center gap-3 px-6 pt-6 pb-4 shrink-0 border-b border-slate-100">
          <div className={`w-11 h-11 rounded-[14px] flex items-center justify-center shrink-0 ${accent}`}>
            <ClipboardList size={22} />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-[17px] font-black text-slate-900 leading-tight">
              {isSale ? (lang === 'th' ? 'สรุปใบขาย' : 'Sale Summary')
                : isProxy ? (lang === 'th' ? 'สรุปใบเบิกแทน' : 'On-behalf Requisition')
                : (lang === 'th' ? 'สรุปใบเบิกพัสดุ' : 'Requisition Summary')}
            </h3>
            <p className="text-[12px] text-slate-400 font-semibold mt-0.5">
              {Object.keys(cart).length} {lang === 'th' ? 'รายการ' : 'items'} · {itemCount} {lang === 'th' ? 'ชิ้น' : 'pcs'}
            </p>
          </div>
          <button onClick={handleClose} className="p-2 hover:bg-slate-100 rounded-full text-slate-400"><X size={20} /></button>
        </div>

        <div className="overflow-y-auto custom-scrollbar flex-1 px-6 py-5 space-y-5">

          {/* ผู้เบิก (เบิกตัวเอง) — ใช้ข้อมูลผู้ login อัตโนมัติ */}
          {isSelf && (
            <div className="flex flex-col sm:flex-row sm:items-end gap-3">
              <div className="flex-1 flex items-center gap-3 bg-slate-50 border border-slate-100 rounded-[16px] px-4 py-3 min-w-0">
                <div className="w-10 h-10 rounded-full bg-white border border-slate-200 text-[#f56522] flex items-center justify-center text-[13px] font-black uppercase shrink-0">
                  {(userData?.name || 'U').substring(0, 2)}
                </div>
                <div className="min-w-0">
                  <p className="text-[14px] font-black text-slate-800 truncate">{userData?.name || '—'}</p>
                  <p className="text-[12px] font-bold text-[#f56522] truncate">{selfDeptName}</p>
                </div>
              </div>
              <div className="sm:w-44">
                <label className={labelCls}>{lang === 'th' ? 'วันที่เบิก' : 'Date'} <span className="text-rose-500">*</span></label>
                <input type="date" value={requestDate} onChange={e => { setRequestDate(e.target.value); setErrors(p => ({ ...p, requestDate: '' })); }}
                  className={inputCls(errors.requestDate)} />
                {errors.requestDate && <p className="text-[11px] text-rose-500 mt-1">{errors.requestDate}</p>}
              </div>
            </div>
          )}

          {/* เบิกแทน — เลือก/พิมพ์ชื่อและแผนกได้ */}
          {isProxy && !isSale && (
            <div className="bg-slate-50 border border-slate-100 rounded-[16px] p-4 space-y-3">
              <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest">{lang === 'th' ? 'เบิกในชื่อ' : 'Request for'}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>{lang === 'th' ? 'ชื่อผู้เบิก' : 'Requester'} <span className="text-rose-500">*</span></label>
                  <input list="requester-name-list" type="text" value={requesterName}
                    onChange={e => { setRequesterName(e.target.value); setErrors(p => ({ ...p, requesterName: '' })); }}
                    placeholder={lang === 'th' ? 'พิมพ์ชื่อ...' : 'Type name...'}
                    className={inputCls(errors.requesterName)} />
                  <datalist id="requester-name-list">
                    {nameSuggestions.map(n => <option key={n} value={n} />)}
                  </datalist>
                  {errors.requesterName && <p className="text-[11px] text-rose-500 mt-1">{errors.requesterName}</p>}
                </div>
                <div>
                  <label className={labelCls}>{lang === 'th' ? 'แผนก' : 'Department'} <span className="text-rose-500">*</span></label>
                  <div className="relative">
                    <select value={requesterDept} onChange={e => { setRequesterDept(e.target.value); setErrors(p => ({ ...p, requesterDept: '' })); }}
                      className={`${inputCls(errors.requesterDept)} appearance-none cursor-pointer pr-9`}>
                      <option value="">{lang === 'th' ? '— เลือกแผนก —' : '— Select —'}</option>
                      {Object.entries(departments || {}).map(([id, d]) => (
                        <option key={id} value={id}>{d.name || id}</option>
                      ))}
                    </select>
                    <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                  </div>
                  {errors.requesterDept && <p className="text-[11px] text-rose-500 mt-1">{errors.requesterDept}</p>}
                </div>
                <div className="sm:col-span-2 sm:w-1/2 sm:pr-1.5">
                  <label className={labelCls}>{lang === 'th' ? 'วันที่เบิก' : 'Date'} <span className="text-rose-500">*</span></label>
                  <input type="date" value={requestDate} onChange={e => { setRequestDate(e.target.value); setErrors(p => ({ ...p, requestDate: '' })); }}
                    className={inputCls(errors.requestDate)} />
                  {errors.requestDate && <p className="text-[11px] text-rose-500 mt-1">{errors.requestDate}</p>}
                </div>
              </div>
            </div>
          )}

          {/* ขาย: ชื่อผู้ซื้อ */}
          {isSale && (
            <div>
              <label className={labelCls}>{lang === 'th' ? 'ชื่อผู้ซื้อ' : 'Buyer Name'} <span className="text-rose-500">*</span></label>
              <input type="text" value={buyerName} onChange={e => { setBuyerName(e.target.value); setErrors(p => ({ ...p, buyerName: '' })); }}
                placeholder={lang === 'th' ? 'ชื่อ-นามสกุล หรือองค์กร' : 'Name or organization'}
                className={inputCls(errors.buyerName)} />
              {errors.buyerName && <p className="text-[11px] text-rose-500 mt-1">{errors.buyerName}</p>}
            </div>
          )}

          {/* ส่วนลดใบขาย */}
          {isSale && (
            <div className="sm:w-1/2 sm:pr-1.5">
              <label className={labelCls}>{lang === 'th' ? 'ส่วนลด' : 'Discount'}</label>
              <div className="relative">
                <select value={discountPercent} onChange={e => setDiscountPercent(Number(e.target.value))}
                  className={`${inputCls(false)} appearance-none cursor-pointer pr-9`}>
                  <option value={0}>{lang === 'th' ? 'ไม่ใช้ส่วนลด' : 'No discount'}</option>
                  <option value={10}>{lang === 'th' ? 'ส่วนลด 10%' : '10% discount'}</option>
                </select>
                <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              </div>
            </div>
          )}

          {/* ประเภท + ชื่องาน (บังคับสำหรับเบิกตัวเองแบบ admin/PR และขาย) */}
          {requireProject && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>{lang === 'th' ? 'ประเภท' : 'Category'} <span className="text-rose-500">*</span></label>
                <div className="relative">
                  <select value={category} onChange={e => { setCategory(e.target.value); setErrors(p => ({ ...p, category: '' })); }}
                    className={`${inputCls(errors.category)} appearance-none cursor-pointer pr-9`}>
                    <option value="">{lang === 'th' ? '— เลือกประเภท —' : '— Select —'}</option>
                    {CATEGORIES.map(c => <option key={c.id} value={c.id}>{lang === 'th' ? c.th : c.en}</option>)}
                  </select>
                  <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                </div>
                {errors.category && <p className="text-[11px] text-rose-500 mt-1">{errors.category}</p>}
              </div>
              <div>
                <label className={labelCls}>{lang === 'th' ? 'ชื่องาน/โครงการ' : 'Event/Project'} <span className="text-rose-500">*</span></label>
                <ProjectAutocomplete value={projectName}
                  onChange={v => { setProjectName(v); setErrors(p => ({ ...p, projectName: '' })); }}
                  suggestions={filteredSuggestions}
                  placeholder={lang === 'th' ? 'เช่น CAMT Family 2569' : 'e.g. CAMT Family 2026'}
                  hasError={!!errors.projectName} />
                {errors.projectName && <p className="text-[11px] text-rose-500 mt-1">{errors.projectName}</p>}
              </div>
            </div>
          )}

          {/* หมายเหตุ (ผู้ใช้ทั่วไป + เบิกแทน) */}
          {!requireProject && !isSale && (
            <div>
              <label className={labelCls}>{lang === 'th' ? 'หมายเหตุ (ถ้ามี)' : 'Note (optional)'}</label>
              <input type="text" value={note} onChange={e => setNote(e.target.value)}
                placeholder={lang === 'th' ? 'เช่น สำหรับงาน/โครงการ...' : 'e.g. For event/project...'}
                className={inputCls(false)} />
            </div>
          )}

          {/* รายการสินค้า */}
          <div>
            <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-2">{lang === 'th' ? 'รายการสินค้า' : 'Items'}</p>
            <div className="border border-slate-100 rounded-[16px] divide-y divide-slate-100 overflow-hidden">
              {Object.keys(cart).map(id => {
                const p = products.find(prod => prod.id === id); if (!p) return null;
                const qty = cart[id];
                const unit = isSale ? _salePriceS(p) : (p.priceRequisition ?? p.price ?? 0);
                return (
                  <div key={id} className="flex items-center gap-3 px-3.5 py-3">
                    <div className="w-12 h-12 rounded-[12px] bg-slate-50 overflow-hidden flex items-center justify-center border border-slate-100 shrink-0">
                      {productImage(p) ? <img src={productImage(p)} alt={p.name} className="w-full h-full object-cover" /> : <Package size={16} className="text-slate-300" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[14px] font-bold text-slate-800 truncate">{p.name}</p>
                      <p className="text-[12px] font-semibold text-slate-400 mt-0.5">
                        <span className="text-[#f56522] font-black">{qty}</span> {p.unit} × ฿{unit.toLocaleString()}
                      </p>
                    </div>
                    <p className="text-[15px] font-black font-mono text-slate-800 shrink-0">฿{_lineP(p, qty).toLocaleString()}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* รูปช่องทางการชำระเงิน (QR + เลขบัญชีอยู่ในรูป) — ไว้ล่างสุดให้ลูกค้าสแกน */}
          {isSale && payMethods.some(hasPaymentImage) && (
            <div>
              <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-2">{lang === 'th' ? 'สแกนเพื่อชำระเงิน' : 'Scan to pay'}</p>
              <div className={`grid gap-3 ${payMethods.filter(hasPaymentImage).length > 1 ? 'sm:grid-cols-2' : ''}`}>
                {payMethods.filter(hasPaymentImage).map(m => (
                  <div key={m.id} className="rounded-[16px] border border-slate-200 bg-white p-3">
                    <p className="text-[12px] font-black text-slate-700 mb-2">{m.icon} {m.label}</p>
                    <img src={m.image} alt={m.label} className="w-full max-h-72 object-contain rounded-[12px] bg-white" />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 pb-6 pt-4 shrink-0 border-t border-slate-100 bg-white rounded-b-[28px]">
          {discountAmount > 0 && (
            <div className="space-y-1 mb-3">
              <div className="flex justify-between items-baseline">
                <span className="text-[12px] font-semibold text-slate-400">{lang === 'th' ? 'ยอดก่อนส่วนลด' : 'Subtotal'}</span>
                <span className="text-[13px] font-bold font-mono text-slate-400">฿{subTotal.toLocaleString()}</span>
              </div>
              <div className="flex justify-between items-baseline">
                <span className="text-[12px] font-semibold text-emerald-600">{lang === 'th' ? `ส่วนลด ${discountPercent}%` : `Discount ${discountPercent}%`}</span>
                <span className="text-[13px] font-bold font-mono text-emerald-600">-฿{discountAmount.toLocaleString()}</span>
              </div>
            </div>
          )}
          <div className="flex justify-between items-baseline mb-4">
            <span className="text-[13px] font-bold text-slate-500">{discountAmount > 0 ? (lang === 'th' ? 'ยอดสุทธิ' : 'Net total') : (lang === 'th' ? 'ราคารวมทั้งหมด' : 'Total')}</span>
            <span className="text-[26px] font-black font-mono text-slate-900 leading-none">฿{summaryTotal.toLocaleString()}</span>
          </div>
          <div className="flex gap-3">
            <button onClick={handleClose} className="flex-1 py-3.5 rounded-[14px] font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 text-[14px] transition-all">
              {lang === 'th' ? 'กลับไปแก้ไข' : 'Back'}
            </button>
            <button onClick={handleSubmit} disabled={processing}
              className={`flex-[2] disabled:opacity-50 py-3.5 rounded-[14px] font-black text-white text-[14px] shadow-lg active:scale-95 transition-all flex items-center justify-center gap-2 ${isSale ? 'bg-blue-600 hover:bg-blue-700 shadow-blue-200' : 'bg-[#f56522] hover:bg-orange-600 shadow-orange-200'}`}>
              {processing ? <Loader2 className="animate-spin" size={18} /> : <Send size={17} />}
              {isSale ? (lang === 'th' ? 'ยืนยันการขาย' : 'Confirm Sale') : (lang === 'th' ? 'ยืนยันและส่งใบเบิก' : 'Submit')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================
// Edit User Modal (งาน 4) — admin แก้ชื่อ/แผนก
// ============================================
export const EditUserModal = ({ show, editUser, departments, allUsers, onClose, onSave, processing, lang, canManageRoles, currentUid }) => {
  const [dept, setDept] = React.useState('');
  const [selectedUid, setSelectedUid] = React.useState('');
  const [role, setRole] = React.useState(ROLES.USER);
  const [permissions, setPermissions] = React.useState([]);

  React.useEffect(() => {
    if (editUser) {
      setDept(editUser.dept || '');
      setSelectedUid('');
      setRole(editUser.role || ROLES.USER);
      setPermissions(editUser.permissions || []);
    }
  }, [editUser]);

  const togglePermission = (id) =>
    setPermissions(prev => prev.includes(id) ? prev.filter(p => p !== id) : [...prev, id]);

  if (!show || !editUser) return null;

  // คนในแผนกที่เลือก (ยกเว้นตัวเอง)
  const usersInDept = (allUsers || []).filter(u =>
    u.dept === dept && u.id !== editUser.id
  );

  const handleSave = (e) => {
    e.preventDefault();
    if (!dept) return;
    onSave(editUser.id, {
      dept,
      targetUserId: selectedUid || null,
      uid: editUser.uid, // ส่ง uid จริงไปด้วย เผื่อ id ไม่ตรง
      ...(canManageRoles ? { role, permissions } : {}),
    });
  };

  const selectedUser = allUsers?.find(u => u.id === selectedUid);

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center z-[200] p-0 sm:p-6 animate-in fade-in">
      <div className="bg-white rounded-[28px] p-8 w-full max-w-md shadow-2xl">
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-[18px] font-bold text-slate-800 flex items-center gap-2">
            <Pencil size={18} className="text-[#f56522]" />
            {lang === 'th' ? 'แก้ไขข้อมูลพนักงาน' : 'Edit Staff Info'}
          </h3>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-full text-slate-400"><X size={18} /></button>
        </div>

        {/* Email ที่จะเชื่อม */}
        <div className="bg-slate-50 rounded-[12px] px-4 py-3 mb-5 border border-slate-100">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Email (จะเชื่อมกับชื่อที่เลือก)</p>
          <p className="text-[13px] font-semibold text-slate-600 font-mono">{editUser.email || '—'}</p>
          <p className="text-[11px] text-slate-400 mt-1">ชื่อปัจจุบัน: <span className="font-bold text-slate-600">{editUser.name}</span> · แผนก: <span className="font-bold text-[#f56522]">{departments[editUser.dept]?.name || editUser.dept || '—'}</span></p>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          {/* เลือกแผนกใหม่ */}
          <div className="space-y-2">
            <label className="block text-[12px] font-semibold text-slate-500">{lang === 'th' ? '1. เลือกแผนกที่ถูกต้อง' : '1. Select correct dept'} <span className="text-rose-400">*</span></label>
            <select value={dept} onChange={e => { setDept(e.target.value); setSelectedUid(''); }} required
              className="w-full bg-slate-50 border border-slate-200 rounded-[14px] px-4 py-3 text-[14px] font-bold outline-none focus:border-[#f56522] transition-all cursor-pointer appearance-none">
              <option value="">-- {lang === 'th' ? 'เลือกแผนก' : 'Select Dept'} --</option>
              {Object.entries(departments || {}).map(([id, d]) => (
                <option key={id} value={id}>{d.name}</option>
              ))}
            </select>
          </div>

          {/* เลือกชื่อคนในแผนก (ถ้ามี preset ที่ถูกต้อง) */}
          {dept && (
            <div className="space-y-2">
              <label className="block text-[12px] font-semibold text-slate-500">
                {lang === 'th' ? '2. เลือกชื่อที่ถูกต้อง (ถ้ามี)' : '2. Select correct name (optional)'}
              </label>
              {usersInDept.length === 0 ? (
                <div className="bg-amber-50 border border-amber-100 rounded-[12px] px-4 py-3">
                  <p className="text-[12px] text-amber-700 font-semibold">
                    {lang === 'th' ? 'ไม่มีชื่อ preset ในแผนกนี้ — จะย้ายแผนกโดยใช้ชื่อเดิม' : 'No preset in this dept — will move with current name'}
                  </p>
                </div>
              ) : (
                <select value={selectedUid} onChange={e => setSelectedUid(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-[14px] px-4 py-3 text-[14px] font-bold outline-none focus:border-[#f56522] transition-all cursor-pointer appearance-none">
                  <option value="">{lang === 'th' ? '— ใช้ชื่อเดิม —' : '— Keep current name —'}</option>
                  {usersInDept.map(u => (
                    <option key={u.id} value={u.id}>{u.name} {u.email ? `(${u.email})` : '(ยังไม่ login)'}</option>
                  ))}
                </select>
              )}
            </div>
          )}

          {/* สิทธิ์การใช้งาน — เฉพาะ Super Admin */}
          {canManageRoles && (
            <div className="space-y-2">
              <label className="block text-[12px] font-semibold text-slate-500">
                {lang === 'th' ? '3. สิทธิ์การใช้งาน' : '3. Access role'}
              </label>
              <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-[14px] border border-slate-200">
                {[
                  { id: ROLES.USER, label: lang === 'th' ? 'ผู้ใช้' : 'User' },
                  { id: ROLES.ADMIN, label: 'Admin' },
                  { id: ROLES.SUPER, label: 'Super Admin' },
                ].map(r => (
                  <button key={r.id} type="button" onClick={() => setRole(r.id)}
                    className={`py-2 rounded-[11px] text-[12px] font-black transition-all ${role === r.id ? 'bg-white text-slate-800 shadow-sm border border-slate-200' : 'text-slate-500 hover:text-slate-700'}`}>
                    {r.label}
                  </button>
                ))}
              </div>

              {role === ROLES.ADMIN && (
                <div className="space-y-1.5 pt-1">
                  {PERMISSIONS.map(p => (
                    <label key={p.id} className={`flex items-start gap-3 px-3 py-2.5 rounded-[12px] border cursor-pointer transition-all ${permissions.includes(p.id) ? 'bg-orange-50 border-orange-200' : 'bg-slate-50 border-slate-100 hover:border-slate-200'}`}>
                      <input type="checkbox" checked={permissions.includes(p.id)} onChange={() => togglePermission(p.id)}
                        className="mt-0.5 w-4 h-4 accent-[#f56522] shrink-0" />
                      <span>
                        <span className="block text-[13px] font-bold text-slate-800">{lang === 'th' ? p.th : p.en}</span>
                        <span className="block text-[11px] text-slate-400 mt-0.5">{lang === 'th' ? p.descTh : p.descEn}</span>
                      </span>
                    </label>
                  ))}
                  {permissions.length === 0 && (
                    <p className="text-[11px] text-amber-600 font-semibold">{lang === 'th' ? 'ยังไม่ได้เลือกสิทธิ์ — จะใช้งานได้เหมือนผู้ใช้ทั่วไป' : 'No permissions selected — acts as a normal user'}</p>
                  )}
                </div>
              )}
              {role === ROLES.SUPER && (
                <p className="text-[11px] text-slate-400">{lang === 'th' ? 'ทำได้ทุกอย่าง รวมถึงกำหนดสิทธิ์ให้ผู้อื่น' : 'Full access, including managing roles'}</p>
              )}
              {editUser.uid === currentUid && (editUser.role === ROLES.SUPER) && role !== ROLES.SUPER && (
                <p className="text-[11px] text-rose-500 font-semibold">{lang === 'th' ? 'คุณกำลังลดสิทธิ์ของตัวเอง' : 'You are lowering your own access'}</p>
              )}
            </div>
          )}

          {/* Preview */}
          {dept && (
            <div className="bg-emerald-50 rounded-[12px] px-4 py-3 border border-emerald-100">
              <p className="text-[11px] font-black text-emerald-600 uppercase tracking-widest mb-1">ผลลัพธ์</p>
              <p className="text-[13px] text-slate-700 font-semibold">
                Email <span className="text-[#f56522]">{editUser.email}</span> จะเชื่อมกับ
              </p>
              <p className="text-[14px] font-black text-slate-800 mt-0.5">
                {selectedUser ? selectedUser.name : editUser.name} · {departments[dept]?.name || dept}
              </p>
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 py-3.5 rounded-[14px] font-semibold text-slate-500 bg-slate-100 hover:bg-slate-200 text-[13px] transition-all">
              {lang === 'th' ? 'ยกเลิก' : 'Cancel'}
            </button>
            <button type="submit" disabled={processing || !dept}
              className="flex-1 py-3.5 rounded-[14px] font-bold text-white bg-[#f56522] hover:bg-orange-600 text-[13px] transition-all active:scale-95 flex items-center justify-center gap-2 disabled:opacity-50">
              {processing ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
              {lang === 'th' ? 'บันทึก' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ============================================
// POS Item Qty Modal
// ============================================
export const PosItemModal = ({ posItemModal, onClose, onUpdateQty, onSetQty, onConfirm, lang }) => {
  const [imgIdx, setImgIdx] = React.useState(0);
  React.useEffect(() => { setImgIdx(0); }, [posItemModal.product?.id]);
  if (!posItemModal.isOpen || !posItemModal.product) return null;
  const p = posItemModal.product;
  const imgs = p.images?.length > 0 ? p.images : (p.imageUrl ? [p.imageUrl] : []);
  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-[110] p-4 animate-in fade-in" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="bg-white w-full max-w-sm rounded-[28px] shadow-2xl overflow-hidden">
        <div className="relative bg-gradient-to-br from-orange-50 to-slate-50 px-6 pt-7 pb-5 text-center">
          <button onClick={onClose} className="absolute top-4 right-4 p-2 bg-white/80 hover:bg-white rounded-full text-slate-400 shadow-sm"><X size={16} /></button>
          {/* Gallery */}
          <div className="relative w-40 h-40 rounded-[16px] overflow-hidden mx-auto mb-3 shadow-md border-2 border-white">
            {imgs.length > 0
              ? <img src={imgs[imgIdx]} className="w-full h-full object-cover"/>
              : <div className="w-full h-full bg-orange-100 flex items-center justify-center"><Package size={28} className="text-[#f56522]"/></div>}
            {imgs.length > 1 && (
              <>
                <button onClick={() => setImgIdx(i => (i-1+imgs.length)%imgs.length)}
                  className="absolute left-1 top-1/2 -translate-y-1/2 w-7 h-7 bg-black/50 hover:bg-black/70 rounded-full flex items-center justify-center text-white font-bold text-[14px]">‹</button>
                <button onClick={() => setImgIdx(i => (i+1)%imgs.length)}
                  className="absolute right-1 top-1/2 -translate-y-1/2 w-7 h-7 bg-black/50 hover:bg-black/70 rounded-full flex items-center justify-center text-white font-bold text-[14px]">›</button>
                <div className="absolute bottom-1 left-0 right-0 flex justify-center gap-1">
                  {imgs.map((_,i) => <span key={i} className={`w-1.5 h-1.5 rounded-full transition-all ${i===imgIdx?'bg-white':'bg-white/50'}`}/>)}
                </div>
              </>
            )}
          </div>
          <h3 className="font-bold text-[16px] text-slate-800 mb-1">{p.name}</h3>
          {p.description && <p className="text-[12px] text-slate-500 mb-1 px-2 leading-relaxed">{p.description}</p>}
          <div className="flex items-center justify-center gap-2 text-[12px]">
            <span className="font-bold font-mono text-[#f56522]">฿{(p.priceRequisition ?? p.price ?? 0).toLocaleString()} / {p.unit}</span>
            <span className="text-slate-300">·</span>
            <span className={`font-semibold ${p.stock < 10 ? 'text-rose-500' : 'text-slate-400'}`}>{lang === 'th' ? `เหลือ ${p.stock} ${p.unit}` : `${p.stock} ${p.unit} left`}</span>
          </div>
        </div>
        <div className="px-6 pt-5 pb-6">
          <p className="text-center text-[11px] font-semibold text-slate-400 mb-4">{lang === 'th' ? 'จำนวนที่ต้องการเบิก' : 'Quantity'}</p>
          <div className="flex items-center justify-center gap-4 mb-4">
            <button onClick={() => onUpdateQty(-1)} disabled={posItemModal.qty <= 1}
              className="w-11 h-11 shrink-0 flex items-center justify-center bg-slate-100 hover:bg-slate-200 rounded-full text-slate-600 disabled:opacity-30 active:scale-90 text-lg font-bold transition-all">−</button>
            <input type="number" value={posItemModal.qty}
              onChange={(e) => { const raw = e.target.value; if (raw === '') { onSetQty(''); return; } let val = parseInt(raw) || 1; if (val < 1) val = 1; if (val > p.stock) val = p.stock; onSetQty(val); }}
              onBlur={(e) => { let val = parseInt(e.target.value) || 1; if (val < 1) val = 1; if (val > p.stock) val = p.stock; onSetQty(val); }}
              className="w-28 bg-slate-50 border-2 border-slate-200 focus:border-[#f56522] rounded-[14px] py-3 text-center text-[22px] font-bold font-mono text-slate-800 outline-none transition-colors" />
            <button onClick={() => onUpdateQty(1)} disabled={posItemModal.qty >= p.stock}
              className="w-11 h-11 shrink-0 flex items-center justify-center bg-slate-100 hover:bg-slate-200 rounded-full text-slate-600 disabled:opacity-30 active:scale-90 text-lg font-bold transition-all">+</button>
          </div>
          <div className="flex justify-between items-center bg-orange-50 rounded-[14px] px-4 py-3 mb-4">
            <span className="text-[12px] font-semibold text-slate-500">{lang === 'th' ? 'ยอดรวม' : 'Subtotal'}</span>
            <span className="text-[20px] font-bold font-mono text-[#f56522]">฿{((posItemModal.qty || 0) * (p.priceRequisition ?? p.price ?? 0)).toLocaleString()}</span>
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
export const AddProductModal = ({ show, onClose, onSave, t, lang, editProduct, ledger, processing }) => {
  const MAX_IMGS = 6;
  // Firestore เก็บได้เอกสารละ 1MB และรูปทั้งหมดอยู่ในเอกสารสินค้าใบเดียวกัน
  // กันไว้ที่ 750KB เผื่อฟิลด์อื่น ๆ (ชื่อ ราคา รายละเอียด ประวัติ)
  const TOTAL_BUDGET_KB = 750;
  const thisBE = new Date().getFullYear() + 543;
  const yearOptions = [thisBE, thisBE - 1]; // ปีปัจจุบัน + ปีเก่า 1 ปี (setup ครั้งแรก)
  const isEdit = !!editProduct;
  const [images, setImages] = React.useState([]); // [{b64, preview, kb}]
  const [imgError, setImgError] = React.useState('');
  const [imgBusy, setImgBusy] = React.useState(false);
  const fileRef = React.useRef();

  // prefill รูปเดิมเมื่อแก้ไข
  React.useEffect(() => {
    if (editProduct) {
      const imgs = editProduct.images?.length ? editProduct.images : (editProduct.imageUrl ? [editProduct.imageUrl] : []);
      setImages(imgs.map(b64 => ({ b64, preview: b64, kb: dataUrlKB(b64) })));
    } else {
      setImages([]);
    }
    setImgError('');
  }, [editProduct]);

  const usedKB = images.reduce((s, i) => s + (i.kb || dataUrlKB(i.b64)), 0);

  const handleFiles = async (e) => {
    const files = Array.from(e.target.files);
    if (!files.length) return;
    setImgError('');
    setImgBusy(true);
    const results = [];
    let budget = TOTAL_BUDGET_KB - usedKB;
    const skipped = [];
    for (const file of files) {
      if (images.length + results.length >= MAX_IMGS) { skipped.push(`${file.name} (ครบ ${MAX_IMGS} รูปแล้ว)`); continue; }
      try {
        const { dataUrl, kb } = await compressImageFile(file);
        if (kb > budget) { skipped.push(`${file.name} (${kb}KB — พื้นที่เหลือ ${Math.max(0, budget)}KB)`); continue; }
        budget -= kb;
        results.push({ b64: dataUrl, preview: dataUrl, kb });
      } catch (err) { skipped.push(`${file.name} (${err.message || err})`); }
    }
    if (results.length > 0) setImages(prev => [...prev, ...results].slice(0, MAX_IMGS));
    if (skipped.length) setImgError(`ข้ามบางรูป: ${skipped.join(' · ')}`);
    setImgBusy(false);
    if (fileRef.current) fileRef.current.value = '';
  };

  const removeImg = (idx) => { setImages(prev => prev.filter((_,i) => i !== idx)); setImgError(''); };
  const moveImg = (idx, dir) => setImages(prev => {
    const next = [...prev], t = idx + dir;
    if (t < 0 || t >= next.length) return prev;
    [next[idx], next[t]] = [next[t], next[idx]];
    return next;
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    // ด่านที่ 2 — กันกรณีที่รูปหลุดด่านตอนอัปโหลดมาได้ (เช่น สินค้าเก่าที่มีรูปชุดใหญ่ติดมาแต่เดิม)
    if (usedKB > TOTAL_BUDGET_KB) {
      const over = usedKB - TOTAL_BUDGET_KB;
      setImgError(`รูปรวม ${usedKB}KB เกินโควตา ${TOTAL_BUDGET_KB}KB — ต้องลบรูปออกอีกอย่างน้อย ${over}KB ก่อนบันทึก`);
      return;
    }
    onSave(e, images.map(i => i.b64));
  };

  const handleClose = () => { setImages([]); setImgError(''); onClose(); };

  if (!show) return null;
  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center z-[100] p-0 sm:p-6 animate-in fade-in">
      <div className="bg-white w-full sm:rounded-[28px] p-6 sm:p-8 sm:max-w-lg shadow-2xl relative text-slate-800 max-h-[92vh] overflow-y-auto custom-scrollbar">
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-[18px] font-bold flex items-center gap-2"><Package className="text-[#f56522]" /> {isEdit ? (lang === 'th' ? 'แก้ไขสินค้า' : 'Edit Product') : t.addProductTitle}</h3>
          <button onClick={handleClose} className="p-2 hover:bg-slate-50 rounded-xl text-slate-400 transition-all"><X size={22} /></button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* ปีงบ — แสดงเฉพาะตอนเพิ่มใหม่ (แก้ไขเปลี่ยนปีไม่ได้) */}
          {!isEdit && (
          <div className="space-y-2">
            <label className="block text-[12px] font-semibold text-slate-500">{lang === 'th' ? 'ปีงบของสินค้า' : 'Budget year'} <span className="text-rose-400">*</span></label>
            <select name="budgetYear" defaultValue={String(thisBE)} className="w-full bg-slate-50 border border-slate-200 rounded-[14px] px-4 py-3.5 text-[14px] font-bold outline-none focus:border-[#f56522] transition-all text-slate-800 cursor-pointer">
              {yearOptions.map(y => (
                <option key={y} value={String(y)}>
                  {y === thisBE ? `${y} (${lang === 'th' ? 'ปีปัจจุบัน · งบ PR' : 'current · PR budget'})` : `${y} (${lang === 'th' ? 'งบ Admin เก่า' : 'admin legacy'})`}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {lang === 'th'
                ? '* ปีปัจจุบัน = เข้างบ PR · ปีเก่า = ตั้งเป็นงบ admin (ผลิตครั้งเดียว ไม่เติมสต็อก)'
                : '* Current → PR budget. Past → admin budget. Produced once, no restock.'}
            </p>
          </div>
          )}

          <div className="space-y-2">
            <label className="block text-[12px] font-semibold text-slate-500">{lang === 'th' ? 'ชื่อพัสดุ' : 'Item Name'} <span className="text-rose-400">*</span></label>
            <input name="name" required defaultValue={editProduct?.name || ''} placeholder={t.productNamePlaceholder} className="w-full bg-slate-50 border border-slate-200 rounded-[14px] px-4 py-3.5 text-[14px] outline-none focus:border-[#f56522] transition-all text-slate-800" />
          </div>

          {/* รูปภาพ — สูงสุด 3 รูป */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-[12px] font-semibold text-slate-500">
                {lang === 'th' ? `รูปภาพสินค้า (สูงสุด ${MAX_IMGS} รูป)` : `Product images (max ${MAX_IMGS})`}
              </label>
              <span className={`text-[11px] font-mono ${usedKB > TOTAL_BUDGET_KB * 0.85 ? 'text-amber-500 font-bold' : 'text-slate-400'}`}>
                {images.length}/{MAX_IMGS} · {usedKB}/{TOTAL_BUDGET_KB}KB
              </span>
            </div>

            {/* grid รูปที่เพิ่มแล้ว + slot เพิ่ม */}
            <div className="grid grid-cols-3 gap-2">
              {images.map((img, idx) => (
                <div key={idx} className="relative aspect-square rounded-[12px] overflow-hidden border border-slate-200 group">
                  <img src={img.preview} className="w-full h-full object-cover"/>
                  {idx === 0 && <span className="absolute bottom-1 left-1 bg-[#f56522] text-white text-[9px] font-black px-1.5 py-0.5 rounded-full">หลัก</span>}
                  <span className="absolute bottom-1 right-1 bg-black/50 text-white text-[8px] font-mono font-bold px-1 py-0.5 rounded">{img.kb ?? dataUrlKB(img.b64)}KB</span>
                  {/* เลื่อนลำดับ — รูปแรกคือรูปที่ใช้แสดงในการ์ด */}
                  {idx > 0 && (
                    <button type="button" onClick={() => moveImg(idx, -1)} title="เลื่อนไปหน้า"
                      className="absolute top-1 left-1 w-5 h-5 bg-black/60 hover:bg-[#f56522] rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all text-white text-[11px] leading-none">‹</button>
                  )}
                  <button type="button" onClick={() => removeImg(idx)}
                    className="absolute top-1 right-1 w-5 h-5 bg-black/60 hover:bg-red-500 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all">
                    <X size={10} className="text-white"/>
                  </button>
                </div>
              ))}
              {images.length < MAX_IMGS && (
                <div onClick={() => !imgBusy && fileRef.current?.click()}
                  className={`aspect-square rounded-[12px] border-2 border-dashed flex flex-col items-center justify-center transition-all ${imgBusy ? 'border-slate-200 bg-slate-50 cursor-wait' : 'border-slate-200 hover:border-[#f56522] cursor-pointer bg-slate-50 hover:bg-orange-50'}`}>
                  {imgBusy
                    ? <><Loader2 size={18} className="text-[#f56522] mb-1 animate-spin"/><span className="text-[10px] text-slate-400">กำลังบีบอัด…</span></>
                    : <><Upload size={18} className="text-slate-300 mb-1"/><span className="text-[10px] text-slate-400">{lang === 'th' ? 'เพิ่มรูป' : 'Add'}</span></>}
                </div>
              )}
            </div>

            <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={handleFiles}/>
            {imgError && <p className="text-[11px] text-rose-500 leading-relaxed">{imgError}</p>}
            {images.length > 0 && <p className="text-[11px] text-slate-400">รูปแรก = รูปหลักที่แสดงในการ์ดสินค้า · กด ‹ เลื่อนลำดับ · กด × เพื่อลบ · ระบบย่อและบีบเป็น WebP ให้อัตโนมัติ</p>}
          </div>

          <div className="space-y-2">
            <label className="block text-[12px] font-semibold text-slate-500">{lang === 'th' ? 'รายละเอียดสินค้า (ไม่บังคับ)' : 'Description (optional)'}</label>
            <textarea name="description" rows={3} defaultValue={editProduct?.description || ''} placeholder={lang === 'th' ? 'เช่น สี, ขนาด, วัสดุ, หมายเหตุเพิ่มเติม...' : 'e.g. color, size, material...'}
              className="w-full bg-slate-50 border border-slate-200 rounded-[14px] px-4 py-3 text-[13px] outline-none focus:border-[#f56522] transition-all text-slate-800 resize-none leading-relaxed"/>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="block text-[12px] font-semibold text-slate-500">{lang === 'th' ? 'หน่วยนับ' : 'Unit'} <span className="text-rose-400">*</span></label>
              <input name="unit" required defaultValue={editProduct?.unit || ''} placeholder={lang === 'th' ? 'เช่น ชิ้น' : 'e.g. piece'} className="w-full bg-slate-50 border border-slate-200 rounded-[14px] px-4 py-3.5 text-[14px] outline-none focus:border-[#f56522] transition-all text-slate-800" />
            </div>
            <div className="space-y-2">
              <label className="block text-[12px] font-semibold text-slate-500">
                {isEdit ? (lang === 'th' ? 'จำนวนคงเหลือ' : 'Stock') : (lang === 'th' ? 'จำนวนตั้งต้น (ล็อตแรก)' : 'Initial qty')} {!isEdit && <span className="text-rose-400">*</span>}
              </label>
              {isEdit ? (
                // แก้ไขสินค้า — ห้ามแก้จำนวน ต้องผ่านปุ่ม "เพิ่มจำนวน" เท่านั้น ยอดรับเข้าสะสมจะได้ตรงกับของจริง
                <div className="w-full bg-slate-100 border border-slate-200 rounded-[14px] px-4 py-3.5 flex items-center justify-between">
                  <span className="text-[14px] font-mono font-black text-slate-500">{editProduct?.stock ?? 0} {editProduct?.unit || ''}</span>
                  <span className="text-[10px] font-black text-slate-400 bg-white border border-slate-200 px-2 py-1 rounded-lg">{lang === 'th' ? 'ห้ามแก้' : 'locked'}</span>
                </div>
              ) : (
                <input name="stock" type="number" min="1" defaultValue="1" required className="w-full bg-slate-50 border border-slate-200 rounded-[14px] px-4 py-3.5 text-[14px] font-mono outline-none focus:border-[#f56522] transition-all text-slate-800" />
              )}
            </div>
          </div>
          <p className="text-[11px] text-slate-400 -mt-1 leading-relaxed">
            {isEdit
              ? (lang === 'th'
                  ? `* เพิ่มจำนวนต้องกดปุ่ม "เพิ่มจำนวน" ที่การ์ดสินค้า เพื่อให้ยอดรับเข้าสะสมตรงกับของจริงที่สั่งมาลง (รับเข้าแล้ว ${(ledger?.received ?? editProduct?.stock ?? 0).toLocaleString()} ${editProduct?.unit || ''} · จ่ายออก ${(ledger?.issued ?? 0).toLocaleString()})`
                  : '* Use the "Add stock" button on the product card so the received total stays accurate.')
              : (lang === 'th'
                  ? '* จำนวนนี้จะถูกจำไว้เป็นล็อตแรก · ถ้าสั่งมาลงเพิ่มภายหลังให้กดปุ่ม "เพิ่มจำนวน" ที่การ์ดสินค้า'
                  : '* Recorded as the first batch. Use "Add stock" later for new batches.')}
          </p>

          {/* ราคา 2 แบบ — เบิก / ขาย */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="block text-[12px] font-semibold text-slate-500">{lang === 'th' ? 'ราคาเบิก (฿)' : 'Requisition price (฿)'} <span className="text-rose-400">*</span></label>
              <input name="priceRequisition" type="number" step="0.01" min="0" required defaultValue={editProduct?.priceRequisition ?? editProduct?.price ?? ''} placeholder="0.00" className="w-full bg-slate-50 border border-slate-200 rounded-[14px] px-4 py-3.5 text-[14px] font-mono outline-none focus:border-[#f56522] transition-all text-slate-800" />
            </div>
            <div className="space-y-2">
              <label className="block text-[12px] font-semibold text-slate-500">{lang === 'th' ? 'ราคาขาย (฿)' : 'Sale price (฿)'}</label>
              <input name="priceSale" type="number" step="0.01" min="0" defaultValue={editProduct?.priceSale ?? editProduct?.price ?? ''} placeholder={lang === 'th' ? 'เว้นว่าง = เท่าราคาเบิก' : 'blank = same'} className="w-full bg-slate-50 border border-slate-200 rounded-[14px] px-4 py-3.5 text-[14px] font-mono outline-none focus:border-[#f56522] transition-all text-slate-800" />
            </div>
          </div>
          <p className="text-[11px] text-slate-400 -mt-1">
            {lang === 'th' ? '* ราคาเบิก = หักงบฝ่ายผู้เบิก · ราคาขาย = หักงบ PR ตอนขาย · ปี 68 กรอกราคาเดียวพอ (เว้นราคาขายว่างได้)' : '* Requisition price deducts dept budget; sale price deducts PR budget. Legacy may leave sale blank.'}
          </p>

          <button type="submit" disabled={processing} className="w-full bg-slate-900 hover:bg-[#f56522] disabled:opacity-50 disabled:hover:bg-slate-900 py-4 rounded-[16px] font-bold text-white text-[14px] transition-all mt-4 shadow-lg active:scale-95 flex items-center justify-center gap-2">
            {processing ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />} {isEdit ? (lang === 'th' ? 'บันทึกการแก้ไข' : 'Save changes') : t.saveBtn}
          </button>
        </form>
      </div>
    </div>
  );
};

// ============================================
// Add Stock Modal — เพิ่มสต็อก (ผลิตซ้ำ) + toggle เพิ่มงบ
// ============================================
export const AddStockModal = ({ show, product, ledger, onClose, onSave, lang }) => {
  const [qty, setQty] = React.useState('');
  const [addBudget, setAddBudget] = React.useState(false);

  React.useEffect(() => { setQty(''); setAddBudget(false); }, [product]);

  if (!show || !product) return null;
  const thisBE = new Date().getFullYear() + 543;
  const isLegacy = String(product.productYear || thisBE) !== String(thisBE);
  const addedValue = (Number(qty) || 0) * (product.priceRequisition ?? product.price ?? 0);
  // คำนวณสดจากใบเบิก/การขายจริง (ส่งมาจาก App) — ฟิลด์ในเอกสารสินค้าเก่าไม่ตรงความจริง
  const received = ledger?.received ?? product.stock ?? 0;
  const issued   = ledger?.issued ?? 0;

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center z-[110] p-0 sm:p-6 animate-in fade-in">
      <div className="bg-white w-full sm:rounded-[28px] p-6 sm:p-8 sm:max-w-md shadow-2xl text-slate-800">
        <div className="flex justify-between items-center mb-5">
          <h3 className="text-[17px] font-bold flex items-center gap-2"><PlusCircle className="text-[#f56522]" size={20}/> {lang === 'th' ? 'เพิ่มจำนวนสินค้า' : 'Add Stock'}</h3>
          <button onClick={onClose} className="p-2 hover:bg-slate-50 rounded-xl text-slate-400"><X size={20}/></button>
        </div>

        <div className="bg-slate-50 rounded-[14px] p-3.5 mb-3 flex items-center gap-3">
          <div className="w-11 h-11 rounded-[10px] bg-white border border-slate-100 overflow-hidden flex items-center justify-center shrink-0">
            {productImage(product) ? <img src={productImage(product)} className="w-full h-full object-cover"/> : <Package size={18} className="text-slate-300"/>}
          </div>
          <div className="min-w-0">
            <p className="text-[14px] font-bold text-slate-800 truncate">{product.name}</p>
            <p className="text-[11px] text-slate-400">฿{(product.priceRequisition ?? product.price ?? 0).toLocaleString()}/{product.unit}</p>
          </div>
        </div>

        {/* กระทบยอดของจริงกับในระบบ */}
        <div className="grid grid-cols-3 gap-2 mb-4">
          {[
            { label: lang === 'th' ? 'รับเข้าแล้ว' : 'Received', value: received, cls: 'text-slate-700' },
            { label: lang === 'th' ? 'จ่ายออก' : 'Issued',      value: issued,   cls: 'text-slate-400' },
            { label: lang === 'th' ? 'คงเหลือ' : 'In stock',    value: product.stock || 0, cls: 'text-[#f56522]' },
          ].map(s => (
            <div key={s.label} className="bg-white border border-slate-200 rounded-[12px] px-2 py-2.5 text-center">
              <p className="text-[9px] font-black uppercase tracking-wide text-slate-400 leading-none">{s.label}</p>
              <p className={`text-[19px] font-mono font-black leading-none mt-1.5 ${s.cls}`}>{s.value.toLocaleString()}</p>
            </div>
          ))}
        </div>

        <div className="space-y-2 mb-4">
          <label className="block text-[12px] font-semibold text-slate-500">{lang === 'th' ? 'จำนวนที่สั่งมาลงเพิ่ม' : 'Qty to add'} <span className="text-rose-400">*</span></label>
          <input type="number" min="1" value={qty} onChange={e => setQty(e.target.value)} autoFocus placeholder="0"
            className="w-full bg-slate-50 border border-slate-200 rounded-[14px] px-4 py-3.5 text-[14px] font-mono outline-none focus:border-[#f56522] transition-all text-slate-800"/>
        </div>

        {/* toggle เพิ่มงบ */}
        <button type="button" onClick={() => setAddBudget(v => !v)}
          className={`w-full flex items-center justify-between p-3.5 rounded-[14px] border mb-2 transition-all ${addBudget ? 'bg-orange-50 border-orange-200' : 'bg-slate-50 border-slate-200'}`}>
          <div className="text-left">
            <p className="text-[13px] font-black text-slate-700">{lang === 'th' ? 'เพิ่มงบประมาณด้วย?' : 'Add to budget too?'}</p>
            <p className="text-[10px] text-slate-400 mt-0.5">{lang === 'th' ? (addBudget ? `จะเพิ่มงบ ${isLegacy ? 'admin' : 'PR'} +฿${addedValue.toLocaleString()}` : 'ใช้งบเดิมผลิต ไม่เพิ่มงบ') : (addBudget ? `+฿${addedValue.toLocaleString()}` : 'Use existing budget')}</p>
          </div>
          <div className={`w-11 h-6 rounded-full relative transition-all shrink-0 ${addBudget ? 'bg-[#f56522]' : 'bg-slate-300'}`}>
            <div className={`absolute top-0.5 w-5 h-5 bg-white rounded-full transition-all ${addBudget ? 'left-[22px]' : 'left-0.5'}`}/>
          </div>
        </button>
        <p className="text-[10px] text-slate-400 leading-relaxed mb-5">
          {lang === 'th'
            ? '* ผลิตซ้ำของเดิมโดยใช้งบที่เหลือ → ปิดไว้ · ถ้าได้งบมาเพิ่มสำหรับผลิตล็อตนี้ → เปิด'
            : '* Off = produced from remaining budget. On = new budget for this batch.'}
        </p>

        <div className="flex gap-3">
          <button onClick={onClose} className="flex-1 py-3 rounded-[14px] font-black text-slate-500 bg-slate-100 hover:bg-slate-200 text-[12px]">
            {lang === 'th' ? 'ยกเลิก' : 'Cancel'}
          </button>
          <button onClick={() => onSave({ product, addQty: qty, addBudget })} disabled={!(Number(qty) > 0)}
            className="flex-[2] py-3 rounded-[14px] font-black text-white bg-[#f56522] hover:bg-orange-600 disabled:opacity-40 text-[12px] flex items-center justify-center gap-2">
            <Save size={14}/> {lang === 'th' ? `เพิ่มจำนวน +${Number(qty)||0}` : `Add +${Number(qty)||0}`}
          </button>
        </div>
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
          <div className="space-y-2">
            <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest">ชื่อ-นามสกุล *</label>
            <input name="name" required placeholder="Full Name" className="w-full bg-slate-50 border border-slate-100 rounded-xl p-4 text-sm font-bold outline-none focus:border-[#f56522] transition-all" />
          </div>
          <div className="space-y-2">
            <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest">{t.deptField} *</label>
            <select name="dept" required className="w-full bg-slate-50 border border-slate-100 rounded-xl p-4 text-sm font-bold outline-none focus:border-[#f56522] transition-all cursor-pointer">
              <option value="">-- เลือกแผนก --</option>
              {Object.entries(departments || {}).map(([id, d]) => (
                <option key={id} value={id}>{d.name || id}</option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest">Gmail (ไม่บังคับ)</label>
            <input
              name="gmail"
              type="email"
              placeholder="example@gmail.com"
              className="w-full bg-slate-50 border border-slate-100 rounded-xl p-4 text-sm font-bold outline-none focus:border-[#f56522] transition-all"
            />
          </div>
          <div className="bg-emerald-50 p-4 rounded-xl border border-emerald-100">
            <p className="text-[11px] font-bold text-emerald-700 leading-relaxed">
              ✅ พนักงาน Login Google แล้วเลือกชื่อตัวเองเพื่อเข้าระบบได้เลย ไม่ต้องมี password<br/>
              <span className="text-emerald-600 font-semibold">💡 ถ้ากรอก Gmail ไว้ล่วงหน้า พนักงานจะข้ามขั้นตอนเลือกชื่อและเข้าระบบได้ทันที</span>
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
// Add Gmail Modal — เพิ่ม Gmail ให้ user preset ที่ยังไม่มี email
// ============================================
export const AddGmailModal = ({ show, targetUser, onClose, onSave, processing }) => {
  const [gmail, setGmail] = React.useState('');
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    if (show) { setGmail(''); setError(''); }
  }, [show, targetUser]);

  if (!show || !targetUser) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const val = gmail.trim().toLowerCase();
    if (!val) { setError('กรุณากรอก Gmail'); return; }
    if (!val.includes('@')) { setError('รูปแบบ email ไม่ถูกต้อง'); return; }
    onSave(targetUser.id, val);
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-[200] p-6 animate-in fade-in font-sans">
      <div className="bg-white rounded-[28px] p-8 max-w-sm w-full shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-[#f56522] to-orange-400" />
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-[16px] font-black text-slate-800 flex items-center gap-2">
            <Mail className="text-[#f56522]" size={18} />
            เพิ่ม Gmail
          </h3>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-full text-slate-400 transition-all">
            <X size={18} />
          </button>
        </div>

        {/* ข้อมูล user */}
        <div className="bg-slate-50 rounded-[14px] px-4 py-3 mb-5 border border-slate-100">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-0.5">พนักงาน</p>
          <p className="text-[14px] font-bold text-slate-800">{targetUser.name}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">ปัจจุบันยังไม่มี Gmail ผูกไว้</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest">Gmail ของพนักงาน</label>
            <input
              type="email"
              value={gmail}
              onChange={e => { setGmail(e.target.value); setError(''); }}
              placeholder="example@gmail.com"
              autoFocus
              className={`w-full bg-slate-50 border rounded-xl p-4 text-sm font-bold outline-none transition-all ${
                error ? 'border-rose-300 focus:border-rose-400' : 'border-slate-100 focus:border-[#f56522]'
              }`}
            />
            {error && <p className="text-[11px] text-rose-500 font-semibold">{error}</p>}
          </div>

          <div className="bg-blue-50 rounded-[12px] px-4 py-3 border border-blue-100">
            <p className="text-[11px] text-blue-600 font-semibold leading-relaxed">
              💡 เมื่อบันทึกแล้ว พนักงานจะสามารถ Login ด้วย Gmail นี้ได้ทันที โดยไม่ต้องผ่านขั้นตอนเลือกชื่อ
            </p>
          </div>

          <div className="flex gap-3">
            <button type="button" onClick={onClose}
              className="flex-1 py-3.5 rounded-xl font-bold text-slate-500 text-[12px] border border-slate-200 hover:bg-slate-50 transition-all">
              ยกเลิก
            </button>
            <button type="submit" disabled={processing}
              className="flex-1 bg-[#f56522] hover:bg-orange-600 disabled:opacity-50 py-3.5 rounded-xl font-black text-white text-[12px] transition-all shadow-md active:scale-95 flex items-center justify-center gap-2">
              {processing ? <Loader2 className="animate-spin" size={14} /> : <><Mail size={14} /> บันทึก Gmail</>}
            </button>
          </div>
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
          <h3 className="text-[18px] font-bold text-slate-800 flex items-center gap-2"><Download size={20} className="text-[#f56522]" />{lang === 'th' ? 'ส่งออกรายงาน CSV' : 'Export CSV Report'}</h3>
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
                  <div className="w-9 h-9 rounded-[10px] bg-orange-50 text-[#f56522] flex items-center justify-center font-bold text-sm">{d.name.substring(0, 2)}</div>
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
        <p className="text-[11px] text-slate-400 text-center">{lang === 'th' ? '* แต่ละสินค้าในใบเบิกแสดงแยกบรรทัด' : '* Each item in an order is shown on a separate row'}</p>
      </div>
    </div>
  );
};

// ============================================
// Dept Modal
// ============================================
export const DeptModal = ({ show, editDept, onClose, onSave, lang }) => {
  if (!show) return null;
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
            <button type="button" onClick={onClose} className="flex-1 py-3.5 rounded-[14px] font-semibold text-slate-500 bg-slate-100 hover:bg-slate-200 text-[13px]">{lang === 'th' ? 'ยกเลิก' : 'Cancel'}</button>
            <button type="submit" className="flex-1 py-3.5 rounded-[14px] font-bold text-white bg-slate-900 hover:bg-[#f56522] text-[13px] active:scale-95 flex items-center justify-center gap-2">
              <Save size={16} /> {lang === 'th' ? 'บันทึก' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
// ============================================
// EditSaleModal — แก้ราคา/ผู้ซื้อ ของรายการขายเก่า (ไม่แตะ stock/จำนวน)
// ============================================
export const EditSaleModal = ({ show, sale, onClose, onSave, processing, lang }) => {
  const [buyerName, setBuyerName] = React.useState('');
  const [prices, setPrices] = React.useState({}); // {idx: price}

  React.useEffect(() => {
    if (sale) {
      setBuyerName(sale.buyerName || '');
      const p = {};
      (sale.items || []).forEach((it, i) => { p[i] = String(it.price ?? 0); });
      setPrices(p);
    }
  }, [sale]);

  if (!show || !sale) return null;
  const items = sale.items || [];
  const newSubTotal = items.reduce((s, it, i) => {
    const pr = prices[i] === '' || prices[i] == null ? 0 : Number(prices[i]);
    return s + pr * (it.quantity || 0);
  }, 0);
  // คงส่วนลดเดิมของใบขายไว้เมื่อแก้ราคา
  const salePct = Number(sale.discountPercent || 0);
  const newDiscount = salePct > 0 ? Math.round(newSubTotal * salePct) / 100 : 0;
  const newTotal = newSubTotal - newDiscount;

  const handleSave = () => {
    const newItems = items.map((it, i) => {
      const pr = prices[i] === '' || prices[i] == null ? 0 : Number(prices[i]);
      return { ...it, price: pr, totalPrice: pr * (it.quantity || 0) };
    });
    onSave(sale.id, { buyerName: buyerName.trim(), items: newItems, totalAmount: newTotal, subTotal: newSubTotal, discountPercent: salePct, discountAmount: newDiscount });
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[130] p-6">
      <div className="bg-white rounded-[24px] p-6 w-full max-w-md shadow-2xl relative text-slate-800 max-h-[90vh] overflow-y-auto">
        <button onClick={onClose} className="absolute top-4 right-4 p-2 hover:bg-slate-50 rounded-xl text-slate-400 z-10"><X size={20} /></button>
        <h3 className="text-[16px] font-black mb-1 flex items-center gap-2"><Pencil size={17} className="text-indigo-500"/> {lang === 'th' ? 'แก้ราคารายการขาย' : 'Edit sale'}</h3>
        <p className="text-[11px] text-slate-400 mb-4">{lang === 'th' ? '* แก้ราคาต่อหน่วย/ผู้ซื้อได้ ไม่กระทบจำนวนหรือ stock' : '* Edit price/buyer only. Stock unchanged.'}</p>

        <label className="text-[11px] font-black text-slate-400 uppercase tracking-wide block mb-1.5">{lang === 'th' ? 'ผู้ซื้อ' : 'Buyer'}</label>
        <input value={buyerName} onChange={e => setBuyerName(e.target.value)}
          className="w-full bg-slate-50 border border-slate-200 rounded-[12px] px-4 py-2.5 text-[13px] font-bold outline-none focus:border-indigo-400 mb-4" />

        <label className="text-[11px] font-black text-slate-400 uppercase tracking-wide block mb-2">{lang === 'th' ? 'ราคาต่อหน่วย' : 'Unit prices'}</label>
        <div className="space-y-2 mb-4">
          {items.map((it, i) => (
            <div key={i} className="flex items-center gap-2 bg-slate-50 rounded-[12px] p-2.5">
              <div className="flex-1 min-w-0">
                <p className="text-[12px] font-bold text-slate-700 truncate">{it.productName}</p>
                <p className="text-[10px] text-slate-400">×{it.quantity} {it.unit || ''}</p>
              </div>
              <span className="text-[13px] font-black text-indigo-500">฿</span>
              <input type="number" min="0" step="0.01" value={prices[i] ?? ''}
                onChange={e => setPrices(prev => ({ ...prev, [i]: e.target.value }))}
                className="w-24 bg-white border border-slate-200 rounded-[8px] px-2.5 py-1.5 text-[13px] font-black font-mono text-right outline-none focus:border-indigo-400" />
            </div>
          ))}
        </div>

        <div className="flex justify-between items-center bg-indigo-50 rounded-[12px] px-4 py-3 mb-4 border border-indigo-100">
          <span className="text-[11px] font-black text-indigo-700 uppercase tracking-widest">{lang === 'th' ? 'ยอดรวมใหม่' : 'New total'}</span>
          <span className="text-[18px] font-black font-mono text-indigo-600">฿{newTotal.toLocaleString()}</span>
        </div>

        <button onClick={handleSave} disabled={processing}
          className="w-full bg-indigo-500 hover:bg-indigo-600 disabled:opacity-50 py-3.5 rounded-[14px] font-black text-white text-[13px] active:scale-95 flex items-center justify-center gap-2">
          {processing ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} {lang === 'th' ? 'บันทึก' : 'Save'}
        </button>
      </div>
    </div>
  );
};
