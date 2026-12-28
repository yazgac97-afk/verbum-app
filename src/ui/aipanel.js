import { pushLayer, popLayer } from './layers.js';
import { state, setSetting, L, toast } from '../core/state.js';
import { html, $, md, esc, uid } from '../core/util.js';
import { db } from '../core/db.js';
import { icon, modal, srcBadge } from './components.js';
import { ai, aiJSON, aiReady, AIError } from '../ai/client.js';
import { askBooks, listBooks } from '../books/library.js';
import { addCard } from '../srs/srs.js';
import { saveNote } from '../core/notebook.js';
import { actionsFor } from '../ai/assist.js';
import { aiLocked } from '../ai/assist.js';
import { COACH_MODES, coachRules, learnerSnapshot, snapshotText, snapshotLabel, suggestions, renderReply, plainReply, enableInlineAsk, allConversations, convTitle } from '../ai/coach.js';
import { speakText, stopSpeaking, canSpeak, voiceInputSupport, listenOnce, stopListening } from '../core/speech.js';

// Context-aware AI Mentor panel (spec §9). Dock / float / resize / collapse / focus; bottom sheet on
// phones. Knows the current word, lesson, book passage or exercise through state.context.
const MODES = COACH_MODES;

let root = null, history = [], useCtx = true, mode = null, ctl = null;
// The panel's conversation is a saved chat (shared with the Koç page); replyTo quotes an answer or a
// selection the next message is about; snap is the on-device learner state.
let conv = null, replyTo = null, snap = null;
// Voice: `voice` = an active spoken drill { lang } (Voice tutor); readAloud reads ordinary replies aloud.
let voice = null, listening = false;
const LNAME = { tr: ['Türkçe', 'Turkish'], en: ['İngilizce', 'English'], fr: ['Fransızca', 'French'], it: ['İtalyanca', 'Italian'], es: ['İspanyolca', 'Spanish'] };
const SAY = '🗣';
const HKEY = 'panel:history';

export const aiPanelState = () => ({ open: !!root && !root.hidden, focus: !!root?.classList.contains('focus') });
export function closeAiFocus() { if (!root) return; root.classList.remove('focus'); setSetting('aiPanel.mode', 'dock', { silent: true }); applyMode(); }

export async function initAiPanel(el) {
  root = el;
  mode = state.settings.defaultAiMode && MODES.some((m) => m[0] === state.settings.defaultAiMode) ? state.settings.defaultAiMode : 'lexicographer';
  // v0.6 single panel history → a saved conversation (once).
  const legacy = await db.get('sessions', HKEY);
  if (legacy?.history?.length && !legacy.migrated) {
    const c = { id: uid('mc'), kind: 'mentor-conv', mode, title: convTitle(legacy.history), at: legacy.at || new Date().toISOString(), history: legacy.history };
    await db.putAtomic([['sessions', c], ['sessions', { ...legacy, migrated: c.id }]]);
    await db.put('kv', { k: 'panel:conv', v: c.id });
  }
  const cid = (await db.get('kv', 'panel:conv'))?.v;
  conv = cid ? await db.get('sessions', cid) : null;
  history = conv?.history ? conv.history.slice() : [];
  if (conv?.mode && MODES.some((m) => m[0] === conv.mode)) mode = conv.mode;
  draw();
  refreshSnap();
  document.addEventListener('verbum:cards-changed', refreshSnap);
  if (state.settings.aiPanel.open && (window.innerWidth >= 1360 || (canSplit() && state.settings.aiPanel.mode === 'dock'))) openPanel();
  addEventListener('resize', syncSplit);
  document.addEventListener('verbum:context', drawCtx);
}

async function refreshSnap() { try { snap = await learnerSnapshot(); drawCtx(); } catch {} }
/** Load a saved conversation into the panel (or start a new one with null). */
export async function loadConversation(id) {
  conv = id ? await db.get('sessions', id) : null;
  history = conv?.history ? conv.history.slice() : [];
  if (conv?.mode && MODES.some((m) => m[0] === conv.mode)) { mode = conv.mode; const sel = root && $('#apMode', root); if (sel) sel.value = mode; }
  await db.put('kv', { k: 'panel:conv', v: conv?.id || '' });
  replyTo = null; drawQuote(); drawBody();
}
// Chat about a selection or an AI result before any AI output: the panel opens with it quoted; nothing is
// sent until the learner types or picks one of the quick prompts.
globalThis.verbumChat = ({ quote, label } = {}) => {
  if (aiLocked()) { lockedToast(); return; }
  openPanel();
  if (quote) { replyTo = { kind: 'sel', text: String(quote).slice(0, 3000), label: label || '' }; drawQuote(); }
  setTimeout(() => $('#apIn', root)?.focus(), 60);
};
export function toggleAiPanel(prompt) { if (aiPanelState().open && !prompt) closePanel(); else openPanel(prompt); }
let panelLayer = null;
const isSheet = () => matchMedia('(max-width: 599px)').matches || root?.classList.contains('focus');
// Unfolded foldable / tablet: a docked panel sits beside the page (lesson left, AI right) instead of
// covering it. Width range and on/off live in CSS + Appearance → "AI panel beside the page".
const SPLIT_MQ = '(min-width: 680px) and (max-width: 1359px)';
const canSplit = () => state.settings.aiPanel.split !== false && matchMedia(SPLIT_MQ).matches;
export function syncSplit() {
  const on = !!root && !root.hidden && state.settings.aiPanel.mode === 'dock' && !root.classList.contains('focus') && state.settings.aiPanel.split !== false;
  document.body.classList.toggle('ai-split', on);
}
export function openPanel(prompt, opts = {}) {
  if (!root) return;
  if (opts.mode && MODES.some((m) => m[0] === opts.mode)) { mode = opts.mode; const sel = $('#apMode', root); if (sel) sel.value = mode; }
  if (opts.voice && LNAME[opts.voice]) { voice = { lang: opts.voice, state: 'ready' }; drawVoice(); }
  const wasHidden = root.hidden;
  root.hidden = false;
  if (wasHidden && isSheet() && !panelLayer) panelLayer = pushLayer(() => { panelLayer = null; closePanel(true); }, 'ai');
  setSetting('aiPanel.open', true, { silent: true });
  applyMode(); drawCtx(); syncSplit(); document.body.classList.add('ai-panel-open');
  if (!prompt) drawBody();
  if (prompt) send(prompt, opts.label); else setTimeout(() => $('#apIn', root)?.focus(), 50);
}
export function closePanel(fromHistory) {
  if (!root) return; root.hidden = true; root.classList.remove('focus'); setSetting('aiPanel.open', false, { silent: true }); syncSplit(); document.body.classList.remove('ai-panel-open');
  stopSpeaking(); stopListening();
  if (panelLayer && fromHistory !== true) { const l = panelLayer; panelLayer = null; popLayer(l); }
}
const lockedToast = () => toast(L('Seviye sınavı sürerken yapay zekâ kapalı; sonuç seni ölçsün.', 'AI is off during the placement test so the result measures you.'), 'info', 2400);
globalThis.verbumAsk = (prompt, opts) => { if (aiLocked()) { lockedToast(); return; } return openPanel(prompt || undefined, opts || {}); };

