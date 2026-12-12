/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  KeyRound,
  Languages,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Settings,
  ShoppingCart,
  Stethoscope,
  Truck,
  Users,
  UserCheck,
  Wallet,
} from 'lucide-react';
import type {
  AppUser,
  CashTransaction,
  Customer,
  DueHistory,
  Employee,
  Language,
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
  Sale,
  SalesReturn,
  ShopInfo,
  Supplier,
  SupplierPayment,
} from './types/pharmacy';
import {
  activateLicenseAndSyncDB,
  applyActorStamp,
  buildCompactBackup,
  extractValidShopBackup,
  getCurrentLicense,
  loadInitialDB,
  mutateSavePO,
  mutateSavePurchase,
  mutateSaveSalary,
  mutateSaveSale,
  nextId,
  normalizeDB,
  persistDB,
  recalcDB,
  resolveUserPermissions,
  savePreResetSnapshot,
  seedCatalog,
  stampLog,
} from './services/storage';
import { getOrCreateMachineId, hashPassword } from './utils/crypto';
import { combineDate, nextCode, parseScanPayload, todayStr } from './utils/format';
import { t } from './utils/i18n';
import {
  buildPOPrintDoc,
  buildPurchasePrintDoc,
  buildReceiptPrintDoc,
  buildRxPrintDoc,
  buildSalePrintDoc,
} from './utils/printBuilders';
import { ActivationScreen, LoginScreen } from './components/AuthScreens';
import { AppDialog, type DialogState } from './components/AppDialog';
import { CameraScannerModal } from './components/CameraScannerModal';
import { DraggableModal } from './components/DraggableModal';
import { PosModal } from './components/PosModal';
import { PrintPreviewModal, type PrintDoc } from './components/PrintPreviewModal';
import { PurchaseOrderModal } from './components/PurchaseOrderModal';
import { RenewLicenseModal } from './components/RenewLicenseModal';
import { AccountsView } from './components/views/AccountsView';
import { DashboardView } from './components/views/DashboardView';
import { EmployeesView } from './components/views/EmployeesView';
import { PartiesView } from './components/views/PartiesView';
import { PrescriptionView } from './components/views/PrescriptionView';
import { PurchaseView } from './components/views/PurchaseView';
import { ReportsView } from './components/views/ReportsView';
import { SalesView } from './components/views/SalesView';
import { SettingsView } from './components/views/SettingsView';
import { StockView } from './components/views/StockView';

type TabId =
  | 'dashboard'
  | 'sales'
  | 'purchase'
  | 'stock'
  | 'rx'
  | 'parties'
  | 'accounts'
  | 'employees'
  | 'reports'
  | 'settings';

