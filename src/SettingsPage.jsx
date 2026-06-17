import React, { useState } from 'react';
import {
  Settings, Wallet, User2, Layers, Save, Trash2, UserPlus,
  KeyRound, PlusCircle, Calendar, Plus, X, ChevronDown, Pencil,
  Workflow, Lock, PlayCircle, FolderPlus, ClipboardCheck, Coins, CheckCircle2
} from 'lucide-react';

// ============================================
// QuotaTab
// ============================================
const QuotaTab = ({ lang, departments, yearlyQuotas, deptSpentThisMonth, currentYearKey, onUpdateQuota, requests, procurementSettings, onSaveProcurementSettings, onCloseYear }) => {
  const [showModal, setShowModal] = useState(false);
  const [selDept, setSelDept] = useState('');
  const [amount, setAmount] = useState('');
  const [showCloseYearModal, setShowCloseYearModal] = useState(false);
  const [editBudgetDL, setEditBudgetDL] = useState(false);

  const currentYear = Number(currentYearKey);
  // ใช้ปีงบประมาณปัจจุบันเสมอ ไม่ต้องเลือก
  const selYear = currentYearKey;

  // deadline แยกตามปีที่เลือก — ดึงจาก procurementSettings[selYear]
  const yearSettings = procurementSettings?.[selYear] || procurementSettings || {};
  const [budgetDL, setBudgetDL] = useState((yearSettings?.budgetDeadline || '').split('T')[0]);

  React.useEffect(() => {
    const ys = procurementSettings?.[selYear] || procurementSettings || {};
    setBudgetDL((ys?.budgetDeadline || '').split('T')[0]);
  }, [procurementSettings, selYear]);

  const isBudgetLocked = yearSettings?.budgetDeadline
    ? new Date() > new Date(yearSettings.budgetDeadline) : false;

  const handleSave = (e) => {
    e.preventDefault();
    if (!selDept || !selYear || !amount) return;
    onUpdateQuota(selDept, amount, selYear);
    setShowModal(false);
    setSelDept(''); setAmount('');
  };

  const allRecords = Object.entries(yearlyQuotas)
    .map(([key, val]) => {
      const spent = requests.filter(r => {
        if (r.status !== 'APPROVED' && r.status !== 'DISPATCHED' && r.status !== 'pending') return false;
        if (!r.timestamp?.seconds) return false;
        return r.dept === val.deptId && new Date(r.timestamp.seconds * 1000).getFullYear()+543 === Number(val.yearKey);
      }).reduce((s, r) => s + (r.totalPrice || 0), 0);
      return { ...val, key, spent, remaining: val.quota - spent };
    })
    .sort((a, b) => (b.yearKey || '').localeCompare(a.yearKey || '') || (a.deptName || '').localeCompare(b.deptName || ''));

  const byYear = allRecords.reduce((acc, r) => {
    if (!acc[r.yearKey]) acc[r.yearKey] = [];
    acc[r.yearKey].push(r);
    return acc;
  }, {});

  // ตั้งค่า viewYear เป็นปีล่าสุดที่มีข้อมูล (ต้องอยู่หลัง byYear)
  React.useEffect(() => {
    const pastYears = Object.keys(byYear).filter(y => y !== selYear).sort((a,b) => b.localeCompare(a));
    if (pastYears.length > 0 && !viewYear) setViewYear(pastYears[0]);
  }, [Object.keys(byYear).join(',')]);

  return (
    <div className="space-y-6 animate-in fade-in">
      <div className="flex justify-between items-start gap-4 flex-wrap">
        <div className="flex-1 min-w-0">
          <h3 className="text-[14px] font-black text-slate-800 uppercase tracking-widest flex items-center gap-3">
            <Settings size={18} className="text-[#f56522]" />
            {lang === 'th' ? 'งบประมาณรายปี' : 'Yearly Budget'}
          </h3>
          <p className="text-[11px] font-bold text-slate-400 mt-1">
            {lang === 'th' ? 'กำหนดงบประมาณรายปีสำหรับแต่ละแผนก (รวม PR)' : 'Set annual budget per department.'}
          </p>
          {/* เดือนเริ่มต้นปีงบประมาณ */}
          {(() => {
            const MONTHS = ['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];
            const fsm = yearSettings?.fiscalStartMonth ?? 4;
            const endMonth = (fsm - 1 + 12) % 12;
            return (
              <div className="flex items-center gap-2 mt-2 mb-2 flex-wrap">
                <span className="text-[11px] font-bold text-slate-500">📅 เดือนเริ่มต้นปีงบประมาณ {selYear}:</span>
                <select value={fsm}
                  onChange={e => onSaveProcurementSettings({ fiscalStartMonth: Number(e.target.value), yearKey: selYear })}
                  className="text-[12px] font-bold border border-slate-200 rounded-[8px] px-3 py-1 outline-none focus:border-[#f56522] bg-white cursor-pointer">
                  {MONTHS.map((m,i) => (
                    <option key={i} value={i}>{m}</option>
                  ))}
                </select>
                <span className="text-[10px] text-slate-400">
                  → {MONTHS[fsm]} {selYear} ถึง {MONTHS[endMonth]} {Number(selYear)+1}
                </span>
              </div>
            );
          })()}
          {/* budget deadline status — แยกตามปีที่เลือก */}
          <div className="flex items-center gap-3 mt-2 flex-wrap">
            {isBudgetLocked ? (
              <span className="inline-flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-1 rounded-full bg-rose-50 text-rose-500 border border-rose-200">
                🔒 ปิดรับการตั้งงบปี {selYear} แล้ว
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-600 border border-emerald-200">
                ✏️ อยู่ในช่วงตั้งงบปี {selYear}
              </span>
            )}
            {yearSettings?.budgetDeadline && (() => {
              const dl = new Date(yearSettings.budgetDeadline);
              const diffDays = Math.ceil((dl - new Date()) / (1000*60*60*24));
              const dateStr = dl.toLocaleDateString('th-TH', { day:'numeric', month:'long', year:'numeric' });
              const timeStr = dl.toLocaleTimeString('th-TH', { hour:'2-digit', minute:'2-digit' });
              return (
                <span className={`text-[10px] font-semibold flex items-center gap-1 ${isBudgetLocked ? 'text-rose-400' : diffDays <= 3 ? 'text-amber-500' : 'text-slate-400'}`}>
                  <Calendar size={10}/>
                  Deadline: {dateStr} เวลา {timeStr} น.
                  {!isBudgetLocked && diffDays > 0 && (
                    <span className={`ml-1 px-1.5 py-0.5 rounded-full text-[9px] font-black ${diffDays <= 3 ? 'bg-amber-100 text-amber-600' : 'bg-slate-100 text-slate-500'}`}>
                      เหลือ {diffDays} วัน
                    </span>
                  )}
                  {isBudgetLocked && <span className="ml-1 px-1.5 py-0.5 rounded-full text-[9px] font-black bg-rose-100 text-rose-500">หมดเวลาแล้ว</span>}
                </span>
              );
            })()}
            {!editBudgetDL && (
              <button onClick={() => setEditBudgetDL(true)}
                className="text-[10px] font-bold text-[#f56522] underline">
                ตั้ง Deadline งบปี {selYear}
              </button>
            )}
          </div>
          {editBudgetDL && (
            <div className="mt-2 flex items-center gap-3 bg-white border border-orange-200 rounded-[12px] p-3 flex-wrap">
              <div>
                <p className="text-[9px] font-bold text-slate-400 uppercase mb-1">Deadline ตั้งงบปี {selYear}</p>
                <input type="date" value={budgetDL} onChange={e => setBudgetDL(e.target.value)}
                  className="text-[12px] font-semibold border border-slate-200 rounded-[8px] px-3 py-1.5 outline-none focus:border-[#f56522]" />
              </div>
              <button onClick={() => { onSaveProcurementSettings({ budgetDeadline: budgetDL ? budgetDL + 'T23:59:59' : '', yearKey: selYear }); setEditBudgetDL(false); }}
                className="flex items-center gap-1.5 bg-[#f56522] text-white text-[11px] font-bold px-3 py-1.5 rounded-[8px] active:scale-95">
                <Save size={12} /> บันทึก
              </button>
              <button onClick={() => setEditBudgetDL(false)} className="text-[11px] text-slate-400">ยกเลิก</button>
            </div>
          )}
        </div>
        <button onClick={() => setShowModal(true)} disabled={isBudgetLocked}
          className="flex items-center gap-2 bg-[#f56522] disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold px-5 py-3 rounded-[14px] text-[12px] shadow-md active:scale-95 transition-all shrink-0">
          <Plus size={16} /> {lang === 'th' ? 'ตั้งงบประมาณ' : 'Set Budget'}
        </button>
      </div>

      {/* ตารางงบแต่ละปี */}
      {Object.keys(byYear).length === 0 ? (
        <div className="bg-white border border-slate-100 rounded-[24px] p-12 text-center shadow-sm">
          <Calendar size={32} className="mx-auto mb-3 text-slate-200" />
          <p className="text-[13px] font-bold text-slate-400">
            {lang === 'th' ? 'ยังไม่มีการตั้งงบประมาณ กดปุ่ม "ตั้งงบประมาณ" เพื่อเริ่มต้น' : 'No budget set yet.'}
          </p>
        </div>
      ) : (
        <>
          {/* งบปีปัจจุบัน */}
          {byYear[selYear] ? (
            <div className={`bg-white border-2 border-orange-200 rounded-[24px] shadow-sm overflow-hidden`}>
              <div className="px-6 py-4 flex justify-between items-center bg-orange-50">
                <div className="flex items-center gap-3">
                  <Calendar size={16} className="text-[#f56522]" />
                  <h4 className="font-black text-[15px] text-orange-700">
                    ปี {selYear} <span className="ml-2 text-[10px] bg-[#f56522] text-white px-2 py-0.5 rounded-full font-bold">ปัจจุบัน</span>
                  </h4>
                </div>
                <div className="flex gap-4 text-[11px] font-bold">
                  <span className="text-slate-500">งบรวม: <span className="font-black text-slate-700 font-mono">฿{byYear[selYear].reduce((s,r)=>s+(r.quota||0),0).toLocaleString()}</span></span>
                  <span className="text-slate-500">ใช้ไป: <span className="font-black text-[#f56522] font-mono">฿{byYear[selYear].reduce((s,r)=>s+(r.spent||0),0).toLocaleString()}</span></span>
                </div>
              </div>
              <div className="divide-y divide-slate-50">
                {byYear[selYear].map((r,i) => {
                  const pct = r.quota > 0 ? Math.min(100,(r.spent/r.quota)*100) : 0;
                  const isOver = r.spent > r.quota;
                  return (
                    <div key={i} className="px-6 py-4 flex items-center gap-5">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-sm shrink-0 ${r.deptId==='pr'?'bg-[#f56522] text-white':'bg-slate-100 text-[#f56522]'}`}>
                        {(r.deptName||r.deptId||'').substring(0,2)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-center mb-1.5">
                          <span className="text-[13px] font-bold text-slate-700">{r.deptName||r.deptId}</span>
                          <div className="flex items-center gap-2 text-[12px] font-mono">
                            <span className={`font-black ${isOver?'text-rose-500':'text-[#f56522]'}`}>฿{r.spent.toLocaleString()}</span>
                            <span className="text-slate-300">/</span>
                            <span className="text-slate-500">฿{(r.quota||0).toLocaleString()}</span>
                          </div>
                        </div>
                        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div className={`h-full rounded-full transition-all ${isOver?'bg-rose-500':pct>=80?'bg-amber-500':'bg-emerald-500'}`} style={{width:`${Math.min(pct,100)}%`}}/>
                        </div>
                        {isOver && <p className="text-[10px] font-black text-rose-500 mt-0.5">เกินงบ ฿{(r.spent-r.quota).toLocaleString()}</p>}
                      </div>
                      <button onClick={() => { setSelDept(r.deptId); setAmount(String(r.quota)); setShowModal(true); }}
                        className="shrink-0 p-2 bg-white border border-slate-200 rounded-lg text-slate-300 hover:text-[#f56522] hover:border-orange-200 transition-all">
                        <Save size={14} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="bg-white border border-slate-100 rounded-[24px] p-8 text-center shadow-sm">
              <p className="text-[13px] font-bold text-slate-400">ยังไม่มีการตั้งงบปี {selYear}</p>
            </div>
          )}

          {/* ประวัติงบปีก่อนหน้า */}
          {Object.keys(byYear).filter(y => y !== selYear).length > 0 && (
            <div className="border-t border-slate-100 pt-4">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className="text-[12px] font-black text-slate-500 uppercase tracking-widest">ประวัติงบปีก่อนหน้า</span>
                </div>
                <select value={viewYear} onChange={e => setViewYear(e.target.value)}
                  className="text-[12px] font-bold border border-slate-200 rounded-[8px] px-3 py-1.5 outline-none focus:border-[#f56522] bg-white cursor-pointer">
                  {Object.keys(byYear).filter(y => y !== selYear).sort((a,b) => b.localeCompare(a)).map(y => (
                    <option key={y} value={y}>ปี {y}</option>
                  ))}
                </select>
              </div>
              {byYear[viewYear] && (
                <div className="bg-white border border-slate-100 rounded-[24px] shadow-sm overflow-hidden">
                  <div className="px-6 py-4 flex justify-between items-center bg-slate-50">
                    <div className="flex items-center gap-3">
                      <Calendar size={16} className="text-slate-400"/>
                      <h4 className="font-black text-[15px] text-slate-700">ปี {viewYear}</h4>
                    </div>
                    <div className="flex gap-4 text-[11px] font-bold">
                      <span className="text-slate-500">งบรวม: <span className="font-black text-slate-700 font-mono">฿{byYear[viewYear].reduce((s,r)=>s+(r.quota||0),0).toLocaleString()}</span></span>
                      <span className="text-slate-500">ใช้ไป: <span className="font-black text-[#f56522] font-mono">฿{byYear[viewYear].reduce((s,r)=>s+(r.spent||0),0).toLocaleString()}</span></span>
                    </div>
                  </div>
                  <div className="divide-y divide-slate-50">
                    {byYear[viewYear].map((r,i) => {
                      const pct = r.quota > 0 ? Math.min(100,(r.spent/r.quota)*100) : 0;
                      const isOver = r.spent > r.quota;
                      return (
                        <div key={i} className="px-6 py-4 flex items-center gap-5">
                          <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-sm shrink-0 ${r.deptId==='pr'?'bg-[#f56522] text-white':'bg-slate-100 text-[#f56522]'}`}>
                            {(r.deptName||r.deptId||'').substring(0,2)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex justify-between items-center mb-1.5">
                              <span className="text-[13px] font-bold text-slate-700">{r.deptName||r.deptId}</span>
                              <div className="flex items-center gap-2 text-[12px] font-mono">
                                <span className={`font-black ${isOver?'text-rose-500':'text-[#f56522]'}`}>฿{r.spent.toLocaleString()}</span>
                                <span className="text-slate-300">/</span>
                                <span className="text-slate-500">฿{(r.quota||0).toLocaleString()}</span>
                              </div>
                            </div>
                            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                              <div className={`h-full rounded-full transition-all ${isOver?'bg-rose-500':pct>=80?'bg-amber-500':'bg-emerald-500'}`} style={{width:`${Math.min(pct,100)}%`}}/>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* ปุ่มปิดรอบปี */}
      {byYear[selYear] && (
        <div className="border-t-2 border-dashed border-rose-100 pt-4">
          <div className="bg-rose-50 border border-rose-200 rounded-[16px] p-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[13px] font-black text-rose-700 mb-1">🔒 ปิดรอบปีงบประมาณ {selYear}</p>
                <p className="text-[11px] text-rose-500 leading-relaxed">
                  สรุปยอดเกิน/เหลือแต่ละแผนก และ Reset งบเป็น 0 เพื่อเริ่มปีใหม่<br/>
                  ข้อมูลใบเบิกและประวัติจะยังคงอยู่ครบ สต๊อกสินค้าไม่เปลี่ยนแปลง
                </p>
              </div>
              <button onClick={() => setShowCloseYearModal(true)}
                className="shrink-0 bg-rose-500 hover:bg-rose-600 text-white text-[12px] font-black px-4 py-2 rounded-[10px] transition-all active:scale-95">
                ปิดรอบปี
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal ปิดรอบปี */}
      {showCloseYearModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center z-[200] p-0 sm:p-6 animate-in fade-in">
          <div className="bg-white w-full sm:rounded-[28px] p-6 sm:p-8 sm:max-w-lg shadow-2xl max-h-[92vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-[18px] font-black text-slate-800 flex items-center gap-2">
                🔒 ปิดรอบปี {selYear}
              </h3>
              <button onClick={() => setShowCloseYearModal(false)} className="p-2 hover:bg-slate-100 rounded-full text-slate-400"><X size={18}/></button>
            </div>

            {/* สรุปแต่ละแผนก */}
            <div className="space-y-2 mb-6">
              <p className="text-[12px] font-black text-slate-500 uppercase tracking-widest mb-3">สรุปยอดปี {selYear}</p>
              {(byYear[selYear] || []).map((r, i) => {
                const diff = (r.quota || 0) - (r.spent || 0);
                const isOver = diff < 0;
                return (
                  <div key={i} className={`flex items-center justify-between p-3 rounded-[12px] border ${isOver ? 'bg-rose-50 border-rose-200' : 'bg-emerald-50 border-emerald-200'}`}>
                    <div className="flex items-center gap-2">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-[11px] font-black ${isOver ? 'bg-rose-500 text-white' : 'bg-emerald-500 text-white'}`}>
                        {(r.deptName || r.deptId || '').substring(0, 2)}
                      </div>
                      <span className="text-[13px] font-semibold text-slate-700">{r.deptName || r.deptId}</span>
                    </div>
                    <div className="text-right">
                      <p className={`text-[14px] font-black font-mono ${isOver ? 'text-rose-600' : 'text-emerald-600'}`}>
                        {isOver ? '▲ เกิน' : '▼ เหลือ'} ฿{Math.abs(diff).toLocaleString()}
                      </p>
                      <p className="text-[10px] text-slate-400">งบ ฿{(r.quota||0).toLocaleString()} / ใช้ ฿{(r.spent||0).toLocaleString()}</p>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="bg-amber-50 border border-amber-200 rounded-[12px] p-3 mb-6">
              <p className="text-[12px] font-semibold text-amber-700">
                ⚠ หลังปิดรอบปี: งบประมาณทุกแผนกจะถูก Reset เป็น 0 · สต๊อกสินค้าคงไว้เหมือนเดิม · ประวัติใบเบิกยังอยู่ครบ
              </p>
            </div>

            <div className="flex gap-3">
              <button onClick={() => setShowCloseYearModal(false)}
                className="flex-1 py-3 rounded-[14px] font-bold text-slate-500 bg-slate-100 hover:bg-slate-200">
                ยกเลิก
              </button>
              <button onClick={() => { onCloseYear(selYear); setShowCloseYearModal(false); }}
                className="flex-1 py-3 rounded-[14px] font-black text-white bg-rose-500 hover:bg-rose-600 active:scale-95 transition-all">
                ยืนยันปิดรอบปี {selYear}
              </button>
            </div>
          </div>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center z-[200] p-0 sm:p-6 animate-in fade-in">
          <div className="bg-white w-full max-w-md shadow-2xl sm:rounded-[28px] rounded-t-[28px] overflow-hidden">
            <div className="flex justify-between items-center px-8 pt-8 pb-0 mb-6">
              <h3 className="text-[18px] font-bold text-slate-800 flex items-center gap-2">
                <Wallet size={20} className="text-[#f56522]" />
                {lang === 'th' ? 'ตั้งงบประมาณ' : 'Set Budget'}
              </h3>
              <button onClick={() => setShowModal(false)} className="p-2 hover:bg-slate-100 rounded-full text-slate-400"><X size={18} /></button>
            </div>
            <form onSubmit={handleSave} className="space-y-5 px-8 pb-8">
              <div className="space-y-2">
                <label className="block text-[12px] font-semibold text-slate-500">{lang === 'th' ? 'แผนก' : 'Department'} <span className="text-rose-400">*</span></label>
                <select value={selDept} onChange={e => setSelDept(e.target.value)} required
                  className="w-full bg-slate-50 border border-slate-200 rounded-[14px] px-4 py-3.5 text-[14px] font-bold text-slate-800 outline-none focus:border-[#f56522] transition-all cursor-pointer appearance-none">
                  <option value="">{lang === 'th' ? '-- เลือกแผนก --' : '-- Select Dept --'}</option>
                  {Object.entries(departments).map(([id, d]) => {
                    const alreadySet = byYear[selYear]?.some(r => r.deptId === id && r.quota > 0);
                    return (
                      <option key={id} value={id} disabled={alreadySet}>
                        {d.name}{id === 'pr' ? ' (Admin)' : ''}{alreadySet ? ` ✓ ตั้งแล้ว (฿${(byYear[selYear]?.find(r=>r.deptId===id)?.quota||0).toLocaleString()})` : ''}
                      </option>
                    );
                  })}
                </select>
              </div>
              <div className="space-y-2">
                <label className="block text-[12px] font-semibold text-slate-500">{lang === 'th' ? 'ปีงบประมาณ' : 'Year'}</label>
                <div className="w-full bg-orange-50 border border-orange-200 rounded-[14px] px-4 py-3.5 text-[14px] font-black text-[#f56522]">
                  {selYear} <span className="text-[11px] font-semibold text-orange-400">(ปีงบประมาณปัจจุบัน)</span>
                </div>
              </div>
              <div className="space-y-2">
                <label className="block text-[12px] font-semibold text-slate-500">{lang === 'th' ? 'งบประมาณ (฿)' : 'Budget (฿)'} <span className="text-rose-400">*</span></label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-mono text-sm">฿</span>
                  <input type="number" min="0" required value={amount} onChange={e => setAmount(e.target.value)} placeholder="0"
                    className="w-full pl-9 pr-4 py-3.5 bg-slate-50 border border-slate-200 rounded-[14px] text-[16px] font-black font-mono text-slate-800 outline-none focus:border-[#f56522] transition-all" />
                </div>
                {selDept && selYear && (
                  <p className="text-[11px] text-slate-400">{lang === 'th' ? 'ตั้งงบให้' : 'Budget for'} <strong>{departments[selDept]?.name}</strong> {lang === 'th' ? 'ปี' : 'year'} {selYear}</p>
                )}
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowModal(false)}
                  className="flex-1 py-3.5 rounded-[14px] font-semibold text-slate-500 bg-slate-100 hover:bg-slate-200 text-[13px]">
                  {lang === 'th' ? 'ยกเลิก' : 'Cancel'}
                </button>
                <button type="submit"
                  className="flex-1 py-3.5 rounded-[14px] font-bold text-white bg-[#f56522] hover:bg-orange-600 text-[13px] active:scale-95 flex items-center justify-center gap-2">
                  <Save size={16} /> {lang === 'th' ? 'บันทึก' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================
// FiscalYearTab — วงจรปีงบ (stepper เปลี่ยน phase จริง)
// ============================================
const FY_PHASES = [
  { key: 'open',      icon: FolderPlus,     label: 'เปิดปีงบ',  desc: 'สร้างชุดข้อมูลปีนี้ · การเบิกยังปิด',       next: 'budgeting' },
  { key: 'budgeting', icon: Coins,          label: 'จัดสรรงบ',  desc: 'แบ่งงบรายฝ่าย + เริ่มผลิตของเข้าคลัง',     next: 'planning' },
  { key: 'planning',  icon: ClipboardCheck, label: 'กรอกแผน',   desc: 'ตั้ง deadline · แต่ละฝ่ายกรอกแผนรายเดือน', next: 'active' },
  { key: 'active',    icon: PlayCircle,     label: 'เปิดเบิก',  desc: 'เปิดรับใบเบิก · ตัดงบ+สต็อกตามจริง',       next: 'closed' },
  { key: 'closed',    icon: Lock,           label: 'ปิดรอบปี',  desc: 'สรุปยอด · เซ็ตงบเป็น 0 · เก็บประวัติ',      next: null },
];

const FY_BADGE = {
  open:      { th: 'เปิดปีแล้ว',   cls: 'bg-blue-100 text-blue-700' },
  budgeting: { th: 'จัดสรรงบแล้ว', cls: 'bg-indigo-100 text-indigo-700' },
  planning:  { th: 'ช่วงกรอกแผน',  cls: 'bg-amber-100 text-amber-700' },
  active:    { th: 'เปิดเบิกแล้ว',  cls: 'bg-emerald-100 text-emerald-700' },
  closed:    { th: 'ปิดรอบแล้ว',   cls: 'bg-slate-200 text-slate-600' },
};

const FiscalYearTab = ({ lang, currentYearKey, procurementSettings, yearlyQuotas, departments, requests, onSaveProcurementSettings, onCloseYear }) => {
  const ys = procurementSettings?.[currentYearKey] || {};
  const phase = ys.yearClosed ? 'closed' : (ys.phase || 'active');
  const curIdx = FY_PHASES.findIndex(p => p.key === phase);

  const totalBudget = Object.entries(yearlyQuotas || {})
    .filter(([k]) => k.endsWith(`_${currentYearKey}`))
    .reduce((s, [, v]) => s + (v.quota || 0), 0);
  const deptCount = Object.keys(departments || {}).length;
  const plannedDepts = Object.entries(yearlyQuotas || {})
    .filter(([k, v]) => k.endsWith(`_${currentYearKey}`) && (v.quota || 0) > 0).length;
  const reqOpen = phase === 'active';

  const goNext = () => {
    const c = FY_PHASES[curIdx];
    if (!c || !c.next) return;
    if (c.next === 'closed') { onCloseYear(currentYearKey); return; }
    onSaveProcurementSettings({ phase: c.next, yearKey: currentYearKey });
  };
  const setPhase = (key) => {
    if (key === 'closed') { onCloseYear(currentYearKey); return; }
    onSaveProcurementSettings({ phase: key, yearKey: currentYearKey });
  };

  const cur = FY_PHASES[curIdx] || FY_PHASES[FY_PHASES.length - 1];
  const badge = FY_BADGE[phase];

  return (
    <div className="bg-white border border-slate-100 rounded-[24px] p-5 sm:p-6 shadow-sm">
      <div className="flex items-center gap-3 mb-5">
        <Workflow size={20} className="text-[#f56522]" />
        <h3 className="text-[18px] font-black text-slate-900">
          {lang === 'th' ? `วงจรปีงบ ${currentYearKey}` : `Fiscal cycle ${currentYearKey}`}
        </h3>
        <span className={`text-[11px] font-black px-3 py-1 rounded-full ${badge.cls}`}>{badge.th}</span>
      </div>

      <div className="flex gap-1.5 mb-7">
        {FY_PHASES.map((p, i) => {
          const done = i < curIdx, active = i === curIdx;
          return (
            <button key={p.key} onClick={() => setPhase(p.key)} className="flex-1 text-left group">
              <div className={`h-1.5 rounded-full transition-all ${done ? 'bg-emerald-500' : active ? 'bg-blue-500' : 'bg-slate-200 group-hover:bg-slate-300'}`} />
              <span className={`block mt-2 text-[10px] sm:text-[11px] font-bold leading-tight ${done || active ? 'text-slate-700' : 'text-slate-400'}`}>{p.label}</span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-6">
        <div className="bg-slate-50 rounded-[14px] p-3.5">
          <p className="text-[10px] font-bold text-slate-400 mb-1 flex items-center gap-1"><Wallet size={11} /> {lang === 'th' ? 'งบจัดสรร' : 'Budget'}</p>
          <p className="text-[19px] font-black text-slate-900 font-mono leading-none">{totalBudget.toLocaleString()}</p>
        </div>
        <div className="bg-slate-50 rounded-[14px] p-3.5">
          <p className="text-[10px] font-bold text-slate-400 mb-1 flex items-center gap-1"><ClipboardCheck size={11} /> {lang === 'th' ? 'ฝ่ายที่ตั้งงบ' : 'Budgeted'}</p>
          <p className="text-[19px] font-black text-slate-900 leading-none">{plannedDepts} / {deptCount}</p>
        </div>
        <div className="bg-slate-50 rounded-[14px] p-3.5">
          <p className="text-[10px] font-bold text-slate-400 mb-1 flex items-center gap-1"><Layers size={11} /> {lang === 'th' ? 'สถานะปี' : 'Stage'}</p>
          <p className="text-[15px] font-black text-slate-900 leading-tight mt-1">{cur.label}</p>
        </div>
        <div className="bg-slate-50 rounded-[14px] p-3.5">
          <p className="text-[10px] font-bold text-slate-400 mb-1 flex items-center gap-1"><PlayCircle size={11} /> {lang === 'th' ? 'การเบิก' : 'Requisition'}</p>
          <p className={`text-[15px] font-black leading-tight mt-1 ${reqOpen ? 'text-emerald-600' : 'text-slate-400'}`}>{reqOpen ? (lang === 'th' ? 'เปิด' : 'Open') : (lang === 'th' ? 'ปิด' : 'Closed')}</p>
        </div>
      </div>

      <div className="bg-slate-50 border border-slate-100 rounded-[18px] p-4 mb-5">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-[12px] bg-[#f56522] text-white flex items-center justify-center shrink-0">
            {React.createElement(cur.icon, { size: 20 })}
          </div>
          <div className="flex-1">
            <p className="text-[15px] font-black text-slate-900">{curIdx + 1} · {cur.label}</p>
            <p className="text-[12px] text-slate-500 mt-1 leading-relaxed">{cur.desc}</p>
          </div>
        </div>
      </div>

      <div className="flex gap-3">
        {cur?.next ? (
          <button onClick={goNext}
            className="flex-1 py-3.5 rounded-[16px] font-black text-white bg-slate-900 hover:bg-black active:scale-95 transition-all text-[13px] flex items-center justify-center gap-2">
            <PlayCircle size={16} />
            {phase === 'planning'
              ? (lang === 'th' ? 'เปิดรับใบเบิก' : 'Open requisition')
              : phase === 'active'
                ? (lang === 'th' ? 'ปิดรอบปีนี้' : 'Close this year')
                : (lang === 'th'
                    ? `ไปขั้นถัดไป: ${FY_PHASES.find(p => p.key === cur.next)?.label}`
                    : `Next: ${FY_PHASES.find(p => p.key === cur.next)?.label}`)}
          </button>
        ) : (
          <div className="flex-1 text-center py-3 text-[13px] font-bold text-slate-400">
            {lang === 'th'
              ? `ปิดรอบปี ${currentYearKey} แล้ว · ขึ้นปีใหม่เริ่มที่ "เปิดปีงบ"`
              : `Year ${currentYearKey} closed.`}
          </div>
        )}
        {phase !== 'open' && (
          <button onClick={() => onSaveProcurementSettings({ phase: 'open', yearKey: currentYearKey })}
            className="px-4 py-3.5 rounded-[16px] font-black text-slate-500 bg-slate-100 hover:bg-slate-200 active:scale-95 transition-all text-[13px]">
            {lang === 'th' ? 'รีเซ็ต' : 'Reset'}
          </button>
        )}
      </div>
    </div>
  );
};

// ============================================
// SettingsPage
// ============================================
const SettingsPage = ({
  t, lang,
  departments, allUsers, yearlyQuotas, deptSpentThisMonth,
  currentYearKey, user, userData,
  settingsTab, setSettingsTab,
  onUpdateQuota, onCreateUser, onDeleteUser, onEditUser,
  onAddDept, onEditDept, onDeleteDept,
  requests, appSettings, onSaveSettings,
  procurementSettings, onSaveProcurementSettings, onCloseYear,
}) => {
  const [openDepts, setOpenDepts] = useState(() => new Set(Object.keys(departments)));
  const [sharedEmail, setSharedEmail] = useState(appSettings?.sharedAdminEmail || '');

  React.useEffect(() => {
    setSharedEmail(appSettings?.sharedAdminEmail || '');
  }, [appSettings]);

  const toggleDept = (key) => {
    setOpenDepts(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-in fade-in duration-500">
      {/* Tab switcher */}
      <div className="flex flex-wrap gap-2 mb-6">
        {[
          { id: 'lifecycle', icon: <Workflow size={15} />, label: lang === 'th' ? 'วงจรปีงบ + งบประมาณ' : 'Fiscal & Budget' },
          { id: 'other', icon: <Settings size={15} />, label: lang === 'th' ? 'แผนก · ผู้ใช้ · ทั่วไป' : 'Depts · Users · General' },
        ].map(tab => (
          <button key={tab.id} onClick={() => setSettingsTab(tab.id)}
            className={`px-4 py-3 rounded-[14px] font-bold text-[12px] transition-all flex items-center gap-2
              ${settingsTab === tab.id ? 'bg-slate-900 text-white shadow-md' : 'bg-white text-slate-400 border border-slate-200'}`}>
            {tab.icon} {tab.label}
          </button>
        ))}
      </div>

      {/* ===== TAB 1: วงจรปีงบ + งบประมาณรายปี ===== */}
      {settingsTab === 'lifecycle' && (
        <div className="space-y-6 animate-in fade-in">
          <FiscalYearTab lang={lang} currentYearKey={currentYearKey}
            procurementSettings={procurementSettings} yearlyQuotas={yearlyQuotas}
            departments={departments} requests={requests}
            onSaveProcurementSettings={onSaveProcurementSettings} onCloseYear={onCloseYear} />

          <QuotaTab lang={lang} departments={departments} yearlyQuotas={yearlyQuotas}
            deptSpentThisMonth={deptSpentThisMonth} currentYearKey={currentYearKey} onUpdateQuota={onUpdateQuota} requests={requests}
            procurementSettings={procurementSettings} onSaveProcurementSettings={onSaveProcurementSettings} onCloseYear={onCloseYear} />
        </div>
      )}

      {/* ===== TAB 2: แผนก · ผู้ใช้ · ทั่วไป ===== */}
      {settingsTab === 'other' && (
      <div className="space-y-6 animate-in fade-in">

      {/* ---- USERS ---- */}
      {(
        <div className="space-y-3">
          <div className="flex justify-between items-end mb-4 px-1">
            <div>
              <h3 className="text-[14px] font-black text-slate-800 uppercase tracking-widest flex items-center gap-3">
                <User2 size={18} className="text-[#f56522]" /> {t.staffListTitle}
              </h3>
              <p className="text-[10px] font-bold text-slate-400 uppercase mt-1">{t.staffListSub}</p>
            </div>
            <button onClick={onCreateUser}
              className="bg-[#f56522] text-white font-black py-3 px-5 rounded-[14px] text-[10px] uppercase shadow-md active:scale-95 transition-all flex items-center gap-2 tracking-widest">
              <UserPlus size={16} /> {t.registerStaff}
            </button>
          </div>

          {Object.keys(departments).map(deptKey => {
            const usersInDept = allUsers.filter(u => u.dept === deptKey);
            if (usersInDept.length === 0) return null;
            const isPr = deptKey === 'pr';
            const isOpen = openDepts.has(deptKey);

            return (
              <div key={deptKey} className="bg-white border border-slate-100 rounded-[20px] shadow-sm overflow-hidden">
                {/* Accordion header */}
                <button onClick={() => toggleDept(deptKey)}
                  className={`w-full flex items-center justify-between px-5 py-4 transition-colors text-left
                    ${isPr ? 'bg-orange-50/60 hover:bg-orange-50' : 'bg-slate-50/50 hover:bg-slate-50'}`}>
                  <div className="flex items-center gap-3">
                    <div className={`w-9 h-9 rounded-[10px] flex items-center justify-center font-black text-[12px] shrink-0
                      ${isPr ? 'bg-[#f56522] text-white' : 'bg-white text-[#f56522] border border-slate-200'}`}>
                      {(departments[deptKey]?.name || deptKey).substring(0, 2)}
                    </div>
                    <div className="flex items-center gap-2">
                      {isPr && <KeyRound size={14} className="text-[#f56522]" />}
                      <span className={`text-[13px] font-black ${isPr ? 'text-orange-700' : 'text-slate-800'}`}>
                        {departments[deptKey]?.name || deptKey}
                      </span>
                      <span className="text-[10px] font-bold text-slate-400 bg-white px-2 py-0.5 rounded-md border border-slate-100">
                        {usersInDept.length} {t.personCount}
                      </span>
                    </div>
                  </div>
                  <div className={`text-slate-400 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}>
                    <ChevronDown size={16} />
                  </div>
                </button>

                {/* Accordion body */}
                {isOpen && (
                  <div className="divide-y divide-slate-50">
                    {usersInDept.map(u => (
                      <div key={u.id} className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/50 transition-colors">
                        <div className="flex items-center gap-3">
                          <div className={`w-9 h-9 rounded-full flex items-center justify-center text-[11px] font-black uppercase shrink-0
                            ${isPr ? 'bg-orange-100 text-orange-700' : 'bg-slate-100 text-slate-600'}`}>
                            {u.name?.substring(0, 2) || 'U'}
                          </div>
                          <div>
                            <p className="font-bold text-[13px] text-slate-800 flex items-center gap-1.5">
                              {u.name}
                              {u.uid === user?.uid && (
                                <span className="text-[9px] text-[#f56522] bg-orange-50 px-1.5 py-0.5 rounded-md font-black">{t.youBadge}</span>
                              )}
                            </p>
                            {u.email && <p className="text-[10px] text-slate-400 font-mono">{u.email}</p>}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {/* ปุ่มแก้ไข — admin แก้ชื่อ/แผนก */}
                          <button onClick={() => onEditUser && onEditUser(u)}
                            className="p-2 bg-white border border-slate-200 rounded-lg text-slate-300 hover:text-blue-500 hover:border-blue-200 transition-all">
                            <Pencil size={13} />
                          </button>
                          {u.uid !== user?.uid && (
                            <button onClick={() => onDeleteUser(u.id, u.name)}
                              className="p-2 bg-white border border-slate-200 rounded-lg text-slate-300 hover:text-rose-500 hover:border-rose-200 transition-all">
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ---- DEPARTMENTS ---- */}
      {(
        <div className="space-y-6 animate-in fade-in">
          <div className="bg-white border border-slate-100 rounded-[24px] p-5 sm:p-8 shadow-sm">
            <div className="flex justify-between items-center mb-6">
              <div>
                <h3 className="text-[14px] font-bold text-slate-800 flex items-center gap-3">
                  <Layers size={18} className="text-[#f56522]" />
                  {lang === 'th' ? 'จัดการแผนก' : 'Manage Departments'}
                </h3>
                <p className="text-[11px] text-slate-400 mt-1">{lang === 'th' ? 'เพิ่ม แก้ไข หรือลบแผนก' : 'Add, edit or remove departments'}</p>
              </div>
              <button onClick={onAddDept}
                className="bg-[#f56522] text-white font-bold py-3 px-5 rounded-[14px] text-[12px] shadow-md active:scale-95 transition-all flex items-center gap-2">
                <PlusCircle size={16} /> {lang === 'th' ? 'เพิ่มแผนก' : 'Add Dept'}
              </button>
            </div>
            <div className="space-y-3">
              {Object.entries(departments).map(([id, d]) => {
                const userCount = (allUsers || []).filter(u => u.dept === id).length;
                const isAdminDept = id === 'pr';
                return (
                  <div key={id} className={`flex items-center justify-between p-4 rounded-[16px] border ${isAdminDept ? 'bg-orange-50/50 border-orange-100' : 'bg-slate-50/50 border-slate-100'}`}>
                    <div className="flex items-center gap-4">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm ${isAdminDept ? 'bg-[#f56522] text-white' : 'bg-white text-[#f56522] border border-slate-200'}`}>
                        {d.name.substring(0, 2)}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-bold text-[14px] text-slate-800">{d.name}</p>
                          {isAdminDept && <span className="text-[10px] bg-orange-100 text-[#f56522] px-2 py-0.5 rounded-full font-bold">Admin</span>}
                        </div>
                        <p className="text-[11px] text-slate-400">ID: {id} · {userCount} {lang === 'th' ? 'คน' : 'users'}</p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => onEditDept({ id, ...d })}
                        className="p-2 bg-white border border-slate-200 rounded-lg text-slate-400 hover:text-blue-500 hover:border-blue-100 transition-all">
                        <Save size={15} />
                      </button>
                      {!isAdminDept && (
                        <button onClick={() => onDeleteDept(id, d.name)}
                          className="p-2 bg-white border border-slate-200 rounded-lg text-slate-400 hover:text-rose-500 hover:border-rose-100 transition-all">
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ---- GENERAL ---- */}
      {(
        <div className="space-y-6 animate-in fade-in">
          <div className="bg-white border border-slate-100 rounded-[24px] p-6 shadow-sm">
            <h3 className="text-[14px] font-bold text-slate-800 flex items-center gap-3 mb-1">
              <Settings size={18} className="text-[#f56522]" />
              {lang === 'th' ? 'อีเมลแจ้งเตือนกลาง' : 'Shared Notification Email'}
            </h3>
            <p className="text-[11px] text-slate-400 mb-5">
              {lang === 'th'
                ? 'เมลนี้จะได้รับแจ้งเตือนทุกครั้งที่มีการส่งใบเบิกพัสดุ (นอกเหนือจากเมลของ admin แต่ละคน)'
                : 'This email receives all requisition notifications in addition to individual admin emails.'}
            </p>
            <div className="space-y-3">
              <label className="block text-[12px] font-semibold text-slate-500">
                {lang === 'th' ? 'อีเมลกลาง (ถ้ามี)' : 'Shared Admin Email (optional)'}
              </label>
              <input type="email" value={sharedEmail} onChange={e => setSharedEmail(e.target.value)}
                placeholder="admin@yourorg.com"
                className="w-full bg-slate-50 border border-slate-200 rounded-[14px] px-4 py-3 text-[14px] outline-none focus:border-[#f56522] transition-all" />
              {appSettings?.sharedAdminEmail && (
                <p className="text-[11px] text-emerald-600 font-semibold">
                  ✅ {lang === 'th' ? 'ปัจจุบันใช้' : 'Current'}: {appSettings.sharedAdminEmail}
                </p>
              )}
              <div className="flex gap-3 pt-2">
                {appSettings?.sharedAdminEmail && (
                  <button onClick={() => { setSharedEmail(''); onSaveSettings({ sharedAdminEmail: '' }); }}
                    className="flex items-center gap-2 px-4 py-3 rounded-[12px] text-rose-500 bg-rose-50 hover:bg-rose-100 text-[13px] font-semibold transition-all">
                    <X size={14} /> {lang === 'th' ? 'ลบออก' : 'Remove'}
                  </button>
                )}
                <button onClick={() => onSaveSettings({ sharedAdminEmail: sharedEmail })}
                  className="flex items-center gap-2 px-5 py-3 rounded-[12px] bg-[#f56522] text-white text-[13px] font-bold transition-all active:scale-95 shadow-md">
                  <Save size={14} /> {lang === 'th' ? 'บันทึก' : 'Save'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      </div>
      )}
    </div>
  );
};

export default SettingsPage;