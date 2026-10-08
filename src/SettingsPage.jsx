import React, { useState, useMemo } from 'react';
import {
  Settings, Wallet, User2, Layers, Save, Trash2, UserPlus,
  KeyRound, PlusCircle, Calendar, Plus, X, ChevronDown, Pencil,
  Workflow, PlayCircle, ClipboardCheck, Coins, CheckCircle2,
  RotateCcw, Pin, AlertCircle, Check, Mail, Loader2
} from 'lucide-react';
import { sumRequests, getFiscalStartMonth, compressImageFile } from './utils';
import { isAnyAdmin, roleLabel, ROLES } from './permissions';
import { getPaymentMethods } from './config';

// สถานะ phase ณ วันนี้: ดู override ก่อน ถ้าไม่มีดูวันที่ (true=เปิด)
const isPhaseOpen = (phaseObj) => {
  if (!phaseObj) return false;
  if (phaseObj.manualOverride === true) return true;
  if (phaseObj.manualOverride === false) return false;
  if (!phaseObj.start && !phaseObj.end) return false;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const s = phaseObj.start ? new Date(phaseObj.start) : null;
  const e = phaseObj.end ? new Date(phaseObj.end) : null;
  if (s && today < s) return false;
  if (e) { const ee = new Date(e); ee.setHours(23, 59, 59, 999); if (today > ee) return false; }
  return true;
};

