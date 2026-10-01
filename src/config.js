// ============================================
// Firebase Configuration
// ============================================
export const firebaseConfig = {
  apiKey: "AIzaSyDDXEsxzfjbPFdpFcuIBJ1tYVjWncXscV4",
  authDomain: "stock-system-new.firebaseapp.com",
  projectId: "stock-system-new",
  storageBucket: "stock-system-new.firebasestorage.app",
  messagingSenderId: "666335599639",
  appId: "1:666335599639:web:855e50f8bef655cb4a1052"
};

export const APP_ID = 'stock-flow-admin';

// ============================================
// EmailJS Configuration
// ============================================
export const EMAILJS_SERVICE_ID = 'service_4d6zqqw';
export const EMAILJS_TEMPLATE_ADMIN = 'template_ydvxa1q';
export const EMAILJS_TEMPLATE_USER  = 'template_z6mqkt7';
export const EMAILJS_PUBLIC_KEY     = 'ASM92RYwwDdsOXDCQ';

export const sendEmail = async (templateId, params) => {
  try {
    const emailjs = await import('@emailjs/browser');
    await emailjs.send(EMAILJS_SERVICE_ID, templateId, params, { publicKey: EMAILJS_PUBLIC_KEY });
    console.log('✅ Email sent:', templateId, '→', params.to_email);
    return true;
  } catch (err) {
    console.warn('Email send failed (non-critical):', err?.text || err?.message || err);
    return false;
  }
};

