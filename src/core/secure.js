import { db } from './db.js';

// Secret storage for API keys.
//  • Android app: encrypted by the Android Keystore (AES-256-GCM, hardware-backed where the phone
//    supports it) through the native bridge; only ciphertext is kept in the app database.
//  • Windows / web: encrypted with AES-GCM using a NON-EXTRACTABLE WebCrypto key created on this
//    device. JavaScript can use the key but can never read its bytes, and secrets are excluded from
//    exports and backups. This protects against exports, casual inspection and other sites, but it is
//    not the Windows Credential Manager; for the strongest setup use the server-side proxy mode.
// Keys are never logged; UI shows only a masked form.

const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = (u8) => btoa(String.fromCharCode(...new Uint8Array(u8)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

const bridge = () => (globalThis.VerbumAndroid && typeof globalThis.VerbumAndroid.vaultEncrypt === 'function' ? globalThis.VerbumAndroid : null);

async function deviceKey() {
  const row = await db.get('kv', 'vaultKey');
  if (row && row.v) return row.v;
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  await db.put('kv', { k: 'vaultKey', v: key });
  return key;
}

export async function setSecret(name, value) {
  value = String(value || '').trim();
  if (!value) return delSecret(name);
  const br = bridge();
  if (br) {
    try {
      const out = br.vaultEncrypt(value);
      // Only trust the Keystore path after a successful round trip on this device.
      if (out && out.includes(':') && br.vaultDecrypt(out) === value) { await db.put('kv', { k: 'secret:' + name, v: { alg: 'android-keystore', data: out, savedAt: new Date().toISOString() } }); return 'android-keystore'; }
    } catch { /* fall through to WebCrypto */ }
  }
  const key = await deviceKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(value));
  await db.put('kv', { k: 'secret:' + name, v: { alg: 'webcrypto-aes-gcm', iv: b64(iv), ct: b64(ct), savedAt: new Date().toISOString() } });
  return 'webcrypto-aes-gcm';
}

export async function getSecret(name) {
  const row = await db.get('kv', 'secret:' + name);
  if (!row || !row.v) return '';
  const v = row.v;
  try {
    if (v.alg === 'android-keystore') { const br = bridge(); return br ? (br.vaultDecrypt(v.data) || '') : ''; }
    const key = await deviceKey();
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(v.iv) }, key, unb64(v.ct));
    return dec.decode(pt);
  } catch { return ''; }
}
export async function secretInfo(name) { const row = await db.get('kv', 'secret:' + name); return row ? { alg: row.v.alg, savedAt: row.v.savedAt } : null; }
export async function delSecret(name) { await db.del('kv', 'secret:' + name); }

export function maskKey(k) {
  k = String(k || '');
  if (!k) return '';
  if (k.length <= 12) return '•'.repeat(k.length);
  return k.slice(0, 7) + '…' + '•'.repeat(6) + k.slice(-4);
}

// v0.1 stored the Anthropic key in plain text under kv 'ai.apiKey' — encrypt it and remove the plaintext.
export async function migratePlainKey() {
  const row = await db.get('kv', 'ai.apiKey');
  if (!row) return false;
  if (row.v) await setSecret('anthropic', row.v);
  await db.del('kv', 'ai.apiKey');
  return true;
}
