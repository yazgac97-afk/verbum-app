import { pushLayer, popLayer } from './layers.js';
import { state, setSetting, L, toast, THEMES } from '../core/state.js';
import { html, esc, $ } from '../core/util.js';
import { foldKey } from '../core/turkish.js';
import { db } from '../core/db.js';
import { icon } from './components.js';
import { SCREENS } from './nav.js';
import { LOWNDES } from '../data/masterclass-lowndes.js';
import { YES } from '../data/masterclass-yes.js';
import { DEVICES, SCENARIOS } from '../data/curriculum.js';

// Command palette (Ctrl+K): searches screens, words, lessons, books, exercises, saved content and
// commands. Results are real destinations or real actions — nothing decorative.

export function commands() {
  const s = state.settings;
  const go = (h) => () => { location.hash = h; };
  return [
    { t: L('Yapay Zekâyı Yapılandır', 'Configure AI'), s: L('Sağlayıcı, anahtar, model', 'Provider, key, model'), icon: 'key', run: go('#/aisettings') },
    { t: L('AI panelini aç/kapat', 'Toggle AI panel'), s: 'Ctrl+J', icon: 'spark', run: () => import('./aipanel.js').then((m) => m.toggleAiPanel()) },
    { t: L('Yeni not', 'New note'), s: 'Ctrl+N', icon: 'note', run: () => import('./shortcuts.js').then((m) => m.newNote()) },
    { t: L('Kelime ara', 'Look up a word'), s: 'Ctrl+F', icon: 'search', run: go('#/lexicon') },
    { t: L('Tekrar oturumu başlat', 'Start review session'), s: L('Tekrar', 'Review'), icon: 'repeat', run: go('#/review') },
    { t: L('Karışık pratik başlat', 'Start mixed practice'), s: L('Pratik Salonu', 'Practice Gym'), icon: 'play', run: go('#/gym/play/mixed/all') },
    { t: L('Görünüm ayarları', 'Appearance settings'), s: L('tema, vurgu, yazı boyutu', 'theme, accent, text size'), icon: 'palette', run: go('#/appearance') },
    ...Object.entries(THEMES).map(([id, th]) => ({ t: L('Tema: ', 'Theme: ') + L(th.tr, th.en), s: s.theme === id ? '✓' : '', icon: th.dark ? 'moon' : 'sun', run: () => setSetting('theme', id) })),
    { t: L('Yüksek kontrast', 'High contrast') + ': ' + (s.contrast === 'high' ? L('kapat', 'off') : L('aç', 'on')), s: '', icon: 'contrast', run: () => setSetting('contrast', s.contrast === 'high' ? 'normal' : 'high') },
    { t: s.lang === 'tr' ? 'Switch interface to English' : 'Arayüzü Türkçe yap', s: 'TR / EN', icon: 'globe', run: () => setSetting('lang', s.lang === 'tr' ? 'en' : 'tr') },
    { t: s.sidebar.collapsed ? L('Kenar çubuğunu genişlet', 'Expand sidebar') : L('Kenar çubuğunu daralt', 'Collapse sidebar'), s: 'Ctrl+B', icon: 'sidebar', run: () => setSetting('sidebar.collapsed', !s.sidebar.collapsed) },
    { t: L('Yoğunluk: ', 'Density: ') + (s.density === 'compact' ? L('rahat', 'comfortable') : L('sıkı', 'compact')), s: '', icon: 'sliders', run: () => setSetting('density', s.density === 'compact' ? 'comfortable' : 'compact') },
    { t: L('Odak modu', 'Focus mode'), s: L('menüleri gizle', 'hide chrome'), icon: 'expand', run: () => document.body.classList.toggle('focus-mode') },
    { t: L('Klavye kısayolları', 'Keyboard shortcuts'), s: '?', icon: 'command', run: () => import('./shortcuts.js').then((m) => m.showHelp()) },
    { t: L('Bugün ekranını düzenle', 'Customise Today'), s: '', icon: 'sliders', run: go('#/today/customise') },
    { t: L('Verileri dışa aktar', 'Export data'), s: L('Ayarlar', 'Settings'), icon: 'upload', run: go('#/settings/data') },
  ];
}

