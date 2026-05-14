// components/Toast.jsx
export default function Toast({ toasts }) {
  return (
    <div style={{ position:"fixed", bottom:24, right:24, display:"flex", flexDirection:"column", gap:8, zIndex:9999 }}>
      {toasts.map(t => (
        <div key={t.id} style={{
          padding:"11px 18px", borderRadius:10, minWidth:260,
          background: t.type==="error" ? "#c0392b" : t.type==="info" ? "#b87333" : "#2e7d46",
          color:"#fff", fontWeight:600, fontSize:13,
          boxShadow:"0 8px 28px rgba(0,0,0,0.18)",
          display:"flex", alignItems:"center", gap:8,
          animation:"toastIn .25s ease",
        }}>
          <span>{t.type==="error" ? "✕" : "✓"}</span>
          {t.msg}
        </div>
      ))}
      <style>{`@keyframes toastIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}`}</style>
    </div>
  );
}
