// pages/requester/RequestForm.jsx
import { useState, useEffect } from "react";
import { createOrder, fmt, currentMonth, getQuotaUsed } from "../../firebase";

const QUOTA_PER_DEPT = {
  "ฝ่ายบุคคล":    5000,
  "ฝ่าย IT":      15000,
  "ฝ่ายการเงิน":  8000,
  "ฝ่ายปฏิบัติการ": 20000,
  "ฝ่ายการตลาด": 10000,
};

const COPPER = "#b87333";

export default function RequestForm({ user, products, orders, showToast, onSuccess }) {
  const [form, setForm]     = useState({ name: user.displayName, dept: user.dept, productId:"", qty:1, note:"" });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const set = (k, v) => { setForm(p => ({...p,[k]:v})); setErrors(p => ({...p,[k]:""})); };

  const quota     = QUOTA_PER_DEPT[form.dept] || 5000;
  const used      = getQuotaUsed(orders, form.dept, currentMonth());
  const remain    = Math.max(0, quota - used);
  const usedPct   = Math.min(100, (used / quota) * 100);

  const selectedP = products.find(p => p.id === form.productId);
  const cost      = selectedP ? selectedP.price * (parseInt(form.qty)||0) : 0;
  const overQuota = cost > remain;
  const overStock = selectedP && (parseInt(form.qty)||0) > selectedP.stock;

  const validate = () => {
    const e = {};
    if (!form.name.trim())    e.name = "กรุณากรอกชื่อ";
    if (!form.productId)      e.productId = "กรุณาเลือกสินค้า";
    if ((parseInt(form.qty)||0) < 1) e.qty = "จำนวนต้องมากกว่า 0";
    if (overStock)  e.qty = "สต็อกสินค้าไม่เพียงพอ";
    if (overQuota)  e.productId = `โควต้าไม่พอ (ต้องการ ฿${fmt(cost)}, เหลือ ฿${fmt(remain)})`;
    return e;
  };

  const handleSubmit = async () => {
    const e = validate();
    if (Object.keys(e).length) { setErrors(e); return; }
    setLoading(true);
    try {
      await createOrder({
        requester:     form.name,
        requesterEmail: user.email,
        requesterUid:  user.uid,
        dept:          form.dept,
        productId:     form.productId,
        productName:   selectedP.name,
        productUnit:   selectedP.unit,
        qty:           parseInt(form.qty),
        amount:        cost,
        note:          form.note.trim(),
        status:        "PENDING",
      });
      showToast("ส่งคำขอเบิกเรียบร้อยแล้ว");
      setForm(p => ({...p, productId:"", qty:1, note:""}));
      setErrors({});
      onSuccess?.();
    } catch(err) {
      showToast("เกิดข้อผิดพลาด: " + err.message, "error");
    }
    setLoading(false);
  };

  const barColor = usedPct > 80 ? "#c0392b" : usedPct > 55 ? "#d4954a" : "#2e7d46";

  return (
    <div className="fade-in" style={{ maxWidth:620 }}>
      <div style={s.pageHeader}>
        <div style={s.pageTitle}>เบิกสินค้า</div>
        <div style={s.pageSub}>กรอกข้อมูลเพื่อส่งคำขอเบิกพัสดุ</div>
      </div>

      {/* Quota banner */}
      <div style={{ ...s.quotaBanner, borderColor: overQuota ? "#f5c6c0" : "#e8d5bc", background: overQuota ? "#fdf0ee" : "#f5ece0" }}>
        <div style={s.quotaBannerTop}>
          <span style={s.quotaBannerLabel}>โควต้าเดือนนี้ — {form.dept}</span>
          <span style={{ fontSize:12, fontWeight:700, color:barColor }}>ใช้ไป {Math.round(usedPct)}%</span>
        </div>
        <div style={s.barBg}>
          <div style={{ ...s.barFill, width:`${usedPct}%`, background:barColor }} />
        </div>
        <div style={s.quotaNums}>
          <span>ใช้ไป ฿{fmt(used)}</span>
          <span style={{ color: overQuota ? "#c0392b" : "#2e7d46", fontWeight:600 }}>คงเหลือ ฿{fmt(remain)} / ฿{fmt(quota)}</span>
        </div>
      </div>

      {/* Form card */}
      <div style={s.card}>
        <div style={s.grid2}>
          <Field label="ชื่อผู้เบิก" error={errors.name}>
            <input style={inp(errors.name)} value={form.name} onChange={e=>set("name",e.target.value)} placeholder="ชื่อ-นามสกุล" />
          </Field>
          <Field label="ฝ่าย">
            <input style={{...inp(),"background":"#f5f0e8"}} value={form.dept} readOnly />
          </Field>
        </div>

        <div style={s.grid2}>
          <Field label="สินค้า *" error={errors.productId}>
            <select style={inp(errors.productId)} value={form.productId} onChange={e=>set("productId",e.target.value)}>
              <option value="">— เลือกสินค้า —</option>
              {products.map(p=>(
                <option key={p.id} value={p.id}>
                  {p.name} (คงเหลือ {p.stock} {p.unit})
                </option>
              ))}
            </select>
          </Field>
          <Field label="จำนวน *" error={errors.qty}>
            <input style={inp(errors.qty)} type="number" min="1" value={form.qty} onChange={e=>set("qty",e.target.value)} />
          </Field>
        </div>

        <Field label="หมายเหตุ">
          <input style={inp()} value={form.note} onChange={e=>set("note",e.target.value)} placeholder="ระบุเหตุผลหรือรายละเอียดเพิ่มเติม" />
        </Field>

        {/* Cost preview */}
        {selectedP && parseInt(form.qty) > 0 && (
          <div style={{ ...s.costBox, background: (overQuota||overStock)?"#fdf0ee":"#edf7f1", borderColor:(overQuota||overStock)?"#f5c6c0":"#a3e6b8" }}>
            <div style={s.costRow}>
              <span style={{ color:"#a89880" }}>ราคาต่อหน่วย</span>
              <span>฿{fmt(selectedP.price)} × {form.qty} {selectedP.unit}</span>
            </div>
            <div style={{ ...s.costRow, borderTop:"1px solid #e8d5bc", paddingTop:8, marginTop:4 }}>
              <span style={{ fontWeight:700 }}>มูลค่ารวม</span>
              <span style={{ fontSize:20, fontWeight:800, color:(overQuota||overStock)?"#c0392b":"#2e7d46" }}>฿{fmt(cost)}</span>
            </div>
            {overStock && <div style={s.warnTag}>⚠ สต็อกสินค้าไม่เพียงพอ</div>}
            {overQuota && !overStock && <div style={s.warnTag}>⚠ มูลค่าเกินโควต้าที่เหลืออยู่</div>}
          </div>
        )}

        <button style={{ ...s.submitBtn, opacity:(loading||!form.productId||overQuota||overStock)?0.5:1 }}
          onClick={handleSubmit} disabled={loading||!form.productId||overQuota||overStock}>
          {loading ? "กำลังส่ง..." : "✦ ส่งคำขอเบิกสินค้า"}
        </button>
      </div>
    </div>
  );
}

