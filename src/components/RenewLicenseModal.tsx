import React, { useState } from 'react';
import { CheckCircle2, Copy, KeyRound } from 'lucide-react';
import type { LicenseStatus } from '../types/pharmacy';
import { DraggableModal } from './DraggableModal';

interface RenewLicenseModalProps {
  open: boolean;
  machineId: string;
  licenseStatus: LicenseStatus;
  onClose: () => void;
  onActivate: (key: string) => Promise<{ ok: boolean; msg?: string }>;
}

export const RenewLicenseModal: React.FC<RenewLicenseModalProps> = ({
  open,
  machineId,
  licenseStatus,
  onClose,
  onActivate,
}) => {
  const [keyInput, setKeyInput] = useState('');
  const [msg, setMsg] = useState('');
  const [isErr, setIsErr] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(machineId);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleApply = async () => {
    if (!keyInput.trim()) {
      setIsErr(true);
      setMsg('আগে নতুন License Key পেস্ট করুন!');
      return;
    }
    const res = await onActivate(keyInput.trim());
    if (!res.ok) {
      setIsErr(true);
      setMsg(res.msg || 'Invalid License Key');
      return;
    }
    setIsErr(false);
    setMsg('লাইসেন্স সফলভাবে আপডেট হয়েছে!');
    setKeyInput('');
  };

  return (
    <DraggableModal
      open={open}
      onClose={onClose}
      title="License Details & Renew"
      maxWidthClass="max-w-lg"
      zIndex={120}
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="min-h-[44px] px-4 rounded-xl border border-slate-300 bg-white text-xs font-bold">Close</button>
          <button type="button" onClick={handleApply} className="min-h-[44px] px-5 rounded-xl bg-teal-700 text-white text-xs font-bold flex items-center gap-1.5">
            <KeyRound className="w-4 h-4" /> Update License
          </button>
        </div>
      }
    >
      <div className="space-y-3 text-xs">
        <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-500 font-semibold">Machine ID:</span>
            <div className="flex items-center gap-1.5">
              <code className="font-mono font-bold text-slate-900">{machineId}</code>
              <button type="button" onClick={handleCopy} className="p-1.5 rounded-lg bg-slate-200 hover:bg-slate-300">
                {copied ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
          <div className="flex justify-between"><span className="text-slate-500">Shop:</span><b>{licenseStatus.info?.shop || '-'}</b></div>
          <div className="flex justify-between"><span className="text-slate-500">Expiry:</span><b className="text-teal-700">{licenseStatus.info?.exp || 'UNLICENSED'}</b></div>
          <div className="flex justify-between"><span className="text-slate-500">Max Users:</span><b>{licenseStatus.maxUsers === 'UNLIMITED' ? 'Unlimited' : licenseStatus.maxUsers}</b></div>
          <div className="flex justify-between"><span className="text-slate-500">Modules Enabled:</span><b>{licenseStatus.features.length} / 32</b></div>
        </div>

        <div>
          <label className="block font-bold text-slate-700 mb-1">Paste New / Renewed License Key</label>
          <textarea
            rows={4}
            value={keyInput}
            onChange={e => setKeyInput(e.target.value)}
            placeholder="Paste SK2-... license key"
            className="w-full rounded-xl border border-slate-300 p-3 font-mono text-xs"
          />
        </div>

        {msg && (
          <div className={`p-2.5 rounded-xl font-semibold ${isErr ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>
            {msg}
          </div>
        )}
      </div>
    </DraggableModal>
  );
};
