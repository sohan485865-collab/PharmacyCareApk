import { getBdMedicines } from '../data/bdMedicines';
import type {
  AccountName,
  ActivityLog,
  AppUser,
  CashTransaction,
  Customer,
  DueHistory,
  Employee,
  LicenseStatus,
  Medicine,
  OwnerTx,
  PermKey,
  PharmacyDB,
  POStatus,
  Prescription,
  Purchase,
  PurchaseOrder,
  PurchaseReturn,
  SalaryRecord,
  Sale,
  SalesReturn,
  ShopInfo,
  Supplier,
  SupplierPayment,
} from '../types/pharmacy';
import {
  ALL_PERMS,
  DEFAULT_SALESMAN_PERMS,
  getOrCreateMachineId,
  getSavedLicenseKey,
  hashPassword,
  saveLicenseKeyRaw,
  verifyLicenseKey,
} from '../utils/crypto';
import { combineDate, nextCode, todayStr } from '../utils/format';

const IDB_NAME = 'pharmacare_pro_offline_v1';
const IDB_STORE = 'kv';
const DB_KEY = 'main_db';
const PRE_RESET_KEY = 'pre_reset_backup';

let _lastId = Date.now();
export const nextId = (): number => (_lastId = Math.max(Date.now(), _lastId + 1));

function openIDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB open failed'));
  });
}

