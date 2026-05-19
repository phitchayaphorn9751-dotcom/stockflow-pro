import React from 'react';
import { Package, ShoppingCart, User2, ChevronDown, X, Plus, Minus, CheckCircle2, Search, Save, Loader2 } from 'lucide-react';

// ============================================
// RequestPage — เบิกตัวเอง / เบิกแทน / ขาย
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
  onSaveSale,
}) => {
  const [mode, setMode] = React.useState('self'); // 'self' | 'proxy' | 'sale'
  const [search, setSearch] = React.useState('');
  const [deptSelect, setDeptSelect] = React.useState('');
  const [buyerName, setBuyerName] = React.useState('');
  const [note, setNote] = React.useState('');
  const [errors, setErrors] = React.useState({});
  const [saving, setSaving] = React.useState(false);

  const filtered = products.filter(p => !search || p.name.toLowerCase().includes(search.toLowerCase()));
  const inStock  = filtered.filter(p => p.stock > 0);
  const outStock = filtered.filter(p => p.stock === 0);

  // users ในแผนกที่เลือก (ไม่รวมตัวเอง)
  const usersInDept = React.useMemo(() => {
    if (!deptSelect || !allUsers) return [];
    return allUsers.filter(u => u.dept === deptSelect && u.uid !== user?.uid);
  }, [deptSelect, allUsers, user]);

  // เปลี่ยน mode reset ข้อมูล
  const handleModeChange = (m) => {
    setMode(m);
    setProxyUser(null);
    setDeptSelect('');
    setBuyerName('');
    setNote('');
    setErrors({});
    setCart({});
  };

  // กดการ์ดสินค้า
  const handleCard = (p) => {
    if (p.stock === 0) return;
    setCart(prev => {
      const cur = prev[p.id] || 0;
      if (cur >= p.stock) return prev;
      return { ...prev, [p.id]: cur + 1 };
    });
    setIsCartOpen(true);
  };

  // บันทึกการขาย
  const handleSaveSale = async () => {
    const newErrors = {};
    if (!buyerName.trim()) newErrors.buyerName = lang === 'th' ? 'กรุณาระบุชื่อผู้ซื้อ' : 'Buyer name required';
    if (!note.trim()) newErrors.note = lang === 'th' ? 'กรุณาระบุหมายเหตุ/วัตถุประสงค์' : 'Note required';
    if (cartItemCount === 0) newErrors.cart = lang === 'th' ? 'กรุณาเลือกสินค้าอย่างน้อย 1 รายการ' : 'Select at least 1 item';
    if (Object.keys(newErrors).length > 0) { setErrors(newErrors); return; }
    setErrors({});
    setSaving(true);
    const items = Object.entries(cart).map(([id, qty]) => {
      const p = products.find(p => p.id === id);
      return { productId: id, productName: p.name, quantity: qty, price: p.price, totalPrice: p.price * qty, unit: p.unit };
    });
    await onSaveSale({ buyerName: buyerName.trim(), items, totalAmount: cartTotalAmount, totalQty: cartItemCount, note: note.trim() });
    setCart({}); setBuyerName(''); setNote(''); setSaving(false);
  };

  const modes = [
    { id: 'self', label: lang === 'th' ? '👤 เบิกตัวเอง' : '👤 Self', show: true },
    { id: 'proxy', label: lang === 'th' ? '👥 เบิกแทน' : '👥 On Behalf', show: isAdmin },
    { id: 'sale', label: lang === 'th' ? '🛒 ขาย' : '🛒 Sell', show: isAdmin },
  ].filter(m => m.show);

  const ProductCard = ({ p }) => {
    const qty = cart[p.id] || 0;
    const isOut = p.stock === 0;
    return (
      <div onClick={() => handleCard(p)} style={{ cursor: isOut ? 'not-allowed' : 'pointer' }}
        className={`bg-white border-2 rounded-[18px] p-4 transition-all group flex flex-col relative overflow-hidden
          ${isOut ? 'border-slate-100 opacity-50'
            : qty > 0 ? 'border-[#f56522] shadow-lg shadow-orange-100'
            : 'border-slate-100 hover:border-orange-300 hover:shadow-md'}`}>
        {qty > 0 && (
          <div className="absolute top-0 right-0 bg-[#f56522] text-white text-[11px] font-bold px-2.5 py-1 rounded-bl-[12px] z-10">×{qty}</div>
        )}
        <div className="w-full mb-3 rounded-[12px] overflow-hidden bg-slate-50 flex items-center justify-center border border-slate-100 shrink-0" style={{ aspectRatio: '1/1' }}>
          {p.imageUrl
            ? <img src={p.imageUrl} alt={p.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
            : <div className={`w-11 h-11 rounded-[12px] flex items-center justify-center ${isOut ? 'bg-slate-100 text-slate-300' : qty > 0 ? 'bg-[#f56522] text-white' : 'bg-orange-50 text-[#f56522]'}`}>
                <Package size={22} />
              </div>}
        </div>
        <div className="flex-1 flex flex-col">
          <p className="font-semibold text-[13px] text-slate-800 leading-snug line-clamp-2 mb-3">{p.name}</p>
          <div className="mt-auto flex items-end justify-between gap-1 pt-2 border-t border-slate-100">
            <div>
              <p className="text-[10px] text-slate-400 mb-0.5">{lang === 'th' ? 'ราคา/หน่วย' : 'Price/unit'}</p>
              <p className="text-[14px] font-bold font-mono text-[#f56522]">฿{(p.price || 0).toLocaleString()}</p>
            </div>
            <span className={`text-[10px] font-semibold px-2 py-1 rounded-lg shrink-0
              ${isOut ? 'bg-rose-50 text-rose-500' : p.stock < 10 ? 'bg-orange-50 text-orange-500' : 'bg-emerald-50 text-emerald-600'}`}>
              {isOut ? (lang === 'th' ? 'หมด' : 'Out') : `${p.stock} ${p.unit}`}
            </span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-6xl mx-auto animate-in fade-in duration-500 pb-20 space-y-5">

      {/* Mode selector */}
      <div className="bg-white border border-slate-100 rounded-[20px] p-4 shadow-sm">
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">
          {lang === 'th' ? 'เลือกประเภท' : 'Select Mode'}
        </p>
        <div className="flex gap-2 flex-wrap">
          {modes.map(m => (
            <button key={m.id} onClick={() => handleModeChange(m.id)}
              className={`px-5 py-2.5 rounded-[12px] text-[13px] font-bold transition-all
                ${mode === m.id ? 'bg-[#f56522] text-white shadow-md shadow-orange-100' : 'bg-slate-50 text-slate-500 hover:bg-orange-50 hover:text-[#f56522]'}`}>
              {m.label}
            </button>
          ))}
        </div>

        {/* เบิกแทน — เลือกแผนก + ชื่อ */}
        {mode === 'proxy' && (
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1.5">
                {lang === 'th' ? 'แผนก' : 'Department'} <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <select value={deptSelect} onChange={e => { setDeptSelect(e.target.value); setProxyUser(null); }}
                  className="w-full bg-slate-50 border border-slate-200 rounded-[12px] px-4 py-3 text-[13px] font-bold outline-none focus:border-[#f56522] appearance-none cursor-pointer">
                  <option value="">{lang === 'th' ? '— เลือกแผนก —' : '— Select dept —'}</option>
                  {Object.entries(departments || {}).filter(([id]) => id !== 'pr').map(([id, d]) => (
                    <option key={id} value={id}>{d.name || id}</option>
                  ))}
                </select>
                <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              </div>
            </div>
            {deptSelect && (
              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1.5">
                  {lang === 'th' ? 'ชื่อคน' : 'Person'} <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <select value={proxyUser?.uid || ''} onChange={e => {
                    const u = usersInDept.find(u => u.uid === e.target.value);
                    setProxyUser(u ? { dept: u.dept, name: u.name, email: u.email || '', uid: u.uid } : null);
                  }}
                    className="w-full bg-slate-50 border border-slate-200 rounded-[12px] px-4 py-3 text-[13px] font-bold outline-none focus:border-[#f56522] appearance-none cursor-pointer">
                    <option value="">{lang === 'th' ? '— เลือกชื่อ —' : '— Select person —'}</option>
                    {usersInDept.map(u => <option key={u.uid} value={u.uid}>{u.name || u.email}</option>)}
                  </select>
                  <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                </div>
                {proxyUser && (
                  <p className="text-[11px] text-emerald-600 font-semibold mt-1 flex items-center gap-1">
                    <CheckCircle2 size={11} /> {lang === 'th' ? 'เบิกในชื่อ' : 'Ordering as'}: {proxyUser.name}
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {/* ขาย — ชื่อผู้ซื้อ + หมายเหตุ */}
        {mode === 'sale' && (
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1.5">
                {lang === 'th' ? 'ชื่อผู้ซื้อ' : 'Buyer Name'} <span className="text-rose-500">*</span>
              </label>
              <input type="text" value={buyerName} onChange={e => { setBuyerName(e.target.value); setErrors(p => ({ ...p, buyerName: '' })); }}
                placeholder={lang === 'th' ? 'ชื่อ-นามสกุล หรือองค์กร' : 'Name or organization'}
                className={`w-full px-4 py-3 border rounded-[12px] text-[13px] font-semibold outline-none transition-all
                  ${errors.buyerName ? 'border-rose-400 bg-rose-50' : 'border-slate-200 bg-slate-50 focus:border-[#f56522]'}`} />
              {errors.buyerName && <p className="text-[11px] text-rose-500 mt-1">{errors.buyerName}</p>}
            </div>
            <div>
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1.5">
                {lang === 'th' ? 'หมายเหตุ/วัตถุประสงค์' : 'Note / Purpose'} <span className="text-rose-500">*</span>
              </label>
              <input type="text" value={note} onChange={e => { setNote(e.target.value); setErrors(p => ({ ...p, note: '' })); }}
                placeholder={lang === 'th' ? 'เช่น งานอบรม, โครงการ xxx' : 'e.g. Training, Project xxx'}
                className={`w-full px-4 py-3 border rounded-[12px] text-[13px] font-semibold outline-none transition-all
                  ${errors.note ? 'border-rose-400 bg-rose-50' : 'border-slate-200 bg-slate-50 focus:border-[#f56522]'}`} />
              {errors.note && <p className="text-[11px] text-rose-500 mt-1">{errors.note}</p>}
            </div>
          </div>
        )}

        {errors.cart && <p className="text-[12px] text-rose-500 font-semibold mt-3">⚠ {errors.cart}</p>}
      </div>

      {/* Search */}
      <div className="relative">
        <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
        <input type="text" value={search} onChange={e => setSearch(e.target.value)}
          placeholder={lang === 'th' ? 'ค้นหาพัสดุ...' : 'Search items...'}
          className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-[14px] text-[13px] outline-none focus:border-[#f56522] transition-all" />
        {search && <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"><X size={14} /></button>}
      </div>

      {/* Budget remaining (not for sale mode) */}
      {mode !== 'sale' && (
        <div className={`px-4 py-2.5 rounded-[12px] text-[12px] font-semibold self-start
          ${remainingBudgetAfterCart < 0 ? 'bg-rose-50 text-rose-500 border border-rose-100' : 'bg-white border border-slate-200 text-slate-600'}`}>
          {t.budgetRemaining}: <span className="font-mono font-bold">฿{remainingBudgetAfterCart.toLocaleString()}</span>
        </div>
      )}

      {/* In-stock */}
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

      {/* ปุ่มบันทึกการขาย (เฉพาะ sale mode) */}
      {mode === 'sale' && cartItemCount > 0 && (
        <div className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-40">
          <button onClick={handleSaveSale} disabled={saving}
            className="px-8 py-4 bg-slate-900 hover:bg-black disabled:opacity-40 text-white font-black rounded-full text-[13px] uppercase tracking-widest transition-all active:scale-95 shadow-xl flex items-center gap-2">
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            {lang === 'th' ? `บันทึกการขาย (${cartItemCount} ชิ้น ฿${cartTotalAmount.toLocaleString()})` : `Save Sale (${cartItemCount} pcs)`}
          </button>
        </div>
      )}
    </div>
  );
};

export default RequestPage;
