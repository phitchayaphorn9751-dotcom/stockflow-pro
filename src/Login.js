import React, { useState, useEffect } from 'react';
import { initializeApp } from 'firebase/app';
import { 
  getFirestore, collection, doc, setDoc, getDoc, onSnapshot, 
  updateDoc, deleteDoc, addDoc, serverTimestamp 
} from 'firebase/firestore';
import { 
  getAuth, onAuthStateChanged, createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, signOut, sendPasswordResetEmail 
} from 'firebase/auth';
import { 
  LayoutDashboard, Package, ClipboardList, CheckCircle2, 
  XCircle, PlusCircle, Wallet, Trash2, Edit3, Save, X, AlertTriangle, 
  BarChart3, Bell, ArrowUpRight, Search, Clock, User2, LogOut, Lock, 
  Mail, Send, ChevronLeft, Loader2, Globe
} from 'lucide-react';

// --- 1. Firebase Configuration ---
const firebaseConfig = {
  apiKey: "AIzaSyDDXEsxzfjbPFdpFcuIBJ1tYVjWncXscV4",
  authDomain: "stock-system-new.firebaseapp.com",
  projectId: "stock-system-new",
  storageBucket: "stock-system-new.firebasestorage.app",
  messagingSenderId: "666335599639",
  appId: "1:666335599639:web:855e50f8bef655cb4a1052",
  measurementId: "G-6QCNRGNKK3"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);
const appId = 'stock-flow-v1';

// --- 2. Translation Dictionary ---
const translations = {
  en: {
    login: "Sign In",
    register: "Create Account",
    forgot: "Forgot Password?",
    email: "Email Address",
    password: "Password",
    fullname: "Full Name",
    dept: "Department",
    prDept: "PR Department (Admin)",
    itDept: "IT Infrastructure",
    hrDept: "Human Resources",
    fiDept: "Finance Dept",
    enterDash: "Enter Dashboard",
    resetLink: "Send Reset Link",
    backLogin: "Back to Login",
    noAccount: "Don't have an account? Register",
    hasAccount: "Already a member? Sign In",
    overview: "Overview",
    inventory: "Manage Assets",
    catalog: "Browse Items",
    approvals: "Approvals",
    requests: "My Requests",
    signOut: "Sign Out",
    online: "Online",
    adminRights: "Administrator Access",
    userRights: "Requester Access",
    totalValue: "Total Stock Value",
    pending: "Pending Decisions",
    budgetDist: "Budget Distribution",
    used: "Used",
    cap: "Limit",
    restockAlert: "Critical Restock Alert",
    left: "remaining",
    requestItem: "Request Item",
    all: "All",
    approved: "Approved",
    rejected: "Rejected",
    reqBy: "Requester",
    appBy: "Approved By",
    approveBtn: "Approve & Process",
    denyBtn: "Decline",
    addItem: "Add Product",
    editItem: "Edit Asset",
    saveBtn: "Commit to Cloud",
    qty: "Quantity",
    note: "Instruction / Note",
    confirmDel: "Permanently delete this item?",
    syncing: "Authenticating..."
  },
  th: {
    login: "เข้าสู่ระบบ",
    register: "ลงทะเบียนใหม่",
    forgot: "ลืมรหัสผ่าน?",
    email: "อีเมลผู้ใช้งาน",
    password: "รหัสผ่าน",
    fullname: "ชื่อ-นามสกุล",
    dept: "ฝ่ายที่สังกัด",
    prDept: "ฝ่ายประชาสัมพันธ์ (Admin)",
    itDept: "ฝ่ายไอทีและเทคโนโลยี",
    hrDept: "ฝ่ายทรัพยากรบุคคล",
    fiDept: "ฝ่ายการเงิน",
    enterDash: "เข้าสู่หน้าแดชบอร์ด",
    resetLink: "ส่งลิงก์กู้คืนรหัสผ่าน",
    backLogin: "กลับหน้าล็อกอิน",
    noAccount: "ยังไม่มีบัญชี? ลงทะเบียนที่นี่",
    hasAccount: "มีบัญชีอยู่แล้ว? เข้าสู่ระบบ",
    overview: "ภาพรวม",
    inventory: "จัดการสต็อก",
    catalog: "รายการพัสดุ",
    approvals: "คิวงานอนุมัติ",
    requests: "ประวัติใบเบิก",
    signOut: "ออกจากระบบ",
    online: "ออนไลน์",
    adminRights: "สิทธิ์ผู้ดูแลระบบ (PR)",
    userRights: "สิทธิ์ผู้เบิกพัสดุ",
    totalValue: "มูลค่าพัสดุรวม",
    pending: "รายการรอพิจารณา",
    budgetDist: "งบประมาณแยกฝ่าย",
    used: "ใช้ไป",
    cap: "วงเงิน",
    restockAlert: "แจ้งเตือน: พัสดุใกล้หมด",
    left: "คงเหลือ",
    requestItem: "เบิกพัสดุชิ้นนี้",
    all: "ทั้งหมด",
    approved: "อนุมัติแล้ว",
    rejected: "ปฏิเสธ",
    reqBy: "ผู้เบิก",
    appBy: "อนุมัติโดย",
    approveBtn: "อนุมัติการเบิก",
    denyBtn: "ปฏิเสธ",
    addItem: "เพิ่มพัสดุ",
    editItem: "แก้ไขข้อมูล",
    saveBtn: "บันทึกข้อมูล",
    qty: "จำนวน",
    note: "หมายเหตุประกอบ",
    confirmDel: "ยืนยันการลบรายการนี้?",
    syncing: "กำลังตรวจสอบสิทธิ์..."
  }
};

