import React from 'react';
import { productImage } from './utils';
import { ShoppingBag, TrendingUp, Package, BarChart2, User2, Search, Save } from 'lucide-react';

export const SalesPage = ({ products, sales, departments, lang, onSaveSale }) => {
  const [cart, setCart] = React.useState({});
  const [buyerName, setBuyerName] = React.useState('');
  const [note, setNote] = React.useState('');
  const [search, setSearch] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [tab, setTab] = React.useState('new');
  const [errors, setErrors] = React.useState({});

  const inStock = products.filter(p => p.stock > 0 && (!search || p.name.toLowerCase().includes(search.toLowerCase())));
  const outStock = products.filter(p => p.stock === 0 && (!search || p.name.toLowerCase().includes(search.toLowerCase())));

  const totalAmount = Object.entries(cart).reduce((s, [id, qty]) => {
    const p = products.find(p => p.id === id);
    return s + (p ? p.price * qty : 0);
  }, 0);
  const totalQty = Object.values(cart).reduce((s, q) => s + q, 0);

  const handleCard = (p) => {
    if (p.stock === 0) return;
    setCart(prev => ({ ...prev, [p.id]: (prev[p.id] || 0) + 1 <= p.stock ? (prev[p.id] || 0) + 1 : prev[p.id] || 0 }));
  };

  const handleSave = async () => {
    const newErrors = {};
    if (!buyerName.trim()) newErrors.buyerName = lang === 'th' ? 'กรุณาระบุชื่อผู้ซื้อ' : 'Buyer name is required';
    if (!note.trim()) newErrors.note = lang === 'th' ? 'กรุณาระบุหมายเหตุ/วัตถุประสงค์' : 'Note is required';
    if (totalQty === 0) newErrors.cart = lang === 'th' ? 'กรุณาเลือกสินค้าอย่างน้อย 1 รายการ' : 'Please select at least 1 item';
    if (Object.keys(newErrors).length > 0) { setErrors(newErrors); return; }
    setErrors({});
    setSaving(true);
    const items = Object.entries(cart).map(([id, qty]) => {
      const p = products.find(p => p.id === id);
      return { productId: id, productName: p.name, quantity: qty, price: p.price, totalPrice: p.price * qty, unit: p.unit };
    });
    await onSaveSale({ buyerName: buyerName.trim(), items, totalAmount, totalQty, note: note.trim() });
    setCart({}); setBuyerName(''); setNote(''); setSaving(false);
    setTab('history');
  };

  // stats
  const totalSalesAmount = sales.reduce((s, sale) => s + (sale.totalAmount || 0), 0);
  const totalSalesQty = sales.reduce((s, sale) => s + (sale.totalQty || 0), 0);
  const topSaleItems = React.useMemo(() => {
    const map = {};
    sales.forEach(sale => {
      (sale.items || []).forEach(item => {
        if (!map[item.productId]) map[item.productId] = { name: item.productName, qty: 0 };
        map[item.productId].qty += item.quantity;
      });
    });
    return Object.values(map).sort((a, b) => b.qty - a.qty).slice(0, 5);
  }, [sales]);
  const topMax = Math.max(...topSaleItems.map(i => i.qty), 1);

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
          {productImage(p)
            ? <img src={productImage(p)} alt={p.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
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

      {/* Header + Tabs */}
      <div className="flex justify-between items-end gap-4">
        <div>
          <h3 className="text-xl font-black text-slate-800 uppercase flex items-center gap-3">
            <ShoppingBag className="text-[#f56522]" size={26} />
            {lang === 'th' ? 'บันทึกการขาย' : 'Sales'}
          </h3>
          <p className="text-[11px] font-bold text-slate-400 mt-1">
            {lang === 'th' ? 'ขายสินค้าให้คนนอก หักงบ PR' : 'External sales'}
          </p>
        </div>
        <div className="flex gap-2">
          {['new', 'history'].map(t => (
            <button key={t} onClick={() => setTab(t)}
              className={`px-4 py-2 rounded-full text-[12px] font-bold transition-all
                ${tab === t ? 'bg-[#f56522] text-white' : 'bg-white border border-slate-200 text-slate-500'}`}>
              {t === 'new' ? (lang === 'th' ? '+ บันทึกการขาย' : 'New Sale') : (lang === 'th' ? 'ประวัติการขาย' : 'History')}
            </button>
          ))}
        </div>
      </div>

      {tab === 'new' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

          {/* สินค้า POS style */}
          <div className="lg:col-span-2 space-y-4">
            {/* Search */}
            <div className="relative">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input type="text" value={search} onChange={e => setSearch(e.target.value)}
                placeholder={lang === 'th' ? 'ค้นหาสินค้า...' : 'Search...'}
                className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-[12px] text-[13px] outline-none focus:border-[#f56522]" />
            </div>

            {errors.cart && <p className="text-[12px] text-rose-500 font-semibold">⚠ {errors.cart}</p>}

            {/* In-stock grid */}
            {inStock.length > 0 && (
              <div>
                <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-3">
                  {lang === 'th' ? `สินค้าที่ขายได้ (${inStock.length})` : `Available (${inStock.length})`}
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '14px' }}>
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
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '14px' }}>
                  {outStock.map(p => <ProductCard key={p.id} p={p} />)}
                </div>
              </div>
            )}
          </div>

          {/* ฟอร์ม + สรุป */}
          <div className="space-y-4">
            <div className="bg-white border border-slate-100 rounded-[20px] p-5 shadow-sm sticky top-4">
              <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-4">
                {lang === 'th' ? 'รายละเอียดการขาย' : 'Sale Details'}
              </p>

              {/* ชื่อผู้ซื้อ — บังคับกรอก */}
              <div className="mb-3">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest block mb-1.5">
                  {lang === 'th' ? 'ชื่อผู้ซื้อ' : 'Buyer Name'} <span className="text-rose-500">*</span>
                </label>
                <input type="text" value={buyerName} onChange={e => { setBuyerName(e.target.value); setErrors(p => ({ ...p, buyerName: '' })); }}
                  placeholder={lang === 'th' ? 'ชื่อ-นามสกุล หรือองค์กร' : 'Name or organization'}
                  className={`w-full px-4 py-3 border rounded-[12px] text-[13px] font-semibold outline-none transition-all
                    ${errors.buyerName ? 'border-rose-400 bg-rose-50 focus:border-rose-500' : 'border-slate-200 bg-slate-50 focus:border-[#f56522]'}`} />
                {errors.buyerName && <p className="text-[11px] text-rose-500 mt-1">{errors.buyerName}</p>}
              </div>

              {/* หมายเหตุ — บังคับกรอก */}
              <div className="mb-4">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest block mb-1.5">
                  {lang === 'th' ? 'หมายเหตุ/วัตถุประสงค์' : 'Note / Purpose'} <span className="text-rose-500">*</span>
                </label>
                <input type="text" value={note} onChange={e => { setNote(e.target.value); setErrors(p => ({ ...p, note: '' })); }}
                  placeholder={lang === 'th' ? 'เช่น งานอบรม, โครงการ xxx...' : 'e.g. Training event, Project xxx'}
                  className={`w-full px-4 py-3 border rounded-[12px] text-[13px] font-semibold outline-none transition-all
                    ${errors.note ? 'border-rose-400 bg-rose-50 focus:border-rose-500' : 'border-slate-200 bg-slate-50 focus:border-[#f56522]'}`} />
                {errors.note && <p className="text-[11px] text-rose-500 mt-1">{errors.note}</p>}
              </div>

              {/* สินค้าที่เลือก */}
              {totalQty > 0 && (
                <div className="space-y-1.5 mb-4 max-h-40 overflow-y-auto">
                  {Object.entries(cart).map(([id, qty]) => {
                    const p = products.find(p => p.id === id);
                    if (!p) return null;
                    return (
                      <div key={id} className="flex justify-between items-center py-1.5 border-b border-slate-50">
                        <span className="text-[12px] font-semibold text-slate-700 truncate flex-1">{p.name}</span>
                        <div className="flex items-center gap-2 ml-2 shrink-0">
                          <button onClick={() => setCart(prev => { const n = { ...prev }; if (n[id] > 1) n[id]--; else delete n[id]; return n; })}
                            className="w-5 h-5 rounded-full bg-slate-100 text-slate-500 text-[10px] flex items-center justify-center hover:bg-rose-100 hover:text-rose-500">−</button>
                          <span className="text-[12px] font-black font-mono w-6 text-center">{qty}</span>
                          <button onClick={() => setCart(prev => ({ ...prev, [id]: Math.min((prev[id] || 0) + 1, p.stock) }))}
                            className="w-5 h-5 rounded-full bg-slate-100 text-slate-500 text-[10px] flex items-center justify-center hover:bg-orange-100 hover:text-[#f56522]">+</button>
                        </div>
                        <span className="text-[12px] font-black font-mono text-[#f56522] ml-2 shrink-0">฿{(p.price * qty).toLocaleString()}</span>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* ยอดรวม */}
              <div className="flex justify-between items-center p-3 bg-slate-50 rounded-[12px] mb-4">
                <span className="text-[12px] font-black text-slate-500">{lang === 'th' ? 'รวมทั้งหมด' : 'Total'}</span>
                <div className="text-right">
                  <p className="text-[22px] font-black font-mono text-[#f56522] leading-none">{totalQty} <span className="text-[12px] text-slate-400">ชิ้น</span></p>
                  <p className="text-[13px] font-bold font-mono text-slate-500">฿{totalAmount.toLocaleString()}</p>
                </div>
              </div>

              <button onClick={handleSave} disabled={saving}
                className="w-full py-4 bg-slate-900 hover:bg-black disabled:opacity-40 text-white font-black rounded-[14px] text-[13px] uppercase tracking-widest transition-all active:scale-95 flex items-center justify-center gap-2">
                <Save size={16} /> {lang === 'th' ? 'บันทึกการขาย' : 'Save Sale'}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-100 rounded-[20px] p-5 shadow-sm">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">{lang === 'th' ? 'ยอดขายรวม' : 'Total Sales'}</p>
              <p className="text-[24px] font-black font-mono text-[#f56522]">฿{totalSalesAmount.toLocaleString()}</p>
            </div>
            <div className="bg-white border border-slate-100 rounded-[20px] p-5 shadow-sm">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">{lang === 'th' ? 'สินค้าที่ขายรวม' : 'Items Sold'}</p>
              <p className="text-[24px] font-black font-mono text-slate-800">{totalSalesQty} <span className="text-[13px] text-slate-400">ชิ้น</span></p>
            </div>
            <div className="bg-white border border-slate-100 rounded-[20px] p-5 shadow-sm">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">{lang === 'th' ? 'จำนวนรายการ' : 'Transactions'}</p>
              <p className="text-[24px] font-black font-mono text-slate-800">{sales.length} <span className="text-[13px] text-slate-400">{lang === 'th' ? 'รายการ' : 'sales'}</span></p>
            </div>
          </div>

          {/* สินค้าขายดี */}
          {topSaleItems.length > 0 && (
            <div className="bg-white border border-slate-100 rounded-[20px] p-5 shadow-sm">
              <h4 className="text-[12px] font-black text-slate-800 uppercase tracking-widest flex items-center gap-2 mb-4">
                <BarChart2 size={15} className="text-[#f56522]" /> {lang === 'th' ? 'สินค้าขายดี' : 'Top Items'}
              </h4>
              <div className="space-y-3">
                {topSaleItems.map((item, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <span className="w-6 h-6 bg-slate-50 text-slate-400 rounded-full flex items-center justify-center text-[10px] font-black shrink-0">{i+1}</span>
                    <span className="flex-1 text-[13px] font-semibold text-slate-700 truncate">{item.name}</span>
                    <div className="w-28 h-2 bg-slate-100 rounded-full overflow-hidden shrink-0">
                      <div className="h-full bg-[#f56522] rounded-full" style={{ width: `${(item.qty / topMax) * 100}%` }} />
                    </div>
                    <span className="text-[12px] font-black text-[#f56522] w-12 text-right shrink-0">{item.qty} {lang === 'th' ? 'ชิ้น' : 'pcs'}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ประวัติ */}
          <div className="bg-white border border-slate-100 rounded-[20px] p-5 shadow-sm">
            <h4 className="text-[12px] font-black text-slate-800 uppercase tracking-widest mb-4 flex items-center gap-2">
              <TrendingUp size={15} className="text-[#f56522]" /> {lang === 'th' ? 'ประวัติการขายทั้งหมด' : 'All Sales'}
            </h4>
            <div className="space-y-3">
              {[...sales].reverse().map(sale => (
                <div key={sale.id} className="p-4 bg-slate-50 rounded-[14px] border border-slate-100">
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <p className="text-[13px] font-black text-slate-800 flex items-center gap-1.5">
                        <User2 size={13} className="text-[#f56522]" /> {sale.buyerName}
                      </p>
                      {sale.note && <p className="text-[11px] text-slate-400 mt-0.5">📋 {sale.note}</p>}
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] text-slate-400 font-mono">
                        {sale.timestamp?.seconds ? new Date(sale.timestamp.seconds*1000).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' }) : '-'}
                      </p>
                      <p className="text-[14px] font-black font-mono text-[#f56522]">฿{sale.totalAmount?.toLocaleString()}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(sale.items || []).map((item, i) => (
                      <span key={i} className="text-[10px] font-bold bg-white border border-slate-200 text-slate-600 px-2 py-1 rounded-lg">
                        {item.productName} ×{item.quantity}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
              {sales.length === 0 && <p className="text-[12px] text-slate-300 text-center py-8">{lang === 'th' ? 'ยังไม่มีประวัติการขาย' : 'No sales yet'}</p>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SalesPage;