export type PermKey =
  | 'dashboard'
  | 'profit_view'
  | 'cash_view'
  | 'sales'
  | 'sr'
  | 'purchase'
  | 'po'
  | 'pr'
  | 'receipt'
  | 'payment'
  | 'stock'
  | 'barcode_scan'
  | 'prescription'
  | 'employees'
  | 'clients'
  | 'suppliers'
  | 'rep_sales'
  | 'rep_purchase'
  | 'reports'
  | 'cl'
  | 'sl'
  | 'el'
  | 'al'
  | 'pl'
  | 'dc'
  | 'user_manage'
  | 'userwork'
  | 'remote_access'
  | 'shop_settings'
  | 'backup'
  | 'voucher_lock'
  | 'print_share';

export type AccountName = 'Cash' | 'bKash' | 'Nagad' | 'Rocket' | 'Bank';
export type PrintFormat = 'A4' | 'A5' | 'POS80' | 'POS58';
export type Language = 'en' | 'bn';

export interface ActorStamp {
  createdById?: number;
  createdByName?: string;
  createdByUsername?: string;
  createdByRole?: string;
  createdVia?: string;
  updatedById?: number;
  updatedByName?: string;
  updatedVia?: string;
  updatedAt?: string;
}

export interface Medicine extends ActorStamp {
  id: number;
  code: string;
  barcode: string;
  name: string;
  brand: string;
  generic: string;
  batch: string;
  expiry: string;
  buyPrice: number;
  sellPrice: number;
  pcsPerBox: number;
  stockPcs: number;
  openingStock?: number;
  openingDate?: string;
  isCatalog?: boolean;
}

export interface LineItem {
  id: number;
  name: string;
  brand?: string;
  generic?: string;
  qty: number;
  price: number;
  discPct?: number;
  expiry?: string;
  batch?: string;
  barcode?: string;
}

export interface Sale extends ActorStamp {
  id: string;
  date: string;
  customerId?: number | null;
  customerCode?: string;
  customerName: string;
  customerPhone?: string;
  items: LineItem[];
  visit: number;
  discount: number;
  total: number;
  paid: number;
  due: number;
  prevDue?: number;
  method: AccountName;
  totalCost: number;
  profit: number;
  note?: string;
  locked?: boolean;
}

export interface Purchase extends ActorStamp {
  id: number;
  voucherNo: string;
  date: string;
  supplierId: number;
  supplierCode?: string;
  supplierName: string;
  poId?: number;
  poNo?: string;
  items: LineItem[];
  discount: number;
  total: number;
  totalCost?: number;
  paid: number;
  due: number;
  prevDue?: number;
  account: AccountName;
  note?: string;
  locked?: boolean;
}

export type POStatus = 'Pending' | 'Sent' | 'Received' | 'Cancelled';

export interface PurchaseOrder extends ActorStamp {
  id: number;
  poNo: string;
  date: string;
  expectedDate?: string;
  supplierId: number;
  supplierCode?: string;
  supplierName: string;
  supplierPhone?: string;
  items: LineItem[];
  discount: number;
  total: number;
  note?: string;
  status: POStatus;
  locked?: boolean;
}

export interface Customer extends ActorStamp {
  id: number;
  code: string;
  name: string;
  phone: string;
  address: string;
  joinedDate: string;
  openingDue: number;
  due: number;
}

export interface Supplier extends ActorStamp {
  id: number;
  code: string;
  name: string;
  company: string;
  phone: string;
  address: string;
  joinedDate: string;
  openingDue: number;
  due: number;
}

export interface DueHistory extends ActorStamp {
  id: number;
  receiptNo: string;
  date: string;
  customerId: number;
  customerCode?: string;
  customerName: string;
  phone?: string;
  prevDue?: number;
  amount: number;
  remainingDue?: number;
  method: AccountName;
  note?: string;
  locked?: boolean;
}

export interface SupplierPayment extends ActorStamp {
  id: number;
  voucherNo: string;
  date: string;
  supplierId: number;
  supplierCode?: string;
  supplierName: string;
  amount: number;
  account: AccountName;
  note?: string;
  locked?: boolean;
}

export interface SalesReturn extends ActorStamp {
  id: number;
  voucherNo: string;
  date: string;
  invoiceId?: string;
  customerId?: number | null;
  medId: number;
  medName: string;
  brand?: string;
  generic?: string;
  qty: number;
  amount: number;
  refundMode: 'CashRefund' | 'AdjustDue';
  account: AccountName;
  locked?: boolean;
}