async function sources() {
  const [lex, cards, books, notes] = await Promise.all([db.all('lex'), db.all('cards'), db.all('books'), db.all('notes')]);
  const words = new Map();
  lex.forEach((e) => words.set(e.lang + ':' + e.word, { t: e.word, s: (e.lang || '').toUpperCase() + ' · ' + L('sözlük', 'lexicon'), icon: 'book', href: `#/lexicon/${encodeURIComponent(e.word)}/${e.lang}` }));
  cards.filter((c) => c.kind === 'word').forEach((c) => { const k = c.lang + ':' + c.front; if (!words.has(k)) words.set(k, { t: c.front, s: (c.lang || '').toUpperCase() + ' · ' + L('kart', 'card'), icon: 'book', href: `#/lexicon/${encodeURIComponent(c.front)}/${c.lang}` }); });
  return {
    screens: Object.entries(SCREENS).filter(([, v]) => !v.hub).map(([id, v]) => ({ t: L(v.tr, v.en), s: L(...v.d), icon: v.icon, href: '#/' + id })),
    words: [...words.values()],
    lessons: [
      ...LOWNDES.map((t) => ({ t: `#${t.n} ${t.name}`, s: 'Lowndes · p. ' + t.page, icon: 'star', href: '#/masterclass/lowndes/' + t.n, extra: t.tr + ' ' + t.en })),
      ...YES.map((c) => ({ t: `${c.n}. ${c.title}`, s: 'Yes!', icon: 'star', href: '#/masterclass/yes/' + c.n, extra: c.useTr + ' ' + c.useEn })),
      ...DEVICES.map((d) => ({ t: `${d.name} · ${d.trName}`, s: L('Söz sanatı', 'Rhetorical device'), icon: 'scale', href: '#/rhetoric/device/' + d.id })),
    ],
    books: books.map((b) => ({ t: b.title, s: b.author || b.format, icon: 'library', href: '#/library/book/' + b.id })),
    exercises: [
      ...[['mixed', L('Karışık pratik', 'Mixed practice')], ['timed', L('Zamanlı pratik · 90 sn', 'Timed practice · 90 s')], ['weak', L('Zayıf nokta antrenmanı', 'Weakness training')], ['mastery', L('Ustalık testi', 'Mastery test')]].map(([id, t]) => ({ t, s: L('Pratik Salonu', 'Practice Gym'), icon: 'dumbbell', href: `#/gym/play/${id}/all` })),
      ...SCENARIOS.map((sc) => ({ t: L(sc.tr, sc.en), s: L('İletişim senaryosu', 'Communication scenario'), icon: 'chat', href: '#/commlab' })),
    ],
    saved: notes.map((n) => ({ t: (n.text || n.title || '').slice(0, 90), s: { quote: L('Alıntı', 'Quote'), phrase: L('İfade', 'Phrase'), note: L('Not', 'Note') }[n.kind] || n.kind, icon: n.kind === 'quote' ? 'quote' : 'note', href: n.kind === 'quote' ? '#/quotes' : '#/collections' })),
  };
}

// Fuzzy score: contiguous match beats subsequence; accent- and case-insensitive (Turkish aware).
export function fuzzy(q, text) {
  const a = foldKey(q), b = foldKey(text);
  if (!a) return 1;
  const i = b.indexOf(a);
  if (i === 0) return 100 - b.length * 0.01;
  if (i > 0) return 80 - i * 0.1;
  let j = 0, gaps = 0, last = -1;
  for (let k = 0; k < b.length && j < a.length; k++) if (b[k] === a[j]) { if (last >= 0) gaps += k - last - 1; last = k; j++; }
  return j === a.length ? Math.max(1, 50 - gaps) : 0;
}

