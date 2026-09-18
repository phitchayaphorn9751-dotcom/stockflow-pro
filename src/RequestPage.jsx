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
  const [note, setNote] = React.useState('');
  const [errors, setErrors] = React.useState({});
  const [posModal, setPosModal] = React.useState({ open: false, product: null, qty: 1 });

  React.useEffect(() => {
    if (registerReview) registerReview(() => handleReview);
  }, [mode, proxyUser, cartItemCount]);

  const filtered = products.filter(p => p.active !== false && (!search || p.name.toLowerCase().includes(search.toLowerCase())));
  // เรียงของเหลือเยอะสุดขึ้นก่อน (เท่ากันเรียงตามชื่อ) — กติกาเดียวกับหน้าจัดการคลังและหน้าแรก
  const byStock = (a, b) => (b.stock || 0) - (a.stock || 0) || (a.name || '').localeCompare(b.name || '', 'th');
  const inStock  = filtered.filter(p => p.stock > 0).sort(byStock);
  const outStock = filtered.filter(p => p.stock === 0).sort((a, b) => (a.name || '').localeCompare(b.name || '', 'th'));


  const handleModeChange = (m) => {
    if (onModeChange) onModeChange(m);
    setProxyUser(null);
    setNote(''); setErrors({}); setCart({}); setIsCartOpen(false);
    if (setCustomSalePrices) setCustomSalePrices({});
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
    // ไม่ validate แผนก/ชื่อที่นี่แล้ว — ย้ายไปกรอก+ยืนยันที่ popup ตรวจสอบใบเบิกแทน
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
        const effectivePrice = (isSaleMode && posModal.price !== '' && posModal.price != null) ? Number(posModal.price) : unitPrice;
        const qtyNum = parseInt(posModal.qty) || 0;
        const gallery = (pm.images && pm.images.length > 0) ? pm.images : (pm.imageUrl ? [pm.imageUrl] : []);
        const closePos = () => setPosModal({ open: false, product: null, qty: 1 });
        const accentBtn = isSaleMode ? 'bg-blue-600 hover:bg-blue-700 shadow-blue-200' : 'bg-[#f56522] hover:bg-orange-600 shadow-orange-200';
        return (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center z-[120] sm:p-4"
          onClick={e => { if (e.target === e.currentTarget) closePos(); }}>
          <div className="bg-white rounded-t-[28px] sm:rounded-[28px] w-full max-w-md shadow-2xl text-slate-800 max-h-[94vh] flex flex-col overflow-hidden">

            {/* เนื้อหาเลื่อนได้ */}
            <div className="overflow-y-auto custom-scrollbar flex-1">
              {/* รูปสินค้า */}
              <div className="relative bg-slate-50 px-6 pt-6 pb-4">
                <button onClick={closePos}
                  className="absolute top-3 right-3 w-9 h-9 bg-white hover:bg-slate-100 rounded-full text-slate-500 shadow-sm border border-slate-100 flex items-center justify-center z-10"><X size={18} /></button>
                <ImageGallery images={gallery} alt={pm.name} heightClass="h-52" fit="contain" />
              </div>

              <div className="px-6 pt-5 pb-4 space-y-4">
                {/* ชื่อ + ราคา + คงเหลือ */}
                <div>
                  <h3 className="text-[19px] font-black leading-snug">{pm.name}</h3>
                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    <span className="text-[20px] font-black font-mono text-[#f56522] leading-none">฿{unitPrice.toLocaleString()}</span>
                    <span className="text-[12px] font-semibold text-slate-400">/ {pm.unit} · {isSaleMode ? (lang === 'th' ? 'ราคาขายตั้งต้น' : 'List price') : (lang === 'th' ? 'ราคาเบิก' : 'Price')}</span>
                    <span className={`ml-auto text-[11px] font-black px-2.5 py-1 rounded-full ${pm.stock < 10 ? 'bg-amber-50 text-amber-600' : 'bg-emerald-50 text-emerald-600'}`}>
                      {lang === 'th' ? 'เหลือ' : 'Left'} {pm.stock.toLocaleString()} {pm.unit}
                    </span>
                  </div>
                </div>

                {/* รายละเอียดสินค้า */}
                {pm.description && (
                  <div className="bg-slate-50 rounded-[14px] px-4 py-3">
                    <p className="text-[11px] font-black text-slate-400 uppercase tracking-wider mb-1">{lang === 'th' ? 'รายละเอียด' : 'Details'}</p>
                    <p className="text-[13px] text-slate-600 leading-relaxed whitespace-pre-wrap">{pm.description}</p>
                  </div>
                )}

                {/* ราคาขายยืดหยุ่น (เฉพาะโหมดขาย) */}
                {isSaleMode && (
                  <div>
                    <label className="text-[11px] font-bold text-slate-500 block mb-1.5">{lang === 'th' ? 'ราคาขายต่อหน่วย (แก้ได้)' : 'Sale price per unit (editable)'}</label>
                    <div className="flex items-center bg-white border border-slate-200 rounded-[12px] focus-within:border-blue-400 focus-within:ring-2 focus-within:ring-blue-100 overflow-hidden">
                      <span className="pl-3.5 text-[16px] font-black text-slate-400">฿</span>
                      <input type="number" min="0" step="0.01" value={posModal.price ?? ''}
                        onChange={e => setPosModal(p => ({ ...p, price: e.target.value }))}
                        onBlur={() => { if (posModal.price === '' || posModal.price == null) setPosModal(p => ({ ...p, price: String(pm.priceSale ?? pm.price ?? 0) })); }}
                        className="flex-1 min-w-0 px-2 py-2.5 text-[16px] font-black font-mono text-slate-800 outline-none bg-transparent" />
                      <span className="pr-3.5 text-[12px] font-semibold text-slate-400 whitespace-nowrap">/ {pm.unit}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Footer คงที่ — จำนวน + ยอดรวม + ปุ่มเพิ่ม มองเห็นเสมอ */}
            <div className="shrink-0 border-t border-slate-100 px-6 pt-4 pb-6 space-y-4 bg-white">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center bg-slate-100 rounded-full p-1">
                  <button onClick={() => setPosModal(p => ({ ...p, qty: Math.max(1, (parseInt(p.qty) || 1) - 1) }))}
                    className="w-10 h-10 rounded-full bg-white shadow-sm hover:bg-slate-50 flex items-center justify-center text-slate-600 active:scale-95"><Minus size={16} /></button>
                  <input type="number" value={posModal.qty}
                    onChange={e => {
                      const val = e.target.value;
                      if (val === '' || val === '0') { setPosModal(p => ({ ...p, qty: '' })); return; }
                      let v = parseInt(val); if (isNaN(v) || v < 1) v = 1; if (v > pm.stock) v = pm.stock;
                      setPosModal(p => ({ ...p, qty: v }));
                    }}
                    onBlur={() => { if (!posModal.qty || posModal.qty < 1) setPosModal(p => ({ ...p, qty: 1 })); }}
                    className="w-14 text-center text-[20px] font-black font-mono text-slate-800 outline-none bg-transparent" />
                  <button onClick={() => setPosModal(p => ({ ...p, qty: Math.min(pm.stock, (parseInt(p.qty) || 0) + 1) }))}
                    className="w-10 h-10 rounded-full bg-white shadow-sm hover:bg-slate-50 flex items-center justify-center text-slate-600 active:scale-95"><Plus size={16} /></button>
                </div>
                <div className="text-right">
                  <p className="text-[11px] font-bold text-slate-400">{lang === 'th' ? 'ยอดรวม' : 'Total'}</p>
                  <p className="text-[24px] font-black font-mono text-slate-900 leading-none">฿{(effectivePrice * qtyNum).toLocaleString()}</p>
                </div>
              </div>
              <button onClick={confirmPosModal}
                className={`w-full py-3.5 rounded-[14px] font-black text-white text-[14px] shadow-lg active:scale-95 flex items-center justify-center gap-2 transition-all ${accentBtn}`}>
                <ShoppingCart size={17} /> {isSaleMode ? (lang === 'th' ? 'เพิ่มลงตะกร้าขาย' : 'Add to sale') : (lang === 'th' ? 'เพิ่มลงตะกร้า' : 'Add to Cart')}
              </button>
            </div>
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

          {/* proxy — กรอกชื่อ/แผนกที่หน้าตรวจสอบใบเบิก (popup) แทน ไม่ต้องเลือกที่นี่ */}
          {mode === 'proxy' && (
            <div className="pt-3 border-t border-slate-100">
              <p className="text-[11px] text-slate-400 font-semibold">
                {lang === 'th' ? '* เลือกสินค้าที่ต้องการเบิกแทน แล้วกรอกชื่อและแผนกในขั้นตอนตรวจสอบใบเบิก' : '* Add items to cart, then enter name & dept at checkout.'}
              </p>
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