import React, { useState } from 'react';
import { ArrowLeftRight, Plus, Printer, Trash2 } from 'lucide-react';
import type { AccountName, CashTransaction, DueHistory, OwnerTx, PermKey, PharmacyDB, SupplierPayment } from '../../types/pharmacy';
import { ACCOUNTS, fmtDate, fmtMoney, getAllAccBalances, todayStr } from '../../utils/format';
import { DraggableModal } from '../DraggableModal';

interface AccountsViewProps {
  db: PharmacyDB;
  isAdmin: boolean;
  hasPerm: (k: PermKey) => boolean;
  onSaveReceipt: (rc: Partial<DueHistory>) => Promise<void>;
  onDeleteReceipt: (id: number) => void;
  onPrintReceipt: (rc: DueHistory) => void;
  onSaveSupPay: (sp: Partial<SupplierPayment>) => Promise<void>;
  onDeleteSupPay: (id: number) => void;
  onSaveTx: (col: 'expenses' | 'incomes' | 'transfers', tx: Partial<CashTransaction>) => Promise<void>;
  onDeleteTx: (col: 'expenses' | 'incomes' | 'transfers', id: number) => void;
  onSaveOwnerTx: (tx: Partial<OwnerTx>) => Promise<void>;
  onDeleteOwnerTx: (id: number) => void;
  onAlert: (msg: string) => void;
}