let open = null;
export async function openPalette(initial = '') {
  if (open) { open.input.focus(); return; }
  const src = await sources();
  const cmds = commands();
  const back = document.createElement('div');
  back.className = 'modal-back';
  back.innerHTML = String(html`<div class="palette" role="dialog" aria-label="${L('Komut paleti', 'Command palette')}">
    <div class="pin">${icon('search')}<input id="pq" placeholder="${L('Ekran, kelime, ders, kitap, alıştırma, komut…', 'Screen, word, lesson, book, exercise, command…')}" autocomplete="off" spellcheck="false" aria-autocomplete="list" aria-controls="pres"><kbd>Esc</kbd></div>
    <div class="pres" id="pres" role="listbox"></div>
    <div class="pfoot"><span><kbd>↑</kbd> <kbd>↓</kbd> ${L('seç', 'select')}</span><span><kbd>Enter</kbd> ${L('aç', 'open')}</span><span><kbd>Esc</kbd> ${L('kapat', 'close')}</span><span class="grow"></span><span>${L('Kelime yazıp Enter → sözlükte ara', 'Type a word + Enter → look it up')}</span></div></div>`);
  document.body.appendChild(back);
  const input = $('#pq', back), list = $('#pres', back);
  let items = [], active = 0;
  let layer = null;
  const close = (fromHistory) => { if (!back.isConnected) return Promise.resolve(); back.remove(); open = null; return fromHistory !== true ? popLayer(layer) : Promise.resolve(); };
  open = { input, close };
  layer = pushLayer(() => close(true), 'palette');
  back.addEventListener('click', (e) => { if (e.target === back) close(); });

  const draw = () => {
    const q = input.value.trim();
    const groups = [];
    const add = (name, arr, n) => { if (arr.length) groups.push([name, arr.slice(0, n)]); };
    if (!q) {
      const rec = (state.settings.recents || []).slice(0, 5).map((r) => ({ t: r.label, s: L('Son açılan', 'Recent'), icon: SCREENS[r.id]?.icon || 'history', href: r.href }));
      add(L('Son açılanlar', 'Recent'), rec, 5);
      add(L('Ekranlar', 'Screens'), src.screens, 20);
      add(L('Komutlar', 'Commands'), cmds, 8);
    } else {
      const rank = (arr, n) => arr.map((x) => ({ x, sc: Math.max(fuzzy(q, x.t), fuzzy(q, x.s || '') * 0.5, x.extra ? fuzzy(q, x.extra) * 0.4 : 0) })).filter((r) => r.sc > 0).sort((a, b) => b.sc - a.sc).slice(0, n).map((r) => r.x);
      add(L('Ekranlar', 'Screens'), rank(src.screens, 5), 5);
      add(L('Komutlar', 'Commands'), rank(cmds, 5), 5);
      add(L('Kelimeler', 'Words'), rank(src.words, 6), 6);
      add(L('Dersler ve teknikler', 'Lessons & techniques'), rank(src.lessons, 6), 6);
      add(L('Kitaplar', 'Books'), rank(src.books, 4), 4);
      add(L('Alıştırmalar', 'Exercises'), rank(src.exercises, 4), 4);
      add(L('Kayıtlı içerik', 'Saved content'), rank(src.saved, 5), 5);
      // A single word that matches no screen/command by prefix is most likely a word to look up → put it first.
      const prefixHit = [...src.screens, ...cmds].some((x) => fuzzy(q, x.t) >= 99);
      groups[!prefixHit && !/\s/.test(q) ? 'unshift' : 'push']([L('Sözlükte ara', 'Look up'), [{ t: L(`“${q}” — sözlükte ara`, `“${q}” — look up in Lexicon`), s: 'Enter', icon: 'search', href: `#/lexicon/${encodeURIComponent(q)}/${/[çğıöşüÇĞİÖŞÜ]/.test(q) || state.settings.lang === 'tr' ? 'tr' : 'en'}` }]]);
    }
    items = groups.flatMap(([, arr]) => arr);
    active = Math.min(active, Math.max(0, items.length - 1));
    let i = 0;
    list.innerHTML = groups.length ? String(html`${groups.map(([name, arr]) => html`<div class="pgroup eyebrow">${name}</div>${arr.map((it) => { const k = i++; return html`<div class="pitem ${k === active ? 'active' : ''}" role="option" aria-selected="${k === active}" data-k="${k}">${icon(it.icon || 'chevron')}<span class="t">${it.t}</span><span class="s">${it.s || ''}</span></div>`; })}`)}`)
      : String(html`<div class="empty" style="padding:24px"><p>${L('Sonuç yok.', 'No results.')}</p></div>`);
    list.querySelector('.pitem.active')?.scrollIntoView({ block: 'nearest' });
  };
  const run = async (it) => { if (!it) return; await close(); if (it.run) it.run(); else location.hash = it.href; };
  input.addEventListener('input', () => { active = 0; draw(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); active = Math.min(items.length - 1, active + 1); draw(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); active = Math.max(0, active - 1); draw(); }
    else if (e.key === 'Enter') { e.preventDefault(); run(items[active]); }
    else if (e.key === 'Escape') { e.preventDefault(); close(); }
  });
  list.addEventListener('mousemove', (e) => { const p = e.target.closest('.pitem'); if (p && Number(p.dataset.k) !== active) { active = Number(p.dataset.k); list.querySelectorAll('.pitem').forEach((x) => x.classList.toggle('active', Number(x.dataset.k) === active)); } });
  list.addEventListener('click', (e) => { const p = e.target.closest('.pitem'); if (p) run(items[Number(p.dataset.k)]); });
  input.value = initial;
  draw();
  input.focus();
}
export const paletteOpen = () => !!open;
export const closePalette = () => open && open.close();
