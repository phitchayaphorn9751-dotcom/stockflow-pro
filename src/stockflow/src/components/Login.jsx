// components/Login.jsx
import { useState } from "react";
import { loginWithGoogle, setUser } from "../firebase";

const DEPARTMENTS = ["ฝ่ายบุคคล","ฝ่าย IT","ฝ่ายการเงิน","ฝ่ายปฏิบัติการ","ฝ่ายการตลาด"];

export default function Login({ onLogin }) {
  const [step,    setStep]    = useState("landing"); // landing | choose
  const [role,    setRole]    = useState("requester");
  const [dept,    setDept]    = useState("ฝ่ายบุคคล");
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState("");

  const handleGoogle = async () => {
    setLoading(true); setError("");
    try {
      const result = await loginWithGoogle();
      const u = result.user;
      // บันทึก / อัปเดต user doc
      await setUser(u.uid, {
        uid:         u.uid,
        email:       u.email,
        displayName: u.displayName,
        photoURL:    u.photoURL,
        role,
        dept: role === "requester" ? dept : null,
        updatedAt:   new Date().toISOString(),
      });
      onLogin({ uid: u.uid, email: u.email, displayName: u.displayName, photoURL: u.photoURL, role, dept: role==="requester" ? dept : null });
    } catch (e) {
      setError("เข้าสู่ระบบไม่สำเร็จ: " + e.message);
      setLoading(false);
    }
  };

  return (
    <div style={s.root}>
      <div style={s.bg} />
      <div style={s.card}>
        {/* brand */}
        <div style={s.brand}>
          <div style={s.logoMark}>SF</div>
          <div>
            <div style={s.logoTitle}>StockFlow</div>
            <div style={s.logoSub}>ระบบจัดการเบิกพัสดุ</div>
          </div>
        </div>

        {step === "landing" && (
          <>
            <div style={s.heading}>เข้าสู่ระบบ</div>
            <div style={s.desc}>เลือกบทบาทของคุณก่อนเข้าใช้งาน</div>
            <div style={s.roleRow}>
              {[
                { key:"requester", icon:"📋", title:"ผู้เบิกสินค้า", desc:"กรอกคำขอเบิกและดูโควต้าฝ่าย" },
                { key:"admin",     icon:"🛡️", title:"ผู้ดูแลระบบ",   desc:"อนุมัติคำขอ จัดการสต็อค และดูรายงาน" },
              ].map(r => (
                <button key={r.key} style={{ ...s.roleCard, ...(role===r.key ? s.roleCardActive : {}) }}
                  onClick={() => setRole(r.key)}>
                  <span style={s.roleIcon}>{r.icon}</span>
                  <div style={s.roleTitle}>{r.title}</div>
                  <div style={s.roleDesc}>{r.desc}</div>
                  {role===r.key && <div style={s.roleTick}>✓</div>}
                </button>
              ))}
            </div>

            {role === "requester" && (
              <div style={s.fieldGroup}>
                <label style={s.label}>ฝ่ายของคุณ</label>
                <select style={s.select} value={dept} onChange={e => setDept(e.target.value)}>
                  {DEPARTMENTS.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
            )}

            <button style={s.nextBtn} onClick={() => setStep("confirm")}>
              ถัดไป →
            </button>
          </>
        )}

        {step === "confirm" && (
          <>
            <div style={s.heading}>ยืนยันข้อมูล</div>
            <div style={s.confirmBox}>
              <div style={s.confirmRow}><span style={s.ck}>บทบาท</span><span style={s.cv}>{role==="admin" ? "🛡️ ผู้ดูแลระบบ" : "📋 ผู้เบิกสินค้า"}</span></div>
              {role==="requester" && <div style={s.confirmRow}><span style={s.ck}>ฝ่าย</span><span style={s.cv}>{dept}</span></div>}
            </div>
            {error && <div style={s.error}>{error}</div>}
            <button style={s.googleBtn} onClick={handleGoogle} disabled={loading}>
              {loading ? "กำลังเข้าสู่ระบบ..." : (
                <><GoogleIcon /> เข้าสู่ระบบด้วย Google</>
              )}
            </button>
            <button style={s.backBtn} onClick={() => { setStep("landing"); setError(""); }}>
              ← ย้อนกลับ
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48">
      <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.1 7.9 3l5.7-5.7C34 6.5 29.3 4 24 4 12.95 4 4 12.95 4 24s8.95 20 20 20 20-8.95 20-20c0-1.3-.1-2.7-.4-3.9z"/>
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.1 7.9 3l5.7-5.7C34 6.5 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.3 35.5 26.8 36 24 36c-5.2 0-9.7-3.3-11.3-8H6.1C9.5 35.6 16.2 44 24 44z"/>
      <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.3 4.2-4.3 5.6l6.2 5.2C41.1 35.2 44 30 44 24c0-1.3-.1-2.7-.4-3.9z"/>
    </svg>
  );
}

const COPPER = "#b87333";
const s = {
  root:{ minHeight:"100vh", display:"flex", alignItems:"center", justifyContent:"center", background:"#fafaf8", position:"relative", fontFamily:"'Sarabun',sans-serif" },
  bg:{ position:"fixed", inset:0, background:"radial-gradient(ellipse at 30% 20%, rgba(184,115,51,0.07), transparent 60%), radial-gradient(ellipse at 70% 80%, rgba(201,168,76,0.06), transparent 60%)", pointerEvents:"none" },
  card:{ background:"#fff", border:"1px solid #e8d5bc", borderRadius:20, padding:"40px 36px", width:"100%", maxWidth:480, boxShadow:"0 8px 40px rgba(139,90,30,0.1)", position:"relative", zIndex:1 },
  brand:{ display:"flex", alignItems:"center", gap:12, marginBottom:28 },
  logoMark:{ width:42, height:42, borderRadius:11, background:`linear-gradient(135deg,${COPPER},#c9a84c)`, display:"flex", alignItems:"center", justifyContent:"center", fontWeight:800, fontSize:16, color:"#fff", boxShadow:"0 3px 10px rgba(184,115,51,0.35)" },
  logoTitle:{ fontSize:20, fontWeight:800, color:"#271f18" },
  logoSub:{ fontSize:12, color:"#a89880" },
  heading:{ fontSize:22, fontWeight:800, color:"#271f18", marginBottom:6 },
  desc:{ fontSize:13.5, color:"#a89880", marginBottom:24 },
  roleRow:{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12, marginBottom:20 },
  roleCard:{ background:"#fafaf8", border:"2px solid #e2d8cc", borderRadius:12, padding:"18px 14px", textAlign:"center", cursor:"pointer", transition:"all .18s", position:"relative" },
  roleCardActive:{ borderColor:COPPER, background:"#f5ece0", boxShadow:`0 0 0 3px rgba(184,115,51,0.12)` },
  roleIcon:{ fontSize:28, display:"block", marginBottom:8 },
  roleTitle:{ fontSize:14, fontWeight:700, color:"#271f18", marginBottom:4 },
  roleDesc:{ fontSize:11.5, color:"#a89880", lineHeight:1.5 },
  roleTick:{ position:"absolute", top:8, right:10, color:COPPER, fontWeight:700, fontSize:14 },
  fieldGroup:{ marginBottom:20 },
  label:{ display:"block", fontSize:12.5, fontWeight:600, color:"#5c4d3c", marginBottom:6 },
  select:{ width:"100%", padding:"10px 12px", border:"1.5px solid #e2d8cc", borderRadius:8, fontSize:13.5, color:"#3d3028", background:"#fff", fontFamily:"inherit", outline:"none" },
  nextBtn:{ width:"100%", padding:"12px", background:`linear-gradient(135deg,${COPPER},#d4954a)`, border:"none", borderRadius:10, color:"#fff", fontSize:15, fontWeight:700, cursor:"pointer", fontFamily:"inherit", boxShadow:"0 3px 12px rgba(184,115,51,0.3)" },
  confirmBox:{ background:"#f5ece0", border:"1px solid #e8d5bc", borderRadius:10, padding:"14px 16px", marginBottom:20 },
  confirmRow:{ display:"flex", justifyContent:"space-between", fontSize:13.5, marginBottom:6, alignItems:"center" },
  ck:{ color:"#a89880", fontWeight:500 },
  cv:{ color:"#271f18", fontWeight:700 },
  error:{ background:"#fdf0ee", border:"1px solid #f5c6c0", color:"#c0392b", borderRadius:8, padding:"10px 14px", fontSize:13, marginBottom:14 },
  googleBtn:{ width:"100%", padding:"12px", background:"#fff", border:"1.5px solid #e2d8cc", borderRadius:10, color:"#3d3028", fontSize:14, fontWeight:600, cursor:"pointer", fontFamily:"inherit", display:"flex", alignItems:"center", justifyContent:"center", gap:10, marginBottom:10, boxShadow:"0 2px 8px rgba(0,0,0,0.06)", transition:"all .18s" },
  backBtn:{ width:"100%", padding:"10px", background:"transparent", border:"none", color:"#a89880", fontSize:13, cursor:"pointer", fontFamily:"inherit" },
};
