import React, { useState } from 'react';
import { ArrowRightCircle, Edit2, FileText, Lock, Plus, Printer, RotateCcw, Trash2, Unlock } from 'lucide-react';
import type { AccountName, PermKey, PharmacyDB, POStatus, Purchase, PurchaseOrder, PurchaseReturn } from '../../types/pharmacy';
import { ACCOUNTS, fmtDate, fmtMoney, todayStr } from '../../utils/format';
import { DraggableModal } from '../DraggableModal';

interface PurchaseViewProps {
  db: PharmacyDB;
  isAdmin: boolean;
  hasPerm: (k: PermKey) => boolean;
  onNewPurchase: () => void;
  onEditPurchase: (p: Purchase) => void;
  onDeletePurchase: (id: number) => void;
  onNewPO: () => void;
  onEditPO: (po: PurchaseOrder) => void;
  onDeletePO: (id: number) => void;
  onConvertPO: (po: PurchaseOrder) => void;
  onSetPOStatus: (id: number, status: POStatus) => void;
  onToggleLock: (col: 'purchases' | 'purchaseOrders', id: number) => void;
  onPrintPurchase: (p: Purchase) => void;
  onPrintPO: (po: PurchaseOrder) => void;
  onSavePR: (pr: Partial<PurchaseReturn>) => Promise<void>;
  onDeletePR: (id: number) => void;
  onAlert: (msg: string) => void;
}

