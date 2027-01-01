import { kvGet, kvSet } from './db.js';

// Global app state + bilingual text helper + settings with versioned migration.
// L('Türkçe', 'English') returns the string for the active interface language.
export const APP_VERSION = '0.8.1';

export const HOME_SECTIONS = ['speak', 'challenge', 'sentence', 'continue', 'plan', 'word', 'etymology', 'rhetoric', 'quote', 'review', 'progress', 'masterclass'];

const DEFAULTS = {
  schema: 3,
  lang: 'tr',
  theme: 'graphite',          // see THEMES
  accent: '',                 // '' = the theme's own accent; otherwise a #rrggbb chosen in Appearance
  contrast: 'normal',         // normal | high
  fontScale: 1,               // 0.875 – 1.25
  density: 'comfortable',     // dense | compact | comfortable | spacious
  termAccent: 'cyan',         // Trading Terminal themes: cyan | amber | green
  motion: 'full',             // full | reduced | off
  dailyMinutes: 15,
  speakFocus: [],
  dailyFormat: 'standard',
  defaultLearningMode: 'standard', // quick | standard | deep
  priorities: ['tr-eloquence', 'en-eloquence', 'etymology', 'rhetoric', 'communication'],
  tdkEnabled: true,
  newPerDay: 10,
  aiShareBooks: true,
  defaultAiMode: 'lexicographer',
  sidebar: { collapsed: false, favourites: ['today', 'lexicon', 'masterclass'], showRecents: true, closedGroups: [], tabs: false }, // tabs: phone bottom tabs (v0.7: off, menu drawer instead)
  academy: 'tr',
  mnemo: { auto: true },
  backupReminder: true,       // weekly reminder to export a backup (Settings → Data & backups)
  aiStrip: { collapsed: false, full: false },
  practice: { autoAdvance: false }, // move on by itself after a correct answer  // inline AI actions under each page header        // write a keyword mnemonic for every new word card (only when AI is configured)              // current study academy (tr | en | fr | it | es | ota | poly | pro); never changes `lang`
  recents: [],
  home: { order: HOME_SECTIONS.slice(), hidden: [], pinned: [] },
  shortcuts: { next: 'n', repeat: 'r', help: '?' },
  aiPanel: { mode: 'dock', width: 400, open: false, split: true },  // split: docked panel sits beside the page on unfolded / tablet widths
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
  voice: { ttsTr: '', ttsEn: '', byLang: {} },
  reader: { size: 1.12, lh: 1.75, width: 680, para: 1, font: 'serif' },  // font: serif (Literata) | sans (Inter)
  type: { headwords: 'serif', ottomanScale: 1.15 },  // dictionary headwords & quotations; Arabic-script size
};