// ============================================
// Translations
// ============================================
export const translations = {
  en: {
    login: "Sign In", register: "Register", email: "Email", password: "Password",
    fullname: "Full Name", dept: "Department", signOut: "Log Out", forgot: "Forgot Password?",
    sendReset: "Send Reset Link", backToLogin: "Back to Login", noAccount: "No account? Register",
    hasAccount: "Have account? Sign In", signInGoogle: "Sign In with Google",
    selectDept: "-- Select your department --", welcomeTitle: "Welcome!",
    welcomeSub: "Please select your department to get started", saveAndLogin: "Save & Login",
    overview: "Dashboard", inventory: "Inventory", catalog: "Requisition", approvals: "Requisitions",
    history: "My History", settings: "Settings", adminSection: "Admin", mySection: "My Requests",
    manageInventory: "Manage Inventory", approveOrders: "Approve Orders", systemSettings: "System Settings",
    posRequisition: "Requisition (POS)", myHistory: "My History",
    totalValue: "Total Inventory Value", pending: "Pending", approved: "Approved",
    rejected: "Rejected", all: "All", totalTypes: "Products", currentBudget: "Remaining Budget",
    monthlyUsage: "Monthly Report", inventoryStatus: "Inventory Status", deptBudgets: "Dept. Budgets",
    spentThisMonth: "Spent this month", totalQuota: "Total quota",
    lowBudgetWarning: "Less than 10% remaining", controlCenter: "Control Center",
    realtimeOverview: "Real-time inventory & requisition overview",
    myBudgetTitle: "My PR Budget", myBudgetSub: "My monthly requisition budget overview",
    exportCSV: "Export CSV", createNew: "New Request", pendingApproval: "Pending Approval",
    clickToApprove: "Click to go to approvals →", totalSpentMonth: "Total budget used this month",
    fromAllDepts: "From all departments", pendingList: "Pending Approval List", viewAll: "View all",
    inventoryStatusTitle: "Inventory Status", manageStock: "Manage",
    fastMoving: "Fast-Moving Items", deptRatio: "Dept. Spending Ratio",
    noRequisitions: "No requisitions yet", systemTrend: "System Requisition Trend (6 months)",
    recentRequests: "Your Recent Requests", noRecentReqs: "No requisition history",
    topItems: "Top 5 Most Requested", noTopItems: "No requisition data yet",
    trend6m: "6-Month Requisition Trend",
    requestForm: "Available Items", budgetRemaining: "Budget remaining",
    soldOut: "Out of stock", remaining: "Left",
    cartTitle: "Requisition Cart", noCartItems: "No items in cart",
    itemCount: "Items", netTotal: "Net Total", budgetAfterCart: "Budget after requisition",
    confirmRequest: "Review & Submit",
    summaryTitle: "Requisition Summary", backEdit: "Back to Edit",
    confirmSubmit: "Confirm & Submit", netSummary: "Grand Total",
    orderPrefix: "Order #", syncing: "Syncing...",
    clickCardHint: "Click card to view details or manage", noHistory: "No transaction history",
    approveBtn: "Approve", rejectBtn: "Reject (Return Stock)",
    cancelBtn: "Cancel Requisition (Return Stock)",
    detailTitle: "Requisition Detail", statusLabel: "Status / STATUS",
    dateLabel: "Date / DATE", approvedByLabel: "Approved by / APP. BY",
    qtyLabel: "Qty", grandTotal: "Grand Total",
    productDetail: "Product Detail", stockCol: "Stock", priceCol: "Price", manageCol: "Manage",
    quotaTab: "Quota Settings", usersTab: "Manage Users",
    quotaTitle: "Monthly Requisition Quota", quotaSub: "Set max budget per department per month.",
    registerStaff: "Register Staff", staffListTitle: "System Users",
    staffListSub: "Manage or remove staff accounts", newUserTitle: "Register New Staff",
    emailField: "Staff Email", nameField: "Full Name", deptField: "Department",
    newUserWarning: "New user must use 'Forgot Password' to set their own password.",
    createAccountBtn: "Create Account (Mock)",
    addProductTitle: "Add Item", imageUrlLabel: "Image URL (optional)",
    imageUrlPlaceholder: "https://example.com/image.jpg",
    productNamePlaceholder: "e.g. A4 Paper 80gsm", unitPlaceholder: "e.g. piece, ream",
    saveBtn: "Save", downloadReport: "Download Report", selectDeptPrompt: "Select your department",
    prDept: "Public Relations (PR)", itDept: "IT Department",
    hrDept: "Human Resources (HR)", fiDept: "Finance Dept", prAdmin: "PR (ADMIN)",
    statusPending: "PENDING", statusCanceled: "CANCELED",
    statusApproved: "APPROVED", statusRejected: "REJECTED",
    reqBy: "By", appBy: "Admin", noSpendingYet: "No budget used yet",
    totalThisMonth: "Total this month", adminBadge: "Admin", youBadge: "(You)",
    personCount: "people", stockValue: "From", productCount: "products",
    noNoPending: "No pending approvals",
  },
  th: {
    login: "Sign In", register: "Register", email: "Email", password: "Password",
    fullname: "Full Name", dept: "Department", signOut: "Log Out", forgot: "Forgot Password?",
    sendReset: "ส่งลิงก์รีเซ็ตรหัสผ่าน", backToLogin: "กลับไปหน้าล็อกอิน",
    noAccount: "ไม่มีบัญชี? ลงทะเบียน", hasAccount: "มีบัญชีแล้ว? เข้าสู่ระบบ",
    signInGoogle: "Sign In with Google", selectDept: "-- เลือกแผนกของคุณ --",
    welcomeTitle: "ยินดีต้อนรับเข้าสู่ระบบ!",
    welcomeSub: "โปรดระบุฝ่ายที่คุณสังกัดเพื่อเริ่มใช้งาน", saveAndLogin: "บันทึกข้อมูลและเข้าสู่ระบบ",
    overview: "หน้าแรก", inventory: "จัดการคลัง", catalog: "สร้างใบเบิก", approvals: "ใบคำขอ",
    history: "ประวัติการเบิก", settings: "ตั้งค่าระบบ", adminSection: "Admin",
    mySection: "การเบิกของฉัน", manageInventory: "จัดการคลัง", approveOrders: "ใบคำขอเบิก",
    systemSettings: "ตั้งค่าระบบ", posRequisition: "เบิกพัสดุ (POS)", myHistory: "ประวัติการเบิก",
    totalValue: "มูลค่าคลังสินค้ารวม", pending: "รอพิจารณา", approved: "อนุมัติแล้ว",
    rejected: "ปฏิเสธ", all: "ทั้งหมด", totalTypes: "รายการพัสดุ",
    currentBudget: "งบประมาณคงเหลือ", monthlyUsage: "รายงานสรุปรายปี",
    inventoryStatus: "สถานะสินค้าคงคลัง", deptBudgets: "งบประมาณคงเหลือแต่ละฝ่าย",
    spentThisMonth: "ใช้ไปแล้วปีนี้", totalQuota: "โควต้ารวม",
    lowBudgetWarning: "งบเหลือน้อยกว่า 10%", controlCenter: "ศูนย์ควบคุมส่วนกลาง",
    realtimeOverview: "ภาพรวมคลังสินค้าและการเบิกจ่ายแบบเรียลไทม์",
    myBudgetTitle: "งบประมาณฝ่าย PR ของฉัน",
    myBudgetSub: "ภาพรวมการเบิกพัสดุและงบประมาณประจำปี",
    exportCSV: "ส่งออกข้อมูล (CSV)", createNew: "สร้างใบเบิกใหม่",
    pendingApproval: "รออนุมัติ (Pending)", clickToApprove: "คลิกเพื่อไปยังหน้าอนุมัติ →",
    totalSpentMonth: "ยอดใช้งบประมาณรวมปีนี้", fromAllDepts: "จากทุกแผนกในระบบ",
    pendingList: "รายการรออนุมัติ", viewAll: "ดูทั้งหมด",
    inventoryStatusTitle: "สถานะสินค้าคงคลัง", manageStock: "จัดการคลัง",
    fastMoving: "พัสดุยอดฮิต (Fast-Moving Items)", deptRatio: "สัดส่วนการเบิกแต่ละแผนก",
    noRequisitions: "ยังไม่มีข้อมูลการเบิก",
    systemTrend: "แนวโน้มการเบิกรวมของระบบ (12 เดือน)",
    recentRequests: "รายการล่าสุดของคุณ", noRecentReqs: "ยังไม่มีประวัติการเบิกพัสดุ",
    topItems: "5 อันดับเบิกบ่อย", noTopItems: "ยังไม่มีข้อมูลการเบิก",
    trend6m: "แนวโน้มการเบิก 12 เดือนย้อนหลัง",
    requestForm: "พัสดุที่สามารถเบิกได้", budgetRemaining: "งบเหลือสำหรับเบิก",
    soldOut: "หมด", remaining: "เหลือ",
    cartTitle: "ตะกร้าใบเบิก", noCartItems: "ยังไม่มีรายการพัสดุ",
    itemCount: "ชิ้น", netTotal: "ราคาสุทธิ", budgetAfterCart: "งบเหลือหลังเบิก",
    confirmRequest: "ตรวจสอบและส่งใบเบิก",
    summaryTitle: "สรุปใบคำสั่งเบิกพัสดุ", backEdit: "กลับไปแก้ไข",
    confirmSubmit: "ยืนยันและส่งเบิกพัสดุ", netSummary: "ราคาสุทธิรวมทั้งหมด",
    orderPrefix: "Order #", syncing: "กำลังซิงค์...",
    clickCardHint: "คลิกที่การ์ดเพื่อดูรายละเอียดหรือจัดการ",
    noHistory: "ไม่มีประวัติการทำรายการ",
    approveBtn: "อนุมัติการเบิก", rejectBtn: "ปฏิเสธ (คืนของ)",
    cancelBtn: "ยกเลิกใบเบิก (คืนสต๊อก)",
    detailTitle: "รายละเอียดการเบิก", statusLabel: "สถานะ / STATUS",
    dateLabel: "วันที่ / DATE", approvedByLabel: "ผู้อนุมัติ / APP. BY",
    qtyLabel: "จำนวน", grandTotal: "ยอดสุทธิรวมทั้งหมด",
    productDetail: "รายละเอียดพัสดุ", stockCol: "คงคลัง", priceCol: "ราคา", manageCol: "การจัดการ",
    quotaTab: "โควต้าการเบิก", usersTab: "จัดการผู้ใช้งาน",
    quotaTitle: "ตั้งค่างบประมาณรายปี",
    quotaSub: "กำหนดงบประมาณรายปีสำหรับแต่ละแผนก (รวม PR)",
    registerStaff: "ลงทะเบียนพนักงาน", staffListTitle: "รายชื่อผู้ใช้งานในระบบ",
    staffListSub: "จัดการรายชื่อ หรือลบบัญชีพนักงาน", newUserTitle: "Register New Staff",
    emailField: "Staff Email", nameField: "Full Name", deptField: "Department",
    newUserWarning: "ผู้ใช้ใหม่ต้องกด \"ลืมรหัสผ่าน\" เพื่อตั้งรหัสผ่านด้วยตนเอง",
    createAccountBtn: "สร้างบัญชี (จำลอง)",
    addProductTitle: "เพิ่มพัสดุ", imageUrlLabel: "ลิงก์รูปภาพ (Image URL) - ไม่บังคับ",
    imageUrlPlaceholder: "https://example.com/image.jpg",
    productNamePlaceholder: "เช่น กระดาษ A4 80 แกรม", unitPlaceholder: "เช่น ชิ้น, รีม",
    saveBtn: "บันทึกข้อมูล", downloadReport: "โหลดรายงาน CSV",
    selectDeptPrompt: "เลือกแผนกของคุณ",
    prDept: "ฝ่ายประชาสัมพันธ์ (PR)", itDept: "ฝ่ายไอที (IT)",
    hrDept: "ฝ่ายบุคคล (HR)", fiDept: "ฝ่ายการเงิน (Finance)", prAdmin: "PR (ADMIN)",
    statusPending: "PENDING", statusCanceled: "CANCELED",
    statusApproved: "APPROVED", statusRejected: "REJECTED",
    reqBy: "ผู้เบิก", appBy: "ผู้อนุมัติ", noSpendingYet: "ยังไม่มีการใช้งบประมาณ",
    totalThisMonth: "ยอดรวมปีนี้", adminBadge: "Admin", youBadge: "(คุณ)",
    personCount: "คน", stockValue: "จากสินค้า", productCount: "รายการ",
    noNoPending: "ไม่มีรายการรออนุมัติ",
  }
};
// ============================================
// ช่องทางการชำระเงิน (ใบขาย)
// ============================================
export const PAYMENT_METHODS = [
  { id: 'cash',     th: 'เงินสด',  en: 'Cash',     icon: '💵' },
  { id: 'transfer', th: 'โอนเงิน', en: 'Transfer', icon: '📱' },
];

export const paymentMethodLabel = (id, lang = 'th') => {
  const m = PAYMENT_METHODS.find(x => x.id === id);
  if (!m) return '';
  return lang === 'th' ? m.th : m.en;
};

// ช่องทางที่ใช้งานจริง — แอดมินแก้ได้ในหน้าตั้งค่า (เก็บใน settings/app)
// ถ้ายังไม่เคยตั้งค่า จะใช้ค่าเริ่มต้นด้านบน
// ช่องทางที่มีรูป (ในรูปมี QR / เลขบัญชี ครบอยู่แล้ว)
export const hasPaymentImage = (m) => !!(m && m.image);

export const getPaymentMethods = (appSettings) => {
  const list = appSettings?.paymentMethods;
  if (!Array.isArray(list) || list.length === 0) {
    return PAYMENT_METHODS.map(m => ({ id: m.id, label: m.th, icon: m.icon }));
  }
  return list
    .filter(m => m && m.id && m.label)
    .map(m => ({
      id: m.id,
      label: m.label,
      icon: m.icon || '💳',
      image: m.image || m.qrImage || '', // qrImage = ชื่อฟิลด์เดิม ยังอ่านของเก่าได้
    }));
};
