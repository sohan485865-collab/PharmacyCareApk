import type { AccountName, LineItem, PharmacyDB, Purchase, Sale } from '../types/pharmacy';

export const ACCOUNTS: AccountName[] = ['Cash', 'bKash', 'Nagad', 'Rocket', 'Bank'];

export const todayStr = (): string => new Date().toISOString().split('T')[0];

export function combineDate(d?: string): string {
  if (!d) return new Date().toISOString();
  if (d.includes('T')) return d;
  return `${d}T${new Date().toISOString().split('T')[1]}`;
}

export function fmtMoney(val: number | undefined | null): string {
  const n = Number(val) || 0;
  return '৳ ' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function fmtShortMoney(val: number | undefined | null): string {
  const n = Number(val) || 0;
  return '৳' + n.toFixed(2);
}

export function fmtDate(iso?: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function fmtDateTime(iso?: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return String(iso);
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function inDateRange(iso: string | undefined, from: string, to: string): boolean {
  const d = (iso || '').split('T')[0];
  return (!from || d >= from) && (!to || d <= to);
}

export function dUntil(d?: string): number {
  if (!d) return 99999;
  const ms = Date.parse(d);
  if (isNaN(ms)) return 99999;
  return Math.ceil((ms - Date.now()) / 86400000);
}

export function nextCode<T extends object>(
  prefix: string,
  list: T[],
  field = 'code',
  start = 1001
): string {
  let max = start - 1;
  (list || []).forEach(x => {
    const v = String((x as Record<string, unknown>)[field] || '');
    if (v.startsWith(prefix + '-')) {
      const n = parseInt(v.slice(prefix.length + 1), 10);
      if (!isNaN(n) && n > max) max = n;
    }
  });
  return `${prefix}-${max + 1}`;
}

export function calcLineTotal(i: Pick<LineItem, 'price' | 'qty' | 'discPct'>): number {
  const price = Number(i.price) || 0;
  const qty = Number(i.qty) || 0;
  const dp = Math.min(100, Math.max(0, Number(i.discPct) || 0));
  return Number((price * qty * (1 - dp / 100)).toFixed(2));
}

export function amountInWords(amt: number): string {
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const two = (n: number) => (n < 20 ? ones[n] : tens[Math.floor(n / 10)] + (n % 10 ? '-' + ones[n % 10] : ''));
  const three = (n: number) => {
    const h = Math.floor(n / 100);
    const r = n % 100;
    return (h ? ones[h] + ' Hundred' : '') + (h && r ? ' ' : '') + (r ? two(r) : '');
  };
  const words = (n: number): string => {
    if (!n) return 'Zero';
    const out: string[] = [];
    const cr = Math.floor(n / 10000000);
    n %= 10000000;
    if (cr) out.push(words(cr) + ' Crore');
    const lk = Math.floor(n / 100000);
    n %= 100000;
    if (lk) out.push(two(lk) + ' Lakh');
    const th = Math.floor(n / 1000);
    n %= 1000;
    if (th) out.push(two(th) + ' Thousand');
    if (n) out.push(three(n));
    return out.join(' ').trim();
  };
  const val = Math.max(0, Math.round((Number(amt) || 0) * 100) / 100);
  const tk = Math.floor(val);
  const ps = Math.round((val - tk) * 100);
  if (!tk && !ps) return 'Zero Taka Only';
  return ((tk ? words(tk) + ' Taka' : '') + (tk && ps ? ' and ' : '') + (ps ? two(ps) + ' Paisa' : '') + ' Only').trim();
}

export function getInvBreakdown(s: Sale, db?: PharmacyDB) {
  const visitAmt = Number(s.visit) || 0;
  const gross = (s.items || []).reduce((a, i) => a + calcLineTotal(i), 0) + visitAmt;
  const disc = Number(s.discount) || 0;
  const totalAmt = gross > 0 ? gross : (Number(s.total) || 0) + disc;
  const netBill = Math.max(0, totalAmt - disc);
  let prevDue = Number(s.prevDue) || 0;
  if (typeof s.prevDue !== 'number' && s.customerId && db) {
    const c = db.customers.find(x => x.id === s.customerId);
    if (c) {
      const ts = new Date(s.date).getTime();
      const priorSalesDue = db.sales
        .filter(x => x.customerId === c.id && x.id !== s.id && new Date(x.date).getTime() < ts)
        .reduce((a, x) => a + (Number(x.due) || 0), 0);
      const priorPaid = db.dueHistory
        .filter(h => h.customerId === c.id && new Date(h.date).getTime() <= ts)
        .reduce((a, h) => a + (Number(h.amount) || 0), 0);
      prevDue = Math.max(0, (Number(c.openingDue) || 0) + priorSalesDue - priorPaid);
    }
  }
  const totalDue = netBill + prevDue;
  const cashAmt = Number(s.paid != null ? s.paid : s.total) || 0;
  const curBal = Math.max(0, totalDue - cashAmt);
  return {
    visitAmt,
    totalAmt,
    disc,
    netBill,
    prevDue,
    totalDue,
    cashAmt,
    curBal,
    inWords: amountInWords(totalDue > 0 ? totalDue : netBill),
  };
}

export function getPurBreakdown(p: Purchase, db?: PharmacyDB) {
  const gross = (p.items || []).reduce((a, i) => a + calcLineTotal(i), 0);
  const disc = Number(p.discount) || 0;
  const totalAmt = gross > 0 ? gross : (Number(p.total ?? p.totalCost) || 0) + disc;
  const netBill = Math.max(0, totalAmt - disc);
  let prevDue = Number(p.prevDue) || 0;
  if (typeof p.prevDue !== 'number' && p.supplierId && db) {
    const sup = db.suppliers.find(x => x.id === p.supplierId);
    if (sup) {
      const ts = new Date(p.date).getTime();
      const priorPurDue = db.purchases
        .filter(x => x.supplierId === sup.id && x.id !== p.id && new Date(x.date).getTime() < ts)
        .reduce((a, x) => a + (Number(x.due) || 0), 0);
      const priorPaid = db.supplierPayments
        .filter(h => h.supplierId === sup.id && new Date(h.date).getTime() <= ts)
        .reduce((a, h) => a + (Number(h.amount) || 0), 0);
      prevDue = Math.max(0, (Number(sup.openingDue) || 0) + priorPurDue - priorPaid);
    }
  }
  const totalDue = netBill + prevDue;
  const paidAmt = Number(p.paid != null ? p.paid : netBill) || 0;
  const curBal = Math.max(0, totalDue - paidAmt);
  return {
    totalAmt,
    disc,
    netBill,
    prevDue,
    totalDue,
    paidAmt,
    curBal,
    inWords: amountInWords(totalDue > 0 ? totalDue : netBill),
  };
}

export function getAllAccBalances(db: PharmacyDB): Record<AccountName, number> {
  const b: Record<AccountName, number> = { Cash: 0, bKash: 0, Nagad: 0, Rocket: 0, Bank: 0 };
  const add = (acc: string | undefined, delta: number) => {
    const k = (acc || 'Cash') as AccountName;
    b[k] = (b[k] || 0) + (Number(delta) || 0);
  };
  (db.sales || []).forEach(s => {
    const a = s.paid ?? s.total;
    if (a > 0) add(s.method || 'Cash', a);
  });
  (db.dueHistory || []).forEach(h => add(h.method || 'Cash', h.amount));
  (db.incomes || []).forEach(i => add(i.account || 'Cash', i.amount));
  (db.expenses || []).forEach(e => add(e.account || 'Cash', -(Number(e.amount) || 0)));
  (db.purchases || []).forEach(p => {
    if ((p.paid || 0) > 0) add(p.account || 'Cash', -p.paid);
  });
  (db.supplierPayments || []).forEach(sp => add(sp.account || 'Cash', -(Number(sp.amount) || 0)));
  (db.salesReturns || []).forEach(r => {
    if (r.refundMode === 'CashRefund') add(r.account || 'Cash', -(Number(r.amount) || 0));
  });
  (db.purchaseReturns || []).forEach(r => {
    if (r.refundMode === 'CashRefund') add(r.account || 'Cash', r.amount);
  });
  (db.transfers || []).forEach(t => {
    add(t.fromAccount, -(Number(t.amount) || 0));
    add(t.toAccount, Number(t.amount) || 0);
  });
  (db.ownerLedger || []).forEach(o => add(o.account || 'Cash', o.type === 'in' ? o.amount : -(Number(o.amount) || 0)));
  return b;
}

export interface AccLedgerRow {
  date: string;
  ref: string;
  desc: string;
  inA: number;
  outA: number;
  by: string;
}

export function getAccTx(db: PharmacyDB, acc: AccountName): AccLedgerRow[] {
  const tx: AccLedgerRow[] = [];
  const byName = (x: { createdByName?: string; updatedByName?: string }) => x.createdByName || x.updatedByName || 'Owner';
  db.sales.forEach(s => {
    const a = s.paid ?? s.total;
    if ((s.method || 'Cash') === acc && a > 0) tx.push({ date: s.date, ref: s.id, desc: `POS Sale (${s.customerName})`, inA: a, outA: 0, by: byName(s) });
  });
  db.dueHistory.forEach(h => {
    if ((h.method || 'Cash') === acc) tx.push({ date: h.date, ref: h.receiptNo, desc: `Receipt: ${h.customerName}`, inA: h.amount, outA: 0, by: byName(h) });
  });
  db.incomes.forEach(i => {
    if ((i.account || 'Cash') === acc) tx.push({ date: i.date, ref: i.voucherNo, desc: i.title || 'Extra Income', inA: i.amount, outA: 0, by: byName(i) });
  });
  db.expenses.forEach(e => {
    if ((e.account || 'Cash') === acc) tx.push({ date: e.date, ref: e.voucherNo, desc: e.title || 'Expense', inA: 0, outA: e.amount, by: byName(e) });
  });
  db.purchases.forEach(p => {
    if ((p.account || 'Cash') === acc && p.paid > 0) tx.push({ date: p.date, ref: p.voucherNo, desc: `Purchase: ${p.supplierName}`, inA: 0, outA: p.paid, by: byName(p) });
  });
  db.supplierPayments.forEach(sp => {
    if ((sp.account || 'Cash') === acc) tx.push({ date: sp.date, ref: sp.voucherNo, desc: `Sup Pay: ${sp.supplierName}`, inA: 0, outA: sp.amount, by: byName(sp) });
  });
  db.salesReturns.forEach(r => {
    if (r.refundMode === 'CashRefund' && (r.account || 'Cash') === acc) tx.push({ date: r.date, ref: r.voucherNo, desc: `SR: ${r.medName}`, inA: 0, outA: r.amount, by: byName(r) });
  });
  db.purchaseReturns.forEach(r => {
    if (r.refundMode === 'CashRefund' && (r.account || 'Cash') === acc) tx.push({ date: r.date, ref: r.voucherNo, desc: `PR: ${r.medName}`, inA: r.amount, outA: 0, by: byName(r) });
  });
  db.transfers.forEach(t => {
    if (t.fromAccount === acc) tx.push({ date: t.date, ref: t.voucherNo, desc: `To ${t.toAccount}`, inA: 0, outA: t.amount, by: byName(t) });
    if (t.toAccount === acc) tx.push({ date: t.date, ref: t.voucherNo, desc: `From ${t.fromAccount}`, inA: t.amount, outA: 0, by: byName(t) });
  });
  (db.ownerLedger || []).forEach(o => {
    if ((o.account || 'Cash') === acc) tx.push({ date: o.date, ref: o.voucherNo, desc: `${o.type === 'in' ? 'Owner In' : 'Owner Withdraw'}: ${o.title}`, inA: o.type === 'in' ? o.amount : 0, outA: o.type === 'out' ? o.amount : 0, by: byName(o) });
  });
  return tx.sort((a, b) => (Date.parse(a.date) || 0) - (Date.parse(b.date) || 0));
}

const pad2 = (n: number) => String(n).padStart(2, '0');

function normYyMmDd(yymmdd: string): string {
  if (!/^\d{6}$/.test(yymmdd)) return '';
  const yy = parseInt(yymmdd.slice(0, 2), 10);
  const mm = parseInt(yymmdd.slice(2, 4), 10);
  let dd = parseInt(yymmdd.slice(4, 6), 10);
  if (mm < 1 || mm > 12) return '';
  const yyyy = 2000 + yy;
  if (dd === 0) dd = new Date(yyyy, mm, 0).getDate();
  if (dd < 1 || dd > 31) return '';
  return `${yyyy}-${pad2(mm)}-${pad2(dd)}`;
}

export function extractExpFromText(t: string): string {
  const s = String(t || '').trim();
  let m = s.match(/\b(20[2-4]\d)[-/.](0[1-9]|1[0-2])[-/.](0[1-9]|[12]\d|3[01])\b/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/\b(0?[1-9]|[12]\d|3[01])[-/.](0?[1-9]|1[0-2])[-/.](20[2-4]\d)\b/);
  if (m) return `${m[3]}-${pad2(parseInt(m[2], 10))}-${pad2(parseInt(m[1], 10))}`;
  m = s.match(/(?:exp(?:iry)?[:.\s-]*)?\b(0?[1-9]|1[0-2])[-/.](20[2-4]\d)\b/i);
  if (m) {
    const mm = parseInt(m[1], 10);
    const yy = parseInt(m[2], 10);
    return `${yy}-${pad2(mm)}-${pad2(new Date(yy, mm, 0).getDate())}`;
  }
  m = s.match(/(?:exp(?:iry)?[:.\s-]*)\b(0?[1-9]|1[0-2])[-/.]([2-4]\d)\b/i);
  if (m) {
    const mm = parseInt(m[1], 10);
    const yy = 2000 + parseInt(m[2], 10);
    return `${yy}-${pad2(mm)}-${pad2(new Date(yy, mm, 0).getDate())}`;
  }
  const mons: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  m = s.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[\s/-]*(20[2-4]\d|[2-4]\d)\b/i);
  if (m) {
    const mm = mons[m[1].slice(0, 3).toLowerCase()];
    const rY = parseInt(m[2], 10);
    const yy = rY < 100 ? 2000 + rY : rY;
    return `${yy}-${pad2(mm)}-${pad2(new Date(yy, mm, 0).getDate())}`;
  }
  return '';
}

export interface ParsedScan {
  raw: string;
  barcode: string;
  name: string;
  generic: string;
  brand: string;
  expiry: string;
  batch: string;
  price: number | null;
}

export function parseScanPayload(rawInput: string): ParsedScan {
  const raw = String(rawInput || '').trim();
  const out: ParsedScan = { raw, barcode: '', name: '', generic: '', brand: '', expiry: '', batch: '', price: null };
  if (!raw) return out;
  if (raw.startsWith('{') && raw.endsWith('}')) {
    try {
      const o = JSON.parse(raw);
      return {
        raw,
        barcode: String(o.barcode || o.gtin || o.code || '').trim(),
        name: String(o.name || o.item || '').trim(),
        generic: String(o.generic || '').trim(),
        brand: String(o.brand || o.company || '').trim(),
        expiry: String(o.expiry || o.exp || '').trim(),
        batch: String(o.batch || o.lot || '').trim(),
        price: o.buyPrice != null ? Number(o.buyPrice) : o.price != null ? Number(o.price) : null,
      };
    } catch {
      // ignore json parse err
    }
  }
  if (/\(01\)\d{8,14}/.test(raw)) {
    const gtin = (raw.match(/\(01\)(\d{8,14})/) || [])[1] || '';
    const exp = (raw.match(/\(17\)(\d{6})/) || [])[1] || '';
    const bat = (raw.match(/\(10\)([^\x1D(]+)/) || [])[1] || '';
    out.barcode = gtin.length === 14 && gtin.startsWith('0') ? gtin.slice(1) : gtin;
    out.expiry = normYyMmDd(exp);
    out.batch = bat.trim();
    return out;
  }
  const cleanGs1 = raw.replace(/^\x1D+/, '');
  const gM = cleanGs1.match(/^01(\d{14})(?:17(\d{6}))?(?:10([^\x1D]+))?/);
  if (gM && cleanGs1.length >= 18) {
    out.barcode = gM[1].startsWith('0') ? gM[1].slice(1) : gM[1];
    out.expiry = gM[2] ? normYyMmDd(gM[2]) : '';
    out.batch = (gM[3] || '').split('\x1D')[0].trim();
    return out;
  }
  if (/^(MED-\d+|\d{6,14})$/i.test(raw)) {
    out.barcode = raw;
    return out;
  }
  out.expiry = extractExpFromText(raw);
  const bM = raw.match(/(?:batch|lot|b\.?\s*no\.?)[:\s#-]*([A-Z0-9-]{2,18})/i);
  const pM = raw.match(/(?:mrp|price|tk|৳|rate)[:.\s-]*(\d+(?:\.\d{1,2})?)/i);
  out.batch = bM ? bM[1].trim() : '';
  out.price = pM ? Number(pM[1]) : null;
  out.name = raw
    .replace(/(?:exp(?:iry)?[:.\s-]*(?:\d{1,4}[-/.]\d{1,2}(?:[-/.]\d{2,4})?|[a-z]{3,9}[\s/-]*\d{2,4}))/gi, ' ')
    .replace(/(?:batch|lot|b\.?\s*no\.?)[:\s#-]*[A-Z0-9-]{2,18}/gi, ' ')
    .replace(/(?:mrp|price|tk|৳|rate)[:.\s-]*\d+(?:\.\d{1,2})?/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return out;
}

export const SIDEBAR_THEME_PRESETS = [
  { id: 'slate', label: 'Midnight Slate', bg: '#0f172a', accent: '#2dd4bf' },
  { id: 'teal', label: 'Deep Teal', bg: '#134e4a', accent: '#5eead4' },
  { id: 'navy', label: 'Ocean Navy', bg: '#172554', accent: '#93c5fd' },
  { id: 'forest', label: 'Forest Pine', bg: '#14532d', accent: '#86efac' },
  { id: 'indigo', label: 'Royal Indigo', bg: '#1e1b4b', accent: '#a5b4fc' },
  { id: 'plum', label: 'Plum Dusk', bg: '#3b0764', accent: '#d8b4fe' },
  { id: 'espresso', label: 'Warm Espresso', bg: '#292524', accent: '#fdba74' },
];
