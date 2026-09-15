// ============================================
// ระบบสิทธิ์ผู้ใช้
// role: 'user' (ค่าเริ่มต้น) | 'admin' (ได้เฉพาะสิทธิ์ใน permissions[]) | 'superadmin' (ทุกสิทธิ์ + กำหนดสิทธิ์ให้คนอื่น)
// หมายเหตุ: แผนก PR เป็นแค่แผนก/งบประมาณ ไม่ได้ให้สิทธิ์ admin อีกต่อไป
// ============================================

export const ROLES = {
  USER: 'user',
  ADMIN: 'admin',
  SUPER: 'superadmin',
};

export const PERMISSIONS = [
  { id: 'orders',    th: 'จัดการใบเบิก',        en: 'Orders',     descTh: 'ดูใบเบิกทุกแผนก · อนุมัติ/ปฏิเสธ · จ่ายของ · เบิกแทน · ขาย', descEn: 'All requisitions, approve/reject, dispatch, on-behalf, sales' },
  { id: 'inventory', th: 'จัดการคลังสินค้า',     en: 'Inventory',  descTh: 'เพิ่ม/แก้ไขสินค้า · เติมสต๊อก',                              descEn: 'Add/edit products, add stock' },
  { id: 'reports',   th: 'ภาพรวม & รายงาน',      en: 'Reports',    descTh: 'แดชบอร์ดผู้ดูแล · รายงานประวัติ',                           descEn: 'Admin dashboard, history report' },
  { id: 'settings',  th: 'ตั้งค่าระบบ',           en: 'Settings',   descTh: 'งบประมาณ · แผนก · ผู้ใช้ · ลบใบเบิก · แก้แผนการเบิก',          descEn: 'Budgets, departments, users, delete requisitions, plan deadline' },
];

const ALL_PERMISSION_IDS = PERMISSIONS.map(p => p.id);

export const getPermissions = (u) => {
  if (!u) return [];
  if (u.role === ROLES.SUPER) return ALL_PERMISSION_IDS;
  if (u.role === ROLES.ADMIN) return (u.permissions || []).filter(p => ALL_PERMISSION_IDS.includes(p));
  return [];
};

export const hasPermission = (u, perm) => getPermissions(u).includes(perm);
export const isAnyAdmin = (u) => getPermissions(u).length > 0;
export const isSuperAdmin = (u) => u?.role === ROLES.SUPER;

export const roleLabel = (u, lang = 'th') => {
  if (u?.role === ROLES.SUPER) return 'Super Admin';
  if (isAnyAdmin(u)) return 'Admin';
  return lang === 'th' ? 'ผู้ใช้' : 'User';
};

// แท็บที่ต้องมีสิทธิ์ก่อนเข้า
export const TAB_PERMISSION = {
  inventory: 'inventory',
  settings: 'settings',
  historyreport: 'reports',
  mybudget: 'reports',
  myrequests: 'orders',
};
