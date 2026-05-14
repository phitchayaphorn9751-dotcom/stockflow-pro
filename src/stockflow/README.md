# StockFlow — Setup Guide

## โครงสร้างไฟล์
```
src/
├── firebase.js                  ← config + helpers (แก้ค่าตรงนี้)
├── App.jsx                      ← router + auth gate
├── components/
│   ├── Login.jsx                ← Google login + เลือก role
│   ├── Layout.jsx               ← sidebar + topbar
│   └── Toast.jsx
├── pages/requester/
│   ├── RequestForm.jsx          ← กรอกฟอร์มเบิก + ตรวจโควต้า
│   └── MyQuota.jsx              ← ดูโควต้าฝ่ายตัวเอง
└── pages/admin/
    ├── Dashboard.jsx            ← ภาพรวมสต็อค + โควต้าทุกฝ่าย
    ├── StockManager.jsx         ← แก้ไข/เพิ่มสินค้า
    ├── Orders.jsx               ← อนุมัติ/ปฏิเสธ + บันทึกผู้อนุมัติ
    └── History.jsx              ← ประวัติการเบิกแยกสินค้า/ฝ่าย
```

---

## 1. ติดตั้ง Dependencies
```bash
npm create vite@latest stockflow -- --template react
cd stockflow
npm install firebase
# คัดลอกไฟล์ทั้งหมดเข้า src/
npm run dev
```

---

## 2. แก้ firebase.js
เปลี่ยน `firebaseConfig` ให้ตรงกับ Firebase Console ของคุณ

---

## 3. Firestore Collections ที่ต้องสร้าง

### `products` — สินค้า (สร้างเองครั้งแรก)
```
{
  name:  "กระดาษ A4",
  unit:  "รีม",
  price: 120,
  stock: 50
}
```

### `orders` — สร้างอัตโนมัติเมื่อมีการเบิก
```
{
  requester, requesterEmail, requesterUid, dept,
  productId, productName, productUnit,
  qty, amount, note, status,
  createdAt,
  approvedBy, approvedByEmail, approvedByUid, approvedAt  ← บันทึกเมื่ออนุมัติ
}
```

### `users` — สร้างอัตโนมัติเมื่อ login
```
{ uid, email, displayName, photoURL, role, dept, updatedAt }
```

---

## 4. Firestore Security Rules
```js
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    // users: อ่าน/เขียนได้เฉพาะตัวเอง
    match /users/{uid} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }

    // products: ทุกคน login แล้วอ่านได้, เขียนได้เฉพาะ admin
    match /products/{id} {
      allow read: if request.auth != null;
      allow write: if request.auth != null
        && get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin';
    }

    // orders: ทุกคน login แล้วอ่าน/สร้างได้
    //         อัปเดตสถานะ (approve/reject) ได้เฉพาะ admin
    match /orders/{id} {
      allow read:   if request.auth != null;
      allow create: if request.auth != null;
      allow update: if request.auth != null
        && get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin';
    }
  }
}
```

---

## 5. แก้โควต้าต่อฝ่าย
ค้นหา `QUOTA_PER_DEPT` ใน `RequestForm.jsx`, `MyQuota.jsx`, `Dashboard.jsx`
แล้วแก้ค่าให้ตรงกับความต้องการ:
```js
const QUOTA_PER_DEPT = {
  "ฝ่ายบุคคล":      5000,
  "ฝ่าย IT":        15000,
  "ฝ่ายการเงิน":    8000,
  "ฝ่ายปฏิบัติการ": 20000,
  "ฝ่ายการตลาด":   10000,
};
```

---

## 6. วิธีการทำงาน

| ผู้เบิก | Admin |
|---------|-------|
| login → เลือก role "ผู้เบิก" + ฝ่าย | login → เลือก role "Admin" |
| กรอกฟอร์มเบิก → ระบบตรวจสต็อก + โควต้า | ดูภาพรวมสต็อกทุกประเภท |
| ดูโควต้าเดือนนี้ของฝ่ายตัวเอง | อนุมัติ/ปฏิเสธ → บันทึกชื่อผู้อนุมัติ |
| | เพิ่ม/แก้ไขสินค้า ปรับสต็อก |
| | ดูประวัติ: แยกตามสินค้า / ฝ่าย / timeline |

---

## หมายเหตุ: ผู้อนุมัติ
เมื่อ Admin กดอนุมัติหรือปฏิเสธ Firestore จะบันทึก:
- `approvedBy` — ชื่อ Admin
- `approvedByEmail` — อีเมล Admin  
- `approvedByUid` — UID Admin
- `approvedAt` — เวลาที่ดำเนินการ

แสดงในหน้า Orders และ History → Timeline