export const AccountsView: React.FC<AccountsViewProps> = ({
  db,
  isAdmin,
  hasPerm,
  onSaveReceipt,
  onDeleteReceipt,
  onPrintReceipt,
  onSaveSupPay,
  onDeleteSupPay,
  onSaveTx,
  onDeleteTx,
  onSaveOwnerTx,
  onDeleteOwnerTx,
  onAlert,
}) => {
  const [sub, setSub] = useState<'rc' | 'sp' | 'ie' | 'tr' | 'pl'>(
    hasPerm('receipt') ? 'rc' : hasPerm('payment') ? 'ie' : hasPerm('al') ? 'tr' : 'pl'
  );

  // Receipt modal
  const [rcOpen, setRcOpen] = useState(false);
  const [rcCustId, setRcCustId] = useState<number | ''>('');
  const [rcAmt, setRcAmt] = useState('');
  const [rcMethod, setRcMethod] = useState<AccountName>('Cash');
  const [rcNote, setRcNote] = useState('');
  const [rcDate, setRcDate] = useState(todayStr());

  // Supplier pay modal
  const [spOpen, setSpOpen] = useState(false);
  const [spSupId, setSpSupId] = useState<number | ''>('');
  const [spAmt, setSpAmt] = useState('');
  const [spAcc, setSpAcc] = useState<AccountName>('Cash');
  const [spNote, setSpNote] = useState('');
  const [spDate, setSpDate] = useState(todayStr());

  // Income / Expense modal
  const [txOpen, setTxOpen] = useState<'expenses' | 'incomes' | null>(null);
  const [txTitle, setTxTitle] = useState('');
  const [txCat, setTxCat] = useState('');
  const [txAmt, setTxAmt] = useState('');
  const [txAcc, setTxAcc] = useState<AccountName>('Cash');
  const [txDate, setTxDate] = useState(todayStr());

  // Transfer modal
  const [trOpen, setTrOpen] = useState(false);
  const [trFrom, setTrFrom] = useState<AccountName>('Cash');
  const [trTo, setTrTo] = useState<AccountName>('bKash');
  const [trAmt, setTrAmt] = useState('');
  const [trNote, setTrNote] = useState('');
  const [trDate, setTrDate] = useState(todayStr());

  // Personal Account modal
  const [plOpen, setPlOpen] = useState(false);
  const [plType, setPlType] = useState<'in' | 'out'>('in');
  const [plTitle, setPlTitle] = useState('');
  const [plAmt, setPlAmt] = useState('');
  const [plAcc, setPlAcc] = useState<AccountName>('Cash');
  const [plDate, setPlDate] = useState(todayStr());

  const bals = getAllAccBalances(db);

  return (
    <div className="space-y-3">
      {hasPerm('cash_view') && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {ACCOUNTS.map(a => (
            <div key={a} className="bg-white rounded-2xl border border-slate-200 px-3 py-2.5">
              <div className="text-[11px] font-semibold text-slate-500">{a}</div>
              <div className="text-sm font-extrabold text-slate-900 tabular-nums">{fmtMoney(bals[a])}</div>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap gap-1.5">
        {hasPerm('receipt') && (
          <button type="button" onClick={() => setSub('rc')} className={`min-h-[40px] px-3 rounded-xl text-xs font-bold ${sub === 'rc' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}>
            Receipts ({db.dueHistory.length})
          </button>
        )}
        {hasPerm('payment') && (
          <>
            <button type="button" onClick={() => setSub('sp')} className={`min-h-[40px] px-3 rounded-xl text-xs font-bold ${sub === 'sp' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}>
              Supplier Pay ({db.supplierPayments.length})
            </button>
            <button type="button" onClick={() => setSub('ie')} className={`min-h-[40px] px-3 rounded-xl text-xs font-bold ${sub === 'ie' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}>
              Income & Expense
            </button>
          </>
        )}
        {hasPerm('al') && (
          <button type="button" onClick={() => setSub('tr')} className={`min-h-[40px] px-3 rounded-xl text-xs font-bold ${sub === 'tr' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}>
            Transfer
          </button>
        )}
        {(hasPerm('pl') || isAdmin) && (
          <button type="button" onClick={() => setSub('pl')} className={`min-h-[40px] px-3 rounded-xl text-xs font-bold ${sub === 'pl' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}>
            Personal Account
          </button>
        )}
      </div>

      {/* Sub views */}
      {sub === 'rc' && (
        <div className="space-y-2">
          <button type="button" onClick={() => setRcOpen(true)} className="min-h-[44px] px-4 rounded-xl bg-teal-700 text-white text-xs font-bold inline-flex items-center gap-1.5">
            <Plus className="w-4 h-4" /> Receive Client Due
          </button>
          {db.dueHistory.map(r => (
            <div key={r.id} className="bg-white rounded-2xl border border-slate-200 p-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="font-bold text-xs text-slate-900">{r.receiptNo} · {r.customerName}</div>
                <div className="text-[11px] text-slate-500">{fmtDate(r.date)} · {r.method}</div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="font-extrabold text-sm text-emerald-700 tabular-nums">{fmtMoney(r.amount)}</span>
                <button type="button" onClick={() => onPrintReceipt(r)} className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl bg-slate-100"><Printer className="w-4 h-4" /></button>
                {!r.locked && isAdmin && <button type="button" onClick={() => onDeleteReceipt(r.id)} className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl bg-rose-50 text-rose-600"><Trash2 className="w-4 h-4" /></button>}
              </div>
            </div>
          ))}
        </div>
      )}

      {sub === 'sp' && (
        <div className="space-y-2">
          <button type="button" onClick={() => setSpOpen(true)} className="min-h-[44px] px-4 rounded-xl bg-teal-700 text-white text-xs font-bold inline-flex items-center gap-1.5">
            <Plus className="w-4 h-4" /> Pay Supplier Due
          </button>
          {db.supplierPayments.map(p => (
            <div key={p.id} className="bg-white rounded-2xl border border-slate-200 p-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="font-bold text-xs text-slate-900">{p.voucherNo} · {p.supplierName}</div>
                <div className="text-[11px] text-slate-500">{fmtDate(p.date)} · {p.account}</div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="font-extrabold text-sm text-rose-700 tabular-nums">{fmtMoney(p.amount)}</span>
                {!p.locked && isAdmin && <button type="button" onClick={() => onDeleteSupPay(p.id)} className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl bg-rose-50 text-rose-600"><Trash2 className="w-4 h-4" /></button>}
              </div>
            </div>
          ))}
        </div>
      )}

      {sub === 'ie' && (
        <div className="space-y-2">
          <div className="flex gap-2">
            <button type="button" onClick={() => { setTxTitle(''); setTxCat('Other Income'); setTxAmt(''); setTxOpen('incomes'); }} className="min-h-[44px] px-4 rounded-xl bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5">
              <Plus className="w-4 h-4" /> Extra Income
            </button>
            <button type="button" onClick={() => { setTxTitle(''); setTxCat('Shop Expense'); setTxAmt(''); setTxOpen('expenses'); }} className="min-h-[44px] px-4 rounded-xl bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5">
              <Plus className="w-4 h-4" /> Add Expense
            </button>
          </div>
          {[...db.incomes.map(i => ({ ...i, _col: 'incomes' as const })), ...db.expenses.map(e => ({ ...e, _col: 'expenses' as const }))]
            .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
            .slice(0, 80)
            .map(tx => (
              <div key={`${tx._col}-${tx.id}`} className="bg-white rounded-2xl border border-slate-200 p-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-bold text-xs text-slate-900 truncate">{tx.voucherNo} · {tx.title}</div>
                  <div className="text-[11px] text-slate-500">{fmtDate(tx.date)} · {tx.category || '-'} · {tx.account || 'Cash'}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className={`font-extrabold text-sm tabular-nums ${tx._col === 'incomes' ? 'text-emerald-700' : 'text-rose-600'}`}>
                    {tx._col === 'incomes' ? '+' : '-'}{fmtMoney(tx.amount)}
                  </span>
                  {!tx.locked && isAdmin && (
                    <button type="button" onClick={() => onDeleteTx(tx._col, tx.id)} className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl bg-rose-50 text-rose-600"><Trash2 className="w-4 h-4" /></button>
                  )}
                </div>
              </div>
            ))}
        </div>
      )}

      {sub === 'tr' && (
        <div className="space-y-2">
          <button type="button" onClick={() => setTrOpen(true)} className="min-h-[44px] px-4 rounded-xl bg-slate-900 text-white text-xs font-bold inline-flex items-center gap-1.5">
            <ArrowLeftRight className="w-4 h-4 text-teal-400" /> Transfer Between Accounts
          </button>
          {db.transfers.map(tr => (
            <div key={tr.id} className="bg-white rounded-2xl border border-slate-200 p-3 flex items-center justify-between gap-2">
              <div>
                <div className="font-bold text-xs text-slate-900">{tr.voucherNo} · {tr.fromAccount} → {tr.toAccount}</div>
                <div className="text-[11px] text-slate-500">{fmtDate(tr.date)} {tr.note ? `· ${tr.note}` : ''}</div>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-sm tabular-nums">{fmtMoney(tr.amount)}</span>
                {!tr.locked && isAdmin && <button type="button" onClick={() => onDeleteTx('transfers', tr.id)} className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl bg-rose-50 text-rose-600"><Trash2 className="w-4 h-4" /></button>}
              </div>
            </div>
          ))}
        </div>
      )}

      {sub === 'pl' && (
        <div className="space-y-2">
          <button type="button" onClick={() => setPlOpen(true)} className="min-h-[44px] px-4 rounded-xl bg-teal-700 text-white text-xs font-bold inline-flex items-center gap-1.5">
            <Plus className="w-4 h-4" /> Personal Cash In / Withdraw
          </button>
          {db.ownerLedger.map(o => (
            <div key={o.id} className="bg-white rounded-2xl border border-slate-200 p-3 flex items-center justify-between gap-2">
              <div>
                <div className="font-bold text-xs text-slate-900">{o.voucherNo} · {o.title}</div>
                <div className="text-[11px] text-slate-500">{fmtDate(o.date)} · {o.account} · {o.type === 'in' ? 'Cash In' : 'Withdraw'}</div>
              </div>
              <div className="flex items-center gap-2">
                <span className={`font-extrabold text-sm tabular-nums ${o.type === 'in' ? 'text-emerald-700' : 'text-rose-600'}`}>
                  {o.type === 'in' ? '+' : '-'}{fmtMoney(o.amount)}
                </span>
                {!o.locked && isAdmin && <button type="button" onClick={() => onDeleteOwnerTx(o.id)} className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl bg-rose-50 text-rose-600"><Trash2 className="w-4 h-4" /></button>}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Draggable Modals */}
      <DraggableModal open={rcOpen} onClose={() => setRcOpen(false)} title="Receive Client Due" maxWidthClass="max-w-md" zIndex={90}>
        <form onSubmit={async e => {
          e.preventDefault();
          if (!rcCustId || !(Number(rcAmt) > 0)) return onAlert('সঠিক Client ও Amount দিন!');
          await onSaveReceipt({ customerId: Number(rcCustId), amount: Number(rcAmt), method: rcMethod, note: rcNote, date: rcDate });
          setRcOpen(false); setRcAmt(''); setRcNote('');
        }} className="space-y-2.5 text-xs">
          <select required value={rcCustId} onChange={e => setRcCustId(e.target.value ? Number(e.target.value) : '')} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3">
            <option value="">-- Select Client --</option>
            {db.customers.map(c => <option key={c.id} value={c.id}>{c.name} (Due: ৳{c.due.toFixed(0)})</option>)}
          </select>
          <input type="number" step="0.01" required placeholder="Amount ৳" value={rcAmt} onChange={e => setRcAmt(e.target.value)} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3" />
          <div className="grid grid-cols-2 gap-2">
            <select value={rcMethod} onChange={e => setRcMethod(e.target.value as AccountName)} className="min-h-[42px] rounded-xl border border-slate-300 px-2.5">{ACCOUNTS.map(a => <option key={a}>{a}</option>)}</select>
            <input type="date" value={rcDate} onChange={e => setRcDate(e.target.value)} className="min-h-[42px] rounded-xl border border-slate-300 px-2.5" />
          </div>
          <input placeholder="Note" value={rcNote} onChange={e => setRcNote(e.target.value)} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3" />
          <button type="submit" className="w-full min-h-[46px] rounded-xl bg-teal-700 text-white font-bold text-sm">Save Money Receipt</button>
        </form>
      </DraggableModal>

      <DraggableModal open={spOpen} onClose={() => setSpOpen(false)} title="Supplier Payment" maxWidthClass="max-w-md" zIndex={90}>
        <form onSubmit={async e => {
          e.preventDefault();
          if (!spSupId || !(Number(spAmt) > 0)) return onAlert('সঠিক Supplier ও Amount দিন!');
          await onSaveSupPay({ supplierId: Number(spSupId), amount: Number(spAmt), account: spAcc, note: spNote, date: spDate });
          setSpOpen(false); setSpAmt(''); setSpNote('');
        }} className="space-y-2.5 text-xs">
          <select required value={spSupId} onChange={e => setSpSupId(e.target.value ? Number(e.target.value) : '')} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3">
            <option value="">-- Select Supplier --</option>
            {db.suppliers.map(s => <option key={s.id} value={s.id}>{s.name} (Due: ৳{s.due.toFixed(0)})</option>)}
          </select>
          <input type="number" step="0.01" required placeholder="Amount ৳" value={spAmt} onChange={e => setSpAmt(e.target.value)} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3" />
          <div className="grid grid-cols-2 gap-2">
            <select value={spAcc} onChange={e => setSpAcc(e.target.value as AccountName)} className="min-h-[42px] rounded-xl border border-slate-300 px-2.5">{ACCOUNTS.map(a => <option key={a}>{a}</option>)}</select>
            <input type="date" value={spDate} onChange={e => setSpDate(e.target.value)} className="min-h-[42px] rounded-xl border border-slate-300 px-2.5" />
          </div>
          <input placeholder="Note" value={spNote} onChange={e => setSpNote(e.target.value)} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3" />
          <button type="submit" className="w-full min-h-[46px] rounded-xl bg-teal-700 text-white font-bold text-sm">Save Supplier Payment</button>
        </form>
      </DraggableModal>

      <DraggableModal open={!!txOpen} onClose={() => setTxOpen(null)} title={txOpen === 'incomes' ? 'Extra Income' : 'Add Expense'} maxWidthClass="max-w-md" zIndex={90}>
        <form onSubmit={async e => {
          e.preventDefault();
          if (!txOpen || !txTitle.trim() || !(Number(txAmt) > 0)) return onAlert('Title ও সঠিক Amount দিন!');
          await onSaveTx(txOpen, { title: txTitle.trim(), category: txCat, amount: Number(txAmt), account: txAcc, date: txDate });
          setTxOpen(null);
        }} className="space-y-2.5 text-xs">
          <input required placeholder="Title / Description *" value={txTitle} onChange={e => setTxTitle(e.target.value)} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3" />
          <input placeholder="Category" value={txCat} onChange={e => setTxCat(e.target.value)} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3" />
          <input type="number" step="0.01" required placeholder="Amount ৳" value={txAmt} onChange={e => setTxAmt(e.target.value)} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3" />
          <div className="grid grid-cols-2 gap-2">
            <select value={txAcc} onChange={e => setTxAcc(e.target.value as AccountName)} className="min-h-[42px] rounded-xl border border-slate-300 px-2.5">{ACCOUNTS.map(a => <option key={a}>{a}</option>)}</select>
            <input type="date" value={txDate} onChange={e => setTxDate(e.target.value)} className="min-h-[42px] rounded-xl border border-slate-300 px-2.5" />
          </div>
          <button type="submit" className="w-full min-h-[46px] rounded-xl bg-teal-700 text-white font-bold text-sm">Save Entry</button>
        </form>
      </DraggableModal>

      <DraggableModal open={trOpen} onClose={() => setTrOpen(false)} title="Account Transfer" maxWidthClass="max-w-md" zIndex={90}>
        <form onSubmit={async e => {
          e.preventDefault();
          if (trFrom === trTo || !(Number(trAmt) > 0)) return onAlert('দুটি আলাদা Account এবং সঠিক Amount দিন!');
          await onSaveTx('transfers', { fromAccount: trFrom, toAccount: trTo, amount: Number(trAmt), note: trNote, date: trDate });
          setTrOpen(false); setTrAmt(''); setTrNote('');
        }} className="space-y-2.5 text-xs">
          <div className="grid grid-cols-2 gap-2">
            <select value={trFrom} onChange={e => setTrFrom(e.target.value as AccountName)} className="min-h-[42px] rounded-xl border border-slate-300 px-2.5">{ACCOUNTS.map(a => <option key={a}>{a}</option>)}</select>
            <select value={trTo} onChange={e => setTrTo(e.target.value as AccountName)} className="min-h-[42px] rounded-xl border border-slate-300 px-2.5">{ACCOUNTS.map(a => <option key={a}>{a}</option>)}</select>
          </div>
          <input type="number" step="0.01" required placeholder="Amount ৳" value={trAmt} onChange={e => setTrAmt(e.target.value)} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3" />
          <input type="date" value={trDate} onChange={e => setTrDate(e.target.value)} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3" />
          <input placeholder="Note" value={trNote} onChange={e => setTrNote(e.target.value)} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3" />
          <button type="submit" className="w-full min-h-[46px] rounded-xl bg-teal-700 text-white font-bold text-sm">Complete Transfer</button>
        </form>
      </DraggableModal>

      <DraggableModal open={plOpen} onClose={() => setPlOpen(false)} title="Personal Account Entry" maxWidthClass="max-w-md" zIndex={90}>
        <form onSubmit={async e => {
          e.preventDefault();
          if (!plTitle.trim() || !(Number(plAmt) > 0)) return onAlert('Title ও সঠিক Amount দিন!');
          await onSaveOwnerTx({ type: plType, title: plTitle.trim(), amount: Number(plAmt), account: plAcc, date: plDate });
          setPlOpen(false); setPlTitle(''); setPlAmt('');
        }} className="space-y-2.5 text-xs">
          <select value={plType} onChange={e => setPlType(e.target.value as 'in' | 'out')} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3">
            <option value="in">Cash In (+ Capital)</option>
            <option value="out">Withdraw (- Owner Draw)</option>
          </select>
          <input required placeholder="Title *" value={plTitle} onChange={e => setPlTitle(e.target.value)} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3" />
          <input type="number" step="0.01" required placeholder="Amount ৳" value={plAmt} onChange={e => setPlAmt(e.target.value)} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3" />
          <div className="grid grid-cols-2 gap-2">
            <select value={plAcc} onChange={e => setPlAcc(e.target.value as AccountName)} className="min-h-[42px] rounded-xl border border-slate-300 px-2.5">{ACCOUNTS.map(a => <option key={a}>{a}</option>)}</select>
            <input type="date" value={plDate} onChange={e => setPlDate(e.target.value)} className="min-h-[42px] rounded-xl border border-slate-300 px-2.5" />
          </div>
          <button type="submit" className="w-full min-h-[46px] rounded-xl bg-teal-700 text-white font-bold text-sm">Save Entry</button>
        </form>
      </DraggableModal>
    </div>
  );
};
