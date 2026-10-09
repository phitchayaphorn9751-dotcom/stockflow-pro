// ============================================
// Formatters
// ============================================
export const formatYScale = (val) => {
  if (val === 0) return '0';
  if (val >= 1000000) return `฿${(val / 1000000).toFixed(1)}M`;
  if (val >= 1000) return `฿${(val / 1000).toFixed(1)}k`;
  return `฿${Math.round(val)}`;
};

// ============================================
// CSV Export
// ============================================
export const buildCSV = (reqs, lang, departments) => {
  const BOM = "\uFEFF";
  const header = lang === 'th'
    ? "วันที่,ชื่อผู้เบิก,แผนก,ชื่อพัสดุ,จำนวน,ราคา/หน่วย,ยอดย่อย (บาท),ยอดรวมใบเบิก (บาท),สถานะ,อนุมัติโดย\n"
    : "Date,Requester,Dept,Item Name,Qty,Unit Price,Subtotal (THB),Order Total (THB),Status,Approved By\n";
  let csv = BOM + header;
  reqs.sort((a, b) => (b.timestamp?.seconds || 0) - (a.timestamp?.seconds || 0)).forEach(r => {
    const date = r.timestamp?.seconds
      ? new Date(r.timestamp.seconds * 1000).toLocaleDateString('th-TH', { day: '2-digit', month: '2-digit', year: 'numeric' })
      : '-';
    const deptName = departments[r.dept]?.name || r.dept || '-';
    const items = r.items || [];
    if (items.length === 0) {
      csv += `${date},"${r.requesterName || '-'}","${deptName}","-",0,0,0,${r.totalPrice || 0},${r.status},"${r.approvedBy || '-'}"\n`;
    } else {
      items.forEach((item, idx) => {
        const unitPrice = item.price || (item.quantity > 0 ? Math.round((item.totalPrice || 0) / item.quantity) : 0);
        const subtotal = item.totalPrice || (unitPrice * (item.quantity || 0));
        const orderTotal = idx === 0 ? (r.totalPrice || 0) : '';
        const status = idx === 0 ? r.status : '';
        const approvedBy = idx === 0 ? (r.approvedBy || '-') : '';
        csv += `${date},"${r.requesterName || '-'}","${deptName}","${item.productName || '-'}",${item.quantity || 0},${unitPrice},${subtotal},${orderTotal},"${status}","${approvedBy}"\n`;
      });
    }
  });
  return csv;
};

