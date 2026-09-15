import React from 'react';
import { productImage } from './utils';
import { roleLabel } from './permissions';
import {
  LayoutDashboard, Package, ClipboardList, Wallet, History, ShoppingBag,
  Settings, ShoppingCart, LogOut, Globe, BookOpen, X, Minus, Plus, CheckCircle2,
  CalendarDays
} from 'lucide-react';

// ============================================
// Sidebar
// ============================================
export const Sidebar = ({ perms = [], activeTab, setActiveTab, isSidebarOpen, setIsSidebarOpen, setIsCartOpen, userData, departments, auth, fbFunctions, t, lang }) => {
  const nav = (tab) => { setActiveTab(tab); setIsSidebarOpen(false); if (setIsCartOpen) setIsCartOpen(false); };
  const can = (perm) => perms.includes(perm);
  const isAdmin = perms.length > 0;

  const btnClass = (tab) =>
    `w-full flex items-center gap-3 px-4 py-3.5 rounded-[14px] transition-all ${activeTab === tab
      ? 'bg-[#f56522] text-white shadow-md'
      : 'hover:bg-orange-50 hover:text-[#f56522]'}`;

  return (
    <>
      {isSidebarOpen && (
        <div className="fixed inset-0 bg-slate-900/50 z-40 lg:hidden" onClick={() => setIsSidebarOpen(false)} />
      )}
      <aside className={`fixed lg:relative inset-y-0 left-0 w-64 bg-white border-r border-slate-100 flex flex-col h-full shrink-0 z-50 transition-transform duration-300 ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0`}>
        <div className="p-8 flex items-center gap-3">
          <div className="w-10 h-10 bg-[#f56522] rounded-[12px] flex items-center justify-center text-white shadow-lg shadow-orange-100">
            <Package size={22} strokeWidth={2.5} />
          </div>
          <h1 className="text-xl font-black text-slate-900 tracking-tighter uppercase mt-1">
            Stock<span className="text-[#f56522]">Flow</span>
          </h1>
        </div>

        <nav className="flex-1 px-4 space-y-2 mt-2 text-slate-400 font-medium text-[13px] overflow-y-auto custom-scrollbar">
          {isAdmin ? (
            <>
              <p className="text-[8px] font-black text-slate-300 uppercase tracking-[0.2em] px-4 pt-2 pb-1">{t.adminSection}</p>
              {can('reports') && <button onClick={() => nav('dashboard')} className={btnClass('dashboard')}><LayoutDashboard size={18} /> {t.overview}</button>}
              {can('inventory') && <button onClick={() => nav('inventory')} className={btnClass('inventory')}><Package size={18} /> {t.manageInventory}</button>}
              {can('orders') && <button onClick={() => nav('requests')} className={btnClass('requests')}><ClipboardList size={18} /> {t.approveOrders}</button>}
              {can('reports') && <button onClick={() => nav('historyreport')} className={btnClass('historyreport')}><BookOpen size={18} /> {lang === 'th' ? 'รายงานประวัติ' : 'History Report'}</button>}
              {can('settings') && <button onClick={() => nav('settings')} className={btnClass('settings')}><Settings size={18} /> {t.systemSettings}</button>}
              <p className="text-[8px] font-black text-slate-300 uppercase tracking-[0.2em] px-4 pt-4 pb-1">{t.mySection}</p>
              {can('reports')
                ? <button onClick={() => nav('mybudget')} className={btnClass('mybudget')}><Wallet size={18} /> {lang === 'th' ? 'งบของฉัน' : 'My Budget'}</button>
                : <button onClick={() => nav('dashboard')} className={btnClass('dashboard')}><LayoutDashboard size={18} /> {t.overview}</button>}
              <button onClick={() => nav('catalog')} className={btnClass('catalog')}><ShoppingCart size={18} /> {t.posRequisition}</button>
              {can('orders')
                ? <button onClick={() => nav('myrequests')} className={btnClass('myrequests')}><History size={18} /> {t.myHistory}</button>
                : <button onClick={() => nav('requests')} className={btnClass('requests')}><History size={18} /> {t.myHistory}</button>}
              <button onClick={() => nav('procurementplan')} className={btnClass('procurementplan')}><CalendarDays size={18} /> {lang === 'th' ? 'แผนการเบิก' : 'Annual Plan'}</button>
            </>
          ) : (
            <>
              <button onClick={() => nav('dashboard')} className={btnClass('dashboard')}><LayoutDashboard size={18} /> {t.overview}</button>
              <button onClick={() => nav('catalog')} className={btnClass('catalog')}><ShoppingCart size={18} /> {t.posRequisition}</button>
              <button onClick={() => nav('requests')} className={btnClass('requests')}><History size={18} /> {t.myHistory}</button>
              <button onClick={() => nav('procurementplan')} className={btnClass('procurementplan')}><CalendarDays size={18} /> {lang === 'th' ? 'แผนการเบิก' : 'Annual Plan'}</button>
            </>
          )}
        </nav>

        <div className="p-4 border-t border-slate-50 shrink-0">
          <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-[12px] bg-white border border-slate-100 text-[#f56522] shadow-sm flex items-center justify-center font-bold text-sm uppercase shrink-0">
              {userData.name?.substring(0, 2) || 'US'}
            </div>
            <div className="overflow-hidden leading-tight flex-1">
              <p className="text-[12px] font-bold truncate text-slate-800">{userData.name}</p>
              <p className="text-[11px] text-slate-400 truncate mt-0.5">
                {departments[userData.dept]?.name || userData.dept}{isAdmin && ` · ${roleLabel(userData, lang)}`}
              </p>
            </div>
          </div>
          <button
            onClick={async () => { try { await fbFunctions.signOut(auth); } catch(e) { console.error(e); } }}
            className="w-full flex items-center justify-center gap-2 p-3 rounded-[12px] text-slate-400 hover:text-rose-500 hover:bg-rose-50 font-semibold text-[12px] transition-all">
            <LogOut size={15} /> {t.signOut}
          </button>
        </div>
      </aside>
    </>
  );
};

// ============================================
// Header
// ============================================
export const Header = ({ title, lang, setLang, activeTab, isCartOpen, setIsCartOpen, cartItemCount, setIsSidebarOpen, t }) => (
  <header className="shrink-0 px-4 lg:px-12 py-4 lg:py-6 flex justify-between items-center bg-[#fdfdfd]/90 backdrop-blur-sm z-20 border-b border-slate-100 lg:border-none">
    <div className="flex items-center gap-3">
      <button onClick={() => setIsSidebarOpen(true)} className="lg:hidden p-2 rounded-[10px] hover:bg-slate-100 text-slate-500 transition-all">
        <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
          <line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>
        </svg>
      </button>
      <h2 className="text-[18px] lg:text-[24px] font-black text-slate-900 tracking-tight flex items-center gap-3 uppercase">
        <span className="w-2 h-6 lg:w-2.5 lg:h-8 bg-[#f56522] rounded-full hidden lg:block"></span>
        {title}
      </h2>
    </div>
    <div className="flex items-center gap-2 lg:gap-4">
      <button onClick={() => setLang(lang === 'th' ? 'en' : 'th')} className="flex items-center gap-1.5 bg-white border border-slate-200 px-3 lg:px-4 py-2 lg:py-2.5 rounded-xl font-bold text-[11px] text-slate-400 hover:text-[#f56522] transition-all shadow-sm">
        <Globe size={13} /> {lang === 'th' ? 'EN' : 'ไทย'}
      </button>
      {activeTab === 'catalog' && (
        <button onClick={() => setIsCartOpen(!isCartOpen)} className="relative flex items-center gap-2 bg-slate-900 text-white px-3 lg:px-4 py-2 lg:py-2.5 rounded-xl font-semibold text-[12px] hover:bg-black transition-all shadow-md">
          <ShoppingCart size={15} />
          <span className="hidden sm:inline">{lang === 'th' ? 'ตะกร้า' : 'Cart'}</span>
          {cartItemCount > 0 && (
            <span className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-[#f56522] rounded-full text-[10px] font-bold flex items-center justify-center">{cartItemCount}</span>
          )}
        </button>
      )}
    </div>
  </header>
);

// ============================================
// Mobile Bottom Nav
// ============================================
export const MobileBottomNav = ({ perms = [], activeTab, setActiveTab, setIsSidebarOpen, setIsCartOpen, stats, lang }) => {
  const isAdmin = perms.includes('orders') || perms.includes('inventory');
  return (
  <nav className="lg:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-100 z-30 flex items-center justify-around px-2 py-2 shadow-lg">
    {isAdmin ? (
      <>
        <button onClick={() => { setActiveTab('dashboard'); setIsSidebarOpen(false); setIsCartOpen(false); }} className={`flex flex-col items-center gap-0.5 px-3 py-2 rounded-[12px] transition-all ${activeTab === 'dashboard' ? 'text-[#f56522]' : 'text-slate-400'}`}>
          <LayoutDashboard size={20} /><span className="text-[9px] font-semibold">{lang === 'th' ? 'หน้าแรก' : 'Home'}</span>
        </button>
        <button onClick={() => { setActiveTab('requests'); setIsSidebarOpen(false); setIsCartOpen(false); }} className={`flex flex-col items-center gap-0.5 px-3 py-2 rounded-[12px] transition-all relative ${activeTab === 'requests' ? 'text-[#f56522]' : 'text-slate-400'}`}>
          {perms.includes('orders') ? <ClipboardList size={20} /> : <History size={20} />}
          {perms.includes('orders') && stats.pending > 0 && <span className="absolute top-1.5 right-1.5 w-4 h-4 bg-[#f56522] rounded-full text-[8px] font-bold text-white flex items-center justify-center">{stats.pending}</span>}
          <span className="text-[9px] font-semibold">{perms.includes('orders') ? (lang === 'th' ? 'ใบเบิก' : 'Orders') : (lang === 'th' ? 'ประวัติ' : 'History')}</span>
        </button>
        <button onClick={() => { setActiveTab('catalog'); setIsSidebarOpen(false); setIsCartOpen(false); }} className={`flex flex-col items-center gap-0.5 px-3 py-2 rounded-[12px] transition-all ${activeTab === 'catalog' ? 'text-[#f56522]' : 'text-slate-400'}`}>
          <ShoppingCart size={20} /><span className="text-[9px] font-semibold">{lang === 'th' ? 'เบิก' : 'POS'}</span>
        </button>
        {perms.includes('inventory') && (
        <button onClick={() => { setActiveTab('inventory'); setIsSidebarOpen(false); setIsCartOpen(false); }} className={`flex flex-col items-center gap-0.5 px-3 py-2 rounded-[12px] transition-all ${activeTab === 'inventory' ? 'text-[#f56522]' : 'text-slate-400'}`}>
          <Package size={20} /><span className="text-[9px] font-semibold">{lang === 'th' ? 'คลัง' : 'Stock'}</span>
        </button>
        )}
        <button onClick={() => setIsSidebarOpen(true)} className="flex flex-col items-center gap-0.5 px-3 py-2 rounded-[12px] text-slate-400">
          <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg>
          <span className="text-[9px] font-semibold">{lang === 'th' ? 'เพิ่มเติม' : 'More'}</span>
        </button>
      </>
    ) : (
      <>
        <button onClick={() => { setActiveTab('dashboard'); setIsSidebarOpen(false); }} className={`flex flex-col items-center gap-0.5 px-4 py-2 rounded-[12px] transition-all ${activeTab === 'dashboard' ? 'text-[#f56522]' : 'text-slate-400'}`}>
          <LayoutDashboard size={20} /><span className="text-[9px] font-semibold">{lang === 'th' ? 'หน้าแรก' : 'Home'}</span>
        </button>
        <button onClick={() => { setActiveTab('catalog'); setIsSidebarOpen(false); setIsCartOpen(false); }} className={`flex flex-col items-center gap-0.5 px-4 py-2 rounded-[12px] transition-all ${activeTab === 'catalog' ? 'text-[#f56522]' : 'text-slate-400'}`}>
          <ShoppingCart size={20} /><span className="text-[9px] font-semibold">{lang === 'th' ? 'เบิก' : 'POS'}</span>
        </button>
        <button onClick={() => { setActiveTab('requests'); setIsSidebarOpen(false); setIsCartOpen(false); }} className={`flex flex-col items-center gap-0.5 px-4 py-2 rounded-[12px] transition-all ${activeTab === 'requests' ? 'text-[#f56522]' : 'text-slate-400'}`}>
          <History size={20} /><span className="text-[9px] font-semibold">{lang === 'th' ? 'ประวัติ' : 'History'}</span>
        </button>
        <button onClick={() => setIsSidebarOpen(true)} className="flex flex-col items-center gap-0.5 px-4 py-2 rounded-[12px] text-slate-400">
          <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg>
          <span className="text-[9px] font-semibold">{lang === 'th' ? 'เพิ่มเติม' : 'More'}</span>
        </button>
      </>
    )}
  </nav>
  );
};

// ============================================
// Cart Sidebar
// onReview = handleReview จาก RequestPage (ผ่าน registerReview)
// ทั้ง sale และ normal ผ่าน onReview เพื่อ validate ก่อนเสมอ
// ============================================
export const CartSidebar = ({
  cart, products, cartItemCount, cartTotalAmount,
  remainingBudgetAfterCart, isCartOpen, setIsCartOpen,
  updateCartQty, removeCartItem,
  setShowSummaryModal, t, lang,
  saleMode, onSaleConfirm, customSalePrices,
}) => {

  const _salePrice = (p) => {
    const c = customSalePrices && customSalePrices[p.id];
    return (c != null && c !== '') ? Number(c) : (p.priceSale ?? p.price ?? 0);
  };
  // ยอดรวมตามโหมด: ขาย=ราคาขาย(ที่อาจแก้) เบิก=ใช้ cartTotalAmount
  const displayTotal = saleMode
    ? Object.entries(cart).reduce((sum, [id, qty]) => {
        const p = products.find(pr => pr.id === id);
        return sum + (p ? _salePrice(p) * qty : 0);
      }, 0)
    : cartTotalAmount;

  // ปุ่มทุก mode ผ่าน onReview (= onSaleConfirm ที่ App.jsx ผูกกับ onReviewCart)
  // handleReview ใน RequestPage validate proxy ก่อน แล้วค่อยเปิด modal
  const handleReviewClick = () => {
    if (onSaleConfirm) onSaleConfirm();
  };

  const CartItems = () => {
    if (Object.keys(cart).length === 0) return (
      <div className="flex flex-col items-center justify-center h-full text-slate-300 space-y-3">
        <ShoppingCart size={44} strokeWidth={1} />
        <p className="text-[12px] font-semibold">{t.noCartItems}</p>
      </div>
    );

    const cartEntries = Object.keys(cart).map(id => ({
      p: products.find(prod => prod.id === id),
      qty: cart[id],
      id,
    })).filter(e => e.p);

    const inStock  = cartEntries.filter(e => e.p.stock > 0);
    const outStock = cartEntries.filter(e => e.p.stock === 0);

    const CartItem = ({ id, p, qty, isOut = false }) => (
      <div className={`border rounded-[14px] p-3 relative group flex gap-3 transition-all
        ${isOut ? 'bg-rose-50/50 border-rose-100 opacity-60' : 'bg-slate-50 border-slate-100'}`}>
        <button onClick={() => removeCartItem(id)}
          className="absolute -top-1.5 -right-1.5 bg-white border border-slate-200 text-rose-400 rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity shadow-sm z-10">
          <X size={11} />
        </button>
        <div className="w-11 h-11 rounded-[10px] bg-white overflow-hidden flex items-center justify-center shrink-0 border border-slate-100">
          {productImage(p) ? <img src={productImage(p)} alt={p.name} className="w-full h-full object-cover" /> : <Package size={15} className="text-slate-300" />}
        </div>
        <div className="flex-1 flex flex-col justify-between min-w-0">
          <p className="font-semibold text-[12px] text-slate-800 mb-1 pr-3 line-clamp-1">{p.name}</p>
          {isOut ? (
            <p className="text-[11px] font-bold text-rose-400">{lang === 'th' ? 'สินค้าหมดแล้ว' : 'Out of stock'}</p>
          ) : (
            <div className="flex justify-between items-center">
              <p className="text-[13px] font-bold font-mono text-[#f56522]">฿{((saleMode ? _salePrice(p) : (p.priceRequisition ?? p.price ?? 0)) * qty).toLocaleString()}</p>
              <div className="flex items-center gap-2 bg-white border border-slate-200 px-2 py-1 rounded-[8px]">
                <button onClick={() => updateCartQty(p.id, -1)} className="text-slate-400 hover:text-rose-500"><Minus size={13} /></button>
                <span className="w-5 text-center text-[12px] font-bold font-mono">{qty}</span>
                <button onClick={() => updateCartQty(p.id, 1)} disabled={qty >= p.stock} className="text-slate-400 hover:text-[#f56522] disabled:opacity-30"><Plus size={13} /></button>
              </div>
            </div>
          )}
        </div>
      </div>
    );

    return (
      <>
        {inStock.map(e => <CartItem key={e.id} {...e} />)}
        {outStock.length > 0 && (
          <>
            <div className="flex items-center gap-2 my-2">
              <div className="flex-1 border-t border-rose-100" />
              <p className="text-[10px] font-black text-rose-400 uppercase tracking-widest flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-400 inline-block" />
                {lang === 'th' ? `หมดแล้ว (${outStock.length})` : `Out of stock (${outStock.length})`}
              </p>
              <div className="flex-1 border-t border-rose-100" />
            </div>
            {outStock.map(e => <CartItem key={e.id} {...e} isOut={true} />)}
          </>
        )}
      </>
    );
  };

  const CartFooter = () => (
    <div className="border-t border-slate-100 shrink-0 bg-white px-5 pt-4 pb-4">
      <div className="flex justify-between items-center mb-1">
        <span className="text-slate-500 font-medium text-[13px]">{t.netTotal}</span>
        <span className="font-bold font-mono text-[22px] text-[#f56522]">฿{displayTotal.toLocaleString()}</span>
      </div>
      {cartTotalAmount > 0 && !saleMode && (
        <p className={`text-right text-[11px] font-semibold mb-3 ${remainingBudgetAfterCart < 0 ? 'text-rose-500' : 'text-emerald-500'}`}>
          {t.budgetAfterCart}: ฿{remainingBudgetAfterCart.toLocaleString()}
        </p>
      )}
      {/* ทุก mode ผ่าน handleReviewClick → handleReview → validate → เปิด modal */}
      <button
        onClick={handleReviewClick}
        disabled={cartItemCount === 0}
        className="w-full bg-slate-900 disabled:bg-slate-200 disabled:text-slate-400 py-4 rounded-[14px] font-bold text-white text-[13px] shadow-lg active:scale-95 transition-all flex items-center justify-center gap-2">
        <CheckCircle2 size={17} />
        {saleMode
          ? (lang === 'th' ? 'ตรวจสอบและส่งใบขาย' : 'Review Sale')
          : (lang === 'th' ? 'ตรวจสอบและส่งใบเบิก' : 'Review & Submit')}
      </button>
    </div>
  );

  return (
    <>
      {/* Mobile bottom sheet */}
      {isCartOpen && (
        <div className="sm:hidden fixed inset-0 z-50">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setIsCartOpen(false)} />
          <div className="absolute left-0 right-0 bottom-16 bg-white rounded-t-[24px] shadow-2xl flex flex-col"
            style={{ maxHeight: 'calc(100vh - 128px)', height: 'auto' }}>
            <div className="flex justify-center pt-3 pb-1 shrink-0">
              <div className="w-10 h-1 bg-slate-200 rounded-full" />
            </div>
            <div className="px-5 py-3 border-b border-slate-100 flex justify-between items-center shrink-0">
              <h3 className="text-[14px] font-bold flex items-center gap-2">
                <ShoppingCart size={17} className="text-[#f56522]" /> {t.cartTitle}
                {cartItemCount > 0 && <span className="bg-[#f56522] text-white text-[10px] font-bold px-2 py-0.5 rounded-full">{cartItemCount}</span>}
              </h3>
              <button onClick={() => setIsCartOpen(false)} className="p-2 bg-slate-100 rounded-lg text-slate-500"><X size={15} /></button>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3 custom-scrollbar" style={{ minHeight: 0 }}>
              <CartItems />
            </div>
            <CartFooter />
          </div>
        </div>
      )}

      {/* Desktop sidebar */}
      {isCartOpen && (
        <div className="hidden sm:flex w-[340px] shrink-0 bg-white border-l border-slate-100 shadow-xl flex-col pb-16 lg:pb-0"
          style={{ height: '100%', overflow: 'hidden' }}>
          <div className="p-5 border-b border-slate-100 flex justify-between items-center shrink-0">
            <h3 className="text-[14px] font-bold flex items-center gap-2">
              <ShoppingCart size={17} className="text-[#f56522]" /> {t.cartTitle}
              {cartItemCount > 0 && <span className="bg-[#f56522] text-white text-[10px] font-bold px-2 py-0.5 rounded-full">{cartItemCount}</span>}
            </h3>
            <button onClick={() => setIsCartOpen(false)} className="p-2 bg-slate-100 rounded-lg text-slate-500"><X size={15} /></button>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar" style={{ minHeight: 0 }}>
            <CartItems />
          </div>
          <CartFooter />
        </div>
      )}
    </>
  );
};