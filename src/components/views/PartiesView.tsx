import React, { useState } from 'react';
import { Edit2, Plus, Trash2 } from 'lucide-react';
import type { Customer, PermKey, PharmacyDB, Supplier } from '../../types/pharmacy';
import { fmtMoney, todayStr } from '../../utils/format';
import { DraggableModal } from '../DraggableModal';

interface PartiesViewProps {
  db: PharmacyDB;
  isAdmin: boolean;
  hasPerm: (k: PermKey) => boolean;
  onSaveCustomer: (c: Partial<Customer>) => Promise<void>;
  onDeleteCustomer: (id: number) => void;
  onSaveSupplier: (s: Partial<Supplier>) => Promise<void>;
  onDeleteSupplier: (id: number) => void;
  onAlert: (msg: string) => void;
}

export const PartiesView: React.FC<PartiesViewProps> = ({
  db,
  isAdmin,
  hasPerm,
  onSaveCustomer,
  onDeleteCustomer,
  onSaveSupplier,
  onDeleteSupplier,
  onAlert,
}) => {
  const [sub, setSub] = useState<'clients' | 'suppliers'>(hasPerm('clients') ? 'clients' : 'suppliers');
  const [custModal, setCustModal] = useState<Partial<Customer> | null>(null);
  const [supModal, setSupModal] = useState<Partial<Supplier> | null>(null);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5">
          {hasPerm('clients') && (
            <button type="button" onClick={() => setSub('clients')} className={`min-h-[42px] px-4 rounded-xl text-xs font-bold ${sub === 'clients' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}>
              Clients ({db.customers.length})
            </button>
          )}
          {hasPerm('suppliers') && (
            <button type="button" onClick={() => setSub('suppliers')} className={`min-h-[42px] px-4 rounded-xl text-xs font-bold ${sub === 'suppliers' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}>
              Suppliers ({db.suppliers.length})
            </button>
          )}
        </div>
        {sub === 'clients' ? (
          <button type="button" onClick={() => setCustModal({ name: '', phone: '', address: '', due: 0, joinedDate: todayStr() })} className="min-h-[44px] px-4 rounded-xl bg-teal-700 text-white text-xs font-bold flex items-center gap-1.5">
            <Plus className="w-4 h-4" /> Add Client
          </button>
        ) : (
          <button type="button" onClick={() => setSupModal({ name: '', company: '', phone: '', address: '', due: 0, joinedDate: todayStr() })} className="min-h-[44px] px-4 rounded-xl bg-teal-700 text-white text-xs font-bold flex items-center gap-1.5">
            <Plus className="w-4 h-4" /> Add Supplier
          </button>
        )}
      </div>

      {sub === 'clients' ? (
        <div className="space-y-2">
          {db.customers.map(c => (
            <div key={c.id} className="bg-white rounded-2xl border border-slate-200 p-3.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="font-bold text-sm text-slate-900 truncate">{c.code} · {c.name}</div>
                <div className="text-xs text-slate-500">{c.phone || 'No phone'} {c.address ? `· ${c.address}` : ''}</div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className={`font-extrabold text-sm tabular-nums ${c.due > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                  Due: {fmtMoney(c.due)}
                </span>
                <button type="button" onClick={() => setCustModal({ ...c })} className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl bg-slate-100"><Edit2 className="w-4 h-4" /></button>
                {isAdmin && <button type="button" onClick={() => onDeleteCustomer(c.id)} className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl bg-rose-50 text-rose-600"><Trash2 className="w-4 h-4" /></button>}
              </div>
            </div>
          ))}
          {!db.customers.length && <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-400">No clients added yet.</div>}
        </div>
      ) : (
        <div className="space-y-2">
          {db.suppliers.map(s => (
            <div key={s.id} className="bg-white rounded-2xl border border-slate-200 p-3.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="font-bold text-sm text-slate-900 truncate">{s.code} · {s.name}</div>
                <div className="text-xs text-slate-500">{s.company || '-'} · {s.phone || 'No phone'}</div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className={`font-extrabold text-sm tabular-nums ${s.due > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                  Due: {fmtMoney(s.due)}
                </span>
                <button type="button" onClick={() => setSupModal({ ...s })} className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl bg-slate-100"><Edit2 className="w-4 h-4" /></button>
                {isAdmin && <button type="button" onClick={() => onDeleteSupplier(s.id)} className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl bg-rose-50 text-rose-600"><Trash2 className="w-4 h-4" /></button>}
              </div>
            </div>
          ))}
          {!db.suppliers.length && <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-400">No suppliers added yet.</div>}
        </div>
      )}

      <DraggableModal open={!!custModal} onClose={() => setCustModal(null)} title={custModal?.id ? 'Edit Client' : 'Add Client'} maxWidthClass="max-w-md" zIndex={90}>
        {custModal && (
          <form onSubmit={async e => {
            e.preventDefault();
            if (!custModal.name?.trim()) return onAlert('ক্লায়েন্টের নাম দিন!');
            await onSaveCustomer(custModal);
            setCustModal(null);
          }} className="space-y-2.5 text-xs">
            <input required placeholder="Client Name *" value={custModal.name || ''} onChange={e => setCustModal({ ...custModal, name: e.target.value })} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3" />
            <input placeholder="Phone" value={custModal.phone || ''} onChange={e => setCustModal({ ...custModal, phone: e.target.value })} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3" />
            <input placeholder="Address" value={custModal.address || ''} onChange={e => setCustModal({ ...custModal, address: e.target.value })} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3" />
            <label className="block">
              <span className="text-[11px] font-bold text-slate-600">Current / Opening Due (৳)</span>
              <input type="number" step="0.01" value={custModal.due ?? 0} onChange={e => setCustModal({ ...custModal, due: Number(e.target.value) })} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3" />
            </label>
            <button type="submit" className="w-full min-h-[46px] rounded-xl bg-teal-700 text-white font-bold text-sm">Save Client</button>
          </form>
        )}
      </DraggableModal>

      <DraggableModal open={!!supModal} onClose={() => setSupModal(null)} title={supModal?.id ? 'Edit Supplier' : 'Add Supplier'} maxWidthClass="max-w-md" zIndex={90}>
        {supModal && (
          <form onSubmit={async e => {
            e.preventDefault();
            if (!supModal.name?.trim()) return onAlert('সাপ্লায়ারের নাম দিন!');
            await onSaveSupplier(supModal);
            setSupModal(null);
          }} className="space-y-2.5 text-xs">
            <input required placeholder="Supplier / Rep Name *" value={supModal.name || ''} onChange={e => setSupModal({ ...supModal, name: e.target.value })} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3" />
            <input placeholder="Company Name" value={supModal.company || ''} onChange={e => setSupModal({ ...supModal, company: e.target.value })} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3" />
            <input placeholder="Phone" value={supModal.phone || ''} onChange={e => setSupModal({ ...supModal, phone: e.target.value })} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3" />
            <input placeholder="Address" value={supModal.address || ''} onChange={e => setSupModal({ ...supModal, address: e.target.value })} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3" />
            <label className="block">
              <span className="text-[11px] font-bold text-slate-600">Payable / Opening Due (৳)</span>
              <input type="number" step="0.01" value={supModal.due ?? 0} onChange={e => setSupModal({ ...supModal, due: Number(e.target.value) })} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3" />
            </label>
            <button type="submit" className="w-full min-h-[46px] rounded-xl bg-teal-700 text-white font-bold text-sm">Save Supplier</button>
          </form>
        )}
      </DraggableModal>
    </div>
  );
};
