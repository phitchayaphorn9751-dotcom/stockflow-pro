import React from 'react';
import { Package, User2, ChevronDown, X, CheckCircle2, Search, Save, Loader2, Plus, Minus, ShoppingCart } from 'lucide-react';

const CATEGORIES = [
  { id: 'training', th: 'อบรม', en: 'Training' },
  { id: 'project',  th: 'โครงการ', en: 'Project' },
  { id: 'roadtrip', th: 'Road Trip', en: 'Road Trip' },
  { id: 'meeting',  th: 'ประชุม', en: 'Meeting' },
  { id: 'other',    th: 'อื่นๆ', en: 'Other' },
];

export const RequestPage = ({
  products, cart, setCart,
  isAdmin, allUsers, departments,
  proxyUser, setProxyUser,
  isCartOpen, setIsCartOpen,
  remainingBudgetAfterCart,
  setShowSummaryModal,
  updateCartQty, removeCartItem,
  cartItemCount, cartTotalAmount,
  lang, t, user, userData,
  onSaveSale,
}) => {
  const [mode, setMode] = React.useState('self');
  const [search, setSearch] = React.useState('');
  const [deptSelect, setDeptSelect] = React.useState('');
  const [buyerName, setBuyerName] = React.useState('');
  const [category, setCategory] = React.useState('');
  const [eventName, setEventName] = React.useState('');
  const [errors, setErrors] = React.useState({});
  const [saving, setSaving] = React.useState(false);
  const [showSaleConfirm, setShowSaleConfirm] = React.useState(false);
  // POS popup
  const [posModal, setPosModal] = React.useState({ open: false, product: null, qty: 1 });

  const filtered = products.filter(p => !search || p.name.toLowerCase().includes(search.toLowerCase()));
  const inStock  = filtered.filter(p => p.stock > 0);
  const outStock = filtered.filter(p => p.stock === 0);

  const usersInDept = React.useMemo(() => {
    if (!deptSelect || !allUsers) return [];
    return allUsers.filter(u => u.dept === deptSelect && u.uid !== user?.uid);
  }, [deptSelect, allUsers, user]);

  const handleModeChange = (m) => {
    setMode(m);
    setProxyUser(null);
    setDeptSelect('');
    setBuyerName('');
    setCategory('');
    setEventName('');
    setErrors({});
    setCart({});
    setIsCartOpen(false);
  };

  // เปิด POS popup
  const handleCard = (p) => {
    if (p.stock === 0) return;
    const cur = cart[p.id] || 0;
    setPosModal({ open: true, product: p, qty: cur > 0 ? cur : 1 });
  };

  const confirmPosModal = () => {
    const { product: p } = posModal;
    const qty = parseInt(posModal.qty) || 1;
    if (qty < 1 || qty > p.stock) return;
    setCart(prev => ({ ...prev, [p.id]: qty }));
    setIsCartOpen(true);
    setPosModal({ open: false, product: null, qty: 1 });
  };

  // note = category + eventName รวมกัน
  const buildNote = () => {
    const cat = CATEGORIES.find(c => c.id === category);
    const catLabel = cat ? (lang === 'th' ? cat.th : cat.en) : '';
    return [catLabel, eventName].filter(Boolean).join(' — ');
  };

  // validate + save sale
  const handleSaveSale = async () => {
    const newErrors = {};
    if (!buyerName.trim()) newErrors.buyerName = lang === 'th' ? 'กรุณาระบุชื่อผู้ซื้อ' : 'Buyer name required';
    if (!category) newErrors.category = lang === 'th' ? 'กรุณาเลือกประเภท' : 'Select category';
    if (!eventName.trim()) newErrors.eventName = lang === 'th' ? 'กรุณาระบุชื่องาน' : 'Event name required';
    if (cartItemCount === 0) newErrors.cart = lang === 'th' ? 'กรุณาเลือกสินค้าอย่างน้อย 1 รายการ' : 'Select at least 1 item';
    if (Object.keys(newErrors).length > 0) { setErrors(newErrors); return; }
    setErrors({});
    setSaving(true);
    const items = Object.entries(cart).map(([id, qty]) => {
      const p = products.find(p => p.id === id);
      return { productId: id, productName: p.name, quantity: qty, price: p.price, totalPrice: p.price * qty, unit: p.unit };
    });
    const note = buildNote();
    await onSaveSale({
      buyerName: buyerName.trim(),
      items, totalAmount: cartTotalAmount, totalQty: cartItemCount,
      note, category,
      soldBy: userData?.name || user?.email || 'Admin',
    });
    setCart({}); setBuyerName(''); setCategory(''); setEventName(''); setSaving(false); setIsCartOpen(false);
  };

  const modes = [
    { id: 'self',  label: lang === 'th' ? '👤 เบิกตัวเอง' : '👤 Self',      show: true },
    { id: 'proxy', label: lang === 'th' ? '👥 เบิกแทน'    : '👥 On Behalf', show: isAdmin },
    { id: 'sale',  label: lang === 'th' ? '🛒 ขาย'        : '🛒 Sell',      show: isAdmin },
  ].filter(m => m.show);

  const ProductCard = ({ p }) => {
    const qty = cart[p.id] || 0;
    const isOut = p.stock === 0;
    return (
      <div onClick={() => handleCard(p)} style={{ cursor: isOut ? 'not-allowed' : 'pointer' }}
        className={`bg-white border-2 rounded-[18px] p-4 transition-all group flex flex-col relative overflow-hidden
          ${isOut ? 'border-slate-100 opacity-50' : qty > 0 ? 'border-[#f56522] shadow-lg shadow-orange-100' : 'border-slate-100 hover:border-orange-300 hover:shadow-md'}`}>
        {qty > 0 && <div className="absolute top-0 right-0 bg-[#f56522] text-white text-[11px] font-bold px-2.5 py-1 rounded-bl-[12px] z-10">×{qty}</div>}
        <div className="w-full mb-3 rounded-[12px] overflow-hidden bg-slate-50 flex items-center justify-center border border-slate-100 shrink-0" style={{ aspectRatio: '1/1' }}>
          {p.imageUrl
            ? <img src={p.imageUrl} alt={p.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
            : <div className={`w-11 h-11 rounded-[12px] flex items-center justify-center ${isOut ? 'bg-slate-100 text-slate-300' : qty > 0 ? 'bg-[#f56522] text-white' : 'bg-orange-50 text-[#f56522]'}`}><Package size={22} /></div>}
        </div>
        <div className="flex-1 flex flex-col">
          <p className="font-semibold text-[13px] text-slate-800 leading-snug line-clamp-2 mb-3">{p.name}</p>
          <div className="mt-auto flex items-end justify-between gap-1 pt-2 border-t border-slate-100">
            <div>
              <p className="text-[10px] text-slate-400 mb-0.5">{lang === 'th' ? 'ราคา/หน่วย' : 'Price/unit'}</p>
              <p className="text-[14px] font-bold font-mono text-[#f56522]">฿{(p.price || 0).toLocaleString()}</p>
            </div>
            <span className={`text-[10px] font-semibold px-2 py-1 rounded-lg shrink-0 ${isOut ? 'bg-rose-50 text-rose-500' : p.stock < 10 ? 'bg-orange-50 text-orange-500' : 'bg-emerald-50 text-emerald-600'}`}>
              {isOut ? (lang === 'th' ? 'หมด' : 'Out') : `${p.stock} ${p.unit}`}
            </span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-6xl mx-auto animate-in fade-in duration-500 pb-20 space-y-5">

      {/* Sale Confirm Modal */}
      {showSaleConfirm && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[120] p-6">
          <div className="bg-white rounded-[24px] p-8 w-full max-w-lg shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
            <div className="flex justify-between items-center mb-6 shrink-0">
              <h3 className="text-[18px] font-black uppercase tracking-widest flex items-center gap-3">
                <ShoppingCart size={22} className="text-blue-500" />
                {lang === 'th' ? 'สรุปใบขาย' : 'Sale Summary'}
              </h3>
              <button onClick={() => setShowSaleConfirm(false)} className="p-2 hover:bg-slate-50 rounded-xl text-slate-400"><X size={20} /></button>
            </div>

            {/* ข้อมูลสรุป */}
            <div className="grid grid-cols-2 gap-3 mb-5 pb-5 border-b border-slate-100 shrink-0">
              <div className="bg-slate-50 rounded-[12px] p-3">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{lang === 'th' ? 'ผู้ซื้อ' : 'Buyer'}</p>
                <p className="text-[14px] font-black text-slate-800">{buyerName}</p>
              </div>
              <div className="bg-slate-50 rounded-[12px] p-3">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{lang === 'th' ? 'ผู้ขาย' : 'Sold by'}</p>
                <p className="text-[14px] font-black text-slate-800">{userData?.name || user?.email}</p>
              </div>
              <div className="bg-blue-50 rounded-[12px] p-3">
                <p className="text-[10px] font-black text-blue-400 uppercase tracking-widest mb-1">{lang === 'th' ? 'ประเภท' : 'Category'}</p>
                <p className="text-[13px] font-black text-blue-700">
                  {CATEGORIES.find(c => c.id === category)?.[lang === 'th' ? 'th' : 'en'] || category}
                </p>
              </div>
              <div className="bg-blue-50 rounded-[12px] p-3">
                <p className="text-[10px] font-black text-blue-400 uppercase tracking-widest mb-1">{lang === 'th' ? 'ชื่องาน/โครงการ' : 'Event/Project'}</p>
                <p className="text-[13px] font-black text-blue-700">{eventName}</p>
              </div>
            </div>

            {/* รายการสินค้า */}
            <div className="space-y-2 overflow-y-auto flex-1 min-h-[100px] mb-4">
              {Object.entries(cart).map(([id, qty]) => {
                const p = products.find(p => p.id === id); if (!p) return null;
                return (
                  <div key={id} className="flex items-center gap-3 p-3 bg-slate-50 rounded-[12px]">
                    <div className="w-9 h-9 rounded-lg overflow-hidden bg-white border border-slate-100 shrink-0 flex items-center justify-center">
                      {p.imageUrl ? <img src={p.imageUrl} className="w-full h-full object-cover" /> : <Package size={14} className="text-slate-300" />}
                    </div>
                    <span className="flex-1 text-[13px] font-bold text-slate-800 truncate">{p.name}</span>
                    <span className="text-[22px] font-black font-mono text-[#f56522] shrink-0">{qty}</span>
                    <span className="text-[11px] text-slate-400">{p.unit}</span>
                  </div>
                );
              })}
            </div>

            {/* ยอดรวม */}
            <div className="flex justify-between items-center border-t border-slate-100 pt-3 mb-5 shrink-0">
              <span className="text-[12px] font-black text-slate-400 uppercase tracking-widest">{lang === 'th' ? 'รวมทั้งหมด' : 'Total'}</span>
              <div className="text-right">
                <span className="text-[20px] font-black font-mono text-slate-800">{cartItemCount}</span>
                <span className="text-[12px] text-slate-400 ml-1">{lang === 'th' ? 'ชิ้น' : 'pcs'}</span>
                <span className="text-[13px] font-bold text-slate-400 font-mono ml-3">฿{cartTotalAmount.toLocaleString()}</span>
              </div>
            </div>

            {/* ปุ่ม */}
            <div className="flex gap-3 shrink-0">
              <button onClick={() => setShowSaleConfirm(false)}
                className="flex-1 py-4 rounded-[14px] font-black text-slate-400 bg-slate-50 hover:bg-slate-100 text-[12px] uppercase tracking-widest transition-all">
                {lang === 'th' ? 'กลับไปแก้ไข' : 'Back'}
              </button>
              <button onClick={async () => {
                setSaving(true);
                const note = [CATEGORIES.find(c => c.id === category)?.[lang === 'th' ? 'th' : 'en'], eventName].filter(Boolean).join(' — ');
                const items = Object.entries(cart).map(([id, qty]) => {
                  const p = products.find(p => p.id === id);
                  return { productId: id, productName: p.name, quantity: qty, price: p.price, totalPrice: p.price * qty, unit: p.unit };
                });
                await onSaveSale({ buyerName, items, totalAmount: cartTotalAmount, totalQty: cartItemCount, note, category, soldBy: userData?.name || user?.email || 'Admin' });
                setCart({}); setBuyerName(''); setCategory(''); setEventName('');
                setSaving(false); setShowSaleConfirm(false);
              }} disabled={saving}
                className="flex-[2] py-4 bg-slate-900 hover:bg-black disabled:opacity-50 rounded-[14px] font-black text-white text-[12px] uppercase tracking-widest transition-all active:scale-95 flex items-center justify-center gap-2">
                {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
                {lang === 'th' ? 'ยืนยันการขาย' : 'Confirm Sale'}
              </button>
            </div>
          </div>
        </div>
      )}
      {posModal.open && posModal.product && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[120] p-6">
          <div className="bg-white rounded-[28px] p-8 w-full max-w-sm shadow-2xl relative text-slate-800">
            <button onClick={() => setPosModal({ open: false, product: null, qty: 1 })}
              className="absolute top-4 right-4 p-2 hover:bg-slate-50 rounded-xl text-slate-400"><X size={20} /></button>

            {/* Product image */}
            <div className="w-20 h-20 rounded-[16px] overflow-hidden bg-orange-50 flex items-center justify-center mx-auto mb-4 border border-orange-100">
              {posModal.product.imageUrl
                ? <img src={posModal.product.imageUrl} className="w-full h-full object-cover" />
                : <Package size={32} className="text-[#f56522]" />}
            </div>

            <h3 className="text-[16px] font-black text-center text-slate-800 mb-1">{posModal.product.name}</h3>
            <p className="text-[13px] text-center font-bold text-[#f56522] mb-1">
              ฿{posModal.product.price.toLocaleString()} / {posModal.product.unit}
              <span className="text-slate-400 ml-2 font-semibold">· {lang === 'th' ? 'เหลือ' : 'Left'} {posModal.product.stock} {posModal.product.unit}</span>
            </p>

            <p className="text-[12px] text-center font-semibold text-slate-400 mb-5">{lang === 'th' ? 'จำนวนที่ต้องการเบิก' : 'Quantity'}</p>

            {/* Qty stepper */}
            <div className="flex items-center justify-center gap-5 mb-5">
              <button onClick={() => setPosModal(p => ({ ...p, qty: Math.max(1, p.qty - 1) }))}
                className="w-12 h-12 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 transition-all active:scale-95">
                <Minus size={18} />
              </button>
              <input type="number" value={posModal.qty}
                onChange={e => {
                  const val = e.target.value;
                  if (val === '' || val === '0') { setPosModal(p => ({ ...p, qty: '' })); return; }
                  let v = parseInt(val);
                  if (isNaN(v) || v < 1) v = 1;
                  if (v > posModal.product.stock) v = posModal.product.stock;
                  setPosModal(p => ({ ...p, qty: v }));
                }}
                onBlur={e => {
                  if (!posModal.qty || posModal.qty < 1) setPosModal(p => ({ ...p, qty: 1 }));
                }}
                className="w-20 text-center text-[28px] font-black font-mono text-slate-800 border-b-2 border-[#f56522] outline-none bg-transparent" />
              <button onClick={() => setPosModal(p => ({ ...p, qty: Math.min(p.product.stock, p.qty + 1) }))}
                className="w-12 h-12 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 transition-all active:scale-95">
                <Plus size={18} />
              </button>
            </div>

            {/* ยอดรวม */}
            <div className="bg-orange-50 rounded-[14px] px-5 py-3 flex justify-between items-center mb-5 border border-orange-100">
              <span className="text-[12px] font-black text-orange-800 uppercase tracking-widest">{lang === 'th' ? 'ยอดรวม' : 'Total'}</span>
              <span className="text-[22px] font-black font-mono text-[#f56522]">฿{(posModal.product.price * posModal.qty).toLocaleString()}</span>
            </div>

            <button onClick={confirmPosModal}
              className="w-full bg-[#f56522] hover:bg-orange-600 py-4 rounded-[16px] font-black text-white text-[13px] uppercase tracking-widest shadow-md active:scale-95 transition-all flex items-center justify-center gap-2">
              <ShoppingCart size={17} /> {lang === 'th' ? 'เพิ่มลงตะกร้า' : 'Add to Cart'}
            </button>
          </div>
        </div>
      )}

      {/* Mode selector */}
      <div className="bg-white border border-slate-100 rounded-[20px] p-5 shadow-sm space-y-4">
        <div>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">{lang === 'th' ? 'เลือกประเภท' : 'Select Mode'}</p>
          <div className="flex gap-2 flex-wrap">
            {modes.map(m => (
              <button key={m.id} onClick={() => handleModeChange(m.id)}
                className={`px-5 py-2.5 rounded-[12px] text-[13px] font-bold transition-all
                  ${mode === m.id ? 'bg-[#f56522] text-white shadow-md' : 'bg-slate-50 text-slate-500 hover:bg-orange-50 hover:text-[#f56522]'}`}>
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* เบิกแทน */}
        {mode === 'proxy' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
            <div>
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1.5">{lang === 'th' ? 'แผนก' : 'Dept'} <span className="text-rose-500">*</span></label>
              <div className="relative">
                <select value={deptSelect} onChange={e => { setDeptSelect(e.target.value); setProxyUser(null); }}
                  className="w-full bg-slate-50 border border-slate-200 rounded-[12px] px-4 py-3 text-[13px] font-bold outline-none focus:border-[#f56522] appearance-none cursor-pointer">
                  <option value="">{lang === 'th' ? '— เลือกแผนก —' : '— Select dept —'}</option>
                  {Object.entries(departments || {}).filter(([id]) => id !== 'pr').map(([id, d]) => (
                    <option key={id} value={id}>{d.name || id}</option>
                  ))}
                </select>
                <ChevronDown size={13} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              </div>
            </div>
            {deptSelect && (
              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1.5">{lang === 'th' ? 'ชื่อคน' : 'Person'} <span className="text-rose-500">*</span></label>
                <div className="relative">
                  <select value={proxyUser?.uid || ''} onChange={e => {
                    const u = usersInDept.find(u => u.uid === e.target.value);
                    setProxyUser(u ? { dept: u.dept, name: u.name, email: u.email || '', uid: u.uid } : null);
                  }}
                    className="w-full bg-slate-50 border border-slate-200 rounded-[12px] px-4 py-3 text-[13px] font-bold outline-none focus:border-[#f56522] appearance-none cursor-pointer">
                    <option value="">{lang === 'th' ? '— เลือกชื่อ —' : '— Select person —'}</option>
                    {usersInDept.map(u => <option key={u.uid} value={u.uid}>{u.name || u.email}</option>)}
                  </select>
                  <ChevronDown size={13} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                </div>
                {proxyUser && <p className="text-[11px] text-emerald-600 font-semibold mt-1 flex items-center gap-1"><CheckCircle2 size={11} /> {lang === 'th' ? 'เบิกในชื่อ' : 'As'}: {proxyUser.name}</p>}
              </div>
            )}
          </div>
        )}

        {/* ขาย */}
        {mode === 'sale' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
            {/* ชื่อผู้ซื้อ */}
            <div>
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1.5">{lang === 'th' ? 'ชื่อผู้ซื้อ' : 'Buyer'} <span className="text-rose-500">*</span></label>
              <input type="text" value={buyerName} onChange={e => { setBuyerName(e.target.value); setErrors(p => ({ ...p, buyerName: '' })); }}
                placeholder={lang === 'th' ? 'ชื่อ-นามสกุล หรือองค์กร' : 'Name or organization'}
                className={`w-full px-4 py-3 border rounded-[12px] text-[13px] font-semibold outline-none transition-all ${errors.buyerName ? 'border-rose-400 bg-rose-50' : 'border-slate-200 bg-slate-50 focus:border-[#f56522]'}`} />
              {errors.buyerName && <p className="text-[11px] text-rose-500 mt-1">{errors.buyerName}</p>}
              {/* ผู้ขาย */}
              <p className="text-[10px] text-slate-400 font-semibold mt-1.5 flex items-center gap-1">
                <User2 size={10} /> {lang === 'th' ? 'ผู้ขาย' : 'Sold by'}: {userData?.name || user?.email}
              </p>
            </div>
            {/* ประเภท + ชื่องาน */}
            <div className="space-y-2">
              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1.5">{lang === 'th' ? 'ประเภท' : 'Category'} <span className="text-rose-500">*</span></label>
                <div className="relative">
                  <select value={category} onChange={e => { setCategory(e.target.value); setErrors(p => ({ ...p, category: '' })); }}
                    className={`w-full px-4 py-3 border rounded-[12px] text-[13px] font-bold outline-none appearance-none cursor-pointer transition-all ${errors.category ? 'border-rose-400 bg-rose-50' : 'border-slate-200 bg-slate-50 focus:border-[#f56522]'}`}>
                    <option value="">{lang === 'th' ? '— เลือกประเภท —' : '— Select —'}</option>
                    {CATEGORIES.map(c => <option key={c.id} value={c.id}>{lang === 'th' ? c.th : c.en}</option>)}
                  </select>
                  <ChevronDown size={13} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                </div>
                {errors.category && <p className="text-[11px] text-rose-500 mt-1">{errors.category}</p>}
              </div>
              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1.5">{lang === 'th' ? 'ชื่องาน/โครงการ' : 'Event/Project name'} <span className="text-rose-500">*</span></label>
                <input type="text" value={eventName} onChange={e => { setEventName(e.target.value); setErrors(p => ({ ...p, eventName: '' })); }}
                  placeholder={lang === 'th' ? 'เช่น Road Trip มหิดล 2569' : 'e.g. Road Trip 2026'}
                  className={`w-full px-4 py-3 border rounded-[12px] text-[13px] font-semibold outline-none transition-all ${errors.eventName ? 'border-rose-400 bg-rose-50' : 'border-slate-200 bg-slate-50 focus:border-[#f56522]'}`} />
                {errors.eventName && <p className="text-[11px] text-rose-500 mt-1">{errors.eventName}</p>}
              </div>
            </div>
          </div>
        )}

        {errors.cart && <p className="text-[12px] text-rose-500 font-semibold">⚠ {errors.cart}</p>}
      </div>

      {/* Search + budget */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input type="text" value={search} onChange={e => setSearch(e.target.value)}
            placeholder={lang === 'th' ? 'ค้นหาพัสดุ...' : 'Search items...'}
            className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-[14px] text-[13px] outline-none focus:border-[#f56522] transition-all" />
          {search && <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"><X size={14} /></button>}
        </div>
        {mode !== 'sale' && (
          <div className={`px-4 py-2.5 rounded-[12px] text-[12px] font-semibold self-start sm:self-auto ${remainingBudgetAfterCart < 0 ? 'bg-rose-50 text-rose-500 border border-rose-100' : 'bg-white border border-slate-200 text-slate-600'}`}>
            {t.budgetRemaining}: <span className="font-mono font-bold">฿{remainingBudgetAfterCart.toLocaleString()}</span>
          </div>
        )}
      </div>

      {/* In-stock grid */}
      {inStock.length > 0 && (
        <div>
          <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-3">
            {lang === 'th' ? `พัสดุที่มีในคลัง (${inStock.length})` : `In Stock (${inStock.length})`}
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: '16px' }}>
            {inStock.map(p => <ProductCard key={p.id} p={p} />)}
          </div>
        </div>
      )}

      {/* Out-of-stock */}
      {outStock.length > 0 && (
        <div>
          <div className="flex items-center gap-3 mb-3">
            <div className="flex-1 border-t border-rose-100" />
            <p className="text-[11px] font-black text-rose-400 uppercase tracking-widest flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-rose-400 inline-block" />
              {lang === 'th' ? `หมดแล้ว (${outStock.length})` : `Out of Stock (${outStock.length})`}
            </p>
            <div className="flex-1 border-t border-rose-100" />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: '16px' }}>
            {outStock.map(p => <ProductCard key={p.id} p={p} />)}
          </div>
        </div>
      )}

      {/* ปุ่มยืนยันการขาย → เปิด summary modal */}
      {mode === 'sale' && cartItemCount > 0 && (
        <div className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-40 w-full max-w-sm px-4">
          <button onClick={() => {
            const newErrors = {};
            if (!buyerName.trim()) newErrors.buyerName = lang === 'th' ? 'กรุณาระบุชื่อผู้ซื้อ' : 'Buyer name required';
            if (!category) newErrors.category = lang === 'th' ? 'กรุณาเลือกประเภท' : 'Select category';
            if (!eventName.trim()) newErrors.eventName = lang === 'th' ? 'กรุณาระบุชื่องาน' : 'Event name required';
            if (Object.keys(newErrors).length > 0) { setErrors(newErrors); return; }
            setErrors({});
            setShowSaleConfirm(true);
          }}
            className="w-full px-6 py-4 bg-slate-900 hover:bg-black text-white font-black rounded-full text-[13px] uppercase tracking-widest transition-all active:scale-95 shadow-xl flex items-center justify-center gap-2">
            <Save size={16} />
            {lang === 'th' ? `วจสอบและส่งใบเบิก` : `Review & Confirm`}
          </button>
        </div>
      )}
    </div>
  );
};

export default RequestPage;