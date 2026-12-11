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

// Context-aware AI Mentor panel (spec §9). Dock / float / resize / collapse / focus; bottom sheet on
// phones. Knows the current word, lesson, book passage or exercise through state.context.
const MODES = [
  ['general', 'Genel sohbet', 'General chat', 'A helpful, knowledgeable assistant. The user may ask about the screen or about anything else; use the screen context only when it is relevant to the question.'],
  ['tutor', 'Dil öğretmeni', 'Language tutor', 'A patient language teacher for a Turkish-speaking adult: explanations in the reply language, examples in the target language with translations, brief corrections of the learner\'s mistakes, adapted to the learner\'s level. In interactive drills ask one question at a time and wait.'],
  ['lexicographer', 'Sözlükçü', 'Lexicographer', 'Detailed dictionary-style analysis of words: senses, register, collocations, near-synonyms, common mistakes.'],
  ['etymologist', 'Etimolog', 'Etymologist', 'Historical origin and development of words. Never invent; give confidence levels and say what should be checked in a dictionary.'],
  ['rhetorician', 'Retorikçi', 'Rhetorician', 'Persuasive and stylistic analysis of language; names devices precisely.'],
  ['socratic', 'Sokratik', 'Socratic', 'Teach only through guided questions; hints, not answers, until the learner reaches the insight.'],
  ['editor', 'Editör', 'Editor', 'Improve written expression while keeping the author\'s voice; explain every change.'],
  ['persuasion', 'İkna koçu', 'Persuasion coach', 'Ethical influence strategies with evidence levels; flags manipulation.'],
  ['scholar', 'Kitap uzmanı', 'Book scholar', 'Answers from the user\'s uploaded books with citations.'],
];

let root = null, history = [], useCtx = true, mode = null, ctl = null;
const HKEY = 'panel:history';

export const aiPanelState = () => ({ open: !!root && !root.hidden, focus: !!root?.classList.contains('focus') });
export function closeAiFocus() { if (!root) return; root.classList.remove('focus'); setSetting('aiPanel.mode', 'dock', { silent: true }); applyMode(); }

export async function initAiPanel(el) {
  root = el;
  mode = state.settings.defaultAiMode && MODES.some((m) => m[0] === state.settings.defaultAiMode) ? state.settings.defaultAiMode : 'lexicographer';
  history = (await db.get('sessions', HKEY))?.history || [];
  draw();
  if (state.settings.aiPanel.open && window.innerWidth >= 1360) openPanel();
  document.addEventListener('verbum:context', drawCtx);
}

export function toggleAiPanel(prompt) { if (aiPanelState().open && !prompt) closePanel(); else openPanel(prompt); }
let panelLayer = null;
const isSheet = () => matchMedia('(max-width: 599px)').matches || root?.classList.contains('focus');
export function openPanel(prompt, opts = {}) {
  if (!root) return;
  if (opts.mode && MODES.some((m) => m[0] === opts.mode)) { mode = opts.mode; const sel = $('#apMode', root); if (sel) sel.value = mode; }
  const wasHidden = root.hidden;
  root.hidden = false;
  if (wasHidden && isSheet() && !panelLayer) panelLayer = pushLayer(() => { panelLayer = null; closePanel(true); }, 'ai');
  setSetting('aiPanel.open', true, { silent: true });
  applyMode(); drawCtx();
  if (!prompt) drawBody();
  if (prompt) send(prompt, opts.label); else setTimeout(() => $('#apIn', root)?.focus(), 50);
}
export function closePanel(fromHistory) {
  if (!root) return; root.hidden = true; root.classList.remove('focus'); setSetting('aiPanel.open', false, { silent: true });
  if (panelLayer && fromHistory !== true) { const l = panelLayer; panelLayer = null; popLayer(l); }
}
globalThis.verbumAsk = (prompt, opts) => openPanel(prompt || undefined, opts || {});