async function idbGet<T>(key: string): Promise<T | null> {
  try {
    const db = await openIDB();
    return await new Promise<T | null>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      const raw = localStorage.getItem('pc_' + key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  }
}

async function idbSet<T>(key: string, val: T): Promise<void> {
  try {
    const db = await openIDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      const req = store.put(val, key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      localStorage.setItem('pc_' + key, JSON.stringify(val));
    } catch {
      // ignore quota error
    }
  }
}

export function normalizeDB(raw?: Partial<PharmacyDB> | null): PharmacyDB {
  const src = raw && typeof raw === 'object' ? raw : {};
  const users: AppUser[] =
    Array.isArray(src.users) && src.users.length > 0
      ? src.users
      : [
          {
            id: 1,
            username: 'admin',
            name: 'Owner',
            role: 'Admin',
            passHash: hashPassword('1234'),
            permissions: [...ALL_PERMS],
          },
        ];

  const si = src.shopInfo && typeof src.shopInfo === 'object' ? src.shopInfo : ({} as Partial<ShopInfo>);
  const di = src.doctorInfo && typeof src.doctorInfo === 'object' ? src.doctorInfo : { name: '', degree: '' };

  return {
    medicines: Array.isArray(src.medicines) ? src.medicines : [],
    sales: Array.isArray(src.sales) ? src.sales : [],
    customers: Array.isArray(src.customers) ? src.customers : [],
    suppliers: Array.isArray(src.suppliers) ? src.suppliers : [],
    purchases: Array.isArray(src.purchases) ? src.purchases : [],
    purchaseOrders: Array.isArray(src.purchaseOrders) ? src.purchaseOrders : [],
    expenses: Array.isArray(src.expenses) ? src.expenses : [],
    incomes: Array.isArray(src.incomes) ? src.incomes : [],
    dueHistory: Array.isArray(src.dueHistory) ? src.dueHistory : [],
    supplierPayments: Array.isArray(src.supplierPayments) ? src.supplierPayments : [],
    salesReturns: Array.isArray(src.salesReturns) ? src.salesReturns : [],
    purchaseReturns: Array.isArray(src.purchaseReturns) ? src.purchaseReturns : [],
    transfers: Array.isArray(src.transfers) ? src.transfers : [],
    ownerLedger: Array.isArray(src.ownerLedger) ? src.ownerLedger : [],
    prescriptions: Array.isArray(src.prescriptions) ? src.prescriptions : [],
    employees: Array.isArray(src.employees) ? src.employees : [],
    salaryRecords: Array.isArray(src.salaryRecords) ? src.salaryRecords : [],
    activityLogs: Array.isArray(src.activityLogs) ? src.activityLogs : [],
    users,
    shopInfo: {
      name: String(si.name || ''),
      address: String(si.address || ''),
      phone: String(si.phone || ''),
      logo: String(si.logo || ''),
      banner: String(si.banner || ''),
      loginLogo: String(si.loginLogo || ''),
      loginBanner: String(si.loginBanner || ''),
      loginTagline: String(si.loginTagline || ''),
      sidebarColor: String(si.sidebarColor || '#0f172a'),
      printFormat: (si.printFormat as ShopInfo['printFormat']) || 'A4',
    },
    doctorInfo: {
      name: String(di.name || 'Dr. S. Rahman'),
      degree: String(di.degree || 'MBBS, BCS (Health)'),
    },
  };
}

export function seedCatalog(db: PharmacyDB): number {
  const catalog = getBdMedicines();
  if (!catalog.length) return 0;
  const existingKeys = new Set(
    db.medicines.map(
      m => `${String(m.name || '').trim().toLowerCase()}||${String(m.brand || '').trim().toLowerCase()}`
    )
  );

  let maxMedNum = 1000;
  let maxId = Date.now();
  db.medicines.forEach(m => {
    const code = String(m.code || '');
    if (code.startsWith('MED-')) {
      const n = parseInt(code.slice(4), 10);
      if (!isNaN(n) && n > maxMedNum) maxMedNum = n;
    }
    if (typeof m.id === 'number' && m.id >= maxId) maxId = m.id + 1;
  });

  let added = 0;
  for (const item of catalog) {
    const k = `${item.name.trim().toLowerCase()}||${item.brand.trim().toLowerCase()}`;
    if (existingKeys.has(k)) continue;
    existingKeys.add(k);
    maxMedNum += 1;
    maxId += 1;
    const code = `MED-${maxMedNum}`;
    db.medicines.push({
      id: maxId,
      code,
      barcode: '890' + maxMedNum,
      name: item.name,
      brand: item.brand,
      generic: item.generic,
      batch: `BAT-${maxMedNum}`,
      expiry: '2028-12-31',
      buyPrice: Number(item.buyPrice) || 0,
      sellPrice: Number(item.sellPrice) || 0,
      pcsPerBox: Number(item.pcsPerBox) || 10,
      stockPcs: 0,
      isCatalog: true,
    });
    added += 1;
  }
  return added;
}

export function recalcDB(db: PharmacyDB): PharmacyDB {
  let maxCodeNum = 1000;
  let maxBatchNum = 1000;
  for (const m of db.medicines) {
    const c = String(m.code || '');
    if (c.startsWith('MED-')) {
      const n = parseInt(c.slice(4), 10);
      if (!isNaN(n) && n > maxCodeNum) maxCodeNum = n;
    }
    const b = String(m.batch || '');
    if (b.startsWith('BAT-')) {
      const n = parseInt(b.slice(4), 10);
      if (!isNaN(n) && n > maxBatchNum) maxBatchNum = n;
    }
  }
  for (const m of db.medicines) {
    if (!m.code) {
      maxCodeNum += 1;
      m.code = `MED-${maxCodeNum}`;
    }
    if (!m.batch) {
      maxBatchNum += 1;
      m.batch = `BAT-${maxBatchNum}`;
    }
    if (!m.barcode) m.barcode = '890' + m.code.replace('MED-', '');
    if (typeof m.brand !== 'string') m.brand = '';
    if (typeof m.generic !== 'string') m.generic = '';
  }

  const sDueById = new Map<number, number>();
  const sDueByName = new Map<string, number>();
  for (const s of db.sales) {
    const d = Number(s.due) || 0;
    if (!d) continue;
    if (s.customerId) sDueById.set(s.customerId, (sDueById.get(s.customerId) || 0) + d);
    else if (s.customerName) sDueByName.set(s.customerName, (sDueByName.get(s.customerName) || 0) + d);
  }
  const cPaidById = new Map<number, number>();
  for (const h of db.dueHistory) {
    if (h.customerId) cPaidById.set(h.customerId, (cPaidById.get(h.customerId) || 0) + (Number(h.amount) || 0));
  }
  const cRetById = new Map<number, number>();
  for (const r of db.salesReturns) {
    if (r.customerId && r.refundMode === 'AdjustDue') {
      cRetById.set(r.customerId, (cRetById.get(r.customerId) || 0) + (Number(r.amount) || 0));
    }
  }
  let maxCustNum = 1000;
  for (const c of db.customers) {
    const code = String(c.code || '');
    if (code.startsWith('C-')) {
      const n = parseInt(code.slice(2), 10);
      if (!isNaN(n) && n > maxCustNum) maxCustNum = n;
    }
  }
  for (const c of db.customers) {
    if (!c.code) {
      maxCustNum += 1;
      c.code = `C-${maxCustNum}`;
    }
    const sDue = (sDueById.get(c.id) || 0) + (sDueByName.get(c.name) || 0);
    const paid = cPaidById.get(c.id) || 0;
    const ret = cRetById.get(c.id) || 0;
    if (typeof c.openingDue !== 'number') c.openingDue = Math.max(0, (c.due || 0) - sDue + paid + ret);
    c.due = Math.max(0, c.openingDue + sDue - paid - ret);
  }

  const pDueById = new Map<number, number>();
  for (const p of db.purchases) {
    if (p.supplierId) pDueById.set(p.supplierId, (pDueById.get(p.supplierId) || 0) + (Number(p.due) || 0));
  }
  const sPaidById = new Map<number, number>();
  for (const p of db.supplierPayments) {
    if (p.supplierId) sPaidById.set(p.supplierId, (sPaidById.get(p.supplierId) || 0) + (Number(p.amount) || 0));
  }
  const sRetById = new Map<number, number>();
  for (const r of db.purchaseReturns) {
    if (r.supplierId && r.refundMode === 'AdjustDue') {
      sRetById.set(r.supplierId, (sRetById.get(r.supplierId) || 0) + (Number(r.amount) || 0));
    }
  }
  let maxSupNum = 1000;
  for (const s of db.suppliers) {
    const code = String(s.code || '');
    if (code.startsWith('S-')) {
      const n = parseInt(code.slice(2), 10);
      if (!isNaN(n) && n > maxSupNum) maxSupNum = n;
    }
  }
  for (const s of db.suppliers) {
    if (!s.code) {
      maxSupNum += 1;
      s.code = `S-${maxSupNum}`;
    }
    const pDue = pDueById.get(s.id) || 0;
    const paid = sPaidById.get(s.id) || 0;
    const ret = sRetById.get(s.id) || 0;
    if (typeof s.openingDue !== 'number') s.openingDue = Math.max(0, (s.due || 0) - pDue + paid + ret);
    s.due = Math.max(0, s.openingDue + pDue - paid - ret);
  }
  return db;
}

export async function loadInitialDB(licensedShop?: string): Promise<PharmacyDB> {
  const stored = await idbGet<Partial<PharmacyDB>>(DB_KEY);
  let db = normalizeDB(stored);
  if (!stored || db.medicines.length === 0) {
    seedCatalog(db);
  }
  if (licensedShop && (!db.shopInfo.name || /^pharmacare\s*pro/i.test(db.shopInfo.name))) {
    db.shopInfo.name = licensedShop;
  }
  recalcDB(db);
  await idbSet(DB_KEY, db);
  return db;
}

export async function persistDB(db: PharmacyDB): Promise<PharmacyDB> {
  const next = recalcDB(normalizeDB(db));
  await idbSet(DB_KEY, next);
  return next;
}

export function getCurrentLicense(): LicenseStatus {
  const machineId = getOrCreateMachineId();
  const key = getSavedLicenseKey();
  return verifyLicenseKey(key, machineId);
}

export async function activateLicenseAndSyncDB(
  rawKey: string,
  curDb: PharmacyDB
): Promise<{ ok: boolean; status: LicenseStatus; db: PharmacyDB }> {
  const machineId = getOrCreateMachineId();
  const status = verifyLicenseKey(rawKey, machineId);
  if (!status.valid) {
    return { ok: false, status, db: curDb };
  }
  saveLicenseKeyRaw(rawKey);

  const licensedShop = String(status.info?.shop || '').trim();
  const curName = String(curDb.shopInfo?.name || '').trim();
  const shouldUpdateName =
    licensedShop && (!curName || /^pharmacare\s*pro/i.test(curName) || curName === 'My Pharmacy');

  const nextDb: PharmacyDB = {
    ...curDb,
    shopInfo: {
      ...curDb.shopInfo,
      name: shouldUpdateName ? licensedShop : curDb.shopInfo.name,
      loginLogo: String(status.info?.loginLogo || curDb.shopInfo.loginLogo || ''),
      loginBanner: String(status.info?.loginBanner || curDb.shopInfo.loginBanner || ''),
    },
  };
  const saved = await persistDB(nextDb);
  return { ok: true, status, db: saved };
}

export function resolveUserPermissions(user: AppUser, lic: LicenseStatus): PermKey[] {
  const base =
    user.id === 1
      ? [...ALL_PERMS]
      : Array.isArray(user.permissions)
      ? user.permissions
      : user.role === 'Admin'
      ? [...ALL_PERMS]
      : [...DEFAULT_SALESMAN_PERMS];
  if (!lic.valid || !lic.features.length) return base;
  const allowed = new Set(lic.features);
  return base.filter(p => allowed.has(p));
}

export function buildCompactBackup(srcDb: PharmacyDB): PharmacyDB {
  const usedMedIds = new Set<number>();
  const collect = (arr: Array<{ items?: Array<{ id?: number }> }>) =>
    arr.forEach(doc => doc.items?.forEach(it => it.id != null && usedMedIds.add(Number(it.id))));
  collect(srcDb.sales);
  collect(srcDb.purchases);
  collect(srcDb.purchaseOrders);
  srcDb.salesReturns.forEach(r => usedMedIds.add(Number(r.medId)));
  srcDb.purchaseReturns.forEach(r => usedMedIds.add(Number(r.medId)));
  return {
    ...srcDb,
    medicines: srcDb.medicines.filter(
      m => !m.isCatalog || (Number(m.stockPcs) || 0) > 0 || (Number(m.openingStock) || 0) > 0 || usedMedIds.has(Number(m.id))
    ),
    activityLogs: srcDb.activityLogs.slice(0, 200),
  };
}

export async function savePreResetSnapshot(db: PharmacyDB): Promise<void> {
  await idbSet(PRE_RESET_KEY, buildCompactBackup(db));
}

export async function loadPreResetSnapshot(): Promise<PharmacyDB | null> {
  const snap = await idbGet<Partial<PharmacyDB>>(PRE_RESET_KEY);
  return snap ? normalizeDB(snap) : null;
}

export function extractValidShopBackup(rawText: string): { ok: true; raw: Partial<PharmacyDB> } | { ok: false; msg: string } {
  try {
    const clean = rawText.replace(/^\uFEFF/, '').trim();
    if (!clean) return { ok: false, msg: 'ফাইলটি সম্পূর্ণ খালি!' };
    let parsed = JSON.parse(clean);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      if (parsed.db && typeof parsed.db === 'object') parsed = parsed.db;
      else if (parsed.data && typeof parsed.data === 'object') parsed = parsed.data;
    }
    const shopKeys = ['sales', 'purchases', 'medicines', 'customers', 'suppliers', 'dueHistory', 'employees', 'prescriptions'];
    if (!parsed || typeof parsed !== 'object' || !shopKeys.some(k => Array.isArray(parsed[k]))) {
      return { ok: false, msg: 'সঠিক PharmaCare Save File (.json) নয়!' };
    }
    return { ok: true, raw: parsed as Partial<PharmacyDB> };
  } catch (err) {
    return { ok: false, msg: 'ফাইলটি পড়া যাচ্ছে না: ' + ((err as Error)?.message || 'Invalid JSON') };
  }
}

