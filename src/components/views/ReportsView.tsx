import React, { useMemo, useState } from 'react';
import { Printer } from 'lucide-react';
import type { AccountName, PermKey, PharmacyDB } from '../../types/pharmacy';
import { ACCOUNTS, calcLineTotal, fmtDate, fmtMoney, getAccTx, inDateRange, todayStr } from '../../utils/format';
import type { PrintDoc } from '../PrintPreviewModal';

interface ReportsViewProps {
  db: PharmacyDB;
  hasPerm: (k: PermKey) => boolean;
  onPrintDoc: (doc: PrintDoc) => void;
}

type ReportTab = 'rep-sales' | 'rep-purchase' | 'rep-item' | 'rep-brand' | 'dc' | 'al' | 'userwork';

export const ReportsView: React.FC<ReportsViewProps> = ({ db, hasPerm, onPrintDoc }) => {
  const [sub, setSub] = useState<ReportTab>('rep-sales');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [dcDate, setDcDate] = useState(todayStr());
  const [alAcc, setAlAcc] = useState<AccountName>('Cash');

  const salesRows = useMemo(() => db.sales.filter(s => inDateRange(s.date, from, to)), [db.sales, from, to]);
  const purRows = useMemo(() => db.purchases.filter(p => inDateRange(p.date, from, to)), [db.purchases, from, to]);

  const itemSummary = useMemo(() => {
    const map = new Map<string, { name: string; sQty: number; sAmt: number; pQty: number; pAmt: number }>();
    salesRows.forEach(s =>
      s.items.forEach(i => {
        const cur = map.get(i.name) || { name: i.name, sQty: 0, sAmt: 0, pQty: 0, pAmt: 0 };
        cur.sQty += i.qty;
        cur.sAmt += calcLineTotal(i);
        map.set(i.name, cur);
      })
    );
    purRows.forEach(p =>
      p.items.forEach(i => {
        const cur = map.get(i.name) || { name: i.name, sQty: 0, sAmt: 0, pQty: 0, pAmt: 0 };
        cur.pQty += i.qty;
        cur.pAmt += calcLineTotal(i);
        map.set(i.name, cur);
      })
    );
    return Array.from(map.values()).sort((a, b) => b.sAmt - a.sAmt);
  }, [salesRows, purRows]);

  const brandSummary = useMemo(() => {
    const map = new Map<string, { brand: string; sAmt: number; pAmt: number }>();
    salesRows.forEach(s =>
      s.items.forEach(i => {
        const br = i.brand || 'Unbranded';
        const cur = map.get(br) || { brand: br, sAmt: 0, pAmt: 0 };
        cur.sAmt += calcLineTotal(i);
        map.set(br, cur);
      })
    );
    purRows.forEach(p =>
      p.items.forEach(i => {
        const br = i.brand || 'Unbranded';
        const cur = map.get(br) || { brand: br, sAmt: 0, pAmt: 0 };
        cur.pAmt += calcLineTotal(i);
        map.set(br, cur);
      })
    );
    return Array.from(map.values()).sort((a, b) => b.sAmt - a.sAmt);
  }, [salesRows, purRows]);

  const dayCash = useMemo(() => {
    let op = 0;
    let inn = 0;
    let out = 0;
    const items: Array<{ ref: string; desc: string; inA: number; outA: number }> = [];
    getAccTx(db, 'Cash').forEach(t => {
      const d = t.date.split('T')[0];
      if (d < dcDate) op += t.inA - t.outA;
      else if (d === dcDate) {
        inn += t.inA;
        out += t.outA;
        items.push({ ref: t.ref, desc: t.desc, inA: t.inA, outA: t.outA });
      }
    });
    return { op, inn, out, cl: op + inn - out, items };
  }, [db, dcDate]);

  const accLedger = useMemo(() => {
    let bal = 0;
    return getAccTx(db, alAcc)
      .map(x => {
        bal += x.inA - x.outA;
        return { ...x, bal };
      })
      .filter(x => inDateRange(x.date, from, to));
  }, [db, alAcc, from, to]);

  const printCurrentReport = () => {
    if (sub === 'dc') {
      onPrintDoc({
        title: `Day Cash Statement (${dcDate})`,
        bodyHtml: `<table><tr><td>Opening Cash</td><td class="r">৳${dayCash.op.toFixed(2)}</td></tr><tr><td>Cash In (+)</td><td class="r">৳${dayCash.inn.toFixed(2)}</td></tr><tr><td>Cash Out (-)</td><td class="r">৳${dayCash.out.toFixed(2)}</td></tr><tr><th>Closing Cash</th><th class="r">৳${dayCash.cl.toFixed(2)}</th></tr></table><table><thead><tr><th>Ref</th><th>Details</th><th class="r">In</th><th class="r">Out</th></tr></thead><tbody>${dayCash.items.map(i => `<tr><td>${i.ref}</td><td>${i.desc}</td><td class="r">${i.inA || '-'}</td><td class="r">${i.outA || '-'}</td></tr>`).join('')}</tbody></table>`,
        plainText: `Day Cash (${dcDate})\nOpening: ৳${dayCash.op.toFixed(2)}\nIn: ৳${dayCash.inn.toFixed(2)}\nOut: ৳${dayCash.out.toFixed(2)}\nClosing: ৳${dayCash.cl.toFixed(2)}`,
      });
    } else if (sub === 'rep-sales') {
      const tot = salesRows.reduce((a, b) => a + b.total, 0);
      onPrintDoc({
        title: 'Sales Report',
        bodyHtml: `<table><thead><tr><th>Invoice</th><th>Date</th><th>Client</th><th class="r">Total</th><th class="r">Due</th></tr></thead><tbody>${salesRows.map(s => `<tr><td>${s.id}</td><td>${fmtDate(s.date)}</td><td>${s.customerName}</td><td class="r">৳${s.total.toFixed(2)}</td><td class="r">৳${s.due.toFixed(2)}</td></tr>`).join('')}</tbody><tfoot><tr><th colspan="3" class="r">Total</th><th class="r">৳${tot.toFixed(2)}</th><th></th></tr></tfoot></table>`,
        plainText: `Sales Report (${salesRows.length} invoices) — Total: ৳${tot.toFixed(2)}`,
      });
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {hasPerm('rep_sales') && <button type="button" onClick={() => setSub('rep-sales')} className={`min-h-[40px] px-3 rounded-xl text-xs font-bold ${sub === 'rep-sales' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200'}`}>Sales Report</button>}
        {hasPerm('rep_purchase') && <button type="button" onClick={() => setSub('rep-purchase')} className={`min-h-[40px] px-3 rounded-xl text-xs font-bold ${sub === 'rep-purchase' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200'}`}>Purchase Report</button>}
        {hasPerm('reports') && (
          <>
            <button type="button" onClick={() => setSub('rep-item')} className={`min-h-[40px] px-3 rounded-xl text-xs font-bold ${sub === 'rep-item' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200'}`}>Item-wise</button>
            <button type="button" onClick={() => setSub('rep-brand')} className={`min-h-[40px] px-3 rounded-xl text-xs font-bold ${sub === 'rep-brand' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200'}`}>Brand-wise</button>
          </>
        )}
        {hasPerm('dc') && <button type="button" onClick={() => setSub('dc')} className={`min-h-[40px] px-3 rounded-xl text-xs font-bold ${sub === 'dc' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200'}`}>Day Cash</button>}
        {hasPerm('al') && <button type="button" onClick={() => setSub('al')} className={`min-h-[40px] px-3 rounded-xl text-xs font-bold ${sub === 'al' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200'}`}>Account Ledger</button>}
        {hasPerm('userwork') && <button type="button" onClick={() => setSub('userwork')} className={`min-h-[40px] px-3 rounded-xl text-xs font-bold ${sub === 'userwork' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200'}`}>User Work</button>}
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3 flex flex-wrap items-center gap-2 text-xs">
        {sub === 'dc' ? (
          <input type="date" value={dcDate} onChange={e => setDcDate(e.target.value)} className="min-h-[40px] rounded-xl border border-slate-300 px-3" />
        ) : sub !== 'userwork' ? (
          <>
            {sub === 'al' && (
              <select value={alAcc} onChange={e => setAlAcc(e.target.value as AccountName)} className="min-h-[40px] rounded-xl border border-slate-300 px-3">
                {ACCOUNTS.map(a => <option key={a} value={a}>{a}</option>)}
              </select>
            )}
            <input type="date" value={from} onChange={e => setFrom(e.target.value)} className="min-h-[40px] rounded-xl border border-slate-300 px-2.5" />
            <span className="text-slate-400">to</span>
            <input type="date" value={to} onChange={e => setTo(e.target.value)} className="min-h-[40px] rounded-xl border border-slate-300 px-2.5" />
          </>
        ) : null}
        {(sub === 'dc' || sub === 'rep-sales') && (
          <button type="button" onClick={printCurrentReport} className="ml-auto min-h-[40px] px-3.5 rounded-xl bg-teal-700 text-white font-bold flex items-center gap-1.5">
            <Printer className="w-4 h-4" /> Print
          </button>
        )}
      </div>

      {sub === 'rep-sales' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr><th className="p-2.5 text-left">Invoice</th><th className="p-2.5 text-left">Date</th><th className="p-2.5 text-left">Client</th><th className="p-2.5 text-right">Total</th><th className="p-2.5 text-right">Due</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {salesRows.slice(0, 100).map(s => (
                <tr key={s.id}><td className="p-2.5 font-bold">{s.id}</td><td className="p-2.5">{fmtDate(s.date)}</td><td className="p-2.5">{s.customerName}</td><td className="p-2.5 text-right font-bold">{fmtMoney(s.total)}</td><td className="p-2.5 text-right text-rose-600">{fmtMoney(s.due)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {sub === 'rep-purchase' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr><th className="p-2.5 text-left">Voucher</th><th className="p-2.5 text-left">Date</th><th className="p-2.5 text-left">Supplier</th><th className="p-2.5 text-right">Total</th><th className="p-2.5 text-right">Due</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {purRows.slice(0, 100).map(p => (
                <tr key={p.id}><td className="p-2.5 font-bold">{p.voucherNo}</td><td className="p-2.5">{fmtDate(p.date)}</td><td className="p-2.5">{p.supplierName}</td><td className="p-2.5 text-right font-bold">{fmtMoney(p.total)}</td><td className="p-2.5 text-right text-rose-600">{fmtMoney(p.due)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {sub === 'rep-item' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr><th className="p-2.5 text-left">Item</th><th className="p-2.5 text-right">Sale Qty</th><th className="p-2.5 text-right">Sale ৳</th><th className="p-2.5 text-right">Pur Qty</th><th className="p-2.5 text-right">Pur ৳</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {itemSummary.slice(0, 100).map(it => (
                <tr key={it.name}><td className="p-2.5 font-semibold">{it.name}</td><td className="p-2.5 text-right">{it.sQty}</td><td className="p-2.5 text-right font-bold">{fmtMoney(it.sAmt)}</td><td className="p-2.5 text-right">{it.pQty}</td><td className="p-2.5 text-right">{fmtMoney(it.pAmt)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {sub === 'rep-brand' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr><th className="p-2.5 text-left">Brand / Company</th><th className="p-2.5 text-right">Sales</th><th className="p-2.5 text-right">Purchase</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {brandSummary.map(b => (
                <tr key={b.brand}><td className="p-2.5 font-semibold">{b.brand}</td><td className="p-2.5 text-right font-bold">{fmtMoney(b.sAmt)}</td><td className="p-2.5 text-right">{fmtMoney(b.pAmt)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {sub === 'dc' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 tabular-nums">
            <div className="bg-white rounded-2xl border border-slate-200 p-3"><div className="text-[11px] text-slate-500">Opening Cash</div><div className="font-extrabold text-sm">{fmtMoney(dayCash.op)}</div></div>
            <div className="bg-white rounded-2xl border border-slate-200 p-3"><div className="text-[11px] text-slate-500">Cash In (+)</div><div className="font-extrabold text-sm text-emerald-700">{fmtMoney(dayCash.inn)}</div></div>
            <div className="bg-white rounded-2xl border border-slate-200 p-3"><div className="text-[11px] text-slate-500">Cash Out (-)</div><div className="font-extrabold text-sm text-rose-600">{fmtMoney(dayCash.out)}</div></div>
            <div className="bg-slate-900 text-white rounded-2xl p-3"><div className="text-[11px] text-slate-300">Closing Cash</div><div className="font-extrabold text-sm">{fmtMoney(dayCash.cl)}</div></div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
            {dayCash.items.map((it, idx) => (
              <div key={idx} className="p-3 flex justify-between text-xs">
                <div><b>{it.ref}</b> · {it.desc}</div>
                <div className="tabular-nums font-bold">
                  {it.inA > 0 ? <span className="text-emerald-700">+{fmtMoney(it.inA)}</span> : <span className="text-rose-600">-{fmtMoney(it.outA)}</span>}
                </div>
              </div>
            ))}
            {!dayCash.items.length && <div className="p-6 text-center text-xs text-slate-400">No cash transactions on {dcDate}.</div>}
          </div>
        </div>
      )}

      {sub === 'al' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr><th className="p-2.5 text-left">Date</th><th className="p-2.5 text-left">Ref</th><th className="p-2.5 text-left">Details</th><th className="p-2.5 text-right">In</th><th className="p-2.5 text-right">Out</th><th className="p-2.5 text-right">Bal</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {accLedger.slice(-120).map((r, i) => (
                <tr key={i}><td className="p-2.5">{fmtDate(r.date)}</td><td className="p-2.5 font-bold">{r.ref}</td><td className="p-2.5">{r.desc}</td><td className="p-2.5 text-right text-emerald-700">{r.inA || '-'}</td><td className="p-2.5 text-right text-rose-600">{r.outA || '-'}</td><td className="p-2.5 text-right font-bold">{fmtMoney(r.bal)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {sub === 'userwork' && (
        <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
          {db.activityLogs.slice(0, 100).map(log => (
            <div key={log.id} className="p-3 flex items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <div className="font-bold text-slate-900 truncate">{log.module} · {log.voucherNo} ({log.action})</div>
                <div className="text-[11px] text-slate-500">{log.userName} ({log.via}) · {log.summary}</div>
              </div>
              <div className="text-right shrink-0 tabular-nums">
                <div className="font-bold">{log.amount > 0 ? fmtMoney(log.amount) : '-'}</div>
                <div className="text-[10px] text-slate-400">{new Date(log.at).toLocaleTimeString()}</div>
              </div>
            </div>
          ))}
          {!db.activityLogs.length && <div className="p-8 text-center text-xs text-slate-400">No user activity logged yet.</div>}
        </div>
      )}
    </div>
  );
};
