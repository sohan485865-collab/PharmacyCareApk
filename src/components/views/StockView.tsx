import React, { useMemo, useState } from 'react';
import { Edit2, Plus, Search, Trash2 } from 'lucide-react';
import type { Medicine, PharmacyDB } from '../../types/pharmacy';
import { dUntil, fmtMoney } from '../../utils/format';
import { DraggableModal } from '../DraggableModal';

interface StockViewProps {
  db: PharmacyDB;
  isAdmin: boolean;
  onSaveMed: (med: Partial<Medicine>) => Promise<void>;
  onDeleteMed: (id: number) => void;
  onSaveOpeningStock: (medId: number, qty: number, buyPrice: number, sellPrice: number, expiry: string) => Promise<void>;
  onAlert: (msg: string) => void;
}

export const StockView: React.FC<StockViewProps> = ({
  db,
  isAdmin,
  onSaveMed,
  onDeleteMed,
  onSaveOpeningStock,
  onAlert,
}) => {
  const [sub, setSub] = useState<'active' | 'low' | 'exp' | 'catalog'>('active');
  const [query, setQuery] = useState('');
  const [editModal, setEditModal] = useState<Partial<Medicine> | null>(null);
  const [opModal, setOpModal] = useState<Medicine | null>(null);
  const [opQty, setOpQty] = useState('');
  const [opBuy, setOpBuy] = useState('');
  const [opSell, setOpSell] = useState('');
  const [opExp, setOpExp] = useState('');

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = db.medicines;
    if (sub === 'active') list = list.filter(m => !m.isCatalog || m.stockPcs > 0);
    else if (sub === 'low') list = list.filter(m => !m.isCatalog && m.stockPcs < 20);
    else if (sub === 'exp') list = list.filter(m => m.stockPcs > 0 && dUntil(m.expiry) <= 30);

    if (q) {
      list = list.filter(
        m =>
          m.name.toLowerCase().includes(q) ||
          m.brand.toLowerCase().includes(q) ||
          m.generic.toLowerCase().includes(q) ||
          m.code.toLowerCase().includes(q) ||
          (m.barcode || '').toLowerCase().includes(q)
      );
    }
    return list.slice(0, 120);
  }, [db.medicines, sub, query]);

  const handleSaveMedForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editModal?.name?.trim()) return onAlert('ওষুধের নাম দিন!');
    await onSaveMed(editModal);
    setEditModal(null);
  };

  const handleSaveOpening = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!opModal) return;
    await onSaveOpeningStock(
      opModal.id,
      Math.max(0, Number(opQty) || 0),
      Math.max(0, Number(opBuy) || 0),
      Math.max(0, Number(opSell) || 0),
      opExp || opModal.expiry
    );
    setOpModal(null);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'active', label: 'In Stock / Shop' },
            { id: 'low', label: 'Low (<20)' },
            { id: 'exp', label: 'Expiring (≤30d)' },
            { id: 'catalog', label: `BD Catalog (${db.medicines.length})` },
          ].map(t => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSub(t.id as typeof sub)}
              className={`min-h-[40px] px-3 rounded-xl text-xs font-bold ${
                sub === t.id ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() =>
            setEditModal({
              name: '',
              brand: '',
              generic: '',
              buyPrice: 0,
              sellPrice: 0,
              stockPcs: 0,
              pcsPerBox: 10,
              expiry: '2028-12-31',
            })
          }
          className="min-h-[44px] px-4 rounded-xl bg-teal-700 text-white text-xs font-bold flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" /> Add Medicine
        </button>
      </div>

      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search medicine name, generic, brand, code or barcode..."
          className="w-full min-h-[44px] pl-10 pr-3 rounded-xl border border-slate-300 bg-white text-sm"
        />
      </div>

      <div className="space-y-2">
        {rows.map(m => {
          const days = dUntil(m.expiry);
          return (
            <div key={m.id} className="bg-white rounded-2xl border border-slate-200 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="font-bold text-sm text-slate-900 truncate">{m.name}</div>
                <div className="text-xs text-slate-500 truncate">
                  {m.code} · {m.brand || '-'} · {m.generic || '-'}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                  Buy: {fmtMoney(m.buyPrice)} · MRP: {fmtMoney(m.sellPrice)} · Exp:{' '}
                  <span className={days <= 30 ? 'text-rose-600 font-bold' : ''}>{m.expiry}</span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <span className={`px-2.5 py-1.5 rounded-xl text-xs font-extrabold tabular-nums ${
                  m.stockPcs <= 0 ? 'bg-slate-100 text-slate-600' : m.stockPcs < 20 ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-emerald-800'
                }`}>
                  Stock: {m.stockPcs}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setOpModal(m);
                    setOpQty(String(m.stockPcs));
                    setOpBuy(String(m.buyPrice));
                    setOpSell(String(m.sellPrice));
                    setOpExp(m.expiry);
                  }}
                  className="min-h-[38px] px-3 rounded-xl bg-teal-50 text-teal-800 text-xs font-bold"
                >
                  Opening Stock
                </button>
                <button
                  type="button"
                  onClick={() => setEditModal({ ...m })}
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl bg-slate-100 text-slate-700"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => onDeleteMed(m.id)}
                    className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl bg-rose-50 text-rose-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
        {rows.length === 0 && (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-400">
            No medicines match this filter.
          </div>
        )}
      </div>

      {/* Add / Edit Medicine Modal */}
      <DraggableModal
        open={!!editModal}
        onClose={() => setEditModal(null)}
        title={editModal?.id ? `Edit Medicine · ${editModal.code}` : 'Add New Medicine'}
        maxWidthClass="max-w-lg"
        zIndex={90}
      >
        {editModal && (
          <form onSubmit={handleSaveMedForm} className="space-y-2.5 text-xs">
            <input required placeholder="Medicine Name *" value={editModal.name || ''} onChange={e => setEditModal({ ...editModal, name: e.target.value })} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3" />
            <div className="grid grid-cols-2 gap-2">
              <input placeholder="Brand / Company" value={editModal.brand || ''} onChange={e => setEditModal({ ...editModal, brand: e.target.value })} className="min-h-[42px] rounded-xl border border-slate-300 px-3" />
              <input placeholder="Generic Name" value={editModal.generic || ''} onChange={e => setEditModal({ ...editModal, generic: e.target.value })} className="min-h-[42px] rounded-xl border border-slate-300 px-3" />
              <input placeholder="Barcode" value={editModal.barcode || ''} onChange={e => setEditModal({ ...editModal, barcode: e.target.value })} className="min-h-[42px] rounded-xl border border-slate-300 px-3" />
              <input placeholder="Batch" value={editModal.batch || ''} onChange={e => setEditModal({ ...editModal, batch: e.target.value })} className="min-h-[42px] rounded-xl border border-slate-300 px-3" />
              <label className="block">
                <span className="text-[10px] font-bold text-slate-500">Buy Price</span>
                <input type="number" step="0.01" value={editModal.buyPrice ?? 0} onChange={e => setEditModal({ ...editModal, buyPrice: Number(e.target.value) })} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3" />
              </label>
              <label className="block">
                <span className="text-[10px] font-bold text-slate-500">Sell Price (MRP)</span>
                <input type="number" step="0.01" value={editModal.sellPrice ?? 0} onChange={e => setEditModal({ ...editModal, sellPrice: Number(e.target.value) })} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3" />
              </label>
              <label className="block">
                <span className="text-[10px] font-bold text-slate-500">Stock Pcs</span>
                <input type="number" value={editModal.stockPcs ?? 0} onChange={e => setEditModal({ ...editModal, stockPcs: Number(e.target.value) })} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3" />
              </label>
              <label className="block">
                <span className="text-[10px] font-bold text-slate-500">Expiry Date</span>
                <input type="date" value={editModal.expiry || '2028-12-31'} onChange={e => setEditModal({ ...editModal, expiry: e.target.value })} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3" />
              </label>
            </div>
            <button type="submit" className="w-full min-h-[46px] rounded-xl bg-teal-700 text-white font-bold text-sm">Save Medicine</button>
          </form>
        )}
      </DraggableModal>

      {/* Opening Stock Modal */}
      <DraggableModal
        open={!!opModal}
        onClose={() => setOpModal(null)}
        title={`Opening Stock · ${opModal?.name || ''}`}
        maxWidthClass="max-w-md"
        zIndex={95}
      >
        <form onSubmit={handleSaveOpening} className="space-y-2.5 text-xs">
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="text-[11px] font-bold text-slate-600">Current / Opening Qty</span>
              <input type="number" min={0} value={opQty} onChange={e => setOpQty(e.target.value)} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3" />
            </label>
            <label className="block">
              <span className="text-[11px] font-bold text-slate-600">Expiry Date</span>
              <input type="date" value={opExp} onChange={e => setOpExp(e.target.value)} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3" />
            </label>
            <label className="block">
              <span className="text-[11px] font-bold text-slate-600">Buy Rate</span>
              <input type="number" step="0.01" value={opBuy} onChange={e => setOpBuy(e.target.value)} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3" />
            </label>
            <label className="block">
              <span className="text-[11px] font-bold text-slate-600">MRP / Sell Rate</span>
              <input type="number" step="0.01" value={opSell} onChange={e => setOpSell(e.target.value)} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3" />
            </label>
          </div>
          <button type="submit" className="w-full min-h-[46px] rounded-xl bg-teal-700 text-white font-bold text-sm">Update Opening Stock</button>
        </form>
      </DraggableModal>
    </div>
  );
};
