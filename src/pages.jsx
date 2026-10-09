import React from 'react';
import {
  Layers, Wallet, TrendingUp, BarChart2, Clock, ArrowUpRight,
  Package, ClipboardList, FileText, CheckCircle2, History,
  Plus, Minus, Download, PlusCircle, Trash2, Save, Archive,
  User2, KeyRound, UserPlus, Settings, AlertCircle, Calendar, X, BookOpen, Search,
  ShoppingBag, ChevronRight, ChevronDown, Eye, EyeOff, Pencil
} from 'lucide-react';
import { getFiscalStartMonth, getFiscalYear, isInFiscalYear, getStockLedger, productImage, itemImage, netTotal, getEffectiveItems, sumRequests } from './utils';
import { ImageGallery } from './components.jsx';

// ราคาเบิก — ของเก่ามี price เดียว จึง fallback
const getReqPrice = (p) => Number(p?.priceRequisition ?? p?.price ?? 0);

// ============================================
// MiniDeptDashboard
// ============================================
const MiniDeptDashboard = ({ deptId, filterYear, departments, requests, yearlyQuotas, deptSpentThisMonth, products, lang, color, procurementSettings }) => {
  const fsm = getFiscalStartMonth(procurementSettings, filterYear);
  const MONTHS_TH = Array.from({length:12}, (_,i) => {
    const calM = (fsm + i) % 12;
    return ['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'][calM];
  });
  const fiscalToCalMonth = (fi) => (fsm + fi) % 12;
  const calToFiscalMonth = (cm) => (cm - fsm + 12) % 12;
  const currentMonth = calToFiscalMonth(new Date().getMonth()); // fiscal index
  const [selMonth, setSelMonth] = React.useState(String(currentMonth));

  const quota     = yearlyQuotas[`${deptId}_${filterYear}`]?.quota || 0;
  const spent     = deptSpentThisMonth[deptId] || 0;
  const remaining = quota - spent;
  const pct       = quota > 0 ? Math.min(Math.round(spent/quota*100),100) : 0;
  const circ      = 2 * Math.PI * 38;
  const filled    = (pct/100) * circ;
  const deptName  = departments[deptId]?.name || deptId;

  const deptReqs = requests.filter(r => r.dept === deptId);
  const stats = {
    pending:    deptReqs.filter(r=>r.status==='pending').length,
    approved:   deptReqs.filter(r=>r.status==='APPROVED').length,
    dispatched: deptReqs.filter(r=>r.status==='DISPATCHED').length,
  };

  const monthlyData = React.useMemo(() => MONTHS_TH.map((label, fi) => {
    const calM = fiscalToCalMonth(fi);
    // เดิมฮาร์ดโค้ด fi < 8 (ใช้ได้เฉพาะตอนปีงบเริ่ม พ.ค.) → เปลี่ยนมาใช้ค่ากลาง isInFiscalYear
    const actual = deptReqs.filter(r => {
      if (!r.timestamp?.seconds) return false;
      const d = new Date(r.timestamp.seconds*1000);
      return isInFiscalYear(r.timestamp, filterYear, fsm) && d.getMonth()===calM && (r.status==='DISPATCHED');
    }).reduce((s,r)=>s+netTotal(r),0);
    return { label, actual };
  }), [deptReqs, filterYear, fsm]);
  const maxBar = Math.max(...monthlyData.map(d=>d.actual),1);

  const topItems = React.useMemo(() => {
    const map = {};
    deptReqs.filter(r=>r.status==='DISPATCHED').forEach(r=>{
      (r.items||[]).forEach(i=>{ if(!map[i.productName]) map[i.productName]=0; map[i.productName]+=i.quantity; });
    });
    return Object.entries(map).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([name,cnt])=>({name,cnt}));
  }, [deptReqs]);
  const topMax = Math.max(...topItems.map(i=>i.cnt),1);

  const monthItems = React.useMemo(() => {
    const isAll = selMonth === 'all';
    const calM = fiscalToCalMonth(parseInt(selMonth)); // fiscal index → calendar month
    const yr = parseInt(filterYear);
    const map = {};
    deptReqs.filter(r=>{
      if(!r.timestamp?.seconds) return false;
      const d=new Date(r.timestamp.seconds*1000);
      // ใช้ isInFiscalYear ตัวกลาง (ปีงบ = ปี พ.ศ. ที่ปีงบ "จบ" เช่น ต.ค.68–ก.ย.69 = ปี 69)
      return isInFiscalYear(r.timestamp, yr, fsm) && (isAll || d.getMonth()===calM) && (r.status==='DISPATCHED');
    }).forEach(r=>{ (r.items||[]).forEach(i=>{ if(!map[i.productName]) map[i.productName]=0; map[i.productName]+=i.quantity; }); });
    return Object.entries(map).sort((a,b)=>b[1]-a[1]).map(([name,qty])=>({name,qty}));
  }, [deptReqs, selMonth, filterYear, fsm]);
  const monthMax = Math.max(...monthItems.map(i=>i.qty),1);

  if (!deptId) return null;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <div className={`lg:col-span-2 rounded-[20px] p-5 shadow-sm border ${remaining<0?'bg-rose-50 border-rose-100':'bg-white border-slate-100'}`}>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">{deptName} — งบปี {filterYear}</p>
          <div className="flex items-center gap-4">
            <div className="relative w-20 h-20 shrink-0">
              <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                <circle cx="50" cy="50" r="38" fill="none" stroke="#f1f5f9" strokeWidth="13"/>
                {quota>0 && <circle cx="50" cy="50" r="38" fill="none"
                  stroke={remaining<0?'#e11d48':pct>=80?'#f59e0b':color}
                  strokeWidth="13" strokeDasharray={`${filled} ${circ}`} strokeLinecap="round"
                  style={{transition:'stroke-dasharray .8s ease'}}/>}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-[13px] font-black text-slate-700">{quota>0?`${pct}%`:'-'}</span>
                <span className="text-[8px] text-slate-400">ใช้ไป</span>
              </div>
            </div>
            <div className="flex-1">
              <p className="text-[9px] text-slate-400 font-bold mb-0.5">คงเหลือ</p>
              <p className={`text-[22px] font-black font-mono ${remaining<0?'text-rose-600':'text-slate-800'}`}>฿{Math.abs(remaining).toLocaleString()}</p>
              <div className="grid grid-cols-2 gap-2 mt-2">
                <div><p className="text-[8px] text-slate-400 uppercase">โควต้า</p><p className="text-[12px] font-black font-mono text-slate-700">฿{quota.toLocaleString()}</p></div>
                <div><p className="text-[8px] text-slate-400 uppercase">ใช้ไป</p><p className="text-[12px] font-black font-mono" style={{color}}>฿{spent.toLocaleString()}</p></div>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-3 space-y-3">
          <div className="grid grid-cols-3 gap-3">
            {[
              {label:'รออนุมัติ',   v:stats.pending,    c:'#f56522', bg:'bg-orange-50',  border:'border-orange-100',  text:'text-[#f56522]'},
              {label:'อนุมัติแล้ว', v:stats.approved,   c:'#10b981', bg:'bg-emerald-50', border:'border-emerald-100', text:'text-emerald-600'},
              {label:'รับของแล้ว',  v:stats.dispatched, c:'#3b82f6', bg:'bg-blue-50',    border:'border-blue-100',    text:'text-blue-600'},
            ].map((s,i) => (
              <div key={i} className={`${s.bg} border ${s.border} rounded-[14px] p-3`}>
                <p className={`text-[24px] font-black font-mono ${s.text}`}>{s.v}</p>
                <p className="text-[9px] font-black text-slate-500 uppercase mt-1">{s.label}</p>
              </div>
            ))}
          </div>
          <div className="bg-white border border-slate-100 rounded-[16px] p-4">
            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-3">ยอดเบิกรายเดือน (ปี {filterYear})</p>
            <div className="flex items-end gap-1" style={{height:60}}>
              {monthlyData.map((d,i)=>{
                const isCur = i===currentMonth && Number(filterYear)===getFiscalYear(new Date(), fsm);
                const h = maxBar>0?Math.max((d.actual/maxBar)*90,d.actual>0?4:0):0;
                return (
                  <div key={i} className="flex-1 flex flex-col items-center gap-0.5" title={`${d.label}: ฿${d.actual.toLocaleString()}`}>
                    <div className="w-full rounded-t-[2px]" style={{height:`${h}%`,background:isCur?color:'#e2e8f0',transition:'height .5s',minHeight:d.actual>0?2:0}}/>
                    <span className={`text-[7px] ${isCur?'font-black':'font-medium text-slate-400'}`} style={{color:isCur?color:undefined}}>{d.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-100 rounded-[20px] p-5">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">🔥 สินค้าที่เบิกบ่อย</p>
          {topItems.length===0 ? <p className="text-[11px] text-slate-300 text-center py-4">ไม่มีข้อมูล</p>
            : topItems.map((item,i)=>(
            <div key={i} className="flex items-center gap-3 mb-2.5">
              <span className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-black text-white shrink-0" style={{background:color}}>{i+1}</span>
              <span className="flex-1 text-[12px] font-semibold text-slate-700 truncate">{item.name}</span>
              <div className="w-20 h-1.5 bg-slate-100 rounded-full overflow-hidden shrink-0">
                <div className="h-full rounded-full" style={{width:`${(item.cnt/topMax)*100}%`,background:color}}/>
              </div>
              <span className="text-[12px] font-black font-mono shrink-0" style={{color}}>{item.cnt}</span>
            </div>
          ))}
        </div>

        <div className="bg-white border border-slate-100 rounded-[20px] p-5">
          <div className="flex justify-between items-center mb-3">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">รายการเบิกแยกเดือน</p>
            <div className="relative">
              <select value={selMonth} onChange={e=>setSelMonth(e.target.value)}
                className="text-[10px] font-bold border border-slate-200 rounded-[8px] px-2 py-1 bg-slate-50 outline-none cursor-pointer appearance-none pr-5">
                <option value="all">ทั้งปีงบ</option>
                {MONTHS_TH.map((m,i)=><option key={i} value={String(i)}>{m}</option>)}
              </select>
              <ChevronDown size={9} className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"/>
            </div>
          </div>
          {monthItems.length===0
            ? <p className="text-[11px] text-slate-300 text-center py-4">{selMonth==='all'?'ไม่มีการเบิกในปีงบนี้':'ไม่มีการเบิกเดือนนี้'}</p>
            : (
            <div className="space-y-1.5">
              {monthItems.slice(0,8).map((item,i)=>(
                <div key={i} className="flex items-center justify-between py-1.5 border-b border-slate-50 last:border-0">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-black text-white shrink-0" style={{background:color}}>{i+1}</span>
                    <span className="text-[12px] font-semibold text-slate-700">{item.name}</span>
                  </div>
                  <span className="text-[13px] font-black font-mono shrink-0" style={{color}}>
                    {item.qty} <span className="text-[10px] text-slate-400 font-normal">ชิ้น</span>
                  </span>
                </div>
              ))}
              {monthItems.length>8 && <p className="text-[10px] text-slate-400 text-center pt-1">+{monthItems.length-8} รายการอื่นๆ</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================
// DeptUserDashboard — UserDashboard เต็มรูปแบบสำหรับแผนกที่ admin เลือก
// ============================================
const DeptUserDashboard = ({ deptId, filterYear, departments, requests, yearlyQuotas, products, lang, t, currentYearKey, procurementPlan, procurementSettings, setViewOrderDetails }) => {  const fsm = getFiscalStartMonth(procurementSettings, filterYear);
  const MONTHS_TH = Array.from({length:12}, (_,i) => {
    const calM = (fsm + i) % 12;
    return ['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'][calM];
  });
  const fiscalToCalMonth = (fi) => (fsm + fi) % 12;
  const calToFiscalMonth = (cm) => (cm - fsm + 12) % 12;
  const currentMonth = calToFiscalMonth(new Date().getMonth());
  const [selMonth, setSelMonth] = React.useState(String(currentMonth));

  const quota = yearlyQuotas[`${deptId}_${currentYearKey}`]?.quota || 0;
  // งบดึงตามปีที่เลือกดู (currentYearKey ตรงนี้คือปีที่เลือก) → ยอดใช้ไปต้องนับของปีเดียวกัน
  // เดิมใช้ deptSpentThisMonth ซึ่งเป็นยอดของ "ปีงบปัจจุบัน" เสมอ พอเลือกดูปีก่อนหน้าจึงได้งบปีเก่าคู่กับยอดปีใหม่
  const spent = sumRequests(requests, { dept: deptId, yearKey: currentYearKey, fsm });
  const remaining = quota - spent;
  const pct = quota > 0 ? Math.min(Math.round(spent/quota*100),100) : 0;
  const circumference = 2*Math.PI*38;
  const filled = (pct/100)*circumference;
  const deptName = departments[deptId]?.name || deptId;

  const deptReqs = requests.filter(r => r.dept === deptId);
  // ตัวนับสถานะและประวัติล่าสุดนับเฉพาะปีงบที่เลือกดู (เดิมนับทุกปีรวมกัน ตัวเลขจึงไม่ตรงกับการ์ดงบด้านบน)
  const deptYearReqs = React.useMemo(
    () => deptReqs.filter(r => isInFiscalYear(r.timestamp, filterYear, fsm)),
    [deptReqs, filterYear, fsm]
  );

  const stats = {
    all:        deptYearReqs.length,
    pending:    deptYearReqs.filter(r=>r.status==='pending').length,
    approved:   deptYearReqs.filter(r=>r.status==='APPROVED').length,
    dispatched: deptYearReqs.filter(r=>r.status==='DISPATCHED').length,
    rejected:   deptYearReqs.filter(r=>r.status==='rejected'||r.status==='canceled').length,
  };

  // กราฟจริง vs แผน
  const monthlyChartData = React.useMemo(() => MONTHS_TH.map((label, fi) => {
    const calM = fiscalToCalMonth(fi);
    const actual = deptReqs.filter(r => {
      if(!r.timestamp?.seconds) return false;
      const d = new Date(r.timestamp.seconds*1000);
      return isInFiscalYear(r.timestamp, filterYear, fsm) && d.getMonth()===calM && (r.status==='DISPATCHED');
    }).reduce((s,r)=>s+netTotal(r),0);

    // แผน — จาก procurementPlan ถ้าส่งมา
    let planned = 0;
    if (procurementPlan?.months && products) {
      Object.keys(procurementPlan.months).forEach(pid => {
        const monthData = procurementPlan.months[pid];
        const qty = monthData?.[fi] ?? monthData?.[String(fi)] ?? 0; // เดิมอ้าง midx ที่ไม่มีในสโคป → หน้าพัง
        const p = products.find(pr => pr.id === pid);
        planned += qty * getReqPrice(p);
      });
    }
    return { label, actual, planned };
  }), [deptReqs, filterYear, fsm, procurementPlan, products]);
  const maxBar = Math.max(...monthlyChartData.map(d=>Math.max(d.actual,d.planned)),1);

  // รายการเบิกเดือนที่เลือก — รวมแผนด้วย
  const monthItems = React.useMemo(()=>{
    const isAll = selMonth === 'all';   // 'all' = รวมทั้งปีงบ
    const midx=parseInt(selMonth);
    const calM=fiscalToCalMonth(midx); // fiscal index → calendar month
    const actualMap={};
    deptReqs.filter(r=>{
      if(!r.timestamp?.seconds) return false;
      const d=new Date(r.timestamp.seconds*1000);
      // เดิมใช้สูตรปีงบของตัวเอง (ปีที่ปีงบ "เริ่ม") ขัดกับที่อื่นในระบบ → ใบ ต.ค.69 ไปโผล่ในปีงบ 69
      return isInFiscalYear(r.timestamp, filterYear, fsm) && (isAll || d.getMonth()===calM)
        && (r.status==='DISPATCHED');
    }).forEach(r=>{(r.items||[]).forEach(i=>{
      if(!actualMap[i.productName])actualMap[i.productName]={actual:0,planned:0};
      actualMap[i.productName].actual+=i.quantity;
    });});
    // แผน
    if(procurementPlan?.months && products){
      Object.keys(procurementPlan.months).forEach(pid=>{
        const monthData=procurementPlan.months[pid];
        const monthQty=(i)=>monthData?.[i]??monthData?.[String(i)]??0;
        const qty=isAll ? Array.from({length:12},(_,i)=>monthQty(i)).reduce((a,b)=>a+b,0) : monthQty(midx);
        if(qty>0){
          const p=products.find(pr=>pr.id===pid);
          if(p){
            if(!actualMap[p.name])actualMap[p.name]={actual:0,planned:0};
            actualMap[p.name].planned+=qty;
          }
        }
      });
    }
    return Object.entries(actualMap)
      .sort((a,b)=>(b[1].actual+b[1].planned)-(a[1].actual+a[1].planned))
      .map(([name,{actual,planned}])=>({name,actual,planned}));
  },[deptReqs,selMonth,filterYear,procurementPlan,products]);

  const monthItemTotal    = monthItems.reduce((s,i)=>s+i.actual,0);
  const monthPlannedTotal = monthItems.reduce((s,i)=>s+i.planned,0);

  // ตารางแผนรายปี — สินค้า × 12 เดือน + จริงแต่ละเดือน
  const procurementTable = React.useMemo(()=>{
    if(!procurementPlan?.months || !products) return [];
    // จริงแต่ละ productId แต่ละเดือน (นับจาก productName)
    const actualByName = {}; // {productName: {month: qty}}
    deptReqs.filter(r=>{
      if(!r.timestamp?.seconds) return false;
      return isInFiscalYear(r.timestamp, filterYear, fsm) && (r.status==='DISPATCHED');
    }).forEach(r=>{
      // แผน (procurementPlan.months) เก็บเป็น index ตามปีงบ → ยอดจริงต้องแปลงให้ตรงคอลัมน์กัน
      const midx=calToFiscalMonth(new Date(r.timestamp.seconds*1000).getMonth());
      (r.items||[]).forEach(i=>{
        if(!actualByName[i.productName])actualByName[i.productName]={};
        actualByName[i.productName][midx]=(actualByName[i.productName][midx]||0)+i.quantity;
      });
    });

    return Object.keys(procurementPlan.months).map(pid=>{
      const p=products.find(pr=>pr.id===pid);
      if(!p) return null;
      const planMonths=Array.from({length:12},(_,midx)=>{
        const monthData=procurementPlan.months[pid];
        return monthData?.[midx]??monthData?.[String(midx)]??0;
      });
      const actualMonths=Array.from({length:12},(_,midx)=>actualByName[p.name]?.[midx]||0);
      const planTotal=planMonths.reduce((s,v)=>s+v,0);
      const actualTotal=actualMonths.reduce((s,v)=>s+v,0);
      if(planTotal===0&&actualTotal===0) return null;
      return {name:p.name,unit:p.unit,planMonths,actualMonths,planTotal,actualTotal};
    }).filter(Boolean);
  },[procurementPlan,products,deptReqs,filterYear,fsm]);

  // ประวัติล่าสุด
  const recentReqs = [...deptYearReqs].sort((a,b)=>(b.timestamp?.seconds||0)-(a.timestamp?.seconds||0)).slice(0,5);

  const statusMeta = status => {
    if(status==='DISPATCHED') return {label:'รับของแล้ว', cls:'bg-blue-100 text-blue-600',    dot:'bg-blue-500'};
    if(status==='APPROVED')   return {label:'อนุมัติแล้ว',cls:'bg-emerald-100 text-emerald-600',dot:'bg-emerald-500'};
    if(status==='canceled'||status==='rejected') return {label:'ยกเลิก',cls:'bg-slate-100 text-slate-400',dot:'bg-slate-300'};
    return {label:'รออนุมัติ',cls:'bg-orange-100 text-orange-600',dot:'bg-orange-500'};
  };

  return (
    <div className="space-y-4">

      {/* Row 1: งบ + กราฟ */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">

        {/* Donut งบ */}
        <div className={`lg:col-span-2 rounded-[22px] p-6 shadow-sm flex flex-col ${remaining<0?'bg-rose-50 border border-rose-100':'bg-white border border-slate-100'}`}>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">งบประมาณ — {deptName} ปี {currentYearKey}</p>
          <div className="flex items-center gap-5 mb-4">
            <div className="shrink-0 relative w-24 h-24">
              <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                <circle cx="50" cy="50" r="38" fill="none" stroke="#f1f5f9" strokeWidth="13"/>
                {quota>0 && <circle cx="50" cy="50" r="38" fill="none"
                  stroke={remaining<0?'#e11d48':pct>=80?'#f59e0b':'#f56522'}
                  strokeWidth="13" strokeDasharray={`${filled} ${circumference}`} strokeLinecap="round"
                  style={{transition:'stroke-dasharray 1s ease'}}/>}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className={`text-[14px] font-black ${remaining<0?'text-rose-500':'text-slate-700'}`}>{quota>0?`${pct}%`:'-'}</span>
                <span className="text-[9px] text-slate-400">ใช้ไป</span>
              </div>
            </div>
            <div className="flex-1">
              <p className="text-[10px] font-bold text-slate-400 mb-1">คงเหลือ</p>
              <p className={`text-[26px] font-black font-mono leading-none ${remaining<0?'text-rose-600':'text-slate-800'}`}>
                ฿{Math.abs(remaining).toLocaleString()}
              </p>
              {remaining<0 && <span className="inline-block mt-1 text-[9px] bg-rose-500 text-white px-2 py-0.5 rounded-full font-black">เกินงบ!</span>}
            </div>
          </div>
          <div className="mt-auto border-t border-slate-100 pt-3 grid grid-cols-2 gap-3">
            <div><p className="text-[9px] font-black text-slate-400 uppercase">โควต้า</p><p className="text-[14px] font-black font-mono text-slate-700">฿{quota.toLocaleString()}</p></div>
            <div><p className="text-[9px] font-black text-slate-400 uppercase">ใช้ไป</p><p className="text-[14px] font-black font-mono text-[#f56522]">฿{spent.toLocaleString()}</p></div>
          </div>
        </div>

        {/* กราฟแท่งรายเดือน จริง vs แผน */}
        <div className="lg:col-span-3 bg-white border border-slate-100 rounded-[22px] p-6 shadow-sm">
          <div className="flex justify-between items-center mb-3">
            <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
              <TrendingUp size={13} className="text-[#f56522]"/> ยอดเบิกจริง vs งบแผน ปี {currentYearKey}
            </p>
            <div className="flex gap-3 text-[10px] font-semibold">
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-[3px] bg-[#f56522] inline-block"/>จริง</span>
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-[3px] bg-blue-200 inline-block"/>แผน</span>
            </div>
          </div>
          <div className="flex items-end gap-1 pt-8" style={{height:'180px'}}>
            {monthlyChartData.map((d,i)=>{
              const BAR_H = 130; // pixel สูงสุดของแท่ง
              const isCur=i===currentMonth;
              const actualPx  = maxBar>0 ? Math.max((d.actual /maxBar)*BAR_H, d.actual >0?5:0) : 0;
              const plannedPx = maxBar>0 ? Math.max((d.planned/maxBar)*BAR_H, d.planned>0?5:0) : 0;
              const fmtK = v => v>=1000?`฿${(v/1000).toFixed(1)}K`:v>0?`฿${v}`:'';
              return (
                <div key={i} className="flex-1 flex flex-col items-center gap-0.5 group">
                  <div className="w-full flex gap-0.5 items-end" style={{height:`${BAR_H}px`}}>
                    {/* แท่งแผน */}
                    <div className="flex-1 flex flex-col items-center justify-end relative">
                      {d.planned>0&&(
                        <span className={`absolute text-[7px] font-bold text-blue-500 whitespace-nowrap
                          ${isCur?'opacity-100':'opacity-0 group-hover:opacity-100'} transition-opacity`}
                          style={{bottom:`${plannedPx+3}px`}}>
                          {fmtK(d.planned)}
                        </span>
                      )}
                      <div className="w-full rounded-t-[3px] transition-all duration-700"
                        style={{height:`${plannedPx}px`,background:isCur?'#93c5fd':'#dbeafe'}}/>
                    </div>
                    {/* แท่งจริง */}
                    <div className="flex-1 flex flex-col items-center justify-end relative">
                      {d.actual>0&&(
                        <span className={`absolute text-[7px] font-bold text-[#f56522] whitespace-nowrap
                          ${isCur?'opacity-100':'opacity-0 group-hover:opacity-100'} transition-opacity`}
                          style={{bottom:`${actualPx+3}px`}}>
                          {fmtK(d.actual)}
                        </span>
                      )}
                      <div className="w-full rounded-t-[3px] transition-all duration-700"
                        style={{height:`${actualPx}px`,background:isCur?'#f56522':'#fdba74'}}/>
                    </div>
                  </div>
                  <span className={`text-[8px] mt-1 ${isCur?'font-black text-[#f56522]':'font-semibold text-slate-400'}`}>{d.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ตารางแผนการเบิกประจำปี — แผน|จริง คู่กันแต่ละเดือน */}
      {procurementTable.length > 0 && (
        <div className="bg-white border border-slate-100 rounded-[22px] shadow-sm overflow-hidden">
          <div className="px-6 pt-5 pb-3 flex items-center gap-2">
            <BookOpen size={14} className="text-[#f56522]"/>
            <h4 className="text-[12px] font-black text-slate-800 uppercase tracking-widest">แผนการเบิกประจำปี {currentYearKey}</h4>
            <div className="ml-auto flex gap-4 text-[10px] font-bold">
              <span className="flex items-center gap-1.5 text-blue-500"><span className="w-2 h-2 rounded-sm bg-blue-200 inline-block"/>แผน</span>
              <span className="flex items-center gap-1.5 text-[#f56522]"><span className="w-2 h-2 rounded-sm bg-[#f56522] inline-block"/>จริง</span>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[11px] min-w-[960px]">
              <thead>
                <tr className="bg-slate-50 border-y border-slate-100">
                  <th className="text-left px-3 py-2.5 font-black text-slate-500 uppercase sticky left-0 bg-slate-50 w-[90px] max-w-[90px]">สินค้า</th>
                  {MONTHS_TH.map((m,mi)=>(
                    <th key={mi} colSpan={2} className={`text-center py-2.5 font-bold border-l border-slate-100 ${mi===currentMonth?'text-[#f56522] bg-orange-50/30':'text-slate-400'}`}>{m}</th>
                  ))}
                  <th colSpan={2} className="text-center py-2.5 font-black text-slate-700 border-l border-slate-200">รวม</th>
                </tr>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="sticky left-0 bg-slate-50 py-1"/>
                  {MONTHS_TH.map((_,mi)=>(
                    <React.Fragment key={mi}>
                      <th className={`text-center py-1 text-[9px] font-black text-blue-400 border-l border-slate-100 w-7 ${mi===currentMonth?'bg-blue-50/50':''}`}>แผน</th>
                      <th className={`text-center py-1 text-[9px] font-black text-[#f56522]/80 w-7 ${mi===currentMonth?'bg-orange-50/50':''}`}>จริง</th>
                    </React.Fragment>
                  ))}
                  <th className="text-center py-1 text-[9px] font-black text-blue-400 border-l border-slate-200 w-9">แผน</th>
                  <th className="text-center py-1 text-[9px] font-black text-[#f56522]/80 w-9">จริง</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {procurementTable.map((row,ri)=>(
                  <tr key={ri} className="hover:bg-slate-50/60">
                    <td className="px-3 py-3 sticky left-0 bg-white hover:bg-slate-50/60 w-[90px] max-w-[90px]">
                      <div className="text-[11px] font-semibold text-slate-700 leading-tight truncate">{row.name}</div>
                      <div className="text-[9px] text-slate-400 mt-0.5">{row.unit}</div>
                    </td>
                    {row.planMonths.map((plan,mi)=>{
                      const actual = row.actualMonths[mi];
                      const isCur  = mi===currentMonth;
                      return (
                        <React.Fragment key={mi}>
                          <td className={`text-center px-1 py-3 font-mono font-bold text-[11px] border-l border-slate-100 ${isCur?'bg-blue-50/50':''} ${plan>0?'text-blue-500':'text-slate-200'}`}>
                            {plan>0?plan:'—'}
                          </td>
                          <td className={`text-center px-1 py-3 font-mono font-bold text-[11px] ${isCur?'bg-orange-50/50':''} ${actual>0?'text-[#f56522]':'text-slate-200'}`}>
                            {actual>0?actual:'—'}
                          </td>
                        </React.Fragment>
                      );
                    })}
                    <td className="text-center px-2 py-3 font-black font-mono text-[12px] text-blue-500 border-l border-slate-200">{row.planTotal>0?row.planTotal:'—'}</td>
                    <td className="text-center px-2 py-3 font-black font-mono text-[12px] text-[#f56522]">{row.actualTotal>0?row.actualTotal:'—'}</td>
                  </tr>
                ))}
                {/* แถวรวมทุกชิ้นแต่ละเดือน */}
                {procurementTable.length>0 && (()=>{
                  const monthPlanTotals   = Array.from({length:12},(_,mi)=>procurementTable.reduce((s,r)=>s+r.planMonths[mi],0));
                  const monthActualTotals = Array.from({length:12},(_,mi)=>procurementTable.reduce((s,r)=>s+r.actualMonths[mi],0));
                  const grandPlan   = monthPlanTotals.reduce((s,v)=>s+v,0);
                  const grandActual = monthActualTotals.reduce((s,v)=>s+v,0);
                  return (
                    <>
                      {/* แผนรวม */}
                      <tr className="bg-blue-50/40 border-t-2 border-blue-100">
                        <td className="px-3 py-2.5 sticky left-0 bg-blue-50/40 w-[90px]">
                          <div className="text-[10px] font-black text-blue-600 uppercase tracking-wide">รวมแผน</div>
                          <div className="text-[9px] text-blue-400">ทุกชิ้น/เดือน</div>
                        </td>
                        {monthPlanTotals.map((v,mi)=>(
                          <td key={mi} colSpan={2} className={`text-center px-1 py-2.5 font-black font-mono text-[12px] border-l border-blue-100 ${mi===currentMonth?'bg-blue-100/60':''} ${v>0?'text-blue-600':'text-slate-300'}`}>
                            {v>0?v:'—'}
                          </td>
                        ))}
                        <td colSpan={2} className="text-center px-2 py-2.5 font-black font-mono text-[13px] text-blue-700 border-l border-blue-200">{grandPlan>0?grandPlan:'—'}</td>
                      </tr>
                      {/* จริงรวม */}
                      <tr className="bg-orange-50/40">
                        <td className="px-3 py-2.5 sticky left-0 bg-orange-50/40 w-[90px]">
                          <div className="text-[10px] font-black text-[#f56522] uppercase tracking-wide">รวมจริง</div>
                          <div className="text-[9px] text-orange-300">ทุกชิ้น/เดือน</div>
                        </td>
                        {monthActualTotals.map((v,mi)=>(
                          <td key={mi} colSpan={2} className={`text-center px-1 py-2.5 font-black font-mono text-[12px] border-l border-orange-100 ${mi===currentMonth?'bg-orange-100/60':''} ${v>0?'text-[#f56522]':'text-slate-300'}`}>
                            {v>0?v:'—'}
                          </td>
                        ))}
                        <td colSpan={2} className="text-center px-2 py-2.5 font-black font-mono text-[13px] text-[#f56522] border-l border-orange-200">{grandActual>0?grandActual:'—'}</td>
                      </tr>
                    </>
                  );
                })()}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Row 2: 3 stat cards */}
      <div className="grid grid-cols-3 gap-3">
        {[
          {label:'รออนุมัติ',   value:stats.pending,    color:'#f56522',bg:'bg-orange-50', border:'border-orange-100', text:'text-[#f56522]'},
          {label:'อนุมัติแล้ว',value:stats.approved,   color:'#10b981',bg:'bg-emerald-50',border:'border-emerald-100',text:'text-emerald-600'},
          {label:'รับของแล้ว', value:stats.dispatched, color:'#3b82f6',bg:'bg-blue-50',   border:'border-blue-100',  text:'text-blue-600'},
        ].map((s,i)=>(
          <div key={i} className={`${s.bg} border ${s.border} rounded-[18px] p-4 flex flex-col`}>
            <div className="w-7 h-7 rounded-[8px] flex items-center justify-center mb-2" style={{background:s.color+'20'}}>
              <div className="w-2.5 h-2.5 rounded-full" style={{background:s.color}}/>
            </div>
            <p className={`text-[28px] font-black font-mono leading-none ${s.text}`}>{s.value}</p>
            <p className="text-[9px] font-black text-slate-500 uppercase tracking-wide mt-1.5">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Row 3: ประวัติล่าสุด + รายการเบิกเดือนนี้ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

        {/* ประวัติล่าสุด */}
         <div className="bg-white border border-slate-100 rounded-[22px] p-6 shadow-sm">
          <h4 className="text-[12px] font-black text-slate-800 uppercase tracking-widest flex items-center gap-2 mb-4">
            <History size={14} className="text-[#f56522]"/> ประวัติล่าสุด
          </h4>
          {recentReqs.length===0 ? (
            <div className="py-8 text-center text-slate-300"><ClipboardList size={28} className="mx-auto opacity-40 mb-2"/><p className="text-[11px]">ไม่มีประวัติ</p></div>
          ) : (
            <div className="space-y-2">
              {recentReqs.map(req=>{
                const itemsList=req.items||[];
                const meta=statusMeta(req.status);
                const isDone=req.status==='canceled'||req.status==='rejected';
                return (
                  <div key={req.id} onClick={() => setViewOrderDetails && setViewOrderDetails(req)}
                    className={`group flex items-center gap-3 p-3 rounded-[14px] border transition-all
                      ${isDone?'border-slate-100 bg-slate-50/50 opacity-60':'border-slate-100 bg-slate-50/30'}
                      ${setViewOrderDetails ? 'cursor-pointer hover:border-orange-200 hover:shadow-sm' : ''}`}>
                    <div className={`w-2 h-2 rounded-full shrink-0 ${meta.dot}`}/>
                    <div className="flex-1 min-w-0">
                      <p className="text-[12px] font-bold text-slate-800 truncate">
                        {req.requesterName} — {itemsList.slice(0,2).map(i=>`${i.productName} ×${i.quantity}`).join(', ')}
                        {itemsList.length>2&&<span className="text-slate-400 text-[10px]"> +{itemsList.length-2}</span>}
                      </p>
                      <p className="text-[10px] text-slate-400 mt-0.5 font-mono">
                        {req.timestamp?.seconds?new Date(req.timestamp.seconds*1000).toLocaleDateString('th-TH',{day:'numeric',month:'short',year:'2-digit'}):'-'}
                      </p>
                    </div>
                    <span className={`text-[9px] font-black px-2 py-0.5 rounded-full shrink-0 ${meta.cls}`}>{meta.label}</span>
                    {setViewOrderDetails && <ChevronRight size={12} className="text-slate-300 group-hover:text-slate-500 shrink-0"/>}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* รายการเบิกเดือนนี้ — table แผน vs จริง */}
        <div className="bg-white border border-slate-100 rounded-[22px] p-6 shadow-sm">
          <div className="flex justify-between items-center mb-4">
            <h4 className="text-[12px] font-black text-slate-800 uppercase tracking-widest flex items-center gap-2">
              <Calendar size={14} className="text-[#f56522]"/> {selMonth==='all' ? 'รายการเบิกทั้งปีงบ' : 'รายการเบิกเดือนนี้'}
            </h4>
            <div className="relative">
              <select value={selMonth} onChange={e=>setSelMonth(e.target.value)}
                className="text-[11px] font-bold border border-slate-200 rounded-[10px] px-3 py-1.5 bg-slate-50 outline-none focus:border-[#f56522] cursor-pointer appearance-none pr-7">
                <option value="all">ทั้งปีงบ</option>
                {MONTHS_TH.map((m,i)=><option key={i} value={String(i)}>{m}</option>)}
              </select>
              <ChevronDown size={11} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"/>
            </div>
          </div>
          {monthItems.length===0 ? (
            <div className="py-8 text-center text-slate-300"><Package size={28} className="mx-auto opacity-40 mb-2"/><p className="text-[11px]">{selMonth==='all'?'ไม่มีการเบิกในปีงบนี้':'ไม่มีการเบิกเดือนนี้'}</p></div>
          ) : (
            <>
              <div className="grid grid-cols-[1fr_56px_56px] gap-2 pb-2 border-b border-slate-100 mb-1">
                <span className="text-[10px] font-black text-slate-400 uppercase">สินค้า</span>
                <span className="text-[10px] font-black text-blue-400 uppercase text-right">แผน</span>
                <span className="text-[10px] font-black text-[#f56522] uppercase text-right">จริง</span>
              </div>
              <div className="max-h-[200px] overflow-y-auto custom-scrollbar">
                {monthItems.map((item,i)=>(
                  <div key={i} className="grid grid-cols-[1fr_56px_56px] gap-2 py-2 border-b border-slate-50 last:border-0 items-center">
                    <span className="text-[12px] font-semibold text-slate-700 truncate pr-1">{item.name}</span>
                    <span className={`text-[13px] font-black font-mono text-right ${item.planned>0?'text-blue-500':'text-slate-300'}`}>{item.planned>0?item.planned:'—'}</span>
                    <span className={`text-[13px] font-black font-mono text-right ${item.actual>0?'text-[#f56522]':'text-slate-300'}`}>{item.actual>0?item.actual:'—'}</span>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-[1fr_56px_56px] gap-2 pt-3 border-t-2 border-slate-100 mt-1">
                <span className="text-[11px] font-black text-slate-500 uppercase">รวม</span>
                <span className="text-[14px] font-black font-mono text-blue-500 text-right">{monthPlannedTotal>0?monthPlannedTotal:'—'}</span>
                <span className="text-[14px] font-black font-mono text-[#f56522] text-right">{monthItemTotal>0?monthItemTotal:'—'}</span>
              </div>
            </>
          )}
        </div>
      </div>


    </div>
  );
};

// ============================================
// InventoryOverview — สินค้าคงคลังบนหน้าแรก Admin (การ์ดเต็มความกว้าง + ตัวกรองสถานะ)
// ============================================
const LOW_STOCK_THRESHOLD = 10;

const stockStatus = (p) => {
  if (p.active === false) return 'hidden';
  if ((p.stock || 0) === 0) return 'empty';
  if (p.stock < LOW_STOCK_THRESHOLD) return 'low';
  return 'ok';
};

const STOCK_STATUS_STYLE = {
  ok:     { label: 'พร้อมเบิก', num: 'text-emerald-600', pill: 'bg-emerald-50 text-emerald-600', bar: 'bg-emerald-500' },
  low:    { label: 'ใกล้หมด',  num: 'text-amber-600',   pill: 'bg-amber-50 text-amber-600',     bar: 'bg-amber-500' },
  empty:  { label: 'หมด',      num: 'text-rose-500',    pill: 'bg-rose-50 text-rose-500',       bar: 'bg-rose-500' },
  hidden: { label: 'ปิดเบิก',   num: 'text-slate-400',   pill: 'bg-slate-100 text-slate-500',    bar: 'bg-slate-400' },
};

const InventoryOverview = ({ products, onViewAll }) => {
  const [filter, setFilter] = React.useState('all');
  const [search, setSearch] = React.useState('');

  const counts = React.useMemo(() => {
    const c = { all: products.length, ok: 0, low: 0, empty: 0, hidden: 0 };
    products.forEach(p => { c[stockStatus(p)] += 1; });
    return c;
  }, [products]);

  // เรียงของเหลือเยอะสุดขึ้นก่อน (เท่ากันเรียงตามชื่อ)
  const list = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return products
      .filter(p => filter === 'all' || stockStatus(p) === filter)
      .filter(p => !q || (p.name || '').toLowerCase().includes(q) || (p.code || '').toLowerCase().includes(q))
      .sort((a, b) => (b.stock || 0) - (a.stock || 0) || (a.name || '').localeCompare(b.name || '', 'th'));
  }, [products, filter, search]);

  const chips = [
    { id: 'all', label: 'ทั้งหมด' },
    { id: 'ok', label: STOCK_STATUS_STYLE.ok.label },
    { id: 'low', label: `${STOCK_STATUS_STYLE.low.label} (<${LOW_STOCK_THRESHOLD})` },
    { id: 'empty', label: STOCK_STATUS_STYLE.empty.label },
    { id: 'hidden', label: STOCK_STATUS_STYLE.hidden.label },
  ];

  return (
    <div className="bg-white border border-slate-100 rounded-[22px] p-4 sm:p-6 shadow-sm">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">📦 สินค้าคงคลัง</p>
          <p className="text-[13px] font-bold text-slate-700 mt-0.5">
            {counts.all} รายการ
            {counts.low > 0 && <span className="text-amber-600"> · ใกล้หมด {counts.low}</span>}
            {counts.empty > 0 && <span className="text-rose-500"> · หมด {counts.empty}</span>}
          </p>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-56">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="ค้นหาสินค้า"
              className="w-full bg-slate-50 border border-slate-200 rounded-[12px] pl-8 pr-3 py-2 text-[12px] font-semibold outline-none focus:border-[#f56522]" />
          </div>
          <button onClick={onViewAll} className="shrink-0 text-[11px] font-bold text-[#f56522] hover:underline">ดูทั้งหมด →</button>
        </div>
      </div>

      {/* Status filters */}
      <div className="flex flex-wrap gap-2 mb-4">
        {chips.map(c => (
          <button key={c.id} onClick={() => setFilter(c.id)}
            className={`px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all ${filter === c.id ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300'}`}>
            {c.label} <span className={filter === c.id ? 'text-white/60' : 'text-slate-400'}>{counts[c.id]}</span>
          </button>
        ))}
      </div>

      {/* Cards */}
      {list.length === 0 ? (
        <p className="text-[12px] text-slate-300 text-center py-10">ไม่มีสินค้า</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-3">
          {list.map(p => {
            const st = stockStatus(p);
            const style = STOCK_STATUS_STYLE[st];
            const img = productImage(p);
            const dim = st === 'hidden' || st === 'empty';
            return (
              <div key={p.id} className={`flex items-center gap-3 p-3 rounded-[16px] border ${st === 'low' ? 'border-amber-200 bg-amber-50/30' : st === 'empty' ? 'border-rose-100 bg-rose-50/30' : 'border-slate-100 bg-white'}`}>
                <div className={`w-14 h-14 rounded-[12px] overflow-hidden shrink-0 bg-slate-50 border border-slate-100 flex items-center justify-center ${dim ? 'opacity-50' : ''}`}>
                  {img ? <img src={img} alt={p.name} className="w-full h-full object-cover" /> : <Package size={20} className="text-slate-300" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className={`text-[13px] font-bold leading-snug line-clamp-2 ${dim ? 'text-slate-400' : 'text-slate-800'}`} title={p.name}>{p.name}</p>
                  <span className={`inline-block mt-1 text-[10px] font-black px-2 py-0.5 rounded-full ${style.pill}`}>{style.label}</span>
                </div>
                <div className="text-right shrink-0">
                  <p className={`text-[22px] font-black font-mono leading-none ${style.num}`}>{(p.stock || 0).toLocaleString()}</p>
                  <p className="text-[11px] font-semibold text-slate-400 mt-1">{p.unit}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

// ============================================
// AdminDashboard
// ============================================
export const AdminDashboard = ({ data, products, departments, requests, allUsers, sales, lang, t, currentYearKey: mainYearKey, yearlyQuotas, setActiveTab, setIsSidebarOpen, setViewOrderDetails, setRequestFilter, setIsCartOpen, setPendingOrderToOpen, onExport, db, APP_ID, firestoreDoc, onSnapshot, procurementSettings, budgetHistory }) => {

  const goTo = (tab, filter='all') => { setActiveTab(tab); setIsSidebarOpen(false); if(setRequestFilter) setRequestFilter(filter); if(setIsCartOpen) setIsCartOpen(false); };
  const goToPending = () => { setActiveTab('requests'); setIsSidebarOpen(false); if(setRequestFilter) setRequestFilter('pending'); if(setIsCartOpen) setIsCartOpen(false); };

  // ── state — ต้องอยู่ก่อน early return ──
  const [selectedDept, setSelectedDept] = React.useState(null);
  const [openDept,     setOpenDept]     = React.useState(null);
  // ปีงบที่กำลังดูทั้งหน้า — ค่าเริ่มต้นคือปีหลักของระบบ เลือกปีอื่นได้ที่หัวหน้า
  // ใบเบิก/ใบขายทุกใบนับเข้าปีงบตามวันที่ของใบ ดังนั้นเลือกปีไหนก็เห็นงบ ยอดใช้ และยอดขายของปีนั้น
  const [viewYear,     setViewYear]     = React.useState(String(mainYearKey));
  const currentYearKey = viewYear;
  const [filterYear,   setFilterYear]   = React.useState(currentYearKey);
  React.useEffect(() => { setFilterYear(viewYear); }, [viewYear]);
  const [filterDept,   setFilterDept]   = React.useState(Object.keys(departments)[0] || '');
  const mainFsm = getFiscalStartMonth(procurementSettings, mainYearKey);
  const todayFY = String(getFiscalYear(new Date(), mainFsm));
  const yearOptions = React.useMemo(() => {
    const set = new Set([String(mainYearKey), todayFY]);
    (requests || []).forEach(r => { if (r.timestamp?.seconds) set.add(String(getFiscalYear(new Date(r.timestamp.seconds*1000), mainFsm))); });
    (sales || []).forEach(x => { if (x.timestamp?.seconds) set.add(String(getFiscalYear(new Date(x.timestamp.seconds*1000), mainFsm))); });
    Object.keys(yearlyQuotas || {}).forEach(k => { const y = k.split('_')[1]; if (/^\d{4}$/.test(y || '')) set.add(y); });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [requests, sales, yearlyQuotas, mainYearKey, todayFY, mainFsm]);
  const [deptProcurementPlan, setDeptProcurementPlan] = React.useState(null);

  // ── ดึง procurementPlan ของแผนกที่เลือก ──
  React.useEffect(() => {
    if (!db || !onSnapshot || !filterDept || !filterYear) return;
    const planDocId = `${filterDept}_${filterYear}`;
    const unsub = onSnapshot(
      firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'procurementPlans', planDocId),
      (snap) => { setDeptProcurementPlan(snap.exists() ? snap.data() : null); }
    );
    return () => unsub();
  }, [db, onSnapshot, filterDept, filterYear, firestoreDoc, APP_ID]);

  // ── คำนวณสรุปการเบิกจ่ายจริงรายแผนก (DISPATCHED) สำหรับปีงบปัจจุบัน ──
  const fsm = getFiscalStartMonth(procurementSettings, currentYearKey);
  const deptUsageBreakdown = React.useMemo(() => {
    const map = {};
    (requests || []).forEach(r => {
      if (r.status !== 'DISPATCHED') return;
      if (!isInFiscalYear(r.timestamp, currentYearKey, fsm)) return;
      const deptId = r.dept;
      if (!deptId) return;
      if (!map[deptId]) {
        map[deptId] = { itemsMap: {}, totalPieces: 0 };
      }
      getEffectiveItems(r).forEach(it => {
        const pName = it.productName || it.name || 'สินค้า';
        const qty = Number(it.quantity || it.qty || 0);
        const price = Number(it.price ?? it.unitPrice ?? 0);
        const val = Number(it.totalPrice != null ? it.totalPrice : (price * qty));
        if (!map[deptId].itemsMap[pName]) {
          map[deptId].itemsMap[pName] = { name: pName, qty: 0, val: 0 };
        }
        map[deptId].itemsMap[pName].qty += qty;
        map[deptId].itemsMap[pName].val += val;
        map[deptId].totalPieces += qty;
      });
    });
    return map;
  }, [requests, currentYearKey, fsm]);

  // ── Pie data & ข้อมูลใช้งบแต่ละแผนก ──
  const COLORS = ['#f56522','#2563eb','#0d9488','#7c3aed','#d97706','#e11d48'];
  const deptBudgets = React.useMemo(() =>
    Object.entries(departments).map(([id,d],i) => {
      const quota = yearlyQuotas[`${id}_${currentYearKey}`]?.quota || 0;
      const spent = sumRequests(requests, { dept: id, yearKey: currentYearKey, fsm });
      // ใบที่ส่ง/อนุมัติแล้วแต่ยังไม่จ่ายของ — ยังไม่นับใน "ใช้ไป" แต่ระบบนับเป็นงบผูกพันตอนเช็คเกินงบ
      const pending = sumRequests(requests, { dept: id, yearKey: currentYearKey, fsm, statuses: ['pending', 'APPROVED'] });
      const usage = deptUsageBreakdown[id];
      const itemsList = usage ? Object.values(usage.itemsMap).sort((a,b) => b.qty - a.qty) : [];
      const totalPieces = usage ? usage.totalPieces : 0;
      return { 
        id, 
        name: d.name||id, 
        quota, 
        spent, 
        pending,
        color: COLORS[i%COLORS.length],
        itemsList,
        kindsCount: itemsList.length,
        totalPieces
      };
    }).filter(d => d.quota > 0 || d.spent > 0 || d.pending > 0)
      .sort((a, b) => (b.spent + b.pending) - (a.spent + a.pending)),
  [departments, yearlyQuotas, currentYearKey, deptUsageBreakdown, requests, fsm]);

  const totalBudget = deptBudgets.reduce((s,d)=>s+d.quota, 0);
  const totalSpent  = deptBudgets.reduce((s,d)=>s+d.spent, 0);
  const totalPending = deptBudgets.reduce((s,d)=>s+d.pending, 0);
  const selDeptColor = COLORS[Object.keys(departments).indexOf(filterDept) % COLORS.length];

  // ── ยอดขายรวมของปีงบปัจจุบัน (การขายไม่ตัดงบแผนก เก็บเป็นยอดเงินแยก) ──
  const saleSummary = React.useMemo(() => {
    const rows = (sales || []).filter(s => isInFiscalYear(s.timestamp, currentYearKey, fsm));
    const amount = rows.reduce((sum, s) => sum + (s.totalAmount || 0), 0);
    const qty = rows.reduce((sum, s) => sum + (s.totalQty ?? (s.items || []).reduce((q, i) => q + (i.quantity || 0), 0)), 0);
    return { amount, qty, count: rows.length };
  }, [sales, currentYearKey, fsm]);

  // ── งบคงเหลือรวมทุกแผนก ──
  const budgetRemaining = totalBudget - totalSpent;
  const spentPct = totalBudget > 0 ? Math.min(100, (totalSpent / totalBudget) * 100) : 0;

  // early return หลัง hooks ทั้งหมด
  if (!data) return null;

  // ── Solid Pie — วงเทาเต็ม, วาดสีตาม spent จริงของแต่ละแผนก ──
  const PieSolid = () => {
    const cx=110, cy=110, r=100;
    const totalForSlice = totalBudget;
    let cum=-90;
    const polar = (a,rad) => ({ x: cx+rad*Math.cos(a*Math.PI/180), y: cy+rad*Math.sin(a*Math.PI/180) });
    const mkSlice = (a1,a2) => {
      if(a2-a1<0.01) return '';
      const p1=polar(a1,r), p2=polar(a2,r);
      const lg=a2-a1>180?1:0;
      return `M${cx},${cy} L${p1.x},${p1.y} A${r},${r},0,${lg},1,${p2.x},${p2.y}Z`;
    };

    // สีรุ้ง — หมุน hue เท่าๆ กันตามจำนวนแผนก
    const n = deptBudgets.length || 1;
    const getRainbow = (i) => {
      const hue = Math.round((i / n) * 360);
      return {
        light: `hsl(${hue},90%,65%)`,   // อ่อน — จุดกลาง radial
        mid:   `hsl(${hue},85%,52%)`,   // กลาง
        dark:  `hsl(${hue},80%,38%)`,   // เข้ม — ขอบนอก
        solid: `hsl(${hue},82%,48%)`,   // สีตัน (ใช้ใน legend/text)
      };
    };

    const spentSlices = deptBudgets.map((d,i) => {
      const angle = totalForSlice>0 ? (d.spent/totalForSlice)*360 : 0;
      const rb = getRainbow(i);
      const s = {...d, a1:cum, a2:cum+angle, gradId:`rg_${i}`, rb};
      cum+=angle; return s;
    });
    const sel = selectedDept ? spentSlices.find(d=>d.id===selectedDept) : null;

    return (
      <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4">
        <svg width="100%" viewBox="0 0 220 220" style={{maxWidth:200,flexShrink:0,overflow:'visible'}}>
          <defs>
            {spentSlices.map(s=>(
              <radialGradient key={s.gradId} id={s.gradId} cx="38%" cy="32%" r="70%">
                <stop offset="0%"   stopColor={s.rb.light}/>
                <stop offset="50%"  stopColor={s.rb.mid}/>
                <stop offset="100%" stopColor={s.rb.dark}/>
              </radialGradient>
            ))}
            <radialGradient id="rg_bg" cx="40%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#eef1f7"/>
              <stop offset="100%" stopColor="#dde2ec"/>
            </radialGradient>
          </defs>
          <circle cx={cx} cy={cy} r={r} fill="url(#rg_bg)"/>
          {spentSlices.map(s=>{
            const d = mkSlice(s.a1,s.a2);
            if(!d) return null;
            return (
              <path key={s.id} d={d} fill={`url(#${s.gradId})`}
                opacity={selectedDept && selectedDept!==s.id ? 0.25 : 1}
                style={{cursor:'pointer', transition:'opacity .25s, transform .25s',
                  filter: selectedDept===s.id
                    ? `drop-shadow(0 6px 18px ${s.rb.mid}aa)`
                    : `drop-shadow(0 2px 5px ${s.rb.dark}44)`,
                  transform: selectedDept===s.id ? 'scale(1.06)' : 'scale(1)',
                  transformOrigin:`${cx}px ${cy}px`}}
                onClick={()=>setSelectedDept(selectedDept===s.id ? null : s.id)}/>
            );
          })}
        </svg>

        <div className="w-full min-w-0 self-center">
          {sel ? (
            <div className="rounded-[16px] p-3 border-2 animate-in fade-in duration-200" style={{background:`${sel.rb.solid}10`,borderColor:`${sel.rb.solid}40`}}>
              <div className="flex items-start justify-between mb-2 gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-3 h-3 rounded-full shadow-sm shrink-0" style={{background:`linear-gradient(135deg,${sel.rb.light},${sel.rb.dark})`}}/>
                  <span className="text-[13px] font-black leading-tight" style={{color:sel.rb.solid}}>{sel.name}</span>
                </div>
                <button onClick={()=>setSelectedDept(null)}
                  className="w-6 h-6 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center shrink-0">
                  <X size={12} className="text-slate-500"/>
                </button>
              </div>
              <div className="space-y-1.5">
                {(()=>{
                  const fmtB = v => v>=1000000?`฿${(v/1000000).toFixed(2)}M`:v>=1000?`฿${(v/1000).toFixed(1)}K`:`฿${v.toLocaleString()}`;
                  return [
                  {l:'งบทั้งหมด',  v:fmtB(sel.quota),  c:'#1e293b'},
                  {l:'ใช้ไปแล้ว',  v:fmtB(sel.spent),  c:sel.rb.solid},
                  {l:'% ของงบรวม', v:`${totalBudget>0?Math.round(sel.spent/totalBudget*100):0}%`, c:sel.rb.solid},
                  {l:'% ที่ใช้',   v:`${sel.quota>0?Math.round(sel.spent/sel.quota*100):0}%`, c:sel.quota>0&&sel.spent/sel.quota>0.8?'#ef4444':sel.rb.solid},
                  ].map((x,i)=>(
                    <div key={i} className="flex justify-between items-center gap-2">
                      <span className="text-[11px] text-slate-500 font-semibold shrink-0">{x.l}</span>
                      <span className="text-[13px] font-black font-mono" style={{color:x.c}}>{x.v}</span>
                    </div>
                  ));
                })()}
                <div className="h-1.5 rounded-full overflow-hidden mt-1" style={{background:`${sel.rb.solid}20`}}>
                  <div className="h-full rounded-full transition-all duration-500"
                    style={{width:`${sel.quota>0?Math.min(sel.spent/sel.quota*100,100):0}%`,
                      background:`linear-gradient(90deg,${sel.rb.light},${sel.rb.dark})`}}/>
                </div>
                <div className="flex justify-between items-center gap-2">
                  <span className="text-[11px] text-slate-500 font-semibold shrink-0">คงเหลือ</span>
                  <span className="text-[13px] font-black font-mono text-emerald-600">{(sel.quota-sel.spent)>=1000000?`฿${((sel.quota-sel.spent)/1000000).toFixed(2)}M`:(sel.quota-sel.spent)>=1000?`฿${((sel.quota-sel.spent)/1000).toFixed(1)}K`:`฿${(sel.quota-sel.spent).toLocaleString()}`}</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="w-full">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">งบรวมทั้งหมด</p>
              <p className="font-black font-mono text-slate-800 mb-1" style={{fontSize: totalBudget >= 1000000 ? '16px' : totalBudget >= 100000 ? '18px' : '22px'}}>฿{totalBudget.toLocaleString()}</p>
              <p className="text-[11px] text-slate-400 mb-3">ใช้รวม {totalSpent>=1000000?`฿${(totalSpent/1000000).toFixed(1)}M`:totalSpent>=1000?`฿${(totalSpent/1000).toFixed(1)}K`:`฿${totalSpent.toLocaleString()}`} ({totalBudget>0?Math.round(totalSpent/totalBudget*100):0}%)</p>
              <div className="p-3 bg-slate-50 rounded-[14px] border border-slate-100/80">
                <p className="text-[11px] font-bold text-slate-600 flex items-center gap-1.5">
                  <span className="inline-block w-2 h-2 rounded-full bg-[#f56522] animate-pulse"/>
                  กดที่สีในกราฟเพื่อดูรายละเอียด
                </p>
                <p className="text-[10px] text-slate-400 mt-1">คลิกส่วนสีใน Pie Chart เพื่อดูงบประมาณและการใช้งานของแผนกนั้นๆ</p>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-6xl mx-auto space-y-5 animate-in fade-in duration-500 pb-20">

      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-end gap-3">
        <div>
          <h3 className="text-xl sm:text-2xl font-black text-slate-800 uppercase flex items-center gap-3">
            <Layers className="text-[#f56522]" size={26}/> {t.controlCenter}
          </h3>
          <p className="text-[12px] font-bold text-slate-400 mt-1">{t.realtimeOverview}</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[11px] font-black text-slate-500">📅 ปีงบ</span>
          <div className="relative">
            <select value={viewYear} onChange={e => setViewYear(e.target.value)}
              className="text-[13px] font-black border border-slate-200 rounded-[12px] pl-3 pr-8 py-2 bg-white outline-none focus:border-[#f56522] cursor-pointer appearance-none shadow-sm">
              {yearOptions.map(y => (
                <option key={y} value={y}>{y}{y === todayFY ? ' (วันนี้)' : ''}{y === String(mainYearKey) ? ' ⭐' : ''}</option>
              ))}
            </select>
            <ChevronDown size={13} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"/>
          </div>
        </div>
      </div>

      {viewYear !== todayFY && (
        <div className="bg-blue-50 border border-blue-200 rounded-[14px] px-4 py-2.5 flex items-center justify-between gap-3 flex-wrap">
          <p className="text-[12px] font-bold text-blue-700">
            กำลังดูปีงบ {viewYear} · วันนี้อยู่ปีงบ {todayFY} — ใบเบิกและยอดขายที่ลงวันที่ตั้งแต่ปีงบ {todayFY} จะไม่อยู่ในตัวเลขนี้
          </p>
          <button onClick={() => setViewYear(todayFY)} className="text-[11px] font-black text-blue-700 bg-white border border-blue-200 hover:bg-blue-100 px-3 py-1 rounded-full">
            ดูปีงบ {todayFY}
          </button>
        </div>
      )}

      {totalBudget === 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-[16px] px-4 py-3 flex items-start gap-3">
          <span className="text-[18px] leading-none mt-0.5">⚠️</span>
          <div>
            <p className="text-[13px] font-black text-amber-800">ปีงบ {currentYearKey} ยังไม่ได้ตั้งงบประมาณ</p>
            <p className="text-[11px] text-amber-700 mt-0.5 leading-relaxed">
              ใบเบิกที่ลงวันที่ตั้งแต่ต้นปีงบนี้นับในปี {currentYearKey} ไม่ใช่ปีก่อนหน้า ตัวเลขจึงเริ่มจาก 0 ·
              ตั้งงบได้ที่ ตั้งค่า → วงจรปีงบ + งบประมาณ · ดูปีเก่าได้ที่ "ข้อมูลรายแผนก" ด้านล่าง
            </p>
          </div>
        </div>
      )}

      {/* ── Stat cards: รออนุมัติ · งบรวม · งบคงเหลือ · มูลค่าสต็อก · ยอดขาย ── */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">

        {/* 1. ใบเบิกรออนุมัติ */}
        <div onClick={goToPending}
          className="relative bg-gradient-to-br from-[#f56522] to-orange-500 rounded-[20px] p-5 cursor-pointer shadow-lg shadow-orange-200/50 hover:shadow-xl hover:scale-[1.02] transition-all overflow-hidden col-span-2 lg:col-span-1">
          <div className="absolute -right-4 -bottom-4 w-20 h-20 rounded-full bg-white/10"/>
          <p className="text-[10px] font-black text-white/70 uppercase tracking-widest mb-2">ใบเบิกรออนุมัติ</p>
          <p className="text-[42px] font-black font-mono text-white leading-none">{data.pendingCount}</p>
          <p className="text-[11px] font-semibold text-white/60 mt-2">{'→'} กดเพื่อดูรายการ</p>
        </div>

        {/* 2. งบรวมทั้งหมด */}
        <div className="bg-white border border-slate-100 rounded-[20px] p-5 shadow-sm">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">งบรวมทั้งหมด</p>
          <p className="text-[22px] font-black font-mono text-slate-800 leading-none truncate">
            ฿{totalBudget >= 1000000 ? `${(totalBudget/1000000).toFixed(1)}M` : totalBudget >= 1000 ? `${(totalBudget/1000).toFixed(0)}K` : totalBudget.toLocaleString()}
          </p>
          <p className="text-[10px] font-bold text-slate-400 mt-2">ปีงบ {currentYearKey}</p>
        </div>

        {/* 3. งบคงเหลือ (มีแถบใช้ไปแล้ว) */}
        <div className="bg-white border border-slate-100 rounded-[20px] p-5 shadow-sm">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">งบคงเหลือ</p>
          <p className={`text-[22px] font-black font-mono leading-none truncate ${budgetRemaining < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
            ฿{Math.abs(budgetRemaining) >= 1000000 ? `${budgetRemaining < 0 ? '-' : ''}${(Math.abs(budgetRemaining)/1000000).toFixed(1)}M` : Math.abs(budgetRemaining) >= 1000 ? `${budgetRemaining < 0 ? '-' : ''}${(Math.abs(budgetRemaining)/1000).toFixed(0)}K` : budgetRemaining.toLocaleString()}
          </p>
          <div className="mt-2 h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div className={`h-full rounded-full transition-all ${spentPct >= 90 ? 'bg-rose-500' : 'bg-[#f56522]'}`} style={{width:`${spentPct}%`}}/>
          </div>
          <p className="text-[10px] font-bold text-slate-400 mt-1">ใช้ไป ฿{totalSpent.toLocaleString()} · {Math.round(spentPct)}%</p>
        </div>

        {/* 4. มูลค่าสินค้าในสต็อก */}
        <div onClick={() => goTo('inventory')}
          className="bg-white border border-slate-100 rounded-[20px] p-5 shadow-sm cursor-pointer hover:border-slate-200 hover:shadow-md transition-all">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">มูลค่าสินค้าในสต็อก</p>
          <p className="text-[22px] font-black font-mono text-slate-800 leading-none truncate">฿{(data.totalInvValue||0).toLocaleString()}</p>
          <p className="text-[10px] font-bold text-slate-400 mt-2">ราคาเบิก × จำนวนคงเหลือ · ดูทั้งหมด {'→'}</p>
        </div>
        {/* 5. ยอดขาย */}
        <div onClick={() => goTo('requests', 'sale')}
          className="bg-white border border-indigo-100 rounded-[20px] p-5 shadow-sm cursor-pointer hover:border-indigo-300 hover:shadow-md transition-all">
          <p className="text-[10px] font-black text-indigo-400 uppercase tracking-widest mb-2">ยอดขายรวม</p>
          <p className="text-[22px] font-black font-mono text-indigo-600 leading-none truncate">฿{saleSummary.amount.toLocaleString()}</p>
          <p className="text-[10px] font-bold text-slate-400 mt-2">
            {saleSummary.count} ใบ · {saleSummary.qty.toLocaleString()} ชิ้น · ดูรายการ {'→'}
          </p>
        </div>

      </div>

      {/* ── Main 2-column: Pie (7) + Budget bars (5) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">

        {/* คอลัมน์ซ้าย: Pie + Stock card + Recent orders */}
        <div className="lg:col-span-7 flex flex-col gap-4">

          {/* Pie chart */}
          <div className="bg-white border border-slate-100 rounded-[22px] p-5 sm:p-6 shadow-sm">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-5">ภาพรวมงบประมาณทุกแผนก</p>
            {totalBudget === 0
              ? <p className="text-[12px] text-slate-300 text-center py-12">ยังไม่มีการตั้งงบประมาณ</p>
              : <PieSolid/>}
          </div>

          {/* รายการล่าสุด */}
          <div className="bg-white border border-slate-100 rounded-[22px] p-5 shadow-sm">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">รายการล่าสุด</p>
            {data.pendingRequests.length===0
              ? <p className="text-[12px] text-slate-300 text-center py-6">{t.noNoPending}</p>
              : <div className="space-y-2">
                  {data.pendingRequests.slice(0,5).map(o=>(
                    <div key={o.id}
                      onClick={e=>{e.stopPropagation();goToPending();if(setPendingOrderToOpen)setPendingOrderToOpen(o);}}
                      className="flex items-center gap-3 px-4 py-3 rounded-[14px] bg-slate-50 hover:bg-orange-50 cursor-pointer transition-all border-l-[3px] border-[#f56522]">
                      <div className="flex-1 min-w-0">
                        <p className="text-[12px] font-bold text-slate-800 truncate">{o.requesterName}</p>
                        <p className="text-[10px] text-slate-400 truncate">{departments[o.dept]?.name} · {(o.items||[]).slice(0,1).map(i=>`${i.productName} x${i.quantity}`).join('')}</p>
                      </div>
                      <span className="text-[9px] font-black text-[#f56522] bg-orange-100 px-2 py-1 rounded-full shrink-0">รออนุมัติ</span>
                    </div>
                  ))}
                </div>
            }
          </div>
        </div>

        {/* คอลัมน์ขวา: Budget bars scrollable */}
        <div className="lg:col-span-5">
          <div className="bg-white border border-slate-100 rounded-[22px] shadow-sm overflow-hidden">
            <div className="px-5 pt-5 pb-3 border-b border-slate-50">
              <div className="flex justify-between items-start gap-3">
                <div>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">การใช้งบประมาณรายแผนก</p>
                  <p className="text-[11px] font-bold text-slate-500 mt-0.5">ปีงบประมาณ {currentYearKey}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-[12px] font-black font-mono text-[#f56522]">
                    ฿{totalSpent>=1000000?`${(totalSpent/1000000).toFixed(1)}M`:totalSpent.toLocaleString()}
                    <span className="text-[10px] font-bold text-slate-400"> / ฿{totalBudget>=1000000?`${(totalBudget/1000000).toFixed(1)}M`:totalBudget.toLocaleString()}</span>
                  </p>
                  <p className={`text-[11px] font-bold font-mono ${totalBudget-totalSpent<0?'text-rose-500':'text-emerald-600'}`}>
                    คงเหลือ ฿{(totalBudget-totalSpent)>=1000000?`${((totalBudget-totalSpent)/1000000).toFixed(1)}M`:(totalBudget-totalSpent).toLocaleString()}
                  </p>
                  {totalPending > 0 && (
                    <p className="text-[11px] font-bold font-mono text-amber-600">⏳ รอจ่าย ฿{totalPending.toLocaleString()}</p>
                  )}
                </div>
              </div>
            </div>

            <div className="overflow-y-auto max-h-[560px] divide-y divide-slate-50">
              {deptBudgets.length === 0 ? (
                <p className="text-[12px] text-slate-300 text-center py-8">ไม่มีข้อมูลแผนก</p>
              ) : deptBudgets.map(d => {
                const isOpen = openDept === d.id;
                const pctOfQuota = d.quota > 0 ? Math.round((d.spent / d.quota) * 100) : 0;
                const barWidth = d.quota > 0 ? Math.min(100, Math.max(d.spent > 0 ? 3 : 0, pctOfQuota)) : 0;
                return (
                  <div key={d.id}>
                    <div onClick={() => setOpenDept(isOpen ? null : d.id)}
                      className="flex items-center gap-3 px-5 py-3.5 cursor-pointer hover:bg-slate-50/80 transition-colors">
                      <span className={`text-[9px] text-slate-300 transition-transform shrink-0 ${isOpen?'rotate-90':''}`}>&#9658;</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <p className="text-[13px] font-bold text-slate-800 truncate">{d.name}</p>
                          <span className={`text-[11px] font-black font-mono shrink-0 ${pctOfQuota>=100?'text-rose-500':pctOfQuota>=80?'text-amber-600':'text-slate-400'}`}>{pctOfQuota}%</span>
                        </div>
                        <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div className={`h-full rounded-full transition-all duration-500 ${pctOfQuota>=100?'bg-rose-500':pctOfQuota>=80?'bg-amber-500':'bg-gradient-to-r from-orange-400 to-[#f56522]'}`} style={{width:`${barWidth}%`}}/>
                        </div>
                        <div className="flex justify-between mt-2 gap-1">
                          <div>
                            <p className="text-[9px] font-bold text-slate-400 leading-none mb-0.5">ใช้ไป</p>
                            <p className="text-[12px] font-black font-mono text-[#f56522] leading-none">{d.spent>=1000000?`฿${(d.spent/1000000).toFixed(1)}M`:d.spent>=1000?`฿${(d.spent/1000).toFixed(0)}K`:`฿${d.spent.toLocaleString()}`}</p>
                          </div>
                          <div className="text-center">
                            <p className="text-[9px] font-bold text-slate-400 leading-none mb-0.5">คงเหลือ</p>
                            <p className={`text-[12px] font-black font-mono leading-none ${d.quota-d.spent<0?'text-rose-500':'text-emerald-600'}`}>{Math.abs(d.quota-d.spent)>=1000000?`${d.quota-d.spent<0?'-':''}฿${(Math.abs(d.quota-d.spent)/1000000).toFixed(1)}M`:Math.abs(d.quota-d.spent)>=1000?`${d.quota-d.spent<0?'-':''}฿${(Math.abs(d.quota-d.spent)/1000).toFixed(0)}K`:`฿${(d.quota-d.spent).toLocaleString()}`}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-[9px] font-bold text-slate-400 leading-none mb-0.5">งบ</p>
                            <p className="text-[12px] font-black font-mono text-slate-600 leading-none">{d.quota>=1000000?`฿${(d.quota/1000000).toFixed(1)}M`:d.quota>=1000?`฿${(d.quota/1000).toFixed(0)}K`:`฿${d.quota.toLocaleString()}`}</p>
                          </div>
                        </div>
                        {d.pending > 0 && (
                          <p className="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-100 rounded-[8px] px-2 py-1 mt-1.5">
                            ⏳ รอจ่ายของอีก ฿{d.pending.toLocaleString()} <span className="font-semibold text-amber-600">(ยังไม่นับใน "ใช้ไป") · คงเหลือหลังรอจ่าย ฿{(d.quota - d.spent - d.pending).toLocaleString()}</span>
                          </p>
                        )}
                        <p className="text-[9px] text-slate-400 mt-1.5 font-medium">{d.kindsCount} ชนิด{d.totalPieces > 0 ? ` · ${d.totalPieces.toLocaleString()} ชิ้น` : ''}</p>
                      </div>
                    </div>
                    {isOpen && (
                      <div className="bg-slate-50/80 mx-4 mb-3 rounded-[12px] p-3 border border-slate-100 divide-y divide-slate-100 animate-in fade-in duration-200">
                        {d.itemsList.length === 0
                          ? <p className="text-[11px] text-slate-400 py-2 text-center">ยังไม่มีรายการเบิกจ่ายในปีงบประมาณนี้</p>
                          : d.itemsList.map(it => (
                            <div key={it.name} className="flex items-center justify-between gap-2 py-1.5 text-[11px]">
                              <span className="font-semibold text-slate-600 truncate flex-1">{it.name}</span>
                              <span className="font-mono text-slate-400 shrink-0">฿{Math.round(it.val).toLocaleString()}</span>
                              <span className="font-black font-mono text-slate-700 shrink-0 min-w-[55px] text-right">{it.qty.toLocaleString()} ชิ้น</span>
                            </div>
                          ))
                        }
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* สินค้าคงคลัง เต็มความกว้าง */}
      <InventoryOverview products={products} onViewAll={() => goTo('inventory')} />

      {/* Section ข้อมูลรายแผนก */}
      <div className="border-t-2 border-slate-100 pt-5">
        <div className="mb-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-1 h-6 bg-[#f56522] rounded-full shrink-0"/>
            <span className="text-[13px] font-black text-slate-800 uppercase tracking-widest">ข้อมูลรายแผนก</span>
          </div>
          <div className="flex gap-2 flex-wrap">
            <div className="relative shrink-0">
              <select value={filterYear} onChange={e=>setFilterYear(e.target.value)}
                className="text-[11px] font-bold border border-slate-200 rounded-[10px] px-3 py-2 bg-white outline-none focus:border-[#f56522] cursor-pointer appearance-none pr-7">
                {yearOptions.map(y=><option key={y}>{y}</option>)}
              </select>
              <ChevronDown size={10} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"/>
            </div>
            <div className="relative flex-1 min-w-0">
              <select value={filterDept} onChange={e=>setFilterDept(e.target.value)}
                className="w-full text-[11px] font-bold border border-slate-200 rounded-[10px] px-3 py-2 bg-white outline-none focus:border-[#f56522] cursor-pointer appearance-none pr-7 truncate">
                {Object.entries(departments).map(([id,d])=><option key={id} value={id}>{d.name||id}</option>)}
              </select>
              <ChevronDown size={10} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"/>
            </div>
          </div>
        </div>
        <DeptUserDashboard
          deptId={filterDept}
          filterYear={parseInt(filterYear)}
          departments={departments}
          requests={requests}
          yearlyQuotas={yearlyQuotas}
          products={products}
          lang={lang}
          t={t}
          currentYearKey={filterYear}
          procurementPlan={deptProcurementPlan}
          procurementSettings={procurementSettings}
          setViewOrderDetails={setViewOrderDetails}
        />
      </div>
    </div>
  );
};



// ============================================
// UserDashboard
// ============================================
export const UserDashboard = ({
  data, stats, requests, userData, departments, lang, t,
  isMyBudget, setActiveTab, setIsSidebarOpen, setViewOrderDetails,
  onDownload, user, sales, setRequestFilter,
  procurementPlan, products, yearlyQuotas, currentYearKey, procurementSettings,
  adminBatches,
}) => {
  const currentYear  = new Date().getFullYear()+543;
  const deptId = userData?.dept;
  const filterYear = currentYearKey;
  const fsm = getFiscalStartMonth(procurementSettings, filterYear);
  const MONTHS_TH = Array.from({length:12}, (_,i) => {
    const calM = (fsm + i) % 12;
    return ['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'][calM];
  });
  const fiscalToCalMonth = (fi) => (fsm + fi) % 12;
  const calToFiscalMonth = (cm) => (cm - fsm + 12) % 12;
  const currentMonth = calToFiscalMonth(new Date().getMonth());
  const [selMonth, setSelMonth] = React.useState(String(currentMonth));

  const totalBudget = React.useMemo(() => {
    const key = `${deptId}_${currentYearKey}`;
    return yearlyQuotas?.[key]?.quota || data?.quota || 0;
  }, [yearlyQuotas, deptId, currentYearKey, data?.quota]);

  const pct = totalBudget > 0 ? Math.min(Math.round(((data?.spent||0)/totalBudget)*100),100) : 0;
  const circumference = 2*Math.PI*38;
  const filled = (pct/100)*circumference;

  // ── งบ PR แยกตามปีผลิตสินค้า + breakdown เบิก/ขาย — เฉพาะ PR ──
  const isPR = deptId === 'pr';
  const prBudgetByYear = React.useMemo(() => {
    if (!isPR) return [];
    const thisBE = new Date().getFullYear() + 543;
    const getReqP  = (p) => Number(p?.priceRequisition ?? p?.price ?? 0);
    const getSaleP = (p) => Number(p?.priceSale ?? p?.price ?? 0);
    // map สินค้า → ปี + ราคา + สต็อก
    const prodMap = {};
    (products || []).forEach(p => { prodMap[p.id] = { year: String(p.productYear || thisBE), req: getReqP(p), sale: getSaleP(p), stock: p.stock || 0 }; });

    const byYear = {};
    const ensure = (y) => (byYear[y] = byYear[y] || { year: y, requisitioned: 0, sold: 0, initial: 0 });

    // งบตั้งต้น: มูลค่าผลิตทั้งหมดต่อปี = (stock คงเหลือ + ที่ใช้ไป) ประเมินจาก initial ทำยาก → ใช้ quota ของ PR ปีนั้นถ้ามี, ไม่งั้นใช้มูลค่าคงคลังปัจจุบัน
    (products || []).forEach(p => {
      const y = String(p.productYear || thisBE);
      ensure(y).initial += getReqP(p) * (p.stock || 0); // มูลค่าคงเหลือเป็นฐาน (จะบวกที่ใช้ไปด้านล่าง)
    });

    // ยอดเบิก: รวม item จาก requests ที่อนุมัติ/จ่ายแล้ว ตามปีของสินค้า (ราคาเบิก)
    (requests || []).forEach(r => {
      if (r.status !== 'DISPATCHED') return;
      (r.items || []).forEach(it => {
        const info = prodMap[it.productId];
        const y = info ? info.year : String(thisBE);
        ensure(y).requisitioned += (it.totalPrice ?? (it.price || 0) * (it.quantity || 0));
      });
    });

    // ยอดขาย: รวม item จาก sales ตามปีของสินค้า (ราคาขาย)
    (sales || []).forEach(s => {
      (s.items || []).forEach(it => {
        const info = prodMap[it.productId];
        const y = info ? info.year : String(thisBE);
        ensure(y).sold += (it.totalPrice ?? (it.price || 0) * (it.quantity || 0));
      });
    });

    return Object.values(byYear)
      .map(v => {
        const used = v.requisitioned + v.sold;
        const initial = v.initial + used; // คงเหลือ + ใช้ไป = ตั้งต้น
        return { ...v, used, initial, remaining: Math.max(0, initial - used) };
      })
      .filter(v => v.initial > 0 || v.used > 0)
      .sort((a, b) => b.year.localeCompare(a.year));
  }, [isPR, products, requests, sales]);

  // ประวัติทั้งหมดของ PR: เบิกตัวเอง + เบิกแทน + ขาย
  const prHistory = React.useMemo(() => {
    if (!isPR) return [];
    const rows = [];
    // ใบเบิกที่ PR เป็นคนทำ (เบิกตัวเอง dept=pr หรือ เบิกแทน orderedByAdmin มีค่า)
    (requests || []).forEach(r => {
      const isSelf = r.dept === 'pr' && !r.orderedByAdmin;
      const isProxy = !!r.orderedByAdmin;
      if (!isSelf && !isProxy) return;
      rows.push({
        id: r.id,
        kind: isProxy ? 'proxy' : 'self',
        title: isProxy
          ? `${lang === 'th' ? 'เบิกแทน' : 'Proxy'}: ${r.requesterName || '—'} (${departments?.[r.dept]?.name || r.dept})`
          : (lang === 'th' ? 'เบิกตัวเอง' : 'Self requisition'),
        amount: netTotal(r),
        qty: r.totalItems || 0,
        status: r.status,
        ts: r.timestamp?.seconds || 0,
      });
    });
    // การขาย
    (sales || []).forEach(s => {
      rows.push({
        id: s.id,
        kind: 'sale',
        title: `${lang === 'th' ? 'ขาย' : 'Sale'}: ${s.buyerName || '—'}`,
        amount: s.totalAmount || 0,
        qty: s.totalQty || 0,
        status: 'sale',
        ts: s.timestamp?.seconds || 0,
      });
    });
    return rows.sort((a, b) => b.ts - a.ts).slice(0, 12);
  }, [isPR, requests, sales, departments, lang]);

  // midx = index ตามปีงบ (0 = เดือนเริ่มปีงบ) ต้องแปลงเป็นเดือนปฏิทินก่อนเทียบเสมอ
  // เดิมเทียบ d.getMonth()===midx ตรงๆ → แท่งกราฟเลื่อนไปตามจำนวนเดือนที่ปีงบเริ่มช้ากว่า ม.ค.
  const monthlyChartData = React.useMemo(() => MONTHS_TH.map((label,midx) => {
    const calM = fiscalToCalMonth(midx);
    const actual = requests.filter(r => {
      const check = isMyBudget ? r.dept===deptId : r.requesterId===user?.uid;
      if(!check||!r.timestamp?.seconds) return false;
      const d=new Date(r.timestamp.seconds*1000);
      return isInFiscalYear(r.timestamp, filterYear, fsm) && d.getMonth()===calM && (r.status==='DISPATCHED');
    }).reduce((s,r)=>s+netTotal(r),0);

    let planned=0;
    if(procurementPlan?.months && products) {
      Object.keys(procurementPlan.months).forEach(pid=>{
        const monthData = procurementPlan.months[pid];
        const qty = monthData?.[midx] ?? monthData?.[String(midx)] ?? 0;
        const p=products.find(pr=>pr.id===pid);
        planned+=qty*getReqPrice(p);
      });
    }
    return {label,actual,planned};
  }), [requests,procurementPlan,products,deptId,user,isMyBudget,filterYear,fsm]);

  const maxBar = Math.max(...monthlyChartData.map(d=>Math.max(d.actual,d.planned)),1);

  const monthItems = React.useMemo(()=>{
    const isAll = selMonth === 'all';   // 'all' = รวมทั้งปีงบ
    const midx=parseInt(selMonth);
    const calM=fiscalToCalMonth(midx); // fiscal index → calendar month
    // จริง — รวมจากใบเบิก
    const actualMap={};
    requests.filter(r=>{
      const check=isMyBudget?r.dept===deptId:r.requesterId===user?.uid;
      if(!check||!r.timestamp?.seconds) return false;
      const d=new Date(r.timestamp.seconds*1000);
      return isInFiscalYear(r.timestamp, filterYear, fsm) && (isAll || d.getMonth()===calM)
        && (r.status==='DISPATCHED');
    }).forEach(r=>{(r.items||[]).forEach(item=>{
      if(!actualMap[item.productName])actualMap[item.productName]={actual:0,planned:0};
      actualMap[item.productName].actual+=item.quantity;
    });});
    // แผน — รวมจาก procurementPlan
    if(procurementPlan?.months && products){
      Object.keys(procurementPlan.months).forEach(pid=>{
        const monthData=procurementPlan.months[pid];
        const monthQty=(i)=>monthData?.[i]??monthData?.[String(i)]??0;
        const qty=isAll ? Array.from({length:12},(_,i)=>monthQty(i)).reduce((a,b)=>a+b,0) : monthQty(midx);
        if(qty>0){
          const p=products.find(pr=>pr.id===pid);
          if(p){
            if(!actualMap[p.name])actualMap[p.name]={actual:0,planned:0};
            actualMap[p.name].planned+=qty;
          }
        }
      });
    }
    return Object.entries(actualMap)
      .sort((a,b)=>(b[1].actual+b[1].planned)-(a[1].actual+a[1].planned))
      .map(([name,{actual,planned}])=>({name,actual,planned}));
  },[requests,selMonth,deptId,user,isMyBudget,filterYear,fsm,procurementPlan,products]);

  const monthItemTotal  = monthItems.reduce((s,i)=>s+i.actual,0);
  const monthPlannedTotal = monthItems.reduce((s,i)=>s+i.planned,0);

  const statusMeta = status => {
    if(status==='DISPATCHED') return {label:'รับของแล้ว',cls:'bg-blue-100 text-blue-600',   dot:'bg-blue-500'};
    if(status==='APPROVED')   return {label:'อนุมัติแล้ว',cls:'bg-emerald-100 text-emerald-600',dot:'bg-emerald-500'};
    if(status==='canceled'||status==='rejected') return {label:'ยกเลิก',cls:'bg-slate-100 text-slate-400',dot:'bg-slate-300'};
    return {label:'รออนุมัติ',cls:'bg-orange-100 text-orange-600',dot:'bg-orange-500'};
  };

  // early return หลัง hooks ทั้งหมด
  if (!data) return null;

  return (
    <div className="max-w-6xl mx-auto animate-in fade-in duration-500 space-y-4 pb-16">

      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
        <div>
          <h3 className="text-xl sm:text-2xl font-black text-slate-800 uppercase flex items-center gap-3">
            <Wallet className="text-[#f56522]" size={26}/>
            {departments[deptId]?.name || deptId}
          </h3>
          <p className="text-[12px] font-bold text-slate-400 mt-1">ภาพรวมงบประมาณและการเบิกพัสดุ</p>
        </div>
        <button onClick={()=>{setActiveTab('catalog');setIsSidebarOpen(false);}}
          className="bg-[#f56522] hover:bg-orange-600 text-white px-5 py-3 rounded-[14px] font-black text-[11px] uppercase tracking-widest shadow-lg shadow-orange-200 flex items-center gap-2 transition-all active:scale-95 shrink-0 self-start sm:self-auto">
          <Plus size={15}/> {t.createNew}
        </button>
      </div>

      {/* งบ PR แยกตามปี + breakdown เบิก/ขาย — เฉพาะ PR */}
      {isPR && prBudgetByYear.length > 0 && (
        <div className="bg-white border border-slate-100 rounded-[20px] p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <Layers size={16} className="text-[#f56522]" />
            <h3 className="text-[13px] font-black text-slate-800 uppercase tracking-widest">
              {lang === 'th' ? 'งบ PR แยกตามปี (เบิก / ขาย)' : 'PR Budget by Year'}
            </h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {prBudgetByYear.map(({ year, initial, remaining, used, requisitioned, sold }) => {
              const thisBE = new Date().getFullYear() + 543;
              const reqPct  = initial > 0 ? Math.min(100, (requisitioned / initial) * 100) : 0;
              const soldPct = initial > 0 ? Math.min(100 - reqPct, (sold / initial) * 100) : 0;
              return (
                <div key={year} className="bg-slate-50 rounded-[14px] p-3.5">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[12px] font-black text-slate-700">
                      {lang === 'th' ? `ปี ${year}` : year}
                      {Number(year) < thisBE && <span className="ml-1.5 text-[9px] font-bold text-[#f56522] bg-orange-50 px-1.5 py-0.5 rounded-full">admin</span>}
                    </span>
                    <span className="text-[13px] font-black text-[#f56522] font-mono">฿{remaining.toLocaleString()}</span>
                  </div>
                  {/* แถบรวม: ฟ้า=เบิก เขียว=ขาย */}
                  <div className="h-2 bg-slate-200 rounded-full overflow-hidden flex mb-2">
                    <div className="h-full bg-blue-500 transition-all" style={{ width: `${reqPct}%` }} />
                    <div className="h-full bg-emerald-500 transition-all" style={{ width: `${soldPct}%` }} />
                  </div>
                  <div className="flex flex-col gap-1">
                    <div className="flex justify-between items-center px-2 py-1 bg-blue-50 rounded-lg">
                      <span className="text-[10px] font-bold text-blue-700">{lang === 'th' ? 'เบิกไป' : 'Requisitioned'}</span>
                      <span className="text-[11px] font-black text-blue-700 font-mono">฿{requisitioned.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between items-center px-2 py-1 bg-emerald-50 rounded-lg">
                      <span className="text-[10px] font-bold text-emerald-700">{lang === 'th' ? 'ขายไป' : 'Sold'}</span>
                      <span className="text-[11px] font-black text-emerald-700 font-mono">฿{sold.toLocaleString()}</span>
                    </div>
                  </div>
                  <p className="text-[9px] font-bold text-slate-400 text-center mt-1.5">{lang === 'th' ? 'ตั้งต้น' : 'Initial'} ฿{initial.toLocaleString()} · {lang === 'th' ? 'ใช้รวม' : 'used'} ฿{used.toLocaleString()}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ประวัติทั้งหมดของ PR: เบิกตัวเอง / เบิกแทน / ขาย */}
      {isPR && prHistory.length > 0 && (
        <div className="bg-white border border-slate-100 rounded-[22px] p-6 shadow-sm">
          <h4 className="text-[12px] font-black text-slate-800 uppercase tracking-widest flex items-center gap-2 mb-4">
            <History size={14} className="text-[#f56522]"/> {lang === 'th' ? 'ประวัติทั้งหมด (เบิก/เบิกแทน/ขาย)' : 'All activity'}
          </h4>
          <div className="space-y-2">
            {prHistory.map(row => {
              const badge = row.kind === 'sale'
                ? { txt: lang === 'th' ? 'ขาย' : 'Sale', cls: 'bg-blue-50 text-blue-600' }
                : row.kind === 'proxy'
                  ? { txt: lang === 'th' ? 'เบิกแทน' : 'Proxy', cls: 'bg-purple-50 text-purple-600' }
                  : { txt: lang === 'th' ? 'เบิกเอง' : 'Self', cls: 'bg-emerald-50 text-emerald-600' };
              return (
                <div key={`${row.kind}-${row.id}`} className="flex items-center gap-3 p-3 bg-slate-50 rounded-[12px]">
                  <span className={`text-[9px] font-black px-2 py-1 rounded-full shrink-0 ${badge.cls}`}>{badge.txt}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-[12px] font-bold text-slate-700 truncate">{row.title}</p>
                    <p className="text-[10px] text-slate-400">{row.qty} {lang === 'th' ? 'ชิ้น' : 'items'}</p>
                  </div>
                  <span className="text-[12px] font-black text-[#f56522] font-mono shrink-0">฿{row.amount.toLocaleString()}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Row 1: งบ + กราฟ */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">

        {/* Donut งบ */}
        <div className={`lg:col-span-2 rounded-[22px] p-6 shadow-sm flex flex-col ${data.remaining<0?'bg-rose-50 border border-rose-100':data.isLowBudget?'bg-amber-50 border border-amber-100':'bg-white border border-slate-100'}`}>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">งบประมาณปีนี้</p>
          <div className="flex items-center gap-5 mb-4">
            <div className="shrink-0 relative w-28 h-28">
              <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                <circle cx="50" cy="50" r="38" fill="none" stroke="#f1f5f9" strokeWidth="12"/>
                {totalBudget>0 && (
                  <circle cx="50" cy="50" r="38" fill="none"
                    stroke={data.remaining<0?'#e11d48':pct>=80?'#f59e0b':'#f56522'}
                    strokeWidth="12" strokeDasharray={`${filled} ${circumference}`} strokeLinecap="round"
                    style={{transition:'stroke-dasharray 1s ease'}}/>
                )}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className={`text-[14px] font-black ${data.remaining<0?'text-rose-500':'text-slate-700'}`}>
                  {totalBudget>0?`${pct}%`:'-'}
                </span>
                <span className="text-[9px] text-slate-400 font-bold">ใช้ไป</span>
              </div>
            </div>
            <div className="flex-1">
              <p className="text-[10px] font-bold text-slate-400 mb-1">คงเหลือ</p>
              <p className={`text-[26px] font-black font-mono leading-none ${data.remaining<0?'text-rose-600':'text-slate-800'}`}>
                ฿{Math.abs(data.remaining).toLocaleString()}
              </p>
              {data.remaining<0 && <span className="inline-block mt-1.5 text-[9px] bg-rose-500 text-white px-2 py-0.5 rounded-full font-black">เกินงบ!</span>}
              {data.isLowBudget&&data.remaining>=0 && <span className="inline-block mt-1.5 text-[9px] bg-amber-500 text-white px-2 py-0.5 rounded-full font-black">ใกล้หมด</span>}
            </div>
          </div>
          <div className="mt-auto border-t border-slate-100 pt-3 grid grid-cols-2 gap-3">
            <div>
              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">โควต้า</p>
              <p className="text-[14px] font-black font-mono text-slate-700">฿{totalBudget.toLocaleString()}</p>
            </div>
            <div>
              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">ใช้ไป</p>
              <p className="text-[14px] font-black font-mono text-[#f56522]">฿{data.spent.toLocaleString()}</p>
            </div>
          </div>
        </div>

        {/* กราฟแท่ง จริง vs แผน */}
        <div className="lg:col-span-3 bg-white border border-slate-100 rounded-[22px] p-6 shadow-sm">
          <div className="flex justify-between items-center mb-3">
            <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
              <TrendingUp size={13} className="text-[#f56522]"/>
              ยอดเบิกจริง vs งบแผน
            </p>
            <div className="flex gap-3 text-[10px] font-semibold">
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-[3px] bg-[#f56522] inline-block"/>จริง</span>
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-[3px] bg-blue-200 inline-block"/>แผน</span>
            </div>
          </div>

          {/* กราฟ — pixel heights */}
          <div className="flex items-end gap-1 pt-8" style={{height:'180px'}}>
            {monthlyChartData.map((d,i)=>{
              const BAR_H = 130;
              const isCur=i===currentMonth;
              const actualPx  = maxBar>0?Math.max((d.actual /maxBar)*BAR_H,d.actual >0?5:0):0;
              const plannedPx = maxBar>0?Math.max((d.planned/maxBar)*BAR_H,d.planned>0?5:0):0;
              const fmtK = v => v>=1000?`฿${(v/1000).toFixed(1)}K`:v>0?`฿${v}`:'';
              return (
                <div key={i} className="flex-1 flex flex-col items-center gap-0.5 group">
                  <div className="w-full flex gap-0.5 items-end" style={{height:`${BAR_H}px`}}>
                    <div className="flex-1 flex flex-col items-center justify-end relative">
                      {d.planned>0&&(
                        <span className={`absolute text-[7px] font-bold text-blue-500 whitespace-nowrap
                          ${isCur?'opacity-100':'opacity-0 group-hover:opacity-100'} transition-opacity`}
                          style={{bottom:`${plannedPx+3}px`}}>
                          {fmtK(d.planned)}
                        </span>
                      )}
                      <div className="w-full rounded-t-[3px] transition-all duration-700"
                        style={{height:`${plannedPx}px`,background:isCur?'#93c5fd':'#dbeafe'}}/>
                    </div>
                    <div className="flex-1 flex flex-col items-center justify-end relative">
                      {d.actual>0&&(
                        <span className={`absolute text-[7px] font-bold text-[#f56522] whitespace-nowrap
                          ${isCur?'opacity-100':'opacity-0 group-hover:opacity-100'} transition-opacity`}
                          style={{bottom:`${actualPx+3}px`}}>
                          {fmtK(d.actual)}
                        </span>
                      )}
                      <div className="w-full rounded-t-[3px] transition-all duration-700"
                        style={{height:`${actualPx}px`,background:isCur?'#f56522':'#fdba74'}}/>
                    </div>
                  </div>
                  <span className={`text-[8px] mt-1 ${isCur?'font-black text-[#f56522]':'font-semibold text-slate-400'}`}>{d.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Row 2: 3 stat cards */}
      <div className="grid grid-cols-3 gap-3">
        {[
          {label:'รออนุมัติ',   value:stats.pending,    color:'#f56522',bg:'bg-orange-50', border:'border-orange-100', text:'text-[#f56522]',   filter:'pending'},
          {label:'อนุมัติแล้ว',value:stats.approved,   color:'#10b981',bg:'bg-emerald-50',border:'border-emerald-100',text:'text-emerald-600', filter:'approved'},
          {label:'รับของแล้ว', value:stats.dispatched, color:'#3b82f6',bg:'bg-blue-50',   border:'border-blue-100',  text:'text-blue-600',    filter:'dispatched'},
        ].map((s,i)=>(
          <div key={i} onClick={()=>{
            if(setRequestFilter) setRequestFilter(s.filter);
            setActiveTab(isMyBudget?'myrequests':'requests');
            setIsSidebarOpen(false);
          }} className={`${s.bg} border ${s.border} rounded-[18px] p-4 flex flex-col cursor-pointer hover:shadow-md transition-all active:scale-95`}>
            <div className="w-7 h-7 rounded-[8px] flex items-center justify-center mb-2" style={{background:s.color+'20'}}>
              <div className="w-2.5 h-2.5 rounded-full" style={{background:s.color}}/>
            </div>
            <p className={`text-[28px] sm:text-[32px] font-black font-mono leading-none ${s.text}`}>{s.value}</p>
            <p className="text-[9px] font-black text-slate-500 uppercase tracking-wide mt-1.5">{s.label}</p>
            <p className="text-[9px] text-slate-400 mt-0.5">→ ดูรายการ</p>
          </div>
        ))}
      </div>

      {/* Row 3: ประวัติล่าสุด + รายการเบิกเดือนนี้ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

        {/* ประวัติล่าสุด */}
        <div className="bg-white border border-slate-100 rounded-[22px] p-6 shadow-sm">
          <div className="flex justify-between items-center mb-4">
            <h4 className="text-[12px] font-black text-slate-800 uppercase tracking-widest flex items-center gap-2">
              <History size={14} className="text-[#f56522]"/> ประวัติล่าสุด
            </h4>
            <button onClick={()=>{setActiveTab(isMyBudget?'myrequests':'requests');setIsSidebarOpen(false);}}
              className="text-[10px] font-black text-slate-400 hover:text-[#f56522] flex items-center gap-1">
              {t.viewAll} <ChevronRight size={11}/>
            </button>
          </div>
          {data.recentReqs.length===0 ? (
            <div className="py-8 text-center flex flex-col items-center gap-2 text-slate-300">
              <ClipboardList size={28} className="opacity-40"/>
              <p className="text-[11px] font-semibold">{t.noRecentReqs}</p>
            </div>
          ) : (
            <div className="space-y-2">
              {data.recentReqs.map(req=>{
                const itemsList=req.items||[];
                const meta=statusMeta(req.status);
                const isDone=req.status==='canceled'||req.status==='rejected';
                return (
                  <div key={req.id} onClick={()=>setViewOrderDetails(req)}
                    className={`group flex items-center gap-3 p-3 rounded-[14px] border cursor-pointer transition-all hover:shadow-sm
                      ${isDone?'border-slate-100 bg-slate-50/50 opacity-60':'border-slate-100 hover:border-orange-200 bg-slate-50/30'}`}>
                    <div className={`w-2 h-2 rounded-full shrink-0 ${meta.dot}`}/>
                    <div className="flex-1 min-w-0">
                      <p className="text-[12px] font-bold text-slate-800 truncate">
                        {itemsList.slice(0,2).map(i=>`${i.productName} ×${i.quantity}`).join(', ')}
                        {itemsList.length>2 && <span className="text-slate-400 text-[10px]"> +{itemsList.length-2}</span>}
                      </p>
                      <p className="text-[10px] text-slate-400 mt-0.5 font-mono">
                        {req.timestamp?.seconds?new Date(req.timestamp.seconds*1000).toLocaleDateString('th-TH',{day:'numeric',month:'short'}):'-'}
                      </p>
                    </div>
                    <span className={`text-[9px] font-black px-2 py-0.5 rounded-full shrink-0 ${meta.cls}`}>{meta.label}</span>
                    <ChevronRight size={12} className="text-slate-300 group-hover:text-slate-500 shrink-0"/>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* รายการเบิกเดือนนี้ — table แผน vs จริง */}
        <div className="bg-white border border-slate-100 rounded-[22px] p-6 shadow-sm">
          <div className="flex justify-between items-center mb-4">
            <h4 className="text-[12px] font-black text-slate-800 uppercase tracking-widest flex items-center gap-2">
              <Calendar size={14} className="text-[#f56522]"/> {selMonth==='all' ? 'รายการเบิกทั้งปีงบ' : 'รายการเบิกเดือนนี้'}
            </h4>
            <div className="relative">
              <select value={selMonth} onChange={e=>setSelMonth(e.target.value)}
                className="text-[11px] font-bold border border-slate-200 rounded-[10px] px-3 py-1.5 bg-slate-50 outline-none focus:border-[#f56522] cursor-pointer appearance-none pr-7">
                <option value="all">ทั้งปีงบ</option>
                {MONTHS_TH.map((m,i)=><option key={i} value={String(i)}>{m}</option>)}
              </select>
              <ChevronDown size={11} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"/>
            </div>
          </div>
          {monthItems.length===0 ? (
            <div className="py-8 text-center flex flex-col items-center gap-2 text-slate-300">
              <Package size={28} className="opacity-40"/>
              <p className="text-[11px] font-semibold">{selMonth==='all'?'ไม่มีการเบิกในปีงบนี้':'ไม่มีการเบิกเดือนนี้'}</p>
            </div>
          ) : (
            <>
              {/* Header */}
              <div className="grid grid-cols-[1fr_56px_56px] gap-2 pb-2 border-b border-slate-100 mb-1">
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">สินค้า</span>
                <span className="text-[10px] font-black text-blue-400 uppercase text-right">แผน</span>
                <span className="text-[10px] font-black text-[#f56522] uppercase text-right">จริง</span>
              </div>
              {/* Rows */}
              <div className="space-y-0 max-h-[260px] overflow-y-auto custom-scrollbar">
                {monthItems.map((item,i)=>(
                  <div key={i} className="grid grid-cols-[1fr_56px_56px] gap-2 py-2 border-b border-slate-50 last:border-0 items-center">
                    <span className="text-[12px] font-semibold text-slate-700 truncate pr-2">{item.name}</span>
                    <span className={`text-[13px] font-black font-mono text-right ${item.planned>0?'text-blue-500':'text-slate-300'}`}>
                      {item.planned>0?item.planned:'—'}
                    </span>
                    <span className={`text-[13px] font-black font-mono text-right ${item.actual>0?'text-[#f56522]':'text-slate-300'}`}>
                      {item.actual>0?item.actual:'—'}
                    </span>
                  </div>
                ))}
              </div>
              {/* Footer รวม */}
              <div className="grid grid-cols-[1fr_56px_56px] gap-2 pt-3 border-t-2 border-slate-100 mt-1">
                <span className="text-[11px] font-black text-slate-500 uppercase tracking-widest">รวม</span>
                <span className="text-[14px] font-black font-mono text-blue-500 text-right">{monthPlannedTotal>0?monthPlannedTotal:'—'}</span>
                <span className="text-[14px] font-black font-mono text-[#f56522] text-right">{monthItemTotal>0?monthItemTotal:'—'}</span>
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
  const handleSelectUser = (u) => { setProxyUser(u ? { dept: u.dept, name: u.name, email: u.email || '', uid: u.uid } : null); };
  const ProductCard = ({ p }) => {
    const qtyInCart = cart[p.id] || 0; const isOut = p.stock === 0;
    return (
      <div onClick={() => !isOut && openPosModal(p)} style={{ cursor: isOut ? 'not-allowed' : 'pointer' }}
        className={`bg-white border-2 rounded-[18px] p-4 transition-all group flex flex-col relative overflow-hidden
          ${isOut ? 'border-slate-100 opacity-50' : qtyInCart > 0 ? 'border-[#f56522] shadow-lg shadow-orange-100' : 'border-slate-100 hover:border-orange-300 hover:shadow-md'}`}>
        {qtyInCart > 0 && <div className="absolute top-0 right-0 bg-[#f56522] text-white text-[11px] font-bold px-2.5 py-1 rounded-bl-[12px] z-10">×{qtyInCart}</div>}
        <div className="w-full mb-3 rounded-[12px] overflow-hidden bg-slate-50 flex items-center justify-center border border-slate-100 shrink-0 relative" style={{ aspectRatio: '1/1' }}>
          {productImage(p)
            ? <img src={productImage(p)} alt={p.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
            : <div className={`w-11 h-11 rounded-[12px] flex items-center justify-center ${isOut ? 'bg-slate-100 text-slate-300' : qtyInCart > 0 ? 'bg-[#f56522] text-white' : 'bg-orange-50 text-[#f56522]'}`}><Package size={22} /></div>}
          {p.images?.length > 1 && <span className="absolute bottom-1 right-1 bg-black/50 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full">{p.images.length} รูป</span>}
        </div>
        <div className="flex-1 flex flex-col">
          <p className="font-semibold text-[13px] text-slate-800 leading-snug line-clamp-2 mb-1">{p.name}</p>
          {p.description && <p className="text-[11px] text-slate-400 line-clamp-2 mb-2 leading-relaxed">{p.description}</p>}
          <div className="mt-auto flex items-end justify-between gap-1 pt-2 border-t border-slate-100">
            <div><p className="text-[10px] text-slate-400 mb-0.5">{lang === 'th' ? 'ราคาขาย' : 'Sale price'}</p><p className="text-[14px] font-bold font-mono text-[#f56522]">฿{(p.priceSale ?? p.price ?? 0).toLocaleString()}</p></div>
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
          <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-3 flex items-center gap-2"><User2 size={13} className="text-[#f56522]"/>{lang === 'th' ? 'เบิกแทนผู้อื่น (ถ้ามี)' : 'Order on behalf (optional)'}</p>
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
                <div className="flex items-center gap-2"><User2 size={13} className="text-slate-400"/><span className="text-[13px] font-bold text-slate-700">{proxyUser.name}</span><span className="text-[11px] text-slate-400">— {departments[proxyUser.dept]?.name || proxyUser.dept}</span></div>
                <button onClick={() => { setProxyUser(null); setDeptSelect(''); }} className="text-slate-400 hover:text-rose-500 transition-colors"><X size={14}/></button>
              </div>
            )}
          </div>
        </div>
      )}
      <div className="flex flex-col sm:flex-row justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"><svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg></span>
          <input type="text" value={posSearch} onChange={e => setPosSearch(e.target.value)} placeholder={lang === 'th' ? 'ค้นหาพัสดุ...' : 'Search items...'} className="w-full bg-white border border-slate-200 rounded-[12px] pl-10 pr-4 py-3 text-[13px] outline-none focus:border-[#f56522] focus:ring-2 focus:ring-orange-100 transition-all"/>
          {posSearch && <button onClick={() => setPosSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"><X size={14}/></button>}
        </div>
        <div className={`px-4 py-2.5 rounded-[12px] text-[12px] font-semibold self-start sm:self-auto ${remainingBudgetAfterCart < 0 ? 'bg-rose-50 text-rose-500 border border-rose-100' : 'bg-white border border-slate-200 text-slate-600'}`}>
          {t.budgetRemaining}: <span className="font-mono font-bold">฿{remainingBudgetAfterCart.toLocaleString()}</span>
        </div>
      </div>
      {inStock.length > 0 && (<div><p className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-3">{lang === 'th' ? `พัสดุที่เบิกได้ (${inStock.length})` : `Available (${inStock.length})`}</p><div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: '16px' }}>{inStock.map(p => <ProductCard key={p.id} p={p}/>)}</div></div>)}
      {outStock.length > 0 && (<div><div className="flex items-center gap-3 mb-3"><div className="flex-1 border-t border-rose-100"/><p className="text-[11px] font-black text-rose-400 uppercase tracking-widest flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-rose-400 inline-block"/>{lang === 'th' ? `หมดแล้ว (${outStock.length})` : `Out of Stock (${outStock.length})`}</p><div className="flex-1 border-t border-rose-100"/></div><div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: '16px' }}>{outStock.map(p => <ProductCard key={p.id} p={p}/>)}</div></div>)}
      {filtered.length === 0 && (<div className="text-center py-16 text-slate-400"><Package size={40} className="mx-auto mb-3 opacity-30"/><p className="font-semibold text-[14px]">{lang === 'th' ? `ไม่พบ "${posSearch}"` : `No results for "${posSearch}"`}</p><button onClick={() => setPosSearch('')} className="mt-3 text-[12px] text-[#f56522] font-semibold">{lang === 'th' ? 'ล้างการค้นหา' : 'Clear search'}</button></div>)}
    </div>
  );
};

// ============================================
// Requests
// ============================================
export const Requests = ({ requests, stats, isAdmin, user, departments, requestFilter, setRequestFilter, setViewOrderDetails, lang, t, sales, products, onEditSale }) => {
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
        const nameMatch = (r.requesterName || '').toLowerCase().includes(q);
        const deptMatch = (departments[r.dept]?.name || r.dept || '').toLowerCase().includes(q);
        const itemMatch = (r.items || []).some(i => (i.productName || '').toLowerCase().includes(q));
        const projectMatch = (r.projectName || '').toLowerCase().includes(q);
        const dateMatch = r.timestamp?.seconds ? new Date(r.timestamp.seconds * 1000).toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' }).includes(q) || new Date(r.timestamp.seconds * 1000).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: '2-digit' }).toLowerCase().includes(q) : false;
        return nameMatch || deptMatch || itemMatch || dateMatch || projectMatch;
      });
    }
    return list.sort((a, b) => {
      // approved → เรียงตาม approvedAt ล่าสุด
      if (requestFilter === 'approved') return (b.approvedAt?.seconds||b.timestamp?.seconds||0) - (a.approvedAt?.seconds||a.timestamp?.seconds||0);
      // dispatched → เรียงตาม dispatchedAt ล่าสุด
      if (requestFilter === 'dispatched') return (b.dispatchedAt?.seconds||b.timestamp?.seconds||0) - (a.dispatchedAt?.seconds||a.timestamp?.seconds||0);
      // อื่นๆ → timestamp ล่าสุด
      return (b.timestamp?.seconds||0) - (a.timestamp?.seconds||0);
    });
  }, [baseList, requestFilter, searchQuery, departments]);
  const tabs = [
    { id: 'all', label: t.all, count: stats.all, cls: 'bg-slate-900 text-white border-slate-900' },
    { id: 'pending', label: lang === 'th' ? 'รออนุมัติ' : 'Pending', count: stats.pending, cls: 'bg-[#f56522] text-white border-[#f56522]' },
    { id: 'approved', label: lang === 'th' ? 'อนุมัติแล้ว' : 'Approved', count: stats.approved, cls: 'bg-emerald-500 text-white border-emerald-500' },
    { id: 'dispatched', label: lang === 'th' ? 'จ่ายแล้ว' : 'Dispatched', count: stats.dispatched, cls: 'bg-blue-500 text-white border-blue-500' },
    { id: 'rejected', label: lang === 'th' ? 'ปฏิเสธ/ยกเลิก' : 'Rejected', count: stats.rejected, cls: 'bg-slate-900 text-white border-slate-900' },
    ...(isAdmin ? [{ id: 'sale', label: lang === 'th' ? 'ขาย' : 'Sales', count: (sales || []).length, cls: 'bg-indigo-500 text-white border-indigo-500' }] : []),
  ];
  const isSaleTab = requestFilter === 'sale';
  const saleList = React.useMemo(() => {
    if (!isSaleTab) return [];
    let list = [...(sales || [])];
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(s =>
        (s.buyerName || '').toLowerCase().includes(q) ||
        (s.soldBy || '').toLowerCase().includes(q) ||
        (s.items || []).some(i => (i.productName || '').toLowerCase().includes(q))
      );
    }
    return list.sort((a, b) => (b.timestamp?.seconds || 0) - (a.timestamp?.seconds || 0));
  }, [isSaleTab, sales, searchQuery]);
  return (
    <div className="max-w-4xl mx-auto space-y-4 animate-in fade-in duration-500">
      <div className="relative"><svg className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg><input type="text" value={searchQuery} onChange={e => setSearchQuery(e.target.value)} placeholder={lang === 'th' ? 'ค้นหาชื่อคน แผนก ชื่อของ หรือวันที่...' : 'Search by name, dept, item, or date...'} className="w-full pl-11 pr-10 py-3 bg-white border border-slate-200 rounded-[14px] text-[13px] outline-none focus:border-[#f56522] focus:ring-2 focus:ring-orange-100 transition-all"/>{searchQuery && <button onClick={() => setSearchQuery('')} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"><X size={14}/></button>}</div>
      <div className="flex flex-wrap gap-2">{tabs.map(f => (<button key={f.id} onClick={() => setRequestFilter(f.id)} className={`px-3 sm:px-4 py-2 rounded-full text-[12px] font-semibold border transition-all flex items-center gap-2 shrink-0 ${requestFilter === f.id ? f.cls + ' shadow-sm' : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300'}`}>{f.label}<span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${requestFilter === f.id ? 'bg-white/25 text-inherit' : 'bg-slate-100 text-slate-500'}`}>{f.count}</span></button>))}</div>
      {searchQuery && <p className="text-[12px] text-slate-400 font-medium px-1">{lang === 'th' ? `พบ ${isSaleTab ? saleList.length : filtered.length} รายการ` : `${isSaleTab ? saleList.length : filtered.length} result${(isSaleTab ? saleList.length : filtered.length) !== 1 ? 's' : ''}`}</p>}
      {isSaleTab ? (
        <div className="space-y-3">
          {saleList.map(s => {
            const items = s.items || [];
            const totalQty = s.totalQty ?? items.reduce((sum, i) => sum + (i.quantity || 0), 0);
            return (
              <div key={s.id} className="bg-white rounded-[20px] shadow-sm border border-indigo-100">
                <div className="p-4 sm:p-5">
                  <div className="flex justify-between items-start mb-3">
                    <p className="text-[11px] font-bold text-slate-400 font-mono">{s.timestamp?.seconds ? new Date(s.timestamp.seconds * 1000).toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-US', { day: 'numeric', month: 'short', year: 'numeric' }) : '-'}</p>
                    <div className="flex items-center gap-2">
                      {isAdmin && onEditSale && (
                        <button onClick={() => onEditSale(s)} className="text-[10px] font-bold text-indigo-500 hover:text-indigo-700 flex items-center gap-1 bg-indigo-50 px-2 py-1 rounded-full">
                          <Pencil size={11}/> {lang === 'th' ? 'แก้ราคา' : 'Edit'}
                        </button>
                      )}
                      <span className="inline-block px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide shrink-0 bg-indigo-50 text-indigo-600">{lang === 'th' ? 'ขาย' : 'SALE'}</span>
                    </div>
                  </div>
                  <div className="mb-1">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-indigo-500">{lang === 'th' ? 'ผู้ซื้อ' : 'Buyer'}</p>
                    <p className="text-[15px] font-black text-slate-800 leading-snug">{s.buyerName || '—'}</p>
                    {s.note && <p className="text-[11px] font-semibold text-slate-500 mt-0.5">📋 {s.note}</p>}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mb-3">
                    {s.soldBy && <p className="text-[11px] font-semibold text-indigo-500">🛒 {lang === 'th' ? 'ขายโดย ' : 'by '}{s.soldBy}</p>}
                    {s.discountPercent > 0 && (
                      <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-600">
                        {lang === 'th' ? `ส่วนลด ${s.discountPercent}%` : `${s.discountPercent}% off`} -฿{(s.discountAmount || 0).toLocaleString()}
                      </span>
                    )}
                  </div>
                  <div className="border-t border-slate-100 mb-3"/>
                  <div className="space-y-2 mb-3">{items.map((item, idx) => (<div key={idx} className="flex items-center gap-2.5"><div className="w-6 h-6 rounded-md overflow-hidden flex items-center justify-center shrink-0 border bg-slate-50 border-slate-100">{itemImage(item, products) ? <img src={itemImage(item, products)} className="w-full h-full object-cover"/> : <Package size={10} className="text-slate-300"/>}</div><span className="flex-1 text-[13px] font-semibold truncate text-slate-700">{item.productName}</span><span className="shrink-0 font-black text-[12px] font-mono min-w-[36px] text-right text-indigo-600">×{item.quantity}</span></div>))}</div>
                  <div className="flex justify-between items-center pt-2.5 border-t border-slate-100"><p className="text-[12px] font-semibold font-mono text-indigo-600">฿{(s.totalAmount || 0).toLocaleString()}</p><div className="flex items-baseline gap-1"><span className="text-[10px] font-black uppercase tracking-widest text-slate-400">{lang === 'th' ? 'รวม' : 'Total'}</span><span className="text-[28px] font-black font-mono leading-none text-indigo-600">{totalQty}</span><span className="text-[12px] font-bold text-slate-400">{lang === 'th' ? 'ชิ้น' : 'pcs'}</span></div></div>
                </div>
              </div>
            );
          })}
          {saleList.length === 0 && (<div className="text-center py-16 text-slate-300"><p className="font-semibold text-[13px]">{lang === 'th' ? 'ยังไม่มีรายการขาย' : 'No sales yet'}</p></div>)}
        </div>
      ) : (
      <div className="space-y-3">
        {filtered.map(req => {
          const items = req.items || (req.productId ? [{ productId: req.productId, productName: req.productName, quantity: req.quantity, price: 0, totalPrice: req.totalPrice, imageUrl: '' }] : []);
          const { label, badgeCls } = getStatusMeta(req.status);
          const isDone = req.status === 'canceled' || req.status === 'rejected';
          const isDispatched = req.status === 'DISPATCHED'; const isApproved = req.status === 'APPROVED';
          const totalQty = items.reduce((s, i) => s + (i.quantity || 0), 0);
          const border = isDone ? 'border-slate-100 opacity-60' : isDispatched ? 'border-blue-100' : isApproved ? 'border-emerald-100' : 'border-orange-100';
          const deptColor = isDone ? 'text-slate-400' : isDispatched ? 'text-blue-500' : isApproved ? 'text-emerald-600' : 'text-[#f56522]';
          const approvedColor = isDispatched ? 'text-blue-500' : 'text-emerald-600';
          const qtyColor = isDone ? 'text-slate-400' : isDispatched ? 'text-blue-600' : isApproved ? 'text-emerald-600' : 'text-[#f56522]';
          const totalColor = isDone ? 'text-slate-300' : isDispatched ? 'text-blue-600' : isApproved ? 'text-emerald-600' : 'text-[#f56522]';
          return (
            <div key={req.id} onClick={() => setViewOrderDetails(req)} className={`bg-white rounded-[20px] shadow-sm hover:shadow-md transition-all cursor-pointer border ${border}`}>
              <div className="p-4 sm:p-5">
                <div className="flex justify-between items-start mb-3"><p className="text-[11px] font-bold text-slate-400 font-mono">{req.timestamp?.seconds ? new Date(req.timestamp.seconds * 1000).toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-US', { day: 'numeric', month: 'short', year: 'numeric' }) : '-'}</p><span className={`inline-block px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide shrink-0 ${badgeCls}`}>{label}</span></div>
                <div className="mb-1"><p className={`text-[11px] font-bold uppercase tracking-wide ${deptColor}`}>{departments[req.dept]?.name || req.dept}</p><p className="text-[15px] font-black text-slate-800 leading-snug">{req.requesterName}</p>{req.projectName && <p className="text-[11px] font-semibold text-slate-500 mt-0.5">📋 {req.projectName}</p>}{req.isOverBudget && <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-100 text-rose-600 border border-rose-200">⚠ เกินงบ {req.overBudgetAmount>0?`฿${req.overBudgetAmount.toLocaleString()}`:''}</span>}</div>
                {req.approvedBy ? (<p className={`text-[11px] font-semibold mb-3 ${approvedColor}`}>{isDispatched ? '📦 ' : '✓ '}{isDispatched ? (lang === 'th' ? 'จ่ายโดย ' : 'by ') : (lang === 'th' ? 'อนุมัติโดย ' : 'by ')}{req.approvedBy}</p>) : <div className="mb-3"/>}
                <div className="border-t border-slate-100 mb-3"/>
                <div className="space-y-2 mb-3">{items.map((item, idx) => (<div key={idx} className="flex items-center gap-2.5"><div className="w-6 h-6 rounded-md overflow-hidden flex items-center justify-center shrink-0 border bg-slate-50 border-slate-100">{itemImage(item, products) ? <img src={itemImage(item, products)} className="w-full h-full object-cover"/> : <Package size={10} className="text-slate-300"/>}</div><span className={`flex-1 text-[13px] font-semibold truncate ${isDone ? 'text-slate-400' : 'text-slate-700'}`}>{item.productName}</span><span className={`shrink-0 font-black text-[12px] font-mono min-w-[36px] text-right ${qtyColor}`}>×{item.quantity}</span></div>))}</div>
                <div className="flex justify-between items-center pt-2.5 border-t border-slate-100"><p className={`text-[12px] font-semibold font-mono ${isDone ? 'text-slate-300' : 'text-slate-400'}`}>฿{netTotal(req).toLocaleString()}{req.hasReturn && <span className="ml-1.5 text-[10px] font-black not-italic px-1.5 py-0.5 rounded-full bg-amber-50 text-amber-600 font-sans">🔄 คืน/เปลี่ยน</span>}</p><div className={`flex items-baseline gap-1 ${isDone ? 'opacity-40' : ''}`}><span className="text-[10px] font-black uppercase tracking-widest text-slate-400">{lang === 'th' ? 'รวม' : 'Total'}</span><span className={`text-[28px] font-black font-mono leading-none ${totalColor}`}>{totalQty}</span><span className="text-[12px] font-bold text-slate-400">{lang === 'th' ? 'ชิ้น' : 'pcs'}</span></div></div>
              </div>
            </div>
          );
        })}
        {filtered.length === 0 && (<div className="text-center py-16 text-slate-300">{searchQuery ? (<><p className="font-semibold text-[13px] mb-2">{lang === 'th' ? `ไม่พบ "${searchQuery}"` : `No results for "${searchQuery}"`}</p><button onClick={() => setSearchQuery('')} className="text-[12px] text-[#f56522] font-semibold">{lang === 'th' ? 'ล้างการค้นหา' : 'Clear search'}</button></>) : <p className="font-semibold text-[13px]">{t.noHistory}</p>}</div>)}
      </div>
      )}
    </div>
  );
};

// ============================================
// Inventory Page
// ============================================
export const Inventory = ({ products, archivedProducts, requests, sales, t, lang, onAdd, onDelete, onEdit, onToggleActive, onAddStock }) => {
  const [search, setSearch] = React.useState('');
  const [viewer, setViewer] = React.useState(null); // สินค้าที่กำลังเปิดดูรูป
  const filtered = React.useMemo(() => { if (!search.trim()) return products; const q = search.toLowerCase(); return products.filter(p => p.name.toLowerCase().includes(q) || (p.productCode || '').toLowerCase().includes(q)); }, [products, search]);

  const thisBE = new Date().getFullYear() + 543;
  // จัดกลุ่มตามปีผลิต (productYear) — ปีล่าสุดก่อน
  const byYear = React.useMemo(() => {
    const groups = {};
    filtered.forEach(p => {
      const y = String(p.productYear || thisBE);
      (groups[y] = groups[y] || []).push(p);
    });
    // ในแต่ละปี เรียงของเหลือเยอะสุดขึ้นก่อน (เท่ากันเรียงตามชื่อ) — แบบเดียวกับบล็อกสินค้าคงคลังหน้าแรก
    Object.values(groups).forEach(items =>
      items.sort((a, b) => (b.stock || 0) - (a.stock || 0) || (a.name || '').localeCompare(b.name || '', 'th'))
    );
    return Object.entries(groups).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filtered, thisBE]);

  const ProductRow = ({ p }) => {
    const isActive = p.active !== false; // default เปิด
    const stockColor = p.stock === 0 ? 'text-rose-500' : p.stock < 10 ? 'text-amber-500' : 'text-emerald-600';
    const stockBg    = p.stock === 0 ? 'bg-rose-50 border-rose-100' : p.stock < 10 ? 'bg-amber-50 border-amber-100' : 'bg-emerald-50 border-emerald-100';
    // คำนวณสดจากใบเบิก/การขายจริง — ฟิลด์ totalReceived ของสินค้าเก่าไม่ตรงความจริง
    const { received: totalReceived, issued } = getStockLedger(p, requests, sales);
    const gallery = p.images?.length ? p.images : (p.imageUrl ? [p.imageUrl] : []); // imageUrl = ของเก่าก่อนเลิกเก็บซ้ำ
    return (
      <div className={`bg-white rounded-[20px] border shadow-sm p-4 sm:p-5 flex gap-4 sm:gap-5 transition-all ${!isActive ? 'border-slate-200 opacity-60' : p.stock === 0 ? 'border-slate-100 opacity-70' : 'border-slate-100 hover:border-orange-200 hover:shadow-md'}`}>
        {/* รูปสินค้า — กดเพื่อดูรูปทั้งหมด */}
        <button type="button" onClick={() => gallery.length > 0 && setViewer(p)} disabled={gallery.length === 0}
          className={`w-24 h-24 sm:w-36 sm:h-36 shrink-0 rounded-[14px] overflow-hidden bg-slate-50 border border-slate-100 flex items-center justify-center relative ${gallery.length > 0 ? 'cursor-zoom-in hover:border-orange-200' : 'cursor-default'} transition-colors`}>
          {gallery.length > 0
            ? <>
                <img src={gallery[0]} alt={p.name} className="w-full h-full object-cover"/>
                {gallery.length > 1 && <span className="absolute bottom-1 right-1 bg-black/50 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full">{gallery.length} รูป</span>}
              </>
            : <Package size={28} className="text-slate-200"/>}
          {!isActive && <span className="absolute top-1.5 left-1.5 bg-slate-700 text-white text-[9px] font-black px-2 py-0.5 rounded-full">{lang === 'th' ? 'ปิดเบิก' : 'Hidden'}</span>}
        </button>

        {/* เนื้อหา */}
        <div className="flex-1 min-w-0 flex flex-col">
          <p className="font-bold text-[15px] text-slate-800 leading-snug line-clamp-2">{p.name}</p>
          {p.productCode && <p className="text-[10px] font-mono text-slate-400 mt-0.5">{p.productCode}</p>}

          {/* ราคาเบิก / ราคาขาย — สีเดียวกัน */}
          <div className="flex flex-col gap-0.5 mt-2">
            <p className="text-[13px] font-bold font-mono text-slate-700">{lang === 'th' ? 'ราคาเบิก' : 'Req'} ฿{(p.priceRequisition ?? p.price ?? 0).toLocaleString()}<span className="text-slate-400 font-semibold text-[11px] ml-1">/ {p.unit}</span></p>
            <p className="text-[13px] font-bold font-mono text-slate-700">{lang === 'th' ? 'ราคาขาย' : 'Sale'} ฿{(p.priceSale ?? p.price ?? 0).toLocaleString()}</p>
          </div>

          {/* ปุ่มจัดการ */}
          <div className="flex flex-wrap items-center gap-1.5 mt-auto pt-3">
            {/* เพิ่มจำนวนสินค้า (รับของเข้าคลัง) */}
            <button onClick={() => onAddStock(p)} title={lang==='th'?'เพิ่มจำนวนสินค้า':'Add stock'}
              className="flex items-center gap-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-[10px] font-black text-slate-500 hover:text-[#f56522] hover:border-orange-100 transition-all"><PlusCircle size={14}/> {lang==='th'?'เพิ่มจำนวน':'Add stock'}</button>
            {/* แก้ไข */}
            <button onClick={() => onEdit(p)} title={lang==='th'?'แก้ไข':'Edit'}
              className="flex items-center gap-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-[10px] font-black text-slate-500 hover:text-blue-500 hover:border-blue-100 transition-all"><Pencil size={14}/> {lang==='th'?'แก้ไข':'Edit'}</button>
            {/* ลบ */}
            <button onClick={() => onDelete(p)} title={lang==='th'?'ลบ':'Delete'}
              className="flex items-center gap-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-[10px] font-black text-slate-400 hover:text-rose-500 hover:border-rose-100 transition-all"><Trash2 size={14}/> {lang==='th'?'ลบ':'Delete'}</button>
          </div>
        </div>

        {/* คอลัมน์ขวา — toggle เปิด/ปิด + จำนวนคงเหลือตัวเลขใหญ่ */}
        <div className="shrink-0 flex flex-col items-end justify-between text-right">
          <button onClick={() => onToggleActive(p)} title={isActive ? (lang==='th'?'ปิดเบิก':'Hide') : (lang==='th'?'เปิดเบิก':'Show')}
            className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-[10px] font-black border transition-all ${isActive ? 'bg-emerald-50 border-emerald-100 text-emerald-600' : 'bg-slate-100 border-slate-200 text-slate-400'}`}>
            {isActive ? <Eye size={13}/> : <EyeOff size={13}/>}
            {isActive ? (lang==='th'?'เปิด':'On') : (lang==='th'?'ปิด':'Off')}
          </button>

          <div className={`mt-3 px-4 py-2 rounded-[14px] border ${stockBg}`}>
            <p className="text-[9px] font-black uppercase tracking-widest text-slate-400 leading-none">{lang === 'th' ? 'คงเหลือ' : 'In stock'}</p>
            <p className={`font-mono font-black leading-none mt-1.5 ${stockColor}`}>
              <span className="text-[34px]">{(p.stock || 0).toLocaleString()}</span>
              <span className="text-[13px] ml-1">{p.unit}</span>
            </p>
          </div>
          {/* ยอดรับเข้าสะสม — เทียบของจริงที่สั่งมาลงกับที่เหลือในระบบ */}
          <p className="text-[10px] font-semibold text-slate-400 mt-2 whitespace-nowrap">
            {lang === 'th' ? 'รับเข้าทั้งหมด' : 'Total received'} <span className="font-mono font-black text-slate-500">{totalReceived.toLocaleString()}</span> · {lang === 'th' ? 'จ่ายออก' : 'out'} <span className="font-mono font-black text-slate-500">{issued.toLocaleString()}</span>
          </p>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-6xl mx-auto animate-in fade-in duration-500 space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div className="relative flex-1 max-w-sm"><svg className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg><input type="text" value={search} onChange={e => setSearch(e.target.value)} placeholder={lang === 'th' ? 'ค้นหาชื่อหรือรหัสพัสดุ...' : 'Search items...'} className="w-full pl-10 pr-9 py-3 bg-white border border-slate-200 rounded-[14px] text-[13px] outline-none focus:border-[#f56522] focus:ring-2 focus:ring-orange-100 transition-all"/>{search && <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"><X size={14}/></button>}</div>
        <button onClick={onAdd} className="shrink-0 bg-[#f56522] text-white font-black py-3 px-6 rounded-[14px] text-[11px] uppercase shadow-md active:scale-95 transition-all flex items-center gap-2 tracking-widest"><PlusCircle size={16}/> {t.addProductTitle}</button>
      </div>

      {/* สินค้าแยกตามปี — คั่นด้วยเส้นบาง */}
      {byYear.map(([year, items]) => (
        <div key={year}>
          <div className="flex items-center gap-3 mb-3">
            <p className="text-[12px] font-black text-slate-700 whitespace-nowrap">
              {lang === 'th' ? `ปี ${year}` : year}
              {Number(year) < thisBE && <span className="ml-2 text-[10px] font-bold text-[#f56522] bg-orange-50 px-2 py-0.5 rounded-full">{lang === 'th' ? 'งบ Admin' : 'admin'}</span>}
            </p>
            <span className="text-[10px] font-bold text-slate-300">{items.length} {lang === 'th' ? 'รายการ' : 'items'}</span>
            <div className="flex-1 border-t border-slate-100"/>
          </div>
          <div className="flex flex-col gap-3">
            {items.map(p => <ProductRow key={p.id} p={p}/>)}
          </div>
        </div>
      ))}

      {filtered.length === 0 && (<div className="text-center py-16 text-slate-300"><Package size={40} className="mx-auto mb-3 opacity-30"/><p className="font-semibold text-[14px]">{search ? (lang === 'th' ? `ไม่พบ "${search}"` : `No results for "${search}"`) : (lang === 'th' ? 'ยังไม่มีสินค้าในคลัง' : 'No products')}</p>{search && <button onClick={() => setSearch('')} className="mt-2 text-[12px] text-[#f56522] font-semibold">{lang === 'th' ? 'ล้างการค้นหา' : 'Clear'}</button>}</div>)}

      {archivedProducts.length > 0 && (
        <div>
          <div className="flex items-center gap-3 mb-4"><Archive size={16} className="text-slate-400"/><h4 className="text-[13px] font-bold text-slate-400">{lang === 'th' ? `Archive (${archivedProducts.length})` : `Archived (${archivedProducts.length})`}</h4></div>
          <div className="bg-white rounded-[20px] border border-slate-100 overflow-hidden shadow-sm opacity-70">
            <table className="w-full text-left text-[12px]">
              <thead className="bg-slate-50 text-[10px] font-semibold text-slate-400 uppercase tracking-wide"><tr><th className="px-5 py-3">{lang === 'th' ? 'ชื่อสินค้า' : 'Name'}</th><th className="px-5 py-3 text-center">{lang === 'th' ? 'เบิกทั้งหมด' : 'Used'}</th><th className="px-5 py-3">{lang === 'th' ? 'Archive โดย' : 'By'}</th><th className="px-5 py-3">{lang === 'th' ? 'วันที่' : 'Date'}</th></tr></thead>
              <tbody className="divide-y divide-slate-50">{archivedProducts.map(p => { const totalQty = requests.reduce((sum, r) => { if (r.status !== 'APPROVED' && r.status !== 'DISPATCHED') return sum; return sum + (r.items || []).filter(i => i.productId === p.id).reduce((s, i) => s + i.quantity, 0); }, 0); return (<tr key={p.id} className="hover:bg-slate-50/50"><td className="px-5 py-3 font-semibold text-slate-600">{p.name}</td><td className="px-5 py-3 text-center text-slate-500">{totalQty} {p.unit}</td><td className="px-5 py-3 text-slate-400 text-[11px]">{p.archivedBy || '-'}</td><td className="px-5 py-3 text-slate-400 text-[11px] font-mono">{p.archivedAt?.seconds ? new Date(p.archivedAt.seconds * 1000).toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-US') : '-'}</td></tr>); })}</tbody>
            </table>
          </div>
        </div>
      )}

      {/* ดูรูปสินค้าทั้งหมด */}
      {viewer && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center z-[150] p-6 animate-in fade-in" onClick={() => setViewer(null)}>
          <div className="bg-white rounded-[24px] p-5 w-full max-w-lg shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-start gap-3 mb-3">
              <div className="min-w-0">
                <p className="text-[15px] font-black text-slate-800 truncate">{viewer.name}</p>
                {viewer.productCode && <p className="text-[10px] font-mono text-slate-400">{viewer.productCode}</p>}
              </div>
              <button onClick={() => setViewer(null)} className="p-2 hover:bg-slate-50 rounded-xl text-slate-400 shrink-0"><X size={20}/></button>
            </div>
            <ImageGallery images={viewer.images?.length ? viewer.images : (viewer.imageUrl ? [viewer.imageUrl] : [])} alt={viewer.name} heightClass="h-72" autoPlayMs={0} fit="contain"/>
            {viewer.description && <p className="text-[12px] text-slate-600 leading-relaxed whitespace-pre-wrap mt-3 bg-slate-50 rounded-[12px] p-3">{viewer.description}</p>}
          </div>
        </div>
      )}
    </div>
  );
};