import React, { useEffect, useMemo, useState } from 'react';
import { Plus, ScanLine, Search, Trash2, UserPlus } from 'lucide-react';
import type {
  AccountName,
  Customer,
  LineItem,
  Medicine,
  PharmacyDB,
  Purchase,
  PurchaseOrder,
  Sale,
  Supplier,
} from '../types/pharmacy';
import { ACCOUNTS, calcLineTotal, todayStr } from '../utils/format';
import { DraggableModal } from './DraggableModal';

interface PosModalProps {
  open: boolean;
  mode: 'sale' | 'purchase';
  db: PharmacyDB;
  editSale?: Sale | null;
  editPurchase?: Purchase | null;
  fromPO?: PurchaseOrder | null;
  canBarcodeScan: boolean;
  onClose: () => void;
  onOpenScanner: () => void;
  scannedPayload: string | null;
  onConsumeScan: () => void;
  onSaveSale: (payload: Partial<Sale>) => Promise<void>;
  onSavePurchase: (payload: Partial<Purchase>) => Promise<void>;
  onQuickAddMedicine: (med: Partial<Medicine>) => Promise<Medicine | null>;
  onAlert: (msg: string) => void;
}

export const PosModal: React.FC<PosModalProps> = ({
  open,
  mode,
  db,
  editSale,
  editPurchase,
  fromPO,
  canBarcodeScan,
  onClose,
  onOpenScanner,
  scannedPayload,
  onConsumeScan,
  onSaveSale,
  onSavePurchase,
  onQuickAddMedicine,
  onAlert,
}) => {
  const [date, setDate] = useState(todayStr());
  const [query, setQuery] = useState('');
  const [cart, setCart] = useState<LineItem[]>([]);
  const [selectedPartyId, setSelectedPartyId] = useState<number | ''>('');
  const [walkInName, setWalkInName] = useState('Walk-in Client');
  const [walkInPhone, setWalkInPhone] = useState('');
  const [discount, setDiscount] = useState('0');
  const [visitFee, setVisitFee] = useState('0');
  const [paidInput, setPaidInput] = useState('');
  const [paidTouched, setPaidTouched] = useState(false);
  const [account, setAccount] = useState<AccountName>('Cash');
  const [note, setNote] = useState('');
  const [showNewMedForm, setShowNewMedForm] = useState(false);
  const [newMedName, setNewMedName] = useState('');
  const [newMedBrand, setNewMedBrand] = useState('');
  const [newMedGeneric, setNewMedGeneric] = useState('');
  const [newMedBuy, setNewMedBuy] = useState('');
  const [newMedSell, setNewMedSell] = useState('');
  const [newMedExp, setNewMedExp] = useState('2028-12-31');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setShowNewMedForm(false);
    if (mode === 'sale' && editSale) {
      setDate(editSale.date.split('T')[0]);
      setCart(editSale.items.map(i => ({ ...i })));
      setSelectedPartyId(editSale.customerId || '');
      setWalkInName(editSale.customerName || 'Walk-in Client');
      setWalkInPhone(editSale.customerPhone || '');
      setDiscount(String(editSale.discount || 0));
      setVisitFee(String(editSale.visit || 0));
      setPaidInput(String(editSale.paid ?? editSale.total));
      setPaidTouched(true);
      setAccount(editSale.method || 'Cash');
      setNote(editSale.note || '');
    } else if (mode === 'purchase' && editPurchase) {
      setDate(editPurchase.date.split('T')[0]);
      setCart(editPurchase.items.map(i => ({ ...i })));
      setSelectedPartyId(editPurchase.supplierId);
      setDiscount(String(editPurchase.discount || 0));
      setVisitFee('0');
      setPaidInput(String(editPurchase.paid ?? editPurchase.total));
      setPaidTouched(true);
      setAccount(editPurchase.account || 'Cash');
      setNote(editPurchase.note || '');
    } else if (mode === 'purchase' && fromPO) {
      setDate(todayStr());
      setCart(fromPO.items.map(i => ({ ...i })));
      setSelectedPartyId(fromPO.supplierId);
      setDiscount(String(fromPO.discount || 0));
      setVisitFee('0');
      setPaidTouched(false);
      setAccount('Cash');
      setNote(`From ${fromPO.poNo}`);
    } else {
      setDate(todayStr());
      setCart([]);
      setSelectedPartyId('');
      setWalkInName('Walk-in Client');
      setWalkInPhone('');
      setDiscount('0');
      setVisitFee('0');
      setPaidInput('');
      setPaidTouched(false);
      setAccount('Cash');
      setNote('');
    }
  }, [open, mode, editSale, editPurchase, fromPO]);

  const addMedToCart = (m: Medicine, extra?: { expiry?: string; batch?: string; price?: number | null }) => {
    const defaultPrice = mode === 'sale' ? Number(m.sellPrice) || 0 : Number(m.buyPrice) || Number((m.sellPrice * 0.88).toFixed(2));
    const unitPrice = extra?.price != null && extra.price >= 0 ? extra.price : defaultPrice;
    const expiry = extra?.expiry || m.expiry || '2028-12-31';

    setCart(prev => {
      const idx = prev.findIndex(c => c.id === m.id && (mode === 'sale' || (c.expiry || '') === expiry));
      if (idx > -1) {
        if (mode === 'sale' && prev[idx].qty + 1 > m.stockPcs) {
          onAlert(`স্টক কম আছে! বর্তমান স্টক: ${m.stockPcs} pcs`);
          return prev;
        }
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + 1 };
        return next;
      }
      if (mode === 'sale' && m.stockPcs <= 0) {
        onAlert(`${m.name} স্টকে নেই (Stock: 0)! আগে Purchase বা Opening Stock দিন।`);
        return prev;
      }
      return [
        ...prev,
        {
          id: m.id,
          name: m.name,
          brand: m.brand,
          generic: m.generic,
          qty: 1,
          price: unitPrice,
          discPct: 0,
          expiry,
          batch: extra?.batch || m.batch || '',
          barcode: m.barcode,
        },
      ];
    });
  };

  // Consume barcode scan if passed from CameraScannerModal
  useEffect(() => {
    if (!open || !scannedPayload) return;
    const q = scannedPayload.trim().toLowerCase();
    const match = db.medicines.find(
      m =>
        (m.barcode && m.barcode.toLowerCase() === q) ||
        m.code.toLowerCase() === q ||
        m.name.toLowerCase().includes(q)
    );
    if (match) {
      addMedToCart(match);
    } else {
      setQuery(scannedPayload);
      onAlert(`"${scannedPayload}" খুঁজে পাওয়া যায়নি। সার্চ থেকে সিলেক্ট করুন বা নতুন যোগ করুন।`);
    }
    onConsumeScan();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scannedPayload, open]);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = db.medicines;
    if (!q) {
      return mode === 'sale'
        ? list.filter(m => m.stockPcs > 0).slice(0, 15)
        : list.filter(m => !m.isCatalog || m.stockPcs > 0).slice(0, 15);
    }
    const out: Medicine[] = [];
    for (let i = 0; i < list.length && out.length < 25; i++) {
      const m = list[i];
      if (
        m.name.toLowerCase().includes(q) ||
        m.generic.toLowerCase().includes(q) ||
        m.brand.toLowerCase().includes(q) ||
        m.code.toLowerCase().includes(q) ||
        (m.barcode || '').toLowerCase().includes(q)
      ) {
        out.push(m);
      }
    }
    return out;
  }, [query, db.medicines, mode]);

  const subtotal = useMemo(() => cart.reduce((s, it) => s + calcLineTotal(it), 0), [cart]);
  const visitNum = mode === 'sale' ? Math.max(0, Number(visitFee) || 0) : 0;
  const discNum = Math.max(0, Number(discount) || 0);
  const netTotal = Math.max(0, Number((subtotal + visitNum - discNum).toFixed(2)));
  const paidNum = paidTouched ? Math.max(0, Number(paidInput) || 0) : netTotal;
  const dueNum = Math.max(0, Number((netTotal - paidNum).toFixed(2)));

  const selectedCustomer: Customer | undefined =
    mode === 'sale' && selectedPartyId ? db.customers.find(c => c.id === Number(selectedPartyId)) : undefined;
  const selectedSupplier: Supplier | undefined =
    mode === 'purchase' && selectedPartyId ? db.suppliers.find(s => s.id === Number(selectedPartyId)) : undefined;

  const handleSave = async () => {
    if (!cart.length) {
      onAlert('কার্টে অন্তত একটি ওষুধ যোগ করুন!');
      return;
    }
    if (mode === 'purchase' && !selectedSupplier) {
      onAlert('আগে Supplier সিলেক্ট করুন!');
      return;
    }
    setSaving(true);
    try {
      if (mode === 'sale') {
        await onSaveSale({
          id: editSale?.id,
          date,
          customerId: selectedCustomer?.id || null,
          customerCode: selectedCustomer?.code || '',
          customerName: selectedCustomer?.name || walkInName.trim() || 'Walk-in Client',
          customerPhone: selectedCustomer?.phone || walkInPhone.trim(),
          items: cart,
          visit: visitNum,
          discount: discNum,
          total: netTotal,
          paid: paidNum,
          due: dueNum,
          method: account,
          note,
        });
      } else {
        await onSavePurchase({
          id: editPurchase?.id,
          date,
          supplierId: selectedSupplier!.id,
          poId: fromPO?.id || editPurchase?.poId,
          poNo: fromPO?.poNo || editPurchase?.poNo,
          items: cart,
          discount: discNum,
          total: netTotal,
          paid: paidNum,
          due: dueNum,
          account,
          note,
        });
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleCreateQuickMed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMedName.trim()) return onAlert('ওষুধের নাম দিন!');
    const created = await onQuickAddMedicine({
      name: newMedName.trim(),
      brand: newMedBrand.trim(),
      generic: newMedGeneric.trim(),
      buyPrice: Number(newMedBuy) || 0,
      sellPrice: Number(newMedSell) || 0,
      expiry: newMedExp || '2028-12-31',
      stockPcs: 0,
      pcsPerBox: 10,
    });
    if (created) {
      addMedToCart(created);
      setNewMedName('');
      setNewMedBrand('');
      setNewMedGeneric('');
      setNewMedBuy('');
      setNewMedSell('');
      setShowNewMedForm(false);
    }
  };

  return (
    <DraggableModal
      open={open}
      onClose={onClose}
      title={
        mode === 'sale'
          ? editSale
            ? `Edit Sale · ${editSale.id}`
            : 'POS Sales Invoice'
          : editPurchase
          ? `Edit Purchase · ${editPurchase.voucherNo}`
          : fromPO
          ? `Purchase from ${fromPO.poNo}`
          : 'Purchase & Stock In'
      }
      subtitle="Drag header to move · Tap minimize to check stock"
      maxWidthClass="max-w-4xl"
      zIndex={70}
      footer={
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="text-xs font-semibold text-slate-700 tabular-nums">
            Net: <b className="text-base text-slate-900">৳{netTotal.toFixed(2)}</b> · Paid:{' '}
            <b className="text-emerald-700">৳{paidNum.toFixed(2)}</b> · Due:{' '}
            <b className={dueNum > 0 ? 'text-rose-600' : 'text-slate-600'}>৳{dueNum.toFixed(2)}</b>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 sm:flex-none min-h-[46px] px-4 rounded-xl border border-slate-300 bg-white font-bold text-xs text-slate-700"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="flex-1 sm:flex-none min-h-[46px] px-6 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-sm shadow-md active:scale-[0.98]"
            >
              {saving ? 'Saving...' : mode === 'sale' ? 'Complete Sale' : 'Save Purchase'}
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Search & Barcode Bar */}
        <div className="flex flex-wrap gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search medicine name, generic, brand or barcode..."
              className="w-full min-h-[44px] pl-10 pr-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
          {canBarcodeScan && (
            <button
              type="button"
              onClick={onOpenScanner}
              className="min-h-[44px] px-3.5 rounded-xl bg-slate-900 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <ScanLine className="w-4 h-4 text-teal-400" /> Scan
            </button>
          )}
          {mode === 'purchase' && (
            <button
              type="button"
              onClick={() => setShowNewMedForm(v => !v)}
              className="min-h-[44px] px-3.5 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 text-xs font-bold flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> New Item
            </button>
          )}
        </div>

        {showNewMedForm && mode === 'purchase' && (
          <form onSubmit={handleCreateQuickMed} className="p-3 rounded-2xl bg-teal-50/70 border border-teal-200 grid grid-cols-2 sm:grid-cols-3 gap-2">
            <input required placeholder="Medicine Name *" value={newMedName} onChange={e => setNewMedName(e.target.value)} className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-2.5 text-xs col-span-2 sm:col-span-1" />
            <input placeholder="Company / Brand" value={newMedBrand} onChange={e => setNewMedBrand(e.target.value)} className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-2.5 text-xs" />
            <input placeholder="Generic" value={newMedGeneric} onChange={e => setNewMedGeneric(e.target.value)} className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-2.5 text-xs" />
            <input type="number" step="0.01" placeholder="Buy Price" value={newMedBuy} onChange={e => setNewMedBuy(e.target.value)} className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-2.5 text-xs" />
            <input type="number" step="0.01" placeholder="MRP / Sell" value={newMedSell} onChange={e => setNewMedSell(e.target.value)} className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-2.5 text-xs" />
            <div className="flex gap-1.5">
              <input type="date" value={newMedExp} onChange={e => setNewMedExp(e.target.value)} className="flex-1 min-h-[40px] rounded-xl border border-slate-300 bg-white px-2 text-xs" />
              <button type="submit" className="min-h-[40px] px-3 rounded-xl bg-teal-700 text-white text-xs font-bold">Add</button>
            </div>
          </form>
        )}

        {/* Medicine Pick Grid */}
        <div className="max-h-44 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pr-1">
          {searchResults.map(m => (
            <button
              key={m.id}
              type="button"
              onClick={() => addMedToCart(m)}
              className="text-left p-2.5 rounded-xl border border-slate-200 hover:border-teal-600 hover:bg-teal-50/50 transition flex items-center justify-between gap-2 min-h-[54px]"
            >
              <div className="min-w-0">
                <div className="font-bold text-xs text-slate-900 truncate">{m.name}</div>
                <div className="text-[11px] text-slate-500 truncate">
                  {m.brand || '-'} · {m.generic || '-'}
                </div>
              </div>
              <div className="text-right shrink-0 tabular-nums">
                <div className="font-bold text-xs text-teal-700">
                  ৳{mode === 'sale' ? Number(m.sellPrice).toFixed(2) : Number(m.buyPrice).toFixed(2)}
                </div>
                <div className={`text-[10px] font-semibold ${m.stockPcs <= 0 ? 'text-rose-600' : m.stockPcs < 20 ? 'text-amber-600' : 'text-slate-500'}`}>
                  Stk: {m.stockPcs}
                </div>
              </div>
            </button>
          ))}
        </div>

        {/* Cart Items */}
        <div className="rounded-2xl border border-slate-200 overflow-hidden">
          <div className="bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700 flex justify-between">
            <span>Cart Items ({cart.length})</span>
            <span className="tabular-nums">Items Total: ৳{subtotal.toFixed(2)}</span>
          </div>
          {cart.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400">
              Tap any medicine above to add to cart
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto">
              {cart.map((item, idx) => (
                <div key={`${item.id}-${idx}`} className="p-2.5 flex flex-col sm:flex-row sm:items-center gap-2 justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-xs text-slate-900 truncate">{item.name}</div>
                    <div className="text-[11px] text-slate-500">{item.brand || '-'}</div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <label className="text-[10px] text-slate-500">
                      Qty
                      <input
                        type="number"
                        min={1}
                        value={item.qty}
                        onChange={e => {
                          const v = Math.max(1, Number(e.target.value) || 1);
                          setCart(prev => prev.map((c, i) => (i === idx ? { ...c, qty: v } : c)));
                        }}
                        className="ml-1 w-14 min-h-[36px] rounded-lg border border-slate-300 px-1.5 text-xs text-right tabular-nums"
                      />
                    </label>
                    <label className="text-[10px] text-slate-500">
                      Rate
                      <input
                        type="number"
                        step="0.01"
                        value={item.price}
                        onChange={e => {
                          const v = Math.max(0, Number(e.target.value) || 0);
                          setCart(prev => prev.map((c, i) => (i === idx ? { ...c, price: v } : c)));
                        }}
                        className="ml-1 w-18 min-h-[36px] rounded-lg border border-slate-300 px-1.5 text-xs text-right tabular-nums"
                      />
                    </label>
                    <label className="text-[10px] text-slate-500">
                      Dis%
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={item.discPct || 0}
                        onChange={e => {
                          const v = Math.min(100, Math.max(0, Number(e.target.value) || 0));
                          setCart(prev => prev.map((c, i) => (i === idx ? { ...c, discPct: v } : c)));
                        }}
                        className="ml-1 w-14 min-h-[36px] rounded-lg border border-slate-300 px-1.5 text-xs text-right tabular-nums"
                      />
                    </label>
                    {mode === 'purchase' && (
                      <input
                        type="date"
                        value={item.expiry || ''}
                        onChange={e => setCart(prev => prev.map((c, i) => (i === idx ? { ...c, expiry: e.target.value } : c)))}
                        className="min-h-[36px] rounded-lg border border-slate-300 px-1.5 text-[11px]"
                      />
                    )}
                    <span className="font-bold text-xs text-slate-900 w-18 text-right tabular-nums">
                      ৳{calcLineTotal(item).toFixed(2)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setCart(prev => prev.filter((_, i) => i !== idx))}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Party & Payment Fields */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 bg-slate-50 p-3 rounded-2xl border border-slate-200">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              {mode === 'sale' ? 'Client (Optional)' : 'Supplier *'}
            </label>
            <select
              value={selectedPartyId}
              onChange={e => setSelectedPartyId(e.target.value ? Number(e.target.value) : '')}
              className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-2.5 text-xs"
            >
              <option value="">
                {mode === 'sale' ? 'Walk-in Client' : '-- Select Supplier --'}
              </option>
              {mode === 'sale'
                ? db.customers.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.code} - {c.name} (Due: ৳{c.due.toFixed(0)})
                    </option>
                  ))
                : db.suppliers.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.code} - {s.name} (Due: ৳{s.due.toFixed(0)})
                    </option>
                  ))}
            </select>
          </div>

          {mode === 'sale' && !selectedPartyId && (
            <>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1 flex items-center gap-1">
                  <UserPlus className="w-3.5 h-3.5" /> Client Name
                </label>
                <input
                  type="text"
                  value={walkInName}
                  onChange={e => setWalkInName(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-2.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Phone</label>
                <input
                  type="tel"
                  value={walkInPhone}
                  onChange={e => setWalkInPhone(e.target.value)}
                  placeholder="01..."
                  className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-2.5 text-xs"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Date</label>
            <input
              type="date"
              value={date}
              onChange={e => setDate(e.target.value)}
              className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-2.5 text-xs"
            />
          </div>

          {mode === 'sale' && (
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Visit / Fee (৳)</label>
              <input
                type="number"
                value={visitFee}
                onChange={e => setVisitFee(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-2.5 text-xs tabular-nums"
              />
            </div>
          )}

          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Overall Discount (৳)</label>
            <input
              type="number"
              value={discount}
              onChange={e => setDiscount(e.target.value)}
              className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-2.5 text-xs tabular-nums"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Account / Method</label>
            <select
              value={account}
              onChange={e => setAccount(e.target.value as AccountName)}
              className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-2.5 text-xs"
            >
              {ACCOUNTS.map(a => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Paid Amount (৳)</label>
            <input
              type="number"
              step="0.01"
              value={paidTouched ? paidInput : String(netTotal)}
              onChange={e => {
                setPaidTouched(true);
                setPaidInput(e.target.value);
              }}
              className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-bold tabular-nums"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Note</label>
            <input
              type="text"
              value={note}
              onChange={e => setNote(e.target.value)}
              placeholder="Optional note..."
              className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-2.5 text-xs"
            />
          </div>
        </div>
      </div>
    </DraggableModal>
  );
};