export function stampLog(
  db: PharmacyDB,
  actor: AppUser,
  action: ActivityLog['action'],
  module: string,
  voucherNo: string,
  summary: string,
  amount = 0
): ActivityLog[] {
  const nowIso = new Date().toISOString();
  const entry: ActivityLog = {
    id: nextId(),
    at: nowIso,
    date: nowIso.split('T')[0],
    userId: actor.id,
    userName: actor.name,
    username: actor.username,
    role: actor.role,
    via: 'Android',
    action,
    module,
    voucherNo: voucherNo || '-',
    summary,
    amount: Number(amount) || 0,
  };
  return [entry, ...(db.activityLogs || [])].slice(0, 500);
}

export function applyActorStamp<T extends object>(obj: T, actor: AppUser): T {
  const nowIso = new Date().toISOString();
  const target = obj as T & {
    createdById?: number;
    createdByName?: string;
    createdByUsername?: string;
    createdByRole?: string;
    createdVia?: string;
    updatedById?: number;
    updatedByName?: string;
    updatedVia?: string;
    updatedAt?: string;
  };
  if (!target.createdByName) {
    target.createdById = actor.id;
    target.createdByName = actor.name;
    target.createdByUsername = actor.username;
    target.createdByRole = actor.role;
    target.createdVia = 'Android';
  }
  target.updatedById = actor.id;
  target.updatedByName = actor.name;
  target.updatedVia = 'Android';
  target.updatedAt = nowIso;
  return target;
}

