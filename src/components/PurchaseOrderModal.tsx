import React, { useEffect, useMemo, useState } from 'react';
import { Search, Trash2 } from 'lucide-react';
import type { LineItem, Medicine, PharmacyDB, POStatus, PurchaseOrder } from '../types/pharmacy';
import { calcLineTotal, todayStr } from '../utils/format';
import { DraggableModal } from './DraggableModal';

interface PurchaseOrderModalProps {
  open: boolean;
  db: PharmacyDB;
  editPO?: PurchaseOrder | null;
  onClose: () => void;
  onSavePO: (po: Partial<PurchaseOrder>) => Promise<void>;
  onAlert: (msg: string) => void;
}

export const PurchaseOrderModal: React.FC<PurchaseOrderModalProps> = ({
  open,
  db,
  editPO,
  onClose,
  onSavePO,
  onAlert,
}) => {
  const [supplierId, setSupplierId] = useState<number | ''>('');
  const [date, setDate] = useState(todayStr());
  const [expectedDate, setExpectedDate] = useState('');
  const [status, setStatus] = useState<POStatus>('Pending');
  const [note, setNote] = useState('');
  const [discount, setDiscount] = useState('0');
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<LineItem[]>([]);

  useEffect(() => {
    if (!open) return;
    if (editPO) {
      setSupplierId(editPO.supplierId);
      setDate(editPO.date.split('T')[0]);
      setExpectedDate(editPO.expectedDate || '');
      setStatus(editPO.status);
      setNote(editPO.note || '');
      setDiscount(String(editPO.discount || 0));
      setItems(editPO.items.map(i => ({ ...i })));
    } else {
      setSupplierId(db.suppliers[0]?.id || '');
      setDate(todayStr());
      setExpectedDate('');
      setStatus('Pending');
      setNote('');
      setDiscount('0');
      setItems([]);
    }
    setQuery('');
  }, [open, editPO, db.suppliers]);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = db.medicines;
    if (!q) return list.filter(m => !m.isCatalog || m.stockPcs < 20).slice(0, 12);
    const out: Medicine[] = [];
    for (let i = 0; i < list.length && out.length < 20; i++) {
      const m = list[i];
      if (
        m.name.toLowerCase().includes(q) ||
        m.brand.toLowerCase().includes(q) ||
        m.generic.toLowerCase().includes(q)
      ) {
        out.push(m);
      }
    }
    return out;
  }, [query, db.medicines]);

  const total = useMemo(() => {
    const sub = items.reduce((a, b) => a + calcLineTotal(b), 0);
    return Math.max(0, Number((sub - (Number(discount) || 0)).toFixed(2)));
  }, [items, discount]);

  const addMed = (m: Medicine) => {
    setItems(prev => {
      const idx = prev.findIndex(x => x.id === m.id);
      if (idx > -1) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + 1 };
        return next;
      }
      return [...prev, { id: m.id, name: m.name, brand: m.brand, generic: m.generic, qty: 10, price: m.buyPrice || 0, discPct: 0 }];
    });
  };

  const handleSave = async () => {
    if (!supplierId) return onAlert('সাপ্লায়ার সিলেক্ট করুন!');
    if (!items.length) return onAlert('অন্তত একটি ওষুধ যোগ করুন!');
    await onSavePO({
      id: editPO?.id,
      supplierId: Number(supplierId),
      date,
      expectedDate,
      status,
      note,
      discount: Number(discount) || 0,
      total,
      items,
    });
    onClose();
  };

  return (
    <DraggableModal
      open={open}
      onClose={onClose}
      title={editPO ? `Edit PO · ${editPO.poNo}` : 'Create Purchase Order (PO)'}
      maxWidthClass="max-w-3xl"
      zIndex={75}
      footer={
        <div className="flex items-center justify-between gap-2">
          <div className="text-sm font-bold text-slate-900 tabular-nums">Order Total: ৳{total.toFixed(2)}</div>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="min-h-[44px] px-4 rounded-xl border border-slate-300 bg-white text-xs font-bold">Cancel</button>
            <button type="button" onClick={handleSave} className="min-h-[44px] px-5 rounded-xl bg-teal-700 text-white text-xs font-bold">Save PO</button>
          </div>
        </div>
      }
    >
      <div className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Supplier *</label>
            <select value={supplierId} onChange={e => setSupplierId(e.target.value ? Number(e.target.value) : '')} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-2.5 text-xs">
              <option value="">-- Select Supplier --</option>
              {db.suppliers.map(s => (
                <option key={s.id} value={s.id}>{s.code} - {s.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Status</label>
            <select value={status} onChange={e => setStatus(e.target.value as POStatus)} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-2.5 text-xs">
              <option value="Pending">Pending</option>
              <option value="Sent">Sent</option>
              <option value="Received">Received</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Order Date</label>
            <input type="date" value={date} onChange={e => setDate(e.target.value)} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-2.5 text-xs" />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Expected Delivery</label>
            <input type="date" value={expectedDate} onChange={e => setExpectedDate(e.target.value)} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-2.5 text-xs" />
          </div>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search medicine to order..."
            className="w-full min-h-[42px] pl-9 pr-3 rounded-xl border border-slate-300 text-xs"
          />
        </div>

        <div className="max-h-32 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          {searchResults.map(m => (
            <button key={m.id} type="button" onClick={() => addMed(m)} className="text-left p-2 rounded-xl border border-slate-200 hover:bg-teal-50 flex justify-between items-center text-xs">
              <span className="font-semibold truncate">{m.name}</span>
              <span className="text-teal-700 font-bold shrink-0 ml-2">Stk:{m.stockPcs}</span>
            </button>
          ))}
        </div>

        <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 max-h-44 overflow-y-auto">
          {items.map((it, idx) => (
            <div key={idx} className="p-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold truncate flex-1 min-w-[140px]">{it.name}</span>
              <div className="flex items-center gap-1.5">
                <input type="number" min={1} value={it.qty} onChange={e => setItems(prev => prev.map((x, i) => i === idx ? { ...x, qty: Math.max(1, Number(e.target.value) || 1) } : x))} className="w-16 min-h-[36px] rounded-lg border border-slate-300 px-1.5 text-right" />
                <input type="number" step="0.01" value={it.price} onChange={e => setItems(prev => prev.map((x, i) => i === idx ? { ...x, price: Math.max(0, Number(e.target.value) || 0) } : x))} className="w-20 min-h-[36px] rounded-lg border border-slate-300 px-1.5 text-right" />
                <button type="button" onClick={() => setItems(prev => prev.filter((_, i) => i !== idx))} className="min-h-[36px] min-w-[36px] flex items-center justify-center text-rose-600"><Trash2 className="w-4 h-4" /></button>
              </div>
            </div>
          ))}
          {!items.length && <div className="p-4 text-center text-xs text-slate-400">No items added to PO yet</div>}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <input type="number" placeholder="Discount" value={discount} onChange={e => setDiscount(e.target.value)} className="min-h-[40px] rounded-xl border border-slate-300 px-3 text-xs" />
          <input type="text" placeholder="Note" value={note} onChange={e => setNote(e.target.value)} className="min-h-[40px] rounded-xl border border-slate-300 px-3 text-xs" />
        </div>
      </div>
    </DraggableModal>
  );
};
