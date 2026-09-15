import { useState, useEffect, useCallback } from 'react';
import { firebaseConfig, APP_ID } from './config';
import { isAnyAdmin } from './permissions';

// ============================================
// useUI — Toast + Confirm
// ============================================
export const useUI = () => {
  const [toasts, setToasts] = useState([]);
  const [confirm, setConfirm] = useState(null);
  const [confirmCallback, setConfirmCallback] = useState(null);

  const showToast = useCallback((message, type = 'success') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3500);
  }, []);

  const removeToast = useCallback((id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const showConfirm = useCallback((title, message, type = 'warning') => {
    return new Promise((resolve) => {
      setConfirm({ title, message, type });
      setConfirmCallback(() => (result) => {
        setConfirm(null);
        setConfirmCallback(null);
        resolve(result);
      });
    });
  }, []);

  const handleConfirmYes = () => confirmCallback && confirmCallback(true);
  const handleConfirmNo = () => confirmCallback && confirmCallback(false);

  return { toasts, removeToast, showToast, confirm, showConfirm, handleConfirmYes, handleConfirmNo };
};

// ============================================
// useFirebase — init + auth + subscriptions
// ============================================
export const useFirebase = () => {
  const [firebaseReady, setFirebaseReady] = useState(false);
  const [db, setDb] = useState(null);
  const [auth, setAuth] = useState(null);
  const [fbFunctions, setFbFunctions] = useState({});

  useEffect(() => {
    const loadFirebase = async () => {
      try {
        const fbApp = await import('firebase/app');
        const fbFirestore = await import('firebase/firestore');
        const fbAuth = await import('firebase/auth');

    const fns = {
      initializeApp: fbApp.initializeApp, getApps: fbApp.getApps,
      getFirestore: fbFirestore.getFirestore, collection: fbFirestore.collection,
      firestoreDoc: fbFirestore.doc, setDoc: fbFirestore.setDoc,
      getDoc: fbFirestore.getDoc, onSnapshot: fbFirestore.onSnapshot,
      updateDoc: fbFirestore.updateDoc, deleteDoc: fbFirestore.deleteDoc,
      addDoc: fbFirestore.addDoc, serverTimestamp: fbFirestore.serverTimestamp,
      Timestamp: fbFirestore.Timestamp, // ← เพิ่ม: ใช้แปลงวันที่ที่ user เลือกเป็น Firestore Timestamp
      getAuth: fbAuth.getAuth, onAuthStateChanged: fbAuth.onAuthStateChanged,
      createUserWithEmailAndPassword: fbAuth.createUserWithEmailAndPassword,
      signInWithEmailAndPassword: fbAuth.signInWithEmailAndPassword,
      signOut: fbAuth.signOut, sendPasswordResetEmail: fbAuth.sendPasswordResetEmail,
      GoogleAuthProvider: fbAuth.GoogleAuthProvider, signInWithPopup: fbAuth.signInWithPopup,
    };

        const initializedApp = fns.getApps().length === 0
          ? fns.initializeApp(firebaseConfig)
          : fns.getApps()[0];

        setDb(fns.getFirestore(initializedApp));
        setAuth(fns.getAuth(initializedApp));
        setFbFunctions(fns);
        setFirebaseReady(true);
      } catch (error) {
        console.error("Failed to load Firebase modules", error);
      }
    };
    loadFirebase();
  }, []);

  return { firebaseReady, db, auth, fbFunctions };
};

// ============================================
// useAppData — Firestore subscriptions
// ============================================
export const useAppData = (db, user, userData, fbFunctions) => {
  // admin ทุกประเภท + แผนก PR ต้องใช้รายชื่อผู้ใช้ (เบิกแทน, ตั้งค่า, อีเมลแจ้งเตือน)
  const canLoadUsers = isAnyAdmin(userData) || userData?.dept === 'pr';
  const [products, setProducts] = useState([]);
  const [requests, setRequests] = useState([]);
  const [departments, setDepartments] = useState({});
  const [allUsers, setAllUsers] = useState([]);
  const [yearlyQuotas, setYearlyQuotas] = useState({});
  const [archivedProducts, setArchivedProducts] = useState([]);
  const [budgetHistory, setBudgetHistory] = useState([]);
  const [sales, setSales] = useState([]);
  const [adminBatches, setAdminBatches] = useState([]); // เซ็ตสินค้าเก่าของ admin (งบแยกตามปี)

  useEffect(() => {
    if (!user || !db || !fbFunctions.collection) return;
    const { collection, onSnapshot } = fbFunctions;

    const unsubProducts = onSnapshot(
      collection(db, 'artifacts', APP_ID, 'public', 'data', 'products'),
      (s) => setProducts(s.docs.map(d => ({ id: d.id, ...d.data() })))
    );
    const unsubRequests = onSnapshot(
      collection(db, 'artifacts', APP_ID, 'public', 'data', 'requests'),
      (s) => setRequests(s.docs.map(d => ({ id: d.id, ...d.data() })))
    );
    const unsubDepts = onSnapshot(
      collection(db, 'artifacts', APP_ID, 'public', 'data', 'departments'),
      (s) => { const data = {}; s.docs.forEach(d => data[d.id] = d.data()); setDepartments(data); }
    );
    const unsubYearlyQuotas = onSnapshot(
      collection(db, 'artifacts', APP_ID, 'public', 'data', 'yearlyQuotas'),
      (s) => { const data = {}; s.docs.forEach(d => data[d.id] = d.data()); setYearlyQuotas(data); }
    );
    const unsubArchived = onSnapshot(
      collection(db, 'artifacts', APP_ID, 'public', 'data', 'archivedProducts'),
      (s) => setArchivedProducts(s.docs.map(d => ({ id: d.id, ...d.data() })))
    );
    const unsubBudgetHistory = onSnapshot(
      collection(db, 'artifacts', APP_ID, 'public', 'data', 'budgetHistory'),
      (s) => setBudgetHistory(s.docs.map(d => ({ id: d.id, ...d.data() })))
    );
    const unsubSales = onSnapshot(
      collection(db, 'artifacts', APP_ID, 'public', 'data', 'sales'),
      (s) => setSales(s.docs.map(d => ({ id: d.id, ...d.data() })))
    );
    const unsubAdminBatches = onSnapshot(
      collection(db, 'artifacts', APP_ID, 'public', 'data', 'adminBatches'),
      (s) => setAdminBatches(s.docs.map(d => ({ id: d.id, ...d.data() })))
    );

    let unsubUsers = () => {};
    if (canLoadUsers) {
      unsubUsers = onSnapshot(
        collection(db, 'artifacts', APP_ID, 'public', 'data', 'users'),
        (s) => setAllUsers(s.docs.map(d => ({ id: d.id, ...d.data() })))
      );
    }

    return () => {
      unsubProducts(); unsubRequests(); unsubDepts();
      unsubYearlyQuotas(); unsubArchived(); unsubBudgetHistory(); unsubUsers(); unsubSales();
      unsubAdminBatches();
    };
  }, [user, db, canLoadUsers, fbFunctions]);

  return { products, requests, departments, allUsers, yearlyQuotas, archivedProducts, budgetHistory, sales, adminBatches };
};