// Helper mutators returning updated DB
export function mutateSaveSale(db: PharmacyDB, saleInput: Partial<Sale>, actor: AppUser): { ok: true; db: PharmacyDB; sale: Sale } | { ok: false; msg: string } {
  const next = { ...db, medicines: db.medicines.map(m => ({ ...m })), sales: [...db.sales], customers: [...db.customers] };
  const medMap = new Map(next.medicines.map(x => [x.id, x]));
  const visit = Math.max(0, Number(saleInput.visit) || 0);
  const items = saleInput.items || [];
  if (!items.length) return { ok: false, msg: 'কার্টে অন্তত একটি ওষুধ যোগ করুন!' };

  if (saleInput.id) {
    const idx = next.sales.findIndex(x => x.id === saleInput.id);
    if (idx === -1) return { ok: false, msg: 'ইনভয়েস পাওয়া যায়নি!' };
    if (next.sales[idx].locked) return { ok: false, msg: 'ভাউচার লক করা আছে! আগে Unlock করুন।' };
    next.sales[idx].items.forEach(i => {
      const m = medMap.get(i.id);
      if (m) m.stockPcs += i.qty;
    });
    let cost = 0;
    items.forEach(i => {
      const m = medMap.get(i.id);
      if (m) {
        m.stockPcs = Math.max(0, m.stockPcs - i.qty);
        cost += (m.buyPrice || 0) * i.qty;
      }
    });
    const updated: Sale = applyActorStamp(
      {
        ...next.sales[idx],
        ...saleInput,
        items,
        visit,
        date: combineDate(saleInput.date),
        totalCost: cost,
        profit: Number(((Number(saleInput.total) || 0) - cost).toFixed(2)),
      } as Sale,
      actor
    );
    next.sales[idx] = updated;
    next.activityLogs = stampLog(next, actor, 'Update', 'Sale', updated.id, `${updated.customerName} (${items.length} items)`, updated.total);
    return { ok: true, db: recalcDB(next), sale: updated };
  }

  let cost = 0;
  items.forEach(i => {
    const m = medMap.get(i.id);
    if (m) {
      m.stockPcs = Math.max(0, m.stockPcs - i.qty);
      cost += (m.buyPrice || 0) * i.qty;
    }
  });
  let custId = saleInput.customerId || null;
  let custCode = saleInput.customerCode || '';
  let prevDue = Number(saleInput.prevDue);
  if (isNaN(prevDue)) {
    const existingCust = custId ? next.customers.find(c => c.id === custId) : null;
    prevDue = existingCust ? Number(existingCust.due) || 0 : 0;
  }
  const due = Math.max(0, Number(saleInput.due) || 0);
  const custName = String(saleInput.customerName || 'Walk-in Client').trim() || 'Walk-in Client';
  if (!custId && due > 0 && custName !== 'Walk-in Client') {
    const c: Customer = applyActorStamp(
      {
        id: nextId(),
        code: nextCode('C', next.customers),
        name: custName,
        phone: saleInput.customerPhone || '',
        address: '',
        joinedDate: todayStr(),
        openingDue: 0,
        due: 0,
      },
      actor
    );
    next.customers.push(c);
    custId = c.id;
    custCode = c.code;
  }
  const invId = nextCode('INV', next.sales, 'id');
  const created: Sale = applyActorStamp(
    {
      id: invId,
      date: combineDate(saleInput.date),
      customerId: custId,
      customerCode: custCode,
      customerName: custName,
      customerPhone: saleInput.customerPhone || '',
      items,
      visit,
      discount: Number(saleInput.discount) || 0,
      total: Number(saleInput.total) || 0,
      paid: Number(saleInput.paid) || 0,
      due,
      prevDue,
      method: (saleInput.method as AccountName) || 'Cash',
      totalCost: cost,
      profit: Number(((Number(saleInput.total) || 0) - cost).toFixed(2)),
      note: saleInput.note || '',
      locked: false,
    },
    actor
  );
  next.sales.unshift(created);
  next.activityLogs = stampLog(next, actor, 'Create', 'Sale', created.id, `${created.customerName} (${items.length} items)`, created.total);
  return { ok: true, db: recalcDB(next), sale: created };
}

