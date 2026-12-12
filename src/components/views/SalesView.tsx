import React, { useMemo, useState } from 'react';
import { Edit2, Lock, Plus, Printer, RotateCcw, Search, Trash2, Unlock } from 'lucide-react';
import type { AccountName, PermKey, PharmacyDB, Sale, SalesReturn } from '../../types/pharmacy';
import { ACCOUNTS, fmtDate, fmtMoney, todayStr } from '../../utils/format';
import { DraggableModal } from '../DraggableModal';

interface SalesViewProps {
  db: PharmacyDB;
  isAdmin: boolean;
  hasPerm: (k: PermKey) => boolean;
  onNewSale: () => void;
  onEditSale: (sale: Sale) => void;
  onDeleteSale: (id: string) => void;
  onToggleLock: (col: 'sales' | 'salesReturns', id: string | number) => void;
  onPrintSale: (sale: Sale) => void;
  onSaveReturn: (ret: Partial<SalesReturn>) => Promise<void>;
  onDeleteReturn: (id: number) => void;
  onAlert: (msg: string) => void;
}

export const SalesView: React.FC<SalesViewProps> = ({
  db,
  isAdmin,
  hasPerm,
  onNewSale,
  onEditSale,
  onDeleteSale,
  onToggleLock,
  onPrintSale,
  onSaveReturn,
  onDeleteReturn,
  onAlert,
}) => {
  const [sub, setSub] = useState<'sales' | 'sr'>(hasPerm('sales') ? 'sales' : 'sr');
  const [query, setQuery] = useState('');
  const [srModalOpen, setSrModalOpen] = useState(false);
  const [srMedId, setSrMedId] = useState<number | ''>('');
  const [srCustId, setSrCustId] = useState<number | ''>('');
  const [srQty, setSrQty] = useState('1');
  const [srAmt, setSrAmt] = useState('');
  const [srMode, setSrMode] = useState<'CashRefund' | 'AdjustDue'>('CashRefund');
  const [srAcc, setSrAcc] = useState<AccountName>('Cash');
  const [srInv, setSrInv] = useState('');
  const [srDate, setSrDate] = useState(todayStr());

  const filteredSales = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return db.sales.slice(0, 120);
    return db.sales.filter(
      s =>
        s.id.toLowerCase().includes(q) ||
        s.customerName.toLowerCase().includes(q) ||
        (s.customerPhone || '').toLowerCase().includes(q)
    );
  }, [db.sales, query]);

  const handleCreateSR = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!srMedId) return onAlert('ওষুধ সিলেক্ট করুন!');
    const qty = Math.max(1, Number(srQty) || 1);
    const amount = Math.max(0, Number(srAmt) || 0);
    await onSaveReturn({
      medId: Number(srMedId),
      customerId: srCustId ? Number(srCustId) : null,
      invoiceId: srInv.trim(),
      qty,
      amount,
      refundMode: srMode,
      account: srAcc,
      date: srDate,
    });
    setSrModalOpen(false);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5">
          {hasPerm('sales') && (
            <button
              type="button"
              onClick={() => setSub('sales')}
              className={`min-h-[42px] px-4 rounded-xl text-xs font-bold ${
                sub === 'sales' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700'
              }`}
            >
              Sales Invoices ({db.sales.length})
            </button>
          )}
          {hasPerm('sr') && (
            <button
              type="button"
              onClick={() => setSub('sr')}
              className={`min-h-[42px] px-4 rounded-xl text-xs font-bold ${
                sub === 'sr' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700'
              }`}
            >
              Sales Return ({db.salesReturns.length})
            </button>
          )}
        </div>
        {sub === 'sales' && hasPerm('sales') ? (
          <button
            type="button"
            onClick={onNewSale}
            className="min-h-[44px] px-4 rounded-xl bg-teal-700 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> New Sale (POS)
          </button>
        ) : (
          hasPerm('sr') && (
            <button
              type="button"
              onClick={() => {
                setSrMedId('');
                setSrQty('1');
                setSrAmt('');
                setSrInv('');
                setSrCustId('');
                setSrDate(todayStr());
                setSrModalOpen(true);
              }}
              className="min-h-[44px] px-4 rounded-xl bg-amber-600 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <RotateCcw className="w-4 h-4" /> New Sales Return
            </button>
          )
        )}
      </div>

      {sub === 'sales' ? (
        <>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search Invoice ID, client name or phone..."
              className="w-full min-h-[44px] pl-10 pr-3 rounded-xl border border-slate-300 bg-white text-sm"
            />
          </div>

          <div className="space-y-2">
            {filteredSales.map(s => (
              <div key={s.id} className="bg-white rounded-2xl border border-slate-200 p-3.5 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                      <span>{s.id}</span>
                      {s.locked && <Lock className="w-3.5 h-3.5 text-amber-600" />}
                    </div>
                    <div className="text-xs text-slate-600 truncate">
                      {s.customerName} {s.customerPhone ? `· ${s.customerPhone}` : ''}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {fmtDate(s.date)} · {s.items.length} items · {s.method}
                    </div>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <div className="font-extrabold text-sm text-slate-900">{fmtMoney(s.total)}</div>
                    <div className="text-[11px] text-emerald-700">Paid: ৳{s.paid.toFixed(0)}</div>
                    {s.due > 0 && <div className="text-[11px] font-bold text-rose-600">Due: ৳{s.due.toFixed(0)}</div>}
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-100">
                  {hasPerm('print_share') && (
                    <button
                      type="button"
                      onClick={() => onPrintSale(s)}
                      className="min-h-[38px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800 flex items-center gap-1"
                    >
                      <Printer className="w-3.5 h-3.5" /> Print / Share
                    </button>
                  )}
                  {!s.locked && (
                    <button
                      type="button"
                      onClick={() => onEditSale(s)}
                      className="min-h-[38px] px-3 rounded-xl bg-teal-50 text-teal-800 text-xs font-bold flex items-center gap-1"
                    >
                      <Edit2 className="w-3.5 h-3.5" /> Edit
                    </button>
                  )}
                  {isAdmin && hasPerm('voucher_lock') && (
                    <button
                      type="button"
                      onClick={() => onToggleLock('sales', s.id)}
                      className="min-h-[38px] px-3 rounded-xl bg-amber-50 text-amber-800 text-xs font-bold flex items-center gap-1"
                    >
                      {s.locked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                      {s.locked ? 'Unlock' : 'Lock'}
                    </button>
                  )}
                  {!s.locked && isAdmin && (
                    <button
                      type="button"
                      onClick={() => onDeleteSale(s.id)}
                      className="min-h-[38px] px-3 rounded-xl bg-rose-50 text-rose-700 text-xs font-bold flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Del
                    </button>
                  )}
                </div>
              </div>
            ))}
            {filteredSales.length === 0 && (
              <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-400">
                No sales invoices found.
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="space-y-2">
          {db.salesReturns.map(r => (
            <div key={r.id} className="bg-white rounded-2xl border border-slate-200 p-3.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="font-bold text-xs text-slate-900">{r.voucherNo} · {r.medName}</div>
                <div className="text-[11px] text-slate-500">
                  {fmtDate(r.date)} · Qty: {r.qty} · {r.refundMode} ({r.account})
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-bold text-sm text-rose-700 tabular-nums">{fmtMoney(r.amount)}</span>
                {!r.locked && isAdmin && (
                  <button
                    type="button"
                    onClick={() => onDeleteReturn(r.id)}
                    className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl bg-rose-50 text-rose-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
          {db.salesReturns.length === 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-400">
              No sales returns yet.
            </div>
          )}
        </div>
      )}

      <DraggableModal
        open={srModalOpen}
        onClose={() => setSrModalOpen(false)}
        title="Sales Return Entry"
        maxWidthClass="max-w-lg"
        zIndex={90}
      >
        <form onSubmit={handleCreateSR} className="space-y-3 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Medicine *</label>
            <select
              required
              value={srMedId}
              onChange={e => {
                const id = e.target.value ? Number(e.target.value) : '';
                setSrMedId(id);
                const m = db.medicines.find(x => x.id === id);
                if (m) setSrAmt(String((m.sellPrice * (Number(srQty) || 1)).toFixed(2)));
              }}
              className="w-full min-h-[42px] rounded-xl border border-slate-300 px-2.5"
            >
              <option value="">-- Select Medicine --</option>
              {db.medicines.filter(m => !m.isCatalog || m.stockPcs > 0).slice(0, 300).map(m => (
                <option key={m.id} value={m.id}>{m.name} (৳{m.sellPrice})</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Client (Optional)</label>
              <select value={srCustId} onChange={e => setSrCustId(e.target.value ? Number(e.target.value) : '')} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-2.5">
                <option value="">Walk-in</option>
                {db.customers.map(c => (
                  <option key={c.id} value={c.id}>{c.name} (Due: ৳{c.due})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Invoice Ref</label>
              <input type="text" value={srInv} onChange={e => setSrInv(e.target.value)} placeholder="INV-1001" className="w-full min-h-[42px] rounded-xl border border-slate-300 px-2.5" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Return Qty *</label>
              <input type="number" min={1} value={srQty} onChange={e => setSrQty(e.target.value)} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-2.5" />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Refund Amount (৳) *</label>
              <input type="number" step="0.01" required value={srAmt} onChange={e => setSrAmt(e.target.value)} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-2.5" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Mode</label>
              <select value={srMode} onChange={e => setSrMode(e.target.value as 'CashRefund' | 'AdjustDue')} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-2">
                <option value="CashRefund">Cash Refund</option>
                <option value="AdjustDue">Adjust Due</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Account</label>
              <select value={srAcc} onChange={e => setSrAcc(e.target.value as AccountName)} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-2">
                {ACCOUNTS.map(a => <option key={a} value={a}>{a}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Date</label>
              <input type="date" value={srDate} onChange={e => setSrDate(e.target.value)} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-2" />
            </div>
          </div>
          <button type="submit" className="w-full min-h-[46px] rounded-xl bg-teal-700 text-white font-bold text-sm">
            Save Sales Return
          </button>
        </form>
      </DraggableModal>
    </div>
  );
};
