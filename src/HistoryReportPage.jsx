import React from 'react';
import { ClipboardList, CheckCircle2, Search, X, ShoppingBag, User2, FileText } from 'lucide-react';

const HistoryReportPage = ({
  t, lang,
  requests, sales, departments, yearlyQuotas, budgetHistory,
  currentYear,
  historyYearFilter, setHistoryYearFilter,
  historyMonthFilter, setHistoryMonthFilter,
  historyDeptFilter, setHistoryDeptFilter,
  historyTab,
  setViewOrderDetails,
  onPrint,
}) => {
  const [searchQuery, setSearchQuery] = React.useState('');
  const [mainTab, setMainTab] = React.useState('req');     // req | sale
  const [subFilter, setSubFilter] = React.useState('all'); // all | normal | proxy

  const allYears = [...new Set([
    ...requests.map(r => r.timestamp?.seconds ? new Date(r.timestamp.seconds * 1000).getFullYear() : null),
    ...(sales || []).map(s => s.timestamp?.seconds ? new Date(s.timestamp.seconds * 1000).getFullYear() : null),
    ...Object.values(yearlyQuotas).map(b => b.yearKey ? Number(b.yearKey) : null),
  ].filter(Boolean))].sort((a, b) => b - a);
  const yearOptions = allYears.length > 0 ? allYears : [currentYear];

  // ── sale records ──
  const saleRecords = React.useMemo(() => (sales || []).map(s => ({
    ...s,
    _type: 'sale',
    requesterName: s.soldBy || s.buyerName || '-',
    dept: s.dept || 'pr',
    status: 'SALE',
    items: s.items || [],
    totalPrice: s.totalAmount || 0,
    totalItems: s.totalQty || 0,
  })), [sales]);

  // ── req records ──
  const reqRecords = React.useMemo(() => requests.map(r => ({
    ...r,
    _type: r.orderedByAdmin ? 'proxy' : 'normal',
  })), [requests]);

  // ── base list ตาม mainTab + subFilter ──
  const baseList = React.useMemo(() => {
    if (mainTab === 'sale') return saleRecords;
    if (subFilter === 'normal') return reqRecords.filter(r => r._type === 'normal');
    if (subFilter === 'proxy')  return reqRecords.filter(r => r._type === 'proxy');
    return reqRecords;
  }, [mainTab, subFilter, reqRecords, saleRecords]);

  // ── filtered ──
  const filtered = React.useMemo(() => {
    let list = baseList.filter(r => {
      if (!r.timestamp?.seconds) return historyYearFilter === 'all';
      const d = new Date(r.timestamp.seconds * 1000);
      const matchYear  = historyYearFilter === 'all' || String(d.getFullYear()) === historyYearFilter;
      const matchMonth = historyMonthFilter === 'all' || String(d.getMonth()) === historyMonthFilter;
      const matchDept  = historyDeptFilter === 'all' || r.dept === historyDeptFilter;
      return matchYear && matchMonth && matchDept;
    });

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(r => {
        const nameMatch    = (r.requesterName || '').toLowerCase().includes(q);
        const deptMatch    = (departments[r.dept]?.name || r.dept || '').toLowerCase().includes(q);
        const itemMatch    = (r.items || []).some(i => (i.productName || '').toLowerCase().includes(q));
        const projectMatch = (r.projectName || r.note || '').toLowerCase().includes(q);
        const buyerMatch   = (r.buyerName || '').toLowerCase().includes(q);
        const dateMatch    = r.timestamp?.seconds
          ? new Date(r.timestamp.seconds * 1000).toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' }).includes(q) ||
            new Date(r.timestamp.seconds * 1000).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: '2-digit' }).toLowerCase().includes(q)
          : false;
        return nameMatch || deptMatch || itemMatch || projectMatch || buyerMatch || dateMatch;
      });
    }

    return list.sort((a, b) => (b.timestamp?.seconds || 0) - (a.timestamp?.seconds || 0));
  }, [baseList, historyYearFilter, historyMonthFilter, historyDeptFilter, searchQuery, departments]);

  const getStatusBadge = (rec) => {
    if (rec._type === 'sale')        return <span className="px-2.5 py-1 rounded-full text-[9px] font-black bg-blue-100 text-blue-600 uppercase">SALE</span>;
    if (rec.status === 'DISPATCHED') return <span className="px-2.5 py-1 rounded-full text-[9px] font-black bg-blue-100 text-blue-600 uppercase">DISPATCHED</span>;
    if (rec.status === 'APPROVED')   return <span className="px-2.5 py-1 rounded-full text-[9px] font-black bg-emerald-100 text-emerald-600 uppercase">APPROVED</span>;
    if (rec.status === 'pending')    return <span className="px-2.5 py-1 rounded-full text-[9px] font-black bg-orange-100 text-orange-600 uppercase">PENDING</span>;
    return <span className="px-2.5 py-1 rounded-full text-[9px] font-black bg-slate-100 text-slate-500 uppercase">{rec.status}</span>;
  };

  const getRowIcon = (rec) => {
    if (rec._type === 'sale')  return <ShoppingBag size={14} className="text-blue-500" />;
    if (rec._type === 'proxy') return <User2 size={14} className="text-purple-500" />;
    return <FileText size={14} className="text-slate-400" />;
  };

  const getRowIconBg = (rec) => {
    if (rec._type === 'sale')  return 'bg-blue-50';
    if (rec._type === 'proxy') return 'bg-purple-50';
    return 'bg-slate-50';
  };

  return (
    <div className="max-w-6xl mx-auto animate-in fade-in duration-500 pb-10 space-y-4">

      {/* ── Search ── */}
      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none w-4 h-4" />
        <input
          type="text"
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          placeholder={lang === 'th' ? 'ค้นหาชื่อ แผนก สินค้า โครงการ หรือวันที่...' : 'Search name, dept, item, project or date...'}
          className="w-full pl-11 pr-10 py-3 bg-white border border-slate-200 rounded-[14px] text-[13px] outline-none focus:border-[#f56522] focus:ring-2 focus:ring-orange-100 transition-all"
        />
        {searchQuery && (
          <button onClick={() => setSearchQuery('')} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"><X size={14} /></button>
        )}
      </div>

      {/* ── Main Tab: ใบเบิก | ขาย ── */}
      <div className="flex gap-2">
        <button
          onClick={() => { setMainTab('req'); setSubFilter('all'); }}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-[12px] text-[13px] font-black transition-all
            ${mainTab === 'req' ? 'bg-slate-900 text-white shadow-md' : 'bg-white border border-slate-200 text-slate-500 hover:border-slate-300'}`}>
          <FileText size={14} />
          {lang === 'th' ? 'ใบเบิก' : 'Requisitions'}
          <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${mainTab === 'req' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'}`}>
            {reqRecords.length}
          </span>
        </button>
        <button
          onClick={() => { setMainTab('sale'); setSubFilter('all'); }}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-[12px] text-[13px] font-black transition-all
            ${mainTab === 'sale' ? 'bg-blue-600 text-white shadow-md shadow-blue-200' : 'bg-white border border-slate-200 text-slate-500 hover:border-slate-300'}`}>
          <ShoppingBag size={14} />
          {lang === 'th' ? 'ขาย' : 'Sales'}
          <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${mainTab === 'sale' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'}`}>
            {saleRecords.length}
          </span>
        </button>
      </div>

      {/* ── Sub-filter: เฉพาะแท็บใบเบิก ── */}
      {mainTab === 'req' && (
        <div className="flex gap-2 flex-wrap">
          {[
            { id: 'all',    label: lang === 'th' ? 'ทั้งหมด' : 'All',       count: reqRecords.length },
            { id: 'normal', label: lang === 'th' ? 'เบิกปกติ' : 'Normal',   count: reqRecords.filter(r => r._type === 'normal').length },
            { id: 'proxy',  label: lang === 'th' ? 'เบิกแทน' : 'On Behalf', count: reqRecords.filter(r => r._type === 'proxy').length },
          ].map(sub => (
            <button key={sub.id} onClick={() => setSubFilter(sub.id)}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[12px] font-semibold border transition-all
                ${subFilter === sub.id ? 'bg-[#f56522] text-white border-[#f56522] shadow-sm shadow-orange-200' : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300'}`}>
              {sub.label}
              <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${subFilter === sub.id ? 'bg-white/25 text-white' : 'bg-slate-100 text-slate-400'}`}>
                {sub.count}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* ── Date / Dept Filters ── */}
      <div className="flex flex-wrap gap-2 items-center">
        <select value={historyYearFilter}
          onChange={e => { setHistoryYearFilter(e.target.value); setHistoryMonthFilter('all'); }}
          className="bg-white border border-slate-200 rounded-[12px] px-4 py-2.5 text-[12px] font-semibold text-slate-700 outline-none focus:border-[#f56522]">
          <option value="all">{lang === 'th' ? 'ทุกปี' : 'All Years'}</option>
          {yearOptions.map(y => <option key={y} value={y}>{y}</option>)}
        </select>

        {historyYearFilter !== 'all' && (
          <select value={historyMonthFilter} onChange={e => setHistoryMonthFilter(e.target.value)}
            className="bg-white border border-slate-200 rounded-[12px] px-4 py-2.5 text-[12px] font-semibold text-slate-700 outline-none focus:border-[#f56522]">
            <option value="all">{lang === 'th' ? 'ทุกเดือน' : 'All Months'}</option>
            {Array.from({ length: 12 }, (_, i) => (
              <option key={i} value={i}>{new Date(2000, i).toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-US', { month: 'long' })}</option>
            ))}
          </select>
        )}

        <select value={historyDeptFilter} onChange={e => setHistoryDeptFilter(e.target.value)}
          className="bg-white border border-slate-200 rounded-[12px] px-4 py-2.5 text-[12px] font-semibold text-slate-700 outline-none focus:border-[#f56522]">
          <option value="all">{lang === 'th' ? 'ทุกแผนก' : 'All Depts'}</option>
          {Object.entries(departments).map(([id, d]) => <option key={id} value={id}>{d.name}</option>)}
        </select>

        {(historyYearFilter !== 'all' || historyMonthFilter !== 'all' || historyDeptFilter !== 'all' || searchQuery) && (
          <button
            onClick={() => { setHistoryYearFilter(String(currentYear)); setHistoryMonthFilter('all'); setHistoryDeptFilter('all'); setSearchQuery(''); }}
            className="text-[11px] font-semibold text-slate-400 hover:text-rose-500 transition-colors px-3 py-2 bg-white border border-slate-200 rounded-[12px] flex items-center gap-1.5">
            <X size={12} /> {lang === 'th' ? 'ล้างตัวกรอง' : 'Clear filters'}
          </button>
        )}
      </div>

      {/* ── Result count + Print ── */}
      <div className="flex gap-3 items-center justify-between">
        <div className={`px-4 py-2.5 rounded-[12px] font-semibold text-[12px] text-white flex items-center gap-2
          ${mainTab === 'sale' ? 'bg-blue-600' : 'bg-slate-900'}`}>
          {mainTab === 'sale' ? <ShoppingBag size={14} /> : <ClipboardList size={14} />}
          {lang === 'th' ? `${filtered.length} รายการ` : `${filtered.length} records`}
        </div>
        <button onClick={() => onPrint(filtered.filter(r => r._type !== 'sale'))}
          className="flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 rounded-[12px] text-[12px] font-semibold text-slate-600 hover:border-slate-300 hover:shadow-sm transition-all">
          <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <polyline points="6 9 6 2 18 2 18 9" /><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" /><rect x="6" y="14" width="12" height="8" />
          </svg>
          Print
        </button>
      </div>

      {/* ── Table ── */}
      <div className="bg-white rounded-[24px] border border-slate-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[12px] min-w-[680px]">
            <thead className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100">
              <tr>
                <th className="px-4 py-4 w-8" />
                <th className="px-4 py-4">{lang === 'th' ? 'วันที่' : 'Date'}</th>
                <th className="px-4 py-4">{lang === 'th' ? 'ชื่อ' : 'Name'}</th>
                <th className="px-4 py-4">{lang === 'th' ? 'แผนก' : 'Dept'}</th>
                <th className="px-4 py-4">{lang === 'th' ? 'สินค้า / โครงการ' : 'Items / Project'}</th>
                <th className="px-4 py-4 text-center">{lang === 'th' ? 'สถานะ' : 'Status'}</th>
                <th className="px-4 py-4 text-right">{lang === 'th' ? 'ราคา' : 'Amount'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-14 text-center">
                    <div className="flex flex-col items-center gap-2 text-slate-300">
                      {mainTab === 'sale' ? <ShoppingBag size={28} className="opacity-40" /> : <ClipboardList size={28} className="opacity-40" />}
                      <p className="text-[11px] font-black uppercase tracking-widest">{lang === 'th' ? 'ไม่มีข้อมูล' : 'No data'}</p>
                    </div>
                  </td>
                </tr>
              ) : filtered.map((rec, idx) => {
                const items = rec.items || [];
                const isSale  = rec._type === 'sale';
                const isProxy = rec._type === 'proxy';
                const projName = rec.projectName || (rec.note?.includes(' — ') ? rec.note.split(' — ')[1] : rec.note) || '';

                return (
                  <tr key={rec.id || idx}
                    onClick={() => !isSale && setViewOrderDetails(rec)}
                    className={`transition-colors ${isSale ? 'cursor-default' : 'cursor-pointer hover:bg-orange-50/40'}`}>

                    {/* Icon */}
                    <td className="px-4 py-3.5">
                      <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${getRowIconBg(rec)}`}>
                        {getRowIcon(rec)}
                      </div>
                    </td>

                    {/* Date */}
                    <td className="px-4 py-3.5 font-mono text-slate-500 whitespace-nowrap text-[11px]">
                      {rec.timestamp?.seconds
                        ? new Date(rec.timestamp.seconds * 1000).toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-US', { day: 'numeric', month: 'short', year: '2-digit' })
                        : '-'}
                    </td>

                    {/* Name */}
                    <td className="px-4 py-3.5">
                      <p className="font-bold text-slate-800 text-[13px] leading-snug">
                        {isSale ? (rec.buyerName || '-') : rec.requesterName}
                      </p>
                      {isProxy && (
                        <p className="text-[10px] text-purple-500 font-semibold mt-0.5">
                          {lang === 'th' ? 'เบิกแทนโดย' : 'By'} {rec.orderedByAdmin}
                        </p>
                      )}
                      {isSale && rec.soldBy && (
                        <p className="text-[10px] text-blue-500 font-semibold mt-0.5">
                          {lang === 'th' ? 'ขายโดย' : 'Sold by'} {rec.soldBy}
                        </p>
                      )}
                    </td>

                    {/* Dept */}
                    <td className="px-4 py-3.5 text-slate-500 text-[12px]">
                      {departments[rec.dept]?.name || rec.dept || '-'}
                    </td>

                    {/* Items + Project */}
                    <td className="px-4 py-3.5">
                      <div className="space-y-1">
                        {items.slice(0, 3).map((item, i) => (
                          <div key={i} className="flex items-center gap-2">
                            <span className="text-slate-700 text-[12px] truncate max-w-[140px]">{item.productName}</span>
                            <span className={`shrink-0 font-black font-mono text-[10px] px-1.5 py-0.5 rounded
                              ${isSale ? 'bg-blue-50 text-blue-600' : 'bg-orange-50 text-[#f56522]'}`}>
                              ×{item.quantity}
                            </span>
                          </div>
                        ))}
                        {items.length > 3 && (
                          <p className="text-[10px] text-slate-400">+{items.length - 3} {lang === 'th' ? 'รายการ' : 'more'}</p>
                        )}
                        {projName && (
                          <p className="text-[10px] text-slate-400 mt-0.5 flex items-center gap-1">
                            <span>📋</span> {projName}
                          </p>
                        )}
                      </div>
                    </td>

                    {/* Status */}
                    <td className="px-4 py-3.5 text-center">{getStatusBadge(rec)}</td>

                    {/* Amount */}
                    <td className="px-4 py-3.5 text-right">
                      <p className={`font-black font-mono text-[13px] ${isSale ? 'text-blue-600' : 'text-[#f56522]'}`}>
                        ฿{(rec.totalPrice || rec.totalAmount || 0).toLocaleString()}
                      </p>
                      {rec.approvedBy && !isSale && (
                        <p className="text-[10px] text-slate-400 mt-0.5 flex items-center justify-end gap-1">
                          <CheckCircle2 size={10} className="text-emerald-500" />{rec.approvedBy}
                        </p>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
};

export default HistoryReportPage;