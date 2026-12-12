import type { LicensePayload, LicenseStatus, PermKey } from '../types/pharmacy';

export const SIGNING_SECRET = 'SOHAN-IT::PHARMACARE-PRO::2026::KEY-SIGN';

export const ALL_PERMS: PermKey[] = [
  'dashboard',
  'profit_view',
  'cash_view',
  'sales',
  'sr',
  'purchase',
  'po',
  'pr',
  'receipt',
  'payment',
  'stock',
  'barcode_scan',
  'prescription',
  'employees',
  'clients',
  'suppliers',
  'rep_sales',
  'rep_purchase',
  'reports',
  'cl',
  'sl',
  'el',
  'al',
  'pl',
  'dc',
  'user_manage',
  'userwork',
  'remote_access',
  'shop_settings',
  'backup',
  'voucher_lock',
  'print_share',
];

export const DEFAULT_SALESMAN_PERMS: PermKey[] = [
  'dashboard',
  'prescription',
  'sales',
  'sr',
  'purchase',
  'po',
  'pr',
  'receipt',
  'stock',
  'employees',
  'clients',
  'suppliers',
  'rep_sales',
  'rep_purchase',
  'reports',
  'cl',
  'sl',
  'el',
];

const K256 = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

export function utf8Bytes(str: string): Uint8Array {
  return new TextEncoder().encode(str);
}

export function bytesToB64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

export function bytesToHex(bytes: Uint8Array): string {
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

export function utf8ToB64(str: string): string {
  return bytesToB64(utf8Bytes(str));
}

export function b64ToUtf8(b64: string): string {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function sha256Bytes(msgBytes: Uint8Array): Uint8Array {
  const l = msgBytes.length;
  const bitLenHi = Math.floor((l * 8) / 0x100000000);
  const bitLenLo = (l * 8) >>> 0;
  const padLen = (l + 9 + 63) & ~63;
  const padded = new Uint8Array(padLen);
  padded.set(msgBytes);
  padded[l] = 0x80;
  const dv = new DataView(padded.buffer);
  dv.setUint32(padLen - 8, bitLenHi, false);
  dv.setUint32(padLen - 4, bitLenLo, false);

  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  const W = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

  for (let off = 0; off < padLen; off += 64) {
    for (let i = 0; i < 16; i++) W[i] = dv.getUint32(off + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
      const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }
    let a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K256[i] + W[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + temp1) >>> 0;
      d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
  }

  const out = new Uint8Array(32);
  const outDv = new DataView(out.buffer);
  for (let i = 0; i < 8; i++) outDv.setUint32(i * 4, H[i], false);
  return out;
}

export function hmacSha256Base64(secret: string, message: string): string {
  let key = utf8Bytes(secret);
  if (key.length > 64) key = sha256Bytes(key);
  const kIpad = new Uint8Array(64);
  const kOpad = new Uint8Array(64);
  for (let i = 0; i < 64; i++) {
    const kb = i < key.length ? key[i] : 0;
    kIpad[i] = kb ^ 0x36;
    kOpad[i] = kb ^ 0x5c;
  }
  const msg = utf8Bytes(message);
  const inner = new Uint8Array(64 + msg.length);
  inner.set(kIpad, 0);
  inner.set(msg, 64);
  const innerHash = sha256Bytes(inner);

  const outer = new Uint8Array(64 + 32);
  outer.set(kOpad, 0);
  outer.set(innerHash, 64);
  return bytesToB64(sha256Bytes(outer));
}

export function hashPassword(password: string): string {
  return bytesToHex(sha256Bytes(utf8Bytes('pharmacare:' + String(password))));
}

const MACHINE_ID_KEY = 'pc_mobile_machine_id';
const LICENSE_KEY_STORAGE = 'pc_mobile_license_key';

export function getOrCreateMachineId(): string {
  try {
    const existing = localStorage.getItem(MACHINE_ID_KEY);
    if (existing && /^[A-F0-9]{16}$/.test(existing.trim().toUpperCase())) {
      return existing.trim().toUpperCase();
    }
  } catch {
    // ignore storage read error
  }

  let randomHex = '';
  try {
    const arr = new Uint8Array(16);
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      crypto.getRandomValues(arr);
    } else {
      for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 256);
    }
    const fingerprintSeed = [
      bytesToHex(arr),
      typeof navigator !== 'undefined' ? navigator.userAgent : 'android',
      typeof screen !== 'undefined' ? `${screen.width}x${screen.height}` : 'mobile',
      Date.now().toString(36),
    ].join('|');
    randomHex = bytesToHex(sha256Bytes(utf8Bytes(fingerprintSeed))).slice(0, 16).toUpperCase();
  } catch {
    randomHex = Array.from({ length: 16 }, () => Math.floor(Math.random() * 16).toString(16)).join('').toUpperCase();
  }

  try {
    localStorage.setItem(MACHINE_ID_KEY, randomHex);
  } catch {
    // ignore
  }
  return randomHex;
}

