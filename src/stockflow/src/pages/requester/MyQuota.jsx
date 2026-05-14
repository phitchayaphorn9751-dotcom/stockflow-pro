// pages/requester/MyQuota.jsx
import { fmt, currentMonth, getQuotaUsed } from "../../firebase";

const QUOTA_PER_DEPT = {
  "ฝ่ายบุคคล":      5000,
  "ฝ่าย IT":        15000,
  "ฝ่ายการเงิน":    8000,
  "ฝ่ายปฏิบัติการ": 20000,
  "ฝ่ายการตลาด":   10000,
};

export default function MyQuota({ user, orders }) {
  const dept   = user.dept;
  const quota  = QUOTA_PER_DEPT[dept] || 5000;
  const used   = getQuotaUsed(orders, dept, currentMonth());
  const remain = Math.max(0, quota - used);
  const pct    = Math.min(100, (used / quota) * 100);
  const barColor = pct > 80 ? "#c0392b" : pct > 55 ? "#d4954a" : "#2e7d46";

  // ประวัติการเบิกของฝ่ายตัวเอง (approved เท่านั้นสำหรับ quota)
  const myOrders = orders.filter(o => o.dept === dept);
  const month = currentMonth();
  const monthOrders = myOrders.filter(o => {
    const d = o.createdAt?.toDate?.()?.toISOString?.() || "";
    return d.startsWith(month);
  });

  return (
    <div className="fade-in">
      <div style={s.pageHeader}>
        <div style={s.pageTitle}>โควต้าของฉัน</div>
        <div style={s.pageSub}>{dept} — เดือน {new Date().toLocaleDateString("th-TH",{month:"long",year:"numeric"})}</div>
      </div>

      {/* Big quota card */}
      <div style={s.bigCard}>
        <div style={s.bigTop}>
          <div>
            <div style={s.bigLabel}>งบประมาณที่เหลือ</div>
            <div style={{ ...s.bigAmount, color:barColor }}>฿{fmt(remain)}</div>
          </div>
          <div style={s.circleWrap}>
            <svg width="90" height="90" viewBox="0 0 90 90">
              <circle cx="45" cy="45" r="38" fill="none" stroke="#e8d5bc" strokeWidth="7"/>
              <circle cx="45" cy="45" r="38" fill="none" stroke={barColor} strokeWidth="7"
                strokeDasharray={`${2*Math.PI*38}`}
                strokeDashoffset={`${2*Math.PI*38*(1-pct/100)}`}
                strokeLinecap="round"
                transform="rotate(-90 45 45)"
                style={{transition:"stroke-dashoffset .6s ease"}}
              />
              <text x="45" y="49" textAnchor="middle" fontSize="16" fontWeight="700" fill={barColor} fontFamily="Sarabun">
                {Math.round(pct)}%
              </text>
            </svg>
          </div>
        </div>
        <div style={s.barBg}>
          <div style={{ ...s.barFill, width:`${pct}%`, background:barColor }} />
        </div>
        <div style={s.statsRow}>
          <div style={s.stat}>
            <div style={s.statVal}>฿{fmt(used)}</div>
            <div style={s.statLabel}>ใช้ไปแล้ว</div>
          </div>
          <div style={{ width:1, background:"#e8d5bc" }} />
          <div style={s.stat}>
            <div style={s.statVal}>฿{fmt(quota)}</div>
            <div style={s.statLabel}>งบรวมต่อเดือน</div>
          </div>
          <div style={{ width:1, background:"#e8d5bc" }} />
          <div style={s.stat}>
            <div style={{ ...s.statVal, color:barColor }}>฿{fmt(remain)}</div>
            <div style={s.statLabel}>คงเหลือ</div>
          </div>
        </div>
      </div>

      {/* Recent orders this month */}
      <div style={s.secTitle}>ประวัติการเบิกเดือนนี้</div>
      {monthOrders.length === 0
        ? <div style={s.empty}>ยังไม่มีรายการเบิกในเดือนนี้</div>
        : (
          <div style={s.tableWrap}>
            <table style={s.table}>
              <thead>
                <tr>
                  {["เลขที่","สินค้า","จำนวน","มูลค่า","สถานะ","วันที่"].map(h=>(
                    <th key={h} style={s.th}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {monthOrders.map(o => {
                  const sc  = {PENDING:"#b87333",APPROVED:"#2e7d46",REJECTED:"#c0392b"}[o.status];
                  const sl  = {PENDING:"รอดำเนินการ",APPROVED:"อนุมัติแล้ว",REJECTED:"ปฏิเสธ"}[o.status];
                  const dateStr = o.createdAt?.toDate?.()
                    ? o.createdAt.toDate().toLocaleDateString("th-TH",{dateStyle:"short"})
                    : "-";
                  return (
                    <tr key={o.id} style={s.tr}>
                      <td style={{ ...s.td, fontFamily:"monospace", color:"#8b5a1e", fontWeight:600 }}>{o.id?.slice(0,8)}</td>
                      <td style={{ ...s.td, color:"#3d3028", fontWeight:500 }}>{o.productName}</td>
                      <td style={s.td}>{o.qty} {o.productUnit}</td>
                      <td style={{ ...s.td, fontWeight:700, color:"#271f18" }}>฿{fmt(o.amount)}</td>
                      <td style={s.td}>
                        <span style={{ ...s.badge, color:sc, background:`${sc}18`, border:`1px solid ${sc}30` }}>{sl}</span>
                      </td>
                      <td style={{ ...s.td, color:"#a89880" }}>{dateStr}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )
      }
    </div>
  );
}

const s = {
  pageHeader:{ marginBottom:24 },
  pageTitle:{ fontSize:24, fontWeight:800, color:"#271f18" },
  pageSub:{ fontSize:13, color:"#a89880", marginTop:4 },
  bigCard:{ background:"#fff", border:"1px solid #e2d8cc", borderRadius:16, padding:28, marginBottom:28, boxShadow:"0 2px 16px rgba(139,90,30,0.09)" },
  bigTop:{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:20 },
  bigLabel:{ fontSize:13, color:"#a89880", fontWeight:500, marginBottom:8 },
  bigAmount:{ fontSize:38, fontWeight:800, lineHeight:1 },
  circleWrap:{ flexShrink:0 },
  barBg:{ height:8, background:"#f0ebe2", borderRadius:999, overflow:"hidden", marginBottom:18 },
  barFill:{ height:"100%", borderRadius:999, transition:"width .6s ease" },
  statsRow:{ display:"flex", gap:0, alignItems:"stretch" },
  stat:{ flex:1, textAlign:"center", padding:"12px 0" },
  statVal:{ fontSize:18, fontWeight:800, color:"#271f18" },
  statLabel:{ fontSize:11.5, color:"#a89880", marginTop:3 },
  secTitle:{ fontSize:12, fontWeight:700, color:"#b87333", textTransform:"uppercase", letterSpacing:1.1, marginBottom:12 },
  empty:{ textAlign:"center", color:"#a89880", padding:"40px 0", fontSize:14 },
  tableWrap:{ background:"#fff", border:"1px solid #e2d8cc", borderRadius:12, overflow:"hidden" },
  table:{ width:"100%", borderCollapse:"collapse", fontSize:13.5 },
  th:{ background:"#faf6f0", padding:"11px 16px", textAlign:"left", fontSize:11, fontWeight:700, color:"#a89880", textTransform:"uppercase", letterSpacing:.7, borderBottom:"1px solid #e2d8cc" },
  tr:{ borderBottom:"1px solid #f0ebe2" },
  td:{ padding:"12px 16px", color:"#5c4d3c", verticalAlign:"middle" },
  badge:{ padding:"3px 10px", borderRadius:20, fontSize:11.5, fontWeight:600 },
};