export const downloadCSV = (csv, filename) => {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

// ============================================
// Print
// ============================================
export const printOrder = (order, departments, userData) => {
  const items = order.items || [];
  const deptName = departments[order.dept]?.name || order.dept || '-';
  const dateStr = order.timestamp?.seconds
    ? new Date(order.timestamp.seconds * 1000).toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' })
    : '-';
  const statusLabel = order.status === 'DISPATCHED' ? 'จ่ายของแล้ว' : order.status === 'APPROVED' ? 'อนุมัติแล้ว' : order.status === 'pending' ? 'รออนุมัติ' : order.status === 'canceled' ? 'ยกเลิก' : 'ปฏิเสธ';
  const statusColor = order.status === 'DISPATCHED' ? '#2563eb' : order.status === 'APPROVED' ? '#16a34a' : order.status === 'pending' ? '#f56522' : '#94a3b8';

  const html = `
    <div style="font-family:'Sarabun',sans-serif;max-width:700px;margin:auto;padding:32px;color:#1e293b">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:32px;border-bottom:2px solid #f1f5f9;padding-bottom:24px">
        <div>
          <div style="display:flex;align-items:center;gap:12px;margin-bottom:8px">
            <div style="width:40px;height:40px;background:#f56522;border-radius:10px;display:flex;align-items:center;justify-content:center">
              <span style="color:white;font-size:20px">📦</span>
            </div>
            <h1 style="margin:0;font-size:22px;font-weight:900;letter-spacing:2px;color:#1e293b">STOCKFLOW PRO</h1>
          </div>
          <p style="margin:0;color:#94a3b8;font-size:12px">ระบบจัดการพัสดุ</p>
        </div>
        <div style="text-align:right">
          <div style="display:inline-block;padding:6px 14px;border-radius:20px;font-size:13px;font-weight:700;color:white;background:${statusColor}">${statusLabel}</div>
          <p style="margin:6px 0 0;color:#94a3b8;font-size:12px">Order #${order.id.substring(0,8).toUpperCase()}</p>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-bottom:28px">
        <div><p style="margin:0 0 4px;color:#94a3b8;font-size:11px;font-weight:600;text-transform:uppercase">ผู้เบิก</p><p style="margin:0;font-size:15px;font-weight:700">${order.requesterName || '-'}</p></div>
        <div><p style="margin:0 0 4px;color:#94a3b8;font-size:11px;font-weight:600;text-transform:uppercase">แผนก</p><p style="margin:0;font-size:15px;font-weight:700">${deptName}</p></div>
        <div><p style="margin:0 0 4px;color:#94a3b8;font-size:11px;font-weight:600;text-transform:uppercase">วันที่เบิก</p><p style="margin:0;font-size:15px;font-weight:700">${dateStr}</p></div>
        ${order.approvedBy ? `<div><p style="margin:0 0 4px;color:#94a3b8;font-size:11px;font-weight:600;text-transform:uppercase">ผู้อนุมัติ</p><p style="margin:0;font-size:15px;font-weight:700;color:#16a34a">${order.approvedBy}</p></div>` : ''}
      </div>
      <table style="width:100%;border-collapse:collapse;margin-bottom:24px">
        <thead>
          <tr style="background:#f8fafc;border-bottom:2px solid #e2e8f0">
            <th style="text-align:left;padding:12px 16px;font-size:11px;color:#94a3b8;font-weight:600;text-transform:uppercase">ชื่อพัสดุ</th>
            <th style="text-align:center;padding:12px 16px;font-size:11px;color:#94a3b8;font-weight:600;text-transform:uppercase">จำนวน</th>
            <th style="text-align:right;padding:12px 16px;font-size:11px;color:#94a3b8;font-weight:600;text-transform:uppercase">ราคา/หน่วย</th>
            <th style="text-align:right;padding:12px 16px;font-size:11px;color:#94a3b8;font-weight:600;text-transform:uppercase">ยอดย่อย</th>
          </tr>
        </thead>
        <tbody>
          ${items.map((item, i) => `
            <tr style="border-bottom:1px solid #f1f5f9;background:${i % 2 === 0 ? 'white' : '#fafafa'}">
              <td style="padding:12px 16px;font-size:14px;font-weight:600">${item.productName}</td>
              <td style="padding:12px 16px;text-align:center;font-size:14px">${item.quantity}</td>
              <td style="padding:12px 16px;text-align:right;font-size:14px;font-family:monospace">฿${(item.price||0).toLocaleString()}</td>
              <td style="padding:12px 16px;text-align:right;font-size:14px;font-weight:700;font-family:monospace">฿${(item.totalPrice||0).toLocaleString()}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
      <div style="border-top:2px solid #1e293b;padding-top:16px;display:flex;justify-content:space-between;align-items:center">
        <p style="margin:0;font-size:14px;color:#64748b">ยอดสุทธิรวมทั้งหมด</p>
        <p style="margin:0;font-size:28px;font-weight:900;font-family:monospace;color:#f56522">฿${(order.totalPrice||0).toLocaleString()}</p>
      </div>
      ${order.rejectReason ? `<div style="margin-top:16px;background:#fff1f2;border:1px solid #fecdd3;border-radius:10px;padding:12px 16px"><p style="margin:0;font-size:12px;color:#e11d48"><strong>เหตุผลที่ปฏิเสธ:</strong> ${order.rejectReason}</p></div>` : ''}
      <p style="margin-top:40px;font-size:11px;color:#cbd5e1;text-align:center">พิมพ์โดย: ${userData?.name || '-'} · ${new Date().toLocaleDateString('th-TH')} · ระบบ StockFlow Pro</p>
    </div>`;

  const printArea = document.getElementById('print-area');
  if (printArea) { printArea.innerHTML = html; window.print(); setTimeout(() => { printArea.innerHTML = ''; }, 1000); }
};

export const printReport = (reqs, departments, title = 'รายงานการเบิกพัสดุ') => {
  if (!reqs || reqs.length === 0) return false;

  const rows = reqs.sort((a, b) => (b.timestamp?.seconds||0)-(a.timestamp?.seconds||0)).map(r => {
    const date = r.timestamp?.seconds
      ? new Date(r.timestamp.seconds * 1000).toLocaleDateString('th-TH', { day:'2-digit', month:'2-digit', year:'numeric' })
      : '-';
    const dept = departments[r.dept]?.name || r.dept || '-';
    const items = (r.items||[]).map(i => `${i.productName} ×${i.quantity}`).join(', ') || '-';
    const statusLabel = r.status === 'DISPATCHED' ? 'จ่ายแล้ว' : r.status === 'APPROVED' ? 'อนุมัติ' : r.status === 'pending' ? 'รอ' : r.status === 'canceled' ? 'ยกเลิก' : 'ปฏิเสธ';
    const statusColor = r.status === 'DISPATCHED' ? '#2563eb' : r.status === 'APPROVED' ? '#16a34a' : r.status === 'pending' ? '#f56522' : '#94a3b8';
    return `<tr style="border-bottom:1px solid #f1f5f9">
      <td style="padding:8px 12px;font-size:12px;white-space:nowrap;color:#475569">${date}</td>
      <td style="padding:8px 12px;font-size:12px;font-weight:600;color:#1e293b">${r.requesterName||'-'}</td>
      <td style="padding:8px 12px;font-size:12px;color:#475569">${dept}</td>
      <td style="padding:8px 12px;font-size:12px;color:#475569;max-width:200px">${items}</td>
      <td style="padding:8px 12px;font-size:13px;text-align:right;font-family:monospace;font-weight:700;color:#f56522">฿${netTotal(r).toLocaleString()}</td>
      <td style="padding:8px 12px;text-align:center"><span style="background:${statusColor}22;color:${statusColor};padding:3px 10px;border-radius:20px;font-size:11px;font-weight:700">${statusLabel}</span></td>
    </tr>`;
  }).join('');

  // ยอดที่ใช้งบจริง = จ่ายของแล้ว (DISPATCHED) — เดิมนับแค่ APPROVED ทำให้ยอดในรายงานเป็น 0
  const dispatchedReqs = reqs.filter(r => SPENT_STATUSES.includes(r.status));
  const totalApproved = dispatchedReqs.reduce((s, r) => s+netTotal(r), 0);
  const totalAll = reqs.reduce((s, r) => s+netTotal(r), 0);

  const html = `<!DOCTYPE html><html><head>
    <meta charset="UTF-8"><title>${title}</title>
    <link href="https://fonts.googleapis.com/css2?family=Sarabun:wght@400;500;600;700;800&display=swap" rel="stylesheet">
    <style>* { font-family: 'Sarabun', sans-serif; box-sizing: border-box; } body { margin: 0; padding: 24px; color: #1e293b; background: white; } @page { margin: 15mm; size: A4; } @media print { body { padding: 0; } }</style>
  </head><body>
    <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:24px;border-bottom:2px solid #f1f5f9;padding-bottom:16px">
      <div>
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:6px">
          <div style="width:36px;height:36px;background:#f56522;border-radius:9px;display:flex;align-items:center;justify-content:center;font-size:18px">📦</div>
          <h1 style="margin:0;font-size:20px;font-weight:900;letter-spacing:1px">STOCKFLOW PRO</h1>
        </div>
        <p style="margin:0;font-size:14px;font-weight:600;color:#64748b">${title}</p>
      </div>
      <div style="text-align:right">
        <p style="margin:0;font-size:12px;color:#94a3b8">พิมพ์เมื่อ ${new Date().toLocaleDateString('th-TH', {day:'numeric',month:'long',year:'numeric'})}</p>
        <p style="margin:4px 0 0;font-size:12px;color:#94a3b8">รวม ${reqs.length} รายการ</p>
      </div>
    </div>
    <table style="width:100%;border-collapse:collapse">
      <thead>
        <tr style="background:#f8fafc;border-bottom:2px solid #e2e8f0">
          <th style="padding:10px 12px;text-align:left;font-size:11px;color:#94a3b8;font-weight:600;text-transform:uppercase;white-space:nowrap">วันที่</th>
          <th style="padding:10px 12px;text-align:left;font-size:11px;color:#94a3b8;font-weight:600;text-transform:uppercase">ผู้เบิก</th>
          <th style="padding:10px 12px;text-align:left;font-size:11px;color:#94a3b8;font-weight:600;text-transform:uppercase">แผนก</th>
          <th style="padding:10px 12px;text-align:left;font-size:11px;color:#94a3b8;font-weight:600;text-transform:uppercase">รายการพัสดุ</th>
          <th style="padding:10px 12px;text-align:right;font-size:11px;color:#94a3b8;font-weight:600;text-transform:uppercase">ยอดรวม</th>
          <th style="padding:10px 12px;text-align:center;font-size:11px;color:#94a3b8;font-weight:600;text-transform:uppercase">สถานะ</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
    <div style="margin-top:20px;padding-top:14px;border-top:2px solid #1e293b;display:flex;justify-content:space-between;align-items:flex-end">
      <div>
        <p style="margin:0;font-size:12px;color:#64748b">ทั้งหมด ${reqs.length} รายการ &nbsp;·&nbsp; จ่ายของแล้ว ${dispatchedReqs.length} รายการ</p>
        <p style="margin:4px 0 0;font-size:12px;color:#64748b">ยอดรวมทุกสถานะ: <strong>฿${totalAll.toLocaleString()}</strong></p>
      </div>
      <div style="text-align:right">
        <p style="margin:0;font-size:12px;color:#64748b">ยอดที่ใช้งบจริง (จ่ายของแล้ว)</p>
        <p style="margin:4px 0 0;font-size:26px;font-weight:900;font-family:monospace;color:#f56522">฿${totalApproved.toLocaleString()}</p>
      </div>
    </div>
  </body></html>`;

  const win = window.open('', '_blank', 'width=900,height=700');
  if (win) { win.document.write(html); win.document.close(); setTimeout(() => { win.print(); }, 500); }
  return true;
};

// ============================================
// Fiscal Year Helpers (Single Source of Truth)
// --------------------------------------------
// แก้ปัญหา: เดิมค่า default เดือนเริ่มปีงบกระจายอยู่ 4 ไฟล์ (4 บ้าง 5 บ้าง)
// ทำให้ตัวเลขงบ/ยอดใช้จ่ายไม่ตรงกัน ต่อไปทุกไฟล์ต้อง import จากที่นี่เท่านั้น
// ============================================

// ค่า default เดือนเริ่มต้นปีงบประมาณ (0=ม.ค. ... 11=ธ.ค.)
// 9 = ต.ค. (ปีงบประมาณราชการไทย เริ่ม 1 ต.ค. ถึง 30 ก.ย.)
// *** ปรับค่านี้ที่เดียว มีผลทั้งระบบ ***
export const DEFAULT_FISCAL_START_MONTH = 9; // ต.ค.

// แปลง ค.ศ. → พ.ศ.
export const toBE = (christianYear) => christianYear + 543;

// เดือนเริ่มปีงบ — ใช้ค่ากลางค่าเดียวทุกปี (procurementSettings.global.fiscalStartMonth) เพื่อให้ปีงบต่อกันพอดี ไม่ทับซ้อน/ไม่มีช่องว่าง
// ยังไม่เคยตั้งค่ากลาง → ใช้ค่าเดิมรายปี (ข้อมูลเก่า) → ไม่มีก็ใช้ default (ต.ค.)
// procurementSettings เก็บแบบ { global: { fiscalStartMonth }, [yearKey]: { ... } }
export const getFiscalStartMonth = (procurementSettings, yearKey) => {
  const g = procurementSettings?.global?.fiscalStartMonth;
  if (g !== undefined && g !== null) return Number(g);
  const v = procurementSettings?.[String(yearKey)]?.fiscalStartMonth;
  return (v === undefined || v === null) ? DEFAULT_FISCAL_START_MONTH : Number(v);
};

// ช่วงเดือนของปีงบ (พ.ศ.) ตามเดือนเริ่มต้นและวิธีตั้งชื่อ
// เช่น fsm=9 'end', 2570 → ต.ค. 2569 – ก.ย. 2570 · fsm=4 'start', 2569 → พ.ค. 2569 – เม.ย. 2570
// fromPast=true เมื่อเป็นปีงบแรกของระบบ (เริ่มตั้งแต่อดีต ไม่มีวันเริ่มต้นตายตัว) — startMonth/startBE คือวันเริ่มตามกติกาเท่านั้น
export const fiscalYearRange = (yearKey, fsm, naming = FISCAL_NAMING, first = FISCAL_FIRST_YEAR) => {
  const y = Number(yearKey);
  const fromPast = !!(first && y === Number(first));
  if (fsm === 0) return { startMonth: 0, startBE: y, endMonth: 11, endBE: y, fromPast };
  const startBE = naming === 'start' ? y : y - 1;
  return { startMonth: fsm, startBE, endMonth: (fsm + 11) % 12, endBE: startBE + 1, fromPast };
};

// แปลงเดือนปฏิทิน (0-11) ↔ index ในปีงบ (0 = เดือนเริ่มปีงบ)
export const calToFiscalMonth = (calMonth, fsm) => (calMonth - fsm + 12) % 12;
export const fiscalToCalMonth = (fiscalIndex, fsm) => (fsm + fiscalIndex) % 12;

// คำนวณปีงบประมาณ (พ.ศ.) จากวันที่ใดๆ + เดือนเริ่มปีงบ + วิธีตั้งชื่อ
// วิธีตั้งชื่อปีงบ (ตั้งค่ากลางครั้งเดียว ทั้งระบบอ่านจากที่นี่):
//   'end'   = ตามปีที่ "สิ้นสุด" (ปีงบราชการ) เช่น ต.ค.68 – ก.ย.69 = ปี 69
//   'start' = ตามปีที่ "เริ่ม"           เช่น พ.ค.69 – เม.ย.70 = ปี 69
// เริ่ม ม.ค. (fsm=0) ปีงบ = ปีปฏิทิน ไม่ต่างกัน
// เก็บเป็นค่ากลางระดับโมดูลเพื่อให้ทุกจุดที่เรียก getFiscalYear/isInFiscalYear (30+ จุด) ตรงกันโดยไม่ต้องส่งต่อทีละจุด
// App เป็นผู้ตั้งค่านี้จาก procurementSettings.global.yearNaming ทุกครั้งที่เรนเดอร์
let FISCAL_NAMING = 'end';
export const setFiscalNaming = (v) => { FISCAL_NAMING = v === 'start' ? 'start' : 'end'; };
export const getFiscalNaming = () => FISCAL_NAMING;

// ปีงบแรกของระบบ: ข้อมูลทุกใบที่ลงวันที่ "ก่อน" ปีงบนี้ถูกรวมเข้าปีงบแรกทั้งหมด (ปีงบแรกเริ่มตั้งแต่อดีต)
// เช่น ปีงบแรก = 2569 (พ.ค.69 – เม.ย.70, ตั้งชื่อตามปีที่เริ่ม) → ใบก่อน พ.ค.69 ก็นับเป็นปี 2569 · ว่าง = ไม่รวม ใช้ตามวันที่ล้วน ๆ
let FISCAL_FIRST_YEAR = null;
export const setFiscalFirstYear = (v) => { const n = Number(v); FISCAL_FIRST_YEAR = (v !== null && v !== undefined && v !== '' && Number.isFinite(n) && n > 0) ? n : null; };
export const getFiscalFirstYear = () => FISCAL_FIRST_YEAR;

export const getFiscalYear = (date, fsm, naming = FISCAL_NAMING, first = FISCAL_FIRST_YEAR) => {
  const be = toBE(date.getFullYear());
  let label;
  if (fsm === 0) label = be;
  else {
    const startLabel = date.getMonth() >= fsm ? be : be - 1; // ปี พ.ศ. ที่ปีงบ "เริ่ม"
    label = naming === 'start' ? startLabel : startLabel + 1;
  }
  return (first && label < first) ? first : label;
};

// เช็คว่า timestamp (firestore {seconds}) อยู่ในปีงบ yearKey หรือไม่
// ใช้แทนการเทียบปีปฏิทินตรงๆ — นี่คือหัวใจที่ทำให้ spent ตรงกับงบ
export const isInFiscalYear = (timestamp, yearKey, fsm) => {
  if (!timestamp || !timestamp.seconds) return false;
  const d = new Date(timestamp.seconds * 1000);
  return getFiscalYear(d, fsm) === Number(yearKey);
};

// ============================================
// Spent Helpers (Single Source of Truth)
// --------------------------------------------
// แก้ปัญหา: เดิม "งบที่ใช้ไป" ถูกคำนวณคนละแบบ 5 ที่ (บางที่นับ pending ด้วย
// บางที่อิงปีปฏิทิน บางที่ไม่กรองปีเลย) ทำให้ตัวเลขแต่ละหน้าไม่ตรงกัน
// ต่อไปทุกไฟล์ต้องใช้ sumRequests() เท่านั้น
// ============================================

// ============================================
// สถานะเปิด/ปิดของปีงบ (ที่เดียวทั้งระบบ — ห้ามอ่าน yearClosed ตรง ๆ)
// --------------------------------------------
// ปีงบ ys = procurementSettings[ปี]
//   yearOverride  'open' | 'closed' | ว่าง   สวิตช์ที่แอดมินกด = บังคับทันที ชนะเวลาที่ตั้งไว้
//   schedule      { openAt, closeAt }          เวลาเปิด-ปิดอัตโนมัติ (datetime-local เวลาท้องถิ่น) ว่าง = ไม่จำกัดฝั่งนั้น
//   yearClosed    boolean                      ค่าเดิม/สำเนาของสวิตช์ล่าสุด ใช้เมื่อไม่มีทั้ง override และ schedule
// ลำดับ: override → schedule → yearClosed
// ============================================
export const isPhaseOpen = (phaseObj, now = new Date()) => {
  if (!phaseObj) return false;
  if (phaseObj.manualOverride === true) return true;
  if (phaseObj.manualOverride === false) return false;
  if (!phaseObj.start && !phaseObj.end) return false;
  const today = new Date(now); today.setHours(0, 0, 0, 0);
  const st = phaseObj.start ? new Date(phaseObj.start) : null;
  const en = phaseObj.end ? new Date(phaseObj.end) : null;
  if (st && today < st) return false;
  if (en) { const ee = new Date(en); ee.setHours(23, 59, 59, 999); if (today > ee) return false; }
  return true;
};

// มีการตั้งค่าช่วง (phase) ไว้จริงไหม — ไม่มี = ไม่จำกัด (ถือว่าเปิด)
export const hasPhaseSetting = (p) => !!(p && (p.start || p.end || p.manualOverride != null));

export const hasYearSchedule = (ys) => !!(ys?.schedule && (ys.schedule.openAt || ys.schedule.closeAt));

export const isYearClosed = (ys, now = new Date()) => {
  if (!ys) return false;
  if (ys.yearOverride === 'open') return false;
  if (ys.yearOverride === 'closed') return true;
  if (hasYearSchedule(ys)) {
    const t = now.getTime();
    const { openAt, closeAt } = ys.schedule;
    if (openAt && t < new Date(openAt).getTime()) return true;
    if (closeAt && t > new Date(closeAt).getTime()) return true;
    return false;
  }
  return !!ys.yearClosed;
};

// ปีงบที่ระบบใช้งานอยู่ = "ปีงบที่เปิด" (ไม่ใช่ปีที่ตั้งเองอีกต่อไป)
//   ปีของวันนี้เปิดอยู่ → ใช้ปีนั้น · ไม่เปิด → ปีที่เปิดล่าสุดที่ไม่เกินวันนี้ → ไม่มีก็ปีที่เปิดที่ใกล้สุดข้างหน้า → ไม่มีปีไหนเปิดเลย ใช้ปีของวันนี้
// ผู้สมัครคือปีของวันนี้ + ปีที่มีเอกสารตั้งค่า (ปีที่ไม่เคยตั้งอะไรถือว่าเปิด แต่ต้องเป็นปีของวันนี้ถึงจะถูกเลือก)
export const getOpenFiscalYear = ({ procurementSettings, todayYear, now = new Date() }) => {
  const today = Number(todayYear);
  const first = FISCAL_FIRST_YEAR;
  const set = new Set([today]);
  Object.keys(procurementSettings || {}).forEach(k => { if (/^\d{4}$/.test(k)) set.add(Number(k)); });
  const open = [...set]
    .filter(y => (!first || y >= first) && !isYearClosed(procurementSettings?.[String(y)], now))
    .sort((a, b) => a - b);
  if (open.includes(today)) return today;
  const before = open.filter(y => y < today);
  if (before.length) return before[before.length - 1];
  if (open.length) return open[0];
  return today;
};

// จัดสรรงบ/เปิดเบิก = สวิตช์เปิด-ปิด (ไม่มี/ไม่ได้ตั้ง = เปิด) และต้องไม่ใช่ปีที่ปิดรอบ
export const isBudgetingOpen = (ys, now = new Date()) =>
  !isYearClosed(ys, now) && (!hasPhaseSetting(ys?.phases?.budgeting) || isPhaseOpen(ys.phases.budgeting, now));
export const isRequisitionOpen = (ys, now = new Date()) =>
  !isYearClosed(ys, now) && (!hasPhaseSetting(ys?.phases?.active) || isPhaseOpen(ys.phases.active, now));

// ============================================
// คืน/เปลี่ยนสินค้า (หลังจ่ายของแล้ว)
// --------------------------------------------
// ใบเบิกเดิมไม่ถูกแก้ — เก็บผลการคืน/เปลี่ยนไว้ในใบเดียวกันเป็น
//   returnedQty       {productId: จำนวนที่คืนมาแล้ว (ทุกสภาพ)}
//   returnedStockQty  {productId: จำนวนที่คืนแล้ว "กลับเข้าคลัง" (สภาพดี)}
//   exchangeItems     [รายการสินค้าที่เปลี่ยนให้ พร้อมราคา ณ วันที่เปลี่ยน]
//   exchangeOutQty    {productId: จำนวนที่เปลี่ยนให้}
//   returnAdjustment  ส่วนต่างเงินสุทธิสะสม (ลบ = เครดิตคืนงบ, บวก = เบิกเพิ่ม)
//   returnLog         ประวัติทุกครั้ง
// ปีงบของส่วนปรับยึดตามวันที่ของใบเดิมเสมอ (เครดิตคืนปีที่ถูกหักงบ)
// ============================================
const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
export const roundMoney = round2;

// ยอดสุทธิของใบเบิก = ยอดตอนจ่ายของ + ส่วนปรับจากการคืน/เปลี่ยน
export const netTotal = (r) => (r?.totalPrice || 0) + (r?.returnAdjustment || 0);

// รายการสินค้าที่อยู่กับผู้เบิกจริงตอนนี้ (สุทธิหลังคืน + รวมที่เปลี่ยนให้)
export const getEffectiveItems = (r) => {
  // ใบที่ไม่เคยคืน/เปลี่ยน → ใช้รายการเดิมตรง ๆ (ไม่คำนวณใหม่ ตัวเลขเดิมไม่ขยับ)
  if (!r?.returnedQty && !(r?.exchangeItems || []).length) return r?.items || [];
  const left = { ...(r?.returnedQty || {}) };
  const base = (r?.items || []).map(it => {
    const deduct = Math.min(left[it.productId] || 0, it.quantity || 0);
    left[it.productId] = (left[it.productId] || 0) - deduct;
    const qty = (it.quantity || 0) - deduct;
    const price = it.price ?? (it.quantity ? (it.totalPrice || 0) / it.quantity : 0);
    return { ...it, quantity: qty, totalPrice: round2(price * qty) };
  }).filter(it => it.quantity > 0);
  const extra = (r?.exchangeItems || []).map(it => {
    const deduct = Math.min(left[it.productId] || 0, it.quantity || 0);
    left[it.productId] = (left[it.productId] || 0) - deduct;
    const qty = (it.quantity || 0) - deduct;
    return { ...it, quantity: qty, totalPrice: round2((it.price || 0) * qty) };
  }).filter(it => it.quantity > 0);
  return [...base, ...extra];
};

// รายการที่ "คืนได้" ต่อสินค้า — ราคาต่อหน่วยเป็นค่าเฉลี่ยของยอดที่ถูกหักงบจริง
export const getReturnableLines = (r) => {
  const byPid = {};
  [...(r?.items || []), ...(r?.exchangeItems || [])].forEach(it => {
    const q = it.quantity || 0;
    const price = it.price ?? (q ? (it.totalPrice || 0) / q : 0);
    const e = byPid[it.productId] || (byPid[it.productId] = {
      productId: it.productId, productName: it.productName, unit: it.unit || '', qty: 0, value: 0,
    });
    e.qty += q; e.value += price * q;
  });
  return Object.values(byPid).map(e => ({
    productId: e.productId, productName: e.productName, unit: e.unit,
    totalQty: e.qty,
    returnedQty: (r?.returnedQty || {})[e.productId] || 0,
    maxQty: Math.max(0, e.qty - ((r?.returnedQty || {})[e.productId] || 0)),
    unitPrice: e.qty ? round2(e.value / e.qty) : 0,
  }));
};

// จำนวนที่ออกจากคลังจริงของสินค้าหนึ่งในใบเบิก (สุทธิ: ลบที่คืนเข้าคลัง บวกที่เปลี่ยนให้)
export const netOutQty = (r, pid) => {
  const base = (r?.items || []).reduce((s, i) => (i.productId === pid ? s + (i.quantity || 0) : s), 0);
  return base - ((r?.returnedStockQty || {})[pid] || 0) + ((r?.exchangeOutQty || {})[pid] || 0);
};

// "ใช้งบไปแล้วจริง" = จ่ายของออกไปแล้วเท่านั้น
export const SPENT_STATUSES = ['DISPATCHED'];

// "ผูกพันงบแล้ว" = รวมใบที่ยังค้างในระบบด้วย — ใช้ตอนเช็คว่าใบใหม่จะทำให้งบเกินไหม
export const COMMITTED_STATUSES = ['pending', 'APPROVED', 'DISPATCHED'];

// รวมยอดใบเบิก — กรองตามแผนก / ปีงบ / สถานะ ได้ทั้งหมด
// dept    : ไม่ระบุ = ทุกแผนก
// yearKey : ไม่ระบุ = ทุกปี (ระบุแล้วต้องส่ง fsm มาด้วย)
export const sumRequests = (requests, { dept, yearKey, fsm, statuses = SPENT_STATUSES } = {}) =>
  (requests || []).reduce((sum, r) => {
    if (!statuses.includes(r.status)) return sum;
    if (dept && r.dept !== dept) return sum;
    if (yearKey !== undefined && yearKey !== null && !isInFiscalYear(r.timestamp, yearKey, fsm)) return sum;
    return sum + netTotal(r);
  }, 0);

// ============================================
// ใบเบิกใบหนึ่ง "นับงบปีไหน" — ดูจากวันที่ของใบเท่านั้น ไม่ใช่ปีหลักของระบบ
// ใช้ตอนส่ง/ส่งใหม่ เพื่อเช็กงบเกิน และเช็กว่าปีงบของวันที่นั้นเปิดรับใบเบิกอยู่ไหม
//   date   วันที่ของใบ (Date)     fsm  เดือนเริ่มปีงบ (ค่ากลาง)
//   excludeId  ไม่นับใบนี้ซ้ำ (เช่นตอนส่งใหม่ที่ใบเดิมยังอยู่ในรายการ)
// ============================================
export const getBillBudgetContext = ({ date, dept, fsm, requests, procurementSettings, yearlyQuotas, departments, excludeId, statuses = COMMITTED_STATUSES }) => {
  const yearKey = String(getFiscalYear(date, fsm));
  const ys = procurementSettings?.[yearKey];
  const quota = yearlyQuotas?.[`${dept}_${yearKey}`]?.quota ?? departments?.[dept]?.quota ?? 0;
  const committed = sumRequests((requests || []).filter(r => r.id !== excludeId), { dept, yearKey, fsm, statuses });
  return { yearKey, quota, committed, open: isRequisitionOpen(ys), closed: isYearClosed(ys) };
};

// ============================================
// บีบอัดรูปสินค้าก่อนเก็บลง Firestore
// --------------------------------------------
// รูปถูกเก็บเป็น base64 อยู่ในเอกสารสินค้า และ Firestore จำกัดเอกสารละ 1MB
// จึงต้องบีบให้เล็กจริง ไม่ใช่แค่ย่อขนาดครั้งเดียวแล้วหวังว่าจะพอ:
//   1. ย่อด้านยาวสุดเหลือ maxPx
//   2. เข้ารหัสเป็น WebP (เล็กกว่า JPEG ~25-35% ที่คุณภาพตาเปล่าเท่ากัน)
//      เบราว์เซอร์ไหนไม่รองรับ toDataURL('image/webp') จะคืน PNG มา → ตกไปใช้ JPEG แทน
//   3. ถ้ายังเกินเป้า ไล่ลดคุณภาพลงทีละขั้น แล้วค่อยย่อขนาดซ้ำเป็นทางเลือกสุดท้าย
// คืน { dataUrl, kb, w, h } เพื่อให้ผู้เรียกเช็คงบขนาดรวมได้
// ============================================
export const dataUrlKB = (dataUrl) => Math.round((dataUrl?.length || 0) * 0.75 / 1024);

// รูปหน้าปกของสินค้า — images[] คือที่เก็บจริง ส่วน imageUrl เป็นของเก่าที่เคยสำเนาซ้ำไว้
export const productImage = (product) => product?.images?.[0] || product?.imageUrl || '';

// รูปของรายการในใบเบิก/ใบขาย — ดึงจากสินค้าจริงด้วย productId
// ใบเก่าที่เคยฝัง base64 ไว้ในรายการยังใช้ค่านั้นได้ต่อ (ไม่ต้องแก้ข้อมูลเดิม)
export const itemImage = (item, products) =>
  productImage((products || []).find(p => p.id === item?.productId)) || item?.imageUrl || '';

// Firestore เก็บได้เอกสารละ 1MB — เกินแล้วเขียนไม่ผ่านทั้งเอกสาร
export const FIRESTORE_DOC_LIMIT_KB = 1024;
// เพดานรูปต่อสินค้า 1 ตัว — กันไว้ต่ำกว่าลิมิตจริง เผื่อฟิลด์อื่นและ metadata
export const PRODUCT_IMAGE_BUDGET_KB = 750;

// ประเมินขนาดเอกสารก่อนส่งขึ้น Firestore — ใช้เป็นด่านสุดท้ายก่อนเขียน
// นับ UTF-8 จริง เพราะข้อความไทย 1 ตัวกิน 3 ไบต์ ไม่ใช่ 1
export const estimateDocKB = (obj) => {
  let bytes = 0;
  const walk = (v) => {
    if (v === null || v === undefined) return;
    if (typeof v === 'string') { bytes += new Blob([v]).size; return; }
    if (typeof v === 'number') { bytes += 8; return; }
    if (typeof v === 'boolean') { bytes += 1; return; }
    if (Array.isArray(v)) { v.forEach(walk); return; }
    if (typeof v === 'object') {
      for (const [k, val] of Object.entries(v)) { bytes += new Blob([k]).size + 1; walk(val); }
    }
  };
  walk(obj);
  return Math.round(bytes / 1024);
};

export const compressImageFile = (file, { maxPx = 720, targetKB = 110, minQuality = 0.4 } = {}) =>
  new Promise((resolve, reject) => {
    if (!file?.type?.startsWith('image/')) return reject(new Error('กรุณาเลือกไฟล์รูปภาพเท่านั้น'));
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('อ่านไฟล์ไม่สำเร็จ'));
    reader.onload = (ev) => {
      const img = new Image();
      img.onerror = () => reject(new Error('ไฟล์รูปเสียหรือเปิดไม่ได้'));
      img.onload = () => {
        // เข้ารหัสที่ขนาด/คุณภาพหนึ่ง ๆ — เช็คว่าเบราว์เซอร์ให้ WebP จริงไหม
        const encode = (px, q) => {
          let w = img.width, h = img.height;
          if (w > px || h > px) {
            if (w >= h) { h = Math.max(1, Math.round(h * px / w)); w = px; }
            else { w = Math.max(1, Math.round(w * px / h)); h = px; }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w; canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#fff';           // กันพื้นโปร่งใสกลายเป็นดำตอนแปลงเป็น JPEG
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          let out = canvas.toDataURL('image/webp', q);
          if (!out.startsWith('data:image/webp')) out = canvas.toDataURL('image/jpeg', q);
          return { dataUrl: out, kb: dataUrlKB(out), w, h };
        };

        let best = null;
        for (const px of [maxPx, Math.round(maxPx * 0.75), Math.round(maxPx * 0.55)]) {
          for (let q = 0.82; q >= minQuality - 0.001; q -= 0.12) {
            const r = encode(px, q);
            if (!best || r.kb < best.kb) best = r;
            if (r.kb <= targetKB) return resolve(r);
          }
        }
        resolve(best); // บีบสุดแล้วยังเกินเป้า — คืนอันที่เล็กที่สุด ให้ผู้เรียกตัดสินใจต่อ
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });

// ============================================
// บัญชีเดินสินค้ารายตัว — คำนวณย้อนจากใบเบิก/การขายจริง
// --------------------------------------------
// ฟิลด์ totalReceived ที่เก็บใน products เชื่อไม่ได้กับของเก่า เพราะระบบเดิมไม่เคยบันทึกยอดรับเข้า
// จึงคำนวณสดจากการเคลื่อนไหวจริงแทน:
//
//   รับเข้าทั้งหมด = ของที่เหลือในคลัง + ของที่ออกจากคลังไปแล้ว
//
// "ออกจากคลังแล้ว" นับจาก:
//   - ใบเบิกสถานะ pending / APPROVED / DISPATCHED  (สต๊อกถูกตัดตั้งแต่ตอนส่งใบ ไม่ใช่ตอนอนุมัติ)
//   - ใบที่จ่ายของไปแล้ว (มี dispatchedAt) แม้ภายหลังจะถูกยกเลิก — ของไม่ได้กลับเข้าคลัง
//   - รายการขายทุกใบ (ตัดสต๊อกทันทีที่บันทึก)
// ใบที่ rejected/canceled ก่อนจ่ายของไม่นับ เพราะระบบคืนของเข้าคลังให้แล้ว
// ============================================
export const getStockLedger = (product, requests = [], sales = []) => {
  const stock = product?.stock || 0;
  const pid = product?.id;
  if (!pid) return { stock, issued: 0, received: stock };

  const qtyOf = (items) =>
    (items || []).reduce((s, i) => (i.productId === pid ? s + (i.quantity || 0) : s), 0);

  // ใบที่คืน/เปลี่ยนแล้วนับสุทธิ (ลบที่คืนเข้าคลัง บวกที่เปลี่ยนให้)
  const fromRequests = (requests || []).reduce((sum, r) => {
    const leftWarehouse = COMMITTED_STATUSES.includes(r.status) || !!r.dispatchedAt;
    return leftWarehouse ? sum + netOutQty(r, pid) : sum;
  }, 0);
  const fromSales = (sales || []).reduce((sum, s) => sum + qtyOf(s.items), 0);

  const issued = fromRequests + fromSales;
  return { stock, issued, received: stock + issued, issuedFromRequests: fromRequests, issuedFromSales: fromSales };
};

// ============================================
// Admin Batch Helpers (งบ admin จากสินค้าเซ็ตเก่า)
// --------------------------------------------
// หลักการ: งบ admin ของแต่ละเซ็ต = มูลค่าสินค้าคงเหลือในเซ็ตนั้น
// "สินค้าหมด งบหมดตาม" → คำนวณสดจากสต๊อกจริง ไม่ใช่ตัวเลขที่ลดมือ
// ทำให้งบกับของไม่มีทางหลุดจากกัน และงบ admin จะไม่หมดก่อนของ
// ============================================

// หา batch ของสินค้าชิ้นหนึ่ง (ถ้าไม่ผูก batch = สินค้าปกติ คืน null)
export const findProductBatch = (adminBatches, product) =>
  product?.adminBatchId
    ? (adminBatches || []).find(b => b.id === product.adminBatchId) || null
    : null;

// มูลค่าคงเหลือของ "เซ็ต" หนึ่งๆ = Σ (สต๊อกคงเหลือของสินค้าในเซ็ต × ราคาตีมูลค่า/หน่วย)
// derived จาก products จริง → สต๊อกลด งบลดตามทันทีอัตโนมัติ
export const getBatchRemainingValue = (batch, products) => {
  if (!batch) return 0;
  return (batch.items || []).reduce((sum, it) => {
    const p = (products || []).find(prod => prod.id === it.productId);
    const stock = p ? (p.stock || 0) : 0;
    const unitValue = it.unitValue ?? 0;
    return sum + stock * unitValue;
  }, 0);
};

// งบ admin รวมของ "ปี" หนึ่งๆ (สด) = Σ มูลค่าคงเหลือของทุกเซ็ตในปีนั้น
export const getAdminBudgetByYear = (adminBatches, products, batchYear) =>
  (adminBatches || [])
    .filter(b => String(b.batchYear) === String(batchYear))
    .reduce((sum, b) => sum + getBatchRemainingValue(b, products), 0);

// มูลค่าตีรวมตอนนำเข้า (ทุนเริ่มต้น) ของปีนั้น — ไว้เทียบกับคงเหลือ
export const getAdminInitialByYear = (adminBatches, batchYear) =>
  (adminBatches || [])
    .filter(b => String(b.batchYear) === String(batchYear))
    .reduce((sum, b) => sum + (b.initialValue || 0), 0);