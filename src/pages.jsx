import React from 'react';
import {
  Layers, Wallet, TrendingUp, BarChart2, Clock, ArrowUpRight,
  Package, ClipboardList, FileText, CheckCircle2, History,
  Plus, Minus, Download, PlusCircle, Trash2, Save, Archive,
  User2, KeyRound, UserPlus, Settings, AlertCircle, Calendar, X, BookOpen, Search,
  ShoppingBag, ChevronRight, ChevronDown
} from 'lucide-react';

// ============================================
// Section Header
// ============================================
const SectionHeader = ({ label }) => (
  <div className="flex items-center gap-2 pt-2">
    <div className="w-[4px] h-5 bg-slate-800 rounded-full shrink-0" />
    <span className="text-[13px] font-black text-slate-800 uppercase tracking-widest">{label}</span>
  </div>
);

// ============================================
// AdminDashboard — unchanged
// ============================================
export const AdminDashboard = ({ data, products, departments, requests, allUsers, sales, lang, t, currentYearKey, deptSpentThisMonth, yearlyQuotas, setActiveTab, setIsSidebarOpen, setViewOrderDetails, setRequestFilter, setIsCartOpen, setPendingOrderToOpen, onExport }) => {

  const goTo = (tab, filter = 'all') => {
    setActiveTab(tab); setIsSidebarOpen(false);
    if (setRequestFilter) setRequestFilter(filter);
    if (setIsCartOpen) setIsCartOpen(false);
  };
  const goToPending = () => {
    setActiveTab('requests'); setIsSidebarOpen(false);
    if (setRequestFilter) setRequestFilter('pending');
    if (setIsCartOpen) setIsCartOpen(false);
  };

  if (!data) return null;

  const [deptFilter, setDeptFilter] = React.useState('all');
  const [monthFilter, setMonthFilter] = React.useState('all');

  const monthOptions = Array.from({ length: 12 }).map((_, i) => {
    const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i);
    return { value: `${d.getFullYear()}-${d.getMonth()}`, label: d.toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-US', { month: 'long', year: 'numeric' }) };
  });

  const topItems = React.useMemo(() => {
    const map = {};
    requests.filter(r => r.status === 'APPROVED' || r.status === 'DISPATCHED').forEach(r => {
      (r.items || []).forEach(item => {
        if (!map[item.productId]) map[item.productId] = { name: item.productName, count: 0 };
        map[item.productId].count += item.quantity;
      });
    });
    return Object.values(map).sort((a, b) => b.count - a.count).slice(0, 8);
  }, [requests]);

  const inStockProducts = [...products].filter(p => p.stock > 0).sort((a, b) => a.stock - b.stock);

  const deptItemChart = React.useMemo(() => {
    let list = requests.filter(r => r.status === 'APPROVED' || r.status === 'DISPATCHED');
    if (deptFilter !== 'all') list = list.filter(r => r.dept === deptFilter);
    if (monthFilter !== 'all') {
      const [yr, mo] = monthFilter.split('-').map(Number);
      list = list.filter(r => { if (!r.timestamp?.seconds) return false; const d = new Date(r.timestamp.seconds * 1000); return d.getFullYear() === yr && d.getMonth() === mo; });
    }
    if (deptFilter === 'all' && monthFilter === 'all') return [];
    const map = {};
    list.forEach(r => { (r.items || []).forEach(item => { if (!map[item.productName]) map[item.productName] = 0; map[item.productName] += item.quantity; }); });
    return Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([name, count]) => ({ name, count }));
  }, [requests, deptFilter, monthFilter]);

  const deptItemMax = Math.max(...deptItemChart.map(i => i.count), 1);
  const topItemMax = Math.max(...topItems.map(i => i.count), 1);
  const colors = ['#f56522', '#3b82f6', '#10b981', '#8b5cf6', '#f59e0b'];
  const deptQty = Object.entries(departments).map(([id, d]) => {
    const qty = requests.filter(r => r.dept === id && (r.status === 'APPROVED' || r.status === 'DISPATCHED')).reduce((s, r) => s + (r.totalItems || (r.items || []).reduce((ss, i) => ss + i.quantity, 0)), 0);
    return { id, name: (d.name || id).replace('ฝ่าย', '').replace('งาน', ''), qty };
  }).filter(d => d.qty > 0).sort((a, b) => b.qty - a.qty);
  const deptQtyMax = Math.max(...deptQty.map(d => d.qty), 1);

  return (
    <div className="max-w-6xl mx-auto space-y-5 animate-in fade-in duration-500 pb-16">
      <div className="flex flex-col md:flex-row justify-between md:items-end gap-4">
        <div>
          <h3 className="text-xl sm:text-2xl font-black text-slate-800 uppercase flex items-center gap-3"><Layers className="text-[#f56522]" size={28} /> {t.controlCenter}</h3>
          <p className="text-[12px] font-bold text-slate-400 mt-1">{t.realtimeOverview}</p>
        </div>
        <button onClick={onExport} className="bg-white border border-slate-200 text-slate-600 hover:text-slate-900 px-5 py-3.5 rounded-[16px] font-black text-[11px] uppercase tracking-widest shadow-sm flex items-center gap-2 transition-all active:scale-95 shrink-0"><Download size={16} /> {t.exportCSV}</button>
      </div>
      <SectionHeader label={lang === 'th' ? 'ต้องดำเนินการ' : 'Action Required'} />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div onClick={goToPending} className="bg-[#f56522] rounded-[20px] p-6 cursor-pointer hover:bg-orange-600 transition-all flex flex-col justify-between min-h-[140px] shadow-lg shadow-orange-200">
          <p className="text-[11px] font-black text-white/80 uppercase tracking-widest">{lang === 'th' ? 'ใบเบิกรออนุมัติ' : 'Pending Orders'}</p>
          <p className="text-5xl font-black font-mono mt-2 text-slate-900">{data.pendingCount}</p>
          <p className="text-[12px] font-bold text-white/70 mt-3">{lang === 'th' ? '→ กดเพื่อดูรายการ' : '→ Click to view'}</p>
        </div>
        <div className="bg-white border border-slate-100 rounded-[20px] p-5 flex flex-col">
          <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-3">{lang === 'th' ? 'รายการรออนุมัติล่าสุด' : 'Latest Pending'}</p>
          <div className="space-y-1.5 overflow-y-auto custom-scrollbar flex-1 max-h-48">
            {data.pendingRequests.length === 0 ? <p className="text-[11px] text-slate-300 text-center py-4 font-semibold">{t.noNoPending}</p>
              : data.pendingRequests.map(o => (
              <div key={o.id} onClick={e => { e.stopPropagation(); goToPending(); if (setPendingOrderToOpen) setPendingOrderToOpen(o); }}
                className="flex justify-between items-center px-3 py-2.5 rounded-[12px] bg-slate-50 hover:bg-orange-50 cursor-pointer transition-all">
                <p className="text-[12px] font-bold text-slate-800 truncate flex-1 leading-snug">
                  {o.requesterName}<span className="text-slate-400 font-normal mx-1">—</span>
                  <span className="text-slate-500 font-semibold">{departments[o.dept]?.name || o.dept}</span>
                  <span className="text-slate-400 font-normal ml-1 text-[11px]">{(o.items || []).map(i => `${i.productName} ×${i.quantity}`).slice(0, 2).join(', ')}</span>
                </p>
                <span className="shrink-0 ml-3 text-[10px] font-black text-[#f56522]">{lang === 'th' ? 'รออนุมัติ' : 'Pending'}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <SectionHeader label={lang === 'th' ? 'สินค้าคงคลัง' : 'Inventory'} />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-100 rounded-[20px] p-5">
          <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-4">{lang === 'th' ? 'สินค้ายอดฮิต (ชิ้น)' : 'Top Items (pcs)'}</p>
          {topItems.length === 0 ? <p className="text-[11px] text-slate-300 text-center py-4">{lang === 'th' ? 'ไม่มีข้อมูล' : 'No data'}</p> : (
            <div className="space-y-3">{topItems.map((item, i) => (
              <div key={i} className="flex items-center gap-3">
                <span className="text-[12px] font-semibold text-slate-700 flex-1 truncate">{item.name}</span>
                <div className="w-24 h-2 bg-slate-100 rounded-full overflow-hidden shrink-0"><div className="h-full bg-[#f56522] rounded-full" style={{ width: `${(item.count / topItemMax) * 100}%` }} /></div>
                <span className="text-[13px] font-black font-mono text-[#f56522] w-10 text-right shrink-0">{item.count}</span>
              </div>
            ))}</div>
          )}
        </div>
        <div onClick={() => goTo('inventory')} className="bg-white border border-slate-100 rounded-[20px] p-5 cursor-pointer hover:border-orange-200 hover:shadow-md transition-all">
          <div className="flex justify-between items-center mb-4">
            <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest">{lang === 'th' ? 'สินค้าคงเหลือ' : 'Stock Remaining'}</p>
            <span className="text-[10px] font-semibold text-[#f56522]">{lang === 'th' ? 'ดูทั้งหมด →' : 'View all →'}</span>
          </div>
          <div className="space-y-2.5 overflow-y-auto custom-scrollbar max-h-48">
            {inStockProducts.length === 0 ? <p className="text-[11px] text-slate-300 text-center py-4">{lang === 'th' ? 'ไม่มีสินค้าในคลัง' : 'No stock'}</p>
              : inStockProducts.map(p => (
              <div key={p.id} className="flex justify-between items-center">
                <div className="flex items-center gap-2 overflow-hidden">
                  <div className="w-5 h-5 rounded-md bg-slate-50 border border-slate-100 flex items-center justify-center shrink-0 overflow-hidden">
                    {p.imageUrl ? <img src={p.imageUrl} className="w-full h-full object-cover" alt="" /> : <Package size={9} className="text-slate-300" />}
                  </div>
                  <span className="text-[13px] font-semibold text-slate-700 truncate">{p.name}</span>
                </div>
                <span className="text-[13px] font-black font-mono text-slate-700 shrink-0 ml-2">{p.stock} {p.unit}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <SectionHeader label={lang === 'th' ? 'รายแผนก' : 'By Department'} />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-100 rounded-[20px] p-5">
          <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-4">{lang === 'th' ? 'แผนกที่เบิกบ่อยสุด' : 'Top Departments'}</p>
          {deptQty.length === 0 ? <p className="text-[11px] text-slate-300 text-center py-4">{lang === 'th' ? 'ไม่มีข้อมูล' : 'No data'}</p> : (
            <div className="space-y-3">{deptQty.map((d, i) => (
              <div key={d.id} className="flex items-center gap-3">
                <span className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black text-white shrink-0" style={{ background: colors[i % colors.length] }}>{i + 1}</span>
                <span className="text-[13px] font-bold text-slate-700 w-20 truncate shrink-0">{d.name}</span>
                <div className="flex-1 h-2.5 bg-slate-100 rounded-full overflow-hidden"><div className="h-full rounded-full" style={{ width: `${(d.qty / deptQtyMax) * 100}%`, background: colors[i % colors.length] }} /></div>
                <span className="text-[13px] font-black font-mono shrink-0 w-14 text-right" style={{ color: colors[i % colors.length] }}>{d.qty} <span className="text-[10px] text-slate-400">{lang === 'th' ? 'ชิ้น' : 'pcs'}</span></span>
              </div>
            ))}</div>
          )}
        </div>
        <div className="bg-white border border-slate-100 rounded-[20px] p-5">
          <div className="flex flex-wrap justify-between items-center gap-2 mb-4">
            <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest">{lang === 'th' ? 'เบิกตามแผนก' : 'Items by Dept'}</p>
            <div className="flex gap-2 flex-wrap">
              <select value={deptFilter} onChange={e => setDeptFilter(e.target.value)} className="text-[11px] font-bold bg-slate-50 border border-slate-200 rounded-[8px] px-2 py-1.5 outline-none focus:border-[#f56522] cursor-pointer">
                <option value="all">{lang === 'th' ? 'แผนก ▼' : 'Dept ▼'}</option>
                {Object.entries(departments).map(([id, d]) => <option key={id} value={id}>{d.name || id}</option>)}
              </select>
              <select value={monthFilter} onChange={e => setMonthFilter(e.target.value)} className="text-[11px] font-bold bg-slate-50 border border-slate-200 rounded-[8px] px-2 py-1.5 outline-none focus:border-[#f56522] cursor-pointer">
                <option value="all">{lang === 'th' ? 'เดือน ▼' : 'Month ▼'}</option>
                {monthOptions.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
              </select>
            </div>
          </div>
          {(deptFilter === 'all' && monthFilter === 'all') ? (
            <p className="text-[11px] text-slate-300 text-center py-8 font-semibold">{lang === 'th' ? 'เลือกแผนกหรือเดือนเพื่อดูข้อมูล' : 'Select dept or month'}</p>
          ) : deptItemChart.length === 0 ? (
            <p className="text-[11px] text-slate-300 text-center py-8">{lang === 'th' ? 'ไม่มีข้อมูล' : 'No data'}</p>
          ) : (
            <div className="space-y-2.5">
              {deptItemChart.map((item, i) => (
                <div key={i} className="flex items-center gap-3">
                  <span className="text-[12px] font-semibold text-slate-700 flex-1 truncate">{item.name}</span>
                  <div className="w-24 h-2 bg-slate-100 rounded-full overflow-hidden shrink-0"><div className="h-full bg-emerald-500 rounded-full" style={{ width: `${(item.count / deptItemMax) * 100}%` }} /></div>
                  <span className="text-[13px] font-black font-mono text-emerald-600 w-10 text-right shrink-0">{item.count}</span>
                </div>
              ))}
              <div className="border-t border-slate-100 pt-2 flex justify-between text-[11px]">
                <span className="font-bold text-slate-400">{lang === 'th' ? 'รวม' : 'Total'}</span>
                <span className="font-black text-slate-700">{deptItemChart.reduce((s, i) => s + i.count, 0)} {lang === 'th' ? 'ชิ้น' : 'pcs'}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================
// UserDashboard — redesigned with plan vs actual
// ============================================
export const UserDashboard = ({
  data, stats, requests, userData, departments, lang, t,
  isMyBudget, setActiveTab, setIsSidebarOpen, setViewOrderDetails,
  onDownload, user, sales,
  // แผนการเบิก
  procurementPlan,  // { months: { [productId]: { [monthIdx]: qty } } }
  products,
  yearlyQuotas,
  currentYearKey,
}) => {
  if (!data) return null;

  const currentYear  = new Date().getFullYear();
  const currentMonth = new Date().getMonth();
  const deptId = userData?.dept;

  const MONTHS_TH = ['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];
  const [selMonth, setSelMonth] = React.useState(String(currentMonth));

  // งบ
  const totalBudget = React.useMemo(() => {
    const key = `${deptId}_${currentYearKey}`;
    return yearlyQuotas?.[key]?.quota || data.quota || 0;
  }, [yearlyQuotas, deptId, currentYearKey, data.quota]);

  const pct = totalBudget > 0 ? Math.min(Math.round((data.spent / totalBudget) * 100), 100) : 0;
  const circumference = 2 * Math.PI * 38;
  const filled = (pct / 100) * circumference;

  // กราฟ จริง vs แผน รายเดือน
  const monthlyChartData = React.useMemo(() => {
    return MONTHS_TH.map((label, midx) => {
      // จริง — รวมยอดเบิกเดือนนั้น
      const actual = requests.filter(r => {
        const check = isMyBudget ? r.dept === deptId : r.requesterId === user?.uid;
        if (!check || !r.timestamp?.seconds) return false;
        const d = new Date(r.timestamp.seconds * 1000);
        return d.getFullYear() === currentYear && d.getMonth() === midx
          && (r.status === 'APPROVED' || r.status === 'DISPATCHED');
      }).reduce((s, r) => s + (r.totalPrice || 0), 0);

      // แผน — รวมมูลค่าสินค้าในแผนของเดือนนั้น
      let planned = 0;
      if (procurementPlan?.months && products) {
        Object.keys(procurementPlan.months).forEach(pid => {
          const qty = procurementPlan.months[pid]?.[midx] || 0;
          const p = products.find(pr => pr.id === pid);
          planned += qty * (p?.price || 0);
        });
      }
      return { label, actual, planned };
    });
  }, [requests, procurementPlan, products, deptId, user, isMyBudget, currentYear]);

  const maxBar = Math.max(...monthlyChartData.map(d => Math.max(d.actual, d.planned)), 1);

  // รายการเบิกเดือนที่เลือก
  const monthItems = React.useMemo(() => {
    const midx = parseInt(selMonth);
    const map = {};
    requests.filter(r => {
      const check = isMyBudget ? r.dept === deptId : r.requesterId === user?.uid;
      if (!check || !r.timestamp?.seconds) return false;
      const d = new Date(r.timestamp.seconds * 1000);
      return d.getFullYear() === currentYear && d.getMonth() === midx
        && (r.status === 'APPROVED' || r.status === 'DISPATCHED' || r.status === 'pending');
    }).forEach(r => {
      (r.items || []).forEach(item => {
        if (!map[item.productName]) map[item.productName] = 0;
        map[item.productName] += item.quantity;
      });
    });
    return Object.entries(map).sort((a, b) => b[1] - a[1]).map(([name, qty]) => ({ name, qty }));
  }, [requests, selMonth, deptId, user, isMyBudget, currentYear]);

  const monthItemMax = Math.max(...monthItems.map(i => i.qty), 1);
  const monthItemTotal = monthItems.reduce((s, i) => s + i.qty, 0);

  const statusMeta = (status) => {
    if (status === 'DISPATCHED') return { label: lang === 'th' ? 'รับของแล้ว' : 'DISPATCHED', cls: 'bg-blue-100 text-blue-600', dot: 'bg-blue-500' };
    if (status === 'APPROVED')   return { label: lang === 'th' ? 'อนุมัติแล้ว' : 'APPROVED',   cls: 'bg-emerald-100 text-emerald-600', dot: 'bg-emerald-500' };
    if (status === 'canceled' || status === 'rejected') return { label: lang === 'th' ? 'ยกเลิก' : 'CANCELED', cls: 'bg-slate-100 text-slate-400', dot: 'bg-slate-300' };
    return { label: lang === 'th' ? 'รออนุมัติ' : 'PENDING', cls: 'bg-orange-100 text-orange-600', dot: 'bg-orange-500' };
  };

  return (
    <div className="max-w-6xl mx-auto animate-in fade-in duration-500 space-y-4 pb-16">

      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
        <div>
          <h3 className="text-xl sm:text-2xl font-black text-slate-800 uppercase flex items-center gap-3">
            <Wallet className="text-[#f56522]" size={26} />
            {departments[deptId]?.name || deptId}
          </h3>
          <p className="text-[12px] font-bold text-slate-400 mt-1">{lang === 'th' ? 'ภาพรวมงบประมาณและการเบิกพัสดุ' : 'Budget & Requisition Overview'}</p>
        </div>
        <button onClick={() => { setActiveTab('catalog'); setIsSidebarOpen(false); }}
          className="bg-[#f56522] hover:bg-orange-600 text-white px-5 py-3 rounded-[14px] font-black text-[11px] uppercase tracking-widest shadow-lg shadow-orange-200 flex items-center gap-2 transition-all active:scale-95 shrink-0 self-start sm:self-auto">
          <Plus size={15} /> {t.createNew}
        </button>
      </div>

      {/* ── Row 1: งบวงกลม + กราฟแท่ง ── */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">

        {/* งบประมาณ donut */}
        <div className={`lg:col-span-2 rounded-[22px] p-6 shadow-sm flex flex-col ${data.remaining < 0 ? 'bg-rose-50 border border-rose-100' : data.isLowBudget ? 'bg-amber-50 border border-amber-100' : 'bg-white border border-slate-100'}`}>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">{lang === 'th' ? 'งบประมาณปีนี้' : 'Budget This Year'}</p>
          <div className="flex items-center gap-5 mb-4">
            <div className="shrink-0 relative w-28 h-28">
              <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                <circle cx="50" cy="50" r="38" fill="none" stroke="#f1f5f9" strokeWidth="12" />
                {totalBudget > 0 && (
                  <circle cx="50" cy="50" r="38" fill="none"
                    stroke={data.remaining < 0 ? '#e11d48' : pct >= 80 ? '#f59e0b' : '#f56522'}
                    strokeWidth="12"
                    strokeDasharray={`${filled} ${circumference}`}
                    strokeLinecap="round"
                    style={{ transition:'stroke-dasharray 1s ease' }} />
                )}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className={`text-[14px] font-black ${data.remaining < 0 ? 'text-rose-500' : 'text-slate-700'}`}>
                  {totalBudget > 0 ? `${pct}%` : '-'}
                </span>
                <span className="text-[9px] text-slate-400 font-bold">{lang === 'th' ? 'ใช้ไป' : 'spent'}</span>
              </div>
            </div>
            <div className="flex-1">
              <p className="text-[10px] font-bold text-slate-400 mb-1">{lang === 'th' ? 'คงเหลือ' : 'Remaining'}</p>
              <p className={`text-[26px] font-black font-mono leading-none ${data.remaining < 0 ? 'text-rose-600' : 'text-slate-800'}`}>
                ฿{Math.abs(data.remaining).toLocaleString()}
              </p>
              {data.remaining < 0 && <span className="inline-block mt-1.5 text-[9px] bg-rose-500 text-white px-2 py-0.5 rounded-full font-black">เกินงบ!</span>}
              {data.isLowBudget && data.remaining >= 0 && <span className="inline-block mt-1.5 text-[9px] bg-amber-500 text-white px-2 py-0.5 rounded-full font-black">ใกล้หมด</span>}
            </div>
          </div>
          <div className="mt-auto border-t border-slate-100 pt-3 grid grid-cols-2 gap-3">
            <div>
              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{lang === 'th' ? 'โควต้า' : 'Quota'}</p>
              <p className="text-[14px] font-black font-mono text-slate-700">฿{totalBudget.toLocaleString()}</p>
            </div>
            <div>
              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{lang === 'th' ? 'ใช้ไป' : 'Spent'}</p>
              <p className="text-[14px] font-black font-mono text-[#f56522]">฿{data.spent.toLocaleString()}</p>
            </div>
          </div>
        </div>

        {/* กราฟแท่ง จริง vs แผน */}
        <div className="lg:col-span-3 bg-white border border-slate-100 rounded-[22px] p-6 shadow-sm">
          <div className="flex justify-between items-center mb-4">
            <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
              <TrendingUp size={13} className="text-[#f56522]" />
              {lang === 'th' ? 'ยอดเบิกจริง vs งบแผน' : 'Actual vs Planned'}
            </p>
            <div className="flex gap-3 text-[10px] font-semibold">
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-[3px] bg-[#f56522] inline-block" />{lang === 'th' ? 'จริง' : 'Actual'}</span>
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-[3px] bg-blue-200 inline-block" />{lang === 'th' ? 'แผน' : 'Plan'}</span>
            </div>
          </div>
          <div className="flex items-end gap-1.5" style={{ height: 120 }}>
            {monthlyChartData.map((d, i) => {
              const isCur = i === currentMonth;
              const actualH = maxBar > 0 ? Math.max((d.actual / maxBar) * 100, d.actual > 0 ? 2 : 0) : 0;
              const plannedH = maxBar > 0 ? Math.max((d.planned / maxBar) * 100, d.planned > 0 ? 2 : 0) : 0;
              return (
                <div key={i} className="flex-1 flex flex-col items-center gap-0.5" title={`${d.label}: จริง ฿${d.actual.toLocaleString()} | แผน ฿${d.planned.toLocaleString()}`}>
                  <div className="w-full flex gap-0.5 items-end" style={{ height: 100 }}>
                    <div className="flex-1 rounded-t-[3px] transition-all duration-500"
                      style={{ height: `${plannedH}%`, background: isCur ? '#93c5fd' : '#dbeafe', minHeight: d.planned > 0 ? 2 : 0 }} />
                    <div className="flex-1 rounded-t-[3px] transition-all duration-500"
                      style={{ height: `${actualH}%`, background: isCur ? '#f56522' : '#fdba74', minHeight: d.actual > 0 ? 2 : 0 }} />
                  </div>
                  <span className={`text-[8px] font-${isCur ? 'black' : 'semibold'} ${isCur ? 'text-[#f56522]' : 'text-slate-400'}`}>{d.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ── Row 2: 3 stat cards ── */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: lang === 'th' ? 'รออนุมัติ' : 'Pending',    value: stats.pending,    color: '#f56522', bg: 'bg-orange-50',  border: 'border-orange-100',  text: 'text-[#f56522]' },
          { label: lang === 'th' ? 'อนุมัติแล้ว' : 'Approved', value: stats.approved,   color: '#10b981', bg: 'bg-emerald-50', border: 'border-emerald-100', text: 'text-emerald-600' },
          { label: lang === 'th' ? 'รับของแล้ว' : 'Dispatched',value: stats.dispatched, color: '#3b82f6', bg: 'bg-blue-50',    border: 'border-blue-100',    text: 'text-blue-600' },
        ].map((s, i) => (
          <div key={i} onClick={() => { setActiveTab(isMyBudget ? 'myrequests' : 'requests'); setIsSidebarOpen(false); }}
            className={`${s.bg} border ${s.border} rounded-[18px] p-4 flex flex-col cursor-pointer hover:shadow-md transition-all`}>
            <div className="w-7 h-7 rounded-[8px] flex items-center justify-center mb-2" style={{ background: s.color + '20' }}>
              <div className="w-2.5 h-2.5 rounded-full" style={{ background: s.color }} />
            </div>
            <p className={`text-[28px] sm:text-[32px] font-black font-mono leading-none ${s.text}`}>{s.value}</p>
            <p className="text-[9px] font-black text-slate-500 uppercase tracking-wide mt-1.5">{s.label}</p>
          </div>
        ))}
      </div>

      {/* ── Row 3: ประวัติล่าสุด + รายการเบิกแต่ละเดือน ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

        {/* ประวัติล่าสุด */}
        <div className="bg-white border border-slate-100 rounded-[22px] p-6 shadow-sm">
          <div className="flex justify-between items-center mb-4">
            <h4 className="text-[12px] font-black text-slate-800 uppercase tracking-widest flex items-center gap-2">
              <History size={14} className="text-[#f56522]" /> {lang === 'th' ? 'ประวัติล่าสุด' : 'Recent'}
            </h4>
            <button onClick={() => { setActiveTab(isMyBudget ? 'myrequests' : 'requests'); setIsSidebarOpen(false); }}
              className="text-[10px] font-black text-slate-400 hover:text-[#f56522] flex items-center gap-1">
              {t.viewAll} <ChevronRight size={11} />
            </button>
          </div>
          {data.recentReqs.length === 0 ? (
            <div className="py-8 text-center flex flex-col items-center gap-2 text-slate-300">
              <ClipboardList size={28} className="opacity-40" />
              <p className="text-[11px] font-semibold">{t.noRecentReqs}</p>
            </div>
          ) : (
            <div className="space-y-2">
              {data.recentReqs.map(req => {
                const itemsList = req.items || [];
                const meta = statusMeta(req.status);
                const isDone = req.status === 'canceled' || req.status === 'rejected';
                return (
                  <div key={req.id} onClick={() => setViewOrderDetails(req)}
                    className={`group flex items-center gap-3 p-3 rounded-[14px] border cursor-pointer transition-all hover:shadow-sm
                      ${isDone ? 'border-slate-100 bg-slate-50/50 opacity-60' : 'border-slate-100 hover:border-orange-200 bg-slate-50/30'}`}>
                    <div className={`w-2 h-2 rounded-full shrink-0 ${meta.dot}`} />
                    <div className="flex-1 min-w-0">
                      <p className="text-[12px] font-bold text-slate-800 truncate">
                        {itemsList.slice(0, 2).map(i => `${i.productName} ×${i.quantity}`).join(', ')}
                        {itemsList.length > 2 && <span className="text-slate-400 text-[10px]"> +{itemsList.length - 2}</span>}
                      </p>
                      <p className="text-[10px] text-slate-400 mt-0.5 font-mono">
                        {req.timestamp?.seconds ? new Date(req.timestamp.seconds * 1000).toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-US', { day: 'numeric', month: 'short' }) : '-'}
                      </p>
                    </div>
                    <span className={`text-[9px] font-black px-2 py-0.5 rounded-full shrink-0 ${meta.cls}`}>{meta.label}</span>
                    <ChevronRight size={12} className="text-slate-300 group-hover:text-slate-500 shrink-0" />
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* รายการเบิกแต่ละเดือน */}
        <div className="bg-white border border-slate-100 rounded-[22px] p-6 shadow-sm">
          <div className="flex justify-between items-center mb-4">
            <h4 className="text-[12px] font-black text-slate-800 uppercase tracking-widest flex items-center gap-2">
              <Calendar size={14} className="text-[#f56522]" /> {lang === 'th' ? 'รายการเบิกเดือนนี้' : 'Monthly Items'}
            </h4>
            <div className="relative">
              <select value={selMonth} onChange={e => setSelMonth(e.target.value)}
                className="text-[11px] font-bold border border-slate-200 rounded-[10px] px-3 py-1.5 bg-slate-50 outline-none focus:border-[#f56522] cursor-pointer appearance-none pr-7">
                {MONTHS_TH.map((m, i) => <option key={i} value={String(i)}>{m}</option>)}
              </select>
              <ChevronDown size={11} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            </div>
          </div>
          {monthItems.length === 0 ? (
            <div className="py-8 text-center flex flex-col items-center gap-2 text-slate-300">
              <Package size={28} className="opacity-40" />
              <p className="text-[11px] font-semibold">{lang === 'th' ? 'ไม่มีการเบิกเดือนนี้' : 'No requests this month'}</p>
            </div>
          ) : (
            <>
              <div className="space-y-3">
                {monthItems.map((item, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <span className="text-[12px] font-semibold text-slate-700 flex-1 truncate">{item.name}</span>
                    <div className="w-20 h-2 bg-slate-100 rounded-full overflow-hidden shrink-0">
                      <div className="h-full bg-[#f56522] rounded-full transition-all duration-500"
                        style={{ width: `${(item.qty / monthItemMax) * 100}%` }} />
                    </div>
                    <span className="text-[13px] font-black font-mono text-[#f56522] w-8 text-right shrink-0">{item.qty}</span>
                  </div>
                ))}
              </div>
              <div className="border-t border-slate-100 mt-4 pt-3 flex justify-between items-center">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{lang === 'th' ? 'รวม' : 'Total'}</span>
                <span className="text-[16px] font-black font-mono text-slate-800">{monthItemTotal} <span className="text-[11px] text-slate-400">{lang === 'th' ? 'ชิ้น' : 'pcs'}</span></span>
              </div>
            </>
          )}
        </div>
      </div>

    </div>
  );
};

// ============================================
// Catalog (POS)
// ============================================
export const Catalog = ({ products, cart, posSearch, setPosSearch, remainingBudgetAfterCart, openPosModal, lang, t, isAdmin, allUsers, departments, proxyUser, setProxyUser, user }) => {
  const [deptSelect, setDeptSelect] = React.useState(proxyUser?.dept || '');

  const filtered = products.filter(p => !posSearch || p.name.toLowerCase().includes(posSearch.toLowerCase()));
  const inStock  = filtered.filter(p => p.stock > 0);
  const outStock = filtered.filter(p => p.stock === 0);

  const usersInDept = React.useMemo(() => {
    if (!deptSelect) return [];
    return (allUsers || []).filter(u => u.dept === deptSelect && u.uid !== user?.uid);
  }, [deptSelect, allUsers, user]);

  const handleSelectUser = (u) => {
    setProxyUser(u ? { dept: u.dept, name: u.name, email: u.email || '', uid: u.uid } : null);
  };

  const ProductCard = ({ p }) => {
    const qtyInCart = cart[p.id] || 0;
    const isOut = p.stock === 0;
    return (
      <div onClick={() => !isOut && openPosModal(p)}
        style={{ cursor: isOut ? 'not-allowed' : 'pointer' }}
        className={`bg-white border-2 rounded-[18px] p-4 transition-all group flex flex-col relative overflow-hidden
          ${isOut ? 'border-slate-100 opacity-50' : qtyInCart > 0 ? 'border-[#f56522] shadow-lg shadow-orange-100' : 'border-slate-100 hover:border-orange-300 hover:shadow-md'}`}>
        {qtyInCart > 0 && (
          <div className="absolute top-0 right-0 bg-[#f56522] text-white text-[11px] font-bold px-2.5 py-1 rounded-bl-[12px] z-10">×{qtyInCart}</div>
        )}
        <div className="w-full mb-3 rounded-[12px] overflow-hidden bg-slate-50 flex items-center justify-center border border-slate-100 shrink-0" style={{ aspectRatio: '1/1' }}>
          {p.imageUrl
            ? <img src={p.imageUrl} alt={p.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
            : <div className={`w-11 h-11 rounded-[12px] flex items-center justify-center ${isOut ? 'bg-slate-100 text-slate-300' : qtyInCart > 0 ? 'bg-[#f56522] text-white' : 'bg-orange-50 text-[#f56522]'}`}><Package size={22} /></div>}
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
    <div className="max-w-6xl mx-auto animate-in fade-in duration-500 pb-20 space-y-4">
      {isAdmin && (
        <div className="bg-white border border-slate-200 rounded-[16px] p-4">
          <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-3 flex items-center gap-2">
            <User2 size={13} className="text-[#f56522]" />{lang === 'th' ? 'เบิกแทนผู้อื่น (ถ้ามี)' : 'Order on behalf (optional)'}
          </p>
          <div className="flex flex-col gap-2">
            <select value={deptSelect} onChange={e => { setDeptSelect(e.target.value); setProxyUser(null); }} className="text-[13px] font-bold bg-slate-50 border border-slate-200 rounded-[10px] px-3 py-2.5 outline-none focus:border-[#f56522] cursor-pointer w-full">
              <option value="">{lang === 'th' ? '— เลือกแผนก —' : '— Select dept —'}</option>
              {Object.entries(departments || {}).filter(([id]) => id !== 'pr').map(([id, d]) => <option key={id} value={id}>{d.name || id}</option>)}
            </select>
            {deptSelect && (
              <select value={proxyUser?.uid || ''} onChange={e => { const u = usersInDept.find(u => u.uid === e.target.value); handleSelectUser(u || null); }} className="text-[13px] font-bold bg-slate-50 border border-slate-200 rounded-[10px] px-3 py-2.5 outline-none focus:border-[#f56522] cursor-pointer w-full">
                <option value="">{lang === 'th' ? '— เลือกชื่อคน —' : '— Select person —'}</option>
                {usersInDept.map(u => <option key={u.uid} value={u.uid}>{u.name || u.email}</option>)}
              </select>
            )}
            {proxyUser && (
              <div className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-[10px] px-3 py-2">
                <div className="flex items-center gap-2">
                  <User2 size={13} className="text-slate-400" />
                  <span className="text-[13px] font-bold text-slate-700">{proxyUser.name}</span>
                  <span className="text-[11px] text-slate-400">— {departments[proxyUser.dept]?.name || proxyUser.dept}</span>
                </div>
                <button onClick={() => { setProxyUser(null); setDeptSelect(''); }} className="text-slate-400 hover:text-rose-500 transition-colors"><X size={14} /></button>
              </div>
            )}
          </div>
        </div>
      )}
      <div className="flex flex-col sm:flex-row justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
            <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
          </span>
          <input type="text" value={posSearch} onChange={e => setPosSearch(e.target.value)}
            placeholder={lang === 'th' ? 'ค้นหาพัสดุ...' : 'Search items...'}
            className="w-full bg-white border border-slate-200 rounded-[12px] pl-10 pr-4 py-3 text-[13px] outline-none focus:border-[#f56522] focus:ring-2 focus:ring-orange-100 transition-all" />
          {posSearch && <button onClick={() => setPosSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"><X size={14} /></button>}
        </div>
        <div className={`px-4 py-2.5 rounded-[12px] text-[12px] font-semibold self-start sm:self-auto ${remainingBudgetAfterCart < 0 ? 'bg-rose-50 text-rose-500 border border-rose-100' : 'bg-white border border-slate-200 text-slate-600'}`}>
          {t.budgetRemaining}: <span className="font-mono font-bold">฿{remainingBudgetAfterCart.toLocaleString()}</span>
        </div>
      </div>
      {inStock.length > 0 && (
        <div>
          <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-3">{lang === 'th' ? `พัสดุที่เบิกได้ (${inStock.length})` : `Available (${inStock.length})`}</p>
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
          <p className="font-semibold text-[14px]">{lang === 'th' ? `ไม่พบ "${posSearch}"` : `No results for "${posSearch}"`}</p>
          <button onClick={() => setPosSearch('')} className="mt-3 text-[12px] text-[#f56522] font-semibold">{lang === 'th' ? 'ล้างการค้นหา' : 'Clear search'}</button>
        </div>
      )}
    </div>
  );
};

// ============================================
// Requests
// ============================================
export const Requests = ({ requests, stats, isAdmin, user, departments, requestFilter, setRequestFilter, setViewOrderDetails, lang, t }) => {
  const [searchQuery, setSearchQuery] = React.useState('');
  const baseList = isAdmin ? requests : requests.filter(r => r.requesterId === user?.uid);

  const getStatusMeta = (status) => {
    if (status === 'pending')    return { label: lang === 'th' ? 'รออนุมัติ'   : 'PENDING',    badgeCls: 'bg-orange-50 text-orange-600' };
    if (status === 'APPROVED')   return { label: lang === 'th' ? 'อนุมัติแล้ว' : 'APPROVED',   badgeCls: 'bg-emerald-50 text-emerald-700' };
    if (status === 'DISPATCHED') return { label: lang === 'th' ? 'รับของแล้ว'  : 'DISPATCHED', badgeCls: 'bg-blue-50 text-blue-600' };
    if (status === 'canceled')   return { label: lang === 'th' ? 'ยกเลิก'      : 'CANCELED',   badgeCls: 'bg-slate-100 text-slate-400' };
    return                              { label: lang === 'th' ? 'ปฏิเสธ'      : 'REJECTED',   badgeCls: 'bg-slate-100 text-slate-400' };
  };

  const filtered = React.useMemo(() => {
    let list = baseList.filter(r => {
      if (requestFilter === 'pending')    return r.status === 'pending';
      if (requestFilter === 'approved')   return r.status === 'APPROVED';
      if (requestFilter === 'dispatched') return r.status === 'DISPATCHED';
      if (requestFilter === 'rejected')   return r.status === 'rejected' || r.status === 'canceled';
      return true;
    });
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(r => {
        const nameMatch    = (r.requesterName || '').toLowerCase().includes(q);
        const deptMatch    = (departments[r.dept]?.name || r.dept || '').toLowerCase().includes(q);
        const itemMatch    = (r.items || []).some(i => (i.productName || '').toLowerCase().includes(q));
        const projectMatch = (r.projectName || '').toLowerCase().includes(q);
        const dateMatch    = r.timestamp?.seconds
          ? new Date(r.timestamp.seconds * 1000).toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' }).includes(q) ||
            new Date(r.timestamp.seconds * 1000).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: '2-digit' }).toLowerCase().includes(q)
          : false;
        return nameMatch || deptMatch || itemMatch || dateMatch || projectMatch;
      });
    }
    return list.sort((a, b) => {
      const rank = { pending: 0, APPROVED: 1, DISPATCHED: 2, rejected: 3, canceled: 3 };
      const ra = rank[a.status] ?? 4; const rb = rank[b.status] ?? 4;
      if (ra !== rb) return ra - rb;
      return (b.timestamp?.seconds || 0) - (a.timestamp?.seconds || 0);
    });
  }, [baseList, requestFilter, searchQuery, departments]);

  const tabs = [
    { id: 'all',        label: t.all,                                           count: stats.all,        cls: 'bg-slate-900 text-white border-slate-900' },
    { id: 'pending',    label: lang === 'th' ? 'รออนุมัติ'      : 'Pending',    count: stats.pending,    cls: 'bg-[#f56522] text-white border-[#f56522]' },
    { id: 'approved',   label: lang === 'th' ? 'อนุมัติแล้ว'   : 'Approved',   count: stats.approved,   cls: 'bg-emerald-500 text-white border-emerald-500' },
    { id: 'dispatched', label: lang === 'th' ? 'จ่ายแล้ว'       : 'Dispatched', count: stats.dispatched, cls: 'bg-blue-500 text-white border-blue-500' },
    { id: 'rejected',   label: lang === 'th' ? 'ปฏิเสธ/ยกเลิก' : 'Rejected',   count: stats.rejected,   cls: 'bg-slate-900 text-white border-slate-900' },
  ];

  return (
    <div className="max-w-4xl mx-auto space-y-4 animate-in fade-in duration-500">
      <div className="relative">
        <svg className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
        <input type="text" value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
          placeholder={lang === 'th' ? 'ค้นหาชื่อคน แผนก ชื่อของ หรือวันที่...' : 'Search by name, dept, item, or date...'}
          className="w-full pl-11 pr-10 py-3 bg-white border border-slate-200 rounded-[14px] text-[13px] outline-none focus:border-[#f56522] focus:ring-2 focus:ring-orange-100 transition-all" />
        {searchQuery && <button onClick={() => setSearchQuery('')} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"><X size={14} /></button>}
      </div>
      <div className="flex flex-wrap gap-2">
        {tabs.map(f => (
          <button key={f.id} onClick={() => setRequestFilter(f.id)}
            className={`px-3 sm:px-4 py-2 rounded-full text-[12px] font-semibold border transition-all flex items-center gap-2 shrink-0
              ${requestFilter === f.id ? f.cls + ' shadow-sm' : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300'}`}>
            {f.label}
            <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${requestFilter === f.id ? 'bg-white/25 text-inherit' : 'bg-slate-100 text-slate-500'}`}>{f.count}</span>
          </button>
        ))}
      </div>
      {searchQuery && <p className="text-[12px] text-slate-400 font-medium px-1">{lang === 'th' ? `พบ ${filtered.length} รายการ` : `${filtered.length} result${filtered.length !== 1 ? 's' : ''}`}</p>}
      <div className="space-y-3">
        {filtered.map(req => {
          const items = req.items || (req.productId ? [{ productId: req.productId, productName: req.productName, quantity: req.quantity, price: 0, totalPrice: req.totalPrice, imageUrl: '' }] : []);
          const { label, badgeCls } = getStatusMeta(req.status);
          const isDone = req.status === 'canceled' || req.status === 'rejected';
          const isDispatched = req.status === 'DISPATCHED';
          const isApproved = req.status === 'APPROVED';
          const totalQty = items.reduce((s, i) => s + (i.quantity || 0), 0);
          const border = isDone ? 'border-slate-100 opacity-60' : isDispatched ? 'border-blue-100' : isApproved ? 'border-emerald-100' : 'border-orange-100';
          const deptColor = isDone ? 'text-slate-400' : isDispatched ? 'text-blue-500' : isApproved ? 'text-emerald-600' : 'text-[#f56522]';
          const approvedColor = isDispatched ? 'text-blue-500' : 'text-emerald-600';
          const qtyColor = isDone ? 'text-slate-400' : isDispatched ? 'text-blue-600' : isApproved ? 'text-emerald-600' : 'text-[#f56522]';
          const totalColor = isDone ? 'text-slate-300' : isDispatched ? 'text-blue-600' : isApproved ? 'text-emerald-600' : 'text-[#f56522]';
          return (
            <div key={req.id} onClick={() => setViewOrderDetails(req)} className={`bg-white rounded-[20px] shadow-sm hover:shadow-md transition-all cursor-pointer border ${border}`}>
              <div className="p-4 sm:p-5">
                <div className="flex justify-between items-start mb-3">
                  <p className="text-[11px] font-bold text-slate-400 font-mono">{req.timestamp?.seconds ? new Date(req.timestamp.seconds * 1000).toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-US', { day: 'numeric', month: 'short', year: 'numeric' }) : '-'}</p>
                  <span className={`inline-block px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide shrink-0 ${badgeCls}`}>{label}</span>
                </div>
                <div className="mb-1">
                  <p className={`text-[11px] font-bold uppercase tracking-wide ${deptColor}`}>{departments[req.dept]?.name || req.dept}</p>
                  <p className="text-[15px] font-black text-slate-800 leading-snug">{req.requesterName}</p>
                  {req.projectName && <p className="text-[11px] font-semibold text-slate-500 mt-0.5">📋 {req.projectName}</p>}
                </div>
                {req.approvedBy ? (
                  <p className={`text-[11px] font-semibold mb-3 ${approvedColor}`}>{isDispatched ? '📦 ' : '✓ '}{isDispatched ? (lang === 'th' ? 'จ่ายโดย ' : 'by ') : (lang === 'th' ? 'อนุมัติโดย ' : 'by ')}{req.approvedBy}</p>
                ) : <div className="mb-3" />}
                <div className="border-t border-slate-100 mb-3" />
                <div className="space-y-2 mb-3">
                  {items.map((item, idx) => (
                    <div key={idx} className="flex items-center gap-2.5">
                      <div className="w-6 h-6 rounded-md overflow-hidden flex items-center justify-center shrink-0 border bg-slate-50 border-slate-100">
                        {item.imageUrl ? <img src={item.imageUrl} className="w-full h-full object-cover" /> : <Package size={10} className="text-slate-300" />}
                      </div>
                      <span className={`flex-1 text-[13px] font-semibold truncate ${isDone ? 'text-slate-400' : 'text-slate-700'}`}>{item.productName}</span>
                      <span className={`shrink-0 font-black text-[12px] font-mono min-w-[36px] text-right ${qtyColor}`}>×{item.quantity}</span>
                    </div>
                  ))}
                </div>
                <div className="flex justify-between items-center pt-2.5 border-t border-slate-100">
                  <p className={`text-[12px] font-semibold font-mono ${isDone ? 'text-slate-300' : 'text-slate-400'}`}>฿{(req.totalPrice || 0).toLocaleString()}</p>
                  <div className={`flex items-baseline gap-1 ${isDone ? 'opacity-40' : ''}`}>
                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">{lang === 'th' ? 'รวม' : 'Total'}</span>
                    <span className={`text-[28px] font-black font-mono leading-none ${totalColor}`}>{totalQty}</span>
                    <span className="text-[12px] font-bold text-slate-400">{lang === 'th' ? 'ชิ้น' : 'pcs'}</span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
        {filtered.length === 0 && (
          <div className="text-center py-16 text-slate-300">
            {searchQuery ? (
              <><p className="font-semibold text-[13px] mb-2">{lang === 'th' ? `ไม่พบ "${searchQuery}"` : `No results for "${searchQuery}"`}</p><button onClick={() => setSearchQuery('')} className="text-[12px] text-[#f56522] font-semibold">{lang === 'th' ? 'ล้างการค้นหา' : 'Clear search'}</button></>
            ) : <p className="font-semibold text-[13px]">{t.noHistory}</p>}
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================
// Inventory Page
// ============================================
export const Inventory = ({ products, archivedProducts, requests, t, lang, onAdd, onDelete }) => {
  const [search, setSearch] = React.useState('');
  const filtered = React.useMemo(() => {
    if (!search.trim()) return products;
    const q = search.toLowerCase();
    return products.filter(p => p.name.toLowerCase().includes(q) || (p.productCode || '').toLowerCase().includes(q));
  }, [products, search]);
  const inStock  = filtered.filter(p => (p.stock || 0) > 0);
  const outStock = filtered.filter(p => (p.stock || 0) === 0);

  const ProductCard = ({ p }) => {
    const stockColor = p.stock === 0 ? 'text-rose-500' : p.stock < 10 ? 'text-amber-500' : 'text-emerald-600';
    const stockBg    = p.stock === 0 ? 'bg-rose-50 border-rose-100' : p.stock < 10 ? 'bg-amber-50 border-amber-100' : 'bg-emerald-50 border-emerald-100';
    return (
      <div className={`bg-white rounded-[20px] border shadow-sm p-4 flex flex-col gap-3 transition-all ${p.stock === 0 ? 'border-slate-100 opacity-60' : 'border-slate-100 hover:border-orange-200 hover:shadow-md'}`}>
        <div className="w-full aspect-square rounded-[14px] overflow-hidden bg-slate-50 border border-slate-100 flex items-center justify-center">
          {p.imageUrl ? <img src={p.imageUrl} alt={p.name} className="w-full h-full object-cover" /> : <Package size={28} className="text-slate-200" />}
        </div>
        <div>
          <p className="font-bold text-[14px] text-slate-800 line-clamp-2 leading-snug">{p.name}</p>
          {p.productCode && <p className="text-[10px] font-mono text-slate-400 mt-0.5">{p.productCode}</p>}
        </div>
        <p className="text-[13px] font-bold font-mono text-[#f56522]">฿{(p.price || 0).toLocaleString()}<span className="text-slate-400 font-semibold text-[11px] ml-1">/ {p.unit}</span></p>
        <div className="flex justify-between items-center mt-auto pt-3 border-t border-slate-100">
          <span className={`text-[11px] font-black px-3 py-1.5 rounded-lg border ${stockBg} ${stockColor}`}>
            {p.stock === 0 ? (lang === 'th' ? 'หมดแล้ว' : 'Out of stock') : `${p.stock} ${p.unit} ${lang === 'th' ? 'คงเหลือ' : 'left'}`}
          </span>
          <button onClick={() => onDelete(p)} className="p-2 bg-white border border-slate-200 rounded-lg text-slate-300 hover:text-rose-500 hover:border-rose-100 transition-all"><Trash2 size={14} /></button>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-6xl mx-auto animate-in fade-in duration-500 space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
          <input type="text" value={search} onChange={e => setSearch(e.target.value)}
            placeholder={lang === 'th' ? 'ค้นหาชื่อหรือรหัสพัสดุ...' : 'Search items...'}
            className="w-full pl-10 pr-9 py-3 bg-white border border-slate-200 rounded-[14px] text-[13px] outline-none focus:border-[#f56522] focus:ring-2 focus:ring-orange-100 transition-all" />
          {search && <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"><X size={14} /></button>}
        </div>
        <button onClick={onAdd} className="shrink-0 bg-[#f56522] text-white font-black py-3 px-6 rounded-[14px] text-[11px] uppercase shadow-md active:scale-95 transition-all flex items-center gap-2 tracking-widest">
          <PlusCircle size={16} /> {t.addProductTitle}
        </button>
      </div>
      {inStock.length > 0 && (
        <div>
          <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-3">{lang === 'th' ? `พัสดุในคลัง (${inStock.length})` : `In Stock (${inStock.length})`}</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">{inStock.map(p => <ProductCard key={p.id} p={p} />)}</div>
        </div>
      )}
      {outStock.length > 0 && (
        <div>
          <div className="flex items-center gap-3 my-4">
            <div className="flex-1 border-t border-rose-100" />
            <p className="text-[11px] font-black text-rose-400 uppercase tracking-widest flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-rose-400 inline-block" />{lang === 'th' ? `หมดแล้ว (${outStock.length})` : `Out of Stock (${outStock.length})`}</p>
            <div className="flex-1 border-t border-rose-100" />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">{outStock.map(p => <ProductCard key={p.id} p={p} />)}</div>
        </div>
      )}
      {filtered.length === 0 && (
        <div className="text-center py-16 text-slate-300">
          <Package size={40} className="mx-auto mb-3 opacity-30" />
          <p className="font-semibold text-[14px]">{search ? (lang === 'th' ? `ไม่พบ "${search}"` : `No results for "${search}"`) : (lang === 'th' ? 'ยังไม่มีสินค้าในคลัง' : 'No products')}</p>
          {search && <button onClick={() => setSearch('')} className="mt-2 text-[12px] text-[#f56522] font-semibold">{lang === 'th' ? 'ล้างการค้นหา' : 'Clear'}</button>}
        </div>
      )}
      {archivedProducts.length > 0 && (
        <div>
          <div className="flex items-center gap-3 mb-4"><Archive size={16} className="text-slate-400" /><h4 className="text-[13px] font-bold text-slate-400">{lang === 'th' ? `Archive (${archivedProducts.length})` : `Archived (${archivedProducts.length})`}</h4></div>
          <div className="bg-white rounded-[20px] border border-slate-100 overflow-hidden shadow-sm opacity-70">
            <table className="w-full text-left text-[12px]">
              <thead className="bg-slate-50 text-[10px] font-semibold text-slate-400 uppercase tracking-wide">
                <tr><th className="px-5 py-3">{lang === 'th' ? 'ชื่อสินค้า' : 'Name'}</th><th className="px-5 py-3 text-center">{lang === 'th' ? 'เบิกทั้งหมด' : 'Used'}</th><th className="px-5 py-3">{lang === 'th' ? 'Archive โดย' : 'By'}</th><th className="px-5 py-3">{lang === 'th' ? 'วันที่' : 'Date'}</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {archivedProducts.map(p => {
                  const totalQty = requests.reduce((sum, r) => {
                    if (r.status !== 'APPROVED' && r.status !== 'DISPATCHED') return sum;
                    return sum + (r.items || []).filter(i => i.productId === p.id).reduce((s, i) => s + i.quantity, 0);
                  }, 0);
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/50">
                      <td className="px-5 py-3 font-semibold text-slate-600">{p.name}</td>
                      <td className="px-5 py-3 text-center text-slate-500">{totalQty} {p.unit}</td>
                      <td className="px-5 py-3 text-slate-400 text-[11px]">{p.archivedBy || '-'}</td>
                      <td className="px-5 py-3 text-slate-400 text-[11px] font-mono">{p.archivedAt?.seconds ? new Date(p.archivedAt.seconds * 1000).toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-US') : '-'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};