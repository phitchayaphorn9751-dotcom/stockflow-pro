// ─── firebase.js ────────────────────────────────────────────────────────────
// แก้ค่า firebaseConfig ให้ตรงกับโปรเจกต์ของคุณ
// Firebase Console → Project Settings → Your apps → SDK setup

import { initializeApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
} from "firebase/auth";
import {
  getFirestore,
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  updateDoc,
  setDoc,
  query,
  orderBy,
  serverTimestamp,
  onSnapshot,
  where,
} from "firebase/firestore";

// 🔧 ใส่ config จาก Firebase Console
const firebaseConfig = {
  apiKey:            "YOUR_API_KEY",
  authDomain:        "YOUR_AUTH_DOMAIN",
  projectId:         "YOUR_PROJECT_ID",
  storageBucket:     "YOUR_STORAGE_BUCKET",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId:             "YOUR_APP_ID",
};

const app  = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db   = getFirestore(app);

// ── Auth ─────────────────────────────────────────────────────────────────────
const provider = new GoogleAuthProvider();

export const loginWithGoogle = () => signInWithPopup(auth, provider);
export const logout          = () => signOut(auth);

// ── Firestore collections ────────────────────────────────────────────────────
// products  : { name, unit, price, stock }
// orders    : { requester, requesterEmail, requesterUid, dept, productId,
//               productName, qty, amount, note, status, createdAt,
//               approvedBy, approvedByEmail, approvedAt }
// users     : { uid, email, displayName, role, dept, createdAt }

// ── Products ─────────────────────────────────────────────────────────────────
export const getProducts = async () => {
  const snap = await getDocs(collection(db, "products"));
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
};

export const subscribeProducts = (cb) =>
  onSnapshot(collection(db, "products"), snap =>
    cb(snap.docs.map(d => ({ id: d.id, ...d.data() })))
  );

export const updateProduct = (id, data) =>
  updateDoc(doc(db, "products", id), data);

export const addProduct = (data) =>
  addDoc(collection(db, "products"), data);

// ── Orders ───────────────────────────────────────────────────────────────────
export const subscribeOrders = (cb) =>
  onSnapshot(
    query(collection(db, "orders"), orderBy("createdAt", "desc")),
    snap => cb(snap.docs.map(d => ({ id: d.id, ...d.data() })))
  );

export const subscribeOrdersByDept = (dept, cb) =>
  onSnapshot(
    query(collection(db, "orders"), where("dept", "==", dept), orderBy("createdAt", "desc")),
    snap => cb(snap.docs.map(d => ({ id: d.id, ...d.data() })))
  );

export const createOrder = (data) =>
  addDoc(collection(db, "orders"), { ...data, createdAt: serverTimestamp() });

export const approveOrder = async (orderId, adminUser, productId, qty) => {
  // อัปเดต order
  await updateDoc(doc(db, "orders", orderId), {
    status:           "APPROVED",
    approvedBy:       adminUser.displayName,
    approvedByEmail:  adminUser.email,
    approvedByUid:    adminUser.uid,
    approvedAt:       serverTimestamp(),
  });
  // หักสต็อก
  const pSnap = await getDoc(doc(db, "products", productId));
  if (pSnap.exists()) {
    const newStock = (pSnap.data().stock || 0) - qty;
    await updateDoc(doc(db, "products", productId), { stock: Math.max(0, newStock) });
  }
};

export const rejectOrder = async (orderId, adminUser) => {
  await updateDoc(doc(db, "orders", orderId), {
    status:          "REJECTED",
    approvedBy:      adminUser.displayName,
    approvedByEmail: adminUser.email,
    approvedByUid:   adminUser.uid,
    approvedAt:      serverTimestamp(),
  });
};

// ── Users ─────────────────────────────────────────────────────────────────────
export const getUser = async (uid) => {
  const snap = await getDoc(doc(db, "users", uid));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
};

export const setUser = (uid, data) =>
  setDoc(doc(db, "users", uid), data, { merge: true });

// ── Quota (คำนวณจาก approved orders เดือนนี้) ──────────────────────────────
export const getQuotaUsed = (orders, dept, month /* "2026-05" */) => {
  return orders
    .filter(o =>
      o.status === "APPROVED" &&
      o.dept   === dept &&
      o.createdAt?.toDate?.()?.toISOString?.()?.startsWith(month)
    )
    .reduce((sum, o) => sum + (o.amount || 0), 0);
};

export const fmt = (n) => (n || 0).toLocaleString("th-TH");
export const currentMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};
