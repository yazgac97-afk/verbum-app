import { state, setSetting, L, toast } from '../core/state.js';
import { html, $, esc } from '../core/util.js';
import { modal } from './components.js';
import { openPalette, paletteOpen, closePalette } from './palette.js';
import { toggleAiPanel, aiPanelState, closeAiFocus } from './aipanel.js';
import { aiLocked } from '../ai/assist.js';
import { saveNote } from '../core/notebook.js';

// Keyboard shortcuts (spec §13). Ctrl = Cmd on macOS. Single-key shortcuts (N, R, ?) are user-
// configurable in Settings and never fire while typing in a field.
// Screens register what Save / Submit / Next / Repeat / Start-Pause mean for them via setActions().
let actions = {};
export const setActions = (a) => { actions = a || {}; };
export const clearActions = () => { actions = {}; };
globalThis.verbumSetActions = setActions;

export const SHORTCUTS = () => [
  ['Ctrl K', L('Komut paleti', 'Command palette')],
  ['Ctrl F', L('Sözlükte ara', 'Search the lexicon')],
  ['Ctrl N', L('Yeni not', 'New note')],
  ['Ctrl S', L('Kaydet (bulunduğun ekranda)', 'Save (on the current screen)')],
  ['Ctrl Enter', L('Gönder / cevapla', 'Submit')],
  ['Ctrl J', L('AI panelini aç/kapat', 'Toggle AI panel')],
  ['Ctrl B', L('Kenar çubuğunu daralt/genişlet', 'Collapse/expand sidebar')],
  ['Space', L('Başlat / duraklat (alıştırma, kart)', 'Start / pause (exercise, card)')],
  ['Esc', L('Kapat / geri', 'Close / back')],
  [(state.settings.shortcuts.next || 'n').toUpperCase(), L('Sonraki', 'Next')],
  [(state.settings.shortcuts.repeat || 'r').toUpperCase(), L('Tekrarla / sesli oku', 'Repeat / replay audio')],
  [state.settings.shortcuts.help || '?', L('Bu yardım', 'This help')],
  ['1 – 9', L('Seçenek seç / kart notu', 'Pick option / grade card')],
  ['U', L('Son kart notunu geri al', 'Undo the last card grade')],
  ['/', L('AI’ya soru sor (ekranın bağlamıyla)', 'Ask the AI (with this screen’s context)')],
  ['Alt 1–6', L('AI şeridindeki hazır düğmeyi çalıştır', 'Run a ready action from the AI strip')],
  ['G T', L('Bugün', 'Today')], ['G R', L('Kart tekrarı', 'Card review')], ['G L', L('Sözlük', 'Lexicon')], ['G H', L('Akademi ana sayfası', 'Academy home')],
  ['G P', L('İlerleme', 'Progress')], ['G W', L('Haftalık rapor', 'Weekly report')], ['G M', L('Hatalarımdan test', 'Test from my mistakes')], ['G S', L('Ayarlar', 'Settings')],
];

// Screens that do not register actions still get number keys for visible answer options, N for their
// Next button and Ctrl+Enter for their Check button.
const visible = (n) => n && !n.disabled && n.offsetParent !== null;
function pickOption(k) {
  const groups = [...document.querySelectorAll('#page .options')].filter((g) => visible(g) && !g.querySelector('.option.right, .option.wrong'));
  const btn = groups.length ? [...groups[0].querySelectorAll('.option')].filter(visible)[k - 1] : null;
  if (btn) { btn.click(); return true; }
  return false;
}
const clickFirst = (sel) => { const b = [...document.querySelectorAll(sel)].find(visible); if (b) { b.click(); return true; } return false; };
function academyHome() { const a = state.settings.academy; return ['tr', 'en', 'fr', 'it', 'es'].includes(a) ? `#/la/${a}/home` : a === 'poly' ? '#/poly/home' : a === 'pro' ? '#/pro/phrases' : a === 'ota' ? '#/academy/historical' : '#/academy'; }
function mistakeTest() { const a = state.settings.academy; return ['tr', 'en', 'fr', 'it', 'es'].includes(a) ? `#/la/${a}/mistaketest` : '#/la/en/mistaketest'; }
const GOTO = { t: () => '#/today', r: () => '#/review', l: () => '#/lexicon', h: academyHome, p: () => '#/progress', w: () => '#/progress/report', m: mistakeTest, s: () => '#/settings' };
let gAt = 0;

export function showHelp() {
  if (document.querySelector('.modal .shortcut-table')) return;
  modal(String(html`<div class="row between"><h2 style="margin:0">${L('Klavye kısayolları', 'Keyboard shortcuts')}</h2><button class="icon-btn" data-close aria-label="${L('Kapat', 'Close')}">✕</button></div>
    <table class="shortcut-table" style="margin-top:14px">${SHORTCUTS().map(([k, d]) => html`<tr><td>${k.split(' ').map((x) => html`<kbd>${x}</kbd> `)}</td><td>${d}</td></tr>`)}</table>
    <p class="small muted" style="margin-top:12px">${L('Tek tuşlu kısayolları Ayarlar → Kısayollar bölümünden değiştirebilirsin.', 'Single-key shortcuts can be changed in Settings → Shortcuts.')} <a href="#/settings/shortcuts" data-close>${L('Aç', 'Open')}</a></p>`));
}