export default function App() {
  const [machineId] = useState<string>(() => getOrCreateMachineId());
  const [licenseStatus, setLicenseStatus] = useState<LicenseStatus>(() => getCurrentLicense());
  const [db, setDb] = useState<PharmacyDB | null>(null);
  const [currentUser, setCurrentUser] = useState<AppUser | null>(null);
  const [lang, setLang] = useState<Language>(() => {
    try {
      return localStorage.getItem('pc_lang') === 'bn' ? 'bn' : 'en';
    } catch {
      return 'en';
    }
  });
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);

  const [posState, setPosState] = useState<{
    open: boolean;
    mode: 'sale' | 'purchase';
    editSale?: Sale | null;
    editPurchase?: Purchase | null;
    fromPO?: PurchaseOrder | null;
  }>({ open: false, mode: 'sale' });
  const [poModalState, setPoModalState] = useState<{ open: boolean; editPO?: PurchaseOrder | null }>({
    open: false,
  });
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannedPayload, setScannedPayload] = useState<string | null>(null);
  const [printDoc, setPrintDoc] = useState<PrintDoc | null>(null);
  const [renewOpen, setRenewOpen] = useState(false);
  const [toast, setToast] = useState<string>('');
  const [dialog, setDialog] = useState<DialogState>({
    open: false,
    mode: 'alert',
    title: '',
    message: '',
  });

  useEffect(() => {
    loadInitialDB(licenseStatus.info?.shop).then(loaded => {
      setDb(loaded);
    });
  }, [licenseStatus.info?.shop]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast(cur => (cur === msg ? '' : cur));
    }, 2600);
  }, []);

  const showAlert = useCallback((message: string, title = 'Notice') => {
    setDialog({ open: true, mode: 'alert', title, message });
  }, []);

  const showConfirm = useCallback((message: string, title = 'Confirm'): Promise<boolean> => {
    return new Promise(resolve => {
      setDialog({
        open: true,
        mode: 'confirm',
        title,
        message,
        onResolve: resolve,
      });
    });
  }, []);

  const closeDialog = (result: boolean) => {
    const resolver = dialog.onResolve;
    setDialog(prev => ({ ...prev, open: false, onResolve: undefined }));
    if (resolver) resolver(result);
  };

  const toggleLang = () => {
    setLang(prev => {
      const next = prev === 'bn' ? 'en' : 'bn';
      try {
        localStorage.setItem('pc_lang', next);
      } catch {
        // ignore
      }
      return next;
    });
  };

  const commitDB = useCallback(async (next: PharmacyDB) => {
    const saved = await persistDB(next);
    setDb(saved);
    return saved;
  }, []);

  const handleActivateLicense = async (rawKey: string): Promise<{ ok: boolean; msg?: string }> => {
    const baseDb = db || normalizeDB();
    const res = await activateLicenseAndSyncDB(rawKey, baseDb);
    setLicenseStatus(res.status);
    setDb(res.db);
    if (!res.ok) {
      return { ok: false, msg: res.status.msg };
    }
    showToast(lang === 'bn' ? 'লাইসেন্স অ্যাক্টিভ হয়েছে!' : 'License activated offline!');
    return { ok: true };
  };

  const handleLogin = async (username: string, password: string): Promise<{ ok: boolean; msg?: string }> => {
    if (!db) return { ok: false, msg: 'Database loading...' };
    const latestLic = getCurrentLicense();
    setLicenseStatus(latestLic);
    if (!latestLic.valid) {
      return { ok: false, msg: latestLic.msg || 'License required or expired!' };
    }

    const user = db.users.find(
      u => u.username.toLowerCase() === username.toLowerCase() && u.passHash === hashPassword(password)
    );
    if (!user) {
      return { ok: false, msg: lang === 'bn' ? 'ভুল ইউজারনেম বা পাসওয়ার্ড!' : 'Invalid username or password!' };
    }

    if (latestLic.maxUsers !== 'UNLIMITED') {
      const allowedUsers = db.users.slice(0, latestLic.maxUsers);
      if (!allowedUsers.some(u => u.id === user.id)) {
        return {
          ok: false,
          msg:
            lang === 'bn'
              ? `আপনার লাইসেন্স সর্বোচ্চ ${latestLic.maxUsers} জন ইউজারের জন্য অনুমোদিত!`
              : `Your license allows up to ${latestLic.maxUsers} user(s).`,
        };
      }
    }

    setCurrentUser({
      ...user,
      permissions: resolveUserPermissions(user, latestLic),
    });
    setActiveTab('dashboard');
    return { ok: true };
  };

  const hasPerm = useCallback(
    (perm: PermKey): boolean => {
      if (!currentUser || !licenseStatus.valid) return false;
      if (licenseStatus.features.length > 0 && !licenseStatus.features.includes(perm)) {
        return false;
      }
      if (currentUser.id === 1 || currentUser.role === 'Admin') return true;
      return currentUser.permissions.includes(perm);
    },
    [currentUser, licenseStatus]
  );

  const isAdmin = currentUser?.role === 'Admin';

  // Ensure activeTab stays valid
  const navItems = useMemo(
    () =>
      [
        { id: 'dashboard' as TabId, label: t(lang, 'dashboard'), icon: LayoutDashboard, show: true },
        { id: 'sales' as TabId, label: t(lang, 'pos'), icon: ShoppingCart, show: hasPerm('sales') || hasPerm('sr') },
        {
          id: 'purchase' as TabId,
          label: t(lang, 'purchase'),
          icon: Truck,
          show: hasPerm('purchase') || hasPerm('po') || hasPerm('pr'),
        },
        { id: 'stock' as TabId, label: t(lang, 'stock'), icon: Package, show: hasPerm('stock') },
        { id: 'rx' as TabId, label: t(lang, 'rx'), icon: Stethoscope, show: hasPerm('prescription') },
        { id: 'parties' as TabId, label: t(lang, 'parties'), icon: Users, show: hasPerm('clients') || hasPerm('suppliers') },
        {
          id: 'accounts' as TabId,
          label: t(lang, 'accounts'),
          icon: Wallet,
          show: hasPerm('receipt') || hasPerm('payment') || hasPerm('al') || hasPerm('pl') || isAdmin,
        },
        { id: 'employees' as TabId, label: t(lang, 'employees'), icon: UserCheck, show: hasPerm('employees') },
        {
          id: 'reports' as TabId,
          label: t(lang, 'reports'),
          icon: BarChart3,
          show:
            hasPerm('rep_sales') ||
            hasPerm('rep_purchase') ||
            hasPerm('reports') ||
            hasPerm('dc') ||
            hasPerm('al') ||
            hasPerm('userwork'),
        },
        { id: 'settings' as TabId, label: t(lang, 'settings'), icon: Settings, show: true },
      ].filter(x => x.show),
    [lang, hasPerm, isAdmin]
  );

  if (!db) {
    return (
      <div className="min-h-dvh bg-slate-950 text-white flex items-center justify-center text-sm font-semibold">
        Loading Offline Pharmacy Database...
      </div>
    );
  }

  if (!licenseStatus.valid) {
    return (
      <>
        <ActivationScreen
          machineId={machineId}
          licenseStatus={licenseStatus}
          onActivate={handleActivateLicense}
          lang={lang}
          onToggleLang={toggleLang}
        />
        <AppDialog state={dialog} onClose={closeDialog} />
      </>
    );
  }

  if (!currentUser) {
    return (
      <>
        <LoginScreen
          shopInfo={db.shopInfo}
          licenseStatus={licenseStatus}
          machineId={machineId}
          onLogin={handleLogin}
          onOpenRenew={() => setRenewOpen(true)}
          lang={lang}
          onToggleLang={toggleLang}
        />
        <RenewLicenseModal
          open={renewOpen}
          machineId={machineId}
          licenseStatus={licenseStatus}
          onClose={() => setRenewOpen(false)}
          onActivate={handleActivateLicense}
        />
        <AppDialog state={dialog} onClose={closeDialog} />
      </>
    );
  }

  // ---- CRUD Mutations ----
  const handleSaveSale = async (payload: Partial<Sale>) => {
    const res = mutateSaveSale(db, payload, currentUser);
    if (!res.ok) return showAlert(res.msg);
    const saved = await commitDB(res.db);
    showToast(`Saved ${res.sale.id}`);
    if (hasPerm('print_share')) {
      setPrintDoc(buildSalePrintDoc(res.sale, saved));
    }
  };

  const handleDeleteSale = async (id: string) => {
    if (!(await showConfirm(`Delete Invoice ${id}? Stock will be restored.`, 'Delete Sale'))) return;
    const target = db.sales.find(s => s.id === id);
    if (!target) return;
    if (target.locked) return showAlert('ভাউচার লক করা আছে!');
    const next = { ...db, medicines: db.medicines.map(m => ({ ...m })), sales: db.sales.filter(s => s.id !== id) };
    const medMap = new Map(next.medicines.map(m => [m.id, m]));
    target.items.forEach(it => {
      const m = medMap.get(it.id);
      if (m) m.stockPcs += it.qty;
    });
    next.activityLogs = stampLog(next, currentUser, 'Delete', 'Sale', id, target.customerName, target.total);
    await commitDB(next);
    showToast(`Deleted ${id}`);
  };

  const handleSavePurchase = async (payload: Partial<Purchase>) => {
    const res = mutateSavePurchase(db, payload, currentUser);
    if (!res.ok) return showAlert(res.msg);
    await commitDB(res.db);
    showToast(`Saved ${res.purchase.voucherNo}`);
  };

  const handleDeletePurchase = async (id: number) => {
    const target = db.purchases.find(p => p.id === id);
    if (!target) return;
    if (target.locked) return showAlert('ভাউচার লক করা আছে!');
    if (!(await showConfirm(`Delete Purchase ${target.voucherNo}?`, 'Delete Purchase'))) return;
    const next = {
      ...db,
      medicines: db.medicines.map(m => ({ ...m })),
      purchases: db.purchases.filter(p => p.id !== id),
    };
    const medMap = new Map(next.medicines.map(m => [m.id, m]));
    target.items.forEach(it => {
      const m = medMap.get(it.id);
      if (m) m.stockPcs = Math.max(0, m.stockPcs - it.qty);
    });
    next.activityLogs = stampLog(next, currentUser, 'Delete', 'Purchase', target.voucherNo, target.supplierName, target.total);
    await commitDB(next);
    showToast(`Deleted ${target.voucherNo}`);
  };

  const handleSavePO = async (payload: Partial<PurchaseOrder>) => {
    const res = mutateSavePO(db, payload, currentUser);
    if (!res.ok) return showAlert(res.msg);
    await commitDB(res.db);
    showToast(`Saved ${res.po.poNo}`);
  };

  const handleDeletePO = async (id: number) => {
    const target = db.purchaseOrders.find(x => x.id === id);
    if (!target) return;
    if (!(await showConfirm(`Delete PO ${target.poNo}?`, 'Delete PO'))) return;
    const next = {
      ...db,
      purchaseOrders: db.purchaseOrders.filter(x => x.id !== id),
      activityLogs: stampLog(db, currentUser, 'Delete', 'PO', target.poNo, target.supplierName, target.total),
    };
    await commitDB(next);
  };

  const handleSetPOStatus = async (id: number, status: POStatus) => {
    const next = {
      ...db,
      purchaseOrders: db.purchaseOrders.map(po => (po.id === id ? applyActorStamp({ ...po, status }, currentUser) : po)),
    };
    await commitDB(next);
  };

  const handleSaveSalesReturn = async (ret: Partial<SalesReturn>) => {
    const med = db.medicines.find(m => m.id === ret.medId);
    if (!med) return showAlert('Medicine not found!');
    const next = {
      ...db,
      medicines: db.medicines.map(m => (m.id === med.id ? { ...m, stockPcs: m.stockPcs + (ret.qty || 1), isCatalog: false } : m)),
      salesReturns: [...db.salesReturns],
    };
    const rec: SalesReturn = applyActorStamp(
      {
        id: nextId(),
        voucherNo: nextCode('SR', next.salesReturns, 'voucherNo'),
        date: combineDate(ret.date),
        invoiceId: ret.invoiceId || '',
        customerId: ret.customerId || null,
        medId: med.id,
        medName: med.name,
        brand: med.brand,
        generic: med.generic,
        qty: ret.qty || 1,
        amount: Number(ret.amount) || 0,
        refundMode: ret.refundMode || 'CashRefund',
        account: ret.account || 'Cash',
        locked: false,
      },
      currentUser
    );
    next.salesReturns.unshift(rec);
    next.activityLogs = stampLog(next, currentUser, 'Create', 'Sales Return', rec.voucherNo, med.name, rec.amount);
    await commitDB(next);
    showToast(`Saved ${rec.voucherNo}`);
  };

  const handleDeleteSalesReturn = async (id: number) => {
    const r = db.salesReturns.find(x => x.id === id);
    if (!r || !(await showConfirm(`Delete ${r.voucherNo}?`))) return;
    const next = {
      ...db,
      medicines: db.medicines.map(m => (m.id === r.medId ? { ...m, stockPcs: Math.max(0, m.stockPcs - r.qty) } : m)),
      salesReturns: db.salesReturns.filter(x => x.id !== id),
    };
    await commitDB(next);
  };

  const handleSavePurchaseReturn = async (pr: Partial<PurchaseReturn>) => {
    const med = db.medicines.find(m => m.id === pr.medId);
    const sup = db.suppliers.find(s => s.id === pr.supplierId);
    if (!med || !sup) return showAlert('Supplier and medicine required!');
    const next = {
      ...db,
      medicines: db.medicines.map(m =>
        m.id === med.id ? { ...m, stockPcs: Math.max(0, m.stockPcs - (pr.qty || 1)) } : m
      ),
      purchaseReturns: [...db.purchaseReturns],
    };
    const rec: PurchaseReturn = applyActorStamp(
      {
        id: nextId(),
        voucherNo: nextCode('PR', next.purchaseReturns, 'voucherNo'),
        date: combineDate(pr.date),
        supplierId: sup.id,
        supplierName: sup.name,
        medId: med.id,
        medName: med.name,
        brand: med.brand,
        generic: med.generic,
        qty: pr.qty || 1,
        amount: Number(pr.amount) || 0,
        refundMode: pr.refundMode || 'AdjustDue',
        account: pr.account || 'Cash',
        locked: false,
      },
      currentUser
    );
    next.purchaseReturns.unshift(rec);
    next.activityLogs = stampLog(next, currentUser, 'Create', 'Purchase Return', rec.voucherNo, med.name, rec.amount);
    await commitDB(next);
    showToast(`Saved ${rec.voucherNo}`);
  };

  const handleDeletePurchaseReturn = async (id: number) => {
    const r = db.purchaseReturns.find(x => x.id === id);
    if (!r || !(await showConfirm(`Delete ${r.voucherNo}?`))) return;
    const next = {
      ...db,
      medicines: db.medicines.map(m => (m.id === r.medId ? { ...m, stockPcs: m.stockPcs + r.qty } : m)),
      purchaseReturns: db.purchaseReturns.filter(x => x.id !== id),
    };
    await commitDB(next);
  };

  const handleQuickAddMed = async (medInput: Partial<Medicine>): Promise<Medicine | null> => {
    const code = nextCode('MED', db.medicines);
    const med: Medicine = applyActorStamp(
      {
        id: nextId(),
        code,
        barcode: medInput.barcode || '890' + code.replace('MED-', ''),
        name: String(medInput.name || '').trim(),
        brand: String(medInput.brand || ''),
        generic: String(medInput.generic || ''),
        batch: medInput.batch || `BAT-${code.replace('MED-', '')}`,
        expiry: medInput.expiry || '2028-12-31',
        buyPrice: Number(medInput.buyPrice) || 0,
        sellPrice: Number(medInput.sellPrice) || 0,
        pcsPerBox: Number(medInput.pcsPerBox) || 10,
        stockPcs: Number(medInput.stockPcs) || 0,
        isCatalog: false,
      },
      currentUser
    );
    const next = { ...db, medicines: [med, ...db.medicines] };
    await commitDB(next);
    return med;
  };

  const handleSaveMed = async (medInput: Partial<Medicine>) => {
    if (medInput.id) {
      const next = {
        ...db,
        medicines: db.medicines.map(m =>
          m.id === medInput.id ? applyActorStamp({ ...m, ...medInput, isCatalog: false }, currentUser) : m
        ),
      };
      await commitDB(next);
      showToast('Medicine updated');
    } else {
      await handleQuickAddMed(medInput);
      showToast('Medicine added');
    }
  };

  const handleDeleteMed = async (id: number) => {
    if (!(await showConfirm('Delete this medicine?'))) return;
    await commitDB({ ...db, medicines: db.medicines.filter(m => m.id !== id) });
  };

  const handleSaveOpeningStock = async (
    medId: number,
    qty: number,
    buyPrice: number,
    sellPrice: number,
    expiry: string
  ) => {
    const next = {
      ...db,
      medicines: db.medicines.map(m =>
        m.id === medId
          ? applyActorStamp(
              {
                ...m,
                stockPcs: qty,
                openingStock: qty,
                openingDate: todayStr(),
                buyPrice,
                sellPrice,
                expiry,
                isCatalog: false,
              },
              currentUser
            )
          : m
      ),
    };
    await commitDB(next);
    showToast('Opening stock updated');
  };

  const handleSaveRx = async (rxInput: Partial<Prescription>) => {
    const next = { ...db, prescriptions: [...db.prescriptions] };
    let savedRx: Prescription;
    if (rxInput.id) {
      const idx = next.prescriptions.findIndex(x => x.id === rxInput.id);
      if (idx === -1) return;
      savedRx = applyActorStamp({ ...next.prescriptions[idx], ...rxInput, date: combineDate(rxInput.date) } as Prescription, currentUser);
      next.prescriptions[idx] = savedRx;
    } else {
      savedRx = applyActorStamp(
        {
          id: nextCode('RX', next.prescriptions, 'id'),
          date: combineDate(rxInput.date),
          doctorName: rxInput.doctorName || db.doctorInfo.name,
          doctorDegree: rxInput.doctorDegree || db.doctorInfo.degree,
          patientName: String(rxInput.patientName || ''),
          patientAge: rxInput.patientAge || '',
          patientGender: rxInput.patientGender || 'Male',
          patientPhone: rxInput.patientPhone || '',
          weight: rxInput.weight || '',
          bp: rxInput.bp || '',
          complaints: rxInput.complaints || '',
          diagnosis: rxInput.diagnosis || '',
          advice: rxInput.advice || '',
          nextVisit: rxInput.nextVisit || '',
          items: rxInput.items || [],
        },
        currentUser
      );
      next.prescriptions.unshift(savedRx);
    }
    next.doctorInfo = { name: savedRx.doctorName, degree: savedRx.doctorDegree };
    next.activityLogs = stampLog(next, currentUser, rxInput.id ? 'Update' : 'Create', 'Prescription', savedRx.id, savedRx.patientName, 0);
    const saved = await commitDB(next);
    setPrintDoc(buildRxPrintDoc(savedRx, saved));
  };

  const handleDeleteRx = async (id: string) => {
    if (!(await showConfirm(`Delete Prescription ${id}?`))) return;
    await commitDB({ ...db, prescriptions: db.prescriptions.filter(x => x.id !== id) });
  };

  const handleSaveReceipt = async (rcInput: Partial<DueHistory>) => {
    const cust = db.customers.find(c => c.id === rcInput.customerId);
    if (!cust) return showAlert('Client not found!');
    const prevDue = Number(cust.due) || 0;
    const amt = Number(rcInput.amount) || 0;
    const rec: DueHistory = applyActorStamp(
      {
        id: nextId(),
        receiptNo: nextCode('REC', db.dueHistory, 'receiptNo'),
        date: combineDate(rcInput.date),
        customerId: cust.id,
        customerCode: cust.code,
        customerName: cust.name,
        phone: cust.phone,
        prevDue,
        amount: amt,
        remainingDue: Math.max(0, prevDue - amt),
        method: rcInput.method || 'Cash',
        note: rcInput.note || '',
        locked: false,
      },
      currentUser
    );
    const next = {
      ...db,
      dueHistory: [rec, ...db.dueHistory],
      activityLogs: stampLog(db, currentUser, 'Create', 'Receipt', rec.receiptNo, cust.name, amt),
    };
    const saved = await commitDB(next);
    setPrintDoc(buildReceiptPrintDoc(rec, saved));
  };

  const handleDeleteReceipt = async (id: number) => {
    if (!(await showConfirm('Delete this money receipt?'))) return;
    await commitDB({ ...db, dueHistory: db.dueHistory.filter(x => x.id !== id) });
  };

  const handleSaveSupPay = async (spInput: Partial<SupplierPayment>) => {
    const sup = db.suppliers.find(s => s.id === spInput.supplierId);
    if (!sup) return showAlert('Supplier not found!');
    const rec: SupplierPayment = applyActorStamp(
      {
        id: nextId(),
        voucherNo: nextCode('PAY', db.supplierPayments, 'voucherNo'),
        date: combineDate(spInput.date),
        supplierId: sup.id,
        supplierCode: sup.code,
        supplierName: sup.name,
        amount: Number(spInput.amount) || 0,
        account: spInput.account || 'Cash',
        note: spInput.note || '',
        locked: false,
      },
      currentUser
    );
    const next = {
      ...db,
      supplierPayments: [rec, ...db.supplierPayments],
      activityLogs: stampLog(db, currentUser, 'Create', 'Supplier Pay', rec.voucherNo, sup.name, rec.amount),
    };
    await commitDB(next);
    showToast(`Saved ${rec.voucherNo}`);
  };

  const handleDeleteSupPay = async (id: number) => {
    if (!(await showConfirm('Delete supplier payment?'))) return;
    await commitDB({ ...db, supplierPayments: db.supplierPayments.filter(x => x.id !== id) });
  };

  const handleSaveTx = async (col: 'expenses' | 'incomes' | 'transfers', txInput: Partial<CashTransaction>) => {
    const prefix = col === 'expenses' ? 'EXP' : col === 'incomes' ? 'INC' : 'TRN';
    const rec: CashTransaction = applyActorStamp(
      {
        id: nextId(),
        voucherNo: nextCode(prefix, db[col], 'voucherNo'),
        date: combineDate(txInput.date),
        title: txInput.title || '',
        category: txInput.category || '',
        amount: Number(txInput.amount) || 0,
        account: txInput.account || 'Cash',
        fromAccount: txInput.fromAccount,
        toAccount: txInput.toAccount,
        note: txInput.note || '',
        locked: false,
      },
      currentUser
    );
    const next = {
      ...db,
      [col]: [rec, ...db[col]],
      activityLogs: stampLog(db, currentUser, 'Create', col, rec.voucherNo, rec.title || `${rec.fromAccount}->${rec.toAccount}`, rec.amount),
    };
    await commitDB(next);
    showToast(`Saved ${rec.voucherNo}`);
  };

  const handleDeleteTx = async (col: 'expenses' | 'incomes' | 'transfers', id: number) => {
    if (!(await showConfirm('Delete this transaction?'))) return;
    await commitDB({ ...db, [col]: db[col].filter(x => x.id !== id) });
  };

  const handleSaveOwnerTx = async (txInput: Partial<OwnerTx>) => {
    const rec: OwnerTx = applyActorStamp(
      {
        id: nextId(),
        voucherNo: nextCode('OWN', db.ownerLedger, 'voucherNo'),
        date: combineDate(txInput.date),
        type: txInput.type || 'in',
        title: txInput.title || '',
        amount: Number(txInput.amount) || 0,
        account: txInput.account || 'Cash',
        note: txInput.note || '',
        locked: false,
      },
      currentUser
    );
    await commitDB({ ...db, ownerLedger: [rec, ...db.ownerLedger] });
    showToast(`Saved ${rec.voucherNo}`);
  };

  const handleDeleteOwnerTx = async (id: number) => {
    if (!(await showConfirm('Delete personal account entry?'))) return;
    await commitDB({ ...db, ownerLedger: db.ownerLedger.filter(x => x.id !== id) });
  };

  const handleSaveCustomer = async (cInput: Partial<Customer>) => {
    if (cInput.id) {
      const next = {
        ...db,
        customers: db.customers.map(c => {
          if (c.id !== cInput.id) return c;
          const diff = (Number(cInput.due) || 0) - c.due;
          return applyActorStamp({ ...c, ...cInput, openingDue: Math.max(0, (c.openingDue || 0) + diff) }, currentUser);
        }),
      };
      await commitDB(next);
    } else {
      const c: Customer = applyActorStamp(
        {
          id: nextId(),
          code: nextCode('C', db.customers),
          name: String(cInput.name || ''),
          phone: String(cInput.phone || ''),
          address: String(cInput.address || ''),
          joinedDate: cInput.joinedDate || todayStr(),
          openingDue: Number(cInput.due) || 0,
          due: Number(cInput.due) || 0,
        },
        currentUser
      );
      await commitDB({ ...db, customers: [c, ...db.customers] });
    }
    showToast('Client saved');
  };

  const handleDeleteCustomer = async (id: number) => {
    if (!(await showConfirm('Delete this client?'))) return;
    await commitDB({ ...db, customers: db.customers.filter(c => c.id !== id) });
  };

  const handleSaveSupplier = async (sInput: Partial<Supplier>) => {
    if (sInput.id) {
      const next = {
        ...db,
        suppliers: db.suppliers.map(s => {
          if (s.id !== sInput.id) return s;
          const diff = (Number(sInput.due) || 0) - s.due;
          return applyActorStamp({ ...s, ...sInput, openingDue: Math.max(0, (s.openingDue || 0) + diff) }, currentUser);
        }),
      };
      await commitDB(next);
    } else {
      const s: Supplier = applyActorStamp(
        {
          id: nextId(),
          code: nextCode('S', db.suppliers),
          name: String(sInput.name || ''),
          company: String(sInput.company || ''),
          phone: String(sInput.phone || ''),
          address: String(sInput.address || ''),
          joinedDate: sInput.joinedDate || todayStr(),
          openingDue: Number(sInput.due) || 0,
          due: Number(sInput.due) || 0,
        },
        currentUser
      );
      await commitDB({ ...db, suppliers: [s, ...db.suppliers] });
    }
    showToast('Supplier saved');
  };

  const handleDeleteSupplier = async (id: number) => {
    if (!(await showConfirm('Delete this supplier?'))) return;
    await commitDB({ ...db, suppliers: db.suppliers.filter(s => s.id !== id) });
  };

  const handleSaveEmployee = async (empInput: Partial<Employee>) => {
    if (empInput.id) {
      const next = {
        ...db,
        employees: db.employees.map(e => (e.id === empInput.id ? applyActorStamp({ ...e, ...empInput }, currentUser) : e)),
      };
      await commitDB(next);
    } else {
      const emp: Employee = applyActorStamp(
        {
          id: nextId(),
          code: nextCode('EMP', db.employees),
          name: String(empInput.name || ''),
          designation: String(empInput.designation || 'Staff'),
          phone: String(empInput.phone || ''),
          address: String(empInput.address || ''),
          joiningDate: empInput.joiningDate || todayStr(),
          monthlySalary: Number(empInput.monthlySalary) || 0,
          workingDays: Number(empInput.workingDays) || 30,
          documents: [],
          status: empInput.status || 'Active',
        },
        currentUser
      );
      await commitDB({ ...db, employees: [emp, ...db.employees] });
    }
    showToast('Employee saved');
  };

  const handleDeleteEmployee = async (id: number) => {
    if (!(await showConfirm('Delete this employee?'))) return;
    await commitDB({ ...db, employees: db.employees.filter(e => e.id !== id) });
  };

  const handleSaveSalary = async (input: Parameters<typeof mutateSaveSalary>[1]) => {
    const res = mutateSaveSalary(db, input, currentUser);
    if (!res.ok) return showAlert(res.msg);
    await commitDB(res.db);
    showToast(`Saved ${res.salary.voucherNo}`);
  };

  const handleDeleteSalary = async (id: number) => {
    if (!(await showConfirm('Delete salary record and linked auto-expense?'))) return;
    await commitDB({
      ...db,
      salaryRecords: db.salaryRecords.filter(s => s.id !== id),
      expenses: db.expenses.filter(e => e.salaryId !== id),
    });
  };

  const handleToggleLock = async (
    col: 'sales' | 'salesReturns' | 'purchases' | 'purchaseOrders',
    id: string | number
  ) => {
    const next = {
      ...db,
      [col]: db[col].map((item: { id: string | number; locked?: boolean }) =>
        item.id === id ? { ...item, locked: !item.locked } : item
      ),
    };
    await commitDB(next);
  };

  const handleSaveShopInfo = async (info: Partial<ShopInfo>) => {
    await commitDB({ ...db, shopInfo: { ...db.shopInfo, ...info } });
  };

  const handleChangePassword = async (oldPass: string, newPass: string) => {
    if (hashPassword(oldPass) !== currentUser.passHash) {
      return showAlert('বর্তমান পাসওয়ার্ড ভুল!');
    }
    if (newPass.length < 3) return showAlert('নতুন পাসওয়ার্ড কমপক্ষে ৩ অক্ষরের দিন!');
    const newHash = hashPassword(newPass);
    const next = {
      ...db,
      users: db.users.map(u => (u.id === currentUser.id ? { ...u, passHash: newHash } : u)),
    };
    await commitDB(next);
    setCurrentUser(prev => (prev ? { ...prev, passHash: newHash } : null));
    showAlert('পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে!');
  };

  const handleAddUser = async (payload: {
    employeeId: number;
    username: string;
    password: string;
    role: 'Admin' | 'Salesman';
    permissions: PermKey[];
  }) => {
    if (licenseStatus.maxUsers !== 'UNLIMITED' && db.users.length >= licenseStatus.maxUsers) {
      return showAlert(`লাইসেন্স লিমিট পূর্ণ (${licenseStatus.maxUsers} Users)!`);
    }
    if (db.users.some(u => u.username.toLowerCase() === payload.username.toLowerCase())) {
      return showAlert('এই Username আগে থেকেই আছে!');
    }
    const emp = db.employees.find(e => e.id === payload.employeeId);
    if (!emp) return showAlert('সঠিক Employee সিলেক্ট করুন!');
    const newUser: AppUser = {
      id: nextId(),
      employeeId: emp.id,
      employeeCode: emp.code,
      username: payload.username,
      name: emp.name,
      role: payload.role,
      passHash: hashPassword(payload.password),
      permissions: payload.permissions,
    };
    await commitDB({ ...db, users: [...db.users, newUser] });
    showToast(`User ${newUser.username} created`);
  };

  const handleDeleteUser = async (id: number) => {
    if (id === 1) return showAlert('Owner account cannot be deleted.');
    if (!(await showConfirm('Delete this user login?'))) return;
    await commitDB({ ...db, users: db.users.filter(u => u.id !== id) });
  };

  const handleExportBackup = () => {
    const compact = buildCompactBackup(db);
    const blob = new Blob([JSON.stringify(compact, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pharmacare-backup-${todayStr()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup JSON downloaded');
  };

  const handleRestoreBackup = async (file: File) => {
    try {
      const text = await file.text();
      const res = extractValidShopBackup(text);
      if (!res.ok) return showAlert(res.msg);
      if (!(await showConfirm('Replace current offline database with this backup file?', 'Restore Backup'))) return;
      const normalized = normalizeDB(res.raw);
      seedCatalog(normalized);
      recalcDB(normalized);
      await commitDB(normalized);
      showAlert('Backup restored successfully!');
    } catch {
      showAlert('ব্যাকআপ ফাইল পড়া যায়নি!');
    }
  };

  const handleResetDB = async () => {
    if (!(await showConfirm('Reset all sales, purchases, parties and stock to fresh state? A snapshot will be saved first.', 'Fresh Reset'))) return;
    await savePreResetSnapshot(db);
    const fresh = normalizeDB({
      users: db.users,
      shopInfo: db.shopInfo,
      doctorInfo: db.doctorInfo,
    });
    seedCatalog(fresh);
    recalcDB(fresh);
    await commitDB(fresh);
    showAlert('Database reset complete.');
  };

  const primaryMobileIds: TabId[] = ['dashboard', 'sales', 'stock', 'reports'];
  const mobilePrimaryTabs = navItems.filter(n => primaryMobileIds.includes(n.id)).slice(0, 4);

  return (
    <div className="min-h-dvh bg-slate-100 text-slate-900 flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside
        style={{ backgroundColor: db.shopInfo.sidebarColor || '#0f172a' }}
        className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 text-white shadow-xl z-30"
      >
        <div className="px-4 py-4 border-b border-white/10">
          <div className="font-extrabold text-base tracking-tight truncate">
            {db.shopInfo.name || licenseStatus.info?.shop || 'PharmaCare Pro'}
          </div>
          <div className="text-[11px] text-teal-200/80 mt-0.5 truncate">
            {currentUser.name} ({currentUser.role}) · Offline
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {navItems.map(item => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full min-h-[44px] px-3 rounded-xl text-xs font-bold flex items-center gap-2.5 transition ${
                  active ? 'bg-white/15 text-white shadow-sm' : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0 text-teal-300" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10 space-y-2 text-[11px]">
          <button
            type="button"
            onClick={() => setRenewOpen(true)}
            className="w-full min-h-[38px] px-3 rounded-xl bg-white/10 hover:bg-white/15 text-left flex items-center justify-between"
          >
            <span className="flex items-center gap-1.5 text-teal-200 font-semibold">
              <KeyRound className="w-3.5 h-3.5" /> Exp: {licenseStatus.info?.exp}
            </span>
          </button>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={toggleLang}
              className="flex-1 min-h-[40px] rounded-xl bg-white/10 hover:bg-white/20 font-bold flex items-center justify-center gap-1"
            >
              <Languages className="w-3.5 h-3.5" /> {lang === 'bn' ? 'EN' : 'বাংলা'}
            </button>
            <button
              type="button"
              onClick={() => setCurrentUser(null)}
              className="flex-1 min-h-[40px] rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-100 font-bold flex items-center justify-center gap-1"
            >
              <LogOut className="w-3.5 h-3.5" /> {t(lang, 'logout')}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-dvh">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 h-14 bg-white/95 backdrop-blur border-b border-slate-200 px-3 sm:px-5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="font-extrabold text-sm text-slate-900 truncate">
              {navItems.find(n => n.id === activeTab)?.label || db.shopInfo.name}
            </div>
            <div className="text-[10px] text-slate-500 truncate lg:hidden">
              {db.shopInfo.name || 'PharmaCare Pro'} · Exp: {licenseStatus.info?.exp}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={toggleLang}
              className="lg:hidden min-h-[38px] px-2.5 rounded-xl bg-slate-100 text-xs font-bold text-slate-700 flex items-center gap-1"
            >
              <Languages className="w-3.5 h-3.5" />
              {lang === 'bn' ? 'EN' : 'বাংলা'}
            </button>
            <button
              type="button"
              onClick={() => setCurrentUser(null)}
              className="lg:hidden min-h-[38px] px-2.5 rounded-xl bg-rose-50 text-rose-700 text-xs font-bold flex items-center gap-1"
              title="Sign Out"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </header>

        {/* Active View */}
        <main className="flex-1 p-3 sm:p-5 pb-24 lg:pb-8 max-w-7xl w-full mx-auto">
          {activeTab === 'dashboard' && (
            <DashboardView
              db={db}
              lang={lang}
              hasPerm={hasPerm}
              onNewSale={() => setPosState({ open: true, mode: 'sale' })}
              onNewPurchase={() => setPosState({ open: true, mode: 'purchase' })}
              onNewPO={() => setPoModalState({ open: true })}
              onGoTab={tab => setActiveTab(tab as TabId)}
            />
          )}

          {activeTab === 'sales' && (
            <SalesView
              db={db}
              isAdmin={isAdmin}
              hasPerm={hasPerm}
              onNewSale={() => setPosState({ open: true, mode: 'sale' })}
              onEditSale={sale => setPosState({ open: true, mode: 'sale', editSale: sale })}
              onDeleteSale={handleDeleteSale}
              onToggleLock={handleToggleLock}
              onPrintSale={sale => setPrintDoc(buildSalePrintDoc(sale, db))}
              onSaveReturn={handleSaveSalesReturn}
              onDeleteReturn={handleDeleteSalesReturn}
              onAlert={showAlert}
            />
          )}

          {activeTab === 'purchase' && (
            <PurchaseView
              db={db}
              isAdmin={isAdmin}
              hasPerm={hasPerm}
              onNewPurchase={() => setPosState({ open: true, mode: 'purchase' })}
              onEditPurchase={p => setPosState({ open: true, mode: 'purchase', editPurchase: p })}
              onDeletePurchase={handleDeletePurchase}
              onNewPO={() => setPoModalState({ open: true })}
              onEditPO={po => setPoModalState({ open: true, editPO: po })}
              onDeletePO={handleDeletePO}
              onConvertPO={po => setPosState({ open: true, mode: 'purchase', fromPO: po })}
              onSetPOStatus={handleSetPOStatus}
              onToggleLock={handleToggleLock}
              onPrintPurchase={p => setPrintDoc(buildPurchasePrintDoc(p, db))}
              onPrintPO={po => setPrintDoc(buildPOPrintDoc(po, db))}
              onSavePR={handleSavePurchaseReturn}
              onDeletePR={handleDeletePurchaseReturn}
              onAlert={showAlert}
            />
          )}

          {activeTab === 'stock' && (
            <StockView
              db={db}
              isAdmin={isAdmin}
              onSaveMed={handleSaveMed}
              onDeleteMed={handleDeleteMed}
              onSaveOpeningStock={handleSaveOpeningStock}
              onAlert={showAlert}
            />
          )}

          {activeTab === 'rx' && (
            <PrescriptionView
              db={db}
              isAdmin={isAdmin}
              onSaveRx={handleSaveRx}
              onDeleteRx={handleDeleteRx}
              onPrintRx={rx => setPrintDoc(buildRxPrintDoc(rx, db))}
              onAlert={showAlert}
            />
          )}

          {activeTab === 'parties' && (
            <PartiesView
              db={db}
              isAdmin={isAdmin}
              hasPerm={hasPerm}
              onSaveCustomer={handleSaveCustomer}
              onDeleteCustomer={handleDeleteCustomer}
              onSaveSupplier={handleSaveSupplier}
              onDeleteSupplier={handleDeleteSupplier}
              onAlert={showAlert}
            />
          )}

          {activeTab === 'accounts' && (
            <AccountsView
              db={db}
              isAdmin={isAdmin}
              hasPerm={hasPerm}
              onSaveReceipt={handleSaveReceipt}
              onDeleteReceipt={handleDeleteReceipt}
              onPrintReceipt={rc => setPrintDoc(buildReceiptPrintDoc(rc, db))}
              onSaveSupPay={handleSaveSupPay}
              onDeleteSupPay={handleDeleteSupPay}
              onSaveTx={handleSaveTx}
              onDeleteTx={handleDeleteTx}
              onSaveOwnerTx={handleSaveOwnerTx}
              onDeleteOwnerTx={handleDeleteOwnerTx}
              onAlert={showAlert}
            />
          )}

          {activeTab === 'employees' && (
            <EmployeesView
              db={db}
              isAdmin={isAdmin}
              onSaveEmployee={handleSaveEmployee}
              onDeleteEmployee={handleDeleteEmployee}
              onSaveSalary={handleSaveSalary}
              onDeleteSalary={handleDeleteSalary}
              onAlert={showAlert}
            />
          )}

          {activeTab === 'reports' && (
            <ReportsView db={db} hasPerm={hasPerm} onPrintDoc={setPrintDoc} />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              db={db}
              currentUser={currentUser}
              machineId={machineId}
              licenseStatus={licenseStatus}
              hasPerm={hasPerm}
              onSaveShopInfo={handleSaveShopInfo}
              onChangePassword={handleChangePassword}
              onAddUser={handleAddUser}
              onDeleteUser={handleDeleteUser}
              onExportBackup={handleExportBackup}
              onRestoreBackup={handleRestoreBackup}
              onResetDB={handleResetDB}
              onOpenRenewModal={() => setRenewOpen(true)}
              onAlert={showAlert}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-t border-slate-200 grid grid-cols-5 h-16 pb-safe">
        {mobilePrimaryTabs.map(item => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold ${
                active ? 'text-teal-700' : 'text-slate-500'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="truncate max-w-[64px]">{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMoreMenuOpen(true)}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold ${
            !primaryMobileIds.includes(activeTab) ? 'text-teal-700' : 'text-slate-500'
          }`}
        >
          <Menu className="w-5 h-5" />
          <span>{t(lang, 'more')}</span>
        </button>
      </nav>

      {/* Draggable More Modules Menu (Mobile & Tablet) */}
      <DraggableModal
        open={moreMenuOpen}
        onClose={() => setMoreMenuOpen(false)}
        title={t(lang, 'more')}
        subtitle="Drag popup anywhere · Tap any module"
        maxWidthClass="max-w-md"
        zIndex={65}
      >
        <div className="grid grid-cols-2 gap-2.5">
          {navItems.map(item => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMoreMenuOpen(false);
                }}
                className={`min-h-[54px] p-3 rounded-2xl border text-left flex items-center gap-2.5 font-bold text-xs ${
                  active ? 'bg-teal-700 text-white border-teal-700' : 'bg-slate-50 text-slate-800 border-slate-200'
                }`}
              >
                <Icon className={`w-5 h-5 shrink-0 ${active ? 'text-teal-100' : 'text-teal-700'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </DraggableModal>

      {/* POS / Purchase Draggable Modal */}
      <PosModal
        open={posState.open}
        mode={posState.mode}
        db={db}
        editSale={posState.editSale}
        editPurchase={posState.editPurchase}
        fromPO={posState.fromPO}
        canBarcodeScan={hasPerm('barcode_scan')}
        onClose={() => setPosState({ open: false, mode: 'sale' })}
        onOpenScanner={() => setScannerOpen(true)}
        scannedPayload={scannedPayload}
        onConsumeScan={() => setScannedPayload(null)}
        onSaveSale={handleSaveSale}
        onSavePurchase={handleSavePurchase}
        onQuickAddMedicine={handleQuickAddMed}
        onAlert={showAlert}
      />

      {/* Purchase Order Draggable Modal */}
      <PurchaseOrderModal
        open={poModalState.open}
        db={db}
        editPO={poModalState.editPO}
        onClose={() => setPoModalState({ open: false })}
        onSavePO={handleSavePO}
        onAlert={showAlert}
      />

      {/* Camera Barcode Scanner Draggable Modal */}
      <CameraScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onScan={raw => {
          const parsed = parseScanPayload(raw);
          setScannedPayload(parsed.barcode || parsed.name || raw);
        }}
      />

      {/* Print / Share Preview Draggable Modal */}
      <PrintPreviewModal
        doc={printDoc}
        shopInfo={db.shopInfo}
        onClose={() => setPrintDoc(null)}
        onNotify={showToast}
      />

      {/* License Renew Draggable Modal */}
      <RenewLicenseModal
        open={renewOpen}
        machineId={machineId}
        licenseStatus={licenseStatus}
        onClose={() => setRenewOpen(false)}
        onActivate={handleActivateLicense}
      />

      {/* Alert / Confirm Draggable Dialog */}
      <AppDialog state={dialog} onClose={closeDialog} />

      {/* Subtle Toast */}
      {toast && (
        <div className="fixed bottom-20 lg:bottom-5 left-1/2 -translate-x-1/2 z-[160] bg-slate-900 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-lg pointer-events-none">
          {toast}
        </div>
      )}
    </div>
  );
}
