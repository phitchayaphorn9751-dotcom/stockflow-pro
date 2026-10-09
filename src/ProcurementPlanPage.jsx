import React, { useState, useEffect, useMemo } from 'react';
import { Save, Lock, Unlock, Calendar, ChevronDown } from 'lucide-react';
import { DEFAULT_FISCAL_START_MONTH, getFiscalYear, isInFiscalYear, SPENT_STATUSES } from './utils';

const MONTHS_TH_ALL = ['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];
// fiscal index 0 = เดือนเริ่มต้น (fiscalStartMonth)
const getFiscalMonths = (fsm) => Array.from({length:12}, (_,i) => MONTHS_TH_ALL[(fsm + i) % 12]);
const fiscalToCalMonth = (fi, fsm) => (fsm + fi) % 12;
const calToFiscalMonth = (cm, fsm) => (cm - fsm + 12) % 12;

const ProcurementPlanPage = ({
  products, requests, userData, departments, yearlyQuotas,
  isAdmin, lang, currentYearKey,
  db, APP_ID, firestoreDoc, setDoc, getDoc, updateDoc, collection,
  serverTimestamp, onSnapshot, showToast, fiscalStartMonth,
}) => {
  const currentYear  = new Date().getFullYear()+543;

  const [planData,      setPlanData]      = useState({});
  const [settings,      setSettings]      = useState({});
  const [loading,       setLoading]       = useState(true);
  const [saving,        setSaving]        = useState(false);
  const [editDeadline,  setEditDeadline]  = useState(false);
  const [planDLInput,   setPlanDLInput]   = useState('');
  const [selectedYear,  setSelectedYear]  = useState(String(currentYearKey || currentYear));

  // fsm จาก settings ที่โหลดมา — ถ้ายังไม่ตั้ง ใช้ค่ากลางของระบบ (เดิมฮาร์ดโค้ด 5 ไม่ตรงกับที่อื่น)
  // เดือนเริ่มปีงบเป็นค่ากลางทั้งระบบ (ส่งมาจาก App) — ค่าในเอกสารรายปีใช้เป็นข้อมูลเก่าสำรองเท่านั้น
  const fsm          = (fiscalStartMonth !== undefined && fiscalStartMonth !== null)
    ? Number(fiscalStartMonth)
    : (settings?.fiscalStartMonth === undefined || settings?.fiscalStartMonth === null)
      ? DEFAULT_FISCAL_START_MONTH
      : Number(settings.fiscalStartMonth);
  const MONTHS_TH    = getFiscalMonths(fsm);
  const fiscalYear   = getFiscalYear(new Date(), fsm);
  const currentMonth = calToFiscalMonth(new Date().getMonth(), fsm); // fiscal index

  const deptId     = userData?.dept;
  const planDocId   = `${deptId}_${selectedYear}`;
  const planRef     = db ? firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'procurementPlans', planDocId) : null;
  // เก็บ settings แยกตามปีงบประมาณ เช่น procurementSettings/2569
  const settingsRef = db ? firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'procurementSettings', selectedYear) : null;

  // Load settings แยกตามปีที่เลือก
  useEffect(() => {
    if (!settingsRef || !onSnapshot) return;
    const unsub = onSnapshot(settingsRef, snap => {
      if (snap.exists()) {
        const d = snap.data();
        setSettings(d);
        setPlanDLInput((d.planDeadline || '').split('T')[0]);
      } else {
        setSettings({});
        setPlanDLInput('');
      }
    });
    return () => unsub();
  }, [db, selectedYear]);

  // Load plan data
  useEffect(() => {
    if (!planRef || !onSnapshot) return;
    setLoading(true);
    const unsub = onSnapshot(planRef, snap => {
      if (snap.exists()) {
        setPlanData(snap.data().months || {});
      } else {
        const empty = {};
        products.forEach(p => {
          empty[p.id] = {};
          MONTHS_TH.forEach((_, i) => { empty[p.id][i] = 0; });
        });
        setPlanData(empty);
      }
      setLoading(false);
    });
    return () => unsub();
  }, [db, selectedYear, products.length]);

  // งบของแผนกจาก yearlyQuotas
  const totalBudget = useMemo(() => {
    const key = `${deptId}_${selectedYear}`;
    return yearlyQuotas[key]?.quota || 0;
  }, [yearlyQuotas, deptId, selectedYear]);

  // plan locked
  const isPlanLocked = useMemo(() => {
    if (!settings?.planDeadline) return false;
    return new Date() > new Date(settings.planDeadline);
  }, [settings.planDeadline]);

  const canEdit = !loading && (!isPlanLocked || isAdmin);

  // เบิกจริง
  const actualData = useMemo(() => {
    const result = {};
    products.forEach(p => {
      result[p.id] = {};
      MONTHS_TH.forEach((_, i) => { result[p.id][i] = 0; });
    });
    requests.forEach(r => {
      if (r.dept !== deptId) return;
      // "เบิกจริง" = จ่ายของแล้ว ให้ตรงกับนิยามงบที่ใช้ไปของทั้งระบบ
      if (!SPENT_STATUSES.includes(r.status)) return;
      if (!r.timestamp?.seconds) return;
      // เดิมฮาร์ดโค้ดขอบเขตปีงบไว้ที่เดือน เม.ย. ทั้งที่ fsm ปรับได้ → ใช้ค่ากลางแทน
      if (!isInFiscalYear(r.timestamp, selectedYear, fsm)) return;
      const midx = calToFiscalMonth(new Date(r.timestamp.seconds * 1000).getMonth(), fsm);
      (r.items || []).forEach(item => {
        if (result[item.productId] !== undefined) {
          result[item.productId][midx] = (result[item.productId][midx] || 0) + item.quantity;
        }
      });
    });
    return result;
  }, [requests, products, deptId, selectedYear, fsm]);

  const plannedSpend = useMemo(() => {
    let total = 0;
    products.forEach(p => {
      const unit = Number(p?.priceRequisition ?? p?.price ?? 0); // แผนเบิก → ใช้ราคาเบิก
      MONTHS_TH.forEach((_, i) => { total += (planData[p.id]?.[i] || 0) * unit; });
    });
    return total;
  }, [planData, products]);

  const budgetRemaining = totalBudget - plannedSpend;
  const budgetPct = totalBudget > 0 ? Math.min(Math.round((plannedSpend / totalBudget) * 100), 100) : 0;

  const setPlan = (pid, midx, val) => {
    const num = Math.max(0, parseInt(val) || 0);
    setPlanData(prev => ({ ...prev, [pid]: { ...(prev[pid] || {}), [midx]: num } }));
  };

  const handleSavePlan = async () => {
    if (!planRef || !canEdit) return;
    setSaving(true);
    try {
      await setDoc(planRef, {
        dept: deptId, year: selectedYear, months: planData,
        updatedAt: serverTimestamp(), updatedBy: userData?.name || 'user',
      }, { merge: true });
      showToast(lang === 'th' ? 'บันทึกแผนสำเร็จ!' : 'Plan saved!', 'success');
    } catch (e) { showToast(e.message, 'error'); }
    finally { setSaving(false); }
  };

  const handleSaveDeadline = async () => {
    if (!settingsRef || !isAdmin) return;
    try {
      await setDoc(settingsRef, { planDeadline: planDLInput ? planDLInput + 'T23:59:59' : '', updatedAt: serverTimestamp() }, { merge: true });
      setEditDeadline(false);
      showToast(lang === 'th' ? 'บันทึก deadline สำเร็จ' : 'Deadline saved!', 'success');
    } catch (e) { showToast(e.message, 'error'); }
  };

  const getValue  = (pid, midx) => planData[pid]?.[midx] ?? 0;
  const getActual = (pid, midx) => actualData[pid]?.[midx] ?? 0;
  const rowPlanTotal   = pid => MONTHS_TH.reduce((s,_,i) => s + getValue(pid,i), 0);
  const rowActualTotal = pid => MONTHS_TH.reduce((s,_,i) => s + getActual(pid,i), 0);
  const colPlanBaht    = midx => products.reduce((s,p) => s + getValue(p.id,midx)*(p.price||0), 0);
  const colActualBaht  = midx => products.reduce((s,p) => s + getActual(p.id,midx)*(p.price||0), 0);

  const yearOptions = [currentYear-1, currentYear, currentYear+1].map(y => String(y));

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="animate-spin w-8 h-8 border-2 border-[#f56522] border-t-transparent rounded-full" />
    </div>
  );

  return (
    <div className="max-w-full animate-in fade-in duration-500 pb-16">

      {/* Header */}
      <div className="flex flex-col lg:flex-row justify-between lg:items-start gap-4 mb-6">
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-2 flex-wrap">
            <h2 className="text-[20px] font-black text-slate-900 tracking-tight">
              แผนการเบิกของที่ระลึกประจำปี
            </h2>
            <div className="relative">
              <select value={selectedYear} onChange={e => setSelectedYear(e.target.value)}
                className="text-[12px] font-bold border border-slate-200 rounded-[10px] px-3 py-1.5 bg-slate-50 outline-none focus:border-[#f56522] cursor-pointer appearance-none pr-7">
                {yearOptions.map(y => <option key={y}>{y}</option>)}
              </select>
              <ChevronDown size={11} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            </div>
          </div>

          {/* status */}
          <div className="flex items-center gap-3 flex-wrap">
            <span className={`inline-flex items-center gap-1.5 text-[11px] font-bold px-3 py-1.5 rounded-full
              ${isPlanLocked ? 'bg-rose-50 text-rose-500 border border-rose-200' : 'bg-emerald-50 text-emerald-600 border border-emerald-200'}`}>
              {isPlanLocked ? <Lock size={11} /> : <Unlock size={11} />}
              {isPlanLocked ? 'ปิดรับแผนแล้ว' : 'อยู่ในช่วงกรอกแผน'}
            </span>
            {settings.planDeadline && (() => {
              const dl = new Date(settings.planDeadline);
              const now = new Date();
              const diffMs = dl - now;
              const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
              const dateStr = dl.toLocaleDateString('th-TH', { day:'numeric', month:'long', year:'numeric' });
              const timeStr = dl.toLocaleTimeString('th-TH', { hour:'2-digit', minute:'2-digit' });
              return (
                <span className={`text-[11px] flex items-center gap-1 font-semibold ${isPlanLocked ? 'text-rose-400' : diffDays <= 3 ? 'text-amber-500' : 'text-slate-500'}`}>
                  <Calendar size={11}/>
                  Deadline: {dateStr} เวลา {timeStr} น.
                  {!isPlanLocked && diffDays > 0 && (
                    <span className={`ml-1 px-2 py-0.5 rounded-full text-[10px] font-black ${diffDays <= 3 ? 'bg-amber-100 text-amber-600' : 'bg-slate-100 text-slate-500'}`}>
                      เหลือ {diffDays} วัน
                    </span>
                  )}
                  {isPlanLocked && (
                    <span className="ml-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-100 text-rose-500">
                      หมดเวลาแล้ว
                    </span>
                  )}
                </span>
              );
            })()}
            {isAdmin && !editDeadline && (
              <button onClick={() => setEditDeadline(true)}
                className="text-[10px] font-bold text-[#f56522] underline">
                ตั้ง Deadline
              </button>
            )}
          </div>

          {/* admin: edit plan deadline only */}
          {isAdmin && editDeadline && (
            <div className="mt-3 flex flex-wrap items-end gap-3 bg-white border border-orange-200 rounded-[14px] p-4">
              <div>
                <p className="text-[10px] font-bold text-slate-400 mb-1 uppercase tracking-widest">Deadline กรอกแผน</p>
                <input type="date" value={planDLInput} onChange={e => setPlanDLInput(e.target.value)}
                  className="text-[13px] font-semibold border border-slate-200 rounded-[10px] px-3 py-2 outline-none focus:border-[#f56522]" />
              </div>
              <button onClick={handleSaveDeadline}
                className="flex items-center gap-2 bg-[#f56522] text-white text-[12px] font-bold px-4 py-2 rounded-[10px] active:scale-95 transition-all">
                <Save size={13} /> บันทึก
              </button>
              <button onClick={() => setEditDeadline(false)}
                className="text-[12px] text-slate-400 font-semibold">ยกเลิก</button>
            </div>
          )}
        </div>

        {/* งบมุมขวาบน — ดึงจาก yearlyQuotas */}
        <div className="shrink-0 w-full lg:w-56">
          {totalBudget > 0 ? (
            <div className="bg-slate-900 rounded-[20px] p-5 shadow-lg">
              <p className="text-[9px] font-bold text-white/50 uppercase tracking-widest mb-1">
                งบประมาณปี {selectedYear}
              </p>
              <p className="text-[22px] font-black text-white font-mono mb-3">
                ฿{totalBudget.toLocaleString()}
              </p>
              <div className="h-2 bg-white/10 rounded-full overflow-hidden mb-3">
                <div className={`h-full rounded-full transition-all duration-500
                  ${budgetPct > 90 ? 'bg-rose-400' : budgetPct > 70 ? 'bg-amber-400' : 'bg-[#f56522]'}`}
                  style={{ width:`${budgetPct}%` }} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <p className="text-[8px] text-white/40 font-bold uppercase mb-0.5">วางแผน</p>
                  <p className="text-[13px] font-black text-[#f56522] font-mono">฿{plannedSpend.toLocaleString()}</p>
                </div>
                <div>
                  <p className="text-[8px] text-white/40 font-bold uppercase mb-0.5">คงเหลือ</p>
                  <p className={`text-[13px] font-black font-mono ${budgetRemaining < 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                    {budgetRemaining < 0 ? `-฿${Math.abs(budgetRemaining).toLocaleString()}` : `฿${budgetRemaining.toLocaleString()}`}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-amber-50 border border-amber-200 rounded-[20px] p-5">
              <p className="text-[12px] font-bold text-amber-700 flex items-center gap-2">
                ⚠️ ยังไม่มีการตั้งงบประมาณ
              </p>
              <p className="text-[10px] text-amber-600 mt-1">
                Admin ต้องตั้งงบใน Settings → งบประมาณรายปี ก่อน
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-5 mb-4 flex-wrap">
        {[
          { color:'#64748b', bg:'#f8fafc', border:'#cbd5e1', label:'แผน (กรอกได้)' },
          { color:'#2563eb', bg:'#eff6ff', border:'#93c5fd', label:'เบิกจริง' },
          { color:'#ef4444', bg:'#fef2f2', border:'#fca5a5', label:'เกินแผน' },
          { color:'#10b981', bg:'#f0fdf4', border:'#6ee7b7', label:'ต่ำกว่าแผน' },
        ].map((l,i) => (
          <div key={i} className="flex items-center gap-2">
            <div style={{ background:l.bg, border:`1.5px solid ${l.border}` }}
              className="w-7 h-5 rounded-[5px] flex items-center justify-center">
              <span style={{ color:l.color }} className="text-[10px] font-black">5</span>
            </div>
            <span className="text-[11px] font-semibold text-slate-500">{l.label}</span>
          </div>
        ))}
        {!canEdit && (
          <span className="text-[11px] text-rose-500 font-semibold flex items-center gap-1.5">
            <Lock size={11} /> ปิดรับแผนแล้ว — ดูได้อย่างเดียว
          </span>
        )}
      </div>

      {/* Table */}
      <div className="bg-white rounded-[20px] border border-slate-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table style={{ width:'100%', borderCollapse:'collapse', minWidth:1300 }}>
            <thead>
              <tr style={{ background:'#f8fafc', borderBottom:'2px solid #f1f5f9' }}>
                <th style={{ ...TH, width:150, textAlign:'left', paddingLeft:20, paddingRight:12 }}>
                  <div style={{ fontSize:11, fontWeight:800, color:'#475569' }}>สินค้า</div>
                  <div style={{ fontSize:9, fontWeight:600, color:'#94a3b8' }}>ราคา/หน่วย</div>
                </th>
                {MONTHS_TH.map((m, i) => {
                  const isCur = i === currentMonth && selectedYear === String(fiscalYear);
                  return (
                    <th key={i} style={{
                      ...TH, padding:'10px 3px', minWidth:62,
                      background: isCur ? '#fff7ed' : '#f8fafc',
                      borderBottom: isCur ? '2px solid #f56522' : '2px solid #f1f5f9',
                    }}>
                      <div style={{ fontSize:11, fontWeight:800, color: isCur ? '#f56522' : '#64748b' }}>{m}</div>
                      {isCur && <div style={{ fontSize:8, color:'#f56522', fontWeight:700 }}>◉</div>}
                    </th>
                  );
                })}
                <th style={{ ...TH, background:'#f1f5f9', minWidth:140, borderLeft:'2px solid #e2e8f0' }}>
                  <div style={{ fontSize:11, fontWeight:800, color:'#475569' }}>รวมทั้งปี</div>
                </th>
              </tr>
            </thead>
            <tbody>
              {products.map(prod => {
                const planTotal   = rowPlanTotal(prod.id);
                const actualTotal = rowActualTotal(prod.id);
                const isOver = actualTotal > planTotal && actualTotal > 0;
                return (
                  <tr key={prod.id} style={{ borderBottom:'1px solid #f4f6f9' }}>
                    <td style={{ padding:'12px 12px 12px 20px', verticalAlign:'middle' }}>
                      <p style={{ fontSize:13, fontWeight:700, color:'#1e293b', margin:'0 0 2px' }}>{prod.name}</p>
                      <p style={{ fontSize:10, fontWeight:600, color:'#94a3b8', margin:0, fontFamily:'monospace' }}>
                        ฿{(prod.price||0).toLocaleString()}/{prod.unit}
                      </p>
                    </td>
                    {MONTHS_TH.map((_, midx) => {
                      const plan   = getValue(prod.id, midx);
                      const actual = getActual(prod.id, midx);
                      const isCur  = midx === currentMonth && selectedYear === String(currentYear);
                      const isPast = midx < currentMonth && selectedYear === String(currentYear);
                      const showActual = isPast || isCur;
                      const diff = actual - plan;
                      return (
                        <td key={midx} style={{
                          padding:'5px 3px', verticalAlign:'middle', textAlign:'center',
                          background: isCur ? '#fffcf9' : 'transparent',
                          borderRight: isCur ? '1px solid #fed7aa' : '1px solid #f8fafc',
                          borderLeft:  isCur ? '1px solid #fed7aa' : 'none',
                        }}>
                          <div style={{ display:'flex', flexDirection:'column', gap:3, alignItems:'center' }}>
                            {/* แผน */}
                            <div style={{
                              background:'#f8fafc', border:'1.5px solid #cbd5e1',
                              borderRadius:7, width:40, height:28,
                              display:'flex', alignItems:'center', justifyContent:'center',
                            }}>
                              {canEdit ? (
                                <input type="number" value={plan === 0 ? '' : plan} min={0}
                                  placeholder="0"
                                  onChange={e => setPlan(prod.id, midx, e.target.value)}
                                  onBlur={e => { if (e.target.value === '') setPlan(prod.id, midx, 0); }}
                                  style={{
                                    width:36, textAlign:'center', border:'none',
                                    background:'transparent', fontSize:13,
                                    fontWeight:900, color:'#475569', fontFamily:'monospace',
                                    padding:0, outline:'none',
                                  }} />
                              ) : (
                                <span style={{ fontSize:13, fontWeight:900, color:'#475569', fontFamily:'monospace' }}>{plan}</span>
                              )}
                            </div>
                            {/* จริง */}
                            <div style={{
                              background: showActual ? (diff>0?'#fef2f2':diff<0?'#f0fdf4':'#eff6ff') : '#fafafa',
                              border:`1.5px solid ${showActual?(diff>0?'#fca5a5':diff<0?'#6ee7b7':'#93c5fd'):'#e2e8f0'}`,
                              borderRadius:7, width:40, height:28,
                              display:'flex', alignItems:'center', justifyContent:'center',
                            }}>
                              <span style={{
                                fontSize:13, fontWeight:900, fontFamily:'monospace',
                                color: showActual ? (diff>0?'#ef4444':diff<0?'#10b981':'#2563eb') : '#d1d5db',
                              }}>
                                {showActual ? actual : '·'}
                              </span>
                            </div>
                          </div>
                        </td>
                      );
                    })}
                    <td style={{ background:'#f8fafc', padding:'10px 14px', borderLeft:'2px solid #e2e8f0', verticalAlign:'middle' }}>
                      <div style={{ display:'flex', flexDirection:'column', gap:5 }}>
                        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                          <span style={{ fontSize:9, fontWeight:700, color:'#94a3b8', textTransform:'uppercase' }}>แผน</span>
                          <span style={{ fontSize:13, fontWeight:900, color:'#475569', fontFamily:'monospace' }}>{planTotal} {prod.unit}</span>
                        </div>
                        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                          <span style={{ fontSize:9, fontWeight:700, color:'#94a3b8', textTransform:'uppercase' }}>จริง</span>
                          <span style={{ fontSize:13, fontWeight:900, fontFamily:'monospace', color:isOver?'#ef4444':actualTotal<planTotal&&actualTotal>0?'#10b981':'#2563eb' }}>{actualTotal} {prod.unit}</span>
                        </div>
                        <div style={{ height:1, background:'#e2e8f0', margin:'2px 0' }} />
                        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                          <span style={{ fontSize:9, fontWeight:700, color:'#94a3b8', textTransform:'uppercase' }}>มูลค่า</span>
                          <span style={{ fontSize:12, fontWeight:900, color:'#f56522', fontFamily:'monospace' }}>฿{(planTotal*(prod.price||0)).toLocaleString()}</span>
                        </div>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {/* แถวรวมจำนวนชิ้นแต่ละเดือน — แผน */}
              <tr style={{ background:'#eff6ff', borderTop:'2px solid #bfdbfe' }}>
                <td style={{ padding:'10px 12px 10px 20px' }}>
                  <p style={{ fontSize:10, fontWeight:800, color:'#1d4ed8', margin:'0 0 2px', textTransform:'uppercase', letterSpacing:'.07em' }}>รวมแผน</p>
                  <p style={{ fontSize:9, fontWeight:600, color:'#60a5fa', margin:0 }}>ทุกชิ้น/เดือน</p>
                </td>
                {MONTHS_TH.map((_, midx) => {
                  const total = products.reduce((s,p)=>s+getValue(p.id,midx),0);
                  const isCur = midx === currentMonth && selectedYear === String(currentYear);
                  return (
                    <td key={midx} style={{ padding:'8px 3px', textAlign:'center', background:isCur?'#dbeafe':'#eff6ff' }}>
                      <span style={{ fontSize:13, fontWeight:900, color:total>0?'#1d4ed8':'#cbd5e1', fontFamily:'monospace' }}>
                        {total>0?total:'—'}
                      </span>
                    </td>
                  );
                })}
                <td style={{ padding:'10px 14px', borderLeft:'2px solid #bfdbfe', background:'#dbeafe', textAlign:'center' }}>
                  <span style={{ fontSize:14, fontWeight:900, color:'#1d4ed8', fontFamily:'monospace' }}>
                    {products.reduce((s,p)=>s+rowPlanTotal(p.id),0)}
                  </span>
                  <p style={{ fontSize:9, color:'#60a5fa', margin:'2px 0 0', fontWeight:600 }}>ชิ้น</p>
                </td>
              </tr>

              {/* แถวรวมจำนวนชิ้นแต่ละเดือน — จริง */}
              <tr style={{ background:'#fff7ed', borderBottom:'2px solid #fed7aa' }}>
                <td style={{ padding:'10px 12px 10px 20px' }}>
                  <p style={{ fontSize:10, fontWeight:800, color:'#f56522', margin:'0 0 2px', textTransform:'uppercase', letterSpacing:'.07em' }}>รวมจริง</p>
                  <p style={{ fontSize:9, fontWeight:600, color:'#fdba74', margin:0 }}>ทุกชิ้น/เดือน</p>
                </td>
                {MONTHS_TH.map((_, midx) => {
                  const total  = products.reduce((s,p)=>s+getActual(p.id,midx),0);
                  const plan   = products.reduce((s,p)=>s+getValue(p.id,midx),0);
                  const isCur  = midx === currentMonth && selectedYear === String(currentYear);
                  const isPast = midx < currentMonth && selectedYear === String(currentYear);
                  const show   = isPast || isCur;
                  const color  = total>plan?'#ef4444':total<plan&&total>0?'#10b981':'#f56522';
                  return (
                    <td key={midx} style={{ padding:'8px 3px', textAlign:'center', background:isCur?'#ffedd5':'#fff7ed' }}>
                      <span style={{ fontSize:13, fontWeight:900, fontFamily:'monospace', color:show&&total>0?color:'#cbd5e1' }}>
                        {show ? (total>0?total:'—') : '·'}
                      </span>
                    </td>
                  );
                })}
                <td style={{ padding:'10px 14px', borderLeft:'2px solid #fed7aa', background:'#ffedd5', textAlign:'center' }}>
                  <span style={{ fontSize:14, fontWeight:900, color:'#f56522', fontFamily:'monospace' }}>
                    {products.reduce((s,p)=>s+rowActualTotal(p.id),0)}
                  </span>
                  <p style={{ fontSize:9, color:'#fdba74', margin:'2px 0 0', fontWeight:600 }}>ชิ้น</p>
                </td>
              </tr>

              {/* footer งบ/เดือน */}
              <tr style={{ background:'#f8fafc', borderTop:'2px solid #e2e8f0' }}>
                <td style={{ padding:'12px 12px 12px 20px' }}>
                  <p style={{ fontSize:11, fontWeight:800, color:'#64748b', margin:'0 0 2px', textTransform:'uppercase', letterSpacing:'.07em' }}>งบ/เดือน</p>
                  <p style={{ fontSize:9, fontWeight:600, color:'#94a3b8', margin:0 }}>แผน · จริง</p>
                </td>
                {MONTHS_TH.map((_, midx) => {
                  const ps = colPlanBaht(midx);
                  const as = colActualBaht(midx);
                  const isCur  = midx === currentMonth && selectedYear === String(currentYear);
                  const isPast = midx < currentMonth && selectedYear === String(currentYear);
                  return (
                    <td key={midx} style={{ padding:'8px 3px', textAlign:'center', background:isCur?'#fff7ed':'#f8fafc' }}>
                      <p style={{ fontSize:11, fontWeight:900, color:'#f56522', fontFamily:'monospace', margin:'0 0 3px' }}>
                        {ps>=1000?`฿${(ps/1000).toFixed(1)}K`:`฿${ps}`}
                      </p>
                      {(isPast||isCur) && (
                        <p style={{ fontSize:10, fontWeight:700, fontFamily:'monospace', margin:0, color:as>ps?'#ef4444':as<ps?'#10b981':'#2563eb' }}>
                          {as>=1000?`฿${(as/1000).toFixed(1)}K`:`฿${as}`}
                        </p>
                      )}
                    </td>
                  );
                })}
                <td style={{ padding:'10px 14px', borderLeft:'2px solid #e2e8f0', background:'#f1f5f9' }}>
                  <div style={{ display:'flex', flexDirection:'column', gap:4 }}>
                    <div style={{ display:'flex', justifyContent:'space-between' }}>
                      <span style={{ fontSize:9, fontWeight:700, color:'#94a3b8', textTransform:'uppercase' }}>วางแผน</span>
                      <span style={{ fontSize:13, fontWeight:900, color:'#f56522', fontFamily:'monospace' }}>฿{plannedSpend.toLocaleString()}</span>
                    </div>
                    <div style={{ display:'flex', justifyContent:'space-between' }}>
                      <span style={{ fontSize:9, fontWeight:700, color:'#94a3b8', textTransform:'uppercase' }}>คงเหลือ</span>
                      <span style={{ fontSize:13, fontWeight:900, fontFamily:'monospace', color:budgetRemaining<0?'#ef4444':'#10b981' }}>
                        ฿{Math.abs(budgetRemaining).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {canEdit && (
        <div className="flex justify-end mt-5">
          <button onClick={handleSavePlan} disabled={saving}
            className="flex items-center gap-2 bg-slate-900 hover:bg-black text-white font-black px-8 py-4 rounded-[14px] text-[12px] uppercase tracking-widest shadow-lg active:scale-95 transition-all disabled:opacity-50">
            {saving ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Save size={16} />}
            {lang === 'th' ? 'บันทึกแผน' : 'Save Plan'}
          </button>
        </div>
      )}
    </div>
  );
};

const TH = {
  padding:'10px 3px', fontSize:11, fontWeight:700,
  color:'#64748b', textAlign:'center', whiteSpace:'nowrap',
};

export default ProcurementPlanPage;