export function mutateSavePurchase(db: PharmacyDB, purInput: Partial<Purchase>, actor: AppUser): { ok: true; db: PharmacyDB; purchase: Purchase } | { ok: false; msg: string } {
  const next = {
    ...db,
    medicines: db.medicines.map(m => ({ ...m })),
    purchases: [...db.purchases],
    purchaseOrders: db.purchaseOrders.map(po => ({ ...po })),
  };
  const sup = next.suppliers.find(x => x.id === Number(purInput.supplierId));
  if (!sup) return { ok: false, msg: 'সাপ্লায়ার সিলেক্ট করুন!' };
  const items = purInput.items || [];
  if (!items.length) return { ok: false, msg: 'কার্টে অন্তত একটি আইটেম যোগ করুন!' };

  const medMap = new Map(next.medicines.map(x => [x.id, x]));
  if (purInput.id) {
    const idx = next.purchases.findIndex(x => x.id === purInput.id);
    if (idx === -1) return { ok: false, msg: 'ক্রয় ভাউচার পাওয়া যায়নি!' };
    if (next.purchases[idx].locked) return { ok: false, msg: 'ভাউচার লক করা!' };
    next.purchases[idx].items.forEach(i => {
      const m = medMap.get(i.id);
      if (m) m.stockPcs = Math.max(0, m.stockPcs - i.qty);
    });
    items.forEach(i => {
      const m = medMap.get(i.id);
      if (m) {
        m.stockPcs += i.qty;
        m.isCatalog = false;
        const effBuy = Number(((Number(i.price) || 0) * (1 - Math.min(100, Math.max(0, Number(i.discPct) || 0)) / 100)).toFixed(2));
        if (effBuy > 0) m.buyPrice = effBuy;
        if (i.expiry) m.expiry = i.expiry;
        if (i.batch) m.batch = i.batch;
        if (i.barcode) m.barcode = i.barcode;
      }
    });
    const updated: Purchase = applyActorStamp(
      {
        ...next.purchases[idx],
        ...purInput,
        items,
        supplierId: sup.id,
        supplierCode: sup.code,
        supplierName: sup.name,
        date: combineDate(purInput.date),
      } as Purchase,
      actor
    );
    next.purchases[idx] = updated;
    next.activityLogs = stampLog(next, actor, 'Update', 'Purchase', updated.voucherNo, `${sup.name} (${items.length} items)`, updated.total);
    return { ok: true, db: recalcDB(next), purchase: updated };
  }

  const prevDue = purInput.prevDue !== undefined ? Number(purInput.prevDue) || 0 : Number(sup.due) || 0;
  items.forEach(i => {
    const m = medMap.get(i.id);
    if (m) {
      m.stockPcs += i.qty;
      m.isCatalog = false;
      const effBuy = Number(((Number(i.price) || 0) * (1 - Math.min(100, Math.max(0, Number(i.discPct) || 0)) / 100)).toFixed(2));
      if (effBuy > 0) m.buyPrice = effBuy;
      if (i.expiry) m.expiry = i.expiry;
      if (i.batch) m.batch = i.batch;
      if (i.barcode) m.barcode = i.barcode;
    }
  });
  const voucherNo = nextCode('PUR', next.purchases, 'voucherNo');
  const created: Purchase = applyActorStamp(
    {
      id: nextId(),
      voucherNo,
      date: combineDate(purInput.date),
      supplierId: sup.id,
      supplierCode: sup.code,
      supplierName: sup.name,
      poId: purInput.poId,
      poNo: purInput.poNo,
      items,
      discount: Number(purInput.discount) || 0,
      total: Number(purInput.total) || 0,
      paid: Number(purInput.paid) || 0,
      due: Math.max(0, Number(purInput.due) || 0),
      prevDue,
      account: (purInput.account as AccountName) || 'Cash',
      note: purInput.note || '',
      locked: false,
    },
    actor
  );
  next.purchases.unshift(created);
  if (purInput.poId) {
    const po = next.purchaseOrders.find(x => x.id === Number(purInput.poId));
    if (po) po.status = 'Received';
  }
  next.activityLogs = stampLog(next, actor, 'Create', 'Purchase', created.voucherNo, `${sup.name} (${items.length} items)`, created.total);
  return { ok: true, db: recalcDB(next), purchase: created };
}

