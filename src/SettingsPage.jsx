import React, { useState, useMemo } from 'react';
import {
  Settings, Wallet, User2, Layers, Save, Trash2, UserPlus,
  KeyRound, PlusCircle, Plus, X, ChevronDown, Pencil,
  Workflow, PlayCircle, ClipboardCheck, Coins,
  Mail, Loader2
} from 'lucide-react';
import { sumRequests, getFiscalStartMonth, fiscalYearRange, compressImageFile, isPhaseOpen, isYearClosed, isBudgetingOpen, isRequisitionOpen, hasPhaseSetting, hasYearSchedule } from './utils';
import { isAnyAdmin, isSuperAdmin, getPermissions, roleLabel, ROLES, PERMISSIONS } from './permissions';
import { getPaymentMethods } from './config';

// ============================================
// ============================================
// FiscalYearsTab — จัดการปีงบประมาณ (รวมงบรายแผนก + ช่วงเวลา + เปิด/ปิดรอบ ไว้ที่แถวปีเดียว)
// --------------------------------------------
// เดิมแยกเป็น 2 ชุด (วงจรปีงบ + งบประมาณรายปี) ที่มีตัวเลือกปีและปุ่มเปิด-ปิดซ้ำกัน
// ตอนนี้ 1 ปี = 1 แถว: toggle เปิด/ปิดรอบ · ตั้งเป็นปีหลัก · กดแถวเพื่อกางดูงบรายแผนกและช่วงเวลา
// ไม่มีปุ่มลบปี เพราะปีงบผูกกับใบเบิก/ใบขาย/งบจริง
// ============================================
// เหลือเฉพาะช่วงที่มีผลกับระบบจริง
// (เดิมมี "เปิดปีงบ" กับ "กรอกแผน" ด้วย แต่ไม่มีโค้ดไหนอ่านค่า เปิด/ปิดแล้วไม่เกิดอะไรขึ้น
//  ส่วนกำหนดส่งแผนรายเดือนใช้ planDeadline ในหน้าแผนการเบิกแยกต่างหาก)
const FY_PHASES = [
  { key: 'budgeting', icon: Coins,      label: 'จัดสรรงบ', desc: 'เปิด = แก้งบรายแผนกได้ · ปิด = ล็อกการตั้งงบ' },
  { key: 'active',    icon: PlayCircle, label: 'เปิดเบิก', desc: 'เปิด = ส่งใบเบิกได้ · ปิด = เบิกไม่ได้ทั้งระบบ' },
];
const FY_MONTHS = ['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];

const FiscalYearsTab = ({
  lang, departments, yearlyQuotas, currentYearKey, autoFiscalYear,
  onUpdateQuota, requests, procurementSettings,
  onSaveProcurementSettings, onCloseYear, onToggleCloseYear,
}) => {
  const [openYear, setOpenYear] = useState(currentYearKey || '');
  const [extraYears, setExtraYears] = useState([]);
  const [modal, setModal] = useState(null);       // { year, deptId, amount, editing }
  const [drafts, setDrafts] = useState({});      // ร่างเวลาเปิด-ปิดที่ยังไม่กดบันทึก { ปี: {openAt, closeAt} }
  const [startDraft, setStartDraft] = useState(null); // ร่างเดือนเริ่มปีงบ (ค่ากลาง) ที่ยังไม่กดบันทึก
  const [namingDraft, setNamingDraft] = useState(null); // ร่างวิธีตั้งชื่อปีงบ ('start' | 'end') ที่ยังไม่กดบันทึก
  const [firstDraft, setFirstDraft] = useState(null);   // ร่างปีงบแรกของระบบ ('' = ไม่กำหนด) ที่ยังไม่กดบันทึก
  const [, setTick] = useState(0);                // รีเรนเดอร์ทุกนาที ให้ป้ายสถานะตามเวลาทัน
  React.useEffect(() => { const id = setInterval(() => setTick(t => t + 1), 60000); return () => clearInterval(id); }, []);

  const years = useMemo(() => {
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
    extraYears.forEach(y => set.add(y));
    const fy = procurementSettings?.global?.firstYear;
    const firstN = (fy !== undefined && fy !== null && fy !== '') ? Number(fy) : null;
    return Array.from(set).filter(Boolean).filter(y => !firstN || Number(y) >= firstN).sort((a, b) => b.localeCompare(a));
  }, [currentYearKey, autoFiscalYear, procurementSettings, yearlyQuotas, extraYears]);

  const deptList = Object.entries(departments || {});
  const quotaOf = (y, deptId) => yearlyQuotas?.[`${deptId}_${y}`]?.quota || 0;

  // ข้อมูลสรุปของปีหนึ่ง ๆ
  const infoOf = (y) => {
    const ys = procurementSettings?.[y] || {};
    const phases = ys.phases || {};
    const closed = isYearClosed(ys);
    const fsm = getFiscalStartMonth(procurementSettings, y);
    const reqOpen = isRequisitionOpen(ys);
    const budgetLocked = !isBudgetingOpen(ys);
    const budget = deptList.reduce((sum, [id]) => sum + quotaOf(y, id), 0);
    const spent = sumRequests(requests, { yearKey: y, fsm });
    const planned = deptList.filter(([id]) => quotaOf(y, id) > 0).length;
    return { ys, phases, closed, fsm, reqOpen, budgetLocked, budget, spent, planned };
  };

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
    const hasSched = hasYearSchedule(procurementSettings?.[year]);
    const schedNote = hasSched
      ? (lang === 'th' ? '\n\nหมายเหตุ: ปีนี้ตั้งเวลาอัตโนมัติไว้ — การกดสวิตช์จะบังคับสถานะนี้ทันที ไม่ทำตามเวลาที่ตั้ง จนกว่าจะกด "คืน auto"' : '')
      : '';
    const msg = (shouldClose
      ? (lang === 'th'
          ? `ยืนยันปิดรอบปี ${year}?\n\nการปิดรอบจะล็อกการตั้งงบและการเบิกของปี ${year} (ข้อมูลทั้งหมดยังอยู่ครบ เปิดกลับได้ตลอด)`
          : `Close fiscal year ${year}? Budgeting and requisitions will be locked.`)
      : (lang === 'th'
          ? `ยืนยันเปิดปีงบ ${year} อีกครั้ง?\n\nระบบจะปลดล็อกให้ตั้งงบและเบิกของปีนี้ได้ตามปกติ`
          : `Reopen fiscal year ${year}?`)) + schedNote;
    if (window.confirm(msg)) {
      if (onToggleCloseYear) onToggleCloseYear(year, shouldClose);
      else if (onCloseYear && shouldClose) onCloseYear(year);
    }
  };

  // ── ค่ากลางของปีงบ: เดือนเริ่ม + วิธีตั้งชื่อ + ปีงบแรก — ค่าเดียวใช้ทุกปี → ปีงบต่อกันพอดี ไม่ทับซ้อน ไม่มีช่องว่าง ──
  const globalFsm = getFiscalStartMonth(procurementSettings, currentYearKey);
  const globalIsSet = procurementSettings?.global?.fiscalStartMonth !== undefined && procurementSettings?.global?.fiscalStartMonth !== null;
  const globalNaming = procurementSettings?.global?.yearNaming === 'start' ? 'start' : 'end';
  const namingIsSet = !!procurementSettings?.global?.yearNaming;
  const rawFirst = procurementSettings?.global?.firstYear;
  const savedFirst = (rawFirst !== undefined && rawFirst !== null && rawFirst !== '') ? Number(rawFirst) : null;
  const draftFsm = startDraft === null ? globalFsm : Number(startDraft);
  const draftNaming = namingDraft === null ? globalNaming : namingDraft;
  const draftFirst = firstDraft === null ? (savedFirst ? String(savedFirst) : '') : firstDraft;
  const draftFirstN = draftFirst ? Number(draftFirst) : null;
  const startDirty = draftFsm !== globalFsm || draftNaming !== globalNaming || draftFirst !== (savedFirst ? String(savedFirst) : '')
    || ((startDraft !== null || namingDraft !== null) && !(globalIsSet && namingIsSet));
  // ปีที่ให้เลือกเป็นปีงบแรก: ปีที่มีข้อมูล/ตั้งค่า + ปีใกล้ปีปัจจุบัน
  const firstCandidates = (() => {
    const set = new Set();
    const cy = Number(currentYearKey);
    for (let d = -3; d <= 1; d++) set.add(String(cy + d));
    Object.keys(procurementSettings || {}).forEach(k => { if (/^\d{4}$/.test(k)) set.add(k); });
    Object.keys(yearlyQuotas || {}).forEach(k => { const y = k.split('_')[1]; if (y && /^\d{4}$/.test(y)) set.add(y); });
    if (savedFirst) set.add(String(savedFirst));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  })();
  // งบที่เคยตั้งไว้ในปีก่อนปีงบแรก (จะไม่ถูกนับแล้ว เพราะข้อมูลก่อนหน้ารวมเข้าปีงบแรก)
  const orphanQuotaYears = draftFirstN
    ? Array.from(new Set(Object.keys(yearlyQuotas || {}).map(k => k.split('_')[1]).filter(y => /^\d{4}$/.test(y || '') && Number(y) < draftFirstN && Object.entries(yearlyQuotas).some(([kk, v]) => kk.endsWith('_' + y) && (v.quota || 0) > 0)))).sort()
    : [];
  // ค่าเดิมรายปีที่ไม่ตรงกัน (ก่อนมีค่ากลาง) — บอกให้รู้ว่ากดบันทึกแล้วปีไหนจะเปลี่ยน
  const legacyMismatch = globalIsSet ? [] : years
    .map(y => [y, procurementSettings?.[y]?.fiscalStartMonth])
    .filter(([, v]) => v !== undefined && v !== null && Number(v) !== globalFsm);
  const rangeText = (y, fsmV, namingV, firstV) => {
    const r = fiscalYearRange(y, fsmV, namingV, firstV);
    return `${r.fromPast ? (lang === 'th' ? 'ตั้งแต่อดีต' : 'from the beginning') : `${FY_MONTHS[r.startMonth]} ${r.startBE}`} – ${FY_MONTHS[r.endMonth]} ${r.endBE}`;
  };
  const saveStartMonth = () => {
    const lines = (draftFirstN ? [draftFirstN, draftFirstN + 1] : [Number(currentYearKey)])
      .map(y => `   ปีงบ ${y} = ${rangeText(y, draftFsm, draftNaming, draftFirstN)}`).join('\n');
    const ok = window.confirm(lang === 'th'
      ? `ตั้งค่าให้ทุกปี?\n\n• ปีงบเริ่มเดือน ${FY_MONTHS[draftFsm]} · ตั้งชื่อตามปีที่${draftNaming === 'start' ? 'เริ่ม' : 'สิ้นสุด'}\n${lines}\n\nใบเบิกและใบขายจะถูกจัดเข้าปีงบตามวันที่ใหม่ทันที ตัวเลขงบของทุกปีอาจเปลี่ยน (ข้อมูลไม่หาย เปลี่ยนกลับได้)`
      : `Apply to all years?`);
    if (!ok) return;
    onSaveProcurementSettings({ fiscalStartMonth: draftFsm, yearNaming: draftNaming, firstYear: draftFirstN, yearKey: 'global' });
    setStartDraft(null); setNamingDraft(null); setFirstDraft(null);
  };

  const fmtDate = (d) => d ? new Date(d).toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-US', { day: 'numeric', month: 'short' }) : '—';

  const submitModal = (e) => {
    e.preventDefault();
    if (!modal?.deptId || modal.amount === '' || modal.amount == null) return;
    onUpdateQuota(modal.deptId, modal.amount, modal.year);
    setModal(null);
  };

  return (
    <div className="bg-white border border-slate-100 rounded-[24px] p-5 sm:p-6 shadow-sm">
      <div className="flex items-center justify-between gap-4 mb-5 flex-wrap">
        <div className="flex items-center gap-3">
          <Workflow size={20} className="text-[#f56522]" />
          <div>
            <h3 className="text-[18px] font-black text-slate-900">{lang === 'th' ? 'ปีงบประมาณ' : 'Fiscal years'}</h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {lang === 'th' ? 'เปิด-ปิดรอบปี · ตั้งงบรายแผนก · กำหนดช่วงเวลา — ใบเบิกนับเข้าปีงบตามวันที่ของใบ' : 'Open/close each year, set department budgets and windows'}
            </p>
          </div>
        </div>
        <button onClick={addYear}
          className="flex items-center gap-1.5 px-4 py-2.5 rounded-[12px] bg-[#f56522] text-white text-[12px] font-black active:scale-95 transition-all shadow-sm">
          <Plus size={14} /> {lang === 'th' ? 'เพิ่มปีงบ' : 'Add year'}
        </button>
      </div>

      {/* ค่ากลางของปีงบ: เดือนเริ่ม · วิธีตั้งชื่อ · ปีงบแรก (ใช้ทุกปี) */}
      {(() => {
        const previewYears = draftFirstN ? [draftFirstN, draftFirstN + 1] : [Number(currentYearKey)];
        return (
          <div className="mb-4 bg-slate-50 border border-slate-200 rounded-[18px] p-4 space-y-3">
            <div className="flex items-center gap-3 flex-wrap">
              <span className="text-[12px] font-black text-slate-700">📅 {lang === 'th' ? 'ปีงบประมาณเริ่มเดือน' : 'Fiscal year starts in'}</span>
              <select value={draftFsm} onChange={e => setStartDraft(e.target.value)}
                className="text-[12px] font-black border border-slate-300 rounded-[10px] px-3 py-1.5 outline-none focus:border-[#f56522] bg-white cursor-pointer">
                {FY_MONTHS.map((m, i) => <option key={i} value={i}>{m}</option>)}
              </select>
              <span className="text-[12px] font-black text-slate-700">{lang === 'th' ? 'ตั้งชื่อตาม' : 'named by'}</span>
              <select value={draftNaming} onChange={e => setNamingDraft(e.target.value)}
                className="text-[12px] font-black border border-slate-300 rounded-[10px] px-3 py-1.5 outline-none focus:border-[#f56522] bg-white cursor-pointer">
                <option value="start">{lang === 'th' ? 'ปีที่เริ่ม' : 'start year'}</option>
                <option value="end">{lang === 'th' ? 'ปีที่สิ้นสุด (ปีงบราชการ)' : 'end year'}</option>
              </select>
            </div>
            <div className="flex items-center gap-3 flex-wrap">
              <span className="text-[12px] font-black text-slate-700">🏁 {lang === 'th' ? 'ปีงบแรกของระบบ' : 'First fiscal year'}</span>
              <select value={draftFirst} onChange={e => setFirstDraft(e.target.value)}
                className="text-[12px] font-black border border-slate-300 rounded-[10px] px-3 py-1.5 outline-none focus:border-[#f56522] bg-white cursor-pointer">
                <option value="">{lang === 'th' ? 'ไม่กำหนด (ตามวันที่ล้วน ๆ)' : 'not set'}</option>
                {firstCandidates.map(y => <option key={y} value={y}>{y}</option>)}
              </select>
              <span className="text-[11px] text-slate-400">{lang === 'th' ? 'ข้อมูลทุกใบที่ลงวันที่ก่อนหน้านั้น รวมเป็นปีงบแรกทั้งหมด' : 'Everything dated earlier counts in this year'}</span>
              {startDirty && (
                <>
                  <button onClick={saveStartMonth}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-[10px] bg-[#f56522] text-white text-[12px] font-black active:scale-95 transition-all shadow-sm">
                    <Save size={13} /> {lang === 'th' ? 'บันทึก' : 'Save'}
                  </button>
                  <button onClick={() => { setStartDraft(null); setNamingDraft(null); setFirstDraft(null); }} className="px-3 py-1.5 rounded-[10px] bg-white border border-slate-200 text-slate-500 text-[12px] font-bold">
                    {lang === 'th' ? 'ยกเลิก' : 'Cancel'}
                  </button>
                </>
              )}
            </div>
            <div className="space-y-0.5">
              {previewYears.map(y => (
                <p key={y} className="text-[12px] font-black text-slate-700">
                  {lang === 'th' ? 'ปีงบ' : 'FY'} {y} = <span className="text-[#f56522]">{rangeText(y, draftFsm, draftNaming, draftFirstN)}</span>
                </p>
              ))}
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {lang === 'th'
                ? `ปีงบต่อกันพอดี ไม่ทับซ้อน · ใบเบิกและใบขายนับเข้าปีงบตามวันที่ของใบ · ปีงบจบสิ้นเดือน ${FY_MONTHS[fiscalYearRange(previewYears[0], draftFsm, draftNaming, draftFirstN).endMonth]} · ระบบใช้งาน "ปีงบที่เปิด" (เปิด-ปิดที่แถวปีด้านล่าง)`
                : 'Years chain without overlap.'}
            </p>
            {(!globalIsSet || !namingIsSet) && !startDirty && (
              <p className="text-[11px] font-semibold text-slate-400">
                {lang === 'th'
                  ? `ยังไม่ได้บันทึกค่ากลางครบ — ตอนนี้ใช้ ${globalIsSet ? '' : 'ค่าเดิมรายปี/ต.ค. และ '}ตั้งชื่อตามปีที่สิ้นสุด (แบบปีงบราชการ) ถ้าปีงบของคุณตั้งชื่อตามปีที่เริ่ม ให้เลือก "ปีที่เริ่ม" แล้วกดบันทึก`
                  : 'Not saved yet'}
              </p>
            )}
            {orphanQuotaYears.length > 0 && (
              <p className="text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200 rounded-[10px] px-3 py-2">
                ⚠ {lang === 'th' ? `มีงบที่เคยตั้งไว้ในปี ${orphanQuotaYears.join(', ')} ซึ่งอยู่ก่อนปีงบแรก — ข้อมูลช่วงนั้นถูกรวมเข้าปี ${draftFirstN} แล้ว งบปีเก่านี้จะไม่ถูกใช้ (ยังไม่ถูกลบ)` : 'Budgets before the first year are ignored'}
              </p>
            )}
            {legacyMismatch.length > 0 && (
              <p className="text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200 rounded-[10px] px-3 py-2">
                ⚠ {lang === 'th' ? 'บางปีเคยตั้งเดือนเริ่มต้นไม่เหมือนกัน: ' : 'Years with a different start month: '}
                {legacyMismatch.map(([y, v]) => `${y} = ${FY_MONTHS[Number(v)]}`).join(' · ')}
                {lang === 'th' ? ' — กดบันทึกเพื่อใช้ค่าเดียวกันทุกปี' : ''}
              </p>
            )}
          </div>
        );
      })()}

      <div className="space-y-3">
        {years.map(year => {
          const info = infoOf(year);
          const { ys, phases, closed, fsm, reqOpen, budgetLocked, budget, spent, planned } = info;
          const isMain = year === currentYearKey;
          const isOpenRow = openYear === year;
          const fr = fiscalYearRange(year, fsm, globalNaming, savedFirst);

          return (
            <div key={year} className={`rounded-[18px] border transition-all ${closed ? 'border-slate-200 bg-slate-50/60' : 'border-emerald-200 bg-emerald-50/30'}`}>
              {/* แถวปี */}
              <div className="flex items-center gap-3 p-4 flex-wrap">
                <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${closed ? 'bg-slate-300' : 'bg-emerald-500'}`} />
                <button onClick={() => setOpenYear(isOpenRow ? '' : year)} className="flex-1 min-w-[180px] text-left">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[17px] font-black text-slate-900">{lang === 'th' ? 'ปีงบ' : 'FY'} {year}</span>
                    {isMain && <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-[#f56522] text-white">⭐ {lang === 'th' ? 'ใช้งานอยู่' : 'In use'}</span>}
                    <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${closed ? 'bg-slate-200 text-slate-500' : 'bg-emerald-100 text-emerald-700'}`}>
                      {closed ? (lang === 'th' ? '🔒 ปิดรอบแล้ว' : 'Closed') : (lang === 'th' ? '🟢 เปิดใช้งาน' : 'Open')}
                    </span>
                    {ys.yearOverride ? (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-600">● {lang === 'th' ? (ys.yearOverride === 'open' ? 'บังคับเปิด' : 'บังคับปิด') : 'forced'}</span>
                    ) : hasYearSchedule(ys) ? (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-blue-600">⏱ {lang === 'th' ? 'ตามเวลาที่ตั้ง' : 'scheduled'}</span>
                    ) : null}
                    {!closed && (
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border ${reqOpen ? 'text-emerald-600 border-emerald-200' : 'text-slate-400 border-slate-200'}`}>
                        {lang === 'th' ? (reqOpen ? 'รับใบเบิกอยู่' : 'ปิดรับใบเบิก') : (reqOpen ? 'Requisition open' : 'Requisition closed')}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] font-semibold text-slate-400 mt-1">
                    {fr.fromPast ? (lang === 'th' ? 'ตั้งแต่อดีต' : 'from the beginning') : `${FY_MONTHS[fr.startMonth]} ${fr.startBE}`} – {FY_MONTHS[fr.endMonth]} {fr.endBE} · {lang === 'th' ? 'งบ' : 'Budget'} ฿{budget.toLocaleString()} · {lang === 'th' ? 'ใช้ไป' : 'spent'} ฿{spent.toLocaleString()} · {lang === 'th' ? 'ตั้งงบแล้ว' : 'budgeted'} {planned}/{deptList.length}
                  </p>
                </button>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  <span className="text-[11px] font-bold text-slate-400">{closed ? (lang === 'th' ? 'ปิดรอบ' : 'Closed') : (lang === 'th' ? 'เปิด' : 'Open')}</span>
                  <button onClick={() => confirmToggle(year, !closed)}
                    title={closed ? (lang === 'th' ? 'เปิดปีงบอีกครั้ง' : 'Reopen') : (lang === 'th' ? 'ปิดรอบปี' : 'Close')}
                    className={`w-14 h-8 rounded-full relative transition-all ${closed ? 'bg-slate-300' : 'bg-emerald-500'}`}>
                    <div className={`absolute top-1 w-6 h-6 bg-white rounded-full shadow transition-all ${closed ? 'left-1' : 'left-[26px]'}`} />
                  </button>
                  <button onClick={() => setOpenYear(isOpenRow ? '' : year)} className="p-2 rounded-[10px] text-slate-400 hover:bg-white transition-all">
                    <ChevronDown size={16} className={isOpenRow ? 'rotate-180 transition-transform' : 'transition-transform'} />
                  </button>
                </div>
              </div>

              {isOpenRow && (
                <div className="px-4 pb-4 space-y-4 animate-in fade-in">

                  {/* งบรายแผนก */}
                  <div className="bg-white border border-slate-100 rounded-[16px] overflow-hidden">
                    <div className="px-4 py-3 flex items-center justify-between gap-3 border-b border-slate-50 bg-slate-50/60">
                      <p className="text-[12px] font-black text-slate-700 flex items-center gap-2"><Wallet size={14} className="text-[#f56522]" /> {lang === 'th' ? 'งบรายแผนก' : 'Department budgets'}</p>
                      <button onClick={() => setModal({ year, deptId: '', amount: '', editing: false })} disabled={budgetLocked}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#f56522] disabled:opacity-40 disabled:cursor-not-allowed text-white text-[11px] font-bold active:scale-95 transition-all">
                        <Plus size={13} /> {lang === 'th' ? 'ตั้งงบ' : 'Set budget'}
                      </button>
                    </div>
                    {budgetLocked && (
                      <div className="px-4 py-2.5 flex items-center justify-between gap-3 flex-wrap bg-rose-50 border-b border-rose-100">
                        <p className="text-[11px] font-bold text-rose-600">
                          🔒 {closed
                            ? (lang === 'th' ? `ปีงบ ${year} ปิดรอบอยู่ — เปิดปีงบก่อนจึงแก้งบได้` : 'Year closed')
                            : (lang === 'th' ? 'จัดสรรงบปิดอยู่ — เปิดก่อนจึงแก้งบรายแผนกได้' : 'Budgeting is off')}
                        </p>
                        {/* ปลดล็อกได้จากตรงนี้เลย ไม่ต้องไปหาสวิตช์ */}
                        <button onClick={() => (closed
                            ? confirmToggle(year, false)
                            : savePhase(year, phases, 'budgeting', { manualOverride: true, start: '', end: '' }))}
                          className="shrink-0 px-3 py-1.5 rounded-full bg-white border border-rose-200 hover:bg-rose-100 text-rose-600 text-[11px] font-black active:scale-95 transition-all">
                          {closed ? (lang === 'th' ? 'เปิดปีงบ' : 'Reopen year') : (lang === 'th' ? 'เปิดจัดสรรงบ' : 'Turn on')}
                        </button>
                      </div>
                    )}
                    <div className="divide-y divide-slate-50">
                      {deptList.map(([id, d]) => {
                        const quota = quotaOf(year, id);
                        const dSpent = sumRequests(requests, { dept: id, yearKey: year, fsm });
                        if (quota === 0 && dSpent === 0 && !deptList.length) return null;
                        const pct = quota > 0 ? Math.min(100, (dSpent / quota) * 100) : 0;
                        const isOver = quota > 0 && dSpent > quota;
                        return (
                          <div key={id} className="px-4 py-3 flex items-center gap-4">
                            <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-[12px] shrink-0 ${id === 'pr' ? 'bg-[#f56522] text-white' : 'bg-slate-100 text-[#f56522]'}`}>
                              {(d.name || id).substring(0, 2)}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex justify-between items-center gap-2 mb-1">
                                <span className="text-[13px] font-bold text-slate-700 truncate">{d.name || id}</span>
                                {quota > 0 ? (
                                  <span className="text-[12px] font-mono shrink-0">
                                    <span className={`font-black ${isOver ? 'text-rose-500' : 'text-[#f56522]'}`}>฿{dSpent.toLocaleString()}</span>
                                    <span className="text-slate-300"> / </span>
                                    <span className="text-slate-500">฿{quota.toLocaleString()}</span>
                                  </span>
                                ) : (
                                  <span className="text-[11px] font-bold text-slate-300 shrink-0">{lang === 'th' ? 'ยังไม่ตั้งงบ' : 'no budget'}{dSpent > 0 ? ` · ใช้ไป ฿${dSpent.toLocaleString()}` : ''}</span>
                                )}
                              </div>
                              {quota > 0 && (
                                <>
                                  <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                    <div className={`h-full rounded-full ${isOver ? 'bg-rose-500' : pct >= 80 ? 'bg-amber-500' : 'bg-emerald-500'}`} style={{ width: `${pct}%` }} />
                                  </div>
                                  {isOver && <p className="text-[10px] font-black text-rose-500 mt-0.5">{lang === 'th' ? 'เกินงบ' : 'Over'} ฿{(dSpent - quota).toLocaleString()}</p>}
                                </>
                              )}
                            </div>
                            <button onClick={() => setModal({ year, deptId: id, amount: quota > 0 ? String(quota) : '', editing: quota > 0 })} disabled={budgetLocked}
                              title={quota > 0 ? (lang === 'th' ? 'แก้ไขงบ' : 'Edit') : (lang === 'th' ? 'ตั้งงบ' : 'Set')}
                              className="shrink-0 p-2 bg-white border border-slate-200 rounded-lg text-slate-300 hover:text-[#f56522] hover:border-orange-200 transition-all disabled:opacity-30 disabled:cursor-not-allowed">
                              {quota > 0 ? <Pencil size={14} /> : <Plus size={14} />}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* เวลาเปิด-ปิดปีงบอัตโนมัติ (ต้องกดบันทึก) */}
                  {(() => {
                    const sc = ys.schedule || {};
                    const d = drafts[year] || { openAt: sc.openAt || '', closeAt: sc.closeAt || '' };
                    const dirty = (d.openAt || '') !== (sc.openAt || '') || (d.closeAt || '') !== (sc.closeAt || '');
                    const invalid = !!(d.openAt && d.closeAt && new Date(d.openAt) >= new Date(d.closeAt));
                    const hasSched = hasYearSchedule(ys);
                    const setD = (patch) => setDrafts(prev => ({ ...prev, [year]: { ...d, ...patch } }));
                    // เติมเวลาตามช่วงเดือนของปีงบ (ต้นเดือนเริ่ม 00:00 → สิ้นเดือนสุดท้าย 23:59) — ปีติดกันจึงต่อกันพอดี
                    const pad2 = (n) => String(n).padStart(2, '0');
                    const fillFromFiscal = () => {
                      const startCE = fr.startBE - 543, endCE = fr.endBE - 543;
                      const last = new Date(endCE, fr.endMonth + 1, 0).getDate();
                      setD({ openAt: fr.fromPast ? '' : `${startCE}-${pad2(fr.startMonth + 1)}-01T00:00`, closeAt: `${endCE}-${pad2(fr.endMonth + 1)}-${pad2(last)}T23:59` });
                    };
                    // ช่วงเวลาที่ทับซ้อนกับปีอื่นที่ตั้งเวลาไว้ (เตือนเฉย ๆ ไม่ห้าม — เผื่อซ้อนช่วงส่งต่อปีโดยตั้งใจ)
                    const ms = (v, dflt) => (v ? new Date(v).getTime() : dflt);
                    const myO = ms(d.openAt, -Infinity), myC = ms(d.closeAt, Infinity);
                    const overlaps = (!invalid && (d.openAt || d.closeAt)) ? years.filter(y2 => {
                      if (y2 === year) return false;
                      const o = procurementSettings?.[y2]?.schedule;
                      if (!(o && (o.openAt || o.closeAt))) return false;
                      return myO < ms(o.closeAt, Infinity) && ms(o.openAt, -Infinity) < myC;
                    }) : [];
                    const dropDraft = () => setDrafts(prev => { const n = { ...prev }; delete n[year]; return n; });
                    const inputCls = 'w-full text-[12px] font-semibold border border-slate-200 rounded-[10px] px-3 py-2 bg-white outline-none focus:border-[#f56522]';
                    return (
                      <div className="bg-white border border-slate-200 rounded-[16px] p-4 space-y-3">
                        <div>
                          <p className="text-[12px] font-black text-slate-700">⏱ {lang === 'th' ? 'เวลาเปิด-ปิดปีงบอัตโนมัติ' : 'Automatic open/close time'}</p>
                          <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                            {lang === 'th'
                              ? 'ตั้งเวลาให้ปีงบเปิดและปิดเอง กรอกแล้วกด "บันทึกเวลา" · เว้นช่องไหนว่าง = ไม่จำกัดฝั่งนั้น · สวิตช์ด้านบนใช้บังคับเปิด/ปิดทันที'
                              : 'Set when this year opens and closes. Press Save to apply.'}
                          </p>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[11px] font-bold text-slate-500 mb-1">{lang === 'th' ? 'เปิดตั้งแต่' : 'Opens at'}</label>
                            <input type="datetime-local" value={d.openAt || ''} onChange={e => setD({ openAt: e.target.value })} className={inputCls} />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-slate-500 mb-1">{lang === 'th' ? 'ปิดเมื่อ' : 'Closes at'}</label>
                            <input type="datetime-local" value={d.closeAt || ''} onChange={e => setD({ closeAt: e.target.value })} className={inputCls} />
                          </div>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap text-[11px]">
                          {ys.yearOverride ? (
                            <>
                              <span className="font-bold text-amber-600 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full">
                                ● {lang === 'th' ? `บังคับ${ys.yearOverride === 'open' ? 'เปิด' : 'ปิด'}อยู่ (ยังไม่ทำตามเวลาที่ตั้ง)` : 'forced'}
                              </span>
                              {hasSched && (
                                <button onClick={() => onSaveProcurementSettings({ yearOverride: null, yearKey: year })}
                                  className="font-bold text-[#f56522] bg-orange-50 hover:bg-orange-100 border border-orange-200 px-2.5 py-1 rounded-full">
                                  {lang === 'th' ? 'คืน auto (ทำตามเวลา)' : 'Back to schedule'}
                                </button>
                              )}
                            </>
                          ) : hasSched ? (
                            <span className="font-bold text-blue-600 bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-full">
                              ⏱ {lang === 'th' ? `ทำงานตามเวลาที่ตั้ง · ตอนนี้${closed ? 'ปิด' : 'เปิด'}` : 'scheduled'}
                            </span>
                          ) : (
                            <span className="font-semibold text-slate-400 bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-full">
                              {lang === 'th' ? 'ยังไม่ได้ตั้งเวลา' : 'no schedule'}
                            </span>
                          )}
                        </div>
                        {invalid && <p className="text-[11px] font-bold text-rose-500">{lang === 'th' ? 'เวลาปิดต้องหลังเวลาเปิด' : 'Close time must be after open time'}</p>}
                        {overlaps.length > 0 && (
                          <p className="text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200 rounded-[10px] px-3 py-2">
                            ⚠ {lang === 'th' ? `ช่วงเวลานี้ทับซ้อนกับปีงบ ${overlaps.join(', ')} — ซ้อนกันได้ถ้าตั้งใจเผื่อช่วงส่งต่อปี แต่ปกติควรต่อกันพอดี` : `Overlaps with FY ${overlaps.join(', ')}`}
                          </p>
                        )}

                        <div className="flex gap-2 flex-wrap pt-1">
                          <button disabled={!dirty || invalid}
                            onClick={() => {
                              const next = (d.openAt || d.closeAt) ? { openAt: d.openAt || '', closeAt: d.closeAt || '' } : null;
                              // บันทึกเวลา = ให้ปีนี้กลับมาทำตามเวลา (ล้างการบังคับที่ค้างอยู่)
                              onSaveProcurementSettings({ schedule: next, yearOverride: null, yearKey: year });
                              dropDraft();
                            }}
                            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-[12px] bg-[#f56522] disabled:opacity-40 disabled:cursor-not-allowed text-white text-[12px] font-black active:scale-95 transition-all shadow-sm">
                            <Save size={14} /> {lang === 'th' ? 'บันทึกเวลา' : 'Save'}
                          </button>
                          {dirty && (
                            <button onClick={dropDraft}
                              className="px-4 py-2.5 rounded-[12px] bg-slate-100 hover:bg-slate-200 text-slate-600 text-[12px] font-bold">
                              {lang === 'th' ? 'ยกเลิกการแก้' : 'Discard'}
                            </button>
                          )}
                          <button onClick={fillFromFiscal}
                            className="px-4 py-2.5 rounded-[12px] bg-slate-100 hover:bg-slate-200 text-slate-600 text-[12px] font-bold">
                            {lang === 'th' ? `ตั้งตามช่วงปีงบ (${fr.fromPast ? 'ตั้งแต่อดีต' : `${FY_MONTHS[fr.startMonth]} ${fr.startBE}`} – ${FY_MONTHS[fr.endMonth]} ${fr.endBE})` : 'Fill from fiscal range'}
                          </button>
                          {hasSched && !dirty && (
                            <button onClick={() => { if (window.confirm(lang === 'th' ? `ล้างเวลาเปิด-ปิดของปี ${year}?\n\nปีนี้จะไม่ทำตามเวลาอีก (ใช้สถานะที่กดสวิตช์ไว้ล่าสุด)` : 'Clear schedule?')) onSaveProcurementSettings({ schedule: null, yearKey: year }); }}
                              className="px-4 py-2.5 rounded-[12px] text-rose-500 bg-rose-50 hover:bg-rose-100 text-[12px] font-bold">
                              {lang === 'th' ? 'ล้างเวลา' : 'Clear'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })()}

                  {/* จัดสรรงบ / เปิดเบิก — สวิตช์เปิด-ปิด มีผลทันที */}
                  {closed ? (
                    <p className="text-[12px] font-bold text-slate-400 bg-white border border-slate-200 rounded-[14px] px-4 py-4 text-center">
                      {lang === 'th' ? 'ปีนี้ปิดรอบอยู่ · เปิดปีงบก่อนจึงแก้งบและเปิด-ปิดการเบิกได้' : 'Closed. Reopen the year first.'}
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest px-1">{lang === 'th' ? 'สวิตช์ส่วนย่อย (มีผลทันที)' : 'Switches (instant)'}</p>
                      {FY_PHASES.map(p => {
                        const po = phases[p.key] || {};
                        const open = hasPhaseSetting(po) ? isPhaseOpen(po) : true;
                        const legacyDates = po.manualOverride == null && (po.start || po.end);
                        return (
                          <div key={p.key} className={`rounded-[14px] border p-3.5 bg-white ${open ? 'border-emerald-200' : 'border-slate-200'}`}>
                            <div className="flex items-center gap-3">
                              <div className={`w-9 h-9 rounded-[10px] flex items-center justify-center shrink-0 ${open ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-400'}`}>
                                {React.createElement(p.icon, { size: 17 })}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-[13px] font-black text-slate-800">{p.label} <span className={`ml-1 text-[11px] font-bold ${open ? 'text-emerald-600' : 'text-slate-400'}`}>{open ? (lang === 'th' ? 'เปิดอยู่' : 'on') : (lang === 'th' ? 'ปิดอยู่' : 'off')}</span></p>
                                <p className="text-[10px] text-slate-400 leading-tight mt-0.5">{p.desc}</p>
                              </div>
                              <button onClick={() => savePhase(year, phases, p.key, { manualOverride: !open, start: '', end: '' })}
                                title={open ? (lang === 'th' ? 'ปิดทันที' : 'Turn off') : (lang === 'th' ? 'เปิดทันที' : 'Turn on')}
                                className={`w-11 h-6 rounded-full relative transition-all shrink-0 ${open ? 'bg-emerald-500' : 'bg-slate-300'}`}>
                                <div className={`absolute top-0.5 w-5 h-5 bg-white rounded-full transition-all ${open ? 'left-[22px]' : 'left-0.5'}`} />
                              </button>
                            </div>
                            {legacyDates && (
                              <div className="mt-2.5 flex items-center gap-2 flex-wrap text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 rounded-[10px] px-3 py-2">
                                <span>⚠ {lang === 'th' ? `ยังมีช่วงวันที่เดิมค้างอยู่ (${fmtDate(po.start)} – ${fmtDate(po.end)}) ที่กำลังคุมสถานะนี้` : 'Old date range still applies'}</span>
                                <button onClick={() => savePhase(year, phases, p.key, { manualOverride: open, start: '', end: '' })}
                                  className="text-[#f56522] bg-white border border-orange-200 hover:bg-orange-50 px-2 py-0.5 rounded-full">
                                  {lang === 'th' ? 'ล้างช่วงวันที่เดิม' : 'Clear'}
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Modal ตั้ง/แก้งบ */}
      {modal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center z-[200] p-0 sm:p-6 animate-in fade-in">
          <div className="bg-white w-full max-w-md shadow-2xl sm:rounded-[28px] rounded-t-[28px] overflow-hidden">
            <div className="flex justify-between items-center px-8 pt-8 pb-0 mb-6">
              <h3 className="text-[18px] font-bold text-slate-800 flex items-center gap-2">
                <Wallet size={20} className="text-[#f56522]" />
                {modal.editing ? (lang === 'th' ? 'แก้ไขงบประมาณ' : 'Edit budget') : (lang === 'th' ? 'ตั้งงบประมาณ' : 'Set budget')} · {lang === 'th' ? 'ปี' : 'FY'} {modal.year}
              </h3>
              <button onClick={() => setModal(null)} className="p-2 hover:bg-slate-100 rounded-full text-slate-400"><X size={18} /></button>
            </div>
            <form onSubmit={submitModal} className="space-y-5 px-8 pb-8">
              <div className="space-y-2">
                <label className="block text-[12px] font-semibold text-slate-500">{lang === 'th' ? 'แผนก' : 'Department'} <span className="text-rose-400">*</span></label>
                <select value={modal.deptId} disabled={modal.editing} required
                  onChange={e => setModal(m => ({ ...m, deptId: e.target.value }))}
                  className="w-full bg-slate-50 border border-slate-200 rounded-[14px] px-4 py-3.5 text-[14px] font-bold text-slate-800 outline-none focus:border-[#f56522] transition-all cursor-pointer appearance-none disabled:opacity-60">
                  <option value="">{lang === 'th' ? '-- เลือกแผนก --' : '-- Select Dept --'}</option>
                  {deptList.map(([id, d]) => {
                    const already = !modal.editing && quotaOf(modal.year, id) > 0;
                    return (
                      <option key={id} value={id} disabled={already}>
                        {d.name}{id === 'pr' ? ' (Admin)' : ''}{already ? ` ✓ ตั้งแล้ว (฿${quotaOf(modal.year, id).toLocaleString()})` : ''}
                      </option>
                    );
                  })}
                </select>
              </div>
              <div className="space-y-2">
                <label className="block text-[12px] font-semibold text-slate-500">{lang === 'th' ? 'งบประมาณ (฿)' : 'Budget (฿)'} <span className="text-rose-400">*</span></label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-mono text-sm">฿</span>
                  <input type="number" min="0" required value={modal.amount} onChange={e => setModal(m => ({ ...m, amount: e.target.value }))} placeholder="0"
                    className="w-full pl-9 pr-4 py-3.5 bg-slate-50 border border-slate-200 rounded-[14px] text-[16px] font-black font-mono text-slate-800 outline-none focus:border-[#f56522] transition-all" />
                </div>
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setModal(null)}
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
// AdminsCard — ผู้ดูแลระบบทั้งหมดในที่เดียว (ชื่อ · บทบาท · สิทธิ์) แก้ไข/ตั้งเพิ่มได้เฉพาะ Super Admin
// ============================================
const AdminsCard = ({ lang, allUsers = [], departments = {}, user, canManage, onEditUser }) => {
  const [pickId, setPickId] = useState('');
  const admins = allUsers
    .filter(isAnyAdmin)
    .sort((a, b) => (b.role === ROLES.SUPER) - (a.role === ROLES.SUPER) || (a.name || '').localeCompare(b.name || '', 'th'));
  const candidates = allUsers
    .filter(u => !isAnyAdmin(u))
    .sort((a, b) => (a.name || '').localeCompare(b.name || '', 'th'));
  const permLabel = (id) => {
    const p = PERMISSIONS.find(x => x.id === id);
    return p ? (lang === 'th' ? p.th : p.en) : id;
  };

  return (
    <div className="bg-white border border-slate-100 rounded-[24px] shadow-sm overflow-hidden">
      <div className="px-5 sm:px-6 py-4 flex items-center justify-between gap-3 flex-wrap border-b border-slate-50 bg-slate-50/60">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-[12px] bg-orange-50 flex items-center justify-center"><KeyRound size={18} className="text-[#f56522]" /></div>
          <div>
            <h3 className="text-[15px] font-black text-slate-900">{lang === 'th' ? 'ผู้ดูแลระบบ' : 'Administrators'}</h3>
            <p className="text-[11px] text-slate-400">
              {lang === 'th' ? `${admins.length} คน · Super Admin ทำได้ทุกอย่างและตั้งสิทธิ์ให้ผู้อื่น · Admin ทำได้ตามสิทธิ์ที่ได้รับ` : `${admins.length} admins`}
            </p>
          </div>
        </div>
        {canManage && candidates.length > 0 && (
          <div className="flex items-center gap-2">
            <div className="relative">
              <select value={pickId} onChange={e => setPickId(e.target.value)}
                className="text-[12px] font-bold border border-slate-200 rounded-[10px] pl-3 pr-8 py-2 bg-white outline-none focus:border-[#f56522] appearance-none cursor-pointer max-w-[220px]">
                <option value="">{lang === 'th' ? 'เลือกผู้ใช้ที่จะตั้งเป็นผู้ดูแล...' : 'Pick a user...'}</option>
                {candidates.map(u => (
                  <option key={u.id} value={u.id}>{u.name} · {departments[u.dept]?.name || u.dept}</option>
                ))}
              </select>
              <ChevronDown size={13} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            </div>
            <button disabled={!pickId}
              onClick={() => { const u = candidates.find(x => x.id === pickId); if (u && onEditUser) { onEditUser(u); setPickId(''); } }}
              className="inline-flex items-center gap-1 px-4 py-2 rounded-[10px] bg-[#f56522] disabled:opacity-40 text-white text-[12px] font-black active:scale-95 transition-all">
              <Plus size={13} /> {lang === 'th' ? 'เพิ่ม' : 'Add'}
            </button>
          </div>
        )}
      </div>

      {admins.length === 0 ? (
        <p className="text-[12px] text-slate-300 text-center py-8">{lang === 'th' ? 'ยังไม่มีผู้ดูแลระบบ' : 'No administrators'}</p>
      ) : (
        <div className="divide-y divide-slate-50">
          {admins.map(u => {
            const perms = getPermissions(u);
            const isSuper = u.role === ROLES.SUPER;
            return (
              <div key={u.id} className="px-5 sm:px-6 py-3.5 flex items-center gap-4 flex-wrap">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center text-[12px] font-black uppercase shrink-0 ${isSuper ? 'bg-slate-900 text-white' : 'bg-orange-100 text-orange-700'}`}>
                  {(u.name || 'U').substring(0, 2)}
                </div>
                <div className="flex-1 min-w-[160px]">
                  <p className="text-[13px] font-bold text-slate-800 flex items-center gap-1.5 flex-wrap">
                    {u.name}
                    {u.uid === user?.uid && <span className="text-[9px] text-[#f56522] bg-orange-50 px-1.5 py-0.5 rounded-md font-black">{lang === 'th' ? 'คุณ' : 'You'}</span>}
                  </p>
                  <p className="text-[11px] text-slate-400 font-mono truncate">{u.email || (lang === 'th' ? 'ยังไม่เคย login' : 'never logged in')}</p>
                  <p className="text-[10px] text-slate-400">{departments[u.dept]?.name || u.dept}</p>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap sm:max-w-[320px]">
                  <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${isSuper ? 'bg-slate-900 text-white' : 'bg-blue-50 text-blue-600'}`}>{roleLabel(u, lang)}</span>
                  {isSuper
                    ? <span className="text-[10px] font-bold text-slate-400">{lang === 'th' ? 'ทุกสิทธิ์' : 'all permissions'}</span>
                    : perms.map(pid => <span key={pid} className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">{permLabel(pid)}</span>)}
                </div>
                {canManage && (
                  <button onClick={() => onEditUser && onEditUser(u)}
                    title={lang === 'th' ? 'แก้ไขสิทธิ์' : 'Edit'}
                    className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-[10px] bg-white border border-slate-200 text-slate-500 hover:text-blue-600 hover:border-blue-200 text-[11px] font-bold transition-all">
                    <Pencil size={12} /> {lang === 'th' ? 'แก้สิทธิ์' : 'Edit'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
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
  departments, allUsers, yearlyQuotas,
  currentYearKey, autoFiscalYear,
  user, userData,
  settingsTab, setSettingsTab,
  onUpdateQuota, onCreateUser, onDeleteUser, onEditUser, onAddGmail,
  onAddDept, onEditDept, onDeleteDept,
  requests, products, sales, budgetHistory, archivedProducts, appSettings, onSaveSettings,
  procurementSettings, onSaveProcurementSettings, onCloseYear, onToggleCloseYear,
}) => {
  const [openDepts, setOpenDepts] = useState(() => new Set(Object.keys(departments)));
  // แท็บ: fiscal | users | general | audit — ค่าอื่น (เช่นค่าเก่า) ถอยกลับไปปีงบ · ตรวจสอบข้อมูลเฉพาะ Super Admin
  const superAdmin = isSuperAdmin(userData);
  const tab = (['fiscal', 'users', 'general'].includes(settingsTab) || (settingsTab === 'audit' && superAdmin)) ? settingsTab : 'fiscal';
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
          { id: 'fiscal', icon: <Workflow size={15} />, label: lang === 'th' ? 'ปีงบประมาณ' : 'Fiscal years' },
          { id: 'users', icon: <User2 size={15} />, label: lang === 'th' ? 'ผู้ใช้และแผนก' : 'Users & Depts' },
          { id: 'general', icon: <Settings size={15} />, label: lang === 'th' ? 'ทั่วไป' : 'General' },
          ...(superAdmin ? [{ id: 'audit', icon: <ClipboardCheck size={15} />, label: lang === 'th' ? 'ตรวจสอบข้อมูล' : 'Data Check' }] : []),
        ].map(tb => (
          <button key={tb.id} onClick={() => setSettingsTab(tb.id)}
            className={`px-4 py-3 rounded-[14px] font-bold text-[12px] transition-all flex items-center gap-2
              ${tab === tb.id ? 'bg-slate-900 text-white shadow-md' : 'bg-white text-slate-400 border border-slate-200'}`}>
            {tb.icon} {tb.label}
          </button>
        ))}
      </div>

      {/* ===== TAB: ปีงบประมาณ ===== */}
      {tab === 'fiscal' && (
        <div className="space-y-6 animate-in fade-in">
          <FiscalYearsTab
            lang={lang}
            departments={departments}
            yearlyQuotas={yearlyQuotas}
            currentYearKey={currentYearKey}
            autoFiscalYear={autoFiscalYear}
            onUpdateQuota={onUpdateQuota}
            requests={requests}
            procurementSettings={procurementSettings}
            onSaveProcurementSettings={onSaveProcurementSettings}
            onCloseYear={onCloseYear}
            onToggleCloseYear={onToggleCloseYear}
          />
        </div>
      )}

      {/* ===== TAB: ตรวจสอบความถูกต้องของข้อมูล (Super Admin) ===== */}
      {tab === 'audit' && (
        <DataAuditTab lang={lang} products={products} requests={requests}
          sales={sales} budgetHistory={budgetHistory} archivedProducts={archivedProducts} />
      )}

      {/* ===== TAB: ผู้ใช้และแผนก / ทั่วไป ===== */}
      {(tab === 'users' || tab === 'general') && (
      <div className="space-y-6 animate-in fade-in">

      {/* ---- ADMINS ---- */}
      {tab === 'users' && (
        <AdminsCard lang={lang} allUsers={allUsers} departments={departments} user={user}
          canManage={superAdmin} onEditUser={onEditUser} />
      )}

      {/* ---- USERS ---- */}
      {tab === 'users' && (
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
      {tab === 'users' && (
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
      {tab === 'general' && (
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