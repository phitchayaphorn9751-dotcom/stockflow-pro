// App.jsx
import { useState, useEffect, useCallback } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth, subscribeProducts, subscribeOrders, getUser, fmt } from "./firebase";

import Toast   from "./components/Toast";
import Login   from "./components/Login";
import Layout  from "./components/Layout";

// Requester pages
import RequestForm from "./pages/requester/RequestForm";
import MyQuota     from "./pages/requester/MyQuota";

// Admin pages
import AdminDashboard from "./pages/admin/Dashboard";
import StockManager   from "./pages/admin/StockManager";
import Orders         from "./pages/admin/Orders";
import History        from "./pages/admin/History";

export default function App() {
  const [authUser,  setAuthUser]  = useState(undefined); // undefined=loading
  const [appUser,   setAppUser]   = useState(null);      // { ...firebaseUser, role, dept }
  const [products,  setProducts]  = useState([]);
  const [orders,    setOrders]    = useState([]);
  const [page,      setPage]      = useState(null);
  const [toasts,    setToasts]    = useState([]);

  const showToast = useCallback((msg, type="success") => {
    const id = Date.now();
    setToasts(p=>[...p,{id,msg,type}]);
    setTimeout(()=>setToasts(p=>p.filter(t=>t.id!==id)),3500);
  },[]);

  // Auth listener
  useEffect(()=>{
    const unsub = onAuthStateChanged(auth, async (u)=>{
      if (u) {
        setAuthUser(u);
        // โหลด role จาก Firestore
        const saved = await getUser(u.uid);
        if (saved) {
          setAppUser({ uid:u.uid, email:u.email, displayName:u.displayName, photoURL:u.photoURL, role:saved.role, dept:saved.dept });
        } else {
          // ยังไม่มี doc → ให้ login ใหม่
          setAuthUser(null);
        }
      } else {
        setAuthUser(null);
        setAppUser(null);
      }
    });
    return unsub;
  },[]);

  // Realtime listeners (เมื่อ login แล้ว)
  useEffect(()=>{
    if (!appUser) return;
    const unsubP = subscribeProducts(setProducts);
    const unsubO = subscribeOrders(setOrders);
    return ()=>{ unsubP(); unsubO(); };
  },[appUser]);

  // Set default page after login
  useEffect(()=>{
    if (!appUser) return;
    setPage(appUser.role==="admin" ? "dashboard" : "request");
  },[appUser]);

  // ── Loading ──────────────────────────────────────────────────────────────
  if (authUser === undefined) {
    return (
      <div style={{ minHeight:"100vh", display:"flex", alignItems:"center", justifyContent:"center", background:"#fafaf8", fontFamily:"'Sarabun',sans-serif" }}>
        <div style={{ textAlign:"center", color:"#a89880" }}>
          <div style={{ fontSize:32, marginBottom:12 }}>SF</div>
          <div>กำลังโหลด...</div>
        </div>
      </div>
    );
  }

  // ── Not logged in ─────────────────────────────────────────────────────────
  if (!authUser || !appUser) {
    return (
      <>
        <Login onLogin={(u)=>{ setAppUser(u); }} />
        <Toast toasts={toasts} />
      </>
    );
  }

  const pendingCount = orders.filter(o=>o.status==="PENDING").length;

  // ── REQUESTER ─────────────────────────────────────────────────────────────
  if (appUser.role === "requester") {
    const menu = [
      { key:"request", icon:"✦", label:"เบิกสินค้า" },
      { key:"quota",   icon:"◈", label:"โควต้าของฉัน" },
    ];
    return (
      <>
        <Layout user={appUser} page={page} setPage={setPage} menuItems={menu} pendingCount={0}>
          {page==="request" && (
            <RequestForm user={appUser} products={products} orders={orders}
              showToast={showToast} onSuccess={()=>setPage("quota")} />
          )}
          {page==="quota" && (
            <MyQuota user={appUser} orders={orders} />
          )}
        </Layout>
        <Toast toasts={toasts} />
      </>
    );
  }

  // ── ADMIN ─────────────────────────────────────────────────────────────────
  const menu = [
    { key:"dashboard", icon:"▣",  label:"ภาพรวมสต็อค" },
    { key:"orders",    icon:"≡",  label:"ใบคำขอ" },
    { key:"stock",     icon:"📦", label:"จัดการสินค้า" },
    { key:"history",   icon:"📊", label:"ประวัติการเบิก" },
  ];

  return (
    <>
      <Layout user={appUser} page={page} setPage={setPage} menuItems={menu} pendingCount={pendingCount}>
        {page==="dashboard" && <AdminDashboard products={products} orders={orders} />}
        {page==="orders"    && <Orders orders={orders} products={products} user={appUser} showToast={showToast} />}
        {page==="stock"     && <StockManager products={products} showToast={showToast} />}
        {page==="history"   && <History orders={orders} products={products} />}
      </Layout>
      <Toast toasts={toasts} />
    </>
  );
}