export function mutateSavePO(db: PharmacyDB, poInput: Partial<PurchaseOrder>, actor: AppUser): { ok: true; db: PharmacyDB; po: PurchaseOrder } | { ok: false; msg: string } {
  const next = { ...db, purchaseOrders: [...db.purchaseOrders] };
  const sup = next.suppliers.find(x => x.id === Number(poInput.supplierId));
  if (!sup) return { ok: false, msg: 'সাপ্লায়ার সিলেক্ট করুন!' };
  const items = poInput.items || [];
  if (!items.length) return { ok: false, msg: 'অর্ডারে অন্তত একটি ওষুধ যোগ করুন!' };
  const status: POStatus = ['Pending', 'Sent', 'Received', 'Cancelled'].includes(String(poInput.status)) ? (poInput.status as POStatus) : 'Pending';

  if (poInput.id) {
    const idx = next.purchaseOrders.findIndex(x => x.id === Number(poInput.id));
    if (idx === -1) return { ok: false, msg: 'Purchase Order পাওয়া যায়নি!' };
    if (next.purchaseOrders[idx].locked) return { ok: false, msg: 'ভাউচার লক করা!' };
    const updated = applyActorStamp(
      {
        ...next.purchaseOrders[idx],
        supplierId: sup.id,
        supplierCode: sup.code,
        supplierName: sup.name,
        supplierPhone: sup.phone || '',
        items,
        discount: Number(poInput.discount) || 0,
        total: Number(poInput.total) || 0,
        expectedDate: String(poInput.expectedDate || '').trim(),
        note: String(poInput.note || '').trim(),
        status,
        date: combineDate(poInput.date),
      },
      actor
    );
    next.purchaseOrders[idx] = updated;
    next.activityLogs = stampLog(next, actor, 'Update', 'Purchase Order', updated.poNo, `${sup.name} [${status}]`, updated.total);
    return { ok: true, db: next, po: updated };
  }

  const poNo = nextCode('PO', next.purchaseOrders, 'poNo');
  const created = applyActorStamp<PurchaseOrder>(
    {
      id: nextId(),
      poNo,
      date: combineDate(poInput.date),
      expectedDate: String(poInput.expectedDate || '').trim(),
      supplierId: sup.id,
      supplierCode: sup.code,
      supplierName: sup.name,
      supplierPhone: sup.phone || '',
      items,
      discount: Number(poInput.discount) || 0,
      total: Number(poInput.total) || 0,
      note: String(poInput.note || '').trim(),
      status,
      locked: false,
    },
    actor
  );
  next.purchaseOrders.unshift(created);
  next.activityLogs = stampLog(next, actor, 'Create', 'Purchase Order', created.poNo, `${sup.name} [${status}]`, created.total);
  return { ok: true, db: next, po: created };
}

