import React from 'react';
import { Package, User2, ChevronDown, X, CheckCircle2, Search, Save, Loader2, Plus, Minus, ShoppingCart, ClipboardList, Send } from 'lucide-react';

// ============================================
// RequestPage
// ============================================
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
  onSaveSale, onModeChange,
  saleConfirmOpen, setSaleConfirmOpen,
  requests, sales, registerReview,
}) => {
  const [mode, setMode] = React.useState(isAdmin ? 'self' : 'self');
  const [search, setSearch] = React.useState('');
  const [deptSelect, setDeptSelect] = React.useState('');
  const [note, setNote] = React.useState('');
  const [errors, setErrors] = React.useState({});
  const [posModal, setPosModal] = React.useState({ open: false, product: null, qty: 1 });

  // Register handleReview ไปให้ parent (CartSidebar ใช้)
  React.useEffect(() => {
    if (registerReview) registerReview(() => handleReview);
  }, [mode, proxyUser, cartItemCount]);

  const filtered = products.filter(p => !search || p.name.toLowerCase().includes(search.toLowerCase()));
  const inStock  = filtered.filter(p => p.stock > 0);
  const outStock = filtered.filter(p => p.stock === 0);

  const usersInDept = React.useMemo(() => {
    if (!deptSelect || !allUsers) return [];
    return allUsers.filter(u => u.dept === deptSelect && u.uid !== user?.uid);
  }, [deptSelect, allUsers, user]);

  const handleModeChange = (m) => {
    setMode(m);
    if (onModeChange) onModeChange(m);
    setProxyUser(null); setDeptSelect('');
    setNote(''); setErrors({}); setCart({}); setIsCartOpen(false);
  };

  const handleCard = (p) => {
    if (p.stock === 0) return;
    setPosModal({ open: true, product: p, qty: cart[p.id] || 1 });
  };

  const confirmPosModal = () => {
    const { product: p } = posModal;
    const qty = parseInt(posModal.qty) || 1;
    if (qty < 1 || qty > p.stock) return;
    setCart(prev => ({ ...prev, [p.id]: qty }));
    setIsCartOpen(true);
    setPosModal({ open: false, product: null, qty: 1 });
  };

  // validate แล้วเปิด modal สรุป
  const handleReview = () => {
    const newErrors = {};
    if (mode === 'proxy') {
      if (!deptSelect) newErrors.dept = lang === 'th' ? 'กรุณาเลือกแผนก' : 'Select department';
      if (!proxyUser)   newErrors.proxy = lang === 'th' ? 'กรุณาเลือกชื่อคน' : 'Select person';
    }
    if (cartItemCount === 0) newErrors.cart = lang === 'th' ? 'กรุณาเลือกสินค้าอย่างน้อย 1 รายการ' : 'Select at least 1 item';
    if (Object.keys(newErrors).length > 0) { setErrors(newErrors); return; }
    setErrors({});
    setShowSummaryModal(true);
  };

  // modes — ฝ่ายอื่นไม่โชว์ "เบิกตัวเอง" (มีแค่ตัวเองอยู่แล้ว ไม่ต้องเลือก)
  // admin โชว์ทั้งหมด: self, proxy, sale
  const modes = isAdmin
    ? [
        { id: 'self',  label: lang === 'th' ? '👤 เบิกตัวเอง' : '👤 Self' },
        { id: 'proxy', label: lang === 'th' ? '👥 เบิกแทน'    : '👥 On Behalf' },
        { id: 'sale',  label: lang === 'th' ? '🛒 ขาย'        : '🛒 Sell' },
      ]
    : []; // ฝ่ายอื่นไม่มี mode tab

  const ProductCard = ({ p }) => {
    const qty = cart[p.id] || 0;
    const isOut = p.stock === 0;
    return (
      <div onClick={() => handleCard(p)} style={{ cursor: isOut ? 'not-allowed' : 'pointer' }}
        className={`bg-white border-2 rounded-[18px] p-4 transition-all group flex flex-col relative overflow-hidden
          ${isOut ? 'border-slate-100 opacity-50' : qty > 0 ? 'border-[#f56522] shadow-lg shadow-orange-100' : 'border-slate-100 hover:border-orange-300 hover:shadow-md'}`}>
        {qty > 0 && <div className="absolute top-0 right-0 bg-[#f56522] text-white text-[11px] font-bold px-2.5 py-1 rounded-bl-[12px] z-10">×{qty}</div>}
        <div className="w-full mb-3 rounded-[12px] overflow-hidden bg-slate-50 flex items-center justify-center border border-slate-100 shrink-0" style={{ aspectRatio: '1/1' }}>
          {p.imageUrl ? <img src={p.imageUrl} alt={p.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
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

      {/* POS Popup */}
      {posModal.open && posModal.product && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[120] p-6">
          <div className="bg-white rounded-[28px] p-8 w-full max-w-sm shadow-2xl relative text-slate-800">
            <button onClick={() => setPosModal({ open: false, product: null, qty: 1 })}
              className="absolute top-4 right-4 p-2 hover:bg-slate-50 rounded-xl text-slate-400"><X size={20} /></button>
            <div className="w-20 h-20 rounded-[16px] overflow-hidden bg-orange-50 flex items-center justify-center mx-auto mb-4 border border-orange-100">
              {posModal.product.imageUrl ? <img src={posModal.product.imageUrl} className="w-full h-full object-cover" /> : <Package size={32} className="text-[#f56522]" />}
            </div>
            <h3 className="text-[16px] font-black text-center text-slate-800 mb-1">{posModal.product.name}</h3>
            <p className="text-[13px] text-center font-bold text-[#f56522] mb-5">
              ฿{posModal.product.price.toLocaleString()} / {posModal.product.unit}
              <span className="text-slate-400 ml-2 font-semibold">· {lang === 'th' ? 'เหลือ' : 'Left'} {posModal.product.stock} {posModal.product.unit}</span>
            </p>
            <div className="flex items-center justify-center gap-5 mb-5">
              <button onClick={() => setPosModal(p => ({ ...p, qty: Math.max(1, (parseInt(p.qty) || 1) - 1) }))}
                className="w-12 h-12 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 active:scale-95"><Minus size={18} /></button>
              <input type="number" value={posModal.qty}
                onChange={e => {
                  const val = e.target.value;
                  if (val === '' || val === '0') { setPosModal(p => ({ ...p, qty: '' })); return; }
                  let v = parseInt(val); if (isNaN(v) || v < 1) v = 1; if (v > posModal.product.stock) v = posModal.product.stock;
                  setPosModal(p => ({ ...p, qty: v }));
                }}
                onBlur={() => { if (!posModal.qty || posModal.qty < 1) setPosModal(p => ({ ...p, qty: 1 })); }}
                className="w-20 text-center text-[28px] font-black font-mono text-slate-800 border-b-2 border-[#f56522] outline-none bg-transparent" />
              <button onClick={() => setPosModal(p => ({ ...p, qty: Math.min(p.product.stock, (parseInt(p.qty) || 0) + 1) }))}
                className="w-12 h-12 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 active:scale-95"><Plus size={18} /></button>
            </div>
            <div className="bg-orange-50 rounded-[14px] px-5 py-3 flex justify-between items-center mb-5 border border-orange-100">
              <span className="text-[12px] font-black text-orange-800 uppercase tracking-widest">{lang === 'th' ? 'ยอดรวม' : 'Total'}</span>
              <span className="text-[22px] font-black font-mono text-[#f56522]">฿{(posModal.product.price * (parseInt(posModal.qty) || 0)).toLocaleString()}</span>
            </div>
            <button onClick={confirmPosModal}
              className="w-full bg-[#f56522] hover:bg-orange-600 py-4 rounded-[16px] font-black text-white text-[13px] uppercase tracking-widest shadow-md active:scale-95 flex items-center justify-center gap-2">
              <ShoppingCart size={17} /> {lang === 'th' ? 'เพิ่มลงตะกร้า' : 'Add to Cart'}
            </button>
          </div>
        </div>
      )}

      {/* ── Mode + Form (admin เท่านั้น) ── */}
      {isAdmin && (
        <div className="bg-white border border-slate-100 rounded-[20px] p-5 shadow-sm space-y-4">

          {/* Mode tabs — segment control */}
          <div>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">{lang === 'th' ? 'เลือกประเภท' : 'Select Mode'}</p>
            <div className="flex bg-slate-100 p-1 rounded-[14px] gap-1 border border-slate-200">
              {modes.map(m => (
                <button key={m.id} onClick={() => handleModeChange(m.id)}
                  className={`flex-1 py-2.5 rounded-[11px] text-[13px] font-black transition-all
                    ${mode === m.id
                      ? 'bg-white text-slate-800 shadow-sm border border-slate-200'
                      : 'text-slate-500 hover:text-slate-700'}`}>
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* เบิกแทน — เลือกแผนก + คน + หมายเหตุ (ไม่บังคับ) */}
          {mode === 'proxy' && (
            <div className="space-y-3 pt-3 border-t border-slate-100">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1.5">{lang === 'th' ? 'แผนก' : 'Dept'} <span className="text-rose-500">*</span></label>
                  <div className="relative">
                    <select value={deptSelect} onChange={e => { setDeptSelect(e.target.value); setProxyUser(null); setErrors(p => ({ ...p, dept: '' })); }}
                      className={`w-full bg-slate-50 border rounded-[12px] px-4 py-3 text-[13px] font-bold outline-none appearance-none cursor-pointer transition-all
                        ${errors.dept ? 'border-rose-400 bg-rose-50' : 'border-slate-200 focus:border-[#f56522]'}`}>
                      <option value="">{lang === 'th' ? '— เลือกแผนก —' : '— Select dept —'}</option>
                      {Object.entries(departments || {}).filter(([id]) => id !== 'pr').map(([id, d]) => (
                        <option key={id} value={id}>{d.name || id}</option>
                      ))}
                    </select>
                    <ChevronDown size={13} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                  </div>
                  {errors.dept && <p className="text-[11px] text-rose-500 mt-1">{errors.dept}</p>}
                </div>
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1.5">{lang === 'th' ? 'ชื่อคน' : 'Person'} <span className="text-rose-500">*</span></label>
                  <div className="relative">
                    <select value={proxyUser?.uid || ''} onChange={e => {
                      const u = usersInDept.find(u => u.uid === e.target.value);
                      setProxyUser(u ? { dept: u.dept, name: u.name, email: u.email || '', uid: u.uid } : null);
                      setErrors(p => ({ ...p, proxy: '' }));
                    }} className={`w-full bg-slate-50 border rounded-[12px] px-4 py-3 text-[13px] font-bold outline-none appearance-none cursor-pointer transition-all
                      ${errors.proxy ? 'border-rose-400 bg-rose-50' : 'border-slate-200 focus:border-[#f56522]'}`}
                      disabled={!deptSelect}>
                      <option value="">{!deptSelect ? (lang === 'th' ? '— เลือกแผนกก่อน —' : '— Select dept first —') : (lang === 'th' ? '— เลือกชื่อ —' : '— Select —')}</option>
                      {usersInDept.map(u => <option key={u.uid} value={u.uid}>{u.name || u.email}</option>)}
                    </select>
                    <ChevronDown size={13} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                  </div>
                  {proxyUser && <p className="text-[11px] text-emerald-600 font-semibold mt-1 flex items-center gap-1"><CheckCircle2 size={11} /> {lang === 'th' ? 'เบิกในชื่อ' : 'As'}: {proxyUser.name}</p>}
                  {errors.proxy && <p className="text-[11px] text-rose-500 mt-1">{errors.proxy}</p>}
                </div>
              </div>
              {/* หมายเหตุ ไม่บังคับ */}
              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1.5">{lang === 'th' ? 'หมายเหตุ (ถ้ามี)' : 'Note (optional)'}</label>
                <input type="text" value={note} onChange={e => setNote(e.target.value)}
                  placeholder={lang === 'th' ? 'หมายเหตุเพิ่มเติม...' : 'Additional note...'}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-[12px] text-[13px] font-semibold outline-none focus:border-[#f56522] transition-all" />
              </div>
            </div>
          )}

          {/* ขาย — แสดงแค่ชื่อผู้ขาย (ชื่อผู้ซื้อ + โครงการกรอกตอน modal) */}
          {mode === 'sale' && (
            <div className="pt-3 border-t border-slate-100">
              <p className="text-[10px] text-slate-400 font-semibold flex items-center gap-1">
                <User2 size={10} /> {lang === 'th' ? 'ผู้ขาย' : 'Sold by'}: {userData?.name || user?.email}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">{lang === 'th' ? '* กรอกชื่อผู้ซื้อและโครงการตอนกดตรวจสอบ' : '* Enter buyer & project at checkout'}</p>
            </div>
          )}

          {/* self — hint */}
          {mode === 'self' && (
            <div className="pt-3 border-t border-slate-100">
              <p className="text-[11px] text-slate-400">{lang === 'th' ? '* กรอกประเภทและชื่อโครงการตอนกดตรวจสอบ' : '* Enter category & project at checkout'}</p>
            </div>
          )}

          {errors.cart && <p className="text-[12px] text-rose-500 font-semibold">⚠ {errors.cart}</p>}
        </div>
      )}

      {/* ฝ่ายอื่น — hint เล็กๆ */}
      {!isAdmin && (
        <div className="bg-white border border-slate-100 rounded-[20px] p-4 shadow-sm">
          <p className="text-[12px] text-slate-400 font-semibold">
            {lang === 'th' ? '📋 กรอกประเภทและชื่อโครงการตอนกดตรวจสอบ' : '📋 Enter category & project at checkout'}
          </p>
          {errors.cart && <p className="text-[12px] text-rose-500 font-semibold mt-2">⚠ {errors.cart}</p>}
        </div>
      )}

      {/* Search + budget */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input type="text" value={search} onChange={e => setSearch(e.target.value)}
            placeholder={lang === 'th' ? 'ค้นหาพัสดุ...' : 'Search items...'}
            className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-[14px] text-[13px] outline-none focus:border-[#f56522] transition-all" />
          {search && <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"><X size={14} /></button>}
        </div>
        {(!isAdmin || mode !== 'sale') && (
          <div className={`px-4 py-2.5 rounded-[12px] text-[12px] font-semibold self-start sm:self-auto ${remainingBudgetAfterCart < 0 ? 'bg-rose-50 text-rose-500 border border-rose-100' : 'bg-white border border-slate-200 text-slate-600'}`}>
            {t.budgetRemaining}: <span className="font-mono font-bold">฿{remainingBudgetAfterCart.toLocaleString()}</span>
          </div>
        )}
      </div>

      {/* สินค้า */}
      {inStock.length > 0 && (
        <div>
          <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-3">{lang === 'th' ? `พัสดุที่มีในคลัง (${inStock.length})` : `In Stock (${inStock.length})`}</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: '16px' }}>
            {inStock.map(p => <ProductCard key={p.id} p={p} />)}
          </div>
        </div>
      )}
      {outStock.length > 0 && (
        <div>
          <div className="flex items-center gap-3 mb-3">
            <div className="flex-1 border-t border-rose-100" />
            <p className="text-[11px] font-black text-rose-400 uppercase tracking-widest flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-rose-400 inline-block" />{lang === 'th' ? `หมดแล้ว (${outStock.length})` : `Out of Stock (${outStock.length})`}</p>
            <div className="flex-1 border-t border-rose-100" />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: '16px' }}>
            {outStock.map(p => <ProductCard key={p.id} p={p} />)}
          </div>
        </div>
      )}
      {filtered.length === 0 && (
        <div className="text-center py-16 text-slate-400">
          <Package size={40} className="mx-auto mb-3 opacity-30" />
          <p className="font-semibold text-[14px]">{lang === 'th' ? `ไม่พบ "${search}"` : `No results for "${search}"`}</p>
          <button onClick={() => setSearch('')} className="mt-3 text-[12px] text-[#f56522] font-semibold">{lang === 'th' ? 'ล้าง' : 'Clear'}</button>
        </div>
      )}

    </div>
  );
};

export default RequestPage;