function applyMode() {
  const m = state.settings.aiPanel.mode;
  root.classList.toggle('float', m === 'float');
  root.classList.toggle('focus', m === 'focus');
  root.style.width = m === 'dock' ? (state.settings.aiPanel.width || 400) + 'px' : '';
  if (m !== 'float') { root.style.left = ''; root.style.top = ''; root.style.right = ''; }
  $$h('[data-pm]').forEach((b) => b.classList.toggle('on', b.dataset.pm === m));
  syncSplit();
}
const $$h = (s) => Array.from(root.querySelectorAll(s));

function draw() {
  root.innerHTML = String(html`
    <div class="resize" role="separator" tabindex="0" aria-orientation="vertical" aria-label="${L('Panel genişliği (ok tuşlarıyla ayarla)', 'Panel width (use the arrow keys)')}" aria-valuemin="320" aria-valuemax="720" aria-valuenow="${state.settings.aiPanel.width || 400}" title="${L('Genişliği ayarla — sürükle ya da ←/→', 'Resize — drag or ←/→')}"></div>
    <div class="ai-head" id="apHead">
      <span class="title">${L('AI Koç', 'AI Coach')}</span>
      <button class="icon-btn" id="apNew" title="${L('Yeni sohbet', 'New chat')}" aria-label="${L('Yeni sohbet', 'New chat')}">${icon('plus')}</button>
      <button class="icon-btn" id="apHist" title="${L('Sohbet geçmişi', 'Chat history')}" aria-label="${L('Sohbet geçmişi', 'Chat history')}" aria-expanded="false">${icon('history')}</button>
      <button class="icon-btn" id="apFull" title="${L('Tam ekran sohbet (AI Koç sayfası)', 'Full-screen chat (AI Coach page)')}" aria-label="${L('Tam ekran sohbet', 'Full-screen chat')}">${icon('external')}</button>
      <select class="input" id="apMode" aria-label="${L('Mod', 'Mode')}">${MODES.map((m) => html`<option value="${m[0]}" ${m[0] === mode ? 'selected' : ''}>${L(m[1], m[2])}</option>`)}</select>
      <button class="icon-btn" data-pm="dock" title="${L('Sabitle (yan panel)', 'Dock')}" aria-label="${L('Sabitle', 'Dock')}">${icon('dock')}</button>
      <button class="icon-btn" data-pm="float" title="${L('Yüzen pencere', 'Float')}" aria-label="${L('Yüzen pencere', 'Float')}">${icon('float')}</button>
      <button class="icon-btn" data-pm="focus" title="${L('Odak modu', 'Focus mode')}" aria-label="${L('Odak modu', 'Focus mode')}">${icon('expand')}</button>
      <button class="icon-btn" id="apClose" title="${L('Kapat', 'Close')} (Ctrl+J)" aria-label="${L('Kapat', 'Close')}">${icon('x')}</button>
    </div>
    <div class="ai-ctx" id="apCtx"></div>
    <div class="ai-voice" id="apVoice" hidden></div>
    <div class="ap-hist" id="apHistList" hidden></div>
    <div class="ai-body" id="apBody" aria-live="polite"></div>
    <div class="ai-compose">
      <div class="quick" id="apQuick"></div>
      <div class="co-quote-bar" id="apQuote" hidden></div>
      <div class="composer">
        <textarea class="input" id="apIn" rows="1" placeholder="${L('Sor… (Enter gönderir)', 'Ask… (Enter sends)')}" aria-label="${L('Mesaj', 'Message')}"></textarea>
        <button class="btn" id="apMic" hidden aria-label="${L('Sesle sor', 'Speak')}" title="${L('Sesle sor / cevapla', 'Speak your question or answer')}">${icon('mic')}</button>
        <button class="btn primary" id="apSend" aria-label="${L('Gönder', 'Send')}" title="${L('Gönder', 'Send')}">${icon('up')}</button>
        <button class="btn" id="apStop" hidden aria-label="${L('Durdur', 'Stop')}" title="${L('Durdur', 'Stop')}">${icon('stop')}</button>
      </div>
      <div class="row between tiny muted" style="margin-top:6px"><span class="row" style="gap:4px"><button class="btn ghost sm" id="apClear">${icon('trash')}<span>${L('Temizle', 'Clear')}</span></button>
        <button class="btn ghost sm" id="apRead" hidden aria-pressed="${!!state.settings.aiPanel.readAloud}" title="${L('Yanıtları sesli oku', 'Read replies aloud')}">${icon('speaker')}<span>${L('Sesli oku', 'Read aloud')}</span></button></span><a href="#/aisettings">${L('Yapay Zekâ Ayarları', 'AI Settings')}</a></div>
    </div>`);
  $('#apClose', root).onclick = closePanel;
  $('#apNew', root).onclick = () => { ctl?.abort(); loadConversation(null); $('#apIn', root)?.focus(); };
  $('#apFull', root).onclick = () => { const id = conv?.id; location.hash = `#/mentor/${mode}/${id || 'new'}`; if (isSheet()) closePanel(); };
  $('#apHist', root).onclick = async (e) => {
    const box = $('#apHistList', root), btn = e.currentTarget;
    if (!box.hidden) { box.hidden = true; btn.setAttribute('aria-expanded', 'false'); return; }
    const list = (await allConversations()).slice(0, 30);
    box.innerHTML = String(html`<div class="row between" style="padding:4px 6px"><b class="small">${L('Sohbetler', 'Chats')}</b><a class="tiny" href="#/mentor/${mode}/new">${L('Hepsi (tam ekran)', 'All (full screen)')}</a></div>${list.length ? list.map((c) => html`<button class="list-row ap-hrow ${conv?.id === c.id ? 'on' : ''}" data-cid="${c.id}"><span class="grow" style="text-align:left">${c.title}<span class="tiny muted" style="display:block">${L(...(MODES.find((m) => m[0] === c.mode) || ['', c.mode, c.mode]).slice(1, 3))} · ${new Date(c.at).toLocaleDateString()}</span></span></button>`) : html`<p class="small muted" style="padding:6px">${L('Henüz kayıtlı sohbet yok.', 'No saved chats yet.')}</p>`}`);
    box.hidden = false; btn.setAttribute('aria-expanded', 'true');
    box.querySelectorAll('[data-cid]').forEach((b) => (b.onclick = () => { box.hidden = true; btn.setAttribute('aria-expanded', 'false'); loadConversation(b.dataset.cid); }));
  };
  enableInlineAsk($('#apBody', root), { getMsg: (el) => history[Number(el.dataset.i)], onSend: (t, d) => send(t, d), onChat: (q) => { replyTo = { kind: 'answer', text: q }; drawQuote(); $('#apIn', root).focus(); }, context: () => (useCtx ? ctxText() : '') });
  $('#apMode', root).onchange = (e) => { mode = e.target.value; drawCtx(); };
  $$h('[data-pm]').forEach((b) => (b.onclick = () => { setSetting('aiPanel.mode', b.dataset.pm, { silent: true }); applyMode(); }));
  $('#apSend', root).onclick = () => send();
  $('#apStop', root).onclick = () => ctl?.abort();
  $('#apIn', root).addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
  $('#apClear', root).onclick = async () => { if (conv) { await db.del('sessions', conv.id); } conv = null; history = []; await db.put('kv', { k: 'panel:conv', v: '' }); drawBody(); };
  const vin = voiceInputSupport();
  $('#apMic', root).hidden = !vin.ok;
  $('#apMic', root).onclick = () => micInput();
  $('#apRead', root).hidden = !canSpeak();
  $('#apRead', root).onclick = async (e) => { const btn = e.currentTarget, on = !state.settings.aiPanel.readAloud; await setSetting('aiPanel.readAloud', on, { silent: true }); btn.setAttribute('aria-pressed', String(on)); btn.classList.toggle('on', on); if (!on) stopSpeaking(); };
  $('#apRead', root).classList.toggle('on', !!state.settings.aiPanel.readAloud);
  drawVoice();
  // Resize (dock mode)
  $('.resize', root).addEventListener('pointerdown', (e) => {
    if (state.settings.aiPanel.mode !== 'dock') return;
    const x0 = e.clientX, w0 = root.offsetWidth; e.target.setPointerCapture(e.pointerId);
    const mv = (ev) => { root.style.width = Math.min(720, Math.max(320, w0 + (x0 - ev.clientX))) + 'px'; };
    const up = () => { e.target.removeEventListener('pointermove', mv); setSetting('aiPanel.width', root.offsetWidth, { silent: true }); };
    e.target.addEventListener('pointermove', mv); e.target.addEventListener('pointerup', up, { once: true });
  });
  // Keyboard resize: ←/→ by 24 px, Home/End to the limits; the width is remembered.
  $('.resize', root).addEventListener('keydown', (e) => {
    if (state.settings.aiPanel.mode !== 'dock') return;
    const w = root.offsetWidth, nw = e.key === 'ArrowLeft' ? w + 24 : e.key === 'ArrowRight' ? w - 24 : e.key === 'Home' ? 720 : e.key === 'End' ? 320 : null;
    if (nw == null) return; e.preventDefault();
    const v = Math.min(720, Math.max(320, nw)); root.style.width = v + 'px'; e.currentTarget.setAttribute('aria-valuenow', v);
    setSetting('aiPanel.width', v, { silent: true }); syncSplit();
  });
  // Drag (float mode)
  $('#apHead', root).addEventListener('pointerdown', (e) => {
    if (state.settings.aiPanel.mode !== 'float' || e.target.closest('button,select')) return;
    const r = root.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
    const mv = (ev) => { root.style.left = Math.max(0, Math.min(innerWidth - 120, ev.clientX - dx)) + 'px'; root.style.top = Math.max(0, Math.min(innerHeight - 60, ev.clientY - dy)) + 'px'; root.style.right = 'auto'; };
    const up = () => { removeEventListener('pointermove', mv); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up, { once: true });
  });
  drawBody(); drawCtx(); applyMode();
}

