import React, { useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  KeyRound,
  Languages,
  Lock,
  ShieldCheck,
  Smartphone,
  UserCheck,
} from 'lucide-react';
import type { Language, LicenseStatus, ShopInfo } from '../types/pharmacy';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { downloadProjectSourceZip } from '../utils/downloadSource';

interface ActivationScreenProps {
  machineId: string;
  licenseStatus: LicenseStatus;
  onActivate: (key: string) => Promise<{ ok: boolean; msg?: string }>;
  lang: Language;
  onToggleLang: () => void;
}

export const ActivationScreen: React.FC<ActivationScreenProps> = ({
  machineId,
  licenseStatus,
  onActivate,
  lang,
  onToggleLang,
}) => {
  const [keyInput, setKeyInput] = useState('');
  const [copied, setCopied] = useState(false);
  const [msg, setMsg] = useState(licenseStatus.msg || '');
  const [isErr, setIsErr] = useState(Boolean(licenseStatus.expired));
  const [loading, setLoading] = useState(false);
  const { isInstallable, promptInstall } = usePWAInstall();

  const copyMid = async () => {
    try {
      await navigator.clipboard.writeText(machineId);
      setCopied(true);
      setMsg(lang === 'bn' ? 'Machine ID কপি হয়েছে!' : 'Machine ID copied!');
      setIsErr(false);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setMsg(lang === 'bn' ? 'Machine ID সিলেক্ট করে কপি করুন।' : 'Select and copy the Machine ID.');
    }
  };

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyInput.trim()) {
      setIsErr(true);
      setMsg(lang === 'bn' ? 'আগে License Key পেস্ট করুন!' : 'Please paste your License Key first!');
      return;
    }
    setLoading(true);
    const res = await onActivate(keyInput.trim());
    setLoading(false);
    if (!res.ok) {
      setIsErr(true);
      setMsg(res.msg || 'Invalid License Key');
    }
  };

  return (
    <div className="min-h-dvh bg-slate-950 flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
        <div className="bg-teal-800 text-white px-5 py-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6 text-teal-200" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold tracking-tight">PharmaCare Pro</h1>
              <p className="text-xs text-teal-100">Offline Mobile Activation</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleLang}
            className="min-h-[40px] px-3 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-semibold flex items-center gap-1.5"
          >
            <Languages className="w-4 h-4" />
            {lang === 'bn' ? 'EN' : 'বাংলা'}
          </button>
        </div>

        <form onSubmit={handleActivate} className="p-5 space-y-4">
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="text-xs font-bold text-slate-600 flex items-center gap-1.5">
                <Smartphone className="w-4 h-4 text-teal-700" />
                {lang === 'bn' ? 'এই মোবাইলের Machine ID' : 'Device Machine ID'}
              </span>
              <span className="text-[11px] font-medium text-teal-700">Offline ID</span>
            </div>
            <div className="flex items-center gap-2">
              <code className="flex-1 bg-white border border-slate-200 rounded-xl px-3 py-2.5 font-mono text-sm font-bold text-slate-900 tracking-wider select-all truncate">
                {machineId}
              </code>
              <button
                type="button"
                onClick={copyMid}
                className="min-h-[44px] px-3.5 rounded-xl bg-slate-900 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 active:scale-95"
              >
                {copied ? <CheckCircle2 className="w-4 h-4 text-teal-400" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <p className="text-[11px] text-slate-500 mt-2">
              {lang === 'bn'
                ? 'এই Machine ID দিয়ে Keygen.html থেকে মেয়াদ ও ইউজার লিমিটসহ License Key তৈরি করে নিচে দিন।'
                : 'Generate an SK2 license key for this Machine ID in Keygen.html and paste it below.'}
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              {lang === 'bn' ? 'License Key পেস্ট করুন *' : 'Paste License Key *'}
            </label>
            <textarea
              rows={4}
              value={keyInput}
              onChange={e => setKeyInput(e.target.value)}
              placeholder="Paste SK2-... license key here"
              className="w-full rounded-2xl border border-slate-300 px-3.5 py-3 text-xs font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
            />
          </div>

          {msg && (
            <div
              className={`rounded-xl px-3.5 py-2.5 text-xs font-semibold ${
                isErr ? 'bg-rose-50 text-rose-700 border border-rose-200' : 'bg-teal-50 text-teal-800 border border-teal-200'
              }`}
            >
              {msg}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[48px] rounded-2xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-teal-700/20 active:scale-[0.98] transition"
          >
            <KeyRound className="w-4 h-4" />
            {loading
              ? 'Verifying...'
              : lang === 'bn'
              ? 'অ্যাক্টিভ ও সেভ করুন'
              : 'Activate & Save Offline'}
          </button>

          {isInstallable && (
            <button
              type="button"
              onClick={promptInstall}
              className="w-full min-h-[44px] rounded-2xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 font-semibold text-xs flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4 text-teal-700" />
              {lang === 'bn' ? 'মোবাইলে অফলাইন অ্যাপ ইনস্টল করুন' : 'Install Offline Mobile App'}
            </button>
          )}

          <button
            type="button"
            onClick={async () => {
              setMsg(lang === 'bn' ? 'প্রজেক্ট কোড .zip তৈরি হচ্ছে...' : 'Preparing project .zip...');
              setIsErr(false);
              const res = await downloadProjectSourceZip();
              if (!res.ok) {
                setIsErr(true);
                setMsg(res.msg || 'Download failed');
              } else {
                setMsg(lang === 'bn' ? 'প্রজেক্ট কোড ডাউনলোড শুরু হয়েছে!' : 'Project source .zip download started!');
              }
            }}
            className="w-full min-h-[44px] rounded-2xl border border-slate-300 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs flex items-center justify-center gap-2 transition"
          >
            <Download className="w-4 h-4 text-teal-300" />
            {lang === 'bn' ? 'প্রজেক্টের কোড ডাউনলোড করুন (GitHub / APK .zip)' : 'Download Project Source Code (.zip)'}
          </button>
        </form>
      </div>
    </div>
  );
};

interface LoginScreenProps {
  shopInfo: ShopInfo;
  licenseStatus: LicenseStatus;
  machineId: string;
  onLogin: (username: string, password: string) => Promise<{ ok: boolean; msg?: string }>;
  onOpenRenew: () => void;
  lang: Language;
  onToggleLang: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  shopInfo,
  licenseStatus,
  machineId,
  onLogin,
  onOpenRenew,
  lang,
  onToggleLang,
}) => {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const shopName = shopInfo.name || licenseStatus.info?.shop || 'My Pharmacy';
  const tagline =
    shopInfo.loginTagline ||
    [shopInfo.address, shopInfo.phone].filter(Boolean).join(' · ') ||
    (lang === 'bn' ? 'অফলাইন ফার্মেসি ও চেম্বার ম্যানেজমেন্ট' : 'Offline Pharmacy & Chamber Management');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const res = await onLogin(username.trim(), password);
    setLoading(false);
    if (!res.ok) {
      setMsg(res.msg || (lang === 'bn' ? 'ভুল ইউজারনেম বা পাসওয়ার্ড!' : 'Invalid username or password!'));
    }
  };

  return (
    <div className="min-h-dvh bg-slate-950 flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
        {shopInfo.loginBanner ? (
          <div className="w-full h-32 bg-slate-100 overflow-hidden relative">
            <img src={shopInfo.loginBanner} alt={shopName} className="w-full h-full object-cover" />
            <button
              type="button"
              onClick={onToggleLang}
              className="absolute top-3 right-3 min-h-[36px] px-3 rounded-xl bg-slate-900/75 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <Languages className="w-3.5 h-3.5" />
              {lang === 'bn' ? 'EN' : 'বাংলা'}
            </button>
          </div>
        ) : (
          <div className="bg-teal-800 text-white px-5 py-4 flex items-center justify-between">
            <div className="flex items-center gap-2.5 min-w-0">
              {shopInfo.loginLogo ? (
                <img src={shopInfo.loginLogo} alt={shopName} className="h-10 max-w-[120px] object-contain rounded-lg bg-white p-1" />
              ) : (
                <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <Lock className="w-5 h-5 text-teal-200" />
                </div>
              )}
              <div className="min-w-0">
                <h1 className="text-base font-extrabold truncate">{shopName}</h1>
                <p className="text-[11px] text-teal-100 truncate">{tagline}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onToggleLang}
              className="min-h-[38px] px-3 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-semibold flex items-center gap-1.5 shrink-0"
            >
              <Languages className="w-3.5 h-3.5" />
              {lang === 'bn' ? 'EN' : 'বাংলা'}
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {shopInfo.loginBanner && (
            <div className="flex items-center gap-3">
              {shopInfo.loginLogo && (
                <img src={shopInfo.loginLogo} alt={shopName} className="h-11 max-w-[110px] object-contain" />
              )}
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">{shopName}</h2>
                <p className="text-xs text-slate-500">{tagline}</p>
              </div>
            </div>
          )}

          <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>ID: <b className="font-mono text-slate-700">{machineId}</b></span>
            <span>·</span>
            <span>
              Exp: <b className="text-teal-700">{licenseStatus.info?.exp || 'LIFETIME'}</b>
            </span>
            <span>·</span>
            <span>
              Users: <b className="text-slate-700">{licenseStatus.maxUsers === 'UNLIMITED' ? 'Unlimited' : licenseStatus.maxUsers}</b>
            </span>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              {lang === 'bn' ? 'ইউজারনেম' : 'Username'}
            </label>
            <input
              type="text"
              autoComplete="username"
              value={username}
              onChange={e => setUsername(e.target.value)}
              placeholder="admin"
              className="w-full min-h-[46px] rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              {lang === 'bn' ? 'পাসওয়ার্ড' : 'Password'}
            </label>
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="••••"
              className="w-full min-h-[46px] rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          {msg && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
              {msg}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[48px] rounded-2xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-teal-700/20 active:scale-[0.98] transition"
          >
            <UserCheck className="w-4 h-4" />
            {loading ? 'Signing In...' : lang === 'bn' ? 'লগইন করুন (Offline)' : 'Sign In Offline'}
          </button>

          <div className="flex items-center justify-between pt-1 text-xs text-slate-500">
            <span>{lang === 'bn' ? 'ডিফল্ট: admin / 1234' : 'Default: admin / 1234'}</span>
            <button
              type="button"
              onClick={onOpenRenew}
              className="font-semibold text-teal-700 hover:underline min-h-[36px] px-1"
            >
              {lang === 'bn' ? 'লাইসেন্স আপডেট / রিনিউ' : 'Renew / Change Key'}
            </button>
          </div>

          <button
            type="button"
            onClick={async () => {
              const res = await downloadProjectSourceZip();
              if (!res.ok) setMsg(res.msg || 'Download failed');
            }}
            className="w-full min-h-[42px] rounded-2xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 font-semibold text-xs flex items-center justify-center gap-2 transition"
          >
            <Download className="w-4 h-4 text-teal-700" />
            {lang === 'bn' ? 'প্রজেক্টের কোড ডাউনলোড (.zip)' : 'Download Project Code (.zip)'}
          </button>
        </form>
      </div>
    </div>
  );
};
