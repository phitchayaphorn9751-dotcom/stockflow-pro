import React, { useState, useMemo } from 'react';
import { X, Plus, Trash2, Package, Calendar, Save, Layers } from 'lucide-react';
import { getAdminBudgetByYear, getAdminInitialByYear } from './utils';

// ============================================
// AdminBatchModal — นำเข้า "เซ็ตสินค้าเก่า" + ตีมูลค่า + ตั้งเป็นงบ admin แยกตามปี
// --------------------------------------------
// ใช้สินค้าที่มีอยู่แล้วใน products (เลือกจาก dropdown) ผูกเข้าเซ็ต
// แต่ละแถว: สินค้า + จำนวน + ราคาตีมูลค่า/หน่วย → lineValue = qty × unitValue
// มูลค่ารวมทั้งเซ็ต = งบ admin เริ่มต้นของปีนั้น
// ============================================
export const AdminBatchModal = ({ show, onClose, onSave, products, adminBatches, lang, currentYear }) => {
  const thisBE = currentYear || (new Date().getFullYear() + 543);
  const [name, setName] = useState('');
  const [batchYear, setBatchYear] = useState(String(thisBE - 1)); // default ปีที่แล้ว (สินค้าเก่า)
  const [rows, setRows] = useState([{ productId: '', qty: '', unitValue: '' }]);

  const addRow = () => setRows(r => [...r, { productId: '', qty: '', unitValue: '' }]);
  const removeRow = (i) => setRows(r => r.filter((_, idx) => idx !== i));
  const updateRow = (i, field, val) => setRows(r => r.map((row, idx) => idx === i ? { ...row, [field]: val } : row));

  // มูลค่ารวมทั้งเซ็ต (preview)
  const totalValue = useMemo(() =>
    rows.reduce((s, row) => s + ((Number(row.qty) || 0) * (Number(row.unitValue) || 0)), 0),
    [rows]
  );

  // ตัวเลือกปี: ย้อนหลัง 3 ปี ถึงปีปัจจุบัน
  const yearOptions = [thisBE - 2, thisBE - 1, thisBE].map(String);

  const handleSubmit = () => {
    const validRows = rows.filter(r => r.productId && Number(r.qty) > 0 && Number(r.unitValue) >= 0);
    if (!name.trim() || validRows.length === 0) return;
    const items = validRows.map(r => {
      const p = products.find(prod => prod.id === r.productId);
      const qty = Number(r.qty);
      const unitValue = Number(r.unitValue);
      return {
        productId: r.productId,
        productName: p?.name || '-',
        qty,
        unitValue,
        lineValue: qty * unitValue,
      };
    });
    onSave({ name: name.trim(), batchYear, items });
    // reset
    setName(''); setBatchYear(String(thisBE - 1)); setRows([{ productId: '', qty: '', unitValue: '' }]);
    onClose();
  };

  if (!show) return null;

  return (
    <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center z-[200] p-4 font-sans animate-in fade-in duration-200">
      <div className="bg-white rounded-[24px] w-full max-w-2xl shadow-2xl animate-in zoom-in-95 duration-200 max-h-[90vh] flex flex-col overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 bg-orange-50 rounded-[14px] flex items-center justify-center text-[#f56522]">
              <Layers size={22} />
            </div>
            <div>
              <h3 className="text-[16px] font-black text-slate-900 uppercase tracking-widest">
                {lang === 'th' ? 'นำเข้าเซ็ตสินค้าเก่า' : 'Import Legacy Batch'}
              </h3>
              <p className="text-[11px] font-bold text-slate-400">
                {lang === 'th' ? 'ตีมูลค่าสินค้าเก่า → ตั้งเป็นงบ admin แยกตามปี' : 'Value legacy stock as admin budget'}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600"><X size={20} /></button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5">
          {/* ชื่อเซ็ต + ปี */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                {lang === 'th' ? 'ชื่อเซ็ต' : 'Batch Name'}
              </label>
              <input value={name} onChange={e => setName(e.target.value)}
                placeholder={lang === 'th' ? 'เช่น สินค้าคงเหลือปี 2568' : 'e.g. Legacy stock 2025'}
                className="w-full bg-slate-50 border border-slate-200 rounded-[12px] px-3.5 py-2.5 text-[14px] font-bold text-slate-900 outline-none focus:border-[#f56522]" />
            </div>
            <div>
              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 flex items-center gap-1">
                <Calendar size={11} /> {lang === 'th' ? 'ปีงบของเซ็ต' : 'Batch Year'}
              </label>
              <select value={batchYear} onChange={e => setBatchYear(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-[12px] px-3.5 py-2.5 text-[14px] font-bold text-slate-900 outline-none focus:border-[#f56522] cursor-pointer">
                {yearOptions.map(y => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>
          </div>

          {/* รายการสินค้าในเซ็ต */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1">
                <Package size={11} /> {lang === 'th' ? 'รายการสินค้า + ตีมูลค่า' : 'Items + Valuation'}
              </label>
              <button onClick={addRow} className="flex items-center gap-1 text-[11px] font-bold text-[#f56522] hover:underline">
                <Plus size={13} /> {lang === 'th' ? 'เพิ่มแถว' : 'Add row'}
              </button>
            </div>

            {/* หัวตาราง */}
            <div className="grid grid-cols-12 gap-2 px-1 mb-1.5">
              <span className="col-span-6 text-[9px] font-black text-slate-400 uppercase">{lang === 'th' ? 'สินค้า' : 'Product'}</span>
              <span className="col-span-2 text-[9px] font-black text-slate-400 uppercase text-center">{lang === 'th' ? 'จำนวน' : 'Qty'}</span>
              <span className="col-span-3 text-[9px] font-black text-slate-400 uppercase text-center">{lang === 'th' ? 'ราคา/หน่วย' : 'Unit ฿'}</span>
              <span className="col-span-1"></span>
            </div>

            <div className="space-y-2">
              {rows.map((row, i) => {
                const line = (Number(row.qty) || 0) * (Number(row.unitValue) || 0);
                return (
                  <div key={i} className="grid grid-cols-12 gap-2 items-center">
                    <div className="col-span-6">
                      <select value={row.productId} onChange={e => updateRow(i, 'productId', e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-[10px] px-2.5 py-2 text-[12px] font-bold text-slate-800 outline-none focus:border-[#f56522] cursor-pointer">
                        <option value="">{lang === 'th' ? '-- เลือกสินค้า --' : '-- Select --'}</option>
                        {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                      </select>
                    </div>
                    <input type="number" min="0" value={row.qty} onChange={e => updateRow(i, 'qty', e.target.value)}
                      className="col-span-2 bg-white border border-slate-200 rounded-[10px] px-2 py-2 text-[12px] font-bold text-center text-slate-800 outline-none focus:border-[#f56522]" />
                    <input type="number" min="0" value={row.unitValue} onChange={e => updateRow(i, 'unitValue', e.target.value)}
                      className="col-span-3 bg-white border border-slate-200 rounded-[10px] px-2 py-2 text-[12px] font-bold text-center text-slate-800 outline-none focus:border-[#f56522]" />
                    <button onClick={() => removeRow(i)} disabled={rows.length === 1}
                      className="col-span-1 flex justify-center text-slate-300 hover:text-rose-500 disabled:opacity-30">
                      <Trash2 size={15} />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* สรุปมูลค่า */}
          <div className="bg-orange-50 border border-orange-100 rounded-[14px] p-4 flex items-center justify-between">
            <span className="text-[12px] font-bold text-slate-600">
              {lang === 'th' ? `งบ admin เริ่มต้น (ปี ${batchYear})` : `Initial admin budget (${batchYear})`}
            </span>
            <span className="text-[22px] font-black text-[#f56522] font-mono">฿{totalValue.toLocaleString()}</span>
          </div>
          <p className="text-[10px] text-slate-400 leading-relaxed">
            {lang === 'th'
              ? '* งบ admin จะลดลงอัตโนมัติเมื่อสินค้าในเซ็ตถูกเบิกหรือขาย เมื่อสินค้าหมด งบจะเป็น 0 เอง'
              : '* Admin budget auto-decreases as items are requisitioned or sold.'}
          </p>
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-slate-100 flex gap-3">
          <button onClick={onClose} className="flex-1 py-3 rounded-[12px] font-black text-slate-500 bg-slate-100 hover:bg-slate-200 text-[12px] uppercase tracking-widest">
            {lang === 'th' ? 'ยกเลิก' : 'Cancel'}
          </button>
          <button onClick={handleSubmit} disabled={!name.trim() || totalValue <= 0}
            className="flex-[2] py-3 rounded-[12px] font-black text-white bg-[#f56522] hover:bg-orange-600 disabled:opacity-40 text-[12px] uppercase tracking-widest flex items-center justify-center gap-2">
            <Save size={15} /> {lang === 'th' ? 'สร้างเซ็ต + ตั้งงบ' : 'Create Batch'}
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================
// AdminBudgetCard — การ์ดแสดงงบ admin แยกตามปี (ใช้ในหน้าคลัง/dashboard)
// ============================================
export const AdminBudgetCard = ({ adminBatches, products, lang }) => {
  // จัดกลุ่มตามปี
  const years = [...new Set((adminBatches || []).map(b => String(b.batchYear)))].sort((a, b) => b.localeCompare(a));
  if (years.length === 0) return null;

  return (
    <div className="bg-white border border-slate-100 rounded-[20px] p-5 shadow-sm">
      <div className="flex items-center gap-2 mb-4">
        <Layers size={16} className="text-[#f56522]" />
        <h3 className="text-[13px] font-black text-slate-800 uppercase tracking-widest">
          {lang === 'th' ? 'งบ Admin (สินค้าเซ็ตเก่า)' : 'Admin Budget (Legacy)'}
        </h3>
      </div>
      <div className="space-y-3">
        {years.map(year => {
          const initial = getAdminInitialByYear(adminBatches, year);
          const remaining = getAdminBudgetByYear(adminBatches, products, year);
          const used = initial - remaining;
          const pct = initial > 0 ? Math.min(100, (used / initial) * 100) : 0;
          return (
            <div key={year} className="bg-slate-50 rounded-[14px] p-3.5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[12px] font-black text-slate-700">{lang === 'th' ? `ปี ${year}` : year}</span>
                <span className="text-[13px] font-black text-[#f56522] font-mono">฿{remaining.toLocaleString()}</span>
              </div>
              <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                <div className="h-full bg-[#f56522] transition-all" style={{ width: `${pct}%` }} />
              </div>
              <div className="flex justify-between mt-1.5 text-[9px] font-bold text-slate-400">
                <span>{lang === 'th' ? 'ใช้ไป' : 'Used'}: ฿{used.toLocaleString()}</span>
                <span>{lang === 'th' ? 'ตั้งต้น' : 'Initial'}: ฿{initial.toLocaleString()}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};