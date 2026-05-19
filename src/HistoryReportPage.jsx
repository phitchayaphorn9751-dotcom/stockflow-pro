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
  const [typeFilter, setTypeFilter] = React.useState('all'); // all | normal | proxy | sale

  const allYears = [...new Set([
    ...requests.map(r => r.timestamp?.seconds ? new Date(r.timestamp.seconds * 1000).getFullYear() : null),
    ...(sales || []).map(s => s.timestamp?.seconds ? new Date(s.timestamp.seconds * 1000).getFullYear() : null),
    ...Object.values(yearlyQuotas).map(b => b.yearKey ? Number(b.yearKey) : null),
  ].filter(Boolean))].sort((a, b) => b - a);
  const yearOptions = allYears.length > 0 ? allYears : [currentYear];

  // ── แปลง sales เป็น record เดียวกับ requests ──
  const saleRecords = (sales || []).map(s => ({
    ...s,
    _type: 'sale',
    requesterName: s.soldBy || s.buyerName || '-',
    dept: 'pr',
    status: 'DISPATCHED',
    items: s.items || [],
    totalPrice: s.totalAmount || 0,
    totalItems: s.totalQty || 0,
    approvedBy: s.soldBy || '-',
  }));

  // ── รวม requests + sales ──
  const allRecords = React.useMemo(() => {
    const reqs = requests.map(r => ({ ...r, _type: r.orderedByAdmin ? 'proxy' : 'normal' }));
    const combined = typeFilter === 'sale' ? saleRecords
      : typeFilter === 'normal' ? reqs.filter(r => r._type === 'normal')
      : typeFilter === 'proxy' ? reqs.filter(r => r._type === 'proxy')
      : [...reqs, ...saleRecords];
    return combined;
  }, [requests, saleRecords, typeFilter]);

  // ── Filter ──
  const filtered = React.useMemo(() => {
    let list = allRecords.filter(r => {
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
  }, [allRecords, historyYearFilter, historyMonthFilter, historyDeptFilter, searchQuery]);

  const typeTabs = [
    { id: 'all',    label: lang === 'th' ? 'ทั้งหมด' : 'All',           count: allRecords.length },
    { id: 'normal', label: lang === 'th' ? 'เบิกปกติ' : 'Normal',       count: requests.filter(r => !r.orderedByAdmin).length },
    { id: 'proxy',  label: lang === 'th' ? 'เบิกแทน (Admin)' : 'Proxy', count: requests.filter(r => r.orderedByAdmin).length },
    { id: 'sale',   label: lang === 'th' ? 'ขาย' : 'Sales',             count: saleRecords.length },
  ];

  const getStatusBadge = (rec) => {
    if (rec._type === 'sale') return <span className="px-2.5 py-1 rounded-full text-[9px] font-black bg-blue-100 text-blue-600 uppercase">SALE</span>;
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

  return (
    <div className="max-w-6xl mx-auto animate-in fade-in duration-500 pb-10 space-y-5">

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

      {/* ── Type tabs ── */}
      <div className="flex flex-wrap gap-2">
        {typeTabs.map(tab => (
          <button key={tab.id} onClick={() => setTypeFilter(tab.id)}
            className={`px-3 py-2 rounded-full text-[12px] font-semibold border transition-all flex items-center gap-2 shrink-0
              ${typeFilter === tab.id ? 'bg-slate-900 text-white border-slate-900 shadow-sm' : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300'}`}>
            {tab.label}
            <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${typeFilter === tab.id ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'}`}>{tab.count}</span>
          </button>
        ))}
      </div>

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
          <button onClick={() => { setHistoryYearFilter(String(currentYear)); setHistoryMonthFilter('all'); setHistoryDeptFilter('all'); setSearchQuery(''); }}
            className="text-[11px] font-semibold text-slate-400 hover:text-rose-500 transition-colors px-3 py-2 bg-white border border-slate-200 rounded-[12px] flex items-center gap-1.5">
            <X size={12} /> {lang === 'th' ? 'ล้างทั้งหมด' : 'Clear all'}
          </button>
        )}
      </div>

      {/* ── Header row ── */}
      <div className="flex gap-3 items-center justify-between">
        <div className="px-4 py-2.5 rounded-[12px] font-semibold text-[12px] bg-slate-900 text-white flex items-center gap-2">
          <ClipboardList size={14} />
          {searchQuery
            ? (lang === 'th' ? `พบ ${filtered.length} รายการ` : `${filtered.length} results`)
            : (lang === 'th' ? `รายการทั้งหมด (${filtered.length})` : `All Records (${filtered.length})`)}
        </div>
        <button onClick={() => onPrint(filtered.filter(r => r._type !== 'sale'))}
          className="flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 rounded-[12px] text-[12px] font-semibold text-slate-600 hover:border-slate-300 hover:shadow-sm transition-all">
          <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <polyline points="6 9 6 2 18 2 18 9" /><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" /><rect x="6" y="14" width="12" height="8" />
          </svg>
          {lang === 'th' ? 'Print' : 'Print'}
        </button>
      </div>

      {/* ── Table ── */}
      <div className="bg-white rounded-[24px] border border-slate-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[12px] min-w-[720px]">
            <thead className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100">
              <tr>
                <th className="px-4 py-4 w-8"></th>
                <th className="px-4 py-4">{lang === 'th' ? 'วันที่' : 'Date'}</th>
                <th className="px-4 py-4">{lang === 'th' ? 'ชื่อ / ผู้ดำเนินการ' : 'Name / By'}</th>
                <th className="px-4 py-4">{lang === 'th' ? 'แผนก' : 'Dept'}</th>
                <th className="px-4 py-4">{lang === 'th' ? 'สินค้า / โครงการ' : 'Items / Project'}</th>
                <th className="px-4 py-4 text-center">{lang === 'th' ? 'สถานะ' : 'Status'}</th>
                <th className="px-4 py-4 text-right">{lang === 'th' ? 'ราคา' : 'Amount'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center text-slate-300 font-black uppercase text-[11px] tracking-widest">
                    {lang === 'th' ? 'ไม่มีข้อมูล' : 'No data'}
                  </td>
                </tr>
              ) : filtered.map((rec, idx) => {
                const items = rec.items || [];
                const isSale = rec._type === 'sale';
                const isProxy = rec._type === 'proxy';
                const projName = rec.projectName || (rec.note?.includes(' — ') ? rec.note.split(' — ')[1] : rec.note) || '';

                return (
                  <tr key={rec.id || idx}
                    onClick={() => !isSale && setViewOrderDetails(rec)}
                    className={`transition-colors ${isSale ? 'cursor-default' : 'cursor-pointer hover:bg-orange-50/30'}`}>

                    {/* Icon */}
                    <td className="px-4 py-4">
                      <div className={`w-7 h-7 rounded-lg flex items-center justify-center
                        ${isSale ? 'bg-blue-50' : isProxy ? 'bg-purple-50' : 'bg-slate-50'}`}>
                        {getRowIcon(rec)}
                      </div>
                    </td>

                    {/* Date */}
                    <td className="px-4 py-4 font-mono text-slate-500 whitespace-nowrap text-[11px]">
                      {rec.timestamp?.seconds
                        ? new Date(rec.timestamp.seconds * 1000).toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-US', { day: 'numeric', month: 'short', year: '2-digit' })
                        : '-'}
                    </td>

                    {/* Name */}
                    <td className="px-4 py-4">
                      <p className="font-bold text-slate-800 text-[13px]">
                        {isSale ? (rec.buyerName || rec.soldBy || '-') : rec.requesterName}
                      </p>
                      {isProxy && (
                        <p className="text-[10px] text-purple-500 font-semibold mt-0.5">
                          เบิกแทนโดย {rec.orderedByAdmin}
                        </p>
                      )}
                      {isSale && rec.soldBy && (
                        <p className="text-[10px] text-blue-500 font-semibold mt-0.5">ขายโดย {rec.soldBy}</p>
                      )}
                    </td>

                    {/* Dept */}
                    <td className="px-4 py-4 text-slate-500 text-[12px]">
                      {departments[rec.dept]?.name || rec.dept || '-'}
                    </td>

                    {/* Items + Project */}
                    <td className="px-4 py-4">
                      <div className="space-y-1">
                        {items.slice(0, 3).map((item, i) => (
                          <div key={i} className="flex items-center gap-2 text-[12px]">
                            <span className="text-slate-700 truncate max-w-[140px]">{item.productName}</span>
                            <span className={`shrink-0 font-black font-mono text-[10px] px-1.5 py-0.5 rounded
                              ${isSale ? 'bg-blue-50 text-blue-600' : 'bg-orange-50 text-[#f56522]'}`}>×{item.quantity}</span>
                          </div>
                        ))}
                        {items.length > 3 && <p className="text-[10px] text-slate-400">+{items.length - 3} {lang === 'th' ? 'รายการ' : 'more'}</p>}
                        {projName && <p className="text-[10px] text-slate-400 mt-0.5">📋 {projName}</p>}
                      </div>
                    </td>

                    {/* Status */}
                    <td className="px-4 py-4 text-center">{getStatusBadge(rec)}</td>

                    {/* Amount */}
                    <td className="px-4 py-4 text-right">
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