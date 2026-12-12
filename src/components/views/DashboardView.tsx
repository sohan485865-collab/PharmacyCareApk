import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Clock,
  FileText,
  Package,
  Plus,
  Receipt,
  ShoppingCart,
  Stethoscope,
  Truck,
  Wallet,
} from 'lucide-react';
import type { Language, PermKey, PharmacyDB } from '../../types/pharmacy';
import { dUntil, fmtMoney, getAllAccBalances, todayStr } from '../../utils/format';
import { t } from '../../utils/i18n';

interface DashboardViewProps {
  db: PharmacyDB;
  lang: Language;
  hasPerm: (k: PermKey) => boolean;
  onNewSale: () => void;
  onNewPurchase: () => void;
  onNewPO: () => void;
  onGoTab: (tab: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  db,
  lang,
  hasPerm,
  onNewSale,
  onNewPurchase,
  onNewPO,
  onGoTab,
}) => {
  const today = todayStr();

  const stats = useMemo(() => {
    const todaySales = db.sales.filter(s => s.date.startsWith(today));
    const todaySaleTotal = todaySales.reduce((a, b) => a + (Number(b.total) || 0), 0);
    const todayProfit = todaySales.reduce((a, b) => a + (Number(b.profit) || 0), 0);
    const todayExp = db.expenses
      .filter(e => e.date.startsWith(today))
      .reduce((a, b) => a + (Number(b.amount) || 0), 0);
    const todayPur = db.purchases
      .filter(p => p.date.startsWith(today))
      .reduce((a, b) => a + (Number(b.total) || 0), 0);

    const accBalances = getAllAccBalances(db);
    const stockValue = db.medicines.reduce(
      (a, m) => a + (Number(m.stockPcs) || 0) * (Number(m.buyPrice) || 0),
      0
    );
    const clientDue = db.customers.reduce((a, c) => a + (Number(c.due) || 0), 0);
    const supDue = db.suppliers.reduce((a, s) => a + (Number(s.due) || 0), 0);
    const lowStock = db.medicines.filter(m => !m.isCatalog && m.stockPcs < 20).length;
    const expiring = db.medicines.filter(m => m.stockPcs > 0 && dUntil(m.expiry) <= 30).length;

    return {
      todaySaleTotal,
      todayProfit,
      todayExp,
      todayPur,
      accBalances,
      stockValue,
      clientDue,
      supDue,
      lowStock,
      expiring,
    };
  }, [db, today]);

  return (
    <div className="space-y-4">
      {/* Quick Actions */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        {hasPerm('sales') && (
          <button
            type="button"
            onClick={onNewSale}
            className="min-h-[48px] px-3 py-2.5 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm active:scale-[0.98]"
          >
            <ShoppingCart className="w-4 h-4 shrink-0" /> {t(lang, 'newSale')}
          </button>
        )}
        {hasPerm('prescription') && (
          <button
            type="button"
            onClick={() => onGoTab('rx')}
            className="min-h-[48px] px-3 py-2.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-2 active:scale-[0.98]"
          >
            <Stethoscope className="w-4 h-4 shrink-0 text-teal-400" /> {t(lang, 'rx')}
          </button>
        )}
        {hasPerm('purchase') && (
          <button
            type="button"
            onClick={onNewPurchase}
            className="min-h-[48px] px-3 py-2.5 rounded-2xl bg-white border border-slate-200 hover:border-teal-600 text-slate-800 font-bold text-xs flex items-center justify-center gap-2 active:scale-[0.98]"
          >
            <Truck className="w-4 h-4 shrink-0 text-teal-700" /> {t(lang, 'newPurchase')}
          </button>
        )}
        {hasPerm('po') && (
          <button
            type="button"
            onClick={onNewPO}
            className="min-h-[48px] px-3 py-2.5 rounded-2xl bg-white border border-slate-200 hover:border-teal-600 text-slate-800 font-bold text-xs flex items-center justify-center gap-2 active:scale-[0.98]"
          >
            <FileText className="w-4 h-4 shrink-0 text-slate-700" /> {t(lang, 'newPO')}
          </button>
        )}
        {hasPerm('receipt') && (
          <button
            type="button"
            onClick={() => onGoTab('accounts')}
            className="min-h-[48px] px-3 py-2.5 rounded-2xl bg-white border border-slate-200 hover:border-teal-600 text-slate-800 font-bold text-xs flex items-center justify-center gap-2 active:scale-[0.98]"
          >
            <Receipt className="w-4 h-4 shrink-0 text-emerald-600" /> Receipt / Pay
          </button>
        )}
        {hasPerm('stock') && (
          <button
            type="button"
            onClick={() => onGoTab('stock')}
            className="min-h-[48px] px-3 py-2.5 rounded-2xl bg-white border border-slate-200 hover:border-teal-600 text-slate-800 font-bold text-xs flex items-center justify-center gap-2 active:scale-[0.98]"
          >
            <Plus className="w-4 h-4 shrink-0 text-amber-600" /> {t(lang, 'stock')}
          </button>
        )}
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-3.5">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">{t(lang, 'todaySale')}</div>
          <div className="text-lg sm:text-xl font-extrabold text-slate-900 mt-1 tabular-nums">{fmtMoney(stats.todaySaleTotal)}</div>
        </div>
        {hasPerm('profit_view') && (
          <div className="bg-white rounded-2xl border border-slate-200 p-3.5">
            <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">{t(lang, 'netProfit')}</div>
            <div className="text-lg sm:text-xl font-extrabold text-emerald-700 mt-1 tabular-nums">{fmtMoney(stats.todayProfit)}</div>
          </div>
        )}
        <div className="bg-white rounded-2xl border border-slate-200 p-3.5">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">{t(lang, 'todayExp')}</div>
          <div className="text-lg sm:text-xl font-extrabold text-rose-600 mt-1 tabular-nums">{fmtMoney(stats.todayExp)}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-3.5">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">{t(lang, 'todayPur')}</div>
          <div className="text-lg sm:text-xl font-extrabold text-slate-900 mt-1 tabular-nums">{fmtMoney(stats.todayPur)}</div>
        </div>
      </div>

      {/* Account Balances */}
      {hasPerm('cash_view') && (
        <div className="bg-white rounded-2xl border border-slate-200 p-3.5">
          <div className="flex items-center justify-between mb-2.5">
            <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide flex items-center gap-1.5">
              <Wallet className="w-4 h-4 text-teal-700" /> Account Balances
            </h3>
            <button
              type="button"
              onClick={() => onGoTab('accounts')}
              className="text-xs font-semibold text-teal-700 flex items-center gap-0.5 min-h-[32px]"
            >
              Ledger <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {(['Cash', 'bKash', 'Nagad', 'Rocket', 'Bank'] as const).map(acc => (
              <div key={acc} className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2">
                <div className="text-[11px] font-semibold text-slate-500">{acc}</div>
                <div className="text-sm font-bold text-slate-900 tabular-nums mt-0.5">{fmtMoney(stats.accBalances[acc])}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Inventory & Due Alerts */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
            <Package className="w-3.5 h-3.5 text-teal-700" /> {t(lang, 'stockVal')}
          </div>
          <div className="text-base font-extrabold text-slate-900 mt-1 tabular-nums">{fmtMoney(stats.stockValue)}</div>
        </div>
        <button
          type="button"
          onClick={() => onGoTab('parties')}
          className="text-left bg-white rounded-2xl border border-slate-200 p-3.5 hover:border-teal-600 transition"
        >
          <div className="text-[11px] font-semibold text-slate-500">{t(lang, 'clientDue')}</div>
          <div className="text-base font-extrabold text-amber-700 mt-1 tabular-nums">{fmtMoney(stats.clientDue)}</div>
        </button>
        <button
          type="button"
          onClick={() => onGoTab('parties')}
          className="text-left bg-white rounded-2xl border border-slate-200 p-3.5 hover:border-teal-600 transition"
        >
          <div className="text-[11px] font-semibold text-slate-500">{t(lang, 'supDue')}</div>
          <div className="text-base font-extrabold text-rose-600 mt-1 tabular-nums">{fmtMoney(stats.supDue)}</div>
        </button>
        <button
          type="button"
          onClick={() => onGoTab('stock')}
          className="text-left bg-white rounded-2xl border border-slate-200 p-3.5 hover:border-amber-500 transition"
        >
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-700">
            <AlertTriangle className="w-3.5 h-3.5" /> {t(lang, 'lowStock')}
          </div>
          <div className="text-base font-extrabold text-slate-900 mt-1 tabular-nums">{stats.lowStock} items</div>
        </button>
        <button
          type="button"
          onClick={() => onGoTab('stock')}
          className="col-span-2 lg:col-span-1 text-left bg-white rounded-2xl border border-slate-200 p-3.5 hover:border-rose-500 transition"
        >
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-rose-700">
            <Clock className="w-3.5 h-3.5" /> {t(lang, 'expiring')}
          </div>
          <div className="text-base font-extrabold text-slate-900 mt-1 tabular-nums">{stats.expiring} items</div>
        </button>
      </div>

      {/* Recent Sales Preview */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide">Recent Invoices</h3>
          <button type="button" onClick={() => onGoTab('sales')} className="text-xs font-semibold text-teal-700">
            View All
          </button>
        </div>
        <div className="divide-y divide-slate-100">
          {db.sales.slice(0, 6).map(s => (
            <div key={s.id} className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <div className="font-bold text-slate-900 truncate">
                  {s.id} · {s.customerName}
                </div>
                <div className="text-[11px] text-slate-500">
                  {new Date(s.date).toLocaleDateString()} · {s.items.length} items · {s.method}
                </div>
              </div>
              <div className="text-right shrink-0 tabular-nums">
                <div className="font-bold text-slate-900">{fmtMoney(s.total)}</div>
                {s.due > 0 && <div className="text-[11px] font-semibold text-rose-600">Due: ৳{s.due.toFixed(0)}</div>}
              </div>
            </div>
          ))}
          {db.sales.length === 0 && (
            <div className="p-6 text-center text-xs text-slate-400">
              No sales recorded yet. Tap "{t(lang, 'newSale')}" to create your first invoice.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