// Context pieces the user removed for this screen; cleared when the screen's context changes.
const excluded = new Set();
if (typeof document !== 'undefined') document.addEventListener('verbum:context', () => excluded.clear());
function ctxItems(all = false) {
  const c = state.context || {};
  const items = [];
  if (c.word) items.push(['word', `${L('Kelime', 'Word')}: ${c.word}`]);
  if (c.lesson) items.push(['lesson', `${L('Ders', 'Lesson')}: ${c.lesson}`]);
  if (c.book) items.push(['book', `${L('Kitap', 'Book')}: ${c.book}`]);
  if (c.passage) items.push(['passage', `${L('Seçili pasaj', 'Selected passage')}: “${c.passage.slice(0, 40)}${c.passage.length > 40 ? '…' : ''}”`]);
  if (c.exercise) items.push(['exercise', `${L('Alıştırma', 'Exercise')}: ${c.exercise.slice(0, 50)}`]);
  if (c.text && !c.passage) items.push(['text', `${L('Ekrandaki metin', 'On-screen text')}: “${String(c.text).slice(0, 36)}${String(c.text).length > 36 ? '…' : ''}”`]);
  if (!items.length && c.label) items.push(['screen', `${c.label} · ${L('ekrandaki metin', 'screen text')}`]);
  if (snap && snapshotText(snap)) items.push(['learner', `${L('Öğrenme durumu', 'Learning state')}: ${snapshotLabel(snap)}`]);
  return all ? items : items.filter(([k]) => !excluded.has(k));
}
const LN = { tr: 'Turkish', en: 'English', fr: 'French', it: 'Italian', es: 'Spanish', ota: 'Ottoman Turkish' };
// Visible text of the current screen (without the AI strip) — used only when a screen sets no richer
// context, and only when the user asks something.
function screenText() {
  const v = document.querySelector('#page > *'); if (!v) return '';
  const clone = v.cloneNode(true); clone.querySelectorAll('.ai-strip, script, style, select, button, input, textarea, nav').forEach((n) => n.remove());
  return clone.innerText ? clone.innerText.replace(/\n{3,}/g, '\n\n').trim().slice(0, 3000) : (clone.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 3000);
}
function ctxText() {
  const c = { ...(state.context || {}) };
  for (const k of excluded) { if (k === 'lesson') delete c.lessonText; if (k === 'exercise') delete c.answer; delete c[k]; }
  const parts = [];
  if (c.word) parts.push(`Current word: ${c.word}${c.lang ? ' (' + c.lang + ')' : ''}${c.def ? ' — dictionary definition: ' + c.def : ''}`);
  if (c.lesson) parts.push(`Current lesson: ${c.lesson}${c.lessonText ? '\nLesson content: ' + c.lessonText.slice(0, 1500) : ''}`);
  if (c.book) parts.push(`Book open: ${c.book}`);
  if (c.passage) parts.push(`Selected passage: """${c.passage.slice(0, 2500)}"""`);
  if (c.exercise) parts.push(`Current exercise: ${c.exercise}${c.answer ? ' (correct answer: ' + c.answer + ')' : ''}`);
  if (c.text && !c.passage) parts.push(`On-screen content: """${String(c.text).slice(0, 3000)}"""`);
  if (!c.word && !c.lesson && !c.passage && !c.exercise && !c.text && !c.book && !excluded.has('screen')) { const t = screenText(); if (t) parts.push(`Visible screen text (captured when the user asked): """${t}"""`); }
  const study = [];
  if (c.label) study.unshift(`Screen: ${c.label}`);
  if (c.lang && LN[c.lang]) study.push(`Study language: ${LN[c.lang]}${c.level ? ', learner level ' + c.level : ''}${c.region ? ', regional preference ' + c.region : ''}`);
  if (c.explain) study.push(`Preferred explanation language: ${{ tr: 'Turkish', en: 'English', target: LN[c.lang] || 'the target language', both: 'Turkish with key terms in the target language' }[c.explain] || 'Turkish'}`);
  if (snap && !excluded.has('learner')) { const t = snapshotText(snap); if (t) parts.push(t); }
  return [...study, ...parts].join('\n');
}
function drawQuote() {
  const bar = root && $('#apQuote', root); if (!bar) return;
  bar.hidden = !replyTo;
  if (!replyTo) { bar.innerHTML = ''; return; }
  const t = replyTo.text.replace(/\s+/g, ' ');
  bar.innerHTML = String(html`<div class="row" style="gap:6px;align-items:flex-start"><span class="co-quote grow">${replyTo.kind === 'sel' ? L('Seçim', 'Selection') : L('Yanıta', 'Re')}: “${t.length > 140 ? t.slice(0, 140) + '…' : t}”</span><button class="icon-btn sm" id="apQx" aria-label="${L('Alıntıyı kaldır', 'Remove quote')}">${icon('x')}</button></div>
    ${replyTo.kind === 'sel' ? html`<div class="row" style="gap:4px;flex-wrap:wrap;margin-top:4px">${[[L('Açıkla', 'Explain'), 'Explain this clearly and briefly.'], [L('Çevir', 'Translate'), 'Translate this naturally and note difficult phrases.'], [L('Örnek ver', 'Examples'), 'Give two natural examples that use the key expression here.'], [L('Beni sına', 'Quiz me'), 'Quiz me on this with ONE quiz block, then wait.']].map(([lab, pr]) => html`<button class="chip sm" data-qp="${pr}" data-ql="${lab}">${lab}</button>`)}</div>` : ''}`);
  $('#apQx', root).onclick = () => { replyTo = null; drawQuote(); };
  bar.querySelectorAll('[data-qp]').forEach((b) => (b.onclick = () => send(b.dataset.qp, b.dataset.ql)));
}
function quickActions() { return actionsFor(state.context || {}, state.route || {}).slice(0, 8); }
function drawCtx() {
  if (!root || !$('#apCtx', root)) return; // panel not drawn yet (e.g. while the shell re-renders)
  const items = ctxItems();
  const all = ctxItems(true);
  $('#apCtx', root).innerHTML = String(html`${all.length ? html`<span class="tiny muted" style="align-self:center">${L('Bağlam', 'Context')}</span>${all.map(([k, t]) => { const off = excluded.has(k) || !useCtx; return html`<span class="chip ctx-chip ${off ? 'off' : 'on'}" title="${t}"><span class="ctx-t">${t}</span>${useCtx ? html`<button class="ctx-x" data-cx="${k}" aria-label="${excluded.has(k) ? L('Bağlama geri ekle', 'Add back to context') : L('Bağlamdan çıkar', 'Remove from context')}: ${t}" title="${excluded.has(k) ? L('Geri ekle', 'Add back') : L('Çıkar', 'Remove')}">${excluded.has(k) ? '↺' : '×'}</button>` : ''}</span>`; })}<button class="chip" id="apCtxT" aria-pressed="${useCtx}">${useCtx ? L('bağlamı kullan ✓', 'use context ✓') : L('bağlamı yok say', 'ignore context')}</button>` : html`<span class="tiny muted">${L('Ekranda bağlam yok — genel soru sorabilirsin.', 'No context on screen — ask anything.')}</span>`}`);
  $$h('[data-cx]').forEach((b) => (b.onclick = () => { const k = b.dataset.cx; excluded.has(k) ? excluded.delete(k) : excluded.add(k); drawCtx(); }));
  $('#apCtxT', root) && ($('#apCtxT', root).onclick = () => { useCtx = !useCtx; drawCtx(); });
  const qa = quickActions();
  $('#apQuick', root).innerHTML = String(html`${qa.map((a, i) => html`<button class="chip" data-q="${i}" title="${a.prompt}">${a.label}</button>`)}`);
  $$h('[data-q]').forEach((b) => (b.onclick = () => { const a = qa[Number(b.dataset.q)]; if (a.mode && MODES.some((m) => m[0] === a.mode)) { mode = a.mode; $('#apMode', root).value = mode; } if (a.voice && LNAME[a.voice]) { voice = { lang: a.voice }; drawVoice(); } send(a.prompt, a.label); }));
}

