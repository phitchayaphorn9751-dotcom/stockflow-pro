import React, { useState, useEffect, useMemo } from 'react';
import { Loader2 } from 'lucide-react';

// Config & utils
import { translations, APP_ID, EMAILJS_TEMPLATE_ADMIN, EMAILJS_TEMPLATE_USER, sendEmail } from './config';
import { buildCSV, printOrder, printReport, DEFAULT_FISCAL_START_MONTH, getFiscalStartMonth, getFiscalYear, sumRequests, COMMITTED_STATUSES, findProductBatch, getBatchRemainingValue, getAdminBudgetByYear, getAdminInitialByYear, getStockLedger, estimateDocKB, FIRESTORE_DOC_LIMIT_KB, netTotal, getEffectiveItems, getReturnableLines, roundMoney, isYearClosed, isRequisitionOpen, getBillBudgetContext, setFiscalNaming } from './utils';

// Hooks
import { useUI, useFirebase, useAppData } from './hooks';
import { getPermissions, hasPermission, isSuperAdmin, ROLES, TAB_PERMISSION } from './permissions';

// Components
import { Toast, ConfirmModal } from './components';

// Layout
import { Sidebar, Header, MobileBottomNav, CartSidebar } from './layout';

// Modals
import {
  OrderDetailModal, RejectModal, CartSummaryModal, PosItemModal,
  AddProductModal, CreateUserModal, DeptModal, EditUserModal, AddStockModal, EditSaleModal, AddGmailModal,
  ReturnExchangeModal
} from './modals';

// Pages
import { AdminDashboard, UserDashboard, Catalog, Requests, Inventory } from './pages';
import { RequestPage } from './RequestPage';

// Auth screens
import { LoadingScreen, OnboardingScreen, AuthScreen } from './auth';

// Settings + HistoryReport
import SettingsPage from './SettingsPage';
import HistoryReportPage from './HistoryReportPage';
import ProcurementPlanPage from './ProcurementPlanPage';

const CATEGORIES_MAP = {
  training: 'อบรม', project: 'โครงการ', roadtrip: 'Road Trip', meeting: 'ประชุม', other: 'อื่นๆ'
};

// ตรวจจับ in-app browser ระดับ module
const _isInAppBrowser = (() => {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /Line|FBAN|FBAV|Instagram|Twitter|MicroMessenger|WebView|wv/.test(ua)
    || (ua.includes('iPhone') && !ua.includes('Safari'))
    || (ua.includes('iPad') && !ua.includes('Safari'))
    || (/Android/.test(ua) && ua.includes('wv'));
})();

// ── ราคา 2 แบบ: ของเก่ามี price เดียว → fallback ──
const getReqPrice  = (p) => Number(p?.priceRequisition ?? p?.price ?? 0); // ราคาเบิก
const getSalePrice = (p) => Number(p?.priceSale ?? p?.price ?? 0);        // ราคาขาย

