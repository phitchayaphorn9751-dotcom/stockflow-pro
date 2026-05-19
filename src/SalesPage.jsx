import React from 'react';
import { ShoppingBag, Plus, Minus, X, Save, TrendingUp, Package, BarChart2, User2, Search, Trash2 } from 'lucide-react';

// ============================================
// SalesPage — บันทึกการขายสินค้า (Admin only)
// ============================================
export const SalesPage = ({ products, sales, departments, lang, onSaveSale }) => {
  const [cart, setCart] = React.useState({}); // { productId: qty }
  const [buyerName, setBuyerName] = React.useState('');
  const [note, setNote] = React.useState('');
  const [search, setSearch] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [tab, setTab] = React.useState('new'); // 'new' | 'history'

  const inStock = products.filter(p => p.stock > 0 && (!search || p.name.toLowerCase().includes(search.toLowerCase())));
  const totalAmount = Object.entries(cart).reduce((s, [id, qty]) => {
    const p = products.find(p => p.id === id);
    return s + (p ? p.price * qty : 0);
  }, 0);
  const totalQty = Object.values(cart).reduce((s, q) => s + q, 0);

  const handleQty = (id, delta) => {
    const p = products.find(p => p.id === id);
    if (!p) return;
    setCart(prev => {
      const newQty = Math.max(0, Math.min((prev[id] || 0) + delta, p.stock));
      const next = { ...prev };
      if (newQty === 0) delete next[id]; else next[id] = newQty;
      return next;
    });
  };

  const handleSave = async () => {
    if (!buyerName.trim() || totalQty === 0) return;
    setSaving(true);
    const items = Object.entries(cart).map(([id, qty]) => {
      const p = products.find(p => p.id === id);
      return { productId: id, productName: p.name, quantity: qty, price: p.price, totalPrice: p.price * qty, unit: p.unit };
    });
    await onSaveSale({ buyerName: buyerName.trim(), items, totalAmount, totalQty, note: note.trim() });
    setCart({}); setBuyerName(''); setNote(''); setSaving(false);
  };

  // Dashboard ข้อมูลการขาย
  const totalSalesAmount = sales.reduce((s, sale) => s + (sale.totalAmount || 0), 0);
  const totalSalesQty = sales.reduce((s, sale) => s + (sale.totalQty || 0), 0);
  const topSaleItems = React.useMemo(() => {
    const map = {};
    sales.forEach(sale => {
      (sale.items || []).forEach(item => {
        if (!map[item.productId]) map[item.productId] = { name: item.productName, qty: 0, amount: 0 };
        map[item.productId].qty += item.quantity;
        map[item.productId].amount += item.totalPrice;
      });
    });
    return Object.values(map).sort((a, b) => b.qty - a.qty).slice(0, 5);
  }, [sales]);

  const topMax = Math.max(...topSaleItems.map(i => i.qty), 1);

  return (
    <div className="max-w-6xl mx-auto animate-in fade-in duration-500 pb-20 space-y-5">

      {/* Header */}
      <div className="flex justify-between items-end gap-4">
        <div>
          <h3 className="text-xl font-black text-slate-800 uppercase flex items-center gap-3">
            <ShoppingBag className="text-[#f56522]" size={26} />
            {lang === 'th' ? 'บันทึกการขาย' : 'Sales'}
          </h3>
          <p className="text-[11px] font-bold text-slate-400 mt-1">
            {lang === 'th' ? 'ขายสินค้าให้คนนอก หักงบ PR' : 'External sales, deducted from PR budget'}
          </p>
        </div>
        {/* Tabs */}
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
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">

          {/* ซ้าย: เลือกสินค้า */}
          <div className="space-y-4">
            <div className="bg-white border border-slate-100 rounded-[20px] p-5 shadow-sm">
              <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-3">
                {lang === 'th' ? 'เลือกสินค้าที่ขาย' : 'Select Items'}
              </p>
              {/* Search */}
              <div className="relative mb-3">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input type="text" value={search} onChange={e => setSearch(e.target.value)}
                  placeholder={lang === 'th' ? 'ค้นหาสินค้า...' : 'Search...'}
                  className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-[10px] text-[13px] outline-none focus:border-[#f56522]" />
              </div>
              {/* Items */}
              <div className="space-y-2 max-h-72 overflow-y-auto custom-scrollbar">
                {inStock.map(p => (
                  <div key={p.id} className={`flex items-center gap-3 p-3 rounded-[12px] border transition-all
                    ${cart[p.id] ? 'border-[#f56522] bg-orange-50' : 'border-slate-100 bg-slate-50'}`}>
                    <div className="w-9 h-9 rounded-lg overflow-hidden bg-white border border-slate-100 shrink-0 flex items-center justify-center">
                      {p.imageUrl ? <img src={p.imageUrl} className="w-full h-full object-cover" /> : <Package size={14} className="text-slate-300" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-bold text-slate-800 truncate">{p.name}</p>
                      <p className="text-[11px] font-mono text-[#f56522]">฿{p.price.toLocaleString()} / {p.unit}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button onClick={() => handleQty(p.id, -1)} className="w-7 h-7 rounded-full bg-white border border-slate-200 flex items-center justify-center text-slate-400 hover:text-rose-500 transition-colors">
                        <Minus size={12} />
                      </button>
                      <span className="w-8 text-center text-[13px] font-black font-mono text-slate-800">{cart[p.id] || 0}</span>
                      <button onClick={() => handleQty(p.id, 1)} disabled={(cart[p.id] || 0) >= p.stock}
                        className="w-7 h-7 rounded-full bg-white border border-slate-200 flex items-center justify-center text-slate-400 hover:text-[#f56522] transition-colors disabled:opacity-30">
                        <Plus size={12} />
                      </button>
                    </div>
                  </div>
                ))}
                {inStock.length === 0 && (
                  <p className="text-[12px] text-slate-300 text-center py-6">{lang === 'th' ? 'ไม่มีสินค้าในคลัง' : 'No stock'}</p>
                )}
              </div>
            </div>
          </div>

          {/* ขวา: สรุปการขาย */}
          <div className="space-y-4">
            <div className="bg-white border border-slate-100 rounded-[20px] p-5 shadow-sm">
              <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-4">
                {lang === 'th' ? 'ข้อมูลการขาย' : 'Sale Details'}
              </p>

              {/* ชื่อผู้ซื้อ */}
              <div className="mb-3">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1.5">
                  <User2 size={10} className="inline mr-1" />{lang === 'th' ? 'ชื่อผู้ซื้อ *' : 'Buyer Name *'}
                </label>
                <input type="text" value={buyerName} onChange={e => setBuyerName(e.target.value)}
                  placeholder={lang === 'th' ? 'ชื่อ-นามสกุล หรือองค์กร...' : 'Name or organization...'}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-[12px] text-[13px] font-semibold outline-none focus:border-[#f56522] transition-all" />
              </div>

              {/* หมายเหตุ */}
              <div className="mb-4">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1.5">
                  {lang === 'th' ? 'หมายเหตุ' : 'Note'}
                </label>
                <input type="text" value={note} onChange={e => setNote(e.target.value)}
                  placeholder={lang === 'th' ? 'เช่น งานอบรม, โครงการ xxx...' : 'e.g. Training event...'}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-[12px] text-[13px] font-semibold outline-none focus:border-[#f56522] transition-all" />
              </div>

              {/* รายการที่เลือก */}
              {totalQty > 0 && (
                <div className="space-y-2 mb-4 max-h-40 overflow-y-auto custom-scrollbar">
                  {Object.entries(cart).map(([id, qty]) => {
                    const p = products.find(p => p.id === id);
                    if (!p) return null;
                    return (
                      <div key={id} className="flex justify-between items-center py-1.5 border-b border-slate-50">
                        <span className="text-[12px] font-semibold text-slate-700 truncate flex-1">{p.name}</span>
                        <span className="text-[12px] font-bold font-mono text-slate-500 mx-3">×{qty}</span>
                        <span className="text-[12px] font-black font-mono text-[#f56522] shrink-0">฿{(p.price * qty).toLocaleString()}</span>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* ยอดรวม */}
              <div className="flex justify-between items-center p-4 bg-slate-50 rounded-[14px] mb-4">
                <div>
                  <p className="text-[10px] font-black text-slate-400 uppercase">รวม</p>
                  <p className="text-[24px] font-black font-mono text-slate-800">
                    {totalQty}<span className="text-[13px] text-slate-400 ml-1">ชิ้น</span>
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-black text-slate-400 uppercase">ยอดรวม</p>
                  <p className="text-[20px] font-black font-mono text-[#f56522]">฿{totalAmount.toLocaleString()}</p>
                </div>
              </div>

              {/* ปุ่มบันทึก */}
              <button onClick={handleSave} disabled={saving || !buyerName.trim() || totalQty === 0}
                className="w-full py-4 bg-slate-900 hover:bg-black disabled:opacity-40 text-white font-black rounded-[14px] text-[13px] uppercase tracking-widest transition-all active:scale-95 flex items-center justify-center gap-2">
                <Save size={16} /> {lang === 'th' ? 'บันทึกการขาย' : 'Save Sale'}
              </button>
            </div>
          </div>
        </div>
      ) : (
        // ======= ประวัติการขาย + Dashboard =======
        <div className="space-y-5">

          {/* Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-100 rounded-[20px] p-5 shadow-sm">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">ยอดขายรวม</p>
              <p className="text-[24px] font-black font-mono text-[#f56522]">฿{totalSalesAmount.toLocaleString()}</p>
            </div>
            <div className="bg-white border border-slate-100 rounded-[20px] p-5 shadow-sm">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">สินค้าที่ขายรวม</p>
              <p className="text-[24px] font-black font-mono text-slate-800">{totalSalesQty} <span className="text-[13px] text-slate-400">ชิ้น</span></p>
            </div>
            <div className="bg-white border border-slate-100 rounded-[20px] p-5 shadow-sm">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">จำนวนรายการขาย</p>
              <p className="text-[24px] font-black font-mono text-slate-800">{sales.length} <span className="text-[13px] text-slate-400">รายการ</span></p>
            </div>
          </div>

          {/* สินค้าขายดี */}
          {topSaleItems.length > 0 && (
            <div className="bg-white border border-slate-100 rounded-[20px] p-5 shadow-sm">
              <h4 className="text-[12px] font-black text-slate-800 uppercase tracking-widest flex items-center gap-2 mb-4">
                <BarChart2 size={15} className="text-[#f56522]" /> สินค้าขายดี
              </h4>
              <div className="space-y-3">
                {topSaleItems.map((item, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <span className="w-6 h-6 bg-slate-50 text-slate-400 rounded-full flex items-center justify-center text-[10px] font-black shrink-0">{i+1}</span>
                    <span className="flex-1 text-[13px] font-semibold text-slate-700 truncate">{item.name}</span>
                    <div className="w-28 h-2 bg-slate-100 rounded-full overflow-hidden shrink-0">
                      <div className="h-full bg-[#f56522] rounded-full" style={{ width: `${(item.qty / topMax) * 100}%` }} />
                    </div>
                    <span className="text-[12px] font-black text-[#f56522] w-12 text-right shrink-0">{item.qty} ชิ้น</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ประวัติการขาย */}
          <div className="bg-white border border-slate-100 rounded-[20px] p-5 shadow-sm">
            <h4 className="text-[12px] font-black text-slate-800 uppercase tracking-widest mb-4 flex items-center gap-2">
              <TrendingUp size={15} className="text-[#f56522]" /> ประวัติการขายทั้งหมด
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
                        {sale.timestamp?.seconds
                          ? new Date(sale.timestamp.seconds * 1000).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' })
                          : '-'}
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
              {sales.length === 0 && (
                <p className="text-[12px] text-slate-300 text-center py-8">ยังไม่มีประวัติการขาย</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SalesPage;
 
