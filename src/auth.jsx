import React from 'react';
import { Package, Loader2, CheckCircle2, ChevronDown, User2 } from 'lucide-react';

// ============================================
// Loading Screen
// ============================================
export const LoadingScreen = () => (
  <div className="h-screen w-full bg-[#fcfcfc] flex items-center justify-center font-sans">
    <Loader2 className="animate-spin text-[#f56522] w-8 h-8" />
  </div>
);

// ============================================
// Onboarding Screen — ดึงแผนก+คนจาก Firestore
// ============================================
export const OnboardingScreen = ({ toasts, removeToast, t, processing, onSubmit, Toast, departments, allUsers, googleUser }) => {

  // หา preset ที่ตรงกับ email ของผู้ login โดยอัตโนมัติก่อน (คนที่เคย login มาแล้วครั้งหนึ่ง)
  const autoMatched = React.useMemo(() => {
    if (!allUsers || !googleUser?.email) return null;
    return allUsers.find(u => u.email === googleUser.email);
  }, [allUsers, googleUser]);

  // ถ้า auto-match ไม่เจอ (เช่น user ใหม่ที่แอดมินเพิ่งเพิ่มชื่อไว้แต่ยังไม่เคย login)
  // ให้เลือกจาก preset ที่ "ยังไม่มี email ผูกไว้" เท่านั้น — แผนกของแต่ละชื่อถูกกำหนดโดยแอดมินไว้แล้ว
  // ผู้ใช้เลือกได้แค่ "ชื่อของตัวเอง" ไม่ใช่เลือกแผนกเองอิสระ จึงไม่เปิดช่องโหว่เดิมกลับมา
  const unclaimedPresets = React.useMemo(() => {
    if (!allUsers) return [];
    return allUsers.filter(u => u.isPreset && !u.email);
  }, [allUsers]);

  const [selectedPresetId, setSelectedPresetId] = React.useState('');
  const manualMatched = unclaimedPresets.find(u => u.id === selectedPresetId || u.uid === selectedPresetId) || null;

  const matchedUser = autoMatched || manualMatched;

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit({ existingUser: matchedUser });
  };

  return (
    <div className="h-screen w-full bg-[#fdfdfd] flex items-center justify-center p-4 antialiased leading-none font-sans overflow-hidden">
      <Toast toasts={toasts} removeToast={removeToast} />
      <div className="w-full max-w-[420px] bg-white border border-slate-100 rounded-[32px] p-8 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-2 bg-[#f56522]"></div>

        {/* Header */}
        <div className="flex flex-col items-center mb-6 mt-2">
          <div className="w-14 h-14 bg-emerald-50 rounded-[16px] flex items-center justify-center text-emerald-500 mb-4 shadow-sm border border-emerald-100">
            <CheckCircle2 size={28} />
          </div>
          <h2 className="text-[18px] font-black text-slate-900 tracking-tighter uppercase mb-1 text-center">{t.welcomeTitle}</h2>
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest text-center">{t.welcomeSub}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">


          {/* กรณี auto-match เจอทันที (เคย login มาแล้วก่อนหน้า) */}
          {autoMatched ? (
            <div className="bg-emerald-50 border border-emerald-100 rounded-[14px] p-4 flex items-center gap-2">
              <User2 size={16} className="text-emerald-500 shrink-0" />
              <div>
                <p className="text-[13px] font-bold text-emerald-700">
                  {autoMatched.name || autoMatched.email}
                </p>
                <p className="text-[11px] text-emerald-600 flex items-center gap-1 mt-0.5">
                  <CheckCircle2 size={11} /> ระบบจะเชื่อมบัญชีนี้กับข้อมูลของคุณ
                </p>
              </div>
            </div>
          ) : unclaimedPresets.length > 0 ? (
            /* กรณี user ใหม่ — เลือกชื่อของตัวเองจากรายชื่อที่แอดมินเพิ่มไว้ (แผนกกำหนดไว้แล้ว แก้ไม่ได้) */
            <div className="space-y-2">
              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest">
                {t.selectYourName || 'เลือกชื่อของคุณ'}
              </label>
              <div className="relative">
                <select value={selectedPresetId} onChange={e => setSelectedPresetId(e.target.value)} required
                  className="w-full bg-slate-50 border border-slate-200 rounded-[14px] px-4 py-3.5 text-[14px] font-bold text-slate-900 outline-none focus:ring-2 focus:ring-[#f56522]/30 focus:border-[#f56522] appearance-none cursor-pointer">
                  <option value="" disabled>{t.selectYourName || '-- เลือกชื่อของคุณ --'}</option>
                  {unclaimedPresets.map(u => (
                    <option key={u.id || u.uid} value={u.id || u.uid}>
                      {u.name} — {departments?.[u.dept]?.name || u.dept}
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={16} />
              </div>
              {manualMatched && (
                <p className="text-[11px] text-emerald-600 font-semibold mt-1 flex items-center gap-1">
                  <CheckCircle2 size={11} /> ระบบจะเชื่อมบัญชีนี้กับ "{manualMatched.name}"
                </p>
              )}
              <p className="text-[10px] text-slate-400">
                * ถ้าไม่เจอชื่อของคุณในรายการ กรุณาติดต่อผู้ดูแลระบบให้เพิ่มชื่อก่อน
              </p>
            </div>
          ) : (
            <div className="bg-rose-50 border border-rose-100 rounded-[14px] p-4 text-center">
              <p className="text-[12px] text-rose-500 font-semibold">
                ไม่พบข้อมูลของคุณในระบบ กรุณาติดต่อผู้ดูแลระบบเพื่อลงทะเบียน
              </p>
            </div>
          )}

          <button type="submit" disabled={processing || !matchedUser}
            className="w-full bg-[#f56522] disabled:opacity-40 py-4 rounded-[16px] font-black text-white text-[13px] uppercase tracking-[0.15em] hover:bg-orange-600 active:scale-95 transition-all shadow-md flex justify-center items-center gap-2 mt-2">
            {processing ? <Loader2 className="animate-spin w-4 h-4" /> : t.saveAndLogin}
          </button>
        </form>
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