export function getSavedLicenseKey(): string {
  try {
    return (localStorage.getItem(LICENSE_KEY_STORAGE) || '').trim();
  } catch {
    return '';
  }
}

export function saveLicenseKeyRaw(key: string): void {
  try {
    localStorage.setItem(LICENSE_KEY_STORAGE, key.trim());
  } catch {
    // ignore
  }
}

export function verifyLicenseKey(rawKey: string, machineId: string): LicenseStatus {
  const clean = String(rawKey || '').trim();
  if (!clean) {
    return {
      valid: false,
      msg: 'অ্যাক্টিভ করতে User Limit সহ License Key দিন।',
      machineId,
      maxUsers: 0,
      features: [],
    };
  }

  try {
    const parts = clean.split('.');
    if (parts.length !== 2) {
      return { valid: false, msg: 'ভুল লাইসেন্স ফরম্যাট!', machineId, maxUsers: 0, features: [] };
    }
    const [payloadB64, sig] = parts;
    const payloadStr = b64ToUtf8(payloadB64);

    if (!sig.startsWith('SK2-')) {
      return { valid: false, msg: 'মোবাইল ভার্সনের জন্য SK2- License Key ব্যবহার করুন!', machineId, maxUsers: 0, features: [] };
    }

    const expected = 'SK2-' + hmacSha256Base64(SIGNING_SECRET, payloadStr);
    if (sig !== expected) {
      return { valid: false, msg: 'অবৈধ লাইসেন্স Key!', machineId, maxUsers: 0, features: [] };
    }

    const data = JSON.parse(payloadStr) as LicensePayload;
    const keyMid = String(data.mid || '').trim().toUpperCase();
    if (keyMid !== machineId.trim().toUpperCase()) {
      return {
        valid: false,
        msg: `এই Key-টি অন্য ডিভাইসের জন্য (${keyMid || 'Unknown'})! বর্তমান Machine ID: ${machineId}`,
        machineId,
        maxUsers: 0,
        features: [],
        info: data,
      };
    }

    const todayStr = new Date().toISOString().split('T')[0];
    if (data.exp !== 'LIFETIME' && todayStr > String(data.exp || '')) {
      return {
        valid: false,
        expired: true,
        msg: `লাইসেন্সের মেয়াদ শেষ হয়েছে (${data.exp})! রিনিউ করতে নতুন Key দিন।`,
        machineId,
        maxUsers: 0,
        features: [],
        info: data,
      };
    }

    const rawMax = data.maxUsers;
    const isUnlimited = String(rawMax || '').toUpperCase() === 'UNLIMITED';
    const parsedMax = parseInt(String(rawMax || ''), 10);
    if (!isUnlimited && (!Number.isFinite(parsedMax) || parsedMax < 1)) {
      return {
        valid: false,
        msg: 'এই License Key-তে User Limit দেওয়া নেই! অনুমোদিত User Limit সহ Key দিন।',
        machineId,
        maxUsers: 0,
        features: [],
        info: data,
      };
    }

    const maxUsers: number | 'UNLIMITED' = isUnlimited ? 'UNLIMITED' : parsedMax;
    const features = Array.isArray(data.features)
      ? Array.from(new Set(data.features.map(String).filter((k): k is PermKey => (ALL_PERMS as string[]).includes(k))))
      : [...ALL_PERMS];

    const featVer = Number(data.featVer) || 0;
    if (Array.isArray(data.features) && featVer < 3) {
      if (featVer < 2 && !features.includes('reports') && features.some(k => ['sales', 'purchase', 'cl', 'sl', 'el', 'al', 'pl', 'dc'].includes(k))) {
        features.push('reports');
      }
      if (!features.includes('rep_sales') && (features.includes('reports') || features.includes('sales'))) {
        features.push('rep_sales');
      }
      if (!features.includes('rep_purchase') && (features.includes('reports') || features.includes('purchase'))) {
        features.push('rep_purchase');
      }
    }

    return {
      valid: true,
      msg: '',
      machineId,
      maxUsers,
      features,
      info: { ...data, maxUsers, features, featVer },
    };
  } catch {
    return { valid: false, msg: 'লাইসেন্স Key পড়া যায়নি!', machineId, maxUsers: 0, features: [] };
  }
}

export function generateDemoKey(machineId: string, shopName = 'Demo Pharmacy', days = 30): string {
  const expDate = new Date();
  expDate.setDate(expDate.getDate() + days);
  const payloadObj: LicensePayload = {
    kid: `PCK-${new Date().toISOString().split('T')[0].replace(/-/g, '')}-DEMO`,
    mid: machineId.trim().toUpperCase(),
    shop: shopName,
    exp: expDate.toISOString().split('T')[0],
    maxUsers: 5,
    features: [...ALL_PERMS],
    featVer: 3,
    issuedAt: new Date().toISOString().split('T')[0],
  };
  const payloadStr = JSON.stringify(payloadObj);
  const sig = 'SK2-' + hmacSha256Base64(SIGNING_SECRET, payloadStr);
  return utf8ToB64(payloadStr) + '.' + sig;
}