function applyMode() {
  const m = state.settings.aiPanel.mode;
  root.classList.toggle('float', m === 'float');
  root.classList.toggle('focus', m === 'focus');
  root.style.width = m === 'dock' ? (state.settings.aiPanel.width || 400) + 'px' : '';
  if (m !== 'float') { root.style.left = ''; root.style.top = ''; root.style.right = ''; }
  $$h('[data-pm]').forEach((b) => b.classList.toggle('on', b.dataset.pm === m));
}
const $$h = (s) => Array.from(root.querySelectorAll(s));

function draw() {
  root.innerHTML = String(html`
    <div class="resize" title="${L('Genişliği ayarla', 'Resize')}"></div>
    <div class="ai-head" id="apHead">
      <span class="title">${L('AI Mentor', 'AI Mentor')}</span>
      <select class="input" id="apMode" aria-label="${L('Mod', 'Mode')}">${MODES.map((m) => html`<option value="${m[0]}" ${m[0] === mode ? 'selected' : ''}>${L(m[1], m[2])}</option>`)}</select>
      <button class="icon-btn" data-pm="dock" title="${L('Sabitle (yan panel)', 'Dock')}" aria-label="${L('Sabitle', 'Dock')}">${icon('dock')}</button>
      <button class="icon-btn" data-pm="float" title="${L('Yüzen pencere', 'Float')}" aria-label="${L('Yüzen pencere', 'Float')}">${icon('float')}</button>
      <button class="icon-btn" data-pm="focus" title="${L('Odak modu', 'Focus mode')}" aria-label="${L('Odak modu', 'Focus mode')}">${icon('expand')}</button>
      <button class="icon-btn" id="apClose" title="${L('Kapat', 'Close')} (Ctrl+J)" aria-label="${L('Kapat', 'Close')}">${icon('x')}</button>
    </div>
    <div class="ai-ctx" id="apCtx"></div>
    <div class="ai-body" id="apBody" aria-live="polite"></div>
    <div class="ai-compose">
      <div class="quick" id="apQuick"></div>
      <div class="composer">
        <textarea class="input" id="apIn" rows="1" placeholder="${L('Sor… (Enter gönderir)', 'Ask… (Enter sends)')}" aria-label="${L('Mesaj', 'Message')}"></textarea>
        <button class="btn primary" id="apSend" aria-label="${L('Gönder', 'Send')}" title="${L('Gönder', 'Send')}">${icon('up')}</button>
        <button class="btn" id="apStop" hidden aria-label="${L('Durdur', 'Stop')}" title="${L('Durdur', 'Stop')}">${icon('stop')}</button>
      </div>
      <div class="row between tiny muted" style="margin-top:6px"><button class="btn ghost sm" id="apClear">${icon('trash')}<span>${L('Temizle', 'Clear')}</span></button><a href="#/aisettings">${L('Yapay Zekâ Ayarları', 'AI Settings')}</a></div>
    </div>`);
  $('#apClose', root).onclick = closePanel;
  $('#apMode', root).onchange = (e) => { mode = e.target.value; drawCtx(); };
  $$h('[data-pm]').forEach((b) => (b.onclick = () => { setSetting('aiPanel.mode', b.dataset.pm, { silent: true }); applyMode(); }));
  $('#apSend', root).onclick = () => send();
  $('#apStop', root).onclick = () => ctl?.abort();
  $('#apIn', root).addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
  $('#apClear', root).onclick = async () => { history = []; await persist(); drawBody(); };
  // Resize (dock mode)
  $('.resize', root).addEventListener('pointerdown', (e) => {
    if (state.settings.aiPanel.mode !== 'dock') return;
    const x0 = e.clientX, w0 = root.offsetWidth; e.target.setPointerCapture(e.pointerId);
    const mv = (ev) => { root.style.width = Math.min(720, Math.max(320, w0 + (x0 - ev.clientX))) + 'px'; };
    const up = () => { e.target.removeEventListener('pointermove', mv); setSetting('aiPanel.width', root.offsetWidth, { silent: true }); };
    e.target.addEventListener('pointermove', mv); e.target.addEventListener('pointerup', up, { once: true });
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
  return [...study, ...parts].join('\n');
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
  $$h('[data-q]').forEach((b) => (b.onclick = () => { const a = qa[Number(b.dataset.q)]; if (a.mode && MODES.some((m) => m[0] === a.mode)) { mode = a.mode; $('#apMode', root).value = mode; } send(a.prompt, a.label); }));
}

async function drawBody() {
  const body = root && $('#apBody', root);
  if (!body) return;
  if (!(await aiReady())) {
    body.innerHTML = String(html`<div class="empty" style="padding:24px 8px"><h3>${L('Yapay zekâ yapılandırılmadı', 'AI is not configured')}</h3><p>${L('Kendi API anahtarını ekleyince Mentor her ekranda bağlamı bilerek yardım eder. Tüketici aboneliği (Claude Pro, ChatGPT Plus) API erişimi içermez.', 'Add your own API key and the Mentor helps on every screen with full context. Consumer subscriptions (Claude Pro, ChatGPT Plus) do not include API access.')}</p><a class="btn primary" href="#/aisettings">${icon('key')}${L('Yapay Zekâyı Yapılandır', 'Configure AI')}</a></div>`);
    return;
  }
  body.innerHTML = '';
  if (!history.length) body.innerHTML = String(html`<div class="small muted">${L('Bulunduğun ekrandaki kelime, ders, pasaj ya da alıştırma otomatik olarak bağlam olur. Aşağıdaki hazır eylemleri dene.', 'The word, lesson, passage or exercise on screen becomes context automatically. Try the quick actions below.')}</div>`);
  history.forEach((h) => bubble(h.role, h.display || h.content, h.refs));
}
function bubble(role, text, refs) {
  const body = $('#apBody', root);
  const d = document.createElement('div');
  d.className = 'msg ' + (role === 'user' ? 'user' : 'ai');
  d.innerHTML = role === 'user' ? `<div class="who">${esc(L('Sen', 'You'))}</div>${md(text)}` : `<div class="who">Verbum ${String(srcBadge('AI'))}</div><div class="ai-out">${md(text)}</div>${refs ? `<details class="tiny muted"><summary>${esc(L('Kaynaklar', 'Sources'))}</summary>${refs}</details>` : ''}
    <div class="msg-actions"><button class="icon-btn sm" data-a="copy" title="${esc(L('Kopyala', 'Copy'))}" aria-label="${esc(L('Kopyala', 'Copy'))}">${String(icon('copy'))}</button><button class="icon-btn sm" data-a="note" title="${esc(L('Deftere kaydet', 'Save to notebook'))}" aria-label="${esc(L('Deftere kaydet', 'Save to notebook'))}">${String(icon('note'))}</button><button class="icon-btn sm" data-a="cards" title="${esc(L('Kart üret', 'Make flashcards'))}" aria-label="${esc(L('Kart üret', 'Make flashcards'))}">${String(icon('layers'))}</button></div>`;
  d.dataset.text = text;
  d.querySelectorAll('[data-a]').forEach((b) => (b.onclick = () => msgAction(b.dataset.a, d.dataset.text)));
  body.appendChild(d);
  body.scrollTop = body.scrollHeight;
  return d;
}
async function msgAction(a, text) {
  if (a === 'copy') { try { await navigator.clipboard.writeText(text); toast(L('Kopyalandı.', 'Copied.'), 'ok', 1500); } catch { toast(L('Pano erişimi yok.', 'Clipboard not available.'), 'bad'); } }
  if (a === 'note') await saveNote({ text, source: 'AI Mentor' + (state.context?.label ? ' · ' + state.context.label : '') });
  if (a === 'cards') await makeCards(text);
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
const persist = () => db.put('sessions', { id: HKEY, kind: 'panel', at: new Date().toISOString(), history: history.slice(-30) });

async function send(textOverride, display) {
  const inp = $('#apIn', root);
  const v = (textOverride || inp.value).trim(); if (!v || ctl) return;
  if (!(await aiReady())) { drawBody(); return; }
  ctl = new AbortController(); $('#apStop', root).hidden = false; $('#apSend', root).hidden = true;
  inp.value = '';
  if (!history.length) $('#apBody', root).innerHTML = '';
  bubble('user', display ? '✦ ' + display : v);
  const d = bubble('ai', '…');
  const out = d.querySelector('.ai-out');
  const m = MODES.find((x) => x[0] === mode);
  const ctx = useCtx ? ctxText() : '';
  try {
    let text, refs = '';
    if (mode === 'scholar') {
      if (!(await listBooks()).length) { out.innerHTML = md(L('Kütüphanende kitap yok. Önce Kütüphane’den kitap ekle.', 'Your library is empty — add a book first.')); return; }
      const r = await askBooks(v + (ctx ? '\n\n' + ctx : ''), { signal: ctl.signal, history: history.slice(-6), onText: (f) => { out.innerHTML = md(f); } });
      text = r.empty ? L('Kitaplarında bu soruya uyan bir pasaj bulamadım.', 'I found no passage in your books for this question.') : r.answer;
      refs = (r.hits || []).map((h, i) => esc(`[${i + 1}] ${h.book?.title || ''}${h.chunk.chapter ? ' · ' + h.chunk.chapter : ''}${h.chunk.page != null ? ' · p. ' + h.chunk.page : ''}`)).join('<br>');
      if (r.verification?.unverified?.length) refs += `<div class="badge warn">${esc(L('Doğrulanamayan alıntı var', 'Unverified quotation present'))}</div>`;
    } else {
      const replyLang = state.settings.lang === 'en' ? 'English' : 'Turkish';
      const system = `You are VERBUM's AI Mentor (side panel) in ${m[2].toUpperCase()} MODE: ${m[3]}
Reply in ${replyLang} unless the user writes in another language or asks for one; target-language examples stay in their language.
Structure answers with short headings or bullets when useful; be concise (panel width). When you rely on the screen context, say so briefly. Never invent quotations, sources, etymologies or dictionary entries; say when you are unsure.${ctx ? '\n\nSCREEN CONTEXT\n' + ctx : ''}`;
      text = await ai({ system, signal: ctl.signal, messages: [...history.slice(-10).map((h) => ({ role: h.role, content: h.content })), { role: 'user', content: v }], onText: (f) => { out.innerHTML = md(f); $('#apBody', root).scrollTop = 1e9; }, feature: 'ai-panel' });
    }
    out.innerHTML = md(text);
    if (refs) out.insertAdjacentHTML('afterend', `<details class="tiny muted"><summary>${esc(L('Kaynaklar', 'Sources'))}</summary>${refs}</details>`);
    d.dataset.text = text;
    history.push({ role: 'user', content: v, ...(display ? { display: '✦ ' + display } : {}) }, { role: 'assistant', content: text, refs });
    persist();
  } catch (e) {
    if (e instanceof AIError && e.code === 'CANCELLED') { const partial = out.innerText.trim(); out.insertAdjacentHTML('beforeend', `<div class="tiny muted">${esc(L('Durduruldu.', 'Stopped.'))}</div>`); if (partial && partial !== '…') { history.push({ role: 'user', content: v }, { role: 'assistant', content: partial }); persist(); } return; }
    out.innerHTML = String(html`<div class="notice bad">${e.message}${e instanceof AIError && /INVALID|CREDITS|NOT_CONFIGURED|MODEL/.test(e.code) ? html` <a href="#/aisettings">${L('Yapay Zekâ Ayarları', 'AI Settings')}</a>` : ''}</div>`);
  } finally {
    ctl = null; $('#apStop', root).hidden = true; $('#apSend', root).hidden = false;
  }
}
