import React, { useState } from 'react';
import { Edit2, Plus, Trash2, Users } from 'lucide-react';
import type { AccountName, Employee, PharmacyDB } from '../../types/pharmacy';
import { ACCOUNTS, fmtDate, fmtMoney, todayStr } from '../../utils/format';
import { DraggableModal } from '../DraggableModal';

interface EmployeesViewProps {
  db: PharmacyDB;
  isAdmin: boolean;
  onSaveEmployee: (emp: Partial<Employee>) => Promise<void>;
  onDeleteEmployee: (id: number) => void;
  onSaveSalary: (input: {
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
  }) => Promise<void>;
  onDeleteSalary: (id: number) => void;
  onAlert: (msg: string) => void;
}

export const EmployeesView: React.FC<EmployeesViewProps> = ({
  db,
  isAdmin,
  onSaveEmployee,
  onDeleteEmployee,
  onSaveSalary,
  onDeleteSalary,
  onAlert,
}) => {
  const [sub, setSub] = useState<'list' | 'salary'>('list');
  const [empModal, setEmpModal] = useState<Partial<Employee> | null>(null);
  const [salModalOpen, setSalModalOpen] = useState(false);

  const [salEmpId, setSalEmpId] = useState<number | ''>('');
  const [salMonth, setSalMonth] = useState(new Date().toISOString().slice(0, 7));
  const [salDate, setSalDate] = useState(todayStr());
  const [salWd, setSalWd] = useState('30');
  const [salAtt, setSalAtt] = useState('30');
  const [salBonus, setSalBonus] = useState('0');
  const [salDed, setSalDed] = useState('0');
  const [salPay, setSalPay] = useState('');
  const [salMethod, setSalMethod] = useState<AccountName>('Cash');

  const selEmp = db.employees.find(e => e.id === Number(salEmpId));
  const earned = selEmp
    ? Math.round((selEmp.monthlySalary / Math.max(1, Number(salWd) || 30)) * (Number(salAtt) || 0))
    : 0;
  const netSal = Math.max(0, earned + (Number(salBonus) || 0) - (Number(salDed) || 0));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5">
          <button type="button" onClick={() => setSub('list')} className={`min-h-[42px] px-4 rounded-xl text-xs font-bold ${sub === 'list' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}>
            Employees ({db.employees.length})
          </button>
          <button type="button" onClick={() => setSub('salary')} className={`min-h-[42px] px-4 rounded-xl text-xs font-bold ${sub === 'salary' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}>
            Salary Sheet ({db.salaryRecords.length})
          </button>
        </div>
        {sub === 'list' ? (
          <button type="button" onClick={() => setEmpModal({ name: '', designation: 'Salesman', phone: '', monthlySalary: 10000, workingDays: 30, status: 'Active', documents: [], joiningDate: todayStr() })} className="min-h-[44px] px-4 rounded-xl bg-teal-700 text-white text-xs font-bold flex items-center gap-1.5">
            <Plus className="w-4 h-4" /> Add Employee
          </button>
        ) : (
          <button type="button" onClick={() => { setSalEmpId(db.employees[0]?.id || ''); setSalModalOpen(true); }} className="min-h-[44px] px-4 rounded-xl bg-teal-700 text-white text-xs font-bold flex items-center gap-1.5">
            <Plus className="w-4 h-4" /> Pay Salary (Hazira)
          </button>
        )}
      </div>

      {sub === 'list' ? (
        <div className="space-y-2">
          {db.employees.map(emp => (
            <div key={emp.id} className="bg-white rounded-2xl border border-slate-200 p-3.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full bg-teal-50 text-teal-700 flex items-center justify-center shrink-0 overflow-hidden">
                  {emp.photo ? <img src={emp.photo} alt={emp.name} className="w-full h-full object-cover" /> : <Users className="w-5 h-5" />}
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-sm text-slate-900 truncate">{emp.code} · {emp.name}</div>
                  <div className="text-xs text-slate-500">{emp.designation} · {emp.phone || '-'} · {emp.status}</div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-extrabold text-xs text-slate-900 tabular-nums">{fmtMoney(emp.monthlySalary)}/mo</span>
                <button type="button" onClick={() => setEmpModal({ ...emp })} className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl bg-slate-100"><Edit2 className="w-4 h-4" /></button>
                {isAdmin && <button type="button" onClick={() => onDeleteEmployee(emp.id)} className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl bg-rose-50 text-rose-600"><Trash2 className="w-4 h-4" /></button>}
              </div>
            </div>
          ))}
          {!db.employees.length && <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-400">No employees added yet.</div>}
        </div>
      ) : (
        <div className="space-y-2">
          {db.salaryRecords.map(sr => (
            <div key={sr.id} className="bg-white rounded-2xl border border-slate-200 p-3.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="font-bold text-sm text-slate-900">{sr.voucherNo} · {sr.employeeName} ({sr.month})</div>
                <div className="text-xs text-slate-500">{fmtDate(sr.date)} · Hazira: {sr.attendanceDays}/{sr.workingDays}d · {sr.method}</div>
              </div>
              <div className="flex items-center gap-2 shrink-0 tabular-nums">
                <div className="text-right">
                  <div className="font-extrabold text-sm text-emerald-700">Paid: {fmtMoney(sr.paidAmount)}</div>
                  {sr.dueAmount > 0 && <div className="text-[11px] text-rose-600 font-bold">Due: {fmtMoney(sr.dueAmount)}</div>}
                </div>
                {!sr.locked && isAdmin && <button type="button" onClick={() => onDeleteSalary(sr.id)} className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl bg-rose-50 text-rose-600"><Trash2 className="w-4 h-4" /></button>}
              </div>
            </div>
          ))}
          {!db.salaryRecords.length && <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-400">No salary payments recorded yet.</div>}
        </div>
      )}

      <DraggableModal open={!!empModal} onClose={() => setEmpModal(null)} title={empModal?.id ? 'Edit Employee' : 'Add Employee'} maxWidthClass="max-w-md" zIndex={90}>
        {empModal && (
          <form onSubmit={async e => {
            e.preventDefault();
            if (!empModal.name?.trim()) return onAlert('কর্মচারীর নাম দিন!');
            await onSaveEmployee(empModal);
            setEmpModal(null);
          }} className="space-y-2.5 text-xs">
            <input required placeholder="Employee Name *" value={empModal.name || ''} onChange={e => setEmpModal({ ...empModal, name: e.target.value })} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3" />
            <div className="grid grid-cols-2 gap-2">
              <input placeholder="Designation" value={empModal.designation || ''} onChange={e => setEmpModal({ ...empModal, designation: e.target.value })} className="min-h-[42px] rounded-xl border border-slate-300 px-3" />
              <input placeholder="Phone" value={empModal.phone || ''} onChange={e => setEmpModal({ ...empModal, phone: e.target.value })} className="min-h-[42px] rounded-xl border border-slate-300 px-3" />
              <label className="block">
                <span className="text-[10px] font-bold text-slate-500">Monthly Salary (৳)</span>
                <input type="number" value={empModal.monthlySalary ?? 0} onChange={e => setEmpModal({ ...empModal, monthlySalary: Number(e.target.value) })} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3" />
              </label>
              <label className="block">
                <span className="text-[10px] font-bold text-slate-500">Status</span>
                <select value={empModal.status || 'Active'} onChange={e => setEmpModal({ ...empModal, status: e.target.value as 'Active' | 'Inactive' })} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-2.5">
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </label>
            </div>
            <button type="submit" className="w-full min-h-[46px] rounded-xl bg-teal-700 text-white font-bold text-sm">Save Employee</button>
          </form>
        )}
      </DraggableModal>

      <DraggableModal open={salModalOpen} onClose={() => setSalModalOpen(false)} title="Auto Salary Sheet (Hazira)" maxWidthClass="max-w-md" zIndex={90}>
        <form onSubmit={async e => {
          e.preventDefault();
          if (!salEmpId) return onAlert('কর্মচারী সিলেক্ট করুন!');
          await onSaveSalary({
            employeeId: Number(salEmpId),
            month: salMonth,
            date: salDate,
            workingDays: Number(salWd) || 30,
            attendanceDays: Number(salAtt) || 0,
            bonus: Number(salBonus) || 0,
            deduction: Number(salDed) || 0,
            payAmount: salPay !== '' ? Number(salPay) : netSal,
            method: salMethod,
          });
          setSalModalOpen(false);
        }} className="space-y-2.5 text-xs">
          <select required value={salEmpId} onChange={e => setSalEmpId(e.target.value ? Number(e.target.value) : '')} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3">
            <option value="">-- Select Employee --</option>
            {db.employees.filter(e => e.status !== 'Inactive').map(e => <option key={e.id} value={e.id}>{e.name} (৳{e.monthlySalary})</option>)}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <input type="month" value={salMonth} onChange={e => setSalMonth(e.target.value)} className="min-h-[42px] rounded-xl border border-slate-300 px-2.5" />
            <input type="date" value={salDate} onChange={e => setSalDate(e.target.value)} className="min-h-[42px] rounded-xl border border-slate-300 px-2.5" />
            <label className="block"><span className="text-[10px] font-bold text-slate-500">Working Days</span><input type="number" value={salWd} onChange={e => setSalWd(e.target.value)} className="w-full min-h-[40px] rounded-xl border border-slate-300 px-2.5" /></label>
            <label className="block"><span className="text-[10px] font-bold text-slate-500">Hazira / Present</span><input type="number" value={salAtt} onChange={e => setSalAtt(e.target.value)} className="w-full min-h-[40px] rounded-xl border border-slate-300 px-2.5" /></label>
            <label className="block"><span className="text-[10px] font-bold text-slate-500">Bonus</span><input type="number" value={salBonus} onChange={e => setSalBonus(e.target.value)} className="w-full min-h-[40px] rounded-xl border border-slate-300 px-2.5" /></label>
            <label className="block"><span className="text-[10px] font-bold text-slate-500">Deduction</span><input type="number" value={salDed} onChange={e => setSalDed(e.target.value)} className="w-full min-h-[40px] rounded-xl border border-slate-300 px-2.5" /></label>
          </div>
          <div className="p-2.5 rounded-xl bg-teal-50 border border-teal-200 font-bold text-teal-900 flex justify-between">
            <span>Calculated Net Salary:</span>
            <span className="tabular-nums">৳{netSal.toFixed(2)}</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input type="number" placeholder={`Pay Amount (৳${netSal})`} value={salPay} onChange={e => setSalPay(e.target.value)} className="min-h-[42px] rounded-xl border border-slate-300 px-2.5" />
            <select value={salMethod} onChange={e => setSalMethod(e.target.value as AccountName)} className="min-h-[42px] rounded-xl border border-slate-300 px-2.5">{ACCOUNTS.map(a => <option key={a}>{a}</option>)}</select>
          </div>
          <button type="submit" className="w-full min-h-[46px] rounded-xl bg-teal-700 text-white font-bold text-sm">Save Salary & Auto-Post Expense</button>
        </form>
      </DraggableModal>
    </div>
  );
};
