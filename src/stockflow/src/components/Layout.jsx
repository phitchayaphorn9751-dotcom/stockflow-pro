// components/Layout.jsx
import { logout } from "../firebase";

const COPPER = "#b87333";
const COPPER_DARK = "#8b5a1e";

export default function Layout({ user, page, setPage, menuItems, pendingCount, children }) {
  return (
    <div style={s.root}>
      <style>{css}</style>
      {/* ── Sidebar ── */}
      <nav style={s.sidebar}>
        <div style={s.brand}>
          <div style={s.logoMark}>SF</div>
          <div>
            <div style={s.logoTitle}>StockFlow</div>
            <div style={s.logoSub}>{user.role === "admin" ? "ผู้ดูแลระบบ" : "ผู้เบิกสินค้า"}</div>
          </div>
        </div>

        <div style={s.menuSection}>เมนูหลัก</div>
        {menuItems.map(item => (
          <button key={item.key} className={`nav-btn${page===item.key?" active":""}`}
            onClick={() => setPage(item.key)}>
            <span style={s.navIcon}>{item.icon}</span>
            <span style={{ flex:1 }}>{item.label}</span>
            {item.key==="orders" && pendingCount > 0 && (
              <span style={s.navBadge}>{pendingCount}</span>
            )}
          </button>
        ))}

        <div style={s.spacer} />

        {/* User card */}
        <div style={s.userCard}>
          {user.photoURL
            ? <img src={user.photoURL} alt="" style={s.avatar} referrerPolicy="no-referrer" />
            : <div style={s.avatarFallback}>{(user.displayName||"U")[0]}</div>
          }
          <div style={{ flex:1, minWidth:0 }}>
            <div style={s.userName}>{user.displayName}</div>
            <div style={s.userMeta}>{user.role==="admin" ? "Admin" : user.dept}</div>
          </div>
          <button style={s.logoutBtn} onClick={() => logout()} title="ออกจากระบบ">⏻</button>
        </div>
      </nav>

      {/* ── Main ── */}
      <main style={s.main}>
        {/* Topbar */}
        <header style={s.topbar}>
          <div style={s.breadcrumb}>
            <span style={{ color:"#c8bba8" }}>StockFlow</span>
            <span style={{ color:"#c8bba8", margin:"0 6px" }}>›</span>
            <span style={{ color:"#3d3028", fontWeight:600 }}>
              {menuItems.find(m=>m.key===page)?.label || page}
            </span>
          </div>
          <div style={s.topRight}>
            {pendingCount > 0 && (
              <button style={s.alertPill} onClick={() => setPage("orders")}>
                🔔 {pendingCount} รายการรออนุมัติ
              </button>
            )}
            <div style={s.rolePill}>
              {user.role==="admin" ? "🛡️ Admin" : `📋 ${user.dept}`}
            </div>
          </div>
        </header>

        {/* Page content */}
        <div style={s.body}>
          {children}
        </div>
      </main>
    </div>
  );
}

const s = {
  root:{ display:"flex", minHeight:"100vh", fontFamily:"'Sarabun',sans-serif", background:"#fafaf8" },
  sidebar:{ width:230, background:"#271f18", display:"flex", flexDirection:"column", padding:"0 0 16px", position:"sticky", top:0, height:"100vh", flexShrink:0 },
  brand:{ display:"flex", alignItems:"center", gap:10, padding:"20px 16px 16px", borderBottom:"1px solid rgba(255,255,255,0.07)" },
  logoMark:{ width:36, height:36, borderRadius:9, background:`linear-gradient(135deg,${COPPER},#c9a84c)`, display:"flex", alignItems:"center", justifyContent:"center", fontWeight:800, fontSize:14, color:"#fff", flexShrink:0 },
  logoTitle:{ fontSize:16, fontWeight:800, color:"rgba(255,255,255,0.92)" },
  logoSub:{ fontSize:10, color:"rgba(255,255,255,0.35)", marginTop:1 },
  menuSection:{ fontSize:9.5, fontWeight:700, letterSpacing:1.1, textTransform:"uppercase", color:"rgba(255,255,255,0.28)", padding:"16px 16px 6px" },
  navIcon:{ width:18, display:"flex", alignItems:"center", justifyContent:"center", fontSize:15 },
  navBadge:{ background:"#c0392b", color:"#fff", borderRadius:10, padding:"1px 7px", fontSize:10, fontWeight:700 },
  spacer:{ flex:1 },
  userCard:{ display:"flex", alignItems:"center", gap:8, padding:"12px 14px", margin:"0 8px", background:"rgba(255,255,255,0.05)", borderRadius:10, border:"1px solid rgba(255,255,255,0.07)" },
  avatar:{ width:32, height:32, borderRadius:"50%", objectFit:"cover", flexShrink:0 },
  avatarFallback:{ width:32, height:32, borderRadius:"50%", background:COPPER, display:"flex", alignItems:"center", justifyContent:"center", fontWeight:700, color:"#fff", flexShrink:0 },
  userName:{ fontSize:12.5, fontWeight:600, color:"rgba(255,255,255,0.85)", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" },
  userMeta:{ fontSize:10.5, color:"rgba(255,255,255,0.35)", marginTop:1 },
  logoutBtn:{ background:"transparent", border:"none", color:"rgba(255,255,255,0.3)", cursor:"pointer", fontSize:16, padding:"2px 4px", lineHeight:1 },
  main:{ flex:1, display:"flex", flexDirection:"column", minWidth:0 },
  topbar:{ background:"#fff", borderBottom:"1px solid #e8d5bc", padding:"12px 28px", display:"flex", alignItems:"center", justifyContent:"space-between", position:"sticky", top:0, zIndex:10 },
  breadcrumb:{ fontSize:13, display:"flex", alignItems:"center" },
  topRight:{ display:"flex", alignItems:"center", gap:10 },
  alertPill:{ background:"#fdf3e8", border:"1px solid rgba(184,115,51,0.25)", color:COPPER, padding:"6px 14px", borderRadius:20, fontSize:12, fontWeight:600, cursor:"pointer", fontFamily:"inherit" },
  rolePill:{ background:"#f5ece0", border:"1px solid #e8d5bc", color:COPPER_DARK, padding:"6px 14px", borderRadius:20, fontSize:12, fontWeight:600 },
  body:{ flex:1, padding:"28px", overflowY:"auto" },
};

const css = `
  @import url('https://fonts.googleapis.com/css2?family=Sarabun:wght@400;500;600;700;800&display=swap');
  .nav-btn {
    display:flex; align-items:center; gap:9px;
    padding:9px 16px; border:none; background:transparent;
    color:rgba(255,255,255,0.45); cursor:pointer; font-family:'Sarabun',sans-serif;
    font-size:13px; width:100%; text-align:left;
    transition:all .15s; border-left:3px solid transparent;
  }
  .nav-btn:hover { color:rgba(255,255,255,0.75); background:rgba(255,255,255,0.04); }
  .nav-btn.active { color:#fff; background:rgba(184,115,51,0.15); border-left-color:#b87333; }
  * { box-sizing:border-box; margin:0; padding:0; }
  @keyframes fadeUp { from{opacity:0;transform:translateY(12px)} to{opacity:1;transform:translateY(0)} }
  .fade-in { animation:fadeUp .25s ease; }
`;