async function drawBody() {
  const body = root && $('#apBody', root);
  if (!body) return;
  if (!(await aiReady())) {
    body.innerHTML = String(html`<div class="empty" style="padding:24px 8px"><h3>${L('Yapay zekâ yapılandırılmadı', 'AI is not configured')}</h3><p>${L('Kendi API anahtarını ekleyince Mentor her ekranda bağlamı bilerek yardım eder. Tüketici aboneliği (Claude Pro, ChatGPT Plus) API erişimi içermez.', 'Add your own API key and the Mentor helps on every screen with full context. Consumer subscriptions (Claude Pro, ChatGPT Plus) do not include API access.')}</p><a class="btn primary" href="#/aisettings">${icon('key')}${L('Yapay Zekâyı Yapılandır', 'Configure AI')}</a></div>`);
    return;
  }
  body.innerHTML = '';
  if (!history.length) {
    const sg = suggestions(snap || (await learnerSnapshot().catch(() => null))).slice(0, 3);
    body.innerHTML = String(html`<div class="co-empty"><div class="small muted">${L('Ekrandaki kelime, ders, pasaj ya da alıştırma otomatik olarak bağlam olur. İstediğini sor; bir cevabın bir kısmını seçip “Burada sor” diyebilirsin.', 'The word, lesson, passage or exercise on screen becomes context automatically. Ask anything; select part of an answer and choose “Ask here”.')}</div>
      ${sg.length ? html`<div class="eyebrow" style="margin-top:10px">${L('Koçun önerisi', 'Coach suggests')}</div><div class="stack" style="gap:6px;margin-top:4px">${sg.map((x, i) => html`<button class="co-sugg" data-sg="${i}">${icon(x.icon)}<span>${x.t}</span></button>`)}</div>` : ''}</div>`);
    body.querySelectorAll('[data-sg]').forEach((b) => (b.onclick = () => { const x = sg[Number(b.dataset.sg)]; if (x.href) { location.hash = x.href; if (isSheet()) closePanel(); } else send(x.prompt, x.t); }));
  }
  history.forEach((h, i) => bubble(h.role, h.display || h.content, h.refs, i));
}
function bubble(role, text, refs, i) {
  const body = $('#apBody', root);
  const d = document.createElement('div');
  d.className = 'msg ' + (role === 'user' ? 'user' : 'ai');
  if (i != null) d.dataset.i = i;
  d.innerHTML = role === 'user' ? `<div class="who">${esc(L('Sen', 'You'))}</div>${md(text)}` : `<div class="who">Verbum ${String(srcBadge('AI'))}</div><div class="ai-out"></div>${refs ? `<details class="tiny muted"><summary>${esc(L('Kaynaklar', 'Sources'))}</summary>${refs}</details>` : ''}
    <div class="msg-actions"><button class="btn ghost sm" data-a="chat" title="${esc(L('Bu yanıt hakkında sohbet et', 'Chat about this answer'))}">${String(icon('chat'))}${esc(L('Sohbet et', 'Chat'))}</button><button class="btn ghost sm" data-a="deep" title="${esc(L('Bu yanıtı ayrıntılandır', 'Expand this answer'))}">${String(icon('layers'))}${esc(L('Derinleştir', 'Go deeper'))}</button><button class="icon-btn sm" data-a="copy" title="${esc(L('Kopyala', 'Copy'))}" aria-label="${esc(L('Kopyala', 'Copy'))}">${String(icon('copy'))}</button><button class="icon-btn sm" data-a="note" title="${esc(L('Deftere kaydet', 'Save to notebook'))}" aria-label="${esc(L('Deftere kaydet', 'Save to notebook'))}">${String(icon('note'))}</button><button class="icon-btn sm" data-a="cards" title="${esc(L('Kart üret', 'Make flashcards'))}" aria-label="${esc(L('Kart üret', 'Make flashcards'))}">${String(icon('layers'))}</button></div>`;
  d.dataset.text = text;
  if (role !== 'user') { const msg = i != null ? history[i] : null; if (msg) msg.onChange = persist; renderReply(d.querySelector('.ai-out'), text, { onSend: (t, l) => send(t, l), msg }); }
  d.querySelectorAll('[data-a]').forEach((b) => (b.onclick = () => msgAction(b.dataset.a, d.dataset.text)));
  body.appendChild(d);
  body.scrollTop = body.scrollHeight;
  return d;
}
async function msgAction(a, raw) {
  const text = plainReply(raw);
  if (a === 'chat') { replyTo = { kind: 'answer', text }; drawQuote(); $('#apIn', root)?.focus(); return; }
  if (a === 'copy') { try { await navigator.clipboard.writeText(text); toast(L('Kopyalandı.', 'Copied.'), 'ok', 1500); } catch { toast(L('Pano erişimi yok.', 'Clipboard not available.'), 'bad'); } }
  if (a === 'note') await saveNote({ text, source: 'AI Mentor' + (state.context?.label ? ' · ' + state.context.label : '') });
  if (a === 'cards') await makeCards(text);
  if (a === 'deep') send('Go deeper on your previous answer: explain the reasoning, add one or two more examples and the common pitfalls. Keep the same language.', L('Derinleştir', 'Go deeper'));
}
export async function makeCards(text) {
  toast(L('Kartlar hazırlanıyor…', 'Preparing flashcards…'), 'info', 1500);
  let list;
  try { list = await aiJSON({ system: 'You create spaced-repetition flashcards.', prompt: `From the text below, create 3-6 concise flashcards that test understanding (not trivia). Use the interface language. JSON array of {"front": question, "back": answer}. Do not add facts that are not in the text.\n\nTEXT:\n${text.slice(0, 5000)}`, maxTokens: 900, feature: 'flashcards' }); }
  catch (e) { toast(e.message, 'bad', 5000); return; }
  if (!Array.isArray(list) || !list.length) { toast(L('Kart üretilemedi.', 'No cards produced.'), 'bad'); return; }
  const m = modal(String(html`<h2 style="margin:0">${L('Önerilen kartlar', 'Suggested flashcards')}</h2><p class="small muted">${L('AI tarafından üretildi — eklemeden önce kontrol et.', 'Generated by AI — check before adding.')}</p>
    <div class="stack" style="margin-top:10px">${list.map((c, i) => html`<label class="list-row" style="cursor:pointer;align-items:flex-start"><input type="checkbox" checked data-i="${i}" style="margin-top:4px"><div class="grow"><div><strong>${c.front}</strong></div><div class="small ink2">${c.back}</div></div></label>`)}</div>
    <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn" data-close>${L('Vazgeç', 'Cancel')}</button><button class="btn primary" id="addSel">${L('Seçilenleri ekle', 'Add selected')}</button></div>`));
  $('#addSel', m.el).onclick = async () => {
    const sel = [...m.el.querySelectorAll('[data-i]:checked')].map((x) => list[Number(x.dataset.i)]);
    for (const c of sel) await addCard({ kind: 'custom', front: String(c.front), back: String(c.back), deck: 'AI Mentor', extra: { src: 'AI' } });
    m.close(); toast(L(`${sel.length} kart eklendi.`, `${sel.length} cards added.`), 'ok');
    document.dispatchEvent(new Event('verbum:cards-changed'));
  };
}
// The panel's chat is saved like any Koç conversation (title from the first question).
const clean = (h) => h.map(({ onChange, ...x }) => x);
async function persist() {
  if (!history.length) return;
  if (!conv) { conv = { id: uid('mc'), kind: 'mentor-conv', mode, title: convTitle(history), at: new Date().toISOString(), history: [] }; await db.put('kv', { k: 'panel:conv', v: conv.id }); }
  conv.history = clean(history.slice(-40)); conv.at = new Date().toISOString(); conv.mode = mode;
  if (!conv.title || conv.title === L('Yeni sohbet', 'New chat')) conv.title = convTitle(history);
  await db.put('sessions', conv);
}

