import { kvGet, kvSet } from './db.js';

// Global app state + bilingual text helper + settings with versioned migration.
// L('Türkçe', 'English') returns the string for the active interface language.
export const APP_VERSION = '0.2.0';

export const HOME_SECTIONS = ['continue', 'word', 'etymology', 'rhetoric', 'challenge', 'review', 'progress', 'masterclass'];

const DEFAULTS = {
  schema: 2,
  lang: 'tr',
  theme: 'midnight',          // midnight | paper | light
  fontScale: 1,               // 0.9 – 1.25
  density: 'comfortable',     // comfortable | compact
  motion: 'full',             // full | reduced | off
  dailyMinutes: 15,
  dailyFormat: 'standard',
  defaultLearningMode: 'standard', // quick | standard | deep
  priorities: ['tr-eloquence', 'en-eloquence', 'etymology', 'rhetoric', 'communication'],
  tdkEnabled: true,
  newPerDay: 10,
  aiShareBooks: true,
  defaultAiMode: 'lexicographer',
  sidebar: { collapsed: false, favourites: ['today', 'lexicon', 'masterclass'], showRecents: true },
  recents: [],
  home: { order: HOME_SECTIONS.slice(), hidden: [], pinned: [] },
  shortcuts: { next: 'n', repeat: 'r', help: '?' },
  aiPanel: { mode: 'dock', width: 400, open: false },
  ai: {
    provider: 'anthropic',
    maxTokens: 1600,
    providers: {
      anthropic: { model: 'claude-sonnet-5-5', mode: 'direct', baseUrl: '' },
      openai: { model: '', baseUrl: 'https://api.openai.com' },
      gemini: { model: '' },
      compatible: { model: '', baseUrl: '' },
    },
    limits: { dailyWarnUsd: 0, monthlyWarnUsd: 0, dailyRequests: 0 },
    prices: {},              // user overrides: { modelId: { in, out } } in USD per million tokens
    lastOk: null,            // { at, provider, model }
  },
  onboarded: false,
  voice: { ttsTr: '', ttsEn: '' },
  reader: { size: 1.12, lh: 1.75, width: 680 },
};

export const state = { settings: structuredClone(DEFAULTS), route: { name: 'today', params: {} }, context: {} };
const listeners = new Set();
export const onChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = (path) => listeners.forEach((fn) => fn(state, path));

// v0.1 → v0.2 migration. Never discards user choices; only renames / restructures.
export function migrateSettings(saved) {
  if (!saved) return null;
  const s = structuredClone(saved);
  if (!s.schema || s.schema < 2) {
    s.theme = { dark: 'midnight', sepia: 'paper', light: 'light' }[s.theme] || 'midnight';
    const old = s.ai || {};
    if (!old.providers) {
      s.ai = {
        provider: 'anthropic',
        maxTokens: old.maxTokens || 1600,
        providers: { anthropic: { model: old.model || 'claude-sonnet-5-5', mode: old.mode === 'proxy' ? 'proxy' : 'direct', baseUrl: old.mode === 'proxy' ? (old.baseUrl || '') : '' } },
      };
    }
    if (s.dailyFormat && !s.defaultLearningMode) s.defaultLearningMode = s.dailyFormat;
    s.onboarded = true; // existing users are not forced through first-run onboarding
    s.schema = 2;
  }
  return s;
}

export async function loadSettings() {
  const saved = migrateSettings(await kvGet('settings', null));
  if (saved) state.settings = deepMerge(structuredClone(DEFAULTS), saved);
  if (saved && saved.schema === 2) await kvSet('settings', state.settings);
  applyAppearance();
}
export async function setSetting(path, value, { silent = false } = {}) {
  const keys = path.split('.');
  let o = state.settings;
  keys.slice(0, -1).forEach((k) => { o[k] = o[k] ?? {}; o = o[k]; });
  o[keys.at(-1)] = value;
  await kvSet('settings', state.settings);
  if (/^(theme|fontScale|density|motion|lang)$/.test(path) || path.startsWith('sidebar.')) applyAppearance();
  if (!silent) emit(path);
}
export function applyAppearance() {
  const s = state.settings, root = document.documentElement;
  root.dataset.theme = s.theme;
  root.dataset.density = s.density;
  root.dataset.motion = s.motion;
  root.lang = s.lang;
  root.style.setProperty('--fs-scale', String(s.fontScale || 1));
  document.body && document.body.classList.toggle('sb-collapsed', !!s.sidebar?.collapsed);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = { midnight: '#111113', paper: '#e7e3db', light: '#f3f5f8' }[s.theme] || '#111113';
}
function deepMerge(a, b) {
  for (const [k, v] of Object.entries(b || {})) {
    if (v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date)) a[k] = deepMerge(a[k] && typeof a[k] === 'object' ? a[k] : {}, v);
    else a[k] = v;
  }
  return a;
}

export const lang = () => state.settings.lang;
export const L = (tr, en) => (state.settings.lang === 'tr' ? tr : en);

// Current screen context, published by modules so the AI panel and palette know what you are looking at.
export function setContext(ctx) { state.context = { ...ctx, at: Date.now() }; document.dispatchEvent(new CustomEvent('verbum:context', { detail: state.context })); }

export function toast(msg, kind = 'info', ms = 3200) {
  let host = document.getElementById('toasts');
  if (!host) { host = document.createElement('div'); host.id = 'toasts'; host.setAttribute('role', 'status'); host.setAttribute('aria-live', 'polite'); document.body.appendChild(host); }
  const el = document.createElement('div');
  el.className = 'toast ' + kind;
  el.textContent = msg;
  host.appendChild(el);
  setTimeout(() => el.classList.add('out'), ms);
  setTimeout(() => el.remove(), ms + 450);
}