export const state = { settings: structuredClone(DEFAULTS), route: { name: 'today', params: {} }, context: {} };
// Appearance themes: [background, surface, text] as specified, plus the theme's default accent.
export const THEMES = {
  graphite: { tr: 'Grafit', en: 'Graphite', bg: '#121212', surface: '#1C1C1C', ink: '#ECECEC', accent: '#8AB4F8', dark: true },
  amoled: { tr: 'AMOLED Siyah', en: 'AMOLED Black', bg: '#000000', surface: '#101010', ink: '#FFFFFF', accent: '#A1A1AA', dark: true },
  navy: { tr: 'Gece Mavisi', en: 'Midnight Navy', bg: '#0B1019', surface: '#141C29', ink: '#E5EDF7', accent: '#6EA8FE', dark: true },
  forest: { tr: 'Orman', en: 'Forest', bg: '#101713', surface: '#19231D', ink: '#E5EDE7', accent: '#7CC9A0', dark: true },
  bronze: { tr: 'Obsidyen Bronz', en: 'Obsidian Bronze', bg: '#121212', surface: '#1E1E1E', ink: '#E8E2D9', accent: '#B89A70', dark: true },
  ivory: { tr: 'Fildişi Açık', en: 'Ivory Light', bg: '#F7F7F5', surface: '#FFFFFF', ink: '#202124', accent: '#2563EB', dark: false },
  obsidian: { tr: 'Verbum Obsidyen', en: 'Verbum Obsidian', bg: '#0C0D10', surface: '#191C22', ink: '#F1F2F4', accent: '#7195F5', dark: true },
  terminal: { tr: 'İşlem Terminali', en: 'Trading Terminal', bg: '#0A0E13', surface: '#11171F', ink: '#D9E1EA', accent: '#2FB8E0', dark: true },
  sepia: { tr: 'Sepya okuma', en: 'Sepia reading', bg: '#F3EAD7', surface: '#FBF5E8', ink: '#3A2E22', accent: '#8C3B2E', dark: false },
  tradermath: { tr: 'Trader Math (krem)', en: 'Trader Math (cream)', bg: '#F4EFEC', surface: '#FAF9F7', ink: '#2A2623', accent: '#B11405', dark: false },
  'terminal-light': { tr: 'İşlem Terminali Açık', en: 'Trading Terminal Light', bg: '#EEF1F5', surface: '#FFFFFF', ink: '#0E1621', accent: '#0B6E9E', dark: false },
};
export const ACCENTS = ['#8AB4F8', '#6EA8FE', '#A78BFA', '#7CC9A0', '#5EC2C2', '#E0A458', '#B89A70', '#F28B82', '#ECECEC'];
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
  if (s.schema < 3) {
    // v0.3 appearance system: previous themes map to their closest new theme; nothing else changes.
    s.theme = { midnight: 'graphite', paper: 'ivory', light: 'ivory' }[s.theme] || (THEMES[s.theme] ? s.theme : 'graphite');
    s.schema = 3;
  }
  // v0.8: new Today sections (daily programme, elegant sentence, quotation) join the user's own order once.
  if (s.home?.order && !s.home.v10b) { const o = s.home.order.filter((x) => !['speak', 'challenge', 'sentence'].includes(x)); s.home.order = ['speak', 'challenge', 'sentence', ...o]; s.home.hidden = (s.home.hidden || []).filter((x) => x !== 'speak'); s.home.v10 = s.home.v10b = true; }
  if (s.home?.order && !s.home.v10) { if (!s.home.order.includes('speak')) s.home.order.unshift('speak'); s.home.hidden = (s.home.hidden || []).filter((x) => x !== 'speak'); s.home.v10 = true; }
  if (s.home?.order && !s.home.v08) { for (const id of ['plan', 'sentence', 'quote']) if (!s.home.order.includes(id)) s.home.order.splice(id === 'plan' ? 1 : s.home.order.length, 0, id); s.home.v08 = true; }
  return s;
}

export async function loadSettings() {
  const saved = migrateSettings(await kvGet('settings', null));
  if (saved) state.settings = deepMerge(structuredClone(DEFAULTS), saved);
  if (!THEMES[state.settings.theme]) state.settings.theme = 'graphite';
  if (saved) await kvSet('settings', state.settings);
  applyAppearance();
}
export async function setSetting(path, value, { silent = false } = {}) {
  const keys = path.split('.');
  let o = state.settings;
  keys.slice(0, -1).forEach((k) => { o[k] = o[k] ?? {}; o = o[k]; });
  o[keys.at(-1)] = value;
  await kvSet('settings', state.settings);
  if (/^(theme|accent|termAccent|contrast|fontScale|density|motion|lang)$/.test(path) || path.startsWith('sidebar.') || path.startsWith('type.')) applyAppearance();
  if (!silent) emit(path);
}
export function applyAppearance() {
  const s = state.settings, root = document.documentElement;
  const t = THEMES[s.theme] || THEMES.graphite;
  root.dataset.theme = THEMES[s.theme] ? s.theme : 'graphite';
  root.dataset.contrast = s.contrast === 'high' ? 'high' : 'normal';
  root.dataset.density = s.density;
  root.dataset.termAccent = ['cyan', 'amber', 'green'].includes(s.termAccent) ? s.termAccent : 'cyan';
  root.dataset.motion = s.motion;
  root.lang = s.lang;            // correct Turkish casing (i/İ, ı/I) in any CSS text transform
  root.style.colorScheme = t.dark ? 'dark' : 'light';
  root.style.setProperty('--fs-scale', String(s.fontScale || 1));
  root.dataset.headwords = s.type?.headwords === 'sans' ? 'sans' : 'serif';
  root.style.setProperty('--arabic-scale', String(Math.min(1.6, Math.max(0.9, Number(s.type?.ottomanScale) || 1.15))));
  if (/^#[0-9a-f]{6}$/i.test(s.accent || '')) { root.style.setProperty('--accent', s.accent); root.style.setProperty('--accent-ink', inkOn(s.accent)); }
  else { root.style.removeProperty('--accent'); root.style.removeProperty('--accent-ink'); }
  document.body && document.body.classList.toggle('sb-collapsed', !!s.sidebar?.collapsed);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = t.bg;
}
// Readable text colour on top of an accent colour (WCAG relative luminance).
export function inkOn(hex) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const lum = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  return lum > 0.4 ? '#111111' : '#FFFFFF';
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