async function send(textOverride, display) {
  const inp = $('#apIn', root);
  const v = (textOverride || inp.value).trim(); if (!v || ctl) return;
  if (aiLocked()) { lockedToast(); return; }
  // The guard is taken before any await, so a fast second Enter cannot start a second request.
  ctl = new AbortController();
  if (!(await aiReady())) { ctl = null; drawBody(); return; }
  $('#apStop', root).hidden = false; $('#apSend', root).hidden = true;
  inp.value = '';
  if (!history.length) $('#apBody', root).innerHTML = '';
  const q = replyTo; replyTo = null; drawQuote();
  const content = q ? `${q.kind === 'sel' ? 'About this selected text' + (q.label ? ' (from ' + q.label + ')' : '') : 'About this part of your earlier answer'}: «${q.text}»\n\n${v}` : v;
  const shown = (display ? '✦ ' + display : v) + (q ? `\n\n_“${q.text.replace(/\s+/g, ' ').slice(0, 160)}${q.text.length > 160 ? '…' : ''}”_` : '');
  bubble('user', shown);
  const d = bubble('ai', '…');
  const out = d.querySelector('.ai-out');
  const m = MODES.find((x) => x[0] === mode);
  const ctx = useCtx ? ctxText() : '';
  const myVoice = voice; if (voice) setVoiceState('thinking');
  try {
    let text, refs = '';
    if (mode === 'scholar') {
      if (!(await listBooks()).length) { out.innerHTML = md(L('Kütüphanende kitap yok. Önce Kütüphane’den kitap ekle.', 'Your library is empty — add a book first.')); return; }
      const r = await askBooks(content + (ctx ? '\n\n' + ctx : ''), { signal: ctl.signal, history: history.slice(-6).map(({ role, content }) => ({ role, content })), onText: (f) => { out.innerHTML = md(f); } });
      text = r.empty ? L('Kitaplarında bu soruya uyan bir pasaj bulamadım.', 'I found no passage in your books for this question.') : r.answer;
      refs = (r.hits || []).map((h, i) => esc(`[${i + 1}] ${h.book?.title || ''}${h.chunk.chapter ? ' · ' + h.chunk.chapter : ''}${h.chunk.page != null ? ' · p. ' + h.chunk.page : ''}`)).join('<br>');
      if (r.verification?.unverified?.length) refs += `<div class="badge warn">${esc(L('Doğrulanamayan alıntı var', 'Unverified quotation present'))}</div>`;
    } else {
      const replyLang = state.settings.lang === 'en' ? 'English' : 'Turkish';
      const system = `You are VERBUM's AI coach (side panel) in ${m[2].toUpperCase()} MODE: ${m[3]}
Reply in ${replyLang} unless the user writes in another language or asks for one; target-language examples stay in their language.
Structure answers with short headings or bullets when useful; be concise (panel width). When you rely on the screen context, say so briefly. Never invent quotations, sources, etymologies or dictionary entries; say when you are unsure.
${voice ? '' : coachRules()}${voice ? `\n\nVOICE DRILL in ${LNAME[voice.lang][1]}: the learner hears your questions through text-to-speech and answers by speech recognition, so answers may contain recognition errors — do not penalise obvious mis-hearings and never grade pronunciation. Ask exactly ONE short question at a time in ${LNAME[voice.lang][1]}, suited to the learner's level and the screen context, on its own line starting with "${SAY} ". Everything else in ${replyLang} and very brief: first a one-line correction or confirmation of the previous answer (if any), then the next "${SAY} " question. If the learner asks to stop, summarise their errors in three bullets.` : ''}${ctx ? '\n\nSCREEN CONTEXT\n' + ctx : ''}`;
      text = await ai({ system, signal: ctl.signal, messages: [...history.slice(-10).map((h) => ({ role: h.role, content: h.content })), { role: 'user', content }], onText: (f) => { renderReply(out, f, { streaming: true }); $('#apBody', root).scrollTop = 1e9; }, feature: 'ai-panel' });
    }
    const aMsg = { role: 'assistant', content: text, refs, onChange: persist };
    renderReply(out, text, { onSend: (t, l) => send(t, l), msg: aMsg });
    if (refs) out.insertAdjacentHTML('afterend', `<details class="tiny muted"><summary>${esc(L('Kaynaklar', 'Sources'))}</summary>${refs}</details>`);
    d.dataset.text = text;
    // A reply that comes back after the drill was ended or restarted is shown but not spoken into the new one.
    if (voice === myVoice) speakReply(text);
    history.push({ role: 'user', content, ...(display || q ? { display: shown } : {}) }, aMsg);
    d.dataset.i = history.length - 1;
    persist();
  } catch (e) {
    if (e instanceof AIError && e.code === 'CANCELLED') { const partial = out.innerText.trim(); out.insertAdjacentHTML('beforeend', `<div class="tiny muted">${esc(L('Durduruldu.', 'Stopped.'))}</div>`); if (partial && partial !== '…') { history.push({ role: 'user', content }, { role: 'assistant', content: partial }); persist(); } return; }
    out.innerHTML = String(html`<div class="notice bad">${e.message}${e instanceof AIError && /INVALID|CREDITS|NOT_CONFIGURED|MODEL/.test(e.code) ? html` <a href="#/aisettings">${L('Yapay Zekâ Ayarları', 'AI Settings')}</a>` : ''}</div>`);
  } finally {
    ctl = null; $('#apStop', root).hidden = true; $('#apSend', root).hidden = false;
  }
}