export function newNote(prefill = '') {
  const m = modal(String(html`<h2 style="margin:0 0 12px">${L('Yeni not', 'New note')}</h2>
    <input class="input" id="nt" placeholder="${L('Başlık (isteğe bağlı)', 'Title (optional)')}" value="${state.context?.title || ''}">
    <textarea class="input" id="nx" rows="7" style="margin-top:8px" placeholder="${L('Notun…', 'Your note…')}">${prefill}</textarea>
    <div class="row" style="justify-content:space-between;margin-top:12px"><span class="tiny muted">${state.context?.label ? L('Bağlam: ', 'Context: ') + state.context.label : ''}</span><div class="row"><button class="btn" data-close>${L('Vazgeç', 'Cancel')}</button><button class="btn primary" id="ns">${L('Kaydet', 'Save')} <kbd>Ctrl S</kbd></button></div></div>`));
  const save = async () => { const t = $('#nx', m.el).value; if (!t.trim()) { $('#nx', m.el).focus(); return; } await saveNote({ title: $('#nt', m.el).value.trim(), text: t }); m.close(); };
  $('#ns', m.el).onclick = save;
  m.el.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'Enter')) { e.preventDefault(); e.stopPropagation(); save(); } });
  setTimeout(() => $('#nx', m.el).focus(), 30);
}

const typing = (t) => t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

export function initShortcuts() {
  document.addEventListener('keydown', (e) => {
    // Never act while an input method is composing (Turkish/Ottoman/Japanese IMEs, dead keys).
    if (e.isComposing || e.keyCode === 229) return;
    const mod = e.ctrlKey || e.metaKey;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (mod && k === 'k') { e.preventDefault(); paletteOpen() ? closePalette() : openPalette(); return; }
    if (paletteOpen()) return; // the palette handles its own keys
    if (mod && k === 'f') { e.preventDefault(); const q = document.querySelector('#page [data-search]'); if (q) { q.focus(); q.select?.(); } else location.hash = '#/lexicon'; return; }
    if (mod && k === 'n') { e.preventDefault(); newNote(); return; }
    if (mod && k === 'j') { e.preventDefault(); if (aiLocked()) { toast(L('Seviye sınavı sürerken yapay zekâ kapalı.', 'AI is off during the placement test.'), 'info', 1800); return; } toggleAiPanel(); return; }
    if (mod && k === 'b') { e.preventDefault(); setSetting('sidebar.collapsed', !state.settings.sidebar.collapsed); return; }
    if (document.querySelector('.modal-back')) {
      if (k === 'Escape') { e.preventDefault(); const all = document.querySelectorAll('.modal-back'); const b = all[all.length - 1]; const x = b.querySelector('[data-close]'); if (x) x.click(); else b.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
      return;
    }
    if (mod && k === 's') { e.preventDefault(); if (actions.save) actions.save(); else toast(L('Bu ekranda kaydedilecek bir şey yok.', 'Nothing to save on this screen.'), 'info', 1600); return; }
    if (mod && k === 'Enter') { if (actions.submit) { e.preventDefault(); actions.submit(); } else if (clickFirst('#page #chk, #page #check')) e.preventDefault(); return; }
    if (k === 'Escape') {
      if (document.querySelector('.menu')) { document.querySelector('.menu').remove(); return; }
      // Back order: text selection (and its toolbar) → AI panel → page.
      const sel = getSelection(); const bar = document.querySelector('.ai-sel:not([hidden])');
      if (bar || (sel && !sel.isCollapsed && String(sel).trim() && !typing(e.target))) { sel?.removeAllRanges(); if (bar) bar.hidden = true; return; }
      if (aiPanelState().open && !aiPanelState().focus && !typing(e.target)) { toggleAiPanel(); return; }
      if (document.body.classList.contains('nav-open')) { document.getElementById('navBack')?.click(); return; }
      if (aiPanelState().focus) { closeAiFocus(); return; }
      if (typing(e.target)) { e.target.blur(); return; }
      if (actions.back) { actions.back(); return; }
      if (document.body.classList.contains('focus-mode')) { document.body.classList.remove('focus-mode'); return; }
      if (state.route.params[0] != null) history.back();
      return;
    }
    if (e.altKey && !mod && /^Digit[1-6]$/.test(e.code) && !typing(e.target) && !aiLocked()) {
      const chips = [...document.querySelectorAll('#aiStrip .ais-act')].filter(visible);
      const c = chips[Number(e.code.slice(5)) - 1]; if (c) { e.preventDefault(); c.click(); } return;
    }
    if (typing(e.target) || mod || e.altKey) return;
    // A held key must not grade twice, skip two cards or answer two questions.
    if (e.repeat) return;
    if (gAt && Date.now() - gAt < 1500 && GOTO[k]) { e.preventDefault(); gAt = 0; location.hash = GOTO[k](); return; }
    gAt = 0;
    if (k === 'g') { gAt = Date.now(); return; }
    if (k === '/' && aiLocked()) { e.preventDefault(); return; }
    if (k === '/') { e.preventDefault(); const box = document.querySelector('#aisIn'); if (visible(box)) box.focus(); else globalThis.verbumAsk?.(null); return; }
    const sc = state.settings.shortcuts;
    if (e.key === (sc.help || '?')) { e.preventDefault(); showHelp(); return; }
    if (k === ' ' && actions.toggle) { e.preventDefault(); actions.toggle(); return; }
    if (k === (sc.next || 'n') && actions.next) { e.preventDefault(); actions.next(); return; }
    if (k === (sc.next || 'n') && clickFirst('#page #nx, #page #next, #page #nextB')) { e.preventDefault(); return; }
    if (k === (sc.repeat || 'r') && actions.repeat) { e.preventDefault(); actions.repeat(); return; }
    if (/^[1-9]$/.test(k) && actions.pick) { e.preventDefault(); actions.pick(Number(k)); return; }
    if (/^[1-9]$/.test(k) && pickOption(Number(k))) { e.preventDefault(); return; }
    if (k === 'h' && actions.hint) { e.preventDefault(); actions.hint(); return; }
    if (k === 'u' && actions.undo) { e.preventDefault(); actions.undo(); return; }
  });
}
