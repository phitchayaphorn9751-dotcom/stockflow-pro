import React from 'react';
import { ClipboardList, CheckCircle2 } from 'lucide-react';

const HistoryReportPage = ({
  t, lang,
  requests, departments, yearlyQuotas, budgetHistory,
  currentYear,
  historyYearFilter, setHistoryYearFilter,
  historyMonthFilter, setHistoryMonthFilter,
  historyDeptFilter, setHistoryDeptFilter,
  historyTab,
  setViewOrderDetails,
  onPrint,
}) => {
  const allYears = [...new Set([
    ...requests.map(r => r.timestamp?.seconds ? new Date(r.timestamp.seconds * 1000).getFullYear() : null),
    ...Object.values(yearlyQuotas).map(b => b.yearKey ? Number(b.yearKey) : null),
  ].filter(Boolean))].sort((a, b) => b - a);
  const yearOptions = allYears.length > 0 ? allYears : [currentYear];

  // Filter requests
  const filteredRequests = requests.filter(r => {
    if (!r.timestamp?.seconds) return historyYearFilter === 'all';
    const d = new Date(r.timestamp.seconds * 1000);
    const year = d.getFullYear();
    const month = d.getMonth();
    const matchYear = historyYearFilter === 'all' || String(year) === historyYearFilter;
    const matchMonth = historyMonthFilter === 'all' || String(month) === historyMonthFilter;
    const matchDept = historyDeptFilter === 'all' || r.dept === historyDeptFilter;
    return matchYear && matchMonth && matchDept;
  }).sort((a, b) => (b.timestamp?.seconds || 0) - (a.timestamp?.seconds || 0));

  return (
    <div className="max-w-6xl mx-auto animate-in fade-in duration-500 pb-10 space-y-6">

      {/* Filters */}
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
              <option key={i} value={i}>
                {new Date(2000, i).toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-US', { month: 'long' })}
              </option>
            ))}
          </select>
        )}

        <select value={historyDeptFilter} onChange={e => setHistoryDeptFilter(e.target.value)}
          className="bg-white border border-slate-200 rounded-[12px] px-4 py-2.5 text-[12px] font-semibold text-slate-700 outline-none focus:border-[#f56522]">
          <option value="all">{lang === 'th' ? 'ทุกแผนก' : 'All Depts'}</option>
          {Object.entries(departments).map(([id, d]) => (
            <option key={id} value={id}>{d.name}</option>
          ))}
        </select>

        {(historyYearFilter !== 'all' || historyMonthFilter !== 'all' || historyDeptFilter !== 'all') && (
          <button
            onClick={() => {
              setHistoryYearFilter(String(currentYear));
              setHistoryMonthFilter('all');
              setHistoryDeptFilter('all');
            }}
            className="text-[11px] font-semibold text-slate-400 hover:text-rose-500 transition-colors px-3 py-2 bg-white border border-slate-200 rounded-[12px]">
            {lang === 'th' ? 'ล้างตัวกรอง' : 'Clear'}
          </button>
        )}
      </div>

      {/* Header row */}
      <div className="flex gap-3 items-center justify-between">
        <div className="px-5 py-3 rounded-[14px] font-semibold text-[12px] bg-slate-900 text-white shadow-md flex items-center gap-2">
          <ClipboardList size={15} />
          {lang === 'th' ? `ใบเบิกทั้งหมด (${filteredRequests.length})` : `All Orders (${filteredRequests.length})`}
        </div>
        <button
          onClick={() => onPrint(filteredRequests)}
          className="flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 rounded-[12px] text-[12px] font-semibold text-slate-600 hover:border-slate-300 hover:shadow-sm transition-all">
          <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <polyline points="6 9 6 2 18 2 18 9" />
            <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
            <rect x="6" y="14" width="12" height="8" />
          </svg>
          {lang === 'th' ? 'Print รายงาน' : 'Print Report'}
        </button>
      </div>

      {/* Table */}
      <div className="bg-white rounded-[24px] border border-slate-100 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100 bg-slate-50/50">
          <h4 className="text-[12px] font-black text-slate-800 uppercase tracking-widest">
            {lang === 'th' ? 'ประวัติใบเบิกพัสดุทั้งหมด' : 'All Requisition History'}
          </h4>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[12px] min-w-[700px]">
            <thead className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase tracking-widest">
              <tr>
                <th className="px-5 py-4">{lang === 'th' ? 'วันที่' : 'Date'}</th>
                <th className="px-5 py-4">{lang === 'th' ? 'ผู้เบิก' : 'Requester'}</th>
                <th className="px-5 py-4">{lang === 'th' ? 'แผนก' : 'Dept'}</th>
                <th className="px-5 py-4">{lang === 'th' ? 'สินค้า / จำนวน' : 'Items / Qty'}</th>
                <th className="px-5 py-4 text-center">{lang === 'th' ? 'สถานะ' : 'Status'}</th>
                <th className="px-5 py-4">{lang === 'th' ? 'ผู้อนุมัติ' : 'Approved By'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {filteredRequests.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-slate-300 font-black uppercase text-[11px] tracking-widest">
                    {lang === 'th' ? 'ไม่มีข้อมูล' : 'No data'}
                  </td>
                </tr>
              ) : filteredRequests.map(req => {
                const items = req.items || [];
                return (
                  <tr key={req.id} onClick={() => setViewOrderDetails(req)}
                    className="hover:bg-orange-50/30 cursor-pointer transition-colors">
                    <td className="px-5 py-4 font-mono text-slate-500 whitespace-nowrap text-[12px]">
                      {req.timestamp?.seconds
                        ? new Date(req.timestamp.seconds * 1000).toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-US', { day: 'numeric', month: 'short', year: '2-digit' })
                        : '-'}
                    </td>
                    <td className="px-5 py-4 font-bold text-slate-800 text-[13px]">{req.requesterName}</td>
                    <td className="px-5 py-4 text-slate-500 text-[12px]">{departments[req.dept]?.name || req.dept}</td>
                    <td className="px-5 py-4">
                      <div className="space-y-1">
                        {items.map((item, idx) => (
                          <div key={idx} className="flex items-center justify-between gap-3 text-[12px]">
                            <span className="text-slate-700 truncate max-w-[160px]">{item.productName}</span>
                            <span className="shrink-0 font-black font-mono text-[#f56522] bg-orange-50 px-2 py-0.5 rounded-lg text-[11px]">×{item.quantity}</span>
                          </div>
                        ))}
                        {items.length === 0 && <span className="text-slate-300 text-[11px]">—</span>}
                      </div>
                    </td>
                    <td className="px-5 py-4 text-center">
                      <span className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase
                        ${req.status === 'APPROVED' ? 'bg-emerald-100 text-emerald-600' :
                          req.status === 'pending' ? 'bg-orange-100 text-orange-600' :
                          'bg-slate-100 text-slate-500'}`}>
                        {req.status === 'pending' ? 'PENDING' :
                         req.status === 'canceled' ? 'CANCELED' : req.status}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-[12px] font-medium text-slate-600">
                      {req.approvedBy
                        ? <span className="flex items-center gap-1"><CheckCircle2 size={12} className="text-emerald-500 shrink-0" />{req.approvedBy}</span>
                        : <span className="text-slate-300">-</span>
                      }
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