function Field({ label, error, children }) {
  return (
    <div style={{ display:"flex", flexDirection:"column", gap:5, marginBottom:14 }}>
      <label style={{ fontSize:12.5, fontWeight:600, color:"#5c4d3c" }}>{label}</label>
      {children}
      {error && <span style={{ fontSize:12, color:"#c0392b" }}>{error}</span>}
    </div>
  );
}

const inp = (err) => ({
  width:"100%", padding:"9px 12px", border:`1.5px solid ${err?"#f5c6c0":"#e2d8cc"}`,
  borderRadius:8, fontSize:13.5, color:"#3d3028", background:"#fff",
  fontFamily:"'Sarabun',sans-serif", outline:"none", boxShadow: err?"0 0 0 3px rgba(192,57,43,0.08)":"none",
});

const s = {
  pageHeader:{ marginBottom:24 },
  pageTitle:{ fontSize:24, fontWeight:800, color:"#271f18", fontFamily:"'Playfair Display',serif" },
  pageSub:{ fontSize:13, color:"#a89880", marginTop:4 },
  quotaBanner:{ border:"1px solid", borderRadius:12, padding:"14px 18px", marginBottom:20 },
  quotaBannerTop:{ display:"flex", justifyContent:"space-between", marginBottom:8 },
  quotaBannerLabel:{ fontSize:13, fontWeight:600, color:"#5c4d3c" },
  barBg:{ height:6, background:"#e2d8cc", borderRadius:999, overflow:"hidden", marginBottom:7 },
  barFill:{ height:"100%", borderRadius:999, transition:"width .5s" },
  quotaNums:{ display:"flex", justifyContent:"space-between", fontSize:12, color:"#a89880" },
  card:{ background:"#fff", border:"1px solid #e2d8cc", borderRadius:14, padding:26, boxShadow:"0 2px 12px rgba(139,90,30,0.08)" },
  grid2:{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14 },
  costBox:{ border:"1px solid", borderRadius:10, padding:"14px 16px", marginBottom:18 },
  costRow:{ display:"flex", justifyContent:"space-between", fontSize:13.5, color:"#5c4d3c", marginBottom:4 },
  warnTag:{ marginTop:8, background:"#fff0ee", border:"1px solid #f5c6c0", color:"#c0392b", borderRadius:6, padding:"5px 10px", fontSize:12, fontWeight:600 },
  submitBtn:{ width:"100%", padding:"13px", background:`linear-gradient(135deg,#b87333,#d4954a)`, border:"none", borderRadius:10, color:"#fff", fontSize:15, fontWeight:700, cursor:"pointer", fontFamily:"'Sarabun',sans-serif", boxShadow:"0 3px 12px rgba(184,115,51,0.3)", transition:"all .18s" },
};