// ============================================
// ============================================
// QuotaTab
// ============================================
const QuotaTab = ({
  lang, departments, yearlyQuotas, deptSpentThisMonth,
  currentYearKey, autoFiscalYear, activeFiscalYearConfig,
  onSetActiveFiscalYear, onToggleCloseYear,
  onUpdateQuota, requests, procurementSettings,
  onSaveProcurementSettings, onCloseYear
}) => {
  const [showModal, setShowModal] = useState(false);
  const [selDept, setSelDept] = useState('');
  const [amount, setAmount] = useState('');
  const [selYear, setSelYear] = useState(currentYearKey || '2569');
  const [modalYear, setModalYear] = useState(currentYearKey || '2569');
  const [viewYear, setViewYear] = useState('');

  React.useEffect(() => {
    if (currentYearKey && (!selYear || selYear === '')) {
      setSelYear(currentYearKey);
    }
  }, [currentYearKey]);

  const availableYears = useMemo(() => {
    const set = new Set([
      currentYearKey,
      String(Number(currentYearKey || 2569) - 1),
      String(Number(currentYearKey || 2569) + 1),
      '2568', '2569', '2570'
    ]);
    if (autoFiscalYear) set.add(String(autoFiscalYear));
    Object.keys(procurementSettings || {}).forEach(k => {
      if (/^\d{4}$/.test(k)) set.add(k);
    });
    Object.keys(yearlyQuotas || {}).forEach(k => {
      const y = k.split('_')[1];
      if (y && /^\d{4}$/.test(y)) set.add(y);
    });
    return Array.from(set).filter(Boolean).sort((a, b) => b.localeCompare(a));
  }, [currentYearKey, autoFiscalYear, procurementSettings, yearlyQuotas]);

  const yearSettings = procurementSettings?.[selYear] || {};
  const isYearClosed = !!yearSettings?.yearClosed;

  // ช่วงตั้งงบ = phase "จัดสรรงบ" (budgeting) · ถ้ายังไม่ตั้ง phase ถือว่าเปิดให้ตั้งงบได้
  const budgetingPhase = yearSettings?.phases?.budgeting;
  const hasBudgetingPhase = !!(budgetingPhase && (budgetingPhase.start || budgetingPhase.end || budgetingPhase.manualOverride != null));
  const isBudgetLocked = isYearClosed
    ? true
    : (hasBudgetingPhase ? !isPhaseOpen(budgetingPhase) : false);

  const confirmToggleYearClosed = (shouldClose) => {
    const msg = shouldClose
      ? (lang === 'th'
          ? `ยืนยันปิดรอบปี ${selYear}?\n\nการปิดรอบจะล็อกการจัดสรรงบและการเบิกของปี ${selYear} (ข้อมูลสต็อกและงบประมาณจะยังคงอยู่ครบ ไม่สูญหาย)`
          : `Close fiscal year ${selYear}? Budgeting and requisitions will be locked.`)
      : (lang === 'th'
          ? `ยืนยันเปิดปีงบ ${selYear} อีกครั้ง?\n\nระบบจะปลดล็อกปีงบนี้ให้สามารถตั้งงบและดำเนินการเบิกได้ตามปกติ`
          : `Reopen fiscal year ${selYear}?`);
    if (window.confirm(msg)) {
      if (onToggleCloseYear) onToggleCloseYear(selYear, shouldClose);
      else if (onCloseYear && shouldClose) onCloseYear(selYear);
    }
  };

  const handleAddCustomYear = () => {
    const input = window.prompt(lang === 'th' ? 'กรุณาระบุปี พ.ศ. ที่ต้องการจัดการ (เช่น 2571):' : 'Enter Buddhist Era year (e.g. 2571):');
    if (input && /^\d{4}$/.test(input.trim())) {
      setSelYear(input.trim());
      setModalYear(input.trim());
    }
  };

  const handleOpenModal = () => {
    setModalYear(selYear);
    setShowModal(true);
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (!selDept || !modalYear || !amount) return;
    onUpdateQuota(selDept, amount, modalYear);
    setShowModal(false);
    setSelDept(''); setAmount('');
    if (modalYear !== selYear) setSelYear(modalYear);
  };

  const allRecords = Object.entries(yearlyQuotas || {})
    .map(([key, val]) => {
      const spent = sumRequests(requests, {
        dept: val.deptId,
        yearKey: val.yearKey,
        fsm: getFiscalStartMonth(procurementSettings, val.yearKey),
      });
      return { ...val, key, spent, remaining: val.quota - spent };
    })
    .sort((a, b) => (b.yearKey || '').localeCompare(a.yearKey || '') || (a.deptName || '').localeCompare(b.deptName || ''));

  const byYear = allRecords.reduce((acc, r) => {
    if (!acc[r.yearKey]) acc[r.yearKey] = [];
    acc[r.yearKey].push(r);
    return acc;
  }, {});

  React.useEffect(() => {
    const pastYears = Object.keys(byYear).filter(y => y !== selYear).sort((a,b) => b.localeCompare(a));
    if (pastYears.length > 0 && (!viewYear || viewYear === selYear)) setViewYear(pastYears[0]);
  }, [Object.keys(byYear).join(','), selYear]);

  const MONTHS = ['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];
  const fsm = getFiscalStartMonth(procurementSettings, selYear);
  const endMonth = (fsm - 1 + 12) % 12;
  const startYear = fsm === 0 ? Number(selYear) : Number(selYear) - 1;
  const endYear = Number(selYear);
  const isCurrentActiveYear = selYear === currentYearKey;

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

          {/* แผงควบคุมเลือกปีและเดือนเริ่มต้นปีงบประมาณ */}
          <div className="bg-slate-50 border border-slate-200/80 rounded-[18px] p-3.5 mt-3 space-y-3">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="text-[11px] font-black text-slate-600 flex items-center gap-1">
                <Calendar size={13} className="text-[#f56522]" />
                {lang === 'th' ? 'ปีงบประมาณที่จัดการ:' : 'Fiscal Year:'}
              </span>
              <select
                value={selYear}
                onChange={e => {
                  if (e.target.value === '__add__') {
                    handleAddCustomYear();
                  } else {
                    setSelYear(e.target.value);
                  }
                }}
                className="text-[12px] font-black border border-slate-300 rounded-[10px] px-3 py-1.5 outline-none focus:border-[#f56522] bg-white cursor-pointer shadow-sm text-slate-800"
              >
                {availableYears.map(y => (
                  <option key={y} value={y}>
                    ปี {y} {y === currentYearKey ? (lang === 'th' ? '⭐ (ปีหลัก)' : '⭐ (Active)') : ''}
                  </option>
                ))}
                <option value="__add__">{lang === 'th' ? '+ เพิ่มปีงบประมาณอื่น...' : '+ Add other year...'}</option>
              </select>

              <span className="text-[11px] font-bold text-slate-500 ml-1">
                {lang === 'th' ? '📅 เดือนเริ่มต้น:' : 'Start month:'}
              </span>
              <select
                value={fsm}
                onChange={e => onSaveProcurementSettings({ fiscalStartMonth: Number(e.target.value), yearKey: selYear })}
                className="text-[12px] font-bold border border-slate-300 rounded-[10px] px-3 py-1.5 outline-none focus:border-[#f56522] bg-white cursor-pointer shadow-sm text-slate-800"
              >
                {MONTHS.map((m, i) => (
                  <option key={i} value={i}>{m}</option>
                ))}
              </select>
              <span className="text-[11px] font-medium text-slate-500 bg-white px-2.5 py-1 rounded-[8px] border border-slate-200">
                → {MONTHS[fsm]} {startYear} ถึง {MONTHS[endMonth]} {endYear}
              </span>
            </div>

            {/* แถบสถานะปีงบและการตั้งเป็นปีงบหลัก */}
            <div className="flex items-center gap-2 flex-wrap pt-1 border-t border-slate-200/60 text-[11px]">
              {/* เปิด/ปิดใช้งานปีงบที่เลือก — toggle */}
              <div className={`inline-flex items-center gap-2.5 pl-3 pr-1.5 py-1 rounded-full border font-black ${isYearClosed ? 'bg-slate-100 border-slate-300 text-slate-600' : 'bg-emerald-50 border-emerald-200 text-emerald-700'}`}>
                <span>{isYearClosed ? '🔒' : '🟢'} {lang === 'th' ? `ปี ${selYear}` : `FY ${selYear}`} · {isYearClosed ? (lang === 'th' ? 'ปิดรอบ' : 'Closed') : (lang === 'th' ? 'เปิดใช้งาน' : 'Open')}</span>
                <button type="button"
                  onClick={() => confirmToggleYearClosed(!isYearClosed)}
                  title={isYearClosed ? (lang === 'th' ? 'เปิดปีงบอีกครั้ง' : 'Reopen year') : (lang === 'th' ? 'ปิดรอบปี' : 'Close year')}
                  className={`w-11 h-6 rounded-full relative transition-all shrink-0 ${isYearClosed ? 'bg-slate-300' : 'bg-emerald-500'}`}>
                  <div className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-all ${isYearClosed ? 'left-0.5' : 'left-[22px]'}`} />
                </button>
              </div>

              <div className="h-4 w-px bg-slate-300 mx-1 hidden sm:block" />

              {/* สถานะปีหลักและการตั้งค่าปีหลัก */}
              {isCurrentActiveYear ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full">
                  ⭐ {lang === 'th' ? 'ปีงบประมาณหลักของระบบ' : 'System Active Year'} {activeFiscalYearConfig ? (lang === 'th' ? '(กำหนดเอง)' : '(Manual)') : (lang === 'th' ? '(ตามวันที่)' : '(Auto)')}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => onSetActiveFiscalYear && onSetActiveFiscalYear(selYear)}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-orange-50 hover:bg-orange-100 text-[#f56522] border border-orange-200 font-bold active:scale-95 transition-all"
                >
                  <Pin size={12} />
                  {lang === 'th' ? `กำหนดปี ${selYear} เป็นปีหลักของระบบ` : `Set ${selYear} as Active Year`}
                </button>
              )}

              {activeFiscalYearConfig && (
                <button
                  type="button"
                  onClick={() => onSetActiveFiscalYear && onSetActiveFiscalYear('auto')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white hover:bg-slate-100 text-slate-500 border border-slate-200 font-bold active:scale-95 transition-all ml-auto"
                >
                  <RotateCcw size={11} />
                  {lang === 'th' ? `ใช้อัตโนมัติตามวันที่ (${autoFiscalYear || 2569})` : 'Reset to auto date'}
                </button>
              )}
            </div>

            {/* สถานะช่วงจัดสรรงบ */}
            <div className="flex items-center gap-2 pt-0.5 flex-wrap">
              {isBudgetLocked ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-600 border border-rose-200">
                  🔒 ปิดช่วงจัดสรรงบปี {selYear} แล้ว
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-600 border border-emerald-200">
                  ✏️ อยู่ในช่วงจัดสรรงบปี {selYear}
                </span>
              )}
              <span className="text-[10px] text-slate-400">
                {lang === 'th' ? '* กำหนดช่วงจัดสรรงบและช่วงเปิดเบิกได้ที่แท็บ "วงจรปีงบ + งบประมาณ"' : '* Set the budgeting and requisition windows in the Fiscal & Budget tab'}
              </span>
            </div>
          </div>
        </div>

        <button
          onClick={handleOpenModal}
          disabled={isBudgetLocked}
          className="flex items-center gap-2 bg-[#f56522] disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold px-5 py-3.5 rounded-[14px] text-[12px] shadow-md active:scale-95 transition-all shrink-0 mt-2"
        >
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
          {/* การแสดงผลของปีที่เลือกดู (selYear) */}
          {byYear[selYear] ? (
            <div className="bg-white border-2 border-orange-200 rounded-[24px] shadow-sm overflow-hidden">
              <div className="px-6 py-4 flex justify-between items-center bg-orange-50 flex-wrap gap-3">
                <div className="flex items-center gap-3">
                  <Calendar size={16} className="text-[#f56522]" />
                  <h4 className="font-black text-[15px] text-orange-700">
                    ปี {selYear}
                    {isCurrentActiveYear && (
                      <span className="ml-2 text-[10px] bg-[#f56522] text-white px-2.5 py-0.5 rounded-full font-bold">
                        {lang === 'th' ? 'ปีหลัก' : 'Active'}
                      </span>
                    )}
                    {isYearClosed && (
                      <span className="ml-2 text-[10px] bg-slate-700 text-white px-2 py-0.5 rounded-full font-bold">
                        {lang === 'th' ? 'ปิดรอบแล้ว' : 'Closed'}
                      </span>
                    )}
                  </h4>
                </div>
                <div className="flex gap-4 text-[11px] font-bold">
                  <span className="text-slate-500">
                    งบรวม: <span className="font-black text-slate-700 font-mono">฿{byYear[selYear].reduce((s,r)=>s+(r.quota||0),0).toLocaleString()}</span>
                  </span>
                  <span className="text-slate-500">
                    ใช้ไป: <span className="font-black text-[#f56522] font-mono">฿{byYear[selYear].reduce((s,r)=>s+(r.spent||0),0).toLocaleString()}</span>
                  </span>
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
                      <button
                        onClick={() => { setSelDept(r.deptId); setAmount(String(r.quota)); setModalYear(selYear); setShowModal(true); }}
                        disabled={isBudgetLocked}
                        className="shrink-0 p-2 bg-white border border-slate-200 rounded-lg text-slate-300 hover:text-[#f56522] hover:border-orange-200 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                        title={lang === 'th' ? 'แก้ไขงบ' : 'Edit budget'}
                      >
                        <Save size={14} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="bg-white border border-slate-100 rounded-[24px] p-8 text-center shadow-sm space-y-3">
              <p className="text-[13px] font-bold text-slate-400">
                {lang === 'th' ? `ยังไม่มีการตั้งงบประมาณสำหรับปี ${selYear}` : `No budget set for year ${selYear}`}
              </p>
              <button
                onClick={handleOpenModal}
                disabled={isBudgetLocked}
                className="inline-flex items-center gap-2 bg-[#f56522] disabled:opacity-40 text-white font-bold px-4 py-2 rounded-[12px] text-[12px] shadow-sm active:scale-95 transition-all"
              >
                <Plus size={15} /> {lang === 'th' ? `เริ่มต้นตั้งงบปี ${selYear}` : `Create budget for ${selYear}`}
              </button>
            </div>
          )}

          {/* ประวัติงบปีอื่นๆ */}
          {Object.keys(byYear).filter(y => y !== selYear).length > 0 && (
            <div className="border-t border-slate-100 pt-4">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className="text-[12px] font-black text-slate-500 uppercase tracking-widest">
                    {lang === 'th' ? 'ประวัติงบปีอื่นๆ' : 'Other Fiscal Years'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={viewYear}
                    onChange={e => setViewYear(e.target.value)}
                    className="text-[12px] font-bold border border-slate-200 rounded-[8px] px-3 py-1.5 outline-none focus:border-[#f56522] bg-white cursor-pointer"
                  >
                    {Object.keys(byYear).filter(y => y !== selYear).sort((a,b) => b.localeCompare(a)).map(y => (
                      <option key={y} value={y}>ปี {y}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setSelYear(viewYear)}
                    className="text-[11px] font-bold text-[#f56522] hover:underline px-2 py-1"
                  >
                    {lang === 'th' ? 'สลับไปจัดการปีนี้' : 'Switch to this year'}
                  </button>
                </div>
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
                    const alreadySet = byYear[modalYear]?.some(r => r.deptId === id && r.quota > 0);
                    return (
                      <option key={id} value={id} disabled={alreadySet}>
                        {d.name}{id === 'pr' ? ' (Admin)' : ''}{alreadySet ? ` ✓ ตั้งแล้ว (฿${(byYear[modalYear]?.find(r=>r.deptId===id)?.quota||0).toLocaleString()})` : ''}
                      </option>
                    );
                  })}
                </select>
              </div>

              {/* เลือกปีงบประมาณใน Modal */}
              <div className="space-y-2">
                <label className="block text-[12px] font-semibold text-slate-500">{lang === 'th' ? 'ปีงบประมาณ' : 'Fiscal Year'} <span className="text-rose-400">*</span></label>
                <select
                  value={modalYear}
                  onChange={e => setModalYear(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-[14px] px-4 py-3.5 text-[14px] font-bold text-slate-800 outline-none focus:border-[#f56522] transition-all cursor-pointer"
                >
                  {availableYears.map(y => (
                    <option key={y} value={y}>
                      ปี {y} {y === currentYearKey ? (lang === 'th' ? '(ปีหลัก)' : '(Active)') : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label className="block text-[12px] font-semibold text-slate-500">{lang === 'th' ? 'งบประมาณ (฿)' : 'Budget (฿)'} <span className="text-rose-400">*</span></label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-mono text-sm">฿</span>
                  <input type="number" min="0" required value={amount} onChange={e => setAmount(e.target.value)} placeholder="0"
                    className="w-full pl-9 pr-4 py-3.5 bg-slate-50 border border-slate-200 rounded-[14px] text-[16px] font-black font-mono text-slate-800 outline-none focus:border-[#f56522] transition-all" />
                </div>
                {selDept && modalYear && (
                  <p className="text-[11px] text-slate-400">{lang === 'th' ? 'ตั้งงบให้' : 'Budget for'} <strong>{departments[selDept]?.name}</strong> {lang === 'th' ? 'ปี' : 'year'} {modalYear}</p>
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
// FiscalYearTab — วงจรปีงบ (หลายสวิตช์ · auto ตามวันที่ + override)
// ============================================
// เหลือเฉพาะช่วงที่มีผลกับระบบจริง
// (เดิมมี "เปิดปีงบ" กับ "กรอกแผน" ด้วย แต่ไม่มีโค้ดไหนอ่านค่า เปิด/ปิดแล้วไม่เกิดอะไรขึ้น
//  ส่วนกำหนดส่งแผนรายเดือนใช้ planDeadline ในหน้าแผนการเบิกแยกต่างหาก)
const FY_PHASES = [
  { key: 'budgeting', icon: Coins,      label: 'จัดสรรงบ', desc: 'ช่วงที่แก้งบรายฝ่ายได้ · ปิดแล้วล็อกการตั้งงบ' },
  { key: 'active',    icon: PlayCircle, label: 'เปิดเบิก', desc: 'ช่วงที่ส่งใบเบิกได้ · ปิดแล้วเบิกไม่ได้ทั้งระบบ' },
];

const FiscalYearTab = ({
  lang, currentYearKey, autoFiscalYear,
  procurementSettings, yearlyQuotas, departments,
  onSaveProcurementSettings, onCloseYear, onToggleCloseYear
}) => {
  const [openYear, setOpenYear] = useState(currentYearKey || '');

  const availableYears = useMemo(() => {
    const set = new Set([
      currentYearKey,
      String(Number(currentYearKey || 2569) - 1),
      String(Number(currentYearKey || 2569) + 1),
    ]);
    if (autoFiscalYear) set.add(String(autoFiscalYear));
    Object.keys(procurementSettings || {}).forEach(k => { if (/^\d{4}$/.test(k)) set.add(k); });
    Object.keys(yearlyQuotas || {}).forEach(k => {
      const y = k.split('_')[1];
      if (y && /^\d{4}$/.test(y)) set.add(y);
    });
    return Array.from(set).filter(Boolean).sort((a, b) => b.localeCompare(a));
  }, [currentYearKey, autoFiscalYear, procurementSettings, yearlyQuotas]);

  const [extraYears, setExtraYears] = useState([]);
  const years = useMemo(
    () => Array.from(new Set([...availableYears, ...extraYears])).sort((a, b) => b.localeCompare(a)),
    [availableYears, extraYears]
  );

  const budgetOfYear = (y) => Object.entries(yearlyQuotas || {})
    .filter(([k]) => k.endsWith(`_${y}`))
    .reduce((s, [, v]) => s + (v.quota || 0), 0);
  const plannedDeptsOfYear = (y) => Object.entries(yearlyQuotas || {})
    .filter(([k, v]) => k.endsWith(`_${y}`) && (v.quota || 0) > 0).length;
  const deptCount = Object.keys(departments || {}).length;

  const addYear = () => {
    const input = window.prompt(lang === 'th' ? 'ระบุปีงบ พ.ศ. ที่ต้องการเพิ่ม (เช่น 2571):' : 'Enter fiscal year (e.g. 2571):');
    const y = (input || '').trim();
    if (/^\d{4}$/.test(y)) { setExtraYears(prev => [...prev, y]); setOpenYear(y); }
  };

  const savePhase = (year, phases, key, patch) => {
    const next = { ...phases, [key]: { ...(phases[key] || {}), ...patch } };
    onSaveProcurementSettings({ phases: next, yearKey: year });
  };

  const confirmToggle = (year, shouldClose) => {
    const msg = shouldClose
      ? (lang === 'th'
          ? `ยืนยันปิดรอบปี ${year}?\n\nการปิดรอบจะล็อกการตั้งงบและการเบิกของปี ${year} (ข้อมูลทั้งหมดยังอยู่ครบ เปิดกลับได้ตลอด)`
          : `Close fiscal year ${year}? Budgeting and requisitions will be locked.`)
      : (lang === 'th'
          ? `ยืนยันเปิดปีงบ ${year} อีกครั้ง?\n\nระบบจะปลดล็อกให้ตั้งงบและเบิกของปีนี้ได้ตามปกติ`
          : `Reopen fiscal year ${year}?`);
    if (window.confirm(msg)) {
      if (onToggleCloseYear) onToggleCloseYear(year, shouldClose);
      else if (onCloseYear && shouldClose) onCloseYear(year);
    }
  };

  const fmtDate = (d) => d ? new Date(d).toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-US', { day: 'numeric', month: 'short' }) : '—';

  return (
    <div className="bg-white border border-slate-100 rounded-[24px] p-5 sm:p-6 shadow-sm">
      {/* หัวข้อ */}
      <div className="flex items-center justify-between gap-4 mb-5 flex-wrap">
        <div className="flex items-center gap-3">
          <Workflow size={20} className="text-[#f56522]" />
          <div>
            <h3 className="text-[18px] font-black text-slate-900">{lang === 'th' ? 'จัดการปีงบประมาณ' : 'Fiscal years'}</h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {lang === 'th' ? 'เปิด-ปิดรอบปี และกำหนดช่วงจัดสรรงบ/ช่วงเปิดเบิกของแต่ละปี' : 'Open or close each year and set its budgeting and requisition windows'}
            </p>
          </div>
        </div>
        <button onClick={addYear}
          className="flex items-center gap-1.5 px-4 py-2.5 rounded-[12px] bg-[#f56522] text-white text-[12px] font-black active:scale-95 transition-all shadow-sm">
          <Plus size={14} /> {lang === 'th' ? 'เพิ่มปีงบ' : 'Add year'}
        </button>
      </div>

      {/* ลิสต์ปีงบ */}
      <div className="space-y-3">
        {years.map(year => {
          const ys = procurementSettings?.[year] || {};
          const phases = ys.phases || {};
          const closed = !!ys.yearClosed;
          const hasPhaseConfig = Object.keys(phases).length > 0;
          const reqOpen = !closed && (!hasPhaseConfig || isPhaseOpen(phases.active));
          const isMain = year === currentYearKey;
          const isOpenRow = openYear === year;
          const budget = budgetOfYear(year);

          return (
            <div key={year} className={`rounded-[18px] border transition-all ${closed ? 'border-slate-200 bg-slate-50/60' : 'border-emerald-200 bg-emerald-50/30'}`}>
              {/* แถวปี */}
              <div className="flex items-center gap-3 p-4 flex-wrap">
                <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${closed ? 'bg-slate-300' : 'bg-emerald-500'}`} />
                <button onClick={() => setOpenYear(isOpenRow ? '' : year)} className="flex-1 min-w-0 text-left">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[17px] font-black text-slate-900">{lang === 'th' ? 'ปีงบ' : 'FY'} {year}</span>
                    {isMain && (
                      <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-[#f56522] text-white">{lang === 'th' ? 'ปีหลัก' : 'Active'}</span>
                    )}
                    <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${closed ? 'bg-slate-200 text-slate-500' : 'bg-emerald-100 text-emerald-700'}`}>
                      {closed ? (lang === 'th' ? '🔒 ปิดรอบแล้ว' : 'Closed') : (lang === 'th' ? '🟢 เปิดใช้งาน' : 'Open')}
                    </span>
                    {!closed && (
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${reqOpen ? 'bg-white text-emerald-600 border border-emerald-200' : 'bg-white text-slate-400 border border-slate-200'}`}>
                        {lang === 'th' ? (reqOpen ? 'รับใบเบิกอยู่' : 'ปิดรับใบเบิก') : (reqOpen ? 'Requisition open' : 'Requisition closed')}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] font-semibold text-slate-400 mt-1">
                    {lang === 'th' ? 'งบจัดสรร' : 'Budget'} ฿{budget.toLocaleString()} · {lang === 'th' ? 'ตั้งงบแล้ว' : 'budgeted'} {plannedDeptsOfYear(year)}/{deptCount} {lang === 'th' ? 'ฝ่าย' : 'depts'}
                  </p>
                </button>

                {/* Toggle เปิด/ปิดรอบปี */}
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[11px] font-bold text-slate-400">{closed ? (lang === 'th' ? 'ปิดรอบ' : 'Closed') : (lang === 'th' ? 'เปิด' : 'Open')}</span>
                  <button onClick={() => confirmToggle(year, !closed)}
                    title={closed ? (lang === 'th' ? 'เปิดปีงบอีกครั้ง' : 'Reopen') : (lang === 'th' ? 'ปิดรอบปี' : 'Close')}
                    className={`w-14 h-8 rounded-full relative transition-all ${closed ? 'bg-slate-300' : 'bg-emerald-500'}`}>
                    <div className={`absolute top-1 w-6 h-6 bg-white rounded-full shadow transition-all ${closed ? 'left-1' : 'left-[26px]'}`} />
                  </button>
                  <button onClick={() => setOpenYear(isOpenRow ? '' : year)}
                    className="p-2 rounded-[10px] text-slate-400 hover:bg-white transition-all">
                    <ChevronDown size={16} className={isOpenRow ? 'rotate-180 transition-transform' : 'transition-transform'} />
                  </button>
                </div>
              </div>

              {/* รายละเอียดช่วงเวลาของปีนั้น */}
              {isOpenRow && (
                <div className="px-4 pb-4 space-y-2.5 animate-in fade-in">
                  {closed ? (
                    <p className="text-[12px] font-bold text-slate-400 bg-white border border-slate-200 rounded-[14px] px-4 py-4 text-center">
                      {lang === 'th' ? 'ปีนี้ปิดรอบอยู่ · เปิดสวิตช์เพื่อแก้ช่วงเวลาและตั้งงบ' : 'Closed. Toggle to reopen and edit.'}
                    </p>
                  ) : FY_PHASES.map((p, i) => {
                    const po = phases[p.key] || {};
                    const open = isPhaseOpen(po);
                    const overridden = po.manualOverride === true || po.manualOverride === false;
                    return (
                      <div key={p.key} className={`rounded-[14px] border p-3.5 ${open ? 'bg-white border-emerald-200' : 'bg-white border-slate-200'}`}>
                        <div className="flex items-center gap-3">
                          <div className={`w-9 h-9 rounded-[10px] flex items-center justify-center shrink-0 ${open ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-400'}`}>
                            {React.createElement(p.icon, { size: 17 })}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-[13px] font-black text-slate-800">{i + 1} · {p.label}</p>
                            <p className="text-[10px] text-slate-400 leading-tight mt-0.5">{p.desc}</p>
                          </div>
                          <button onClick={() => savePhase(year, phases, p.key, { manualOverride: !open })}
                            className={`w-11 h-6 rounded-full relative transition-all shrink-0 ${open ? 'bg-emerald-500' : 'bg-slate-300'}`}>
                            <div className={`absolute top-0.5 w-5 h-5 bg-white rounded-full transition-all ${open ? 'left-[22px]' : 'left-0.5'}`} />
                          </button>
                        </div>
                        <div className="flex items-center gap-2 mt-3 flex-wrap">
                          <input type="date" value={po.start ? po.start.slice(0, 10) : ''} onChange={e => savePhase(year, phases, p.key, { start: e.target.value })}
                            className="text-[11px] font-semibold border border-slate-200 rounded-[8px] px-2 py-1.5 bg-white outline-none focus:border-[#f56522]" />
                          <span className="text-[11px] text-slate-400">{lang === 'th' ? 'ถึง' : 'to'}</span>
                          <input type="date" value={po.end ? po.end.slice(0, 10) : ''} onChange={e => savePhase(year, phases, p.key, { end: e.target.value })}
                            className="text-[11px] font-semibold border border-slate-200 rounded-[8px] px-2 py-1.5 bg-white outline-none focus:border-[#f56522]" />
                          {overridden ? (
                            <button onClick={() => savePhase(year, phases, p.key, { manualOverride: null })}
                              className="text-[10px] font-bold text-amber-600 bg-amber-50 border border-amber-200 px-2 py-1 rounded-full hover:bg-amber-100">
                              {po.manualOverride ? (lang === 'th' ? '● บังคับเปิด' : 'forced on') : (lang === 'th' ? '● บังคับปิด' : 'forced off')} · {lang === 'th' ? 'คืน auto' : 'reset'}
                            </button>
                          ) : (
                            <span className="text-[10px] font-bold text-slate-400 bg-white border border-slate-200 px-2 py-1 rounded-full">
                              {lang === 'th' ? 'auto ตามวันที่' : 'auto'}
                              {(po.start || po.end) ? ` · ${fmtDate(po.start)} – ${fmtDate(po.end)}` : ''}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ============================================
// SettingsPage
// ============================================
// ============================================
// DataAuditTab — ตรวจความสอดคล้องของสต๊อก (อ่านอย่างเดียว ไม่แก้ข้อมูล)
// --------------------------------------------
// กติกาที่ต้องเป็นจริงเสมอ:
//   stockReserved ของสินค้าหนึ่ง = ผลรวมจำนวนในใบเบิกที่ยังไม่ได้จ่ายของ (pending + APPROVED)
// ถ้ากันไว้เกิน = สต๊อกถูกหักเกินไปเท่านั้นและไม่เคยถูกคืน (อาการจากบั๊กเดิม
// ที่ admin แก้จำนวนตอนอนุมัติแล้วสต๊อกไม่ขยับตาม)
// ============================================
const AuditCard = ({ tone, children }) => (
  <div className={`rounded-[16px] border p-4 ${tone === 'bad' ? 'bg-rose-50 border-rose-200' : 'bg-emerald-50 border-emerald-200'}`}>
    {children}
  </div>
);

// วันที่จาก firestore timestamp
const tsDate = (ts) => (ts?.seconds ? new Date(ts.seconds * 1000) : null);
const fmtDT = (ts) => {
  const d = tsDate(ts);
  return d ? d.toLocaleDateString('th-TH', { day: '2-digit', month: 'short', year: '2-digit' })
           + ' ' + d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })
    : '—';
};

// สีและป้ายของการเคลื่อนไหวแต่ละแบบ
// sign/effect บอกว่าตัวเลข "ทำอะไรกับ stock" — สำคัญเพราะของถูกตัดตอนส่งใบเบิก
// ส่วนตอนจ่ายของ stock ไม่ขยับแล้ว (แค่ปล่อยของที่กันไว้) เลขเปล่าๆ จึงอ่านผิดง่าย
const MOVE_META = {
  IN:      { label: 'รับเข้า',     cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', sign: '+', tone: 'text-emerald-600', effect: 'สต๊อกเพิ่ม' },
  ADJUST:  { label: 'ปรับด้วยมือ', cls: 'bg-violet-50 text-violet-700 border-violet-200',    sign: '±', tone: 'text-violet-600',  effect: 'แก้ตัวเลข' },
  HOLD:    { label: 'ส่งใบเบิก',   cls: 'bg-orange-50 text-orange-700 border-orange-200',    sign: '−', tone: 'text-orange-600',  effect: 'สต๊อกลด' },
  APPROVE: { label: 'อนุมัติ',     cls: 'bg-slate-50 text-slate-500 border-slate-200',       sign: '',  tone: 'text-slate-400',   effect: 'ไม่แตะสต๊อก' },
  OUT:     { label: 'จ่ายของออก',  cls: 'bg-blue-50 text-blue-700 border-blue-200',          sign: '',  tone: 'text-blue-600',    effect: 'ส่งมอบ · สต๊อกไม่ขยับ' },
  SOLD:    { label: 'ขาย',         cls: 'bg-indigo-50 text-indigo-700 border-indigo-200',    sign: '−', tone: 'text-indigo-600',  effect: 'สต๊อกลด' },
  RETURN:  { label: 'คืนสต๊อก',    cls: 'bg-teal-50 text-teal-700 border-teal-200',          sign: '+', tone: 'text-teal-600',    effect: 'สต๊อกเพิ่ม' },
  RTN_IN:  { label: 'รับคืนสินค้า', cls: 'bg-teal-50 text-teal-700 border-teal-200',         sign: '+', tone: 'text-teal-600',    effect: 'สต๊อกเพิ่ม (คืนหลังจ่ายของ)' },
  RTN_DMG: { label: 'รับคืน (เสีย)', cls: 'bg-rose-50 text-rose-700 border-rose-200',        sign: '',  tone: 'text-rose-500',    effect: 'ไม่เข้าสต๊อก · ตัดทิ้ง' },
  EXCH_OUT:{ label: 'เปลี่ยนให้',   cls: 'bg-amber-50 text-amber-700 border-amber-200',      sign: '−', tone: 'text-amber-600',   effect: 'สต๊อกลด (เปลี่ยนสินค้า)' },
};

// แถวไทม์ไลน์หนึ่งการเคลื่อนไหว
const MoveRow = ({ m }) => {
  const meta = MOVE_META[m.type] || MOVE_META.APPROVE;
  const sign = meta.sign === '±' ? (m.qty >= 0 ? '+' : '−') : meta.sign;
  return (
    <div className="flex items-start gap-3 py-2 border-b border-slate-50 last:border-0">
      <span className={`shrink-0 px-2 py-0.5 rounded-full border text-[10px] font-black ${meta.cls}`}>{meta.label}</span>
      <div className="flex-1 min-w-0">
        <p className="text-[12px] text-slate-700 leading-snug">{m.detail}</p>
        <p className="text-[10px] text-slate-400 mt-0.5">
          {fmtDT(m.ts)}{m.approxDate && <span className="text-amber-500 font-bold"> · วันที่โดยประมาณ</span>}
        </p>
      </div>
      {m.qty != null && (
        <div className="shrink-0 text-right">
          <span className={`font-mono font-black text-[13px] ${meta.tone}`}>{sign}{Math.abs(m.qty)}</span>
          <p className="text-[9px] font-bold text-slate-400 whitespace-nowrap">{meta.effect}</p>
        </div>
      )}
    </div>
  );
};

// ผลการไล่ย้อน "กันไว้" — ชี้ว่าตัวเลขเริ่มเพี้ยนตรงไหนและน่าจะเพราะอะไร
const ReplayPanel = ({ e }) => {
  const diff = e.reserved - e.open;
  if (diff === 0 && e.clampLoss === 0) return null;

  // วินิจฉัยจากทิศทางของส่วนต่าง — แต่ละทิศมาจากบั๊กคนละตัว
  let verdict, why;
  if (e.clampLoss !== 0) {
    verdict = `มีจังหวะที่ค่า "กันไว้" จะติดลบ ระบบเลยปัดเป็น 0 — ข้อมูลหายไป ${Math.abs(e.clampLoss)}`;
    why = 'แปลว่ามีการจ่ายของหรือคืนของมากกว่าที่เคยกันไว้ ดูแถวที่ไฮไลต์ด้านล่าง';
  } else if (diff < 0) {
    verdict = `ใบเบิกที่ค้างอยู่ขอไว้มากกว่าที่ระบบหักสต๊อกจริง ${Math.abs(diff)}`;
    why = 'เกิดจากการเพิ่มจำนวนในใบเบิกหลังส่งใบแล้ว โดยระบบไม่ได้ไปหักสต๊อกตาม (บั๊กเดิมของขั้นตอนอนุมัติ) — ของจำนวนนี้ถูกรับปากไว้ทั้งที่ไม่เคยถูกกันไว้จริง';
  } else {
    verdict = `ระบบกันของไว้มากกว่าใบเบิกที่ค้างอยู่ ${diff}`;
    why = 'เกิดจากการลดจำนวนในใบเบิกหลังส่งใบ หรือแก้จำนวนตอนจ่ายของ โดยไม่ได้ปล่อยของที่กันไว้คืน — ของจำนวนนี้ถูกล็อกค้างไว้เฉยๆ';
  }

  return (
    <div className="bg-white border-2 border-rose-200 rounded-[14px] p-3.5 mb-3">
      <p className="text-[11px] font-black text-rose-700 uppercase tracking-widest mb-2">ผลการไล่ย้อน</p>

      <div className="grid sm:grid-cols-3 gap-2 mb-3">
        {[
          { k: 'ไล่ย้อนจากทุกรายการแล้วควรเป็น', v: e.replayEnd },
          { k: 'ใบเบิกที่ค้างอยู่ขอไว้รวม', v: e.open },
          { k: 'ค่าจริงในระบบตอนนี้', v: e.reserved },
        ].map(c => (
          <div key={c.k} className="bg-slate-50 rounded-[10px] px-3 py-2">
            <p className="text-[9px] font-bold text-slate-400 leading-tight">{c.k}</p>
            <p className="text-[17px] font-black font-mono text-slate-800">{c.v}</p>
          </div>
        ))}
      </div>

      <p className="text-[12px] font-black text-rose-700">{verdict}</p>
      <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">{why}</p>

      {e.openOrders.length > 0 && (
        <div className="mt-3 pt-3 border-t border-slate-100">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
            ใบที่ค้างอยู่ตอนนี้ {e.openOrders.length === 1 ? '(ใบเดียว — ส่วนต่างอยู่ที่ใบนี้แน่นอน)' : '(ส่วนต่างอยู่ในใบใดใบหนึ่งเหล่านี้)'}
          </p>
          {e.openOrders.map(o => (
            <div key={o.id} className="flex items-start gap-2 py-1">
              <span className="font-mono font-black text-[13px] text-orange-600 shrink-0">×{o.qty}</span>
              <div className="min-w-0">
                <p className="text-[12px] text-slate-700">{o.who} · {o.status === 'pending' ? 'รออนุมัติ' : 'อนุมัติแล้ว'} · {fmtDT(o.ts)}</p>
                {o.marks.length > 0
                  ? <p className="text-[10px] text-violet-600 font-bold">ร่องรอย: {o.marks.join(' · ')}</p>
                  : <p className="text-[10px] text-slate-400">ไม่มีร่องรอยการแก้ไขบันทึกไว้ (ระบบเดิมไม่ได้บันทึกทุกครั้ง)</p>}
              </div>
            </div>
          ))}
        </div>
      )}

      {e.replay.length > 0 && (
        <details className="mt-3">
          <summary className="text-[11px] font-black text-slate-500 cursor-pointer select-none">
            ดูการไล่ย้อนทีละจังหวะ ({e.replay.length} จังหวะ)
          </summary>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-[11px]">
              <thead>
                <tr className="text-slate-400 border-b border-slate-100">
                  <th className="text-left  py-1.5 pr-2 font-black uppercase text-[9px]">จังหวะ</th>
                  <th className="text-left  py-1.5 pr-2 font-black uppercase text-[9px]">เมื่อ</th>
                  <th className="text-right py-1.5 pr-2 font-black uppercase text-[9px]">ผลต่อกันไว้</th>
                  <th className="text-right py-1.5 font-black uppercase text-[9px]">กันไว้สะสม</th>
                </tr>
              </thead>
              <tbody>
                {e.replay.map((s, i) => (
                  <tr key={i} className={`border-b border-slate-50 ${s.lost ? 'bg-rose-50' : ''}`}>
                    <td className="py-1.5 pr-2 text-slate-600">{(MOVE_META[s.type] || {}).label}</td>
                    <td className="py-1.5 pr-2 text-slate-400 whitespace-nowrap">{fmtDT(s.ts)}</td>
                    <td className={`py-1.5 pr-2 text-right font-mono font-bold ${s.delta > 0 ? 'text-orange-600' : 'text-blue-600'}`}>
                      {s.delta > 0 ? '+' : ''}{s.delta}
                    </td>
                    <td className="py-1.5 text-right font-mono font-black text-slate-800">
                      {s.running}{s.lost ? <span className="text-rose-500 font-bold"> (ปัดขึ้นจาก {s.running - s.lost})</span> : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </div>
  );
};

// คำอธิบายว่าเลขในไทม์ไลน์อ่านยังไง
const MoveLegend = () => (
  <div className="bg-white border border-slate-200 rounded-[12px] px-3 py-2.5 mb-2">
    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">อ่านตัวเลขยังไง</p>
    <div className="grid sm:grid-cols-3 gap-x-4 gap-y-1 text-[11px] text-slate-600">
      <p><span className="font-mono font-black text-orange-600">−</span> สต๊อกลดจริง <span className="text-slate-400">(ส่งใบเบิก · ขาย)</span></p>
      <p><span className="font-mono font-black text-teal-600">+</span> สต๊อกเพิ่มจริง <span className="text-slate-400">(คืนของ · รับเข้า)</span></p>
      <p><span className="font-mono font-black text-blue-600">ไม่มีเครื่องหมาย</span> ส่งมอบของ สต๊อกไม่ขยับ</p>
    </div>
    <p className="text-[10px] text-slate-400 mt-1.5 leading-relaxed">
      ระบบตัดสต๊อก<strong>ตั้งแต่ตอนส่งใบเบิก</strong> ไม่ใช่ตอนจ่ายของ —
      ขั้น “จ่ายของออก” จึงเป็นแค่การส่งของให้ผู้เบิกและปล่อยของที่กันไว้ ตัวเลขคงเหลือไม่เปลี่ยนอีก
    </p>
  </div>
);

const DataAuditTab = ({ lang, products = [], requests = [], sales = [], budgetHistory = [], archivedProducts = [] }) => {
  const price = (p) => Number(p?.priceRequisition ?? p?.price ?? 0);
  const baht  = (n) => '฿' + Math.round(n).toLocaleString();

  const audit = React.useMemo(() => {
    const expected = {}, openBy = {};
    requests.forEach(r => {
      if (r.status !== 'pending' && r.status !== 'APPROVED') return;
      (r.items || []).forEach(i => {
        expected[i.productId] = (expected[i.productId] || 0) + (i.quantity || 0);
        (openBy[i.productId] = openBy[i.productId] || []).push(`${r.requesterName || '-'} ×${i.quantity}`);
      });
    });
    const rows = [];
    let lostUnits = 0, lostValue = 0;
    products.forEach(p => {
      const exp = expected[p.id] || 0;
      const act = p.stockReserved || 0;
      const diff = act - exp;
      if (diff === 0) return;
      if (diff > 0) { lostUnits += diff; lostValue += diff * price(p); }
      rows.push({
        id: p.id, name: p.name, actual: act, expected: exp, diff,
        stock: p.stock ?? 0,
        shouldBe: diff > 0 ? (p.stock || 0) + diff : (p.stock ?? 0),
        open: openBy[p.id] || [],
      });
    });
    rows.sort((a, b) => b.diff - a.diff);
    return { rows, lostUnits, lostValue, negative: products.filter(p => (p.stock || 0) < 0) };
  }, [products, requests]);

  // ── บัญชีเดินสินค้า: ยอดรวม + ไทม์ไลน์ ต่อสินค้าหนึ่งตัว ──
  // สร้างครั้งเดียวใช้ทั้งตารางสรุปและไทม์ไลน์
  const ledger = React.useMemo(() => {
    const all = [
      ...products.map(p => ({ ...p, _archived: false })),
      ...archivedProducts.map(p => ({ ...p, _archived: true })),
    ];
    const map = {};
    all.forEach(p => {
      map[p.id] = {
        id: p.id, name: p.name, unit: p.unit || '', archived: p._archived,
        stock: p.stock || 0, reserved: p.stockReserved || 0,
        dispatched: 0, sold: 0, returned: 0, open: 0,
        moves: [], openOrders: [],
      };
    });
    // สินค้าที่ถูกลบทิ้งไปแล้วแต่ยังมีชื่อค้างในใบเบิก — ยังต้องแสดง ไม่งั้นยอดหาย
    const ensure = (id, name) => (map[id] = map[id] || {
      id, name: name || '(ไม่พบสินค้า)', unit: '', archived: true, missing: true,
      stock: 0, reserved: 0, dispatched: 0, sold: 0, returned: 0, open: 0, moves: [], openOrders: [],
    });

    requests.forEach(r => {
      (r.items || []).forEach(i => {
        const e = ensure(i.productId, i.productName);
        const who = r.requesterName || '-';
        const q = i.quantity || 0;

        // ทุกใบเบิกตัดสต๊อกตั้งแต่ตอนส่ง
        e.moves.push({ type: 'HOLD', ts: r.timestamp, qty: q, detail: `${who} ส่งใบเบิก — ตัดสต๊อกและกันของไว้` });

        // ใบที่ยังไม่จบ — เก็บร่องรอยว่าเคยถูกแก้ไหม ไว้ชี้ตัวต้นเหตุตอนตัวเลขไม่ตรง
        if (r.status === 'pending' || r.status === 'APPROVED') {
          e.openOrders.push({
            id: r.id, who, qty: q, status: r.status, ts: r.timestamp,
            marks: [
              r.adminNote && `หมายเหตุแอดมิน: ${r.adminNote}`,
              r.dispatchNote && `หมายเหตุตอนแก้: ${r.dispatchNote}`,
              r.editedBy && `แก้โดย ${r.editedBy}`,
              r.resubmittedAt && 'เคยถูกปฏิเสธแล้วส่งใหม่',
              r.approvedBy && `อนุมัติโดย ${r.approvedBy}`,
            ].filter(Boolean),
          });
        }

        // ใบที่จ่ายของไปแล้วค่อยถูกยกเลิกทีหลัง ของไม่ได้กลับเข้าคลัง (ดู doRejectOrCancel)
        // เดิมนับรวมเป็น "คืนของ" ทำให้ยอดรับเข้าขาดหายไปเท่าจำนวนนั้น
        const wasDispatched = r.status === 'DISPATCHED' || !!r.dispatchedAt;

        if (wasDispatched) {
          e.dispatched += q;
          if (r.approvedAt) e.moves.push({ type: 'APPROVE', ts: r.approvedAt, detail: `อนุมัติโดย ${r.approvedBy || '-'}` });
          e.moves.push({ type: 'OUT', ts: r.dispatchedAt || r.timestamp, qty: q, approxDate: !r.dispatchedAt,
            detail: `จ่ายของให้ ${who} — ของออกจากคลังจริง${r.status !== 'DISPATCHED' ? ` (ใบถูก${r.status === 'rejected' ? 'ปฏิเสธ' : 'ยกเลิก'}ภายหลัง แต่ของไม่ได้คืนคลัง)` : ''}` });
        } else if (r.status === 'APPROVED') {
          e.open += q;
          e.moves.push({ type: 'APPROVE', ts: r.approvedAt || r.timestamp, approxDate: !r.approvedAt,
            detail: `อนุมัติโดย ${r.approvedBy || '-'} — รอจ่ายของ` });
        } else if (r.status === 'pending') {
          e.open += q;
        } else {
          // rejected / canceled → คืนของเข้าคลัง
          e.returned += q;
          const ts = r.rejectedAt || r.canceledAt || r.timestamp;
          e.moves.push({ type: 'RETURN', ts, qty: q, approxDate: !(r.rejectedAt || r.canceledAt),
            detail: `${r.status === 'rejected' ? 'ปฏิเสธ' : 'ยกเลิก'}ใบของ ${who} — คืนของเข้าคลัง${r.rejectReason ? ` (${r.rejectReason})` : ''}` });
        }
      });

      // คืน/เปลี่ยนสินค้าหลังจ่ายของ — ปรับยอดจ่ายออกให้เป็นสุทธิ (ใช้สูตรเดียวกับ getStockLedger)
      // ใช้ type แยก (RTN_IN / RTN_DMG / EXCH_OUT) เพื่อไม่ไปปนกับการไล่ย้อน "ของที่กันไว้"
      if (r.status === 'DISPATCHED' && (r.returnLog || []).length > 0) {
        const who = r.requesterName || '-';
        Object.entries(r.returnedStockQty || {}).forEach(([pid, q]) => { ensure(pid).dispatched -= q; });
        Object.entries(r.exchangeOutQty || {}).forEach(([pid, q]) => { ensure(pid).dispatched += q; });
        r.returnLog.forEach(entry => {
          const ts = { seconds: Math.floor((entry.atMs || 0) / 1000) };
          (entry.returned || []).forEach(x => {
            ensure(x.productId, x.productName).moves.push({
              type: entry.condition === 'damaged' ? 'RTN_DMG' : 'RTN_IN', ts, qty: x.quantity,
              detail: `${who} คืนสินค้า${entry.reason ? ` (${entry.reason})` : ''} · โดย ${entry.by || '-'}`,
            });
          });
          (entry.taken || []).forEach(x => {
            ensure(x.productId, x.productName).moves.push({
              type: 'EXCH_OUT', ts, qty: x.quantity,
              detail: `เปลี่ยนสินค้าให้ ${who} · โดย ${entry.by || '-'}`,
            });
          });
        });
      }
    });

    sales.forEach(s => {
      (s.items || []).forEach(i => {
        const e = ensure(i.productId, i.productName);
        e.sold += i.quantity || 0;
        e.moves.push({ type: 'SOLD', ts: s.timestamp, qty: i.quantity || 0,
          detail: `ขายให้ ${s.buyerName || '-'} โดย ${s.soldBy || '-'}` });
      });
    });

    // รับเข้า / ปรับด้วยมือ — มีเฉพาะรายการที่บันทึกตั้งแต่เพิ่มระบบ log (มี productId)
    budgetHistory.forEach(h => {
      if (!h.productId || !['STOCK_IN', 'STOCK_IN_NOBUDGET', 'STOCK_ADJUST'].includes(h.action)) return;
      const e = ensure(h.productId, h.productName);
      e.moves.push({
        type: h.action === 'STOCK_ADJUST' ? 'ADJUST' : 'IN',
        ts: h.savedAt, qty: h.qty,
        detail: `${h.note || h.action} · โดย ${h.savedBy || '-'}`,
      });
    });

    return Object.values(map).map(e => {
      // ── ไล่ย้อน "กันไว้" จาก 0 ตามลำดับเวลา ──
      // มี 3 อย่างเท่านั้นที่ขยับค่านี้: ส่งใบเบิก (+) · จ่ายของ (−) · ปฏิเสธ/ยกเลิก (−)
      // เอาผลลัพธ์ไปเทียบกับค่าจริงใน Firestore เพื่อดูว่าเพี้ยนตั้งแต่จังหวะไหน
      // ใบเก่าที่ไม่มี dispatchedAt จะใช้วันที่ส่งใบเป็นวันจ่ายของ → เวลาชนกัน
      // ต้องบังคับให้ "ส่งใบเบิก" มาก่อนเสมอ ไม่งั้นจะดูเหมือนจ่ายของก่อนกันของไว้
      const rank = { HOLD: 0, OUT: 1, RETURN: 1 };
      const steps = e.moves
        .filter(m => ['HOLD', 'OUT', 'RETURN'].includes(m.type))
        .slice().sort((a, b) =>
          (a.ts?.seconds || 0) - (b.ts?.seconds || 0) || rank[a.type] - rank[b.type]);
      let run = 0, clampLoss = 0;
      const replay = steps.map(m => {
        const delta = m.type === 'HOLD' ? (m.qty || 0) : -(m.qty || 0);
        const raw = run + delta;
        // โค้ดเดิมใช้ Math.max(0, ...) — ถ้าค่าจะติดลบ ส่วนที่หายไปคือข้อมูลที่ถูกกลืน
        const clamped = Math.max(0, raw);
        const lost = clamped - raw;
        clampLoss += lost;
        run = clamped;
        return { ...m, delta, running: run, lost };
      });

      return {
        ...e,
        // รับเข้าทั้งหมด = ของที่เหลือ + ของที่ออกจากคลังไปแล้ว
        // ใช้ e.open (นับสดจากใบเบิกที่ยังค้าง) ไม่ใช่ e.reserved ที่อ่านจากฟิลด์ stockReserved
        // เพราะ stockReserved คือค่าที่ตารางนี้กำลังตรวจว่าเพี้ยนอยู่ — เอามาคิดยอดรับเข้าจะเพี้ยนตาม
        // สูตรเดียวกับ getStockLedger() ที่หน้าจัดการคลังใช้ ตัวเลข 2 หน้าจึงตรงกันเสมอ
        opening: e.stock + e.open + e.dispatched + e.sold,
        ok: e.reserved === e.open,
        replay,
        replayEnd: run,        // ค่าที่ควรได้ถ้าทุกการเคลื่อนไหวถูกบันทึกครบ
        clampLoss,             // จำนวนที่หายเพราะถูกปัดเป็น 0
        unexplained: e.reserved - run, // ต่างจากที่ไล่ย้อนได้ = มีอะไรเกิดขึ้นนอกไทม์ไลน์
        moves: e.moves.sort((a, b) => (b.ts?.seconds || 0) - (a.ts?.seconds || 0)),
      };
    }).sort((a, b) => (b.dispatched + b.sold) - (a.dispatched + a.sold) || a.name.localeCompare(b.name));
  }, [products, archivedProducts, requests, sales, budgetHistory]);

  const [openRow, setOpenRow] = React.useState(null);
  const hasLoggedMoves = budgetHistory.some(h => h.productId);

  return (
    <div className="space-y-5 animate-in fade-in">
      <div>
        <h3 className="text-[14px] font-black text-slate-800 uppercase tracking-widest flex items-center gap-3">
          <ClipboardCheck size={18} className="text-[#f56522]" />
          {lang === 'th' ? 'ตรวจสอบความถูกต้องของข้อมูล' : 'Data Integrity Check'}
        </h3>
        <p className="text-[11px] font-bold text-slate-400 mt-1">
          {lang === 'th'
            ? 'อ่านอย่างเดียว ไม่แก้ไขอะไรทั้งสิ้น · เทียบสต๊อกที่กันไว้กับใบเบิกที่ยังค้างอยู่'
            : 'Read-only. Compares reserved stock against open requisitions.'}
        </p>
      </div>

      {/* 1) สต๊อกที่กันไว้ไม่ตรง */}
      {audit.rows.length === 0 ? (
        <AuditCard tone="ok">
          <p className="text-[13px] font-black text-emerald-700">
            ✓ {lang === 'th' ? 'ไม่พบความผิดปกติ' : 'No inconsistencies found'}
          </p>
          <p className="text-[11px] text-emerald-600 mt-1">
            {lang === 'th'
              ? 'สต๊อกที่กันไว้ตรงกับใบเบิกที่ค้างอยู่ครบทุกรายการ'
              : 'Reserved stock matches all open requisitions.'}
          </p>
        </AuditCard>
      ) : (
        <>
          <AuditCard tone="bad">
            <p className="text-[13px] font-black text-rose-700">
              {lang === 'th'
                ? `พบสินค้าที่ข้อมูลไม่ตรง ${audit.rows.length} รายการ`
                : `${audit.rows.length} product(s) inconsistent`}
            </p>
            {audit.lostUnits > 0 && (
              <p className="text-[12px] text-rose-600 mt-1 font-bold">
                {lang === 'th'
                  ? `ของหายจากคลังรวม ${audit.lostUnits} ชิ้น · มูลค่า ${baht(audit.lostValue)}`
                  : `${audit.lostUnits} unit(s) lost · ${baht(audit.lostValue)}`}
              </p>
            )}
          </AuditCard>

          <div className="bg-white border border-slate-200 rounded-[16px] overflow-x-auto">
            <table className="w-full text-[12px]">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-400">
                  <th className="text-left  px-3 py-2.5 font-black uppercase text-[10px]">{lang === 'th' ? 'สินค้า' : 'Product'}</th>
                  <th className="text-center px-3 py-2.5 font-black uppercase text-[10px]">{lang === 'th' ? 'จองอยู่' : 'Reserved'}</th>
                  <th className="text-center px-3 py-2.5 font-black uppercase text-[10px]">{lang === 'th' ? 'ควรจอง' : 'Should be'}</th>
                  <th className="text-center px-3 py-2.5 font-black uppercase text-[10px]">{lang === 'th' ? 'ส่วนต่าง' : 'Diff'}</th>
                  <th className="text-center px-3 py-2.5 font-black uppercase text-[10px]">stock</th>
                  <th className="text-center px-3 py-2.5 font-black uppercase text-[10px]">{lang === 'th' ? 'ควรแก้เป็น' : 'Fix to'}</th>
                </tr>
              </thead>
              <tbody>
                {audit.rows.map(r => (
                  <tr key={r.id} className="border-b border-slate-50 last:border-0">
                    <td className="px-3 py-2.5">
                      <p className="font-bold text-slate-800">{r.name}</p>
                      {r.open.length > 0 && (
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          {lang === 'th' ? 'ใบที่ค้าง: ' : 'Open: '}{r.open.join(', ')}
                        </p>
                      )}
                    </td>
                    <td className="text-center px-3 py-2.5 font-mono font-bold">{r.actual}</td>
                    <td className="text-center px-3 py-2.5 font-mono">{r.expected}</td>
                    <td className={`text-center px-3 py-2.5 font-mono font-black ${r.diff > 0 ? 'text-rose-600' : 'text-amber-600'}`}>
                      {r.diff > 0 ? '+' : ''}{r.diff}
                    </td>
                    <td className="text-center px-3 py-2.5 font-mono">{r.stock}</td>
                    <td className="text-center px-3 py-2.5 font-mono font-black text-emerald-600">
                      {r.diff > 0 ? r.shouldBe : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-slate-400 px-1">
            {lang === 'th'
              ? '“ส่วนต่าง” เป็นบวก = ของถูกกันไว้เกินจริง สต๊อกถูกหักเกินไปเท่านั้นและไม่เคยคืน → ควรบวกคืนเป็นเลขในช่อง “ควรแก้เป็น”'
              : 'Positive diff = over-reserved; stock was over-deducted and never returned.'}
          </p>
        </>
      )}

      {/* 2) สต๊อกติดลบ */}
      {audit.negative.length > 0 && (
        <AuditCard tone="bad">
          <p className="text-[13px] font-black text-rose-700 mb-2">
            {lang === 'th' ? 'สินค้าที่สต๊อกติดลบ' : 'Negative stock'}
          </p>
          {audit.negative.map(p => (
            <p key={p.id} className="text-[12px] text-rose-600 font-mono">· {p.name}: {p.stock}</p>
          ))}
        </AuditCard>
      )}

      {/* 3) ภาพรวมใบเบิก */}
      <div className="bg-white border border-slate-200 rounded-[16px] p-4">
        <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-3">
          {lang === 'th' ? 'ภาพรวมใบเบิก' : 'Requisitions by status'}
        </p>
        <div className="flex flex-wrap gap-2">
          {Object.entries(requests.reduce((acc, r) => { acc[r.status] = (acc[r.status] || 0) + 1; return acc; }, {}))
            .sort((a, b) => b[1] - a[1])
            .map(([status, n]) => (
              <span key={status} className="px-3 py-1.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-bold">
                {status} · {n}
              </span>
            ))}
        </div>
      </div>

      {/* 4) บัญชีเดินสินค้า */}
      <div className="pt-2">
        <h3 className="text-[14px] font-black text-slate-800 uppercase tracking-widest flex items-center gap-3">
          <Layers size={18} className="text-[#f56522]" />
          {lang === 'th' ? 'บัญชีเดินสินค้า' : 'Stock Ledger'}
        </h3>
        <p className="text-[11px] font-bold text-slate-400 mt-1">
          {lang === 'th'
            ? 'รับเข้าทั้งหมดเท่าไหร่ · เบิก/ขายไปเท่าไหร่ · เหลือเท่าไหร่ · คลิกที่แถวเพื่อดูว่าตัดของตอนไหน'
            : 'Opening balance, movements out, remaining. Click a row for the timeline.'}
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-[16px] overflow-x-auto">
        <table className="w-full text-[12px]">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-slate-400">
              <th className="text-left  px-3 py-2.5 font-black uppercase text-[10px]">สินค้า</th>
              <th className="text-center px-3 py-2.5 font-black uppercase text-[10px]">รับเข้าทั้งหมด*</th>
              <th className="text-center px-3 py-2.5 font-black uppercase text-[10px]">เบิกออก</th>
              <th className="text-center px-3 py-2.5 font-black uppercase text-[10px]">ขายออก</th>
              <th className="text-center px-3 py-2.5 font-black uppercase text-[10px]">คืนกลับ</th>
              <th className="text-center px-3 py-2.5 font-black uppercase text-[10px]">ค้างจอง</th>
              <th className="text-center px-3 py-2.5 font-black uppercase text-[10px]">กันไว้</th>
              <th className="text-center px-3 py-2.5 font-black uppercase text-[10px]">คงเหลือ</th>
              <th className="text-center px-3 py-2.5 font-black uppercase text-[10px]">ตรวจ</th>
            </tr>
          </thead>
          <tbody>
            {ledger.map(e => (
              <React.Fragment key={e.id}>
                <tr onClick={() => setOpenRow(openRow === e.id ? null : e.id)}
                  className={`border-b border-slate-50 cursor-pointer transition-colors ${openRow === e.id ? 'bg-orange-50/60' : 'hover:bg-slate-50'}`}>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-1.5">
                      <ChevronDown size={12} className={`text-slate-300 transition-transform ${openRow === e.id ? 'rotate-180' : ''}`} />
                      <span className="font-bold text-slate-800">{e.name}</span>
                    </div>
                    {(e.archived || e.missing) && (
                      <span className="ml-5 text-[9px] font-black text-slate-400 uppercase">
                        {e.missing ? 'ลบออกจากระบบแล้ว' : 'นำออกจากคลังแล้ว'}
                      </span>
                    )}
                  </td>
                  <td className="text-center px-3 py-2.5 font-mono font-bold text-slate-700">{e.opening}</td>
                  <td className="text-center px-3 py-2.5 font-mono text-blue-600">{e.dispatched || '—'}</td>
                  <td className="text-center px-3 py-2.5 font-mono text-indigo-600">{e.sold || '—'}</td>
                  <td className="text-center px-3 py-2.5 font-mono text-teal-600">{e.returned || '—'}</td>
                  <td className="text-center px-3 py-2.5 font-mono text-orange-600">{e.open || '—'}</td>
                  <td className="text-center px-3 py-2.5 font-mono">{e.reserved || '—'}</td>
                  <td className="text-center px-3 py-2.5 font-mono font-black text-slate-800">{e.stock}</td>
                  <td className="text-center px-3 py-2.5">
                    <span className={`font-black text-[13px] ${e.ok ? 'text-emerald-500' : 'text-rose-500'}`}>{e.ok ? '✓' : '✗'}</span>
                  </td>
                </tr>
                {openRow === e.id && (
                  <tr className="bg-slate-50/70">
                    <td colSpan={9} className="px-5 py-3">
                      {e.moves.length === 0 ? (
                        <p className="text-[12px] text-slate-400">ยังไม่มีการเคลื่อนไหว</p>
                      ) : (
                        <>
                          <ReplayPanel e={e} />
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                            ไทม์ไลน์ — ใหม่ไปเก่า ({e.moves.length} รายการ)
                          </p>
                          <MoveLegend />
                          {e.moves.map((m, i) => <MoveRow key={i} m={m} />)}
                        </>
                      )}
                    </td>
                  </tr>
                )}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>

      {/* หมายเหตุความน่าเชื่อถือของตัวเลข — ต้องบอกให้ชัด ไม่ทำเป็นว่าข้อมูลครบ */}
      <div className="bg-amber-50 border border-amber-200 rounded-[16px] p-4 space-y-1.5">
        <p className="text-[12px] font-black text-amber-800">ข้อจำกัดของตัวเลขในตารางนี้</p>
        <p className="text-[11px] text-amber-700 leading-relaxed">
          <strong>*รับเข้าทั้งหมด</strong> เป็นค่าคำนวณย้อนกลับ (คงเหลือ + ค้างจอง + เบิกออก + ขายออก)
          ไม่ใช่จำนวนตอนสร้างสินค้าครั้งแรก — ถ้าเคยเติมสต๊อกหรือแก้ตัวเลขด้วยมือ ของพวกนั้นจะรวมอยู่ในนี้ด้วย
          ตัวเลขนี้ใช้สูตรเดียวกับที่แสดงในหน้าจัดการคลัง จึงต้องตรงกันเสมอ
        </p>
        <p className="text-[11px] text-amber-700 leading-relaxed">
          ระบบเพิ่งเริ่มบันทึก <strong>วันที่คืนของ · การเติมสต๊อก · การแก้สต๊อกด้วยมือ</strong>
          {hasLoggedMoves ? ' — รายการก่อนหน้านั้นจึงไม่มีในไทม์ไลน์' : ' — ยังไม่มีรายการใดถูกบันทึก จะเริ่มเห็นตั้งแต่การเคลื่อนไหวครั้งถัดไป'}
        </p>
        <p className="text-[11px] text-amber-700 leading-relaxed">
          รายการที่ขึ้นว่า <strong>“วันที่โดยประมาณ”</strong> คือรายการเก่าที่ไม่มีวันที่บันทึกไว้ ระบบใช้วันที่ส่งใบเบิกแทน
        </p>
      </div>
    </div>
  );
};

const SettingsPage = ({
  t, lang,
  departments, allUsers, yearlyQuotas, deptSpentThisMonth,
  currentYearKey, autoFiscalYear, activeFiscalYearConfig, onSetActiveFiscalYear,
  user, userData,
  settingsTab, setSettingsTab,
  onUpdateQuota, onCreateUser, onDeleteUser, onEditUser, onAddGmail,
  onAddDept, onEditDept, onDeleteDept,
  requests, products, sales, budgetHistory, archivedProducts, appSettings, onSaveSettings,
  procurementSettings, onSaveProcurementSettings, onCloseYear, onToggleCloseYear,
}) => {
  const [openDepts, setOpenDepts] = useState(() => new Set(Object.keys(departments)));
  const [sharedEmail, setSharedEmail] = useState(appSettings?.sharedAdminEmail || '');

  // ── ช่องทางการชำระเงิน (ใบขาย) ──
  const [payMethods, setPayMethods] = useState(() => getPaymentMethods(appSettings));
  const [newPayLabel, setNewPayLabel] = useState('');
  const [newPayIcon, setNewPayIcon] = useState('💳');

  React.useEffect(() => {
    setPayMethods(getPaymentMethods(appSettings));
  }, [appSettings]);

  const payDirty = JSON.stringify(payMethods) !== JSON.stringify(getPaymentMethods(appSettings));

  const [payUploading, setPayUploading] = useState(null);
  const [payError, setPayError] = useState('');

  const addPayMethod = () => {
    const label = newPayLabel.trim();
    if (!label) return;
    const id = 'pm_' + Date.now().toString(36);
    setPayMethods(prev => [...prev, { id, label, icon: newPayIcon.trim() || '💳', image: '' }]);
    setNewPayLabel(''); setNewPayIcon('💳');
  };

  const setPayField = (idx, field, value) =>
    setPayMethods(prev => prev.map((x, i) => i === idx ? { ...x, [field]: value } : x));

  // รูปช่องทางเก็บเป็น base64 ในเอกสารตั้งค่า (จำกัด 1MB ทั้งเอกสาร) จึงบีบอัดให้เล็กก่อนเสมอ
  const uploadQr = async (idx, file) => {
    if (!file) return;
    setPayError(''); setPayUploading(idx);
    try {
      const { dataUrl, kb } = await compressImageFile(file, { maxPx: 900, targetKB: 150 });
      if (kb > 280) throw new Error(lang === 'th' ? 'รูปใหญ่เกินไป กรุณาใช้รูปที่เล็กลง' : 'Image is too large');
      setPayField(idx, 'image', dataUrl);
    } catch (e) {
      setPayError(e.message);
    } finally { setPayUploading(null); }
  };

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
          { id: 'audit', icon: <ClipboardCheck size={15} />, label: lang === 'th' ? 'ตรวจสอบข้อมูล' : 'Data Check' },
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
          <FiscalYearTab
            lang={lang}
            currentYearKey={currentYearKey}
            autoFiscalYear={autoFiscalYear}
            procurementSettings={procurementSettings}
            yearlyQuotas={yearlyQuotas}
            departments={departments}
            onSaveProcurementSettings={onSaveProcurementSettings}
            onCloseYear={onCloseYear}
            onToggleCloseYear={onToggleCloseYear}
          />

          <QuotaTab
            lang={lang}
            departments={departments}
            yearlyQuotas={yearlyQuotas}
            deptSpentThisMonth={deptSpentThisMonth}
            currentYearKey={currentYearKey}
            autoFiscalYear={autoFiscalYear}
            activeFiscalYearConfig={activeFiscalYearConfig}
            onSetActiveFiscalYear={onSetActiveFiscalYear}
            onToggleCloseYear={onToggleCloseYear}
            onUpdateQuota={onUpdateQuota}
            requests={requests}
            procurementSettings={procurementSettings}
            onSaveProcurementSettings={onSaveProcurementSettings}
            onCloseYear={onCloseYear}
          />
        </div>
      )}

      {/* ===== TAB 3: ตรวจสอบความถูกต้องของข้อมูล ===== */}
      {settingsTab === 'audit' && (
        <DataAuditTab lang={lang} products={products} requests={requests}
          sales={sales} budgetHistory={budgetHistory} archivedProducts={archivedProducts} />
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
                              {isAnyAdmin(u) && (
                                <span className={`text-[9px] px-1.5 py-0.5 rounded-md font-black ${u.role === ROLES.SUPER ? 'bg-slate-900 text-white' : 'bg-blue-50 text-blue-600'}`}>{roleLabel(u, lang)}</span>
                              )}
                            </p>
                            {u.email && <p className="text-[10px] text-slate-400 font-mono">{u.email}</p>}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {/* ปุ่ม Gmail — สำหรับ preset ที่ยังไม่มี email */}
                          {!u.email && onAddGmail && (
                            <button
                              onClick={() => onAddGmail(u)}
                              title="เพิ่ม Gmail"
                              className="p-2 bg-orange-50 border border-orange-200 rounded-lg text-orange-400 hover:text-orange-600 hover:border-orange-400 hover:bg-orange-100 transition-all">
                              <Mail size={13} />
                            </button>
                          )}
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

          {/* ── ช่องทางการชำระเงิน (ใช้ในใบขาย) ── */}
          <div className="bg-white border border-slate-100 rounded-[24px] p-6 shadow-sm">
            <h3 className="text-[14px] font-bold text-slate-800 flex items-center gap-3 mb-1">
              <Settings size={18} className="text-[#f56522]" />
              {lang === 'th' ? 'ช่องทางการชำระเงิน' : 'Payment Methods'}
            </h3>
            <p className="text-[11px] text-slate-400 mb-5">
              {lang === 'th'
                ? 'ช่องทางที่ให้เลือกตอนปิดการขาย · อัปโหลดรูปที่มี QR และเลขบัญชีในรูปเดียว จะแสดงท้าย popup สรุปใบขาย'
                : 'Options shown when closing a sale. Upload one image containing the QR and account number; it appears at the end of the sale summary.'}
            </p>

            <div className="space-y-2 mb-4">
              {payMethods.length === 0 && (
                <p className="text-[12px] text-amber-600 font-semibold bg-amber-50 border border-amber-100 rounded-[12px] px-4 py-3">
                  {lang === 'th' ? 'ยังไม่มีช่องทาง — ต้องมีอย่างน้อย 1 ช่องทางจึงจะบันทึกการขายได้' : 'No methods yet — at least one is required to record a sale.'}
                </p>
              )}
              {payMethods.map((m, idx) => (
                <div key={m.id} className="bg-slate-50 border border-slate-100 rounded-[14px] p-3 flex items-start gap-3">
                  {/* รูปช่องทาง (QR + เลขบัญชีอยู่ในรูป) */}
                  {m.image ? (
                    <div className="shrink-0 w-24">
                      <img src={m.image} alt={m.label} className="w-24 h-24 object-contain bg-white border border-slate-200 rounded-[12px] p-1" />
                      <button onClick={() => setPayField(idx, 'image', '')}
                        className="w-full mt-1 py-1.5 rounded-[8px] text-rose-500 bg-rose-50 hover:bg-rose-100 text-[11px] font-bold transition-all">
                        {lang === 'th' ? 'ลบรูป' : 'Remove'}
                      </button>
                    </div>
                  ) : (
                    <label className="shrink-0 w-24 h-24 flex flex-col items-center justify-center gap-1 border-2 border-dashed border-slate-200 rounded-[12px] cursor-pointer hover:border-[#f56522] hover:bg-orange-50/40 transition-all">
                      <input type="file" accept="image/*" className="hidden"
                        onChange={e => { uploadQr(idx, e.target.files?.[0]); e.target.value = ''; }} />
                      {payUploading === idx
                        ? <Loader2 size={18} className="animate-spin text-[#f56522]" />
                        : <>
                            <span className="text-[18px]">🖼</span>
                            <span className="text-[10px] font-bold text-slate-400 text-center px-1">{lang === 'th' ? 'อัปโหลดรูป' : 'Upload'}</span>
                          </>}
                    </label>
                  )}

                  <div className="flex-1 min-w-0 flex items-center gap-2">
                    <input value={m.icon} maxLength={4} onChange={e => setPayField(idx, 'icon', e.target.value)}
                      className="w-11 text-center bg-white border border-slate-200 rounded-[10px] py-2 text-[16px] outline-none focus:border-[#f56522]" />
                    <input value={m.label} onChange={e => setPayField(idx, 'label', e.target.value)}
                      placeholder={lang === 'th' ? 'ชื่อช่องทาง' : 'Method name'}
                      className="flex-1 min-w-0 bg-white border border-slate-200 rounded-[10px] px-3 py-2 text-[13px] font-bold outline-none focus:border-[#f56522]" />
                    <button onClick={() => setPayMethods(prev => prev.filter((_, i) => i !== idx))}
                      className="p-2 rounded-[10px] text-slate-300 hover:text-rose-500 hover:bg-rose-50 transition-all shrink-0">
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
              {payError && <p className="text-[11px] text-rose-500 font-semibold">{payError}</p>}
            </div>

            {/* เพิ่มช่องทางใหม่ */}
            <div className="flex items-center gap-2">
              <input value={newPayIcon} maxLength={4} onChange={e => setNewPayIcon(e.target.value)}
                className="w-11 text-center bg-slate-50 border border-slate-200 rounded-[10px] py-2 text-[16px] outline-none focus:border-[#f56522]" />
              <input value={newPayLabel} onChange={e => setNewPayLabel(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addPayMethod(); } }}
                placeholder={lang === 'th' ? 'ชื่อช่องทาง เช่น บัตรเครดิต' : 'e.g. Credit card'}
                className="flex-1 min-w-0 bg-slate-50 border border-slate-200 rounded-[10px] px-3 py-2 text-[13px] font-semibold outline-none focus:border-[#f56522]" />
              <button onClick={addPayMethod} disabled={!newPayLabel.trim()}
                className="shrink-0 flex items-center gap-1.5 px-4 py-2 rounded-[10px] bg-slate-900 disabled:opacity-40 text-white text-[12px] font-bold active:scale-95 transition-all">
                <UserPlus size={14} /> {lang === 'th' ? 'เพิ่ม' : 'Add'}
              </button>
            </div>

            {payDirty && (
              <div className="flex gap-3 pt-4">
                <button onClick={() => setPayMethods(getPaymentMethods(appSettings))}
                  className="px-4 py-3 rounded-[12px] text-slate-500 bg-slate-100 hover:bg-slate-200 text-[13px] font-semibold transition-all">
                  {lang === 'th' ? 'ยกเลิก' : 'Cancel'}
                </button>
                <button
                  onClick={() => onSaveSettings({ paymentMethods: payMethods.filter(m => m.label.trim()).map(m => ({
                    id: m.id,
                    label: m.label.trim(),
                    icon: (m.icon || '').trim() || '💳',
                    image: m.image || '',
                  })) })}
                  className="flex items-center gap-2 px-5 py-3 rounded-[12px] bg-[#f56522] text-white text-[13px] font-bold transition-all active:scale-95 shadow-md">
                  <Save size={14} /> {lang === 'th' ? 'บันทึกช่องทาง' : 'Save methods'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
      </div>
      )}
    </div>
  );
};

export default SettingsPage;