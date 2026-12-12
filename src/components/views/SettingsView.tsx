import React, { useState } from 'react';
import { Download, KeyRound, Plus, RefreshCw, Shield, Smartphone, Trash2, Upload } from 'lucide-react';
import type { AppUser, LicenseStatus, PermKey, PharmacyDB, PrintFormat, ShopInfo } from '../../types/pharmacy';
import { DEFAULT_SALESMAN_PERMS, ALL_PERMS } from '../../utils/crypto';
import { SIDEBAR_THEME_PRESETS } from '../../utils/format';
import { PERM_LABELS } from '../../utils/i18n';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { downloadProjectSourceZip } from '../../utils/downloadSource';
import { DraggableModal } from '../DraggableModal';

interface SettingsViewProps {
  db: PharmacyDB;
  currentUser: AppUser;
  machineId: string;
  licenseStatus: LicenseStatus;
  hasPerm: (k: PermKey) => boolean;
  onSaveShopInfo: (info: Partial<ShopInfo>) => Promise<void>;
  onChangePassword: (oldPass: string, newPass: string) => Promise<void>;
  onAddUser: (payload: { employeeId: number; username: string; password: string; role: 'Admin' | 'Salesman'; permissions: PermKey[] }) => Promise<void>;
  onDeleteUser: (id: number) => void;
  onExportBackup: () => void;
  onRestoreBackup: (file: File) => Promise<void>;
  onResetDB: () => Promise<void>;
  onOpenRenewModal: () => void;
  onAlert: (msg: string) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  db,
  currentUser,
  machineId,
  licenseStatus,
  hasPerm,
  onSaveShopInfo,
  onChangePassword,
  onAddUser,
  onDeleteUser,
  onExportBackup,
  onRestoreBackup,
  onResetDB,
  onOpenRenewModal,
  onAlert,
}) => {
  const isAdmin = currentUser.role === 'Admin';
  const [shopName, setShopName] = useState(db.shopInfo.name);
  const [shopAddr, setShopAddr] = useState(db.shopInfo.address);
  const [shopPhone, setShopPhone] = useState(db.shopInfo.phone);
  const [printFmt, setPrintFmt] = useState<PrintFormat>(db.shopInfo.printFormat || 'A4');
  const [sidebarColor, setSidebarColor] = useState(db.shopInfo.sidebarColor || '#0f172a');

  const [oldPass, setOldPass] = useState('');
  const [newPass, setNewPass] = useState('');

  const [userModalOpen, setUserModalOpen] = useState(false);
  const [uEmpId, setUEmpId] = useState<number | ''>('');
  const [uUsername, setUUsername] = useState('');
  const [uPass, setUPass] = useState('');
  const [uRole, setURole] = useState<'Admin' | 'Salesman'>('Salesman');
  const [uPerms, setUPerms] = useState<PermKey[]>([...DEFAULT_SALESMAN_PERMS]);

  const { isInstallable, isInstalled, promptInstall } = usePWAInstall();

  const availableEmployees = db.employees.filter(
    e => e.status !== 'Inactive' && !db.users.some(u => Number(u.employeeId) === Number(e.id))
  );

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 320 / img.width, 160 / img.height);
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
        onSaveShopInfo({ logo: canvas.toDataURL('image/png') });
        onAlert('Print logo updated!');
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-4">
      {/* License & Machine ID */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2 text-xs">
        <div className="flex items-center justify-between">
          <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-1.5">
            <KeyRound className="w-4 h-4 text-teal-700" /> License & Device Info
          </h3>
          <button type="button" onClick={onOpenRenewModal} className="min-h-[38px] px-3 rounded-xl bg-teal-700 text-white font-bold">
            Renew / Update Key
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-[11px] text-slate-500">Machine ID</div>
            <div className="font-mono font-bold text-slate-900">{machineId}</div>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-[11px] text-slate-500">Validity / Expiry</div>
            <div className="font-bold text-teal-700">{licenseStatus.info?.exp || 'UNLICENSED'}</div>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-[11px] text-slate-500">Allowed Users</div>
            <div className="font-bold text-slate-900">
              {db.users.length} / {licenseStatus.maxUsers === 'UNLIMITED' ? 'Unlimited' : licenseStatus.maxUsers}
            </div>
          </div>
        </div>
      </div>

      {/* Android Offline App & GitHub APK Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-1.5">
            <Smartphone className="w-4 h-4 text-teal-700" /> Mobile App & Android APK (GitHub Build)
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            {isInstallable && (
              <button type="button" onClick={promptInstall} className="min-h-[38px] px-3 rounded-xl bg-slate-900 text-white font-bold">
                Install Offline App
              </button>
            )}
            {isInstalled && <span className="font-bold text-emerald-700">Installed Offline Ready</span>}
            <button
              type="button"
              onClick={async () => {
                const res = await downloadProjectSourceZip();
                if (!res.ok && res.msg) onAlert(res.msg);
              }}
              className="min-h-[38px] px-3.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold inline-flex items-center gap-1.5"
            >
              <Download className="w-4 h-4" /> Download Project Code (.zip)
            </button>
          </div>
        </div>
        <p className="text-slate-600 leading-relaxed">
          উপরের বাটন থেকে পুরো প্রজেক্টের <b>.zip</b> ফাইল ডাউনলোড করে GitHub-এ আপলোড করুন। কোডের ভেতর <b>capacitor.config.ts</b> এবং <b>.github/workflows/android-apk.yml</b> থাকায় GitHub-এর <b>Actions</b> ট্যাব থেকেই সরাসরি Android APK তৈরি ও ডাউনলোড করতে পারবেন।
        </p>
      </div>

      {/* Shop Settings */}
      {hasPerm('shop_settings') && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 text-xs">
          <h3 className="font-extrabold text-sm text-slate-900">Shop Profile, Print Format & Theme</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input placeholder="Pharmacy Name" value={shopName} onChange={e => setShopName(e.target.value)} className="min-h-[42px] rounded-xl border border-slate-300 px-3" />
            <input placeholder="Phone" value={shopPhone} onChange={e => setShopPhone(e.target.value)} className="min-h-[42px] rounded-xl border border-slate-300 px-3" />
            <input placeholder="Address" value={shopAddr} onChange={e => setShopAddr(e.target.value)} className="min-h-[42px] rounded-xl border border-slate-300 px-3" />
            <select value={printFmt} onChange={e => setPrintFmt(e.target.value as PrintFormat)} className="min-h-[42px] rounded-xl border border-slate-300 px-3">
              <option value="A4">A4 Full Page</option>
              <option value="A5">A5 Half Page</option>
              <option value="POS80">POS 80mm Thermal</option>
              <option value="POS58">POS 58mm Thermal</option>
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-slate-600">Theme Color:</span>
            {SIDEBAR_THEME_PRESETS.map(p => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSidebarColor(p.bg)}
                style={{ backgroundColor: p.bg }}
                title={p.label}
                className={`w-8 h-8 rounded-full border-2 ${sidebarColor === p.bg ? 'border-teal-400 scale-110' : 'border-slate-300'}`}
              />
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="min-h-[40px] px-3 rounded-xl border border-slate-300 bg-slate-50 font-bold inline-flex items-center cursor-pointer">
              Upload Print Logo
              <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
            </label>
            <button
              type="button"
              onClick={async () => {
                await onSaveShopInfo({ name: shopName, address: shopAddr, phone: shopPhone, printFormat: printFmt, sidebarColor });
                onAlert('Shop settings saved!');
              }}
              className="min-h-[42px] px-5 rounded-xl bg-teal-700 text-white font-bold"
            >
              Save Shop Settings
            </button>
          </div>
        </div>
      )}

      {/* User Management */}
      {isAdmin && hasPerm('user_manage') && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-1.5">
              <Shield className="w-4 h-4 text-teal-700" /> Users & Access Control
            </h3>
            <button type="button" onClick={() => setUserModalOpen(true)} className="min-h-[40px] px-3.5 rounded-xl bg-teal-700 text-white font-bold flex items-center gap-1">
              <Plus className="w-4 h-4" /> Add User
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {db.users.map(u => (
              <div key={u.id} className="py-2.5 flex items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-slate-900">{u.name} ({u.username})</div>
                  <div className="text-[11px] text-slate-500">{u.role} · {u.permissions.length} permissions</div>
                </div>
                {u.id !== 1 && (
                  <button type="button" onClick={() => onDeleteUser(u.id)} className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Change Password & Backup */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        <form
          onSubmit={async e => {
            e.preventDefault();
            await onChangePassword(oldPass, newPass);
            setOldPass('');
            setNewPass('');
          }}
          className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5"
        >
          <h3 className="font-extrabold text-sm text-slate-900">Change My Password</h3>
          <input type="password" required placeholder="Current Password" value={oldPass} onChange={e => setOldPass(e.target.value)} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3" />
          <input type="password" required placeholder="New Password" value={newPass} onChange={e => setNewPass(e.target.value)} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3" />
          <button type="submit" className="w-full min-h-[44px] rounded-xl bg-slate-900 text-white font-bold">Update Password</button>
        </form>

        {hasPerm('backup') && (
          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
            <h3 className="font-extrabold text-sm text-slate-900">Offline Backup & Reset</h3>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={onExportBackup} className="flex-1 min-h-[44px] px-3 rounded-xl bg-teal-700 text-white font-bold flex items-center justify-center gap-1.5">
                <Download className="w-4 h-4" /> Export JSON
              </button>
              <label className="flex-1 min-h-[44px] px-3 rounded-xl bg-slate-100 border border-slate-300 text-slate-800 font-bold flex items-center justify-center gap-1.5 cursor-pointer">
                <Upload className="w-4 h-4" /> Restore JSON
                <input
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={e => {
                    const f = e.target.files?.[0];
                    if (f) onRestoreBackup(f);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
            {isAdmin && (
              <button type="button" onClick={onResetDB} className="w-full min-h-[44px] rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-bold flex items-center justify-center gap-1.5">
                <RefreshCw className="w-4 h-4" /> Fresh Reset Database
              </button>
            )}
          </div>
        )}
      </div>

      {/* Add User Modal */}
      <DraggableModal open={userModalOpen} onClose={() => setUserModalOpen(false)} title="Create User Account" maxWidthClass="max-w-lg" zIndex={95}>
        <form
          onSubmit={async e => {
            e.preventDefault();
            if (!uEmpId || !uUsername.trim() || !uPass) return onAlert('Employee, Username এবং Password দিন!');
            await onAddUser({ employeeId: Number(uEmpId), username: uUsername.trim().toLowerCase(), password: uPass, role: uRole, permissions: uPerms });
            setUserModalOpen(false);
            setUUsername('');
            setUPass('');
          }}
          className="space-y-3 text-xs"
        >
          <select required value={uEmpId} onChange={e => setUEmpId(e.target.value ? Number(e.target.value) : '')} className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3">
            <option value="">-- Select Active Employee * --</option>
            {availableEmployees.map(emp => <option key={emp.id} value={emp.id}>{emp.code} - {emp.name}</option>)}
          </select>
          {!availableEmployees.length && (
            <p className="text-amber-700 font-semibold">আগে Staff & Salary থেকে একজন Active Employee যোগ করুন।</p>
          )}
          <div className="grid grid-cols-3 gap-2">
            <input required placeholder="Username" value={uUsername} onChange={e => setUUsername(e.target.value)} className="min-h-[42px] rounded-xl border border-slate-300 px-2.5" />
            <input type="password" required placeholder="Password" value={uPass} onChange={e => setUPass(e.target.value)} className="min-h-[42px] rounded-xl border border-slate-300 px-2.5" />
            <select value={uRole} onChange={e => {
              const r = e.target.value as 'Admin' | 'Salesman';
              setURole(r);
              setUPerms(r === 'Admin' ? [...ALL_PERMS] : [...DEFAULT_SALESMAN_PERMS]);
            }} className="min-h-[42px] rounded-xl border border-slate-300 px-2">
              <option value="Salesman">Salesman</option>
              <option value="Admin">Admin</option>
            </select>
          </div>
          <div className="max-h-48 overflow-y-auto grid grid-cols-2 gap-1.5 border border-slate-200 rounded-xl p-2.5">
            {PERM_LABELS.map(p => {
              const allowedByLic = licenseStatus.features.includes(p.key);
              const checked = allowedByLic && uPerms.includes(p.key);
              return (
                <label key={p.key} className={`flex items-center gap-1.5 ${allowedByLic ? 'cursor-pointer' : 'opacity-40'}`}>
                  <input
                    type="checkbox"
                    disabled={!allowedByLic}
                    checked={checked}
                    onChange={e => {
                      if (e.target.checked) setUPerms(prev => [...prev, p.key]);
                      else setUPerms(prev => prev.filter(k => k !== p.key));
                    }}
                  />
                  <span className="truncate">{p.en}</span>
                </label>
              );
            })}
          </div>
          <button type="submit" className="w-full min-h-[46px] rounded-xl bg-teal-700 text-white font-bold text-sm">Create User</button>
        </form>
      </DraggableModal>
    </div>
  );
};