// ── Voice ──
// The voice tutor walks through visible states: Hazır → Soru okunuyor → Sıra sende → (Dinliyorum) → Metni kontrol et →
// Geri bildirim. Controls: repeat, slower, stop, type, end. By default a transcript waits in the box to be edited
// and sent; “Otomatik gönder” sends it at once. There is no pronunciation score: the AI only sees text.
const VSTATE = () => ({ ready: L('Hazır', 'Ready'), reading: L('Soru okunuyor', 'Reading the question'), turn: L('Sıra sende', 'Your turn'), listening: L('Dinliyorum', 'Listening'), review: L('Metni kontrol et', 'Check the text'), thinking: L('Geri bildirim hazırlanıyor', 'Preparing feedback'), feedback: L('Geri bildirim', 'Feedback') });
function setVoiceState(st) { if (!voice) return; voice.state = st; drawVoice(); }
function drawVoice() {
  const v = root && $('#apVoice', root); if (!v) return;
  v.hidden = !voice;
  if (!voice) { v.innerHTML = ''; return; }
  const name = L(...LNAME[voice.lang]), st = voice.state || 'ready', auto = !!state.settings.voice?.autoSend;
  v.innerHTML = String(html`<div class="row" style="gap:8px;align-items:center;width:100%">${icon('mic')}<span class="grow small"><b>${L('Sesli öğretmen', 'Voice tutor')}</b> · ${name}</span><span class="vstate ${st}" role="status" aria-live="polite">${VSTATE()[st]}</span></div>
    <div class="row vctl" style="gap:4px;flex-wrap:wrap;margin-top:6px"><button class="btn sm" id="apReplay" title="${L('Son soruyu tekrar oku', 'Replay the last question')}">${icon('speaker')}${L('Tekrar', 'Repeat')}</button><button class="btn sm" id="apSlow">${icon('speaker')}${L('Yavaş', 'Slower')}</button><button class="btn sm" id="apVStop">${icon('stop')}${L('Dur', 'Stop')}</button><button class="btn sm" id="apType">${icon('edit')}${L('Yaz', 'Type')}</button>
      <label class="tiny row" style="gap:4px;align-items:center"><input type="checkbox" id="apAuto" ${auto ? 'checked' : ''}>${L('Otomatik gönder', 'Auto-send')}</label><span class="grow"></span><button class="btn sm ghost" id="apVoiceEnd">${L('Bitir', 'End')}</button></div>
    <div class="tiny muted" style="margin-top:4px">${st === 'review' ? L('Konuşman yazıya döküldü: gerekirse düzelt, sonra gönder.', 'Your speech was transcribed: fix it if needed, then send.') : voiceInputSupport().ok ? L('Soruyu dinle, mikrofona basıp cevapla ya da yaz. Telaffuz puanı verilmez.', 'Listen, then tap the mic or type. No pronunciation score is given.') : L('Soruyu dinle, cevabını yaz. Telaffuz puanı verilmez.', 'Listen, then type your answer. No pronunciation score is given.')}</div>`);
  const last = () => [...history].reverse().find((h) => h.role === 'assistant');
  $('#apReplay', v).onclick = () => { const m = last(); if (m) speakReply(m.content, true); };
  $('#apSlow', v).onclick = () => { const m = last(); if (m) speakReply(m.content, true, 0.75); };
  $('#apVStop', v).onclick = () => { stopSpeaking(); stopListening(); setVoiceState('turn'); };
  $('#apType', v).onclick = () => { stopSpeaking(); stopListening(); setVoiceState('turn'); $('#apIn', root)?.focus(); };
  $('#apAuto', v).onchange = (e) => setSetting('voice.autoSend', e.target.checked, { silent: true });
  $('#apVoiceEnd', v).onclick = () => { voice = null; stopSpeaking(); stopListening(); drawVoice(); };
}
// Lines marked with 🗣 are spoken in the drill language; with "Read aloud" on, ordinary replies are read
// in the interface language (Markdown stripped).
function speakReply(text, force = false, rate = 1) {
  if (!canSpeak()) { if (voice) setVoiceState('turn'); return; }
  const vs = state.settings.voice?.byLang || {};
  if (voice) {
    const lines = String(text).split('\n').filter((l) => l.trim().startsWith(SAY)).map((l) => l.replace(SAY, '').replace(/[*_`#>]/g, '').trim()).filter(Boolean);
    if (lines.length) { const my = voice; setVoiceState('reading'); speakText(lines.join(' '), voice.lang, { voice: vs[voice.lang] || '', rate, onEnd: () => { if (voice === my && voice.state === 'reading') setVoiceState('turn'); } }); }
    else setVoiceState('turn');
    return;
  }
  if (!force && !state.settings.aiPanel.readAloud) return;
  const plain = String(text).replace(/```[\s\S]*?```/g, ' ').replace(/[*_`#>|]/g, '').replace(/\[(.*?)\]\(.*?\)/g, '$1').replace(/\s+/g, ' ').trim().slice(0, 1500);
  if (plain) speakText(plain, state.settings.lang === 'en' ? 'en' : 'tr', { voice: vs[state.settings.lang] || '', rate });
}
async function micInput() {
  const b = $('#apMic', root), inp = $('#apIn', root);
  if (listening) { stopListening(); return; }
  stopSpeaking();
  const lang = voice?.lang || (state.settings.lang === 'en' ? 'en' : 'tr');
  listening = true; b.classList.add('rec'); b.setAttribute('aria-pressed', 'true'); if (voice) setVoiceState('listening');
  const ph = inp.placeholder; inp.placeholder = L('Dinliyorum…', 'Listening…');
  const r = await listenOnce(lang);
  listening = false; b.classList.remove('rec'); b.setAttribute('aria-pressed', 'false'); inp.placeholder = ph;
  if (!r.ok) {
    if (r.reason !== 'cancel') toast({ 'no-speech': L('Ses algılanmadı. Tekrar dene.', 'No speech detected. Try again.'), denied: L('Mikrofon izni verilmedi.', 'Microphone permission was not granted.'), 'no-recogniser': L('Bu cihazda konuşma tanıma uygulaması bulunamadı. Klavyenin mikrofonunu kullanabilirsin.', 'No speech-recognition app was found on this device. You can use the keyboard’s microphone.'), timeout: L('Süre doldu.', 'Timed out.') }[r.reason] || L('Ses tanıma çalışmadı.', 'Speech recognition did not work.'), 'warn', 4000);
    if (voice) setVoiceState('turn');
    return;
  }
  if (voice) {
    if (state.settings.voice?.autoSend) { send(r.text); return; }
    inp.value = r.text; setVoiceState('review'); inp.focus(); return;
  }
  inp.value = (inp.value ? inp.value.trim() + ' ' : '') + r.text; inp.focus();
}