const App = () => {
  const [lang, setLang] = useState('th'); // Default Language
  const t = translations[lang];

  const [user, setUser] = useState(null);
  const [userData, setUserData] = useState(null);
  const [authMode, setAuthMode] = useState('login'); 
  const [activeTab, setActiveTab] = useState('dashboard');
  const [requestFilter, setRequestFilter] = useState('all');
  
  const [products, setProducts] = useState([]);
  const [requests, setRequests] = useState([]);
  const [departments, setDepartments] = useState({});
  
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [reqModalOpen, setReqModalOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [editingItem, setEditingItem] = useState(null);

  const isAdmin = userData?.dept === 'pr';

  // --- Auth & Data Monitoring ---
  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, async (currUser) => {
      if (currUser) {
        const uDoc = await getDoc(doc(db, 'artifacts', appId, 'public', 'data', 'users', currUser.uid));
        if (uDoc.exists()) setUserData(uDoc.data());
        setUser(currUser);
      } else {
        setUser(null);
        setUserData(null);
      }
      setLoading(false);
    });
    return () => unsubAuth();
  }, []);

  useEffect(() => {
    if (!user) return;
    const pRef = collection(db, 'artifacts', appId, 'public', 'data', 'products');
    const rRef = collection(db, 'artifacts', appId, 'public', 'data', 'requests');
    const dRef = collection(db, 'artifacts', appId, 'public', 'data', 'departments');

    const unsubP = onSnapshot(pRef, (s) => setProducts(s.docs.map(d => ({ id: d.id, ...d.data() }))));
    const unsubR = onSnapshot(rRef, (s) => setRequests(s.docs.map(d => ({ id: d.id, ...d.data() }))));
    const unsubD = onSnapshot(dRef, (s) => {
      const data = {}; s.docs.forEach(d => data[d.id] = d.data());
      setDepartments(data);
      if (s.empty) {
        const initial = {
          'pr': { name: lang === 'th' ? 'ฝ่ายประชาสัมพันธ์' : 'PR Department', quota: 250000, spent: 0, color: 'text-orange-600' },
          'it': { name: lang === 'th' ? 'ฝ่ายไอที' : 'IT Infrastructure', quota: 150000, spent: 0, color: 'text-blue-600' },
          'hr': { name: lang === 'th' ? 'ฝ่ายบุคคล' : 'Human Resources', quota: 50000, spent: 0, color: 'text-emerald-600' },
          'finance': { name: lang === 'th' ? 'ฝ่ายการเงิน' : 'Finance Dept', quota: 80000, spent: 0, color: 'text-rose-600' }
        };
        Object.entries(initial).forEach(([id, val]) => setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'departments', id), val));
      }
    });
    return () => { unsubP(); unsubR(); unsubD(); };
  }, [user, lang]);

  // --- Handlers ---
  const handleAuth = async (e) => {
    e.preventDefault();
    setProcessing(true);
    const fd = new FormData(e.target);
    try {
      if (authMode === 'register') {
        const cred = await createUserWithEmailAndPassword(auth, fd.get('email'), fd.get('password'));
        const profile = { uid: cred.user.uid, name: fd.get('name'), dept: fd.get('dept'), createdAt: serverTimestamp() };
        await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'users', cred.user.uid), profile);
        setUserData(profile);
      } else {
        await signInWithEmailAndPassword(auth, fd.get('email'), fd.get('password'));
      }
    } catch (err) { alert(err.message); }
    finally { setProcessing(false); }
  };

  const handleApprove = async (req) => {
    const p = products.find(i => i.id === req.productId);
    if (!p || p.stock < req.quantity) return alert('Low Stock!');
    try {
      await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'products', req.productId), { stock: p.stock - req.quantity });
      await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'requests', req.id), { 
        status: 'APPROVED', 
        approvedBy: userData.name,
        approvedAt: serverTimestamp() 
      });
      const currentSpent = departments[req.dept]?.spent || 0;
      await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'departments', req.dept), { spent: currentSpent + req.totalPrice });
    } catch (e) { alert(e.message); }
  };

  const submitRequisition = async (e) => {
    e.preventDefault();
    const qty = parseInt(new FormData(e.target).get('qty'));
    if (qty > selectedProduct.stock) return alert("Low Stock!");
    await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'requests'), {
      productId: selectedProduct.id,
      productName: selectedProduct.name,
      quantity: qty,
      totalPrice: qty * selectedProduct.price,
      dept: userData.dept,
      requesterName: userData.name,
      requesterId: user.uid,
      note: new FormData(e.target).get('note'),
      status: 'pending',
      timestamp: serverTimestamp()
    });
    setReqModalOpen(false);
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const data = { name: fd.get('name'), category: fd.get('category'), price: parseFloat(fd.get('price')), stock: parseInt(fd.get('stock')), unit: fd.get('unit'), updatedAt: serverTimestamp() };
    if (editingItem) await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'products', editingItem.id), data);
    else await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'products'), data);
    setModalOpen(false); setEditingItem(null);
  };

  if (loading) return <div className="min-h-screen bg-[#f8fafc] flex flex-col items-center justify-center leading-none"><Loader2 className="w-10 h-10 text-[#f56522] animate-spin mb-4"/><p className="text-[#f56522] font-black text-[10px] uppercase">{t.syncing}</p></div>;

  // --- UI: AUTH SCREEN ---
  if (!user) return (
    <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center p-6 antialiased leading-none font-sans">
      {/* Language Switch for Auth Screen */}
      <button onClick={() => setLang(lang === 'th' ? 'en' : 'th')} className="absolute top-8 right-8 flex items-center gap-2 bg-white border border-slate-200 px-4 py-2 rounded-lg font-black text-[10px] uppercase tracking-widest text-slate-400 hover:text-[#f56522] transition-all shadow-sm leading-none">
         <Globe size={14}/> {lang === 'th' ? 'English' : 'ไทย'}
      </button>

      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-10 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-1.5 bg-[#f56522]"></div>
        <div className="flex flex-col items-center mb-8">
          <div className="w-14 h-14 bg-[#f56522] rounded-xl flex items-center justify-center text-white mb-4 shadow-lg shadow-orange-100"><Package size={28} /></div>
          <h2 className="text-2xl font-black text-slate-800 tracking-tighter uppercase mb-2">StockFlow <span className="text-[#f56522]">Pro</span></h2>
          <p className="text-[9px] font-bold text-slate-400 uppercase tracking-[0.3em]">{authMode === 'forgot' ? t.forgot : t.login}</p>
        </div>

        {authMode === 'forgot' ? (
          <form onSubmit={handleResetPassword} className="space-y-6">
            <input name="email" type="email" required placeholder={t.email} className="w-full bg-slate-50 border border-slate-100 rounded-lg p-3.5 text-sm font-bold outline-none focus:ring-2 focus:ring-orange-100 transition-all leading-none" />
            <button type="submit" className="w-full bg-slate-900 py-4 rounded-lg font-black text-white text-[11px] uppercase tracking-widest hover:bg-black transition-all shadow-lg active:scale-95 leading-none">{t.resetLink}</button>
            <button type="button" onClick={() => setAuthMode('login')} className="w-full flex items-center justify-center gap-2 text-[10px] font-black text-slate-400 uppercase tracking-widest hover:text-[#f56522] transition-colors leading-none"><ChevronLeft size={14}/> {t.backLogin}</button>
          </form>
        ) : (
          <form onSubmit={handleAuth} className="space-y-4">
            {authMode === 'register' && (
              <>
                <div className="space-y-1.5 leading-none">
                  <label className="text-[9px] font-black text-slate-400 uppercase ml-1">{t.fullname}</label>
                  <input name="name" required placeholder={t.fullname} className="w-full bg-slate-50 border border-slate-100 rounded-lg p-3.5 text-sm font-bold outline-none focus:ring-2 focus:ring-orange-100 transition-all leading-none" />
                </div>
                <div className="space-y-1.5 leading-none">
                  <label className="text-[9px] font-black text-slate-400 uppercase ml-1">{t.dept}</label>
                  <select name="dept" className="w-full bg-slate-50 border border-slate-100 rounded-lg p-3.5 text-sm font-bold outline-none focus:ring-2 focus:ring-orange-100 transition-all cursor-pointer">
                    <option value="pr">{t.prDept}</option>
                    <option value="it">{t.itDept}</option>
                    <option value="hr">{t.hrDept}</option>
                    <option value="finance">{t.fiDept}</option>
                  </select>
                </div>
              </>
            )}
            <div className="space-y-1.5 leading-none">
               <label className="text-[9px] font-black text-slate-400 uppercase ml-1">{t.email}</label>
               <input name="email" type="email" required placeholder={t.email} className="w-full bg-slate-50 border border-slate-100 rounded-lg p-3.5 text-sm font-bold outline-none focus:ring-2 focus:ring-orange-100 transition-all leading-none" />
            </div>
            <div className="space-y-1.5 relative leading-none">
               <label className="text-[9px] font-black text-slate-400 uppercase ml-1">{t.password}</label>
               <input name="password" type="password" required placeholder={t.password} className="w-full bg-slate-50 border border-slate-100 rounded-lg p-3.5 text-sm font-bold outline-none focus:ring-2 focus:ring-orange-100 transition-all leading-none" />
               {authMode === 'login' && (
                 <button type="button" onClick={() => setAuthMode('forgot')} className="absolute right-1 -bottom-5 text-[9px] font-bold text-slate-400 hover:text-[#f56522] uppercase transition-colors">{t.forgot}</button>
               )}
            </div>
            <div className="pt-4 leading-none">
              <button type="submit" disabled={processing} className="w-full bg-slate-900 py-4 rounded-lg font-black text-white text-[11px] uppercase tracking-widest hover:bg-black transition-all shadow-lg active:scale-95 leading-none">
                {processing ? <Loader2 className="animate-spin w-4 h-4 mx-auto"/> : authMode === 'login' ? t.login : t.register}
              </button>
            </div>
          </form>
        )}

        <div className="mt-10 pt-6 border-t border-slate-50 text-center leading-none">
          <button onClick={() => setAuthMode(authMode === 'login' ? 'register' : 'login')} className="text-[10px] font-black text-slate-400 uppercase tracking-widest hover:text-[#f56522] transition-colors leading-none">
            {authMode === 'login' ? t.noAccount : t.hasAccount}
          </button>
        </div>
      </div>
    </div>
  );

  // --- SCREEN 2: DASHBOARD ---
  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 flex font-sans antialiased leading-none">
      {/* Sidebar */}
      <aside className="w-60 bg-white border-r border-slate-200 flex flex-col h-screen sticky top-0 shrink-0 shadow-sm z-30 leading-none">
        <div className="p-8 flex items-center gap-3 leading-none">
          <div className="w-9 h-9 bg-[#f56522] rounded-xl flex items-center justify-center text-white shadow-lg"><Package size={18} strokeWidth={2.5} /></div>
          <h1 className="text-lg font-black text-slate-900 tracking-tighter uppercase leading-none">Stock<span className="text-[#f56522]">Flow</span></h1>
        </div>
        
        <nav className="flex-1 px-3 space-y-1.5 mt-2 text-slate-500 font-bold text-sm leading-none">
          <button onClick={() => setActiveTab('dashboard')} className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-lg transition-all leading-none ${activeTab === 'dashboard' ? 'bg-[#f56522] text-white shadow-md' : 'hover:bg-orange-50 hover:text-[#f56522]'}`}>
            <LayoutDashboard size={18}/> {t.overview}
          </button>
          
          {isAdmin ? (
            <button onClick={() => setActiveTab('inventory')} className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-lg transition-all leading-none ${activeTab === 'inventory' ? 'bg-[#f56522] text-white shadow-md' : 'hover:bg-orange-50 hover:text-[#f56522]'}`}>
              <Package size={18}/> {t.inventory}
            </button>
          ) : (
            <button onClick={() => setActiveTab('catalog')} className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-lg transition-all leading-none ${activeTab === 'catalog' ? 'bg-[#f56522] text-white shadow-md' : 'hover:bg-orange-50 hover:text-[#f56522]'}`}>
               <Search size={18}/> {t.catalog}
            </button>
          )}

          <button onClick={() => setActiveTab('requests')} className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-lg transition-all leading-none ${activeTab === 'requests' ? 'bg-[#f56522] text-white shadow-md' : 'hover:bg-orange-50 hover:text-[#f56522]'}`}>
            <ClipboardList size={18}/> {isAdmin ? t.approvals : t.requests}
          </button>
        </nav>

        <div className="p-4 border-t border-slate-50 leading-none">
          <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 flex items-center gap-3 mb-3 shadow-inner leading-none">
            <div className={`w-8 h-8 rounded-lg ${isAdmin ? 'bg-orange-100 text-[#f56522]' : 'bg-blue-100 text-blue-600'} flex items-center justify-center font-black text-xs uppercase leading-none`}>
              {userData?.name?.substring(0,2)}
            </div>
            <div className="overflow-hidden leading-none">
              <p className="text-[10px] font-black text-slate-700 truncate leading-none uppercase">{userData?.name}</p>
              <p className="text-[8px] font-bold text-slate-400 uppercase mt-1 truncate leading-none">{departments[userData?.dept]?.name || userData?.dept}</p>
            </div>
          </div>
          <button onClick={() => signOut(auth)} className="w-full flex items-center justify-center gap-2 p-2 text-slate-400 hover:text-rose-500 font-black text-[9px] uppercase tracking-widest transition-all leading-none"><LogOut size={14}/> {t.signOut}</button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 p-6 lg:p-10 overflow-y-auto leading-none">
        <header className="mb-8 flex justify-between items-center leading-none">
          <div>
            <h2 className="text-xl font-black text-slate-800 tracking-tight flex items-center gap-3 uppercase leading-none">
              <span className="w-1.5 h-6 bg-[#f56522] rounded-full"></span> 
              {activeTab === 'dashboard' ? t.overview : activeTab === 'inventory' ? t.inventory : activeTab === 'catalog' ? t.catalog : t.requests}
            </h2>
            <p className="text-slate-400 font-bold text-[9px] uppercase tracking-widest mt-1.5 ml-4 leading-none">
              {isAdmin ? t.adminRights : t.userRights} • {t.online}
            </p>
          </div>
          <div className="flex items-center gap-3 leading-none">
             {/* Language Switch in Header */}
             <button onClick={() => setLang(lang === 'th' ? 'en' : 'th')} className="flex items-center gap-2 bg-white border border-slate-200 px-3 py-2 rounded-lg font-black text-[9px] uppercase tracking-widest text-slate-400 hover:text-[#f56522] transition-all shadow-sm leading-none">
                <Globe size={14}/> {lang === 'th' ? 'EN' : 'ไทย'}
             </button>
             <div className="text-right hidden sm:block bg-white px-4 py-2 border border-slate-200 rounded-lg shadow-sm font-mono text-[9px] font-bold uppercase leading-none">
                {new Date().toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-US', { day: 'numeric', month: 'short', year: 'numeric' })}
             </div>
             <button className="p-2.5 text-slate-400 hover:text-[#f56522] bg-white border border-slate-200 rounded-lg shadow-sm transition-all leading-none"><Bell size={18}/></button>
          </div>
        </header>

        {/* --- Tab: Dashboard --- */}
        {activeTab === 'dashboard' && (
          <div className="grid grid-cols-12 gap-6 animate-in fade-in duration-500 leading-none">
            <div className="col-span-12 lg:col-span-8 space-y-6 leading-none">
               <div className="grid grid-cols-1 md:grid-cols-2 gap-4 leading-none">
                  {[
                    { label: t.totalValue, val: `${lang === 'th' ? '฿' : '$'}${products.reduce((a, b) => a + (b.price * b.stock), 0).toLocaleString()}`, icon: <Wallet size={18}/>, color: 'text-[#f56522]' },
                    { label: t.pending, val: (isAdmin ? requests.filter(r => r.status === 'pending') : requests.filter(r => r.requesterId === user.uid && r.status === 'pending')).length, icon: <Clock size={18}/>, color: 'text-slate-800' },
                  ].map(kpi => (
                    <div key={kpi.label} className="bg-white border border-slate-200 p-6 rounded-xl shadow-sm flex flex-col items-start group leading-none">
                       <div className="w-10 h-10 rounded-lg bg-slate-50 flex items-center justify-center mb-4 text-slate-400 border border-slate-100 group-hover:text-[#f56522] transition-colors shadow-inner leading-none">{kpi.icon}</div>
                       <p className="text-[9px] font-black uppercase text-slate-400 tracking-[0.2em] mb-2 leading-none">{kpi.label}</p>
                       <div className="text-2xl font-black font-mono tracking-tighter leading-none">{kpi.val}</div>
                    </div>
                  ))}
               </div>
               
               <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm border-b-[6px] border-b-[#f56522] leading-none">
                  <h4 className="text-sm font-black text-slate-800 mb-6 uppercase tracking-tighter flex items-center justify-between leading-none">{t.budgetDist} <BarChart3 size={16}/></h4>
                  <div className="space-y-6 leading-none">
                    {Object.entries(departments).map(([id, data]) => {
                      if (!isAdmin && id !== userData?.dept) return null;
                      const percent = (data.spent / data.quota) * 100;
                      return (
                        <div key={id} className="leading-none">
                          <div className="flex justify-between text-[10px] font-black uppercase mb-2 leading-none">
                             <span className="text-slate-600 font-bold leading-none">{data.name}</span>
                             <span className={`font-mono ${percent > 85 ? 'text-rose-500' : 'text-[#f56522]'} font-black leading-none`}>{lang === 'th' ? '฿' : '$'}{data.spent.toLocaleString()} / {data.quota.toLocaleString()}</span>
                          </div>
                          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden p-[1px] border border-slate-200 shadow-inner leading-none">
                             <div className={`h-full rounded-full transition-all duration-1000 leading-none ${percent > 85 ? 'bg-rose-500' : 'bg-[#f56522]'}`} style={{ width: `${Math.min(100, percent)}%` }}></div>
                          </div>
                          <div className="flex justify-between mt-2 text-[7px] font-black text-slate-400 uppercase leading-none font-mono">
                             <span>{t.used} {Math.round(percent)}%</span>
                             <span>{t.cap}: {data.quota.toLocaleString()}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
               </div>
            </div>

            <div className="col-span-12 lg:col-span-4 leading-none">
               <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm leading-none">
                  <h4 className="text-[10px] font-black text-slate-800 uppercase tracking-widest flex items-center gap-3 mb-6 leading-none"><AlertTriangle size={16} className="text-rose-500" /> {t.restockAlert}</h4>
                  <div className="space-y-3 leading-none">
                     {products.filter(p => p.stock < 10).map(p => (
                       <div key={p.id} className="flex justify-between items-center p-4 bg-slate-50 border border-slate-100 rounded-lg border-l-4 border-l-rose-400 leading-none">
                          <div className="leading-none"><p className="font-bold text-slate-800 text-sm uppercase leading-none mb-1">{p.name}</p><p className="text-[8px] font-bold text-slate-400 uppercase leading-none">{p.category}</p></div>
                          <span className="text-lg font-black text-rose-500 font-mono leading-none">{p.stock} <span className="text-[8px] font-sans font-bold text-slate-400 leading-none">{p.unit}</span></span>
                       </div>
                     ))}
                  </div>
               </div>
            </div>
          </div>
        )}

        {/* --- Tab: Catalog --- */}
        {activeTab === 'catalog' && !isAdmin && (
          <div className="animate-in slide-in-from-bottom-4 duration-500 leading-none">
             <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 leading-none">
                {products.map(p => (
                   <div key={p.id} className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm hover:shadow-md transition-all group leading-none">
                      <div className="flex justify-between items-start mb-4 leading-none">
                         <span className="bg-slate-50 border border-slate-100 px-3 py-1 rounded text-[8px] font-black uppercase tracking-widest text-slate-400 leading-none">{p.category}</span>
                         <span className={`text-xs font-black font-mono leading-none ${p.stock < 10 ? 'text-rose-500' : 'text-[#f56522]'}`}>{p.stock} {p.unit} {t.left}</span>
                      </div>
                      <h4 className="text-base font-black text-slate-800 uppercase mb-2 leading-none truncate">{p.name}</h4>
                      <p className="text-xl font-mono font-black text-slate-600 leading-none mb-6">{lang === 'th' ? '฿' : '$'}{p.price.toLocaleString()}</p>
                      <button onClick={() => { setSelectedProduct(p); setReqModalOpen(true); }} disabled={p.stock <= 0} className="w-full bg-slate-900 py-3.5 rounded-lg text-white font-black text-[9px] uppercase tracking-[0.2em] shadow-lg active:scale-95 disabled:bg-slate-100 disabled:text-slate-300 transition-all flex items-center justify-center gap-2 leading-none">
                        <Send size={14}/> {t.requestItem}
                      </button>
                   </div>
                ))}
             </div>
          </div>
        )}

        {/* --- Tab: Requests --- */}
        {activeTab === 'requests' && (
          <div className="animate-in slide-in-from-bottom-4 duration-500 leading-none">
             <div className="flex items-center gap-2 mb-8 overflow-x-auto pb-2 no-scrollbar leading-none">
                {['all', 'pending', 'approved', 'rejected'].map(f => (
                  <button key={f} onClick={() => setRequestFilter(f)} className={`px-5 py-2 rounded-lg flex items-center gap-2 transition-all font-black text-[10px] uppercase tracking-widest border leading-none ${requestFilter === f ? 'bg-[#f56522] text-white border-[#f56522]' : 'bg-white text-slate-400 border-slate-200 hover:text-[#f56522]'}`}>
                    {t[f] || f}
                    <span className={`px-1.5 py-0.5 rounded-md text-[8px] ${requestFilter === f ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'}`}>
                      {f === 'all' ? (isAdmin ? requests.length : requests.filter(r => r.requesterId === user.uid).length) : (isAdmin ? requests.filter(r => r.status === (f === 'pending' ? 'pending' : f === 'approved' ? 'APPROVED' : 'rejected')) : requests.filter(r => r.requesterId === user.uid && r.status === (f === 'pending' ? 'pending' : f === 'approved' ? 'APPROVED' : 'rejected'))).length}
                    </span>
                  </button>
                ))}
             </div>
             
             <div className="space-y-4 leading-none">
                {(isAdmin ? requests : requests.filter(r => r.requesterId === user.uid)).filter(r => {
                   if (requestFilter === 'all') return true;
                   return r.status === (requestFilter === 'pending' ? 'pending' : requestFilter === 'approved' ? 'APPROVED' : 'rejected');
                }).sort((a, b) => (b.timestamp?.seconds || 0) - (a.timestamp?.seconds || 0)).map(req => (
                  <div key={req.id} className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm border-l-8 border-l-slate-100 hover:border-l-[#f56522] transition-all group duration-500 leading-none">
                    <div className="flex flex-col md:flex-row justify-between gap-6 leading-none">
                       <div className="flex-1 space-y-3 leading-none">
                          <div className="flex items-center gap-3 leading-none">
                             <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none">REF-{req.id.substring(0,6).toUpperCase()}</span>
                             <span className={`px-3 py-1 rounded-md text-[8px] font-black tracking-widest uppercase border leading-none ${req.status === 'APPROVED' ? 'bg-emerald-50 text-emerald-500 border-emerald-100' : req.status === 'rejected' ? 'bg-rose-50 text-rose-500 border-rose-100' : 'bg-orange-50 text-orange-500 border-orange-100'}`}>{t[req.status.toLowerCase()] || req.status}</span>
                             {req.timestamp && <span className="text-[9px] font-bold text-slate-300 ml-auto uppercase font-mono">{new Date(req.timestamp.seconds * 1000).toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-US')}</span>}
                          </div>
                          <h4 className={`text-base font-black uppercase tracking-tight leading-none ${departments[req.dept]?.color || 'text-slate-800'}`}>{departments[req.dept]?.name || req.dept}</h4>
                          <p className="font-bold text-xs uppercase text-slate-600 leading-none">{t.reqBy}: <span className="text-slate-900 font-black">{req.requesterName}</span></p>
                          {req.approvedBy && <p className="font-black text-[9px] uppercase text-emerald-600 bg-emerald-50 px-2 py-1 rounded w-fit leading-none">{t.appBy}: {req.approvedBy}</p>}
                          <div className="bg-slate-50 p-3 rounded-lg border border-slate-100 text-slate-400 font-medium text-[10px] italic leading-relaxed">"{req.note || '-'}"</div>
                       </div>
                       <div className="md:w-60 text-right flex flex-col justify-center gap-2 border-t md:border-t-0 md:border-l border-slate-100 pt-4 md:pt-0 md:pl-8 leading-none">
                          <h5 className="text-xl font-black text-slate-800 uppercase tracking-tight truncate leading-none mb-1">{req.productName}</h5>
                          <p className="text-xs font-bold text-slate-500 uppercase font-mono leading-none">{req.quantity} {products.find(p => p.id === req.productId)?.unit || 'units'}</p>
                          <div className="text-3xl font-mono font-black text-[#f56522] tracking-tighter leading-none mt-2">{lang === 'th' ? '฿' : '$'}{req.totalPrice?.toLocaleString()}</div>
                       </div>
                    </div>
                    {req.status === 'pending' && isAdmin && (
                       <div className="flex gap-3 mt-6 pt-6 border-t border-slate-100 leading-none">
                          <button onClick={() => handleApprove(req)} className="flex-1 bg-[#f56522] hover:bg-orange-600 text-white font-black py-3.5 rounded-lg flex items-center justify-center gap-2 shadow-md transition-all active:scale-95 text-xs uppercase tracking-widest leading-none"><CheckCircle2 size={18}/> {t.approveBtn}</button>
                          <button onClick={async () => await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'requests', req.id), { status: 'rejected' })} className="px-8 border border-slate-200 text-slate-400 hover:text-rose-500 font-black py-3.5 rounded-lg active:scale-95 transition-all text-xs uppercase tracking-widest leading-none">{t.denyBtn}</button>
                       </div>
                    )}
                  </div>
                ))}
             </div>
          </div>
        )}

        {/* Tab: Inventory (Admin PR Only) */}
        {activeTab === 'inventory' && isAdmin && (
          <div className="animate-in slide-in-from-bottom-4 duration-500 leading-none">
             <div className="flex justify-between items-center mb-6 leading-none">
                <h3 className="text-lg font-black text-slate-800 uppercase tracking-tighter leading-none">{t.inventory} (PR)</h3>
                <button onClick={() => { setEditingItem(null); setModalOpen(true); }} className="bg-[#f56522] hover:bg-orange-600 text-white font-black py-2.5 px-6 rounded-lg text-[9px] uppercase shadow-md active:scale-95 leading-none tracking-widest leading-none"><PlusCircle size={16} className="inline mr-2"/> {t.addItem}</button>
             </div>
             <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm leading-none">
                <table className="w-full text-left font-mono leading-none">
                  <thead className="bg-slate-50/50 border-b border-slate-100 text-sans leading-none">
                    <tr className="text-[9px] font-black text-slate-400 uppercase tracking-[0.25em] leading-none"><th className="p-5">Details</th><th className="p-5 text-center">Stock</th><th className="p-5">Price</th><th className="p-5 text-right">Action</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700 leading-none">
                    {products.map(p => (
                      <tr key={p.id} className="hover:bg-slate-50 transition-colors group leading-none">
                        <td className="p-5 font-sans leading-none"><div className="font-black text-slate-800 text-sm uppercase group-hover:text-[#f56522] leading-none mb-1">{p.name}</div><div className="text-[8px] font-bold text-slate-400 uppercase tracking-[0.2em] leading-none">{p.category}</div></td>
                        <td className="p-5 text-center leading-none"><span className={`text-lg font-black tracking-tighter leading-none ${p.stock < 10 ? 'text-rose-500' : 'text-slate-900'}`}>{p.stock}</span><span className="text-[9px] font-sans text-slate-400 font-bold uppercase ml-1.5 leading-none">{p.unit}</span></td>
                        <td className="p-5 font-black text-slate-600 text-sm tracking-tighter leading-none">{lang === 'th' ? '฿' : '$'}{p.price.toLocaleString()}</td>
                        <td className="p-5 text-right space-x-2 leading-none">
                           <button onClick={() => {setEditingItem(p); setModalOpen(true);}} className="p-2 text-slate-300 hover:text-[#f56522] transition-all"><Edit3 size={16}/></button>
                           <button onClick={async () => {if(confirm(t.confirmDel)) await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'products', p.id))}} className="p-2 text-slate-300 hover:text-rose-500 transition-all"><Trash2 size={16}/></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
             </div>
          </div>
        )}

        {/* Modal: New Requisition */}
        {reqModalOpen && selectedProduct && (
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-md flex items-center justify-center z-[100] p-6 animate-in fade-in leading-none">
             <div className="bg-white border border-slate-200 rounded-2xl p-8 w-full max-w-sm shadow-2xl relative text-slate-800 leading-none">
                <div className="absolute top-0 left-0 w-full h-1.5 bg-[#f56522]"></div>
                <h3 className="text-xl font-black uppercase mb-2 leading-none">{t.requestItem}</h3>
                <p className="text-xs font-bold text-slate-400 uppercase mb-8 leading-none">{selectedProduct.name}</p>
                <form onSubmit={submitRequisition} className="space-y-6 leading-none">
                   <div><label className="text-[10px] font-black text-slate-400 uppercase mb-2 block leading-none">{t.qty} ({selectedProduct.unit})</label><input name="qty" type="number" min="1" max={selectedProduct.stock} defaultValue="1" className="w-full bg-slate-50 border border-slate-100 rounded-lg p-3 font-mono font-black leading-none" /></div>
                   <div><label className="text-[10px] font-black text-slate-400 uppercase mb-2 block leading-none">{t.note}</label><textarea name="note" rows="3" className="w-full bg-slate-50 border border-slate-100 rounded-lg p-3 text-sm font-bold resize-none leading-normal" placeholder="..."></textarea></div>
                   <div className="flex gap-2 leading-none"><button type="submit" className="flex-1 bg-slate-900 py-4 rounded-lg text-white font-black text-[10px] uppercase tracking-widest shadow-xl active:scale-95 leading-none">{t.requestItem}</button><button type="button" onClick={() => setReqModalOpen(false)} className="px-6 py-4 bg-slate-100 rounded-lg font-black text-[10px] uppercase text-slate-400 leading-none">{t.denyBtn}</button></div>
                </form>
             </div>
          </div>
        )}

        {/* Modal: Inventory Registry (Admin PR Only) */}
        {modalOpen && (
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-md flex items-center justify-center z-[100] p-6 animate-in fade-in leading-none">
            <div className="bg-white border border-slate-200 rounded-2xl p-10 w-full max-w-md shadow-2xl relative overflow-hidden text-slate-800 leading-none">
              <div className="absolute top-0 left-0 w-full h-1.5 bg-[#f56522]"></div>
              <div className="flex justify-between items-center mb-8 font-sans leading-none"><h3 className="text-xl font-black uppercase tracking-tighter leading-none">{editingItem ? t.editItem : t.addItem}</h3><button onClick={() => setModalOpen(false)} className="p-2 hover:bg-slate-50 rounded-lg text-slate-300 transition-all leading-none"><X size={24}/></button></div>
              <form onSubmit={handleSaveProduct} className="space-y-6 leading-none">
                <input name="name" defaultValue={editingItem?.name} required placeholder={t.fullname} className="w-full bg-slate-50 border border-slate-100 rounded-lg p-4 font-bold outline-none leading-none" />
                <div className="grid grid-cols-2 gap-4 leading-none"><input name="category" defaultValue={editingItem?.category} required placeholder="Category" className="w-full bg-slate-50 border border-slate-100 rounded-lg p-3.5 text-xs font-black uppercase leading-none" /><input name="unit" defaultValue={editingItem?.unit} required placeholder="Unit" className="w-full bg-slate-50 border border-slate-100 rounded-lg p-3.5 text-xs font-bold leading-none" /></div>
                <div className="grid grid-cols-2 gap-4 leading-none"><input name="price" type="number" step="0.01" defaultValue={editingItem?.price} required placeholder="Price" className="w-full bg-slate-50 border border-slate-100 rounded-lg p-3.5 text-xs font-mono font-black leading-none" /><input name="stock" type="number" defaultValue={editingItem?.stock} required placeholder="Stock" className="w-full bg-slate-50 border border-slate-100 rounded-lg p-3.5 text-xs font-mono font-black leading-none" /></div>
                <button type="submit" className="w-full bg-slate-900 py-4.5 rounded-lg font-black text-white text-[10px] hover:bg-black shadow-xl active:scale-95 mt-4 uppercase tracking-[0.3em] leading-none"><Save size={18} className="inline mr-2 leading-none"/> {t.saveBtn}</button>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default App;