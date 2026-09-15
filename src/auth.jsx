import React from 'react';
import { Package, Loader2, CheckCircle2, ChevronLeft, ChevronRight, User2, Building2, LogOut } from 'lucide-react';

// ============================================
// Loading Screen
// ============================================
export const LoadingScreen = () => (
  <div className="h-screen w-full bg-[#fcfcfc] flex items-center justify-center font-sans">
    <Loader2 className="animate-spin text-[#f56522] w-8 h-8" />
  </div>
);

// ============================================
// Onboarding Screen — login Google ครั้งแรก
// ขั้นที่ 1 เลือกแผนก → ขั้นที่ 2 เลือกชื่อตัวเอง (เฉพาะชื่อที่ยังไม่ถูกจับคู่กับอีเมล)
// เมื่อยืนยันแล้วระบบผูก uid+email ไว้ ครั้งหน้า login จะเข้าระบบได้ทันที
// ============================================
export const OnboardingScreen = ({ toasts, removeToast, t, processing, onSubmit, onSignOut, Toast, departments, allUsers, googleUser }) => {

  // ชื่อที่แอดมินเพิ่มไว้แต่ยังไม่มีอีเมลผูก
  const unclaimedPresets = React.useMemo(
    () => (allUsers || []).filter(u => u.isPreset && !u.email),
    [allUsers]
  );

  // แผนกที่ยังไม่ถูกลบ พร้อมจำนวนชื่อว่างในแผนกนั้น (แสดงเฉพาะแผนกที่มีชื่อว่าง)
  const deptOptions = React.useMemo(() => {
    const counts = {};
    unclaimedPresets.forEach(u => { counts[u.dept] = (counts[u.dept] || 0) + 1; });
    return Object.keys(counts)
      .filter(id => !departments?.[id]?.deleted)
      .map(id => ({ id, name: departments?.[id]?.name || id, count: counts[id] }))
      .sort((a, b) => a.name.localeCompare(b.name, 'th'));
  }, [unclaimedPresets, departments]);

  const [selectedDept, setSelectedDept] = React.useState(null);
  const [selectedId, setSelectedId] = React.useState(null);

  const namesInDept = React.useMemo(
    () => unclaimedPresets
      .filter(u => u.dept === selectedDept)
      .sort((a, b) => (a.name || '').localeCompare(b.name || '', 'th')),
    [unclaimedPresets, selectedDept]
  );
  const selectedUser = namesInDept.find(u => u.id === selectedId) || null;

  const goBack = () => { setSelectedDept(null); setSelectedId(null); };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (selectedUser) onSubmit({ existingUser: selectedUser });
  };

  const step = selectedDept ? 2 : 1;
  const itemCls = (active) => `w-full text-left px-4 py-3.5 rounded-[14px] border transition-all flex items-center justify-between gap-3 ${
    active ? 'bg-orange-50 border-[#f56522] ring-2 ring-[#f56522]/20' : 'bg-slate-50 border-slate-200 hover:border-slate-300 hover:bg-white'
  }`;

  return (
    <div className="h-screen w-full bg-[#fdfdfd] flex items-center justify-center p-4 antialiased font-sans overflow-hidden">
      <Toast toasts={toasts} removeToast={removeToast} />
      <div className="w-full max-w-[420px] max-h-full flex flex-col bg-white border border-slate-100 rounded-[32px] p-8 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-2 bg-[#f56522]"></div>

        {/* Header */}
        <div className="flex flex-col items-center mb-5 mt-2 shrink-0">
          <div className="w-14 h-14 bg-orange-50 rounded-[16px] flex items-center justify-center text-[#f56522] mb-4 shadow-sm border border-orange-100">
            {step === 1 ? <Building2 size={26} /> : <User2 size={26} />}
          </div>
          <h2 className="text-[18px] font-black text-slate-900 tracking-tighter mb-1 text-center">
            {step === 1 ? 'เลือกแผนกของคุณ' : 'เลือกชื่อของคุณ'}
          </h2>
          <p className="text-[11px] font-semibold text-slate-400 text-center leading-relaxed">
            เข้าสู่ระบบด้วย <span className="text-slate-600">{googleUser?.email}</span><br/>
            ขั้นตอนนี้ทำเพียงครั้งแรกครั้งเดียว
          </p>
          <div className="flex gap-1.5 mt-3">
            <span className="h-1.5 w-8 rounded-full bg-[#f56522]" />
            <span className={`h-1.5 w-8 rounded-full ${step === 2 ? 'bg-[#f56522]' : 'bg-slate-200'}`} />
          </div>
        </div>

        {deptOptions.length === 0 ? (
          <div className="bg-rose-50 border border-rose-100 rounded-[14px] p-4 text-center">
            <p className="text-[12px] text-rose-500 font-semibold leading-relaxed">
              ไม่พบรายชื่อที่รอลงทะเบียนในระบบ<br/>กรุณาติดต่อผู้ดูแลระบบเพื่อเพิ่มชื่อของคุณ
            </p>
          </div>
        ) : step === 1 ? (
          <div className="space-y-2 overflow-y-auto min-h-0 -mx-1 px-1">
            {deptOptions.map(d => (
              <button key={d.id} type="button" onClick={() => setSelectedDept(d.id)} className={itemCls(false)}>
                <span className="text-[14px] font-bold text-slate-800">{d.name}</span>
                <span className="flex items-center gap-2 text-[11px] font-semibold text-slate-400">
                  {d.count} ชื่อ <ChevronRight size={16} />
                </span>
              </button>
            ))}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col min-h-0">
            <button type="button" onClick={goBack}
              className="self-start flex items-center gap-1 text-[12px] font-bold text-slate-500 hover:text-[#f56522] mb-3 shrink-0">
              <ChevronLeft size={16} /> {departments?.[selectedDept]?.name || selectedDept}
            </button>

            <div className="space-y-2 overflow-y-auto min-h-0 -mx-1 px-1">
              {namesInDept.length === 0 ? (
                <p className="text-[12px] text-slate-400 text-center py-4">ไม่มีชื่อว่างในแผนกนี้แล้ว</p>
              ) : namesInDept.map(u => (
                <button key={u.id} type="button" onClick={() => setSelectedId(u.id)} className={itemCls(selectedId === u.id)}>
                  <span className="text-[14px] font-bold text-slate-800">{u.name}</span>
                  {selectedId === u.id && <CheckCircle2 size={18} className="text-[#f56522] shrink-0" />}
                </button>
              ))}
            </div>

            <p className="text-[10px] text-slate-400 mt-3 shrink-0">
              * ถ้าไม่เจอชื่อของคุณ กรุณาติดต่อผู้ดูแลระบบให้เพิ่มชื่อก่อน
            </p>

            <button type="submit" disabled={processing || !selectedUser}
              className="shrink-0 w-full bg-[#f56522] disabled:opacity-40 py-4 rounded-[16px] font-black text-white text-[13px] tracking-[0.1em] hover:bg-orange-600 active:scale-95 transition-all shadow-md flex justify-center items-center gap-2 mt-4">
              {processing ? <Loader2 className="animate-spin w-4 h-4" /> : (selectedUser ? `ยืนยัน ฉันคือ "${selectedUser.name}"` : t.saveAndLogin)}
            </button>
          </form>
        )}

        {onSignOut && (
          <button type="button" onClick={onSignOut}
            className="shrink-0 mt-4 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-slate-400 hover:text-rose-500">
            <LogOut size={12} /> ไม่ใช่บัญชีนี้? ออกจากระบบ
          </button>
        )}
      </div>
    </div>
  );
};