export interface PurchaseReturn extends ActorStamp {
  id: number;
  voucherNo: string;
  date: string;
  supplierId: number;
  supplierName: string;
  medId: number;
  medName: string;
  brand?: string;
  generic?: string;
  qty: number;
  amount: number;
  refundMode: 'CashRefund' | 'AdjustDue';
  account: AccountName;
  locked?: boolean;
}

export interface CashTransaction extends ActorStamp {
  id: number;
  voucherNo: string;
  date: string;
  title?: string;
  category?: string;
  amount: number;
  account?: AccountName;
  fromAccount?: AccountName;
  toAccount?: AccountName;
  note?: string;
  salaryId?: number;
  locked?: boolean;
}

export interface OwnerTx extends ActorStamp {
  id: number;
  voucherNo: string;
  date: string;
  type: 'in' | 'out';
  title: string;
  amount: number;
  account: AccountName;
  note?: string;
  locked?: boolean;
}

export interface RxItem {
  medId?: number;
  name: string;
  generic?: string;
  dose: string;
  meal: string;
  duration: string;
  qty?: number;
}

export interface Prescription extends ActorStamp {
  id: string;
  date: string;
  doctorName: string;
  doctorDegree: string;
  patientName: string;
  patientAge?: string;
  patientGender?: string;
  patientPhone?: string;
  weight?: string;
  bp?: string;
  complaints?: string;
  diagnosis?: string;
  advice?: string;
  nextVisit?: string;
  items: RxItem[];
  locked?: boolean;
}

export interface EmployeeDoc {
  name: string;
  type: string;
  data: string;
}

export interface Employee extends ActorStamp {
  id: number;
  code: string;
  name: string;
  designation: string;
  phone: string;
  address: string;
  joiningDate: string;
  monthlySalary: number;
  workingDays: number;
  photo?: string;
  documents: EmployeeDoc[];
  status: 'Active' | 'Inactive';
  note?: string;
}

export interface SalaryRecord extends ActorStamp {
  id: number;
  voucherNo: string;
  date: string;
  month: string;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  designation: string;
  monthlySalary: number;
  workingDays: number;
  attendanceDays: number;
  earnedSalary: number;
  bonus: number;
  deduction: number;
  netSalary: number;
  paidAmount: number;
  dueAmount: number;
  method: AccountName;
  note?: string;
  locked?: boolean;
}

export interface AppUser {
  id: number;
  employeeId?: number | null;
  employeeCode?: string;
  username: string;
  name: string;
  role: 'Admin' | 'Salesman';
  passHash: string;
  permissions: PermKey[];
}

export interface ActivityLog {
  id: number;
  at: string;
  date: string;
  userId: number;
  userName: string;
  username: string;
  role: string;
  via: string;
  action: 'Create' | 'Update' | 'Delete';
  module: string;
  voucherNo: string;
  summary: string;
  amount: number;
}

export interface ShopInfo {
  name: string;
  address: string;
  phone: string;
  logo: string;
  banner?: string;
  loginLogo: string;
  loginBanner: string;
  loginTagline: string;
  sidebarColor: string;
  printFormat: PrintFormat;
}

export interface DoctorInfo {
  name: string;
  degree: string;
}

export interface LicensePayload {
  kid?: string;
  mid: string;
  shop: string;
  exp: string;
  maxUsers: number | 'UNLIMITED';
  features?: PermKey[];
  featVer?: number;
  loginLogo?: string;
  loginBanner?: string;
  issuedAt?: string;
}

export interface LicenseStatus {
  valid: boolean;
  expired?: boolean;
  msg: string;
  machineId: string;
  maxUsers: number | 'UNLIMITED';
  features: PermKey[];
  info?: LicensePayload;
}

export interface PharmacyDB {
  medicines: Medicine[];
  sales: Sale[];
  customers: Customer[];
  suppliers: Supplier[];
  purchases: Purchase[];
  purchaseOrders: PurchaseOrder[];
  expenses: CashTransaction[];
  incomes: CashTransaction[];
  dueHistory: DueHistory[];
  supplierPayments: SupplierPayment[];
  salesReturns: SalesReturn[];
  purchaseReturns: PurchaseReturn[];
  transfers: CashTransaction[];
  ownerLedger: OwnerTx[];
  prescriptions: Prescription[];
  employees: Employee[];
  salaryRecords: SalaryRecord[];
  activityLogs: ActivityLog[];
  users: AppUser[];
  shopInfo: ShopInfo;
  doctorInfo: DoctorInfo;
}