const App = () => {
  const [lang, setLang] = useState('th');
  const t = translations[lang];

  const isInAppBrowser = _isInAppBrowser;

  if (isInAppBrowser) {
    const url = window.location.href;
    const copy = () => {
      navigator.clipboard?.writeText(url).catch(() => {});
      const btn = document.getElementById('copy-btn');
      if (btn) { btn.textContent = '✓ คัดลอกแล้ว!'; setTimeout(() => { btn.textContent = '📋 คัดลอกลิงก์'; }, 2000); }
    };
    return (
      <div style={{ minHeight:'100vh', background:'#f8fafc', display:'flex', alignItems:'center', justifyContent:'center', padding:'24px', fontFamily:'Sarabun,system-ui,sans-serif' }}>
        <div style={{ background:'#fff', borderRadius:'24px', padding:'32px 28px', maxWidth:'360px', width:'100%', boxShadow:'0 4px 24px rgba(0,0,0,0.08)', textAlign:'center' }}>
          <div style={{ fontSize:'48px', marginBottom:'16px' }}>🌐</div>
          <h2 style={{ fontSize:'20px', fontWeight:'800', color:'#1e293b', marginBottom:'8px' }}>กรุณาเปิดใน Browser</h2>
          <p style={{ fontSize:'14px', color:'#64748b', lineHeight:'1.7', marginBottom:'24px' }}>
            ระบบนี้ไม่สามารถ Login ผ่าน Line หรือ Email app ได้<br/>
            กรุณาเปิดลิงก์ใน <strong>Safari</strong> หรือ <strong>Chrome</strong> แทน
          </p>
          <div style={{ background:'#f1f5f9', borderRadius:'12px', padding:'12px 16px', marginBottom:'20px', fontSize:'13px', color:'#475569', wordBreak:'break-all' }}>
            {url}
          </div>
          <button id="copy-btn" onClick={copy}
            style={{ width:'100%', background:'#f56522', color:'#fff', border:'none', borderRadius:'14px', padding:'14px', fontSize:'15px', fontWeight:'700', cursor:'pointer', marginBottom:'12px' }}>
            📋 คัดลอกลิงก์
          </button>
          <p style={{ fontSize:'12px', color:'#94a3b8' }}>
            คัดลอกแล้วเปิด Safari หรือ Chrome แล้ววางลิงก์
          </p>
        </div>
      </div>
    );
  }

  // UI
  const { toasts, removeToast, showToast, confirm, showConfirm, handleConfirmYes, handleConfirmNo } = useUI();

  // Firebase
  const { firebaseReady, db, auth, fbFunctions } = useFirebase();
  const { firestoreDoc, setDoc, getDoc, updateDoc, deleteDoc, addDoc, collection,
        serverTimestamp, Timestamp, onAuthStateChanged, createUserWithEmailAndPassword,
        signInWithEmailAndPassword, signOut, sendPasswordResetEmail,
        GoogleAuthProvider, signInWithPopup } = fbFunctions;

  // Auth state
  const [user, setUser] = useState(null);
  const [userData, setUserData] = useState(null);
  const [onboardingUser, setOnboardingUser] = useState(null);
  const [authMode, setAuthMode] = useState('login');
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);

  // App state
  const [activeTab, setActiveTabRaw] = useState(() => {
    const hash = window.location.hash.replace('#','');
    return hash || 'dashboard';
  });

  // wrapper ที่ push history ด้วยทุกครั้ง
  const setActiveTab = React.useCallback((tab) => {
    setActiveTabRaw(prev => {
      if (tab !== prev) window.history.pushState({ tab }, '', `#${tab}`);
      return tab;
    });
  }, []);

  // จับ popstate (กดย้อนกลับ/ไปข้างหน้าของ browser)
  useEffect(() => {
    const onPop = (e) => {
      const tab = e.state?.tab || window.location.hash.replace('#','') || 'dashboard';
      setActiveTabRaw(tab);
    };
    window.addEventListener('popstate', onPop);
    window.history.replaceState({ tab: activeTab }, '', `#${activeTab}`);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  const [requestFilter, setRequestFilter] = useState('all');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editProduct, setEditProduct] = useState(null);
  const [addStockProduct, setAddStockProduct] = useState(null);
  const [viewOrderDetails, setViewOrderDetails] = useState(null);
  const [pendingOrderToOpen, setPendingOrderToOpen] = useState(null);
  const [returnOrder, setReturnOrder] = useState(null); // ใบเบิกที่กำลังคืน/เปลี่ยนสินค้า

  useEffect(() => {
    if (pendingOrderToOpen && activeTab === 'requests') {
      setViewOrderDetails(pendingOrderToOpen);
      setPendingOrderToOpen(null);
    }
  }, [activeTab, pendingOrderToOpen]);

  const [showSummaryModal, setShowSummaryModal] = useState(false);
  const [newUserModalOpen, setNewUserModalOpen] = useState(false);
  const [deptModalOpen, setDeptModalOpen] = useState(false);
  const [editDept, setEditDept] = useState(null);
  const [rejectModal, setRejectModal] = useState({ open: false, orderId: null });
  const [rejectReason, setRejectReason] = useState('');
  const [editUserModal, setEditUserModal] = useState({ open: false, user: null });
  const [addGmailModal, setAddGmailModal] = useState({ open: false, user: null });
  const [appSettings, setAppSettings] = useState({});
  const [procurementSettings, setProcurementSettings] = useState({});
  const [procurementPlan, setProcurementPlan] = useState(null);

  // POS / Cart state
  const [cart, setCart] = useState({});
  const [customSalePrices, setCustomSalePrices] = useState({}); // {productId: ราคาขายที่แก้}
  const [editSale, setEditSale] = useState(null); // รายการขายที่กำลังแก้
  const [proxyUser, setProxyUser] = useState(null);
  const [requestMode, setRequestMode] = useState('self');
  const [saleConfirmOpen, setSaleConfirmOpen] = useState(false);
  const [onReviewCart, setOnReviewCart] = useState(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [posSearch, setPosSearch] = useState('');
  const [posItemModal, setPosItemModal] = useState({ isOpen: false, product: null, qty: 1 });

  // คำนวณปีงบประมาณก่อน (ต้องอยู่ก่อน useState ที่ใช้)
  const nowDate = new Date();
  const currentYear = nowDate.getFullYear() + 543; // แปลง ค.ศ. → พ.ศ. (ปีปฏิทิน)
  const currentCalMonth = nowDate.getMonth(); // 0=ม.ค.

  // วิธีตั้งชื่อปีงบ (ปีที่เริ่ม/ปีที่สิ้นสุด) เป็นค่ากลาง — ตั้งให้โมดูล utils ก่อนใช้งานทุกครั้งที่เรนเดอร์
  const fiscalNaming = procurementSettings?.global?.yearNaming === 'start' ? 'start' : 'end';
  setFiscalNaming(fiscalNaming);
  // ปีงบประมาณคำนวณอัตโนมัติตามวันที่วันนี้ ด้วยเดือนเริ่มต้นกลางและวิธีตั้งชื่อที่ตั้งไว้ (ยังไม่เคยตั้ง = ต.ค. ตามปีงบราชการ)
  const autoFiscalYear = getFiscalYear(nowDate, getFiscalStartMonth(procurementSettings, null));
  // อนุญาตให้ Admin กำหนด activeFiscalYear ใน appSettings ได้ หากไม่กำหนดจะใช้อัตโนมัติตามวันที่
  const activeYearConfig = appSettings?.activeFiscalYear;
  const fiscalYear = activeYearConfig ? Number(activeYearConfig) : autoFiscalYear;
  const currentYearKey = String(fiscalYear);
  const fiscalStartMonth = getFiscalStartMonth(procurementSettings, currentYearKey);

  // Settings state
  const [settingsTab, setSettingsTab] = useState('fiscal');
  const [historyYearFilter, setHistoryYearFilter] = useState(String(autoFiscalYear)); // ปีงบตามวันที่ของวันนี้ (ใบนับตามวันที่ของใบ ไม่ใช่ตามปีหลักที่ตั้งไว้)
  const [historyMonthFilter, setHistoryMonthFilter] = useState('all');
  const [historyDeptFilter, setHistoryDeptFilter] = useState('all');
  const [historyTab, setHistoryTab] = useState('requests');
  // สิทธิ์มาจาก role/permissions ของผู้ใช้ (ดู permissions.js) — ไม่ได้ผูกกับแผนก PR แล้ว
  const perms = useMemo(() => getPermissions(userData), [userData]);
  const can = (perm) => perms.includes(perm);
  const canOrders = can('orders');
  // หน้าเบิกพัสดุ: เบิกตัวเอง/เบิกแทน/ขาย — ได้ทั้งคนที่มีสิทธิ์จัดการใบเบิก และทุกคนในแผนก PR
  const canPosModes = canOrders || userData?.dept === 'pr';
  const canInventory = can('inventory');
  const canReports = can('reports');
  const canSettings = can('settings');

  // ตัวเดินเวลาทุก 1 นาที — ให้สถานะที่ผูกกับเวลา (ปีงบเปิด/ปิดอัตโนมัติ) เปลี่ยนเองโดยไม่ต้องรีเฟรชหน้า
  const [nowTick, setNowTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setNowTick(t => t + 1), 60000);
    return () => clearInterval(id);
  }, []);

  // สถานะรับใบเบิก (ใช้โชว์แบนเนอร์): ดูตามปีงบของ "วันนี้" — ตอนส่งจริงจะเช็กซ้ำตามวันที่ของใบอีกครั้ง
  // ปิดถ้าปีงบนั้นปิดรอบ หรือสวิตช์ "เปิดเบิก" ปิด (กฎกลางอยู่ใน utils)
  const reqClosed = useMemo(
    () => !isRequisitionOpen(procurementSettings?.[String(getFiscalYear(new Date(), fiscalStartMonth))]),
    [procurementSettings, fiscalStartMonth, fiscalNaming, nowTick]
  );

  // Firestore data
  const { products, requests, departments, allUsers, yearlyQuotas, archivedProducts, budgetHistory, sales, adminBatches } = useAppData(db, user, userData, fbFunctions);

  // โหลด preset users แยกสำหรับ onboarding (ไม่ต้องรอ userData)
  const [presetUsers, setPresetUsers] = React.useState([]);
  useEffect(() => {
    if (!db || !fbFunctions?.onSnapshot) return;
    const { onSnapshot } = fbFunctions;
    const colRef = collection(db, 'artifacts', APP_ID, 'public', 'data', 'users');
    const unsub = onSnapshot(colRef, snap => {
      setPresetUsers(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });
    return () => unsub();
  }, [db, fbFunctions]);

  // โหลดแผนกแยกสำหรับ onboarding (useAppData โหลดหลังมี userData แล้วเท่านั้น)
  const [onboardingDepts, setOnboardingDepts] = React.useState({});
  useEffect(() => {
    if (!db || !onboardingUser || !fbFunctions?.onSnapshot) return;
    const colRef = collection(db, 'artifacts', APP_ID, 'public', 'data', 'departments');
    const unsub = fbFunctions.onSnapshot(colRef, snap => {
      const data = {}; snap.docs.forEach(d => { data[d.id] = d.data(); }); setOnboardingDepts(data);
    });
    return () => unsub();
  }, [db, fbFunctions, onboardingUser]);

  // ============================================
  // Auth effects
  // ============================================
  useEffect(() => {
    if (!firebaseReady || !auth || !db) return;
    const unsub = onAuthStateChanged(auth, async (currUser) => {
      if (currUser) {
        setUser(currUser);
        try {
          const docRef = firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'users', currUser.uid);
          const uDoc = await getDoc(docRef);
          if (uDoc.exists()) {
            const existingData = uDoc.data();
            if (!existingData.email && currUser.email) {
              await updateDoc(docRef, { email: currUser.email });
              setUserData({ ...existingData, email: currUser.email });
            } else {
              setUserData(existingData);
            }
            setActiveTab('dashboard'); setOnboardingUser(null);
          } else {
            const { getDocs, query, where } = await import('firebase/firestore');
            const usersCol = collection(db, 'artifacts', APP_ID, 'public', 'data', 'users');
            const q = query(usersCol, where('email', '==', currUser.email));
            const snap = await getDocs(q);
            const presetId = 'preset_' + currUser.email.replace(/[@.]/g, '_');
            const presetDoc = await getDoc(firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'users', presetId)).catch(() => null);
            const existingDoc = !snap.empty ? snap.docs[0] : (presetDoc?.exists() ? presetDoc : null);
             if (existingDoc) {
              const existingData = existingDoc.data();
              const mergedProfile = { ...existingData, uid: currUser.uid, name: existingData.name || currUser.displayName || currUser.email.split('@')[0], email: currUser.email };
              await setDoc(firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'users', currUser.uid), mergedProfile);
              if (existingDoc.id !== currUser.uid) {
                const { deleteDoc: dd2 } = await import('firebase/firestore');
                await dd2(firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'users', existingDoc.id)).catch(() => {});
              }
              setUserData(mergedProfile); setActiveTab('dashboard'); setOnboardingUser(null);
            } else {
              // ไม่เจอ email ตรงกันเป๊ะ — อาจเป็น user ใหม่ที่แอดมินเพิ่งเพิ่มชื่อไว้ (preset ยังไม่มี email ผูก)
              // พาไปหน้า Onboarding ให้เลือกชื่อตัวเองจาก preset ที่ยังว่างอยู่ก่อน แทนที่จะ sign out ทันที
              // ความปลอดภัยยังอยู่: OnboardingScreen จะให้เลือกได้แค่ preset ที่แอดมินสร้างไว้ล่วงหน้าเท่านั้น
              // ถ้าไม่มี preset เหลือให้เลือกเลย หน้านั้นจะแสดง error ให้ติดต่อแอดมินเอง
              setOnboardingUser(currUser); setUserData(null);
            }
          }
        } catch (err) { console.error("Auth Load Error:", err); }
      } else {
        setUser(null); setUserData(null); setOnboardingUser(null);
      }
      setLoading(false);
    });
    return () => unsub();
  }, [firebaseReady, auth, db]);

  // อัปเดตโปรไฟล์ตัวเองแบบ realtime — สิทธิ์ที่ Super Admin เปลี่ยนมีผลทันทีไม่ต้อง login ใหม่
  const hasUserData = !!userData;
  useEffect(() => {
    if (!db || !user?.uid || !hasUserData || !fbFunctions?.onSnapshot) return;
    const ref = firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'users', user.uid);
    const unsub = fbFunctions.onSnapshot(ref, snap => {
      if (snap.exists()) setUserData(prev => (prev ? { ...prev, ...snap.data() } : prev));
    });
    return () => unsub();
  }, [db, user?.uid, hasUserData, fbFunctions]);

  // ย้ายจากระบบเดิม (แผนก PR = admin) ครั้งเดียว:
  // ถ้ายังไม่มี Super Admin ในระบบเลย → ทุกคนในแผนก PR ที่ยังไม่มี role กลายเป็น Super Admin
  useEffect(() => {
    if (!db || !userData?.uid || userData.role || userData.dept !== 'pr') return;
    (async () => {
      try {
        const { getDocs, query, where, limit } = await import('firebase/firestore');
        const usersCol = collection(db, 'artifacts', APP_ID, 'public', 'data', 'users');
        const supers = await getDocs(query(usersCol, where('role', '==', ROLES.SUPER), limit(1)));
        if (!supers.empty) return;
        const prUsers = await getDocs(query(usersCol, where('dept', '==', 'pr')));
        await Promise.all(prUsers.docs.filter(d => !d.data().role).map(d => updateDoc(d.ref, { role: ROLES.SUPER })));
        setUserData(prev => (prev ? { ...prev, role: ROLES.SUPER } : prev));
      } catch (err) { console.error('Role migration failed:', err); }
    })();
  }, [db, userData?.uid, userData?.role, userData?.dept]);

  // กันเข้าแท็บที่ไม่มีสิทธิ์ (เช่นเปิดลิงก์ #settings ค้างไว้ หรือถูกถอดสิทธิ์ระหว่างใช้งาน)
  useEffect(() => {
    if (!userData) return;
    const need = TAB_PERMISSION[activeTab];
    if (need && !perms.includes(need)) setActiveTab('dashboard');
  }, [activeTab, perms, userData, setActiveTab]);

  // Browser tab badge
  useEffect(() => {
    if (!canOrders) return;
    const pendingCount = requests.filter(r => r.status === 'pending').length;
    if (pendingCount > 0) {
      document.title = `(${pendingCount}) StockFlow Pro`;
      const canvas = document.createElement('canvas');
      canvas.width = 32; canvas.height = 32;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#f56522';
      ctx.beginPath(); ctx.arc(16, 16, 15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'white';
      ctx.font = `bold ${pendingCount > 9 ? '13' : '16'}px Inter,sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(pendingCount > 99 ? '99+' : String(pendingCount), 16, 17);
      let link = document.querySelector("link[rel~='icon']");
      if (!link) { link = document.createElement('link'); link.rel = 'icon'; document.head.appendChild(link); }
      link.href = canvas.toDataURL();
    } else {
      document.title = 'StockFlow Pro';
      let link = document.querySelector("link[rel~='icon']");
      if (link) link.href = '/vite.svg';
    }
  }, [requests, canOrders]);

  // ============================================
  // Computed values
  // ============================================
  // ใช้ไป = จ่ายของแล้ว (DISPATCHED) ในปีงบปัจจุบันเท่านั้น — sumRequests คือค่ากลางของทั้งระบบ
  const deptSpentThisMonth = useMemo(() => {
    const spent = {};
    Object.keys(departments).forEach(id => {
      spent[id] = sumRequests(requests, { dept: id, yearKey: currentYearKey, fsm: fiscalStartMonth });
    });
    return spent;
  }, [requests, departments, currentYearKey, fiscalStartMonth, fiscalNaming]);

  const myDeptData = useMemo(() => {
    if (!userData || !userData.dept) return { quota: 0, spent: 0 };
    const yearlyKey = `${userData.dept}_${currentYearKey}`;
    const yearlyQ = yearlyQuotas[yearlyKey]?.quota;
    const quota = yearlyQ !== undefined ? yearlyQ : (departments[userData.dept]?.quota || 0);
    const spent = deptSpentThisMonth[userData.dept] || 0;
    return { quota, spent };
  }, [userData, departments, deptSpentThisMonth, yearlyQuotas, currentYearKey]);

  const stats = useMemo(() => {
    const base = canOrders ? requests : requests.filter(r => r.requesterId === user?.uid);
    return {
      all: base.length,
      pending: base.filter(r => r.status === 'pending').length,
      approved: base.filter(r => r.status === 'APPROVED').length,
      dispatched: base.filter(r => r.status === 'DISPATCHED').length,
      rejected: base.filter(r => r.status === 'rejected' || r.status === 'canceled').length,
    };
  }, [requests, canOrders, user]);

  const myStats = useMemo(() => {
    const base = requests.filter(r => r.requesterId === user?.uid);
    return {
      all: base.length,
      pending: base.filter(r => r.status === 'pending').length,
      approved: base.filter(r => r.status === 'APPROVED').length,
      dispatched: base.filter(r => r.status === 'DISPATCHED').length,
      rejected: base.filter(r => r.status === 'rejected' || r.status === 'canceled').length,
    };
  }, [requests, user]);

  const cartItemCount = useMemo(() => Object.values(cart).reduce((sum, qty) => sum + qty, 0), [cart]);
  const cartTotalAmount = useMemo(() => {
    let total = 0;
    Object.keys(cart).forEach(id => { const p = products.find(prod => prod.id === id); if (p) total += (getReqPrice(p) * cart[id]); });
    return total;
  }, [cart, products]);
  const remainingBudgetAfterCart = (myDeptData.quota - myDeptData.spent) - cartTotalAmount;

  const userDashboardData = useMemo(() => {
    if (!userData || !userData.dept) return null;
    const myReqs = requests.filter(r => r.requesterId === user?.uid);
    const yearlyKey = `${userData.dept}_${currentYearKey}`;
    const _yearlyQ = yearlyQuotas[yearlyKey]?.quota;
    const quota = _yearlyQ !== undefined ? _yearlyQ : (departments[userData.dept]?.quota || 0);
    const spent = deptSpentThisMonth[userData.dept] || 0;
    const remaining = Math.max(0, quota - spent);
    const percentSpent = quota > 0 ? Math.min(100, (spent / quota) * 100) : 0;
    const percentRemaining = 100 - percentSpent;
    const isLowBudget = quota > 0 && percentRemaining <= 10;
    const recentReqs = [...myReqs].sort((a, b) => (b.timestamp?.seconds || 0) - (a.timestamp?.seconds || 0)).slice(0, 5);
    return { quota, spent, remaining, percentSpent, percentRemaining, isLowBudget, recentReqs, myReqs };
  }, [userData, requests, departments, deptSpentThisMonth, user, yearlyQuotas, currentYearKey]);

  const adminDashboardData = useMemo(() => {
    if (!canReports) return null;
    const totalInvValue = products.reduce((acc, p) => acc + (getReqPrice(p) * (p.stock || 0)), 0);
    const sortedInventory = [...products].sort((a, b) => a.stock - b.stock);
    const itemCounts = {};
    requests.forEach(r => {
      if (r.status === 'DISPATCHED') {
        const rItems = r.returnLog?.length ? getEffectiveItems(r) : (r.items || (r.productId ? [r] : []));
        rItems.forEach(i => { itemCounts[i.productName] = (itemCounts[i.productName] || 0) + (i.quantity || 0); });
      }
    });
    const topMovingItems = Object.entries(itemCounts).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count).slice(0, 5);
    const topMovingMax = topMovingItems.length > 0 ? topMovingItems[0].count : 1;
    const deptSpending = Object.entries(departments).map(([id, d]) => {
      const _yearlyQ = yearlyQuotas[`${id}_${currentYearKey}`]?.quota;
      const quota = _yearlyQ !== undefined ? _yearlyQ : (d.quota || 0);
      return { id, name: d.name, spent: deptSpentThisMonth[id] || 0, quota };
    }).sort((a, b) => b.spent - a.spent);
    const monthlyData = Array.from({ length: 12 }).map((_, i) => {
      const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - (11 - i));
      const yr = d.getFullYear(); const mo = d.getMonth();
      const label = d.toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-US', { month: 'short' });
      const monthReqs = requests.filter(r => {
        if (!r.timestamp?.seconds) return false;
        const rd = new Date(r.timestamp.seconds * 1000);
        return rd.getFullYear() === yr && rd.getMonth() === mo && r.status === 'DISPATCHED';
      });
      return { label, total: monthReqs.reduce((s, r) => s + netTotal(r), 0) };
    });
    const monthlyMax = Math.max(...monthlyData.map(d => d.total), 1);
    const totalSpentMonth = deptSpending.reduce((acc, d) => acc + d.spent, 0);
    const pendingRequests = requests.filter(r => r.status === 'pending').sort((a, b) => (b.timestamp?.seconds || 0) - (a.timestamp?.seconds || 0));
    return { totalInvValue, sortedInventory, topMovingItems, topMovingMax, deptSpending, totalSpentMonth, pendingRequests, pendingCount: pendingRequests.length, monthlyData, monthlyMax };
  }, [canReports, products, requests, departments, deptSpentThisMonth, yearlyQuotas, currentYearKey, lang]);

  // ============================================
  // Auth handlers
  // ============================================
  const handleAuth = async (e) => {
    e.preventDefault(); setProcessing(true);
    const fd = new FormData(e.target);
    try {
      if (authMode === 'register') {
        const cred = await createUserWithEmailAndPassword(auth, fd.get('email'), fd.get('password'));
        const profile = { uid: cred.user.uid, name: fd.get('name'), dept: fd.get('dept'), createdAt: serverTimestamp() };
        await setDoc(firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'users', cred.user.uid), profile);
        setUserData(profile); setActiveTab('dashboard');
      } else {
        await signInWithEmailAndPassword(auth, fd.get('email'), fd.get('password'));
      }
    } catch (err) { showToast(err.message, 'error'); }
    finally { setProcessing(false); }
  };

  const handleGoogleLogin = async () => {
    setProcessing(true);
    try { await signInWithPopup(auth, new GoogleAuthProvider()); }
    catch (err) { showToast(err.message, 'error'); }
    finally { setProcessing(false); }
  };

  const handleCompleteOnboarding = async ({ existingUser }) => {
    if (!existingUser || !onboardingUser) return;
    setProcessing(true);
    try {
      const usersPath = ['artifacts', APP_ID, 'public', 'data', 'users'];
      const presetDocId = existingUser.id;
      const presetRef = firestoreDoc(db, ...usersPath, presetDocId);

      // เช็คซ้ำก่อนบันทึก กันกรณีมีคนอื่นเลือกชื่อนี้ไปก่อนหน้าไม่กี่วินาที
      const presetSnap = await getDoc(presetRef);
      if (!presetSnap.exists() || presetSnap.data().email) {
        showToast('ชื่อนี้ถูกจับคู่กับบัญชีอื่นแล้ว กรุณาเลือกใหม่หรือติดต่อผู้ดูแลระบบ', 'error');
        return;
      }

      // บันทึกโปรไฟล์ไว้ที่ document id = uid ของ Google
      // ครั้งหน้า login → onAuthStateChanged เจอ document นี้ทันที เข้าระบบได้เลยไม่ต้องผ่านหน้านี้อีก
      const presetData = { ...presetSnap.data() };
      delete presetData.isPreset;
      const profile = {
        ...presetData,
        uid: onboardingUser.uid,
        email: onboardingUser.email,
        linkedFromPreset: presetDocId,
        updatedAt: serverTimestamp(),
      };
      await setDoc(firestoreDoc(db, ...usersPath, onboardingUser.uid), profile);
      if (presetDocId !== onboardingUser.uid) {
        await deleteDoc(presetRef).catch(() => {});

        // ย้ายใบเบิกที่แอดมินเคยเบิกแทนชื่อนี้ (requesterId = preset id) มาผูกกับบัญชีจริง
        try {
          const { getDocs, query, where } = await import('firebase/firestore');
          const reqCol = collection(db, 'artifacts', APP_ID, 'public', 'data', 'requests');
          const reqSnap = await getDocs(query(reqCol, where('requesterId', '==', presetDocId)));
          await Promise.all(reqSnap.docs.map(d => updateDoc(d.ref, { requesterId: onboardingUser.uid, requesterEmail: onboardingUser.email })));
        } catch (err) { console.warn('Migrate preset requests failed:', err); }
      }

      setUserData(profile);
      setOnboardingUser(null);
      setActiveTab('dashboard');
      showToast(`ยินดีต้อนรับ ${profile.name}`, 'success');
    } catch (err) { showToast(err.message, 'error'); }
    finally { setProcessing(false); }
  };

  const handleOnboardingSignOut = async () => {
    try { await signOut(auth); } catch (err) { showToast(err.message, 'error'); }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await sendPasswordResetEmail(auth, fd.get('email'));
      showToast(lang === 'th' ? 'ส่งลิงก์รีเซ็ตรหัสผ่านสำเร็จ!' : 'Reset link sent!', 'success');
      setAuthMode('login');
    } catch (err) { showToast(err.message, 'error'); }
  };

  // ============================================
  // Order handlers
  // ============================================
  const buildItemsRows = (items = []) =>
    items.map((item, idx) =>
      `<tr style="border-top:1px solid #f1f5f9;background:${idx % 2 === 0 ? '#ffffff' : '#fafafa'};">` +
        `<td style="padding:12px 16px;font-size:14px;font-weight:600;color:#1e293b;">${item.productName}</td>` +
        `<td style="padding:12px 16px;font-size:15px;font-weight:800;color:#f56522;text-align:right;font-family:monospace;white-space:nowrap;">×${item.quantity}</td>` +
      `</tr>`
    ).join('\n');

  // ── บันทึกการขาย ──
  const handleSaveSale = async ({ buyerName, items, totalAmount, subTotal, discountPercent = 0, discountAmount = 0, totalQty, note, category, soldBy }) => {
    try {
      // ── รอบที่ 1: อ่านของจริงและตรวจสต๊อกให้ครบก่อน ยังไม่เขียนอะไรทั้งนั้น ──
      // เดิมตรวจไปตัดไปแบบ clamp เป็น 0 เงียบๆ → ขายเกินสต๊อกได้เมื่อเปิดหลายเครื่องพร้อมกัน
      const stockPlan = [];
      for (const item of items) {
        const pRef = firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'products', item.productId);
        const pSnap = await getDoc(pRef);
        if (!pSnap.exists()) { stockPlan.push({ item, pRef, pData: null }); continue; }
        const pData = pSnap.data();
        const currentStock = pData.stock || 0;
        if (currentStock < item.quantity) {
          throw new Error(
            lang === 'th'
              ? `สินค้า ${item.productName} มีสต๊อกไม่พอ (เหลือ ${currentStock})`
              : `${item.productName}: only ${currentStock} left`
          );
        }
        stockPlan.push({ item, pRef, pData, currentStock });
      }

      // ── รอบที่ 2: ตัดสต๊อกจริง ──
      const enrichedItems = []; // เก็บ trace ว่า item ไหนตัดงบ admin เซ็ตใด ปีใด
      const batchDeducted = {}; // {batchId: มูลค่าที่ตัดไปแล้วในรอบนี้} — กันคิดซ้ำเมื่อขายหลายชิ้นจากเซ็ตเดียว
      for (const { item, pRef, pData, currentStock } of stockPlan) {
        let batchTrace = {};
        if (pData) {
          await updateDoc(pRef, { stock: currentStock - item.quantity });

          // ── ตัดงบ admin (ขาย = ตัดแค่งบ admin เท่านั้น) ──
          // งบเป็น derived จากสต๊อก การตัดสต๊อกข้างบนลดงบ admin อัตโนมัติแล้ว
          // ตรงนี้แค่เก็บ trace + อัปเดตสถานะเซ็ตถ้าของหมด
          const batch = findProductBatch(adminBatches, { ...pData, id: item.productId });
          if (batch) {
            batchTrace = { adminBatchId: batch.id, adminBatchYear: batch.batchYear };
            // ใช้ราคาตีมูลค่าของเซ็ต (unitValue) ไม่ใช่ราคาขาย — งบ admin คิดจากมูลค่าที่ตีไว้ตอนนำเข้า
            const batchItem = (batch.items || []).find(it => it.productId === item.productId);
            const unitValue = batchItem?.unitValue ?? pData.priceRequisition ?? pData.price ?? 0;
            batchDeducted[batch.id] = (batchDeducted[batch.id] || 0) + unitValue * item.quantity;
            const remainAfter = getBatchRemainingValue(batch, products) - batchDeducted[batch.id];
            if (remainAfter <= 0) {
              await updateDoc(
                firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'adminBatches', batch.id),
                { status: 'depleted', depletedAt: serverTimestamp() }
              );
            }
          }
        }
        enrichedItems.push({ ...item, ...batchTrace });
      }
      await addDoc(collection(db, 'artifacts', APP_ID, 'public', 'data', 'sales'), {
        buyerName, items: enrichedItems, totalAmount, totalQty,
        subTotal: subTotal ?? totalAmount,
        discountPercent, discountAmount,
        note: note || '',
        category: category || 'other',
        soldBy: soldBy || userData?.name || user?.email || 'Admin',
        dept: 'pr',
        timestamp: serverTimestamp(),
        type: 'sale',
      });
      showToast(lang === 'th' ? 'บันทึกการขายสำเร็จ!' : 'Sale saved!', 'success');
    } catch (e) { showToast(e.message, 'error'); }
  };

  // แก้ราคา/ผู้ซื้อ ของรายการขายเก่า (ไม่แตะ stock/จำนวน)
  const handleEditSale = async (saleId, { buyerName, items, totalAmount, subTotal, discountPercent, discountAmount }) => {
    if (processing) return;
    setProcessing(true);
    try {
      await updateDoc(firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'sales', saleId), {
        buyerName, items, totalAmount,
        ...(subTotal !== undefined ? { subTotal, discountPercent: discountPercent || 0, discountAmount: discountAmount || 0 } : {}),
        editedAt: serverTimestamp(),
        editedBy: userData?.name || user?.email || 'Admin',
      });
      showToast(lang === 'th' ? 'แก้ไขรายการขายสำเร็จ' : 'Sale updated', 'success');
      setEditSale(null);
    } catch (e) { showToast(e.message, 'error'); }
    finally { setProcessing(false); }
  };

  // ============================================
  // ปรับสต๊อกจาก "รายการเดิม → รายการใหม่" — ที่เดียวสำหรับทุก flow
  // --------------------------------------------
  // stock          = ของที่เหลือให้เบิก/ขายได้ (หักออกตั้งแต่ตอนส่งใบเบิก)
  // stockReserved  = ของที่กันไว้ให้ใบเบิกที่ยังไม่ได้จ่าย
  //
  // release=false → ของยังถูกจองอยู่ (ส่งใบเบิก / อนุมัติ / ส่งใหม่)
  // release=true  → ปล่อยจองทั้งหมด (จ่ายของ / ปฏิเสธ / ยกเลิก)
  //
  // เดิมโค้ดส่วนนี้กระจายอยู่ 5 ที่และคำนวณไม่ตรงกัน ทำให้ของหายจากระบบเมื่อ
  // admin แก้จำนวนแล้วอนุมัติ (สต๊อกไม่ขยับ) และ stockReserved ค้างเมื่อแก้ตอนจ่ายของ
  // ============================================
  const applyStockChange = async (oldItems = [], newItems = [], { release = false } = {}) => {
    const sumQty = (items, pid) =>
      items.filter(i => i.productId === pid).reduce((s, i) => s + (i.quantity || 0), 0);
    const ids = [...new Set([...oldItems, ...newItems].map(i => i.productId))];

    // รอบที่ 1: คิดค่าใหม่ทั้งหมดและตรวจว่าสต๊อกไม่ติดลบ ก่อนเขียนอะไรลง Firestore
    const writes = [];
    for (const pid of ids) {
      const product = products.find(p => p.id === pid);
      if (!product) continue;
      const oldQty = sumQty(oldItems, pid);
      const newQty = sumQty(newItems, pid);
      const stock = (product.stock || 0) - (newQty - oldQty);
      if (stock < 0) {
        throw new Error(
          lang === 'th'
            ? `สินค้า ${product.name} มีสต๊อกไม่พอ (เหลือ ${product.stock || 0})`
            : `${product.name}: only ${product.stock || 0} left`
        );
      }
      writes.push({
        pid,
        stock,
        stockReserved: Math.max(0, (product.stockReserved || 0) - oldQty + (release ? 0 : newQty)),
      });
    }

    // รอบที่ 2: เขียนจริง
    for (const w of writes) {
      await updateDoc(firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'products', w.pid), {
        stock: w.stock, stockReserved: w.stockReserved,
      });
    }
  };

  const handleApprove = async (order) => {
    try {
      const updateData = {
        status: 'APPROVED',
        approvedBy: userData?.name || 'Admin',
        approvedAt: serverTimestamp(),
        ...(order.dispatchNote ? { adminNote: order.dispatchNote } : {}),
      };
      if (order._editedItems) {
        // แก้จำนวนตอนอนุมัติ → ต้องคืน/ตัดสต๊อกตามส่วนต่างด้วย ไม่งั้นของค้างในระบบถาวร
        const originalItems = requests.find(r => r.id === order.id)?.items || [];
        await applyStockChange(originalItems, order._editedItems);
        updateData.items = order._editedItems;
        updateData.totalItems = order._editedItems.reduce((s, i) => s + i.quantity, 0);
        updateData.totalPrice = order._editedItems.reduce((s, i) => s + (i.totalPrice || 0), 0);
      }
      await updateDoc(firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'requests', order.id), updateData);
      setViewOrderDetails(null);
      showToast(lang === 'th' ? 'อนุมัติแล้ว!' : 'Approved!', 'success');
      // auto-jump ไปหน้า requests filter approved
      setTimeout(() => {
        setRequestFilter('approved');
        setActiveTab('requests');
        setIsSidebarOpen(false);
      }, 100);
      const requesterEmail = order.requesterEmail || allUsers.find(u => u.uid === order.requesterId)?.email;
      if (requesterEmail) {
        sendEmail(EMAILJS_TEMPLATE_USER, {
          to_email: requesterEmail, to_name: order.requesterName,
          requester_name: order.requesterName,
          dept_name: departments[order.dept]?.name || order.dept,
          items_list: (order.items || []).map(i => `${i.productName} ×${i.quantity}`).join('\n'),
          items_rows: buildItemsRows(order.items || []),
          total_qty: (order.items || []).reduce((s, i) => s + (i.quantity || 0), 0).toString(),
          total_price: (order.totalPrice || 0).toLocaleString(),
          request_date: new Date().toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' }),
          approved_by: userData?.name || 'Admin',
          status_text: 'ได้รับการอนุมัติแล้ว ✅ กรุณามารับของ',
          status_icon: '✅',
          app_url: window.location.href,
        });
      }
    } catch (e) { showToast(e.message, 'error'); }
  };

  const handleDispatch = async (order) => {
    try {
      const finalItems = order.items || [];
      const originalItems = requests.find(r => r.id === order.id)?.items || [];
      // จ่ายของ = ปรับสต๊อกตามส่วนต่าง + ปล่อยของที่จองไว้ทั้งหมด (รวมรายการที่ถูกตัดออก)
      await applyStockChange(originalItems, finalItems, { release: true });
      const updateData = {
        status: 'DISPATCHED',
        dispatchedBy: userData?.name || 'Admin',
        dispatchedAt: serverTimestamp(),
        approvedBy: order.approvedBy || userData?.name || 'Admin',
        items: finalItems,
        totalItems: finalItems.reduce((s, i) => s + i.quantity, 0),
        totalPrice: finalItems.reduce((s, i) => s + (i.totalPrice || 0), 0),
      };
      if (order.dispatchNote) updateData.dispatchNote = order.dispatchNote;
      await updateDoc(firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'requests', order.id), updateData);
      setViewOrderDetails(null);
      showToast(lang === 'th' ? 'จ่ายของและปิด Order เรียบร้อย!' : 'Dispatched & order closed!', 'success');
      const requesterEmail = order.requesterEmail || allUsers.find(u => u.uid === order.requesterId)?.email;
      if (requesterEmail) {
        sendEmail(EMAILJS_TEMPLATE_USER, {
          to_email: requesterEmail, to_name: order.requesterName,
          requester_name: order.requesterName,
          dept_name: departments[order.dept]?.name || order.dept,
          items_list: finalItems.map(i => `${i.productName} ×${i.quantity}`).join('\n'),
          items_rows: buildItemsRows(finalItems),
          total_qty: finalItems.reduce((s, i) => s + (i.quantity || 0), 0).toString(),
          total_price: updateData.totalPrice.toLocaleString(),
          request_date: new Date().toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' }),
          approved_by: userData?.name || 'Admin',
          status_text: `รับสินค้าเรียบร้อย 📦${order.dispatchNote ? ` — หมายเหตุ: ${order.dispatchNote}` : ''}`,
          status_icon: '📦',
          app_url: window.location.href,
        });
      }
    } catch (e) { showToast(e.message, 'error'); }
  };

  const handleCancelOrReject = async (orderId, newStatus) => {
    if (newStatus === 'rejected') { setRejectModal({ open: true, orderId }); setRejectReason(''); return; }
    const ok = await showConfirm(
      lang === 'th' ? 'ยืนยันการยกเลิกใบเบิก' : 'Confirm Cancel',
      lang === 'th' ? 'ระบบจะคืนสต๊อกสินค้าที่จองไว้ทันที' : 'Reserved stock will be returned immediately.',
      'danger'
    );
    if (!ok) return;
    await doRejectOrCancel(orderId, newStatus, '');
  };

  const doRejectOrCancel = async (orderId, newStatus, reason) => {
    setProcessing(true);
    try {
      const order = requests.find(r => r.id === orderId);
      if (!order) return;
      // ยังไม่จ่ายของ → คืนของเข้าคลังทั้งหมดและปล่อยจอง
      if (order.status !== 'DISPATCHED') {
        await applyStockChange(order.items || [], [], { release: true });
      }
      await updateDoc(firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'requests', orderId), {
        status: newStatus,
        // บันทึกวันที่คืนของ — เดิมไม่เคยเก็บ ทำให้ไล่ไทม์ไลน์สต๊อกย้อนหลังไม่ได้
        ...(newStatus === 'rejected'
          ? { rejectedAt: serverTimestamp() }
          : { canceledAt: serverTimestamp(), canceledBy: userData?.name || 'Admin' }),
        ...(reason ? { rejectReason: reason, rejectedBy: userData?.name || 'Admin' } : {})
      });
      setViewOrderDetails(null);
      setRejectModal({ open: false, orderId: null });
      showToast(newStatus === 'canceled' ? (lang === 'th' ? 'ยกเลิกและคืนสต๊อกแล้ว' : 'Cancelled & stock returned') : (lang === 'th' ? 'ปฏิเสธใบเบิกแล้ว' : 'Rejected'), 'success');
      // auto-jump ไปหน้า requests filter ที่เหมาะสม
      setTimeout(() => {
        setRequestFilter(newStatus === 'rejected' ? 'all' : 'all');
        setActiveTab('requests');
        setIsSidebarOpen(false);
      }, 100);
      if (newStatus === 'rejected') {
        const requesterEmail = order.requesterEmail || allUsers.find(u => u.uid === order.requesterId)?.email;
        if (requesterEmail) {
          sendEmail(EMAILJS_TEMPLATE_USER, {
            to_email: requesterEmail, to_name: order.requesterName, requester_name: order.requesterName,
            dept_name: departments[order.dept]?.name || order.dept,
            items_list: (order.items || []).map(i => `${i.productName} ×${i.quantity}`).join('\n'),
            items_rows: buildItemsRows(order.items || []),
            total_qty: (order.items || []).reduce((s, i) => s + (i.quantity || 0), 0).toString(),
            total_price: (order.totalPrice || 0).toLocaleString(),
            request_date: new Date().toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' }),
            approved_by: userData?.name || 'Admin',
            status_text: `ถูกปฏิเสธ ❌${reason ? ` — เหตุผล: ${reason}` : ''}`,
            status_icon: '❌', app_url: window.location.href,
          });
        }
      }
    } catch (e) { showToast(e.message, 'error'); }
    finally { setProcessing(false); }
  };

    // ── ลบใบเบิกถาวร (ทุกสถานะ รวม DISPATCHED) — คืนสต๊อกตามสถานะเดิมก่อนลบ ──
  // เก็บสำเนาไว้ที่ deletedRequests ก่อนลบจริง เผื่อต้องตรวจสอบย้อนหลัง
  const handleDeleteOrder = async (order) => {
    if (!canSettings) { showToast(lang === 'th' ? 'คุณไม่มีสิทธิ์ลบใบเบิก' : 'You do not have permission to delete requisitions', 'error'); return; }
    const ok = await showConfirm(
      lang === 'th' ? 'ลบใบเบิกถาวร' : 'Delete Requisition',
      lang === 'th'
        ? `ยืนยันลบใบเบิกของ "${order.requesterName || '-'}" ถาวร?\n\nระบบจะคืนของกลับเข้าสต๊อกให้อัตโนมัติ (สถานะปัจจุบัน: ${order.status}) และไม่สามารถกู้คืนใบเบิกนี้ได้`
        : `Permanently delete this requisition? Stock will be returned automatically.`,
      'danger'
    );
    if (!ok) return;
    setProcessing(true);
    try {
      const items = order.items || [];
      // ── คืนสต๊อกตามสถานะเดิมของใบเบิก ──
      if (order.status === 'pending' || order.status === 'APPROVED') {
        // ของยัง reserved อยู่ → ปล่อย reserved คืนตามปกติ (เหมือนยกเลิก)
        await applyStockChange(items, [], { release: true });
      } else if (order.status === 'DISPATCHED') {
        // ของออกจากคลังไปแล้วจริง (reserved ถูกปล่อยไปตอนจ่ายของแล้ว) → ต้องบวก stock กลับเข้าไปตรงๆ
        // ใบที่เคยคืน/เปลี่ยน: คืนเฉพาะของที่ผู้เบิกยังถืออยู่จริง (ที่คืนเข้าคลังไปแล้วไม่บวกซ้ำ ของเสียที่ตัดทิ้งไม่ฟื้น)
        const stillHeld = {};
        getEffectiveItems(order).forEach(it => { stillHeld[it.productId] = (stillHeld[it.productId] || 0) + (it.quantity || 0); });
        for (const [pid, qty] of Object.entries(stillHeld)) {
          const product = products.find(p => p.id === pid);
          if (!product || qty <= 0) continue; // สินค้าถูกลบ/archive ไปแล้ว ข้าม
          await updateDoc(
            firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'products', pid),
            { stock: (product.stock || 0) + qty }
          );
        }
      }
      // rejected / canceled → ของถูกคืนไปแล้วตอนนั้น ไม่ต้องคืนซ้ำ

      // ── เก็บสำเนาไว้ก่อนลบจริง (audit trail) ──
      await setDoc(
        firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'deletedRequests', order.id),
        {
          ...order,
          originalStatus: order.status,
          deletedBy: userData?.name || 'Admin',
          deletedAt: serverTimestamp(),
        }
      );
      await deleteDoc(firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'requests', order.id));

      setViewOrderDetails(null);
      showToast(lang === 'th' ? 'ลบใบเบิกและคืนสต๊อกเรียบร้อย' : 'Requisition deleted & stock returned', 'success');
    } catch (e) { showToast(e.message, 'error'); }
    finally { setProcessing(false); }
  };

  // ============================================
  // แก้ข้อมูลใบเบิก: วันที่ / ชื่อผู้เบิก / แผนก / โครงการ / ประเภท / หมายเหตุ
  // --------------------------------------------
  // "ใบนี้นับงบปีไหน" ตัดสินจากวันที่ของใบ (timestamp) จึงแก้วันที่ได้ทุกสถานะรวมใบที่จ่ายของแล้ว
  // ใบที่นับงบ (รอ/อนุมัติ/จ่ายแล้ว) ย้ายวันที่ข้ามปีงบหรือย้ายแผนกไม่ได้ถ้าปีงบที่เกี่ยวข้องปิดรอบอยู่
  // เก็บประวัติทุกครั้งใน editLog (ใคร/เมื่อไหร่/เปลี่ยนอะไรจากอะไร)
  // ============================================
  const handleUpdateOrderInfo = async (order, form) => {
    const fresh = requests.find(r => r.id === order.id) || order;
    const ownerEdit = fresh.requesterId === user?.uid && ['pending', 'rejected'].includes(fresh.status);
    if (!canOrders && !ownerEdit) {
      showToast(lang === 'th' ? 'คุณไม่มีสิทธิ์แก้ไขใบเบิกนี้' : 'No permission', 'error'); return false;
    }

    const pad = (n) => String(n).padStart(2, '0');
    const toDateStr = (ts) => {
      if (!ts?.seconds) return '';
      const d = new Date(ts.seconds * 1000);
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    };
    const oldDateStr = toDateStr(fresh.timestamp);
    const dateChanged = !!form.dateStr && form.dateStr !== oldDateStr;
    let newDate = null;
    if (dateChanged) {
      newDate = new Date(form.dateStr);
      if (isNaN(newDate.getTime())) { showToast(lang === 'th' ? 'วันที่ไม่ถูกต้อง' : 'Invalid date', 'error'); return false; }
    }
    const name = (form.requesterName || '').trim();
    if (!name) { showToast(lang === 'th' ? 'กรุณาระบุชื่อผู้เบิก' : 'Enter requester name', 'error'); return false; }

    const newDept = canOrders ? (form.dept || fresh.dept) : fresh.dept; // เจ้าของใบเปลี่ยนแผนกเองไม่ได้
    const deptChanged = newDept !== fresh.dept;

    // ปีงบปิดรอบ → ห้ามย้ายใบที่นับงบเข้า/ออกปีนั้น
    if (['pending', 'APPROVED', 'DISPATCHED'].includes(fresh.status) && (dateChanged || deptChanged)) {
      const years = new Set([getOrderFiscalYear(fresh)]);
      if (dateChanged) years.add(String(getFiscalYear(newDate, getFiscalStartMonth(procurementSettings, currentYearKey))));
      for (const y of years) {
        if (isYearClosed(procurementSettings?.[y])) {
          showToast(lang === 'th'
            ? `ปีงบ ${y} ปิดรอบอยู่ — เปิดสวิตช์ปีนี้ที่หน้าตั้งค่าก่อนจึงแก้วันที่/แผนกได้`
            : `Fiscal year ${y} is closed. Reopen it first.`, 'error');
          return false;
        }
      }
    }

    const patch = {}; const changes = {};
    const setIf = (key, label, nv, ov) => {
      if ((nv || '') !== (ov || '')) { patch[key] = nv; changes[label] = { from: ov || '', to: nv }; }
    };
    setIf('requesterName', 'ชื่อผู้เบิก', name, fresh.requesterName);
    setIf('projectName', 'โครงการ', (form.projectName || '').trim(), fresh.projectName);
    setIf('category', 'ประเภท', form.category || '', fresh.category);
    setIf('note', 'หมายเหตุ', (form.note || '').trim(), fresh.note);
    if (deptChanged) {
      patch.dept = newDept;
      changes['แผนก'] = { from: departments[fresh.dept]?.name || fresh.dept, to: departments[newDept]?.name || newDept };
    }
    if (dateChanged) {
      patch.timestamp = Timestamp.fromDate(newDate);
      changes['วันที่'] = { from: oldDateStr.replace('T', ' '), to: form.dateStr.replace('T', ' ') };
    }
    if (Object.keys(patch).length === 0) {
      showToast(lang === 'th' ? 'ไม่มีการเปลี่ยนแปลง' : 'No changes', 'success'); return true;
    }

    const entry = { atMs: Date.now(), by: userData?.name || user?.email || 'Admin', changes };
    setProcessing(true);
    try {
      await updateDoc(firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'requests', order.id), {
        ...patch,
        editLog: [...(fresh.editLog || []), entry],
        lastEditedAt: serverTimestamp(),
        lastEditedBy: entry.by,
      });
      // อัปเดตใบที่เปิดอยู่ในหน้าต่างให้เห็นค่าใหม่ทันที
      setViewOrderDetails(prev => (prev && prev.id === order.id)
        ? { ...prev, ...patch, editLog: [...(prev.editLog || []), entry] } : prev);
      showToast(lang === 'th' ? 'บันทึกข้อมูลใบเบิกแล้ว' : 'Order info saved', 'success');
      return true;
    } catch (e) { showToast(e.message, 'error'); return false; }
    finally { setProcessing(false); }
  };

  // ============================================
  // คืน / เปลี่ยนสินค้า หลังจ่ายของแล้ว
  // --------------------------------------------
  // ใบเดิมไม่ถูกแก้ — บันทึกผลลงในใบเดียวกัน (returnedQty / exchangeItems / returnAdjustment / returnLog)
  // สต๊อก + ใบเบิก เขียนใน transaction เดียว: สำเร็จครบหรือไม่สำเร็จเลย (กันสต๊อกเพี้ยนครึ่งทาง)
  // เครดิต/ส่วนต่างลงปีงบของ "ใบเดิม" และทำได้เฉพาะปีที่ยังไม่ปิดรอบ
  // ============================================
  const getOrderFiscalYear = (order) => {
    const d = order?.timestamp?.seconds ? new Date(order.timestamp.seconds * 1000) : new Date();
    return String(getFiscalYear(d, getFiscalStartMonth(procurementSettings, currentYearKey)));
  };

  // งบของแผนกในปีงบของใบนั้น — ไว้เตือนตอนเปลี่ยนเป็นของที่แพงกว่า
  const getReturnBudgetInfo = (order) => {
    if (!order) return null;
    const yearKey = getOrderFiscalYear(order);
    const fsm = getFiscalStartMonth(procurementSettings, yearKey);
    const yq = yearlyQuotas[`${order.dept}_${yearKey}`]?.quota;
    const quota = yq !== undefined ? yq : (departments[order.dept]?.quota || 0);
    const spent = sumRequests(requests, { dept: order.dept, yearKey, fsm, statuses: COMMITTED_STATUSES });
    return { yearKey, quota, spent, remaining: quota - spent, yearClosed: isYearClosed(procurementSettings?.[yearKey]) };
  };

  const handleReturnExchange = async ({ order, returnLines, takeLines, condition, reason }) => {
    if (!canOrders) { showToast(lang === 'th' ? 'คุณไม่มีสิทธิ์จัดการใบเบิก' : 'No permission', 'error'); return false; }
    const retLines = (returnLines || []).filter(l => l.quantity > 0);
    const newLines = (takeLines || []).filter(l => l.quantity > 0);
    if (retLines.length === 0) { showToast(lang === 'th' ? 'กรุณาระบุสินค้าที่ต้องการคืน' : 'Select items to return', 'error'); return false; }

    const info = getReturnBudgetInfo(order);
    if (info.yearClosed) {
      showToast(lang === 'th'
        ? `ปีงบ ${info.yearKey} ปิดรอบอยู่ — เปิดสวิตช์ปีนี้ที่หน้าตั้งค่าก่อนจึงจะคืน/เปลี่ยนได้`
        : `Fiscal year ${info.yearKey} is closed. Reopen it in settings first.`, 'error');
      return false;
    }

    setProcessing(true);
    try {
      const { runTransaction } = await import('firebase/firestore');
      const base = ['artifacts', APP_ID, 'public', 'data'];
      const reqRef = firestoreDoc(db, ...base, 'requests', order.id);
      const prodRef = (pid) => firestoreDoc(db, ...base, 'products', pid);

      await runTransaction(db, async (tx) => {
        // ── อ่านทั้งหมดก่อนเขียน ──
        const reqSnap = await tx.get(reqRef);
        if (!reqSnap.exists()) throw new Error(lang === 'th' ? 'ไม่พบใบเบิก' : 'Order not found');
        const r = reqSnap.data();
        if (r.status !== 'DISPATCHED') throw new Error(lang === 'th' ? 'คืน/เปลี่ยนได้เฉพาะใบที่จ่ายของแล้ว' : 'Only dispatched orders');

        const lines = getReturnableLines(r);
        const retDetail = retLines.map(l => {
          const line = lines.find(x => x.productId === l.productId);
          if (!line || l.quantity > line.maxQty) {
            throw new Error(lang === 'th'
              ? `คืน ${line?.productName || 'สินค้า'} ได้ไม่เกิน ${line?.maxQty || 0} (อาจมีการคืนไปแล้ว)`
              : `Cannot return more than ${line?.maxQty || 0}`);
          }
          return {
            productId: line.productId, productName: line.productName, unit: line.unit,
            quantity: l.quantity, price: line.unitPrice, totalPrice: roundMoney(line.unitPrice * l.quantity),
          };
        });

        const pids = [...new Set([...retDetail, ...newLines].map(x => x.productId))];
        const snaps = {};
        for (const pid of pids) snaps[pid] = await tx.get(prodRef(pid));

        const restock = {}; // productId → จำนวนที่คืนเข้าคลัง
        if (condition === 'good') retDetail.forEach(x => { restock[x.productId] = (restock[x.productId] || 0) + x.quantity; });

        const takeDetail = newLines.map(l => {
          const snap = snaps[l.productId];
          if (!snap?.exists()) throw new Error(lang === 'th' ? 'ไม่พบสินค้าที่จะเปลี่ยนให้' : 'New product not found');
          const p = snap.data();
          if (p.active === false) throw new Error(lang === 'th' ? `${p.name} ปิดเบิกอยู่` : `${p.name} is inactive`);
          const available = (p.stock || 0) + (restock[l.productId] || 0);
          if (l.quantity > available) {
            throw new Error(lang === 'th' ? `${p.name} มีสต๊อกไม่พอ (เหลือ ${p.stock || 0})` : `${p.name}: only ${p.stock || 0} left`);
          }
          const price = getReqPrice(p);
          return {
            productId: l.productId, productName: p.name, unit: p.unit || '',
            quantity: l.quantity, price, totalPrice: roundMoney(price * l.quantity),
          };
        });

        // ── คำนวณ ──
        const credit = roundMoney(retDetail.reduce((s, x) => s + x.totalPrice, 0));
        const taken = roundMoney(takeDetail.reduce((s, x) => s + x.totalPrice, 0));
        const adjustment = roundMoney(taken - credit);

        const delta = {};
        Object.entries(restock).forEach(([pid, q]) => { delta[pid] = (delta[pid] || 0) + q; });
        takeDetail.forEach(x => { delta[x.productId] = (delta[x.productId] || 0) - x.quantity; });
        Object.entries(delta).forEach(([pid, d]) => {
          const snap = snaps[pid];
          if (!snap?.exists() || d === 0) return; // สินค้าถูกลบไปแล้ว ข้ามการปรับสต๊อก
          tx.update(prodRef(pid), { stock: (snap.data().stock || 0) + d });
        });

        const returnedQty = { ...(r.returnedQty || {}) };
        const returnedStockQty = { ...(r.returnedStockQty || {}) };
        retDetail.forEach(x => {
          returnedQty[x.productId] = (returnedQty[x.productId] || 0) + x.quantity;
          if (condition === 'good') returnedStockQty[x.productId] = (returnedStockQty[x.productId] || 0) + x.quantity;
        });
        const exchangeOutQty = { ...(r.exchangeOutQty || {}) };
        const exchangeItems = [...(r.exchangeItems || [])];
        takeDetail.forEach(x => {
          exchangeOutQty[x.productId] = (exchangeOutQty[x.productId] || 0) + x.quantity;
          const same = exchangeItems.find(e => e.productId === x.productId && e.price === x.price);
          if (same) { same.quantity += x.quantity; same.totalPrice = roundMoney(same.price * same.quantity); }
          else exchangeItems.push({ ...x });
        });

        const entry = {
          atMs: Date.now(),
          by: userData?.name || 'Admin',
          type: takeDetail.length > 0 ? 'exchange' : 'return',
          condition, reason: (reason || '').trim(),
          returned: retDetail, taken: takeDetail,
          credit, takenTotal: taken, adjustment,
        };
        tx.update(reqRef, {
          returnedQty, returnedStockQty, exchangeOutQty, exchangeItems,
          returnAdjustment: roundMoney((r.returnAdjustment || 0) + adjustment),
          returnLog: [...(r.returnLog || []), entry],
          hasReturn: true,
          lastReturnAt: serverTimestamp(),
        });
      });

      setReturnOrder(null);
      setViewOrderDetails(null);
      showToast(lang === 'th'
        ? (newLines.length > 0 ? 'บันทึกการคืน/เปลี่ยนสินค้าเรียบร้อย' : 'บันทึกการคืนสินค้าเรียบร้อย')
        : 'Return saved', 'success');
      return true;
    } catch (e) { showToast(e.message, 'error'); return false; }
    finally { setProcessing(false); }
  };

  // ── Load app settings ──
  useEffect(() => {
    if (!db || !user || !fbFunctions.onSnapshot) return;
    const { onSnapshot } = fbFunctions;
    const unsub = onSnapshot(
      firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'settings', 'app'),
      (snap) => { if (snap.exists()) setAppSettings(snap.data()); }
    );
    return () => unsub();
  }, [db, user, fbFunctions]);

  // ── Load procurement settings (deadlines) — โหลดทุกปี ──
  useEffect(() => {
    if (!db || !user || !fbFunctions.onSnapshot) return;
    // ใช้ onSnapshot บน collection เพื่อได้ทุกปี
    import('firebase/firestore').then(({ collection: col, onSnapshot: snap }) => {
      const colRef = col(db, 'artifacts', APP_ID, 'public', 'data', 'procurementSettings');
      const unsub = snap(colRef, (snapshot) => {
        const all = {};
        snapshot.docs.forEach(d => { all[d.id] = d.data(); });
        setProcurementSettings(all);
      });
      return unsub;
    }).catch(() => {});
  }, [db, user]);

  // ── Load procurement plan ──
  useEffect(() => {
    if (!db || !user || !userData?.dept || !fbFunctions.onSnapshot) return;
    const { onSnapshot } = fbFunctions;
    const planDocId = `${userData.dept}_${currentYearKey}`;
    const unsub = onSnapshot(
      firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'procurementPlans', planDocId),
      (snap) => { if (snap.exists()) setProcurementPlan(snap.data()); else setProcurementPlan(null); }
    );
    return () => unsub();
  }, [db, user, userData?.dept, currentYearKey, fbFunctions]);

  const handleSaveProcurementSettings = async (updates) => {
    try {
      // เก็บแยกตาม yearKey ที่ส่งมา หรือใช้ currentYearKey ถ้าไม่ระบุ
      const yearKey = updates.yearKey || currentYearKey;
      const { yearKey: _, ...rest } = updates; // ลบ yearKey ออกก่อนบันทึก
      await setDoc(
        firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'procurementSettings', yearKey),
        { ...rest, yearKey, updatedAt: serverTimestamp() },
        { merge: true }
      );
      showToast(lang === 'th' ? `บันทึกการตั้งค่าปีงบ ${yearKey} สำเร็จ` : `Saved settings for ${yearKey}!`, 'success');
    } catch (e) { showToast(e.message, 'error'); }
  };

  const handleToggleCloseYear = async (yearKey, shouldClose = true) => {
    try {
      setProcessing(true);
      // บันทึก procurementSettings ว่าปีนี้ปิดหรือเปิดรอบแล้ว (ไม่ลบโควตาทิ้งเป็น 0 เพื่อคงประวัติและตัวเลขงบ)
      await setDoc(
        firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'procurementSettings', yearKey),
        {
          yearClosed: shouldClose,
          yearOverride: shouldClose ? 'closed' : 'open', // กดสวิตช์เอง = บังคับทันที ชนะเวลาที่ตั้งไว้ (กด "คืน auto" เพื่อกลับไปตามเวลา)
          closedAt: shouldClose ? serverTimestamp() : null,
          reopenedAt: !shouldClose ? serverTimestamp() : null,
          closedBy: userData?.name || 'Admin',
        },
        { merge: true }
      );
      showToast(
        lang === 'th'
          ? (shouldClose ? `ปิดรอบปี ${yearKey} เรียบร้อย` : `เปิดปีงบ ${yearKey} อีกครั้งเรียบร้อย`)
          : (shouldClose ? `Year ${yearKey} closed!` : `Year ${yearKey} reopened!`),
        'success'
      );
    } catch (e) { showToast(e.message, 'error'); }
    finally { setProcessing(false); }
  };

  const handleCloseYear = (yearKey) => handleToggleCloseYear(yearKey, true);

  const handleSetActiveFiscalYear = async (yearKey) => {
    try {
      const isAuto = yearKey === 'auto' || !yearKey;
      await setDoc(
        firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'settings', 'app'),
        { activeFiscalYear: isAuto ? '' : String(yearKey) },
        { merge: true }
      );
      showToast(
        lang === 'th'
          ? (isAuto ? `ตั้งค่าปีงบประมาณเป็น "อัตโนมัติตามวันที่" (ปัจจุบัน: ปี ${autoFiscalYear}) เรียบร้อย` : `กำหนดปีงบประมาณหลักของระบบเป็นปี ${yearKey} เรียบร้อย`)
          : (isAuto ? `Fiscal year set to Auto (Current: ${autoFiscalYear})` : `Active fiscal year set to ${yearKey}`),
        'success'
      );
    } catch (e) {
      showToast(e.message, 'error');
    }
  };

  const handleSaveSettings = async ({ sharedAdminEmail, paymentMethods }) => {
    try {
      const payload = {};
      if (sharedAdminEmail !== undefined) payload.sharedAdminEmail = sharedAdminEmail || '';
      if (paymentMethods !== undefined) payload.paymentMethods = paymentMethods;
      await setDoc(
        firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'settings', 'app'),
        payload,
        { merge: true }
      );
      showToast(lang === 'th' ? 'บันทึกการตั้งค่าสำเร็จ' : 'Settings saved!', 'success');
    } catch (e) { showToast(e.message, 'error'); }
  };
  const handleResubmit = async (orderId, editedItems) => {
    const order = requests.find(r => r.id === orderId);
    if (!order) return;
    // ใบนี้นับงบปีไหน = ดูจากวันที่ของใบ · ปิดรับใบเบิกแล้วต้องส่งใหม่ไม่ได้เหมือนกัน
    const orderDate = order.timestamp?.seconds ? new Date(order.timestamp.seconds * 1000) : new Date();
    const ctx = getBillBudgetContext({ date: orderDate, dept: order.dept, fsm: fiscalStartMonth, requests, procurementSettings, yearlyQuotas, departments, excludeId: order.id });
    if (!ctx.open) {
      showToast(
        lang === 'th' ? `ปีงบ ${ctx.yearKey} ปิดรับใบเบิก (ใบนี้ลงวันที่ในปีงบ ${ctx.yearKey}) — ปรับวันที่ของใบหรือเปิดปีงบก่อน` : `FY ${ctx.yearKey} is closed for requisitions.`,
        'error'
      );
      return;
    }
    setProcessing(true);
    try {
      // สต๊อกของใบเดิมถูกคืนไปแล้วตอนถูกปฏิเสธ (doRejectOrCancel) → ตรงนี้ตัดใหม่ตามจำนวนที่แก้
      // ตรวจให้ครบทุกรายการก่อน แล้วค่อยตัดทีเดียว
      const orderItems = [];
      for (const item of editedItems) {
        const p = products.find(prod => prod.id === item.productId);
        if (!p) continue;
        if (p.stock < item.quantity) throw new Error(`สินค้า ${item.productName} มีสต๊อกไม่พอ (เหลือ ${p.stock})`);
        orderItems.push({ ...item, totalPrice: item.price * item.quantity });
      }
      await applyStockChange([], orderItems);
      // คิดธง "เกินงบ" ใหม่จากจำนวนที่แก้แล้ว (เดิมค้างค่าเดิมจากตอนส่งครั้งแรก)
      // ไม่นับใบนี้ซ้ำ เพราะตอนนี้สถานะยังเป็น rejected จึงไม่อยู่ใน COMMITTED_STATUSES
      const newTotal = orderItems.reduce((s, i) => s + i.totalPrice, 0);
      const reOver = ctx.quota > 0 ? Math.max(0, (ctx.committed + newTotal) - ctx.quota) : 0;

      // อัพเดต order เดิมเป็น pending ใหม่
      await updateDoc(firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'requests', orderId), {
        status: 'pending',
        items: orderItems,
        totalItems: orderItems.reduce((s, i) => s + i.quantity, 0),
        totalPrice: newTotal,
        isOverBudget: reOver > 0,
        overBudgetAmount: reOver,
        rejectReason: null,
        rejectedBy: null,
        resubmittedAt: serverTimestamp(),
      });
      setViewOrderDetails(null);
      showToast(lang === 'th' ? 'ส่งใบเบิกใหม่สำเร็จ!' : 'Resubmitted!', 'success');
    } catch (e) { showToast(e.message, 'error'); }
    finally { setProcessing(false); }
  };

  // ── Admin แก้ชื่อ/แผนก user ──
  const handleEditUser = async (docId, { dept, targetUserId, uid: userUid, role, permissions }) => {
    setProcessing(true);
    try {
      const { deleteDoc: dd } = await import('firebase/firestore');

      // หา document จริง — ลอง docId ก่อน ถ้าไม่เจอลอง uid จริง
      let srcRef = firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'users', docId);
      let srcSnap = await getDoc(srcRef);
      if (!srcSnap.exists() && userUid && userUid !== docId) {
        srcRef = firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'users', userUid);
        srcSnap = await getDoc(srcRef);
      }
      if (!srcSnap.exists()) { showToast(lang === 'th' ? 'ไม่พบข้อมูลผู้ใช้' : 'User not found', 'error'); return; }

      const oldData = srcSnap.data();

      // เปลี่ยนสิทธิ์ได้เฉพาะ Super Admin
      let roleUpdate = {};
      if (role !== undefined && isSuperAdmin(userData)) {
        const nextRole = [ROLES.ADMIN, ROLES.SUPER].includes(role) ? role : ROLES.USER;
        // กันระบบไม่มี Super Admin เหลือ (เช่นลดสิทธิ์ตัวเองทั้งที่เป็นคนสุดท้าย)
        if (oldData.role === ROLES.SUPER && nextRole !== ROLES.SUPER) {
          const otherSupers = allUsers.filter(u => u.role === ROLES.SUPER && u.id !== srcRef.id);
          if (otherSupers.length === 0) {
            showToast(lang === 'th' ? 'ต้องมี Super Admin อย่างน้อย 1 คน' : 'At least one Super Admin is required', 'error');
            return;
          }
        }
        roleUpdate = { role: nextRole, permissions: nextRole === ROLES.ADMIN ? (permissions || []) : [] };
      }

      if (targetUserId) {
        // ดึงชื่อจาก preset ที่เลือก
        const tgtRef = firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'users', targetUserId);
        const tgtSnap = await getDoc(tgtRef);
        if (!tgtSnap.exists()) throw new Error('ไม่พบข้อมูล preset');
        const tgtData = tgtSnap.data();

        // สร้าง preset ชื่อเดิมคืน (เผื่อมีคนต้องการ login ด้วยชื่อนั้นในอนาคต)
        const oldPresetId = 'preset_' + Date.now() + '_restored';
        await setDoc(firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'users', oldPresetId), {
          uid: oldPresetId,
          name: oldData.name,
          dept: oldData.dept,
          createdAt: serverTimestamp(),
          isPreset: true,
          restoredFrom: srcRef.id,
        });

        // อัพเดท user ที่ login → ชื่อใหม่ + แผนกใหม่
        await updateDoc(srcRef, { name: tgtData.name, dept, ...roleUpdate });
        // ลบ preset เก่า
        await dd(tgtRef);
      } else {
        // แค่เปลี่ยนแผนก
        await updateDoc(srcRef, { dept, ...roleUpdate });
      }

      showToast(lang === 'th' ? 'แก้ไขข้อมูลสำเร็จ' : 'Updated!', 'success');
      setEditUserModal({ open: false, user: null });
    } catch (e) { showToast(e.message, 'error'); }
    finally { setProcessing(false); }
  };

  const handleAddGmail = async (docId, gmail) => {
    setProcessing(true);
    try {
      const targetRef = firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'users', docId);
      const snap = await getDoc(targetRef);
      if (!snap.exists()) { showToast(lang === 'th' ? 'ไม่พบข้อมูลผู้ใช้' : 'User not found', 'error'); return; }
      if (snap.data().email) { showToast(lang === 'th' ? 'ผู้ใช้มี Gmail อยู่แล้ว' : 'Gmail already set', 'error'); return; }
      await updateDoc(targetRef, { email: gmail });
      showToast(lang === 'th' ? `บันทึก Gmail สำเร็จ!` : 'Gmail saved!', 'success');
      setAddGmailModal({ open: false, user: null });
    } catch (e) { showToast(e.message, 'error'); }
    finally { setProcessing(false); }
  };
  const getNextProductCode = async () => {
    try {
      const counterRef = firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'meta', 'productCounter');
      const counterDoc = await getDoc(counterRef);
      const current = counterDoc.exists() ? (counterDoc.data().count || 0) : 0;
      const next = current + 1;
      await setDoc(counterRef, { count: next });
      return `PRD-${String(next).padStart(3, '0')}`;
    } catch { return `PRD-${Date.now().toString().slice(-4)}`; }
  };

  // ด่านสุดท้ายก่อนเขียนสินค้าลง Firestore — เกิน 1MB คือเขียนไม่ผ่านทั้งเอกสาร
  // เช็คเองก่อนเพื่อบอกผู้ใช้ได้ว่าต้องลดอะไร แทนที่จะปล่อยให้ Firestore โยน error ดิบ ๆ ออกมา
  const assertDocFits = (payload, what = 'สินค้า') => {
    const kb = estimateDocKB(payload);
    if (kb > FIRESTORE_DOC_LIMIT_KB * 0.92) {
      throw new Error(
        lang === 'th'
          ? `ข้อมูล${what}ใหญ่เกินไป (${kb}KB จากลิมิต ${FIRESTORE_DOC_LIMIT_KB}KB) — ลบรูปออกบางรูป หรือย่อรายละเอียดสินค้าให้สั้นลง`
          : `Document too large (${kb}KB of ${FIRESTORE_DOC_LIMIT_KB}KB). Remove images or shorten the description.`
      );
    }
    return kb;
  };

  const handleSaveProduct = async (e, images = []) => {
    e.preventDefault();
    if (processing) return; // กันกดซ้ำ
    setProcessing(true);
    const fd = new FormData(e.target);
    try {
      const priceReq  = parseFloat(fd.get('priceRequisition')) || 0;
      const priceSaleRaw = fd.get('priceSale');
      const priceSale = (priceSaleRaw === null || priceSaleRaw === '') ? priceReq : (parseFloat(priceSaleRaw) || 0);
      const price = priceReq; // เก็บ price (legacy/cost) = ราคาเบิก เพื่อ backward-compat
      const stock = parseInt(fd.get('stock')) || 0;

      // ── โหมดแก้ไข: อัปเดตข้อมูลสินค้าเดิม ──
      if (editProduct) {
        const updates = {
          name: fd.get('name'), price, priceRequisition: priceReq, priceSale, unit: fd.get('unit'),
          description: fd.get('description') || '',
          updatedAt: serverTimestamp(),
        };
        // จำนวนสต็อก — แก้จากหน้านี้ไม่ได้ ต้องผ่าน "เพิ่มจำนวน" (AddStockModal) เท่านั้น
        // เพื่อให้ totalReceived (ของจริงที่สั่งมาลง) ตรงกับสต็อกในระบบเสมอ
        // รูป: เก็บไว้ที่ images[] ที่เดียว — เดิมสำเนา images[0] ลง imageUrl ด้วย
        // ทำให้รูปปกถูกเก็บซ้ำ 2 ชุดในทุกเอกสารสินค้า เปลืองโควตาฟรีโดยไม่ได้อะไรเพิ่ม
        // แก้สินค้าเก่าครั้งใดก็ล้างสำเนาเดิมทิ้งไปด้วยเลย
        updates.images = images;
        updates.imageUrl = '';
        assertDocFits({ ...editProduct, ...updates });
        await updateDoc(firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'products', editProduct.id), updates);

        // ถ้าเป็นสินค้าปีเก่า (งบ admin) และแก้ราคาเบิก → sync unitValue/lineValue ใน batch
        if (editProduct.adminBatchId && priceReq !== (editProduct.priceRequisition ?? editProduct.price)) {
          const batchRef = firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'adminBatches', editProduct.adminBatchId);
          const bSnap = await getDoc(batchRef);
          if (bSnap.exists()) {
            const b = bSnap.data();
            const items = (b.items || []).map(it =>
              it.productId === editProduct.id
                ? { ...it, unitValue: price, lineValue: (it.qty || 0) * price }
                : it
            );
            await updateDoc(batchRef, { items });
          }
        }
        showToast(lang === 'th' ? 'แก้ไขสินค้าสำเร็จ' : 'Product updated', 'success');
        setModalOpen(false);
        setEditProduct(null);
        return;
      }

      const productCode = await getNextProductCode();
      const thisBE = new Date().getFullYear() + 543;
      const budgetYear = String(fd.get('budgetYear') || thisBE);
      const isLegacy = Number(budgetYear) < thisBE; // ปีเก่า = งบ admin

      // สร้างสินค้า (ผลิตครั้งเดียว — stock ตั้งตอนนี้ ไม่มีการเติมภายหลัง)
      const productPayload = {
        productCode, name: fd.get('name'), price, priceRequisition: priceReq, priceSale,
        unit: fd.get('unit'), images: images.length > 0 ? images : [], // รูปเก็บที่เดียว ไม่สำเนาลง imageUrl ซ้ำ
        description: fd.get('description') || '',
        stock,
        initialStock: stock,   // จำนวนล็อตแรกที่กรอกตอนสร้าง — ไม่เปลี่ยนอีก
        totalReceived: stock,  // ยอดรับเข้าสะสม = ล็อตแรก + ทุกครั้งที่กด "เพิ่มจำนวน"
        productYear: budgetYear, updatedAt: serverTimestamp(),
      };
      assertDocFits(productPayload);

      if (isLegacy) {
        // ── ปีเก่า: ตั้งเป็นงบ admin แยกตามปี ──
        const unitValue = price; // ตีมูลค่า/หน่วย = ราคาที่กรอก
        const lineValue = unitValue * stock;
        const batchRef = await addDoc(
          collection(db, 'artifacts', APP_ID, 'public', 'data', 'adminBatches'),
          {
            name: `${fd.get('name')} (${budgetYear})`,
            batchYear: budgetYear,
            initialValue: lineValue,
            remainingValue: lineValue,
            items: [{ productId: '__pending__', productName: fd.get('name'), qty: stock, unitValue, lineValue }],
            status: 'active',
            createdAt: serverTimestamp(),
            createdBy: userData?.name || 'Admin',
          }
        );
        const prodRef = await addDoc(collection(db, 'artifacts', APP_ID, 'public', 'data', 'products'), {
          ...productPayload,
          adminBatchId: batchRef.id,
          adminBatchYear: budgetYear,
        });
        // อัปเดต item ใน batch ให้ชี้ productId จริง
        await updateDoc(
          firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'adminBatches', batchRef.id),
          { items: [{ productId: prodRef.id, productName: fd.get('name'), qty: stock, unitValue, lineValue }] }
        );
        showToast(
          lang === 'th'
            ? `เพิ่มสินค้า + ตั้งงบ admin ปี ${budgetYear} ฿${lineValue.toLocaleString()}`
            : `Item added · admin budget ${budgetYear} ฿${lineValue.toLocaleString()}`,
          'success'
        );
        setModalOpen(false);
        setEditProduct(null);
        return;
      }

      // ── ปีปัจจุบัน: flow เดิม (งบ PR) ──
      await addDoc(collection(db, 'artifacts', APP_ID, 'public', 'data', 'products'), productPayload);

      const budgetDeadline = procurementSettings?.[currentYearKey]?.budgetDeadline;
      const isPastDeadline = budgetDeadline ? new Date() > new Date(budgetDeadline) : false;

      if (stock > 0 && price > 0 && isPastDeadline) {
        const addedValue = stock * price;
        const prQuotaId  = `pr_${currentYearKey}`;
        const prQuotaRef = firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'yearlyQuotas', prQuotaId);
        const prSnap     = await getDoc(prQuotaRef);
        const currentQuota = prSnap.exists() ? (prSnap.data().quota || 0) : 0;
        const newQuota = currentQuota + addedValue;
        await setDoc(prQuotaRef, {
          deptId: 'pr',
          deptName: departments['pr']?.name || 'PR',
          quota: newQuota,
          yearKey: currentYearKey,
          updatedAt: serverTimestamp(),
          updatedBy: userData?.name || 'Admin',
        }, { merge: true });
        await addDoc(collection(db, 'artifacts', APP_ID, 'public', 'data', 'budgetHistory'), {
          deptId: 'pr',
          deptName: departments['pr']?.name || 'PR',
          quota: newQuota,
          yearKey: currentYearKey,
          action: 'STOCK_IN',
          note: `รับสินค้า: ${fd.get('name')} ${stock} ${fd.get('unit')} × ฿${price.toLocaleString()} = ฿${addedValue.toLocaleString()}`,
          savedAt: serverTimestamp(),
          savedBy: userData?.name || 'Admin',
        });
        showToast(
          lang === 'th'
            ? `เพิ่มพัสดุสำเร็จ! งบ PR เพิ่ม ฿${addedValue.toLocaleString()}`
            : `Item added! PR budget +฿${addedValue.toLocaleString()}`,
          'success'
        );
      } else {
        showToast(
          (stock > 0 && price > 0 && !isPastDeadline)
            ? (lang === 'th' ? 'เพิ่มพัสดุสำเร็จ! (งบ PR จะคำนวณหลัง deadline)' : 'Item added! (budget after deadline)')
            : (lang === 'th' ? 'เพิ่มพัสดุสำเร็จ!' : 'Item added!'),
          'success'
        );
      }

      setModalOpen(false);
      setEditProduct(null);
    } catch (err) { showToast(err.message, 'error'); }
    finally { setProcessing(false); }
  };

  const handleDeleteProduct = async (p) => {
    const ok = await showConfirm(lang === 'th' ? 'นำสินค้าออกจากคลัง' : 'Archive Product', lang === 'th' ? `ยืนยันนำ "${p.name}" ออกจากคลัง?` : `Archive "${p.name}"?`, 'danger');
    if (!ok) return;
    try {
      await setDoc(firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'archivedProducts', p.id), { ...p, archivedAt: serverTimestamp(), archivedBy: userData?.name || 'Admin' });
      await deleteDoc(firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'products', p.id));
      showToast(lang === 'th' ? 'ย้ายสินค้าไปยัง Archive แล้ว' : 'Product archived!', 'success');
    } catch (e) { showToast(e.message, 'error'); }
  };

  // เปิด/ปิดเบิกสินค้า (active) — ปิดแล้วผู้เบิกไม่เห็น
  const handleToggleProductActive = async (p) => {
    const next = p.active === false ? true : false;
    try {
      await updateDoc(firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'products', p.id), { active: next });
      showToast(
        next ? (lang === 'th' ? `เปิดให้เบิก "${p.name}"` : 'Product enabled')
             : (lang === 'th' ? `ปิดเบิก "${p.name}" (ผู้เบิกจะไม่เห็น)` : 'Product hidden'),
        next ? 'success' : 'info'
      );
    } catch (e) { showToast(e.message, 'error'); }
  };

  // เพิ่มสต็อก (ผลิตซ้ำ) + toggle ว่าจะเพิ่มงบไหม
  // ── บันทึกการเคลื่อนไหวสต๊อกที่ไม่ได้มาจากใบเบิก/การขาย (รับเข้า · ปรับด้วยมือ) ──
  // เก็บใน budgetHistory ที่มีอยู่แล้ว + แนบ productId/qty ให้รายงานบัญชีเดินสินค้าดึงไปใช้ได้ตรงๆ
  // เดิมการเติมสต๊อกจะถูกบันทึกเฉพาะตอนติ๊ก "เพิ่มงบ" ส่วนการแก้ stock ด้วยมือไม่บันทึกเลย
  // ทำให้ไล่ย้อนไม่ได้ว่าของเข้ามาตอนไหน
  const logStockMovement = async ({ action, product, qty, note }) => {
    try {
      await addDoc(collection(db, 'artifacts', APP_ID, 'public', 'data', 'budgetHistory'), {
        action, productId: product.id, productName: product.name, qty,
        note: note || '', yearKey: currentYearKey,
        savedAt: serverTimestamp(), savedBy: userData?.name || 'Admin',
      });
    } catch (e) {
      console.warn('บันทึกประวัติสต๊อกไม่สำเร็จ (ไม่กระทบตัวสต๊อก):', e?.message || e);
    }
  };

  const handleAddStock = async ({ product, addQty, addBudget }) => {
    const qty = Number(addQty) || 0;
    if (qty <= 0) return;
    try {
      const newStock = (product.stock || 0) + qty;
      // ยอดรับเข้าสะสม — ของเก่ายังไม่มีฟิลด์นี้ ถือว่าที่รับเข้าเดิม = สต็อกปัจจุบัน
      const prevReceived = product.totalReceived ?? product.initialStock ?? product.stock ?? 0;
      await updateDoc(firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'products', product.id), {
        stock: newStock,
        totalReceived: prevReceived + qty,
        updatedAt: serverTimestamp(),
      });

      // ถ้าสินค้าผูกงบ admin (ปีเก่า) → อัปเดต qty/lineValue ใน batch ให้งบ admin เพิ่มตาม
      if (product.adminBatchId) {
        const batchRef = firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'adminBatches', product.adminBatchId);
        const bSnap = await getDoc(batchRef);
        if (bSnap.exists()) {
          const b = bSnap.data();
          const items = (b.items || []).map(it =>
            it.productId === product.id
              ? { ...it, qty: (it.qty || 0) + qty, lineValue: ((it.qty || 0) + qty) * (it.unitValue ?? (product.priceRequisition ?? product.price)) }
              : it
          );
          const updates = { items };
          if (addBudget) updates.initialValue = (b.initialValue || 0) + qty * (product.priceRequisition ?? product.price ?? 0);
          await updateDoc(batchRef, updates);
        }
      }

      // ถ้าเลือกเพิ่มงบ + เป็นสินค้าปีปัจจุบัน (งบ PR) → เพิ่มงบ PR
      const thisBE = new Date().getFullYear() + 543;
      const isCurrent = String(product.productYear || thisBE) === String(thisBE);
      let loggedWithBudget = false;
      if (addBudget && isCurrent && (product.priceRequisition ?? product.price ?? 0) > 0) {
        const addedValue = qty * (product.priceRequisition ?? product.price ?? 0);
        const prQuotaRef = firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'yearlyQuotas', `pr_${currentYearKey}`);
        const prSnap = await getDoc(prQuotaRef);
        const newQuota = (prSnap.exists() ? (prSnap.data().quota || 0) : 0) + addedValue;
        await setDoc(prQuotaRef, { deptId: 'pr', deptName: departments['pr']?.name || 'PR', quota: newQuota, yearKey: currentYearKey, updatedAt: serverTimestamp(), updatedBy: userData?.name || 'Admin' }, { merge: true });
        await addDoc(collection(db, 'artifacts', APP_ID, 'public', 'data', 'budgetHistory'), {
          deptId: 'pr', deptName: departments['pr']?.name || 'PR', quota: newQuota, yearKey: currentYearKey,
          action: 'STOCK_IN',
          productId: product.id, productName: product.name, qty, // ← ให้รายงานบัญชีเดินสินค้าอ่านได้
          note: `เพิ่มสต็อก: ${product.name} +${qty} × ฿${(product.priceRequisition ?? product.price ?? 0).toLocaleString()} = ฿${addedValue.toLocaleString()}`,
          savedAt: serverTimestamp(), savedBy: userData?.name || 'Admin',
        });
        loggedWithBudget = true;
      }

      // เติมสต๊อกแบบใช้งบเดิม — เดิมไม่บันทึกอะไรเลย ตอนนี้บันทึกทุกครั้ง
      if (!loggedWithBudget) {
        await logStockMovement({
          action: 'STOCK_IN_NOBUDGET', product, qty,
          note: `เพิ่มสต็อก: ${product.name} +${qty} (ใช้งบเดิม)`,
        });
      }

      showToast(
        addBudget
          ? (lang === 'th' ? `เพิ่มสต็อก +${qty} และเพิ่มงบแล้ว` : `Stock +${qty}, budget added`)
          : (lang === 'th' ? `เพิ่มสต็อก +${qty} (ใช้งบเดิม)` : `Stock +${qty}`),
        'success'
      );
      setAddStockProduct(null);
    } catch (e) { showToast(e.message, 'error'); }
  };

  // ============================================
  // POS / Cart handlers
  // ============================================
  const openPosModal = (product) => {
    const currentQtyInCart = cart[product.id] || 0;
    setPosItemModal({ isOpen: true, product, qty: currentQtyInCart > 0 ? currentQtyInCart : 1 });
  };
  const closePosModal = () => setPosItemModal({ isOpen: false, product: null, qty: 1 });

  const confirmPosModal = () => {
    const p = posItemModal.product; const qty = posItemModal.qty;
    setCart(prev => ({ ...prev, [p.id]: qty }));
    setIsCartOpen(true); closePosModal();
  };

  const updateCartQty = (productId, delta) => {
    const product = products.find(p => p.id === productId);
    if (!product) return;
    setCart(prev => {
      let newQty = (prev[productId] || 0) + delta;
      if (newQty < 0) newQty = 0;
      if (newQty > product.stock) newQty = product.stock;
      const newCart = { ...prev };
      if (newQty === 0) delete newCart[productId]; else newCart[productId] = newQty;
      return newCart;
    });
  };

  const removeCartItem = (productId) => setCart(prev => { const n = { ...prev }; delete n[productId]; return n; });

  // ── Submit ใบเบิก (self / proxy) ──
  const submitCartToAdmin = async (projectName = '', category = '', buyerName = '', requestDate = '', requesterName = '', requesterDept = '', note = '') => {
    if (Object.keys(cart).length === 0) return;

    // ใบนี้นับงบปีไหน = ดูจากวันที่ที่เลือกในฟอร์ม (ไม่ใช่ปีหลักของระบบ)
    // hard block: ปีงบของวันที่นั้นปิดรอบ หรือสวิตช์ "เปิดเบิก" ปิด → เบิกไม่ได้ (ปีที่ไม่เคยตั้งค่าอะไร ถือว่าเบิกได้)
    const billDate = requestDate ? new Date(requestDate + 'T00:00:00') : new Date();
    const billYear = String(getFiscalYear(billDate, fiscalStartMonth));
    if (!isRequisitionOpen(procurementSettings?.[billYear])) {
      showToast(
        lang === 'th'
          ? `ปีงบ ${billYear} ปิดรับใบเบิก (ใบนี้ลงวันที่ในปีงบ ${billYear}) — เลือกวันที่อื่นหรือให้แอดมินเปิดปีงบก่อน`
          : `Requisitions are closed for FY ${billYear}.`,
        'error'
      );
      return;
    }

    setProcessing(true);
    try {
      // รอบที่ 1: ตรวจสต๊อกให้ครบทุกรายการก่อน ยังไม่เขียนอะไร
      const orderItems = [];
      const batchDeducted = {}; // {batchId: มูลค่าที่ตัดในรอบนี้} — กันคิดซ้ำเมื่อเบิกหลายชิ้นจากเซ็ตเดียว
      for (const productId of Object.keys(cart)) {
        const p = products.find(prod => prod.id === productId);
        const qty = cart[productId];
        if (!p) continue;
        if (p.stock < qty) throw new Error(`สินค้า ${p.name} มีสต๊อกไม่พอ (เหลือ ${p.stock})`);

        // ── ตรวจ batch admin (เบิก = ตัดทั้งงบหน่วย + งบ admin) ──
        // งบ admin เป็น derived จากสต๊อก การตัดสต๊อกข้างล่างลดงบ admin อัตโนมัติ
        const batch = findProductBatch(adminBatches, p);
        const batchTrace = batch ? { adminBatchId: batch.id, adminBatchYear: batch.batchYear } : {};

        const reqPrice = getReqPrice(p);
        orderItems.push({
          productId: p.id, productName: p.name, quantity: qty,
          // ไม่ฝังรูปลงในใบเบิก — เดิมสำเนารูปปก (base64 ~100KB) ลงทุกบรรทัดของทุกใบ
          // ใบเบิก 100 ใบ × 3 รายการ = สำเนารูป 300 ชุด ทั้งที่ดึงจาก products ด้วย productId ได้อยู่แล้ว
          price: reqPrice, totalPrice: reqPrice * qty,
          ...batchTrace,
        });
        if (batch) {
          const batchItem = (batch.items || []).find(it => it.productId === p.id);
          const unitValue = batchItem?.unitValue ?? reqPrice;
          batchDeducted[batch.id] = (batchDeducted[batch.id] || 0) + unitValue * qty;
        }
      }

      // รอบที่ 2: ตัดสต๊อก + กันของไว้ (ใช้ฟังก์ชันกลางตัวเดียวกับทุก flow)
      await applyStockChange([], orderItems);

      // เซ็ตไหนของหมดแล้ว → mark depleted
      for (const [batchId, deducted] of Object.entries(batchDeducted)) {
        const batch = adminBatches.find(b => b.id === batchId);
        if (batch && getBatchRemainingValue(batch, products) - deducted <= 0) {
          await updateDoc(
            firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'adminBatches', batchId),
            { status: 'depleted', depletedAt: serverTimestamp() }
          );
        }
      }
      // ชื่อ/แผนกยึดตามที่กรอกในฟอร์มตรวจสอบเสมอ — ผู้เบิกแก้ไขได้ก่อนส่งจริง
      const baseRequester = proxyUser || {
        dept: userData.dept,
        name: userData.name || user.email.split('@')[0],
        email: user.email,
        uid: user.uid,
      };
      const requester = {
        ...baseRequester,
        name: requesterName || baseRequester.name,
        dept: requesterDept || baseRequester.dept,
      };

      // ── เช็คงบเกินก่อน addDoc ──
      // นับใบที่ผูกพันงบแล้ว (รอ+อนุมัติ+จ่าย) ของ "ปีงบตามวันที่ของใบนี้" เท่านั้น
      // (เดิมใช้ปีหลักของระบบ ใบที่ลงวันที่ปีอื่นจึงถูกเทียบกับงบผิดปี)
      const billCtx = getBillBudgetContext({ date: billDate, dept: requester.dept, fsm: fiscalStartMonth, requests, procurementSettings, yearlyQuotas, departments });
      const deptQ = billCtx.quota;
      const deptSpentSoFar = billCtx.committed;
      const overAmt = deptQ > 0 ? Math.max(0, (deptSpentSoFar + cartTotalAmount) - deptQ) : 0;
      const isOverBudget = overAmt > 0;

      // วันที่เบิกใช้ตามที่ user เลือกในฟอร์มเสมอ (ไม่ auto ตามเวลาส่งจริงอีกต่อไป)
      const requestTimestamp = requestDate
        ? Timestamp.fromDate(new Date(requestDate + 'T00:00:00'))
        : serverTimestamp(); // fallback กันพลาด เผื่อฟอร์มไม่ส่งวันที่มา

      await addDoc(collection(db, 'artifacts', APP_ID, 'public', 'data', 'requests'), {
        items: orderItems, totalItems: cartItemCount, totalPrice: cartTotalAmount,
        dept: requester.dept,
        requesterName: requester.name,
        requesterEmail: requester.email || '',
        requesterId: requester.uid || user.uid,
        orderedByAdmin: proxyUser ? (userData.name || user.email) : null,
        projectName: projectName || '',
        category: category || '',
        note: note || '',
        status: 'pending',
        isOverBudget,
        overBudgetAmount: isOverBudget ? overAmt : 0,
        timestamp: requestTimestamp,
        submittedAt: serverTimestamp(), // เก็บเวลาส่งจริงแยกไว้เผื่อ audit ย้อนหลัง
      });
      const sharedAdminEmail = appSettings?.sharedAdminEmail;

      // ส่งเมลกลางเท่านั้น ถ้าไม่มีเมลกลางถึงจะ fallback ส่งรายคน
      const adminUsers = allUsers.filter(u => hasPermission(u, 'orders') && u.email);
      const emailTargets = sharedAdminEmail
        ? [{ email: sharedAdminEmail, name: 'Admin' }]
        : (adminUsers.length > 0 ? adminUsers : [{ email: user.email, name: 'Admin' }]);

      // หมายเหตุงบเกินในอีเมล — ใช้เลขชุดเดียวกับที่บันทึกลงใบเบิก (เดิมคำนวณซ้ำได้คนละเลข)
      const overBudgetNote = isOverBudget
        ? `\n⚠️ ใบเบิกนี้เกินงบประมาณ ${overAmt.toLocaleString()} บาท (งบคงเหลือ: ${Math.max(0, deptQ - deptSpentSoFar).toLocaleString()} บาท)`
        : '';

      for (const admin of emailTargets) {
        if (!admin.email) continue;
        await sendEmail(EMAILJS_TEMPLATE_ADMIN, {
          to_email: admin.email, to_name: admin.name || 'Admin',
          requester_name: requester.name,
          dept_name: departments[requester.dept]?.name || requester.dept,
          items_list: orderItems.map(i => `${i.productName} ×${i.quantity}`).join('\n') + overBudgetNote,
          items_rows: buildItemsRows(orderItems),
          total_qty: orderItems.reduce((s, i) => s + (i.quantity || 0), 0).toString(),
          total_price: cartTotalAmount.toLocaleString(),
          request_date: new Date().toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' }),
          app_url: window.location.href,
        });
      }
      setCart({}); setShowSummaryModal(false); setIsCartOpen(false); setActiveTab('requests');
      setProxyUser(null);
      showToast(lang === 'th' ? 'ส่งใบเบิกพัสดุสำเร็จ! รอการอนุมัติ' : 'Requisition submitted!', 'success');
    } catch (e) { showToast(e.message, 'error'); }
    finally { setProcessing(false); }
  };

   // ── handler กลางสำหรับ CartSummaryModal onSubmit ──
  const handleSummarySubmit = async ({ projectName, category, buyerName, requestDate, requesterName, requesterDept, note, discountPercent }) => {
    if (requestMode === 'sale') {
      // sale — ตัด stock + บันทึก sale collection
      setProcessing(true);
      try {
        const items = Object.entries(cart).map(([id, qty]) => {
          const p = products.find(p => p.id === id);
          // ราคายืดหยุ่น: ถ้าแก้ราคาตอนขาย ใช้ราคานั้น ไม่งั้นใช้ราคาขายตั้งต้น
          const sp = (customSalePrices[id] != null && customSalePrices[id] !== '')
            ? Number(customSalePrices[id])
            : getSalePrice(p);
          return { productId: id, productName: p.name, quantity: qty, price: sp, totalPrice: sp * qty, unit: p.unit };
        });
        const saleSubTotal = items.reduce((s, i) => s + i.totalPrice, 0);
        // ส่วนลดทั้งใบ (0 หรือ 10%) — ปัดเป็นทศนิยม 2 ตำแหน่ง
        const pct = Number(discountPercent) || 0;
        const saleDiscount = pct > 0 ? Math.round(saleSubTotal * pct) / 100 : 0;
        const saleTotal = saleSubTotal - saleDiscount;
        const catLabel = CATEGORIES_MAP[category] || '';
        const saleNote = [catLabel, projectName].filter(Boolean).join(' — ');
        await handleSaveSale({
          buyerName,
          items,
          totalAmount: saleTotal,
          subTotal: saleSubTotal,
          discountPercent: pct,
          discountAmount: saleDiscount,
          totalQty: cartItemCount,
          note: saleNote,
          category,
          soldBy: userData?.name || user?.email || 'Admin',
        });
        setCart({}); setCustomSalePrices({}); setShowSummaryModal(false); setIsCartOpen(false);
      } catch (e) { showToast(e.message, 'error'); }
      finally { setProcessing(false); }
    } else {
      // self / proxy — submit ใบเบิก พร้อมวันที่/ชื่อ/แผนกที่กรอกในฟอร์มตรวจสอบ
      await submitCartToAdmin(projectName, category, buyerName, requestDate, requesterName, requesterDept, note);
    }
  };

  // ============================================
  // Admin handlers
  // ============================================
  const handleCreateUser = async (e) => {
    e.preventDefault(); setProcessing(true);
    const fd = new FormData(e.target);
    const name = fd.get('name')?.trim();
    const dept = fd.get('dept');
    const gmail = fd.get('gmail')?.trim().toLowerCase() || '';
    if (!name || !dept) { showToast(lang === 'th' ? 'กรุณากรอกชื่อและเลือกแผนก' : 'Please enter name and dept', 'error'); setProcessing(false); return; }
    try {
      const docId = 'preset_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
      const newUserData = { uid: docId, name, dept, createdAt: serverTimestamp(), isPreset: true };
      if (gmail) newUserData.email = gmail;
      await setDoc(firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'users', docId), newUserData);
      showToast(lang === 'th' ? `เพิ่ม ${name} สำเร็จ!` : `Added ${name}!`, 'success');
      setNewUserModalOpen(false); e.target.reset();
    } catch (err) { showToast(err.message, 'error'); }
    finally { setProcessing(false); }
  };

  const handleDeleteUser = async (docId, name) => {
    if (!docId) { showToast('ไม่พบข้อมูลผู้ใช้', 'error'); return; }
    const targetUser = allUsers.find(u => u.id === docId);
    if (targetUser?.uid === user?.uid) {
      showToast(lang === 'th' ? 'ไม่สามารถลบบัญชีตัวเองได้' : 'Cannot delete your own account', 'error'); return;
    }
    const ok = await showConfirm(
      lang === 'th' ? 'ลบพนักงานออกจากระบบ' : 'Remove Staff',
      lang === 'th' ? `ยืนยันลบ "${name}" ออกจากระบบ?` : `Remove "${name}" from the system?`,
      'danger'
    );
    if (!ok) return;
    try {
      const { deleteDoc: dd } = await import('firebase/firestore');
      await dd(firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'users', docId));
      showToast(lang === 'th' ? 'ลบบัญชีสำเร็จ' : 'Account deleted!', 'success');
    } catch (err) { showToast(err.message, 'error'); }
  };

  const handleUpdateYearlyQuota = async (deptId, quota, yearKey) => {
    try {
      const quotaNum = Number(quota);
      const docId = `${deptId}_${yearKey}`;
      const deptName = departments[deptId]?.name || deptId;
      await setDoc(firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'yearlyQuotas', docId),
        { deptId, deptName, quota: quotaNum, yearKey, updatedAt: serverTimestamp(), updatedBy: userData?.name || 'Admin' }, { merge: true });
      await addDoc(collection(db, 'artifacts', APP_ID, 'public', 'data', 'budgetHistory'), { deptId, deptName, quota: quotaNum, yearKey, action: 'SET_QUOTA', savedAt: serverTimestamp(), savedBy: userData?.name || 'Admin' });
      showToast(lang === 'th' ? `บันทึกงบปี ${yearKey} ของ${deptName}สำเร็จ!` : `Yearly quota saved for ${deptName}!`, 'success');
    } catch (e) { showToast(e.message, 'error'); }
  };

  const handleSaveDept = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const name = fd.get('name')?.trim();
    const deptId = editDept ? editDept.id : fd.get('id')?.trim().toLowerCase().replace(/\s+/g, '_');
    if (!name || !deptId) return;
    try {
      await setDoc(firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'departments', deptId), { name }, { merge: true });
      showToast(lang === 'th' ? `บันทึกแผนก "${name}" สำเร็จ` : `Saved!`, 'success');
      setDeptModalOpen(false); setEditDept(null);
    } catch (e) { showToast(e.message, 'error'); }
  };

  const handleDeleteDept = async (deptId, deptName) => {
    const usersInDept = allUsers.filter(u => u.dept === deptId).length;
    if (usersInDept > 0) { showToast(lang === 'th' ? `มีผู้ใช้งาน ${usersInDept} คนในแผนกนี้ ลบไม่ได้` : `${usersInDept} users in dept`, 'error'); return; }
    const ok = await showConfirm(lang === 'th' ? `ลบแผนก "${deptName}"` : `Delete "${deptName}"`, lang === 'th' ? 'ลบถาวร ไม่สามารถกู้คืนได้' : 'This cannot be undone.', 'danger');
    if (!ok) return;
    try { await updateDoc(firestoreDoc(db, 'artifacts', APP_ID, 'public', 'data', 'departments', deptId), { deleted: true }); showToast(lang === 'th' ? 'ลบแผนกแล้ว' : 'Deleted!', 'success'); }
    catch (e) { showToast(e.message, 'error'); }
  };

  const getTabTitle = () => {
    if (activeTab === 'dashboard') return canReports ? t.controlCenter : t.overview;
    if (activeTab === 'mybudget') return lang === 'th' ? 'งบประมาณและการเบิกของฉัน' : 'My Budget & Requisitions';
    if (activeTab === 'catalog') return t.requestForm;
    if (activeTab === 'inventory') return t.manageInventory;
    if (activeTab === 'requests') return canOrders ? t.approveOrders : t.myHistory;
    if (activeTab === 'myrequests') return t.myHistory;
    if (activeTab === 'historyreport') return lang === 'th' ? 'รายงานประวัติทั้งหมด' : 'History Report';
    if (activeTab === 'settings') return t.systemSettings;
    if (activeTab === 'procurementplan') return lang === 'th' ? 'แผนการเบิกของที่ระลึกประจำปี' : 'Annual Procurement Plan';
    return '';
  };

  // ============================================
  // Loading / Auth screens
  // ============================================
  if (loading) return <LoadingScreen />;
  if (onboardingUser) return <OnboardingScreen toasts={toasts} removeToast={removeToast} t={t} processing={processing} onSubmit={handleCompleteOnboarding} onSignOut={handleOnboardingSignOut} Toast={Toast} departments={onboardingDepts} allUsers={presetUsers} googleUser={onboardingUser} />;
  if (!user) return <AuthScreen toasts={toasts} removeToast={removeToast} t={t} processing={processing} onGoogleLogin={handleGoogleLogin} Toast={Toast} />;
  if (!userData) return <LoadingScreen />;

  // ============================================
  // Main render
  // ============================================
  return (
    <div key={`fy-${fiscalNaming}-${fiscalStartMonth}`} className="h-screen w-full bg-[#fcfcfc] text-slate-900 flex font-sans antialiased overflow-hidden relative">
      <Toast toasts={toasts} removeToast={removeToast} />
      <ConfirmModal confirm={confirm} onConfirm={handleConfirmYes} onCancel={handleConfirmNo} />

      <style dangerouslySetInnerHTML={{__html: `
        @import url('https://fonts.googleapis.com/css2?family=Sarabun:wght@300;400;500;600;700;800&family=Inter:wght@400;500;600;700;800;900&display=swap');
        body, * { font-family: 'Sarabun', 'Inter', system-ui, -apple-system, sans-serif; }
        .font-mono, code { font-family: 'Inter', 'SFMono-Regular', 'Consolas', monospace !important; }
        .custom-scrollbar::-webkit-scrollbar { width: 6px; height: 6px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background-color: #cbd5e1; border-radius: 10px; }
        input[type="number"]::-webkit-inner-spin-button, input[type="number"]::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0; }
        @media print { body > * { display: none !important; } #print-area { display: block !important; } @page { margin: 20mm; size: A4; } }
        #print-area { display: none; }
      `}} />

      <Sidebar perms={perms} activeTab={activeTab} setActiveTab={setActiveTab} isSidebarOpen={isSidebarOpen} setIsSidebarOpen={setIsSidebarOpen} setIsCartOpen={setIsCartOpen} userData={userData} departments={departments} auth={auth} fbFunctions={fbFunctions} t={t} lang={lang} />

      <main className="flex-1 flex h-full overflow-hidden relative">
        <div className="flex-1 flex flex-col h-full overflow-hidden min-w-0">
          <Header title={getTabTitle()} lang={lang} setLang={setLang} activeTab={activeTab} isCartOpen={isCartOpen} setIsCartOpen={setIsCartOpen} cartItemCount={cartItemCount} setIsSidebarOpen={setIsSidebarOpen} t={t} />

          <div className="flex-1 overflow-y-auto px-4 lg:px-12 py-4 lg:py-6 pb-20 lg:pb-6 custom-scrollbar">
            {activeTab === 'dashboard' && canReports && (
              <AdminDashboard data={adminDashboardData} products={products} departments={departments} requests={requests} allUsers={allUsers} sales={sales} lang={lang} t={t} currentYearKey={currentYearKey} deptSpentThisMonth={deptSpentThisMonth} yearlyQuotas={yearlyQuotas} setActiveTab={setActiveTab} setIsSidebarOpen={setIsSidebarOpen} setViewOrderDetails={setViewOrderDetails} setRequestFilter={setRequestFilter} setIsCartOpen={setIsCartOpen} setPendingOrderToOpen={setPendingOrderToOpen} db={db} APP_ID={APP_ID} firestoreDoc={firestoreDoc} onSnapshot={fbFunctions.onSnapshot} procurementSettings={procurementSettings} budgetHistory={budgetHistory} />
            )}
            {((activeTab === 'dashboard' && !canReports) || activeTab === 'mybudget') && (
              <UserDashboard data={userDashboardData} stats={activeTab === 'mybudget' ? myStats : stats} requests={requests} userData={userData} departments={departments} lang={lang} t={t} isMyBudget={activeTab === 'mybudget'} setActiveTab={setActiveTab} setIsSidebarOpen={setIsSidebarOpen} setViewOrderDetails={setViewOrderDetails} user={user} sales={sales} procurementPlan={procurementPlan} products={products} yearlyQuotas={yearlyQuotas} currentYearKey={currentYearKey} setRequestFilter={setRequestFilter} procurementSettings={procurementSettings} adminBatches={adminBatches} />
            )}
            {activeTab === 'catalog' && (
              <RequestPage products={products} cart={cart} setCart={setCart} isAdmin={canPosModes} allUsers={allUsers} departments={departments} proxyUser={proxyUser} setProxyUser={setProxyUser} isCartOpen={isCartOpen} setIsCartOpen={setIsCartOpen} remainingBudgetAfterCart={remainingBudgetAfterCart} setShowSummaryModal={setShowSummaryModal} updateCartQty={updateCartQty} removeCartItem={removeCartItem} cartItemCount={cartItemCount} cartTotalAmount={cartTotalAmount} lang={lang} t={t} user={user} userData={userData} onSaveSale={handleSaveSale} mode={requestMode} onModeChange={setRequestMode} saleConfirmOpen={saleConfirmOpen} setSaleConfirmOpen={setSaleConfirmOpen} requests={requests} sales={sales} registerReview={setOnReviewCart} reqClosed={reqClosed} customSalePrices={customSalePrices} setCustomSalePrices={setCustomSalePrices} />
            )}
            {(activeTab === 'requests' || activeTab === 'myrequests') && (
              <Requests requests={activeTab === 'myrequests' ? requests.filter(r => r.requesterId === user?.uid) : (canOrders ? requests : requests.filter(r => r.requesterId === user?.uid))} stats={activeTab === 'myrequests' ? myStats : stats} isAdmin={canOrders && activeTab === 'requests'} user={user} departments={departments} requestFilter={requestFilter} setRequestFilter={setRequestFilter} setViewOrderDetails={setViewOrderDetails} lang={lang} t={t} sales={sales} products={products} onEditSale={setEditSale} />
            )}
            {activeTab === 'inventory' && canInventory && (
              <div className="space-y-5">
                <Inventory products={products} archivedProducts={archivedProducts} requests={requests} sales={sales} t={t} lang={lang} onAdd={() => { setEditProduct(null); setModalOpen(true); }} onDelete={handleDeleteProduct} onEdit={(p) => { setEditProduct(p); setModalOpen(true); }} onToggleActive={handleToggleProductActive} onAddStock={(p) => setAddStockProduct(p)} />
              </div>
            )}
            {activeTab === 'settings' && canSettings && (
              <SettingsPage
                t={t} lang={lang}
                departments={departments} allUsers={allUsers}
                yearlyQuotas={yearlyQuotas} deptSpentThisMonth={deptSpentThisMonth}
                currentYearKey={currentYearKey} autoFiscalYear={autoFiscalYear}
                activeFiscalYearConfig={appSettings?.activeFiscalYear || ''}
                onSetActiveFiscalYear={handleSetActiveFiscalYear}
                user={user} userData={userData}
                settingsTab={settingsTab} setSettingsTab={setSettingsTab}
                onUpdateQuota={handleUpdateYearlyQuota}
                onCreateUser={() => setNewUserModalOpen(true)}
                onDeleteUser={handleDeleteUser}
                onEditUser={(u) => setEditUserModal({ open: true, user: u })}
                onAddGmail={(u) => setAddGmailModal({ open: true, user: u })}
                onAddDept={() => { setEditDept(null); setDeptModalOpen(true); }}
                onEditDept={(dept) => { setEditDept(dept); setDeptModalOpen(true); }}
                onDeleteDept={handleDeleteDept}
                requests={requests} products={products} sales={sales}
                budgetHistory={budgetHistory} archivedProducts={archivedProducts}
                appSettings={appSettings} onSaveSettings={handleSaveSettings}
                procurementSettings={procurementSettings}
                onSaveProcurementSettings={handleSaveProcurementSettings}
                onCloseYear={handleCloseYear}
                onToggleCloseYear={handleToggleCloseYear}
              />
            )}
            {activeTab === 'historyreport' && canReports && (
              <HistoryReportPage t={t} lang={lang} requests={requests} sales={sales} departments={departments} yearlyQuotas={yearlyQuotas} budgetHistory={budgetHistory} currentYear={currentYear} fiscalStartMonth={fiscalStartMonth} historyYearFilter={historyYearFilter} setHistoryYearFilter={setHistoryYearFilter} historyMonthFilter={historyMonthFilter} setHistoryMonthFilter={setHistoryMonthFilter} historyDeptFilter={historyDeptFilter} setHistoryDeptFilter={setHistoryDeptFilter} historyTab={historyTab} setViewOrderDetails={setViewOrderDetails} onPrint={(reqs) => printReport(reqs, departments, lang === 'th' ? 'รายงานการเบิกพัสดุ' : 'Requisition Report') || showToast(lang === 'th' ? 'ไม่มีข้อมูลที่จะพิมพ์' : 'No data to print', 'error')} />
            )}
            {activeTab === 'procurementplan' && (
              <ProcurementPlanPage
                products={products}
                requests={requests}
                userData={userData}
                departments={departments}
                yearlyQuotas={yearlyQuotas}
                isAdmin={canSettings}
                lang={lang}
                currentYearKey={currentYearKey}
                db={db}
                APP_ID={APP_ID}
                firestoreDoc={firestoreDoc}
                setDoc={setDoc}
                getDoc={getDoc}
                updateDoc={updateDoc}
                collection={collection}
                serverTimestamp={serverTimestamp}
                onSnapshot={fbFunctions.onSnapshot}
                showToast={showToast}
                fiscalStartMonth={fiscalStartMonth}
              />
            )}
          </div>
        </div>

        {activeTab === 'catalog' && (
          <CartSidebar cart={cart} products={products} cartItemCount={cartItemCount} cartTotalAmount={cartTotalAmount} remainingBudgetAfterCart={remainingBudgetAfterCart} isCartOpen={isCartOpen} setIsCartOpen={setIsCartOpen} updateCartQty={updateCartQty} removeCartItem={removeCartItem} setShowSummaryModal={setShowSummaryModal} t={t} lang={lang} saleMode={requestMode === 'sale'} onSaleConfirm={() => onReviewCart && onReviewCart()} customSalePrices={customSalePrices} />
        )}
      </main>

            {/* Modals */}
      <OrderDetailModal order={viewOrderDetails} onClose={() => setViewOrderDetails(null)} onApprove={handleApprove} onReject={(id) => handleCancelOrReject(id, 'rejected')} onCancel={(id) => handleCancelOrReject(id, 'canceled')} onDispatch={handleDispatch} onResubmit={handleResubmit} onDelete={canSettings ? handleDeleteOrder : undefined} onReturn={canOrders ? (o) => setReturnOrder(o) : undefined} onUpdateInfo={handleUpdateOrderInfo} fiscalHelper={{ yearOf: (d) => String(getFiscalYear(d, fiscalStartMonth)), isClosed: (y) => isYearClosed(procurementSettings?.[y]) }} isAdmin={canOrders} user={user} departments={departments} products={products} lang={lang} />
      {returnOrder && (
        <ReturnExchangeModal
          order={returnOrder} products={products} departments={departments}
          budgetInfo={getReturnBudgetInfo(returnOrder)} processing={processing}
          onClose={() => setReturnOrder(null)} onSubmit={handleReturnExchange} lang={lang} />
      )}
      {/* CartSummaryModal — props ใหม่ */}
      <CartSummaryModal
        show={showSummaryModal}
        cart={cart}
        products={products}
        cartTotalAmount={cartTotalAmount}
        userData={userData}
        departments={departments}
        processing={processing}
        onClose={() => setShowSummaryModal(false)}
        isProxy={!!proxyUser}
        proxyUser={proxyUser}
        isSale={requestMode === 'sale'}
        isAdmin={canPosModes}
        appSettings={appSettings}
        customSalePrices={customSalePrices}
        onSubmit={handleSummarySubmit}
        allUsers={allUsers}
        projectSuggestions={[
          ...requests.map(r => r.projectName).filter(Boolean),
          ...(sales || []).map(s => s.note?.includes(' — ') ? s.note.split(' — ')[1] : s.note).filter(Boolean),
        ].filter((v, i, a) => a.indexOf(v) === i).sort()}
        t={t}
        lang={lang}
      />

      <PosItemModal posItemModal={posItemModal} onClose={closePosModal} onUpdateQty={(d) => setPosItemModal(prev => { let q = (prev.qty || 1) + d; if (q < 1) q = 1; if (q > prev.product.stock) q = prev.product.stock; return { ...prev, qty: q }; })} onSetQty={(v) => setPosItemModal(prev => ({ ...prev, qty: v }))} onConfirm={confirmPosModal} lang={lang} />
      <EditSaleModal show={!!editSale} sale={editSale} onClose={() => setEditSale(null)} onSave={handleEditSale} processing={processing} lang={lang} />
      <AddProductModal show={modalOpen} onClose={() => { setModalOpen(false); setEditProduct(null); }} onSave={handleSaveProduct} t={t} lang={lang} editProduct={editProduct} ledger={editProduct ? getStockLedger(editProduct, requests, sales) : null} processing={processing} />
      <AddStockModal show={!!addStockProduct} product={addStockProduct} ledger={addStockProduct ? getStockLedger(addStockProduct, requests, sales) : null} onClose={() => setAddStockProduct(null)} onSave={handleAddStock} lang={lang} />
      <CreateUserModal show={newUserModalOpen} onClose={() => setNewUserModalOpen(false)} onSave={handleCreateUser} processing={processing} t={t} departments={departments} />
      <EditUserModal show={editUserModal.open} editUser={editUserModal.user} departments={departments} allUsers={allUsers} canManageRoles={isSuperAdmin(userData)} currentUid={user?.uid} onClose={() => setEditUserModal({ open: false, user: null })} onSave={handleEditUser} processing={processing} lang={lang} />
      <AddGmailModal show={addGmailModal.open} targetUser={addGmailModal.user} onClose={() => setAddGmailModal({ open: false, user: null })} onSave={handleAddGmail} processing={processing} />
      <DeptModal show={deptModalOpen} editDept={editDept} onClose={() => { setDeptModalOpen(false); setEditDept(null); }} onSave={handleSaveDept} lang={lang} />

      <div id="print-area" />
      <MobileBottomNav perms={perms} activeTab={activeTab} setActiveTab={setActiveTab} setIsSidebarOpen={setIsSidebarOpen} setIsCartOpen={setIsCartOpen} stats={stats} lang={lang} />
    </div>
  );
};

export default App;