// ============================================
// Auth Screen — Google Login เท่านั้น
// ============================================
export const AuthScreen = ({ toasts, removeToast, t, processing, onGoogleLogin, Toast }) => (
  <div className="h-screen w-full bg-[#fdfdfd] flex items-center justify-center p-4 antialiased leading-none font-sans overflow-hidden">
    <Toast toasts={toasts} removeToast={removeToast} />
    <div className="w-full max-w-[400px] bg-white border border-slate-100 rounded-[32px] p-10 shadow-2xl relative overflow-hidden">
      <div className="absolute top-0 left-0 w-full h-2 bg-[#f56522]"></div>

      {/* Logo */}
      <div className="flex flex-col items-center mb-10 mt-4">
        <div className="w-16 h-16 bg-[#f56522] rounded-[18px] flex items-center justify-center text-white mb-6 shadow-lg shadow-orange-200">
          <Package size={32} />
        </div>
        <h2 className="text-[28px] font-black text-slate-900 tracking-tighter uppercase mb-1">
          StockFlow <span className="text-[#f56522]">Pro</span>
        </h2>
        <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">ระบบจัดการพัสดุ</p>
      </div>

      {/* Google Login */}
      <button onClick={onGoogleLogin} disabled={processing}
        className="w-full bg-white border-2 border-slate-200 py-4 rounded-[16px] font-black text-slate-700 text-[13px] uppercase tracking-widest hover:bg-slate-50 hover:border-slate-300 active:scale-95 transition-all shadow-sm flex justify-center items-center gap-3">
        {processing ? <Loader2 className="animate-spin w-5 h-5 text-slate-400" /> : (
          <>
            <svg className="w-5 h-5" viewBox="0 0 48 48">
              <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
              <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
              <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
              <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
              <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
            </svg>
            เข้าสู่ระบบด้วย Google
          </>
        )}
      </button>

      <p className="text-center text-[10px] text-slate-300 font-semibold mt-6 leading-relaxed">
        สำหรับบุคลากรที่ได้รับการลงทะเบียนแล้วเท่านั้น<br/>
        ติดต่อผู้ดูแลระบบหากไม่สามารถเข้าใช้งานได้
      </p>
    </div>
  </div>
);