export function mutateSaveSalary(
  db: PharmacyDB,
  input: {
    id?: number;
    employeeId: number;
    month: string;
    date: string;
    workingDays?: number;
    attendanceDays?: number;
    bonus?: number;
    deduction?: number;
    payAmount: number;
    method: AccountName;
    note?: string;
  },
  actor: AppUser
): { ok: true; db: PharmacyDB; salary: SalaryRecord } | { ok: false; msg: string } {
  const next = { ...db, salaryRecords: [...db.salaryRecords], expenses: [...db.expenses] };
  const emp = next.employees.find(x => x.id === Number(input.employeeId));
  if (!emp) return { ok: false, msg: 'কর্মচারী সিলেক্ট করুন!' };
  const isoDate = combineDate(input.date);
  const addPay = Math.max(0, Number(input.payAmount) || 0);
  const note = String(input.note || '').trim();

  if (input.id) {
    const idx = next.salaryRecords.findIndex(x => x.id === Number(input.id));
    if (idx === -1) return { ok: false, msg: 'স্যালারি রেকর্ড পাওয়া যায়নি!' };
    const rec = { ...next.salaryRecords[idx] };
    if (rec.locked) return { ok: false, msg: 'ভাউচার লক করা আছে!' };
    const nextPaid = Number((rec.paidAmount + addPay).toFixed(2));
    const nextDue = Math.max(0, Number((rec.netSalary - nextPaid).toFixed(2)));
    rec.paidAmount = nextPaid;
    rec.dueAmount = nextDue;
    rec.method = input.method;
    if (note) rec.note = note;
    applyActorStamp(rec, actor);
    next.salaryRecords[idx] = rec;

    if (addPay > 0) {
      next.expenses.unshift(
        applyActorStamp<CashTransaction>(
          {
            id: nextId(),
            voucherNo: nextCode('EXP', next.expenses, 'voucherNo'),
            date: isoDate,
            title: `Staff Salary: ${emp.name} (${rec.month})`,
            category: 'Staff Salary',
            amount: addPay,
            account: input.method,
            note: `Auto Expense (${rec.voucherNo})${note ? ' - ' + note : ''}`,
            salaryId: rec.id,
            locked: false,
          },
          actor
        )
      );
    }
    next.activityLogs = stampLog(next, actor, 'Update', 'Salary', rec.voucherNo, `${emp.name} (${rec.month})`, addPay);
    return { ok: true, db: next, salary: rec };
  }

  const base = Number(emp.monthlySalary) || 0;
  const wd = Math.max(1, Number(input.workingDays) || Number(emp.workingDays) || 30);
  const att = Math.max(0, Number(input.attendanceDays) || 0);
  const bonus = Math.max(0, Number(input.bonus) || 0);
  const deduction = Math.max(0, Number(input.deduction) || 0);
  const earnedSalary = Math.round((base / wd) * att);
  const netSalary = Math.max(0, earnedSalary + bonus - deduction);
  const paidAmount = Math.min(netSalary, addPay);
  const dueAmount = Math.max(0, Number((netSalary - paidAmount).toFixed(2)));
  const salId = nextId();
  const voucherNo = nextCode('SAL', next.salaryRecords, 'voucherNo');

  const rec = applyActorStamp<SalaryRecord>(
    {
      id: salId,
      voucherNo,
      date: isoDate,
      month: input.month,
      employeeId: emp.id,
      employeeCode: emp.code,
      employeeName: emp.name,
      designation: emp.designation || 'Staff',
      monthlySalary: base,
      workingDays: wd,
      attendanceDays: att,
      earnedSalary,
      bonus,
      deduction,
      netSalary,
      paidAmount,
      dueAmount,
      method: input.method,
      note,
      locked: false,
    },
    actor
  );
  next.salaryRecords.unshift(rec);
  if (paidAmount > 0) {
    next.expenses.unshift(
      applyActorStamp<CashTransaction>(
        {
          id: nextId(),
          voucherNo: nextCode('EXP', next.expenses, 'voucherNo'),
          date: isoDate,
          title: `Staff Salary: ${emp.name} (${input.month})`,
          category: 'Staff Salary',
          amount: paidAmount,
          account: input.method,
          note: `Auto Expense from Hazira ${att}/${wd}d (${voucherNo})${note ? ' - ' + note : ''}`,
          salaryId: salId,
          locked: false,
        },
        actor
      )
    );
  }
  next.activityLogs = stampLog(next, actor, 'Create', 'Salary', rec.voucherNo, `${emp.name} (${input.month})`, paidAmount);
  return { ok: true, db: next, salary: rec };
}

export type {
  DueHistory,
  Employee,
  Medicine,
  OwnerTx,
  Prescription,
  PurchaseReturn,
  SalesReturn,
  Supplier,
  SupplierPayment,
};
