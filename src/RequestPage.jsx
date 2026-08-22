import React from 'react';
import { Package, User2, ChevronDown, X, CheckCircle2, Search, Loader2, Plus, Minus, ShoppingCart } from 'lucide-react';
import { ImageGallery } from './components.jsx';
import { productImage } from './utils';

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
  onSaveSale, mode, onModeChange,
  saleConfirmOpen, setSaleConfirmOpen,
  requests, sales, registerReview,
  reqClosed,
  customSalePrices, setCustomSalePrices,
}) => {
  // mode ถือไว้ที่ App ตัวเดียว (self / proxy / sale)
  // เดิมเก็บ state ซ้ำในนี้ → สลับแท็บแล้วคอมโพเนนต์ unmount ค่ารีเซ็ตเป็น 'self'
  // แต่ App ยังจำ 'sale' อยู่ → กดส่งแล้วถูกบันทึกเป็นการขายแทนใบเบิก
  const [search, setSearch] = React.useState('');
  const [deptSelect, setDeptSelect] = React.useState('');
  const [note, setNote] = React.useState('');
  const [errors, setErrors] = React.useState({});
  const [posModal, setPosModal] = React.useState({ open: false, product: null, qty: 1 });

  React.useEffect(() => {
    if (registerReview) registerReview(() => handleReview);
  }, [mode, proxyUser, cartItemCount, deptSelect]);

  const filtered = products.filter(p => p.active !== false && (!search || p.name.toLowerCase().includes(search.toLowerCase())));
  // เรียงของเหลือเยอะสุดขึ้นก่อน (เท่ากันเรียงตามชื่อ) — กติกาเดียวกับหน้าจัดการคลังและหน้าแรก
  const byStock = (a, b) => (b.stock || 0) - (a.stock || 0) || (a.name || '').localeCompare(b.name || '', 'th');
  const inStock  = filtered.filter(p => p.stock > 0).sort(byStock);
  const outStock = filtered.filter(p => p.stock === 0).sort((a, b) => (a.name || '').localeCompare(b.name || '', 'th'));

  const usersInDept = React.useMemo(() => {
    if (!deptSelect || !allUsers) return [];
    return allUsers.filter(u => u.dept === deptSelect && u.uid !== user?.uid);
  }, [deptSelect, allUsers, user]);

  const handleModeChange = (m) => {
    if (onModeChange) onModeChange(m);
    setProxyUser(null); setDeptSelect('');
    setNote(''); setErrors({}); setCart({}); setIsCartOpen(false);
    if (setCustomSalePrices) setCustomSalePrices({}); // ราคาขายที่แก้ไว้ ไม่ควรข้ามโหมด
  };

  const handleCard = (p) => {
    if (p.stock === 0) return;
    // ราคาเริ่มต้นในช่อง = ราคาที่เคยแก้ (ถ้ามี) หรือราคาขายตั้งต้น
    const initPrice = (customSalePrices && customSalePrices[p.id] != null && customSalePrices[p.id] !== '')
      ? customSalePrices[p.id]
      : (p.priceSale ?? p.price ?? 0);
    setPosModal({ open: true, product: p, qty: cart[p.id] || 1, price: String(initPrice) });
  };

  const confirmPosModal = () => {
    const { product: p } = posModal;
    const qty = parseInt(posModal.qty) || 1;
    if (qty < 1 || qty > p.stock) return;
    setCart(prev => ({ ...prev, [p.id]: qty }));
    // เก็บราคาที่แก้ (เฉพาะโหมดขาย)
    if (mode === 'sale' && setCustomSalePrices) {
      const np = (posModal.price === '' || posModal.price == null) ? (p.priceSale ?? p.price ?? 0) : Number(posModal.price);
      setCustomSalePrices(prev => ({ ...prev, [p.id]: np }));
    }
    setIsCartOpen(true);
    setPosModal({ open: false, product: null, qty: 1 });
  };

  const handleReview = () => {
    const newErrors = {};
    // โหมดเบิก (self/proxy): ถ้าปิดรับใบเบิก → หยุด
    if (mode !== 'sale' && reqClosed) {
      newErrors.cart = lang === 'th' ? 'ขณะนี้ปิดรับใบเบิก (นอกช่วงเปิดเบิก)' : 'Requisition is closed';
      setErrors(newErrors);
      return;
    }
    if (mode === 'proxy') {
      if (!deptSelect) newErrors.dept = lang === 'th' ? 'กรุณาเลือกแผนก' : 'Select department';
    }
    if (cartItemCount === 0) newErrors.cart = lang === 'th' ? 'กรุณาเลือกสินค้าอย่างน้อย 1 รายการ' : 'Select at least 1 item';
    if (Object.keys(newErrors).length > 0) { setErrors(newErrors); return; }
    setErrors({});
    setShowSummaryModal(true);
  };

  const modes = isAdmin
    ? [
        { id: 'self',  label: lang === 'th' ? '👤 เบิกตัวเอง' : '👤 Self' },
        { id: 'proxy', label: lang === 'th' ? '👥 เบิกแทน'    : '👥 On Behalf' },
        { id: 'sale',  label: lang === 'th' ? '🛒 ขาย'        : '🛒 Sell' },
      ]
    : [];

  const ProductCard = ({ p }) => {
    const qty = cart[p.id] || 0;
    const isOut = p.stock === 0;
    return (
      <div onClick={() => handleCard(p)} style={{ cursor: isOut ? 'not-allowed' : 'pointer' }}
        className={`bg-white border-2 rounded-[18px] p-4 transition-all group flex flex-col relative overflow-hidden
          ${isOut ? 'border-slate-100 opacity-50' : qty > 0 ? 'border-[#f56522] shadow-lg shadow-orange-100' : 'border-slate-100 hover:border-orange-300 hover:shadow-md'}`}>
        {qty > 0 && <div className="absolute top-0 right-0 bg-[#f56522] text-white text-[11px] font-bold px-2.5 py-1 rounded-bl-[12px] z-10">×{qty}</div>}
        <div className="w-full mb-3 rounded-[12px] overflow-hidden bg-slate-50 flex items-center justify-center border border-slate-100 shrink-0 relative" style={{ aspectRatio: '1/1' }}>
          {productImage(p)
            ? <>
                <img src={productImage(p)} alt={p.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                {p.images?.length > 1 && (
                  <span className="absolute bottom-1.5 right-1.5 bg-black/55 text-white text-[9px] font-black px-1.5 py-0.5 rounded-full">{p.images.length} รูป</span>
                )}
              </>
            : <div className={`w-11 h-11 rounded-[12px] flex items-center justify-center ${isOut ? 'bg-slate-100 text-slate-300' : qty > 0 ? 'bg-[#f56522] text-white' : 'bg-orange-50 text-[#f56522]'}`}><Package size={22} /></div>}
        </div>
        <div className="flex-1 flex flex-col">
          <p className="font-semibold text-[13px] text-slate-800 leading-snug line-clamp-2 mb-3">{p.name}</p>
          <div className="mt-auto flex items-end justify-between gap-1 pt-2 border-t border-slate-100">
            <div>
              <p className="text-[10px] text-slate-400 mb-0.5">{mode === 'sale' ? (lang === 'th' ? 'ราคาขาย' : 'Sale price') : (lang === 'th' ? 'ราคา/หน่วย' : 'Price/unit')}</p>
              <p className="text-[14px] font-bold font-mono text-[#f56522]">฿{(mode === 'sale' ? (p.priceSale ?? p.price ?? 0) : (p.priceRequisition ?? p.price ?? 0)).toLocaleString()}</p>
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

      {/* แบนเนอร์ปิดรับใบเบิก (เฉพาะโหมดเบิก) */}
      {mode !== 'sale' && reqClosed && (
        <div className="bg-rose-50 border border-rose-200 rounded-[16px] p-4 flex items-start gap-3">
          <div className="w-9 h-9 rounded-[10px] bg-rose-500 text-white flex items-center justify-center shrink-0 text-[18px] font-black">!</div>
          <div>
            <p className="text-[13px] font-black text-rose-700">{lang === 'th' ? 'ขณะนี้ปิดรับใบเบิก' : 'Requisition closed'}</p>
            <p className="text-[11px] text-rose-500 mt-0.5 leading-relaxed">
              {lang === 'th'
                ? 'อยู่นอกช่วงเปิดเบิกตามวงจรปีงบ · หากต้องการเปิด ให้ admin เปิดสวิตช์ "เปิดเบิก" ที่หน้าตั้งค่า'
                : 'Outside the requisition phase. Admin can open the "requisition" switch in settings.'}
            </p>
          </div>
        </div>
      )}

      {/* POS Popup */}
      {posModal.open && posModal.product && (() => {
        const pm = posModal.product;
        const isSaleMode = mode === 'sale';
        const unitPrice = isSaleMode ? (pm.priceSale ?? pm.price ?? 0) : (pm.priceRequisition ?? pm.price ?? 0);
        const gallery = (pm.images && pm.images.length > 0) ? pm.images : (pm.imageUrl ? [pm.imageUrl] : []);
        return (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[120] p-6">
          <div className="bg-white rounded-[28px] p-7 w-full max-w-sm shadow-2xl relative text-slate-800 max-h-[90vh] overflow-y-auto">
            <button onClick={() => setPosModal({ open: false, product: null, qty: 1 })}
              className="absolute top-4 right-4 p-2 hover:bg-slate-50 rounded-xl text-slate-400 z-10"><X size={20} /></button>

            {/* รูปสินค้า — แสดงเต็มใบไม่ครอป · หลายรูปปัดนิ้ว/กดลูกศรเลื่อนได้ */}
            <div className="mb-4">
              <ImageGallery images={gallery} alt={pm.name} heightClass="h-56" fit="contain" />
            </div>

            <h3 className="text-[18px] font-black text-center mb-2">{pm.name}</h3>
            <div className="flex justify-center mb-3">
              <div className="bg-orange-50 border border-orange-100 rounded-[12px] px-4 py-2 text-center">
                <p className="text-[15px] font-black text-[#f56522] font-mono leading-none">
                  ฿{unitPrice.toLocaleString()}<span className="text-[11px] font-bold text-slate-400 ml-1">/ {pm.unit}</span>
                </p>
                <p className="text-[10px] font-semibold text-slate-400 mt-1">
                  {isSaleMode ? (lang === 'th' ? 'ราคาขายตั้งต้น' : 'List price') : (lang === 'th' ? 'ราคาเบิก' : 'Price')} · {lang === 'th' ? 'เหลือ' : 'Left'} {pm.stock} {pm.unit}
                </p>
              </div>
            </div>

            {/* รายละเอียดสินค้า */}
            {pm.description && (
              <div className="bg-slate-50 rounded-[12px] p-3 mb-4">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1">{lang === 'th' ? 'รายละเอียด' : 'Details'}</p>
                <p className="text-[12px] text-slate-600 leading-relaxed whitespace-pre-wrap">{pm.description}</p>
              </div>
            )}

            {/* ราคาขายยืดหยุ่น — แก้ราคาต่อหน่วยได้ (เฉพาะโหมดขาย) */}
            {isSaleMode && (
              <div className="bg-indigo-50 border border-indigo-100 rounded-[12px] p-3 mb-4">
                <label className="text-[10px] font-black text-indigo-500 uppercase tracking-wider block mb-1.5">{lang === 'th' ? 'ราคาขายต่อหน่วย (แก้ได้)' : 'Sale price/unit (editable)'}</label>
                <div className="flex items-center gap-2">
                  <span className="text-[16px] font-black text-indigo-600">฿</span>
                  <input type="number" min="0" step="0.01" value={posModal.price ?? ''}
                    onChange={e => setPosModal(p => ({ ...p, price: e.target.value }))}
                    onBlur={() => { if (posModal.price === '' || posModal.price == null) setPosModal(p => ({ ...p, price: String(pm.priceSale ?? pm.price ?? 0) })); }}
                    className="flex-1 bg-white border border-indigo-200 rounded-[10px] px-3 py-2 text-[16px] font-black font-mono text-slate-800 outline-none focus:border-indigo-400" />
                  <span className="text-[12px] text-slate-400 font-semibold">/ {pm.unit}</span>
                </div>
              </div>
            )}

            <div className="flex items-center justify-center gap-5 mb-5">
              <button onClick={() => setPosModal(p => ({ ...p, qty: Math.max(1, (parseInt(p.qty) || 1) - 1) }))}
                className="w-12 h-12 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 active:scale-95"><Minus size={18} /></button>
              <input type="number" value={posModal.qty}
                onChange={e => {
                  const val = e.target.value;
                  if (val === '' || val === '0') { setPosModal(p => ({ ...p, qty: '' })); return; }
                  let v = parseInt(val); if (isNaN(v) || v < 1) v = 1; if (v > pm.stock) v = pm.stock;
                  setPosModal(p => ({ ...p, qty: v }));
                }}
                onBlur={() => { if (!posModal.qty || posModal.qty < 1) setPosModal(p => ({ ...p, qty: 1 })); }}
                className="w-20 text-center text-[28px] font-black font-mono text-slate-800 border-b-2 border-[#f56522] outline-none bg-transparent" />
              <button onClick={() => setPosModal(p => ({ ...p, qty: Math.min(pm.stock, (parseInt(p.qty) || 0) + 1) }))}
                className="w-12 h-12 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 active:scale-95"><Plus size={18} /></button>
            </div>
            <div className="bg-orange-50 rounded-[14px] px-5 py-3 flex justify-between items-center mb-5 border border-orange-100">
              <span className="text-[12px] font-black text-orange-800 uppercase tracking-widest">{lang === 'th' ? 'ยอดรวม' : 'Total'}</span>
              <span className="text-[22px] font-black font-mono text-[#f56522]">฿{(((isSaleMode && posModal.price !== '' && posModal.price != null) ? Number(posModal.price) : unitPrice) * (parseInt(posModal.qty) || 0)).toLocaleString()}</span>
            </div>
            <button onClick={confirmPosModal}
              className="w-full bg-[#f56522] hover:bg-orange-600 py-4 rounded-[16px] font-black text-white text-[13px] uppercase tracking-widest shadow-md active:scale-95 flex items-center justify-center gap-2">
              <ShoppingCart size={17} /> {isSaleMode ? (lang === 'th' ? 'เพิ่มลงตะกร้าขาย' : 'Add to sale') : (lang === 'th' ? 'เพิ่มลงตะกร้า' : 'Add to Cart')}
            </button>
          </div>
        </div>
        );
      })()}

      {/* ── Admin Mode + Form ── */}
      {isAdmin && (
        <div className="bg-white border border-slate-100 rounded-[20px] p-5 shadow-sm space-y-4">
          <div>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">{lang === 'th' ? 'เลือกประเภท' : 'Select Mode'}</p>
            <div className="flex bg-slate-100 p-1 rounded-[14px] gap-1 border border-slate-200">
              {modes.map(m => (
                <button key={m.id} onClick={() => handleModeChange(m.id)}
                  className={`flex-1 py-2.5 rounded-[11px] text-[13px] font-black transition-all
                    ${mode === m.id ? 'bg-white text-slate-800 shadow-sm border border-slate-200' : 'text-slate-500 hover:text-slate-700'}`}>
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* proxy */}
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
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1.5">{lang === 'th' ? 'ชื่อคน (พิมพ์ได้)' : 'Person'}</label>
                  <div className="relative">
                    <input list="proxy-name-list" type="text" value={proxyUser?.name || ''}
                      onChange={e => {
                        const name = e.target.value;
                        if (!name.trim()) { setProxyUser(null); return; }
                        // ถ้าตรงกับคนที่มี account → เก็บ uid/email ด้วย, ไม่งั้นเก็บแค่ชื่อ
                        const match = usersInDept.find(u => (u.name || u.email) === name);
                        setProxyUser(match
                          ? { dept: match.dept, name: match.name, email: match.email || '', uid: match.uid }
                          : { dept: deptSelect, name: name.trim(), email: '', uid: '' });
                        setErrors(p => ({ ...p, proxy: '' }));
                      }}
                      disabled={!deptSelect}
                      placeholder={!deptSelect ? (lang === 'th' ? 'เลือกแผนกก่อน' : 'Select dept first') : (lang === 'th' ? 'พิมพ์ชื่อ หรือเลือกจากรายการ' : 'Type or pick a name')}
                      className="w-full bg-slate-50 border border-slate-200 focus:border-[#f56522] rounded-[12px] px-4 py-3 text-[13px] font-bold outline-none transition-all disabled:opacity-50" />
                    <datalist id="proxy-name-list">
                      {usersInDept.map(u => <option key={u.uid} value={u.name || u.email} />)}
                    </datalist>
                  </div>
                  {proxyUser?.name && <p className="text-[11px] text-emerald-600 font-semibold mt-1 flex items-center gap-1"><CheckCircle2 size={11} /> {lang === 'th' ? 'เบิกในชื่อ' : 'As'}: {proxyUser.name}</p>}
                  <p className="text-[10px] text-slate-400 mt-1">{lang === 'th' ? '* ไม่บังคับ · เว้นว่างได้ (ตัดงบแผนกที่เลือก)' : '* Optional'}</p>
                </div>
              </div>
            </div>
          )}

          {/* sale hint */}
          {mode === 'sale' && (
            <div className="pt-3 border-t border-slate-100">
              <p className="text-[10px] text-slate-400 font-semibold flex items-center gap-1">
                <User2 size={10} /> {lang === 'th' ? 'ผู้ขาย' : 'Sold by'}: {userData?.name || user?.email}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">{lang === 'th' ? '* กรอกชื่อผู้ซื้อและโครงการตอนกดตรวจสอบ' : '* Enter buyer & project at checkout'}</p>
            </div>
          )}

          {errors.cart && <p className="text-[12px] text-rose-500 font-semibold">⚠ {errors.cart}</p>}
        </div>
      )}

      {/* ฝ่ายอื่น — แค่ error cart ถ้ามี */}
      {!isAdmin && errors.cart && (
        <p className="text-[12px] text-rose-500 font-semibold px-1">⚠ {errors.cart}</p>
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