export const PurchaseView: React.FC<PurchaseViewProps> = ({
  db,
  isAdmin,
  hasPerm,
  onNewPurchase,
  onEditPurchase,
  onDeletePurchase,
  onNewPO,
  onEditPO,
  onDeletePO,
  onConvertPO,
  onSetPOStatus,
  onToggleLock,
  onPrintPurchase,
  onPrintPO,
  onSavePR,
  onDeletePR,
  onAlert,
}) => {
  const [sub, setSub] = useState<'pur' | 'po' | 'pr'>(hasPerm('purchase') ? 'pur' : hasPerm('po') ? 'po' : 'pr');
  const [prOpen, setPrOpen] = useState(false);
  const [prSupId, setPrSupId] = useState<number | ''>('');
  const [prMedId, setPrMedId] = useState<number | ''>('');
  const [prQty, setPrQty] = useState('1');
  const [prAmt, setPrAmt] = useState('');
  const [prMode, setPrMode] = useState<'CashRefund' | 'AdjustDue'>('AdjustDue');
  const [prAcc, setPrAcc] = useState<AccountName>('Cash');
  const [prDate, setPrDate] = useState(todayStr());

  const handleSavePR = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prSupId || !prMedId) return onAlert('সাপ্লায়ার ও ওষুধ সিলেক্ট করুন!');
    await onSavePR({
      supplierId: Number(prSupId),
      medId: Number(prMedId),
      qty: Math.max(1, Number(prQty) || 1),
      amount: Math.max(0, Number(prAmt) || 0),
      refundMode: prMode,
      account: prAcc,
      date: prDate,
    });
    setPrOpen(false);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {hasPerm('purchase') && (
            <button type="button" onClick={() => setSub('pur')} className={`min-h-[42px] px-3.5 rounded-xl text-xs font-bold ${sub === 'pur' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}>
              Purchases ({db.purchases.length})
            </button>
          )}
          {hasPerm('po') && (
            <button type="button" onClick={() => setSub('po')} className={`min-h-[42px] px-3.5 rounded-xl text-xs font-bold ${sub === 'po' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}>
              PO Orders ({db.purchaseOrders.length})
            </button>
          )}
          {hasPerm('pr') && (
            <button type="button" onClick={() => setSub('pr')} className={`min-h-[42px] px-3.5 rounded-xl text-xs font-bold ${sub === 'pr' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}>
              Return ({db.purchaseReturns.length})
            </button>
          )}
        </div>

        {sub === 'pur' && hasPerm('purchase') && (
          <button type="button" onClick={onNewPurchase} className="min-h-[44px] px-4 rounded-xl bg-teal-700 text-white text-xs font-bold flex items-center gap-1.5">
            <Plus className="w-4 h-4" /> New Purchase
          </button>
        )}
        {sub === 'po' && hasPerm('po') && (
          <button type="button" onClick={onNewPO} className="min-h-[44px] px-4 rounded-xl bg-teal-700 text-white text-xs font-bold flex items-center gap-1.5">
            <FileText className="w-4 h-4" /> New PO
          </button>
        )}
        {sub === 'pr' && hasPerm('pr') && (
          <button type="button" onClick={() => setPrOpen(true)} className="min-h-[44px] px-4 rounded-xl bg-amber-600 text-white text-xs font-bold flex items-center gap-1.5">
            <RotateCcw className="w-4 h-4" /> Purchase Return
          </button>
        )}
      </div>

      {sub === 'pur' && (
        <div className="space-y-2">
          {db.purchases.map(p => (
            <div key={p.id} className="bg-white rounded-2xl border border-slate-200 p-3.5 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                    <span>{p.voucherNo}</span>
                    {p.poNo && <span className="text-[11px] text-teal-700 font-semibold">· {p.poNo}</span>}
                    {p.locked && <Lock className="w-3.5 h-3.5 text-amber-600" />}
                  </div>
                  <div className="text-xs text-slate-600 truncate">{p.supplierName}</div>
                  <div className="text-[11px] text-slate-400">{fmtDate(p.date)} · {p.items.length} items · {p.account}</div>
                </div>
                <div className="text-right shrink-0 tabular-nums">
                  <div className="font-extrabold text-sm text-slate-900">{fmtMoney(p.total)}</div>
                  <div className="text-[11px] text-emerald-700">Paid: ৳{p.paid.toFixed(0)}</div>
                  {p.due > 0 && <div className="text-[11px] font-bold text-rose-600">Due: ৳{p.due.toFixed(0)}</div>}
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-100">
                {hasPerm('print_share') && (
                  <button type="button" onClick={() => onPrintPurchase(p)} className="min-h-[38px] px-3 rounded-xl bg-slate-100 text-xs font-bold flex items-center gap-1">
                    <Printer className="w-3.5 h-3.5" /> Print
                  </button>
                )}
                {!p.locked && (
                  <button type="button" onClick={() => onEditPurchase(p)} className="min-h-[38px] px-3 rounded-xl bg-teal-50 text-teal-800 text-xs font-bold flex items-center gap-1">
                    <Edit2 className="w-3.5 h-3.5" /> Edit
                  </button>
                )}
                {isAdmin && hasPerm('voucher_lock') && (
                  <button type="button" onClick={() => onToggleLock('purchases', p.id)} className="min-h-[38px] px-3 rounded-xl bg-amber-50 text-amber-800 text-xs font-bold flex items-center gap-1">
                    {p.locked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                  </button>
                )}
                {!p.locked && isAdmin && (
                  <button type="button" onClick={() => onDeletePurchase(p.id)} className="min-h-[38px] px-3 rounded-xl bg-rose-50 text-rose-700 text-xs font-bold flex items-center gap-1">
                    <Trash2 className="w-3.5 h-3.5" /> Del
                  </button>
                )}
              </div>
            </div>
          ))}
          {!db.purchases.length && <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-400">No purchases yet.</div>}
        </div>
      )}

      {sub === 'po' && (
        <div className="space-y-2">
          {db.purchaseOrders.map(po => (
            <div key={po.id} className="bg-white rounded-2xl border border-slate-200 p-3.5 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-bold text-sm text-slate-900">{po.poNo} · {po.supplierName}</div>
                  <div className="text-[11px] text-slate-500">
                    {fmtDate(po.date)} · {po.items.length} items · Status: <b className="text-teal-700">{po.status}</b>
                  </div>
                </div>
                <div className="font-extrabold text-sm text-slate-900 tabular-nums">{fmtMoney(po.total)}</div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100">
                {hasPerm('purchase') && (
                  <button type="button" onClick={() => onConvertPO(po)} className="min-h-[38px] px-3 rounded-xl bg-teal-700 text-white text-xs font-bold flex items-center gap-1">
                    <ArrowRightCircle className="w-3.5 h-3.5" /> Receive as Purchase
                  </button>
                )}
                <select
                  value={po.status}
                  onChange={e => onSetPOStatus(po.id, e.target.value as POStatus)}
                  className="min-h-[38px] rounded-xl border border-slate-300 bg-white px-2 text-xs font-semibold"
                >
                  <option value="Pending">Pending</option>
                  <option value="Sent">Sent</option>
                  <option value="Received">Received</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
                {hasPerm('print_share') && (
                  <button type="button" onClick={() => onPrintPO(po)} className="min-h-[38px] px-3 rounded-xl bg-slate-100 text-xs font-bold flex items-center gap-1">
                    <Printer className="w-3.5 h-3.5" /> Print
                  </button>
                )}
                {!po.locked && (
                  <button type="button" onClick={() => onEditPO(po)} className="min-h-[38px] px-3 rounded-xl bg-slate-100 text-xs font-bold">Edit</button>
                )}
                {!po.locked && isAdmin && (
                  <button type="button" onClick={() => onDeletePO(po.id)} className="min-h-[38px] px-3 rounded-xl bg-rose-50 text-rose-700 text-xs font-bold">Del</button>
                )}
              </div>
            </div>
          ))}
          {!db.purchaseOrders.length && <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-400">No purchase orders yet.</div>}
        </div>
      )}

      {sub === 'pr' && (
        <div className="space-y-2">
          {db.purchaseReturns.map(r => (
            <div key={r.id} className="bg-white rounded-2xl border border-slate-200 p-3.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="font-bold text-xs text-slate-900">{r.voucherNo} · {r.medName}</div>
                <div className="text-[11px] text-slate-500">{r.supplierName} · Qty: {r.qty} · {r.refundMode}</div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-bold text-sm text-slate-900 tabular-nums">{fmtMoney(r.amount)}</span>
                {!r.locked && isAdmin && (
                  <button type="button" onClick={() => onDeletePR(r.id)} className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl bg-rose-50 text-rose-600"><Trash2 className="w-4 h-4" /></button>
                )}
              </div>
            </div>
          ))}
          {!db.purchaseReturns.length && <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-400">No purchase returns yet.</div>}
        </div>
      )}

      <DraggableModal open={prOpen} onClose={() => setPrOpen(false)} title="Purchase Return Entry" maxWidthClass="max-w-lg" zIndex={90}>
        <form onSubmit={handleSavePR} className="space-y-3 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Supplier *</label>
            <select required value={prSupId} onChange={e => setPrSupId(e.target.value ? Number(e.target.value) : '')} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-2.5">
              <option value="">-- Select Supplier --</option>
              {db.suppliers.map(s => <option key={s.id} value={s.id}>{s.name} (Due: ৳{s.due})</option>)}
            </select>
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Medicine *</label>
            <select required value={prMedId} onChange={e => {
              const id = e.target.value ? Number(e.target.value) : '';
              setPrMedId(id);
              const m = db.medicines.find(x => x.id === id);
              if (m) setPrAmt(String((m.buyPrice * (Number(prQty) || 1)).toFixed(2)));
            }} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-2.5">
              <option value="">-- Select Medicine --</option>
              {db.medicines.filter(m => m.stockPcs > 0).slice(0, 300).map(m => <option key={m.id} value={m.id}>{m.name} (Stk:{m.stockPcs})</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input type="number" min={1} placeholder="Qty" value={prQty} onChange={e => setPrQty(e.target.value)} className="min-h-[42px] rounded-xl border border-slate-300 px-2.5" />
            <input type="number" step="0.01" required placeholder="Amount ৳" value={prAmt} onChange={e => setPrAmt(e.target.value)} className="min-h-[42px] rounded-xl border border-slate-300 px-2.5" />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <select value={prMode} onChange={e => setPrMode(e.target.value as 'CashRefund' | 'AdjustDue')} className="min-h-[42px] rounded-xl border border-slate-300 px-2">
              <option value="AdjustDue">Adjust Due</option>
              <option value="CashRefund">Cash Refund</option>
            </select>
            <select value={prAcc} onChange={e => setPrAcc(e.target.value as AccountName)} className="min-h-[42px] rounded-xl border border-slate-300 px-2">
              {ACCOUNTS.map(a => <option key={a} value={a}>{a}</option>)}
            </select>
            <input type="date" value={prDate} onChange={e => setPrDate(e.target.value)} className="min-h-[42px] rounded-xl border border-slate-300 px-2" />
          </div>
          <button type="submit" className="w-full min-h-[46px] rounded-xl bg-teal-700 text-white font-bold text-sm">Save Purchase Return</button>
        </form>
      </DraggableModal>
    </div>
  );
};
