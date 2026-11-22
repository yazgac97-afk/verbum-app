import { html, $, esc, md, uid } from '../core/util.js';
import { L, state, toast, setContext } from '../core/state.js';
import { db } from '../core/db.js';
import { icon, srcBadge } from './components.js';
import { ai, aiReady } from '../ai/client.js';
import { addCard } from '../srs/srs.js';
import { saveNote } from '../core/notebook.js';
import { setActions } from './shortcuts.js';
import { configureAI } from '../modules/shared.js';

// Three-pane refinement studio (spec §7): Original · Refined (with word-level diff) · Explanation.
// Undo, version history, copy, save, send to notebook, create a practice card.

export const STYLES = [
  ['concise', 'Kısalt', 'Make concise'], ['elegant', 'Zarifleştir', 'Elegant'], ['persuasive', 'İkna edici', 'Persuasive'],
  ['diplomatic', 'Diplomatik', 'Diplomatic'], ['intellectual', 'Entelektüel', 'Intellectual'], ['natural', 'Doğal', 'Natural'], ['assertive', 'Kararlı', 'Assertive'],
];
const EXTRA = [['literary', 'Edebî', 'Literary'], ['restrained', 'Ölçülü', 'Restrained'], ['authoritative', 'Otoriter', 'Authoritative'], ['conversational', 'Sohbet havası', 'Conversational']];

// Word-level diff (LCS over tokens incl. whitespace/punctuation) → [{t:'eq'|'ins'|'del', s}]
export function wordDiff(a, b) {
  const tok = (s) => String(s).match(/\s+|[\p{L}\p{N}’'-]+|[^\s\p{L}\p{N}]/gu) || [];
  const A = tok(a), B = tok(b), n = A.length, m = B.length;
  if (n * m > 4e6) return [{ t: 'del', s: a }, { t: 'ins', s: b }];
  const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out = []; let i = 0, j = 0;
  const push = (t, s) => { const last = out[out.length - 1]; if (last && last.t === t) last.s += s; else out.push({ t, s }); };
  while (i < n && j < m) { if (A[i] === B[j]) { push('eq', A[i]); i++; j++; } else if (dp[i + 1][j] >= dp[i][j + 1]) { push('del', A[i]); i++; } else { push('ins', B[j]); j++; } }
  while (i < n) push('del', A[i++]); while (j < m) push('ins', B[j++]);
  // whitespace-only changes are not worth highlighting
  return out.map((p) => (p.t !== 'eq' && !p.s.trim() ? { t: p.t === 'del' ? 'skip' : 'eq', s: p.t === 'del' ? '' : p.s } : p)).filter((p) => p.t !== 'skip');
}
export const diffHtml = (a, b) => wordDiff(a, b).map((p) => (p.t === 'eq' ? esc(p.s) : p.t === 'ins' ? `<ins>${esc(p.s)}</ins>` : `<del>${esc(p.s)}</del>`)).join('');

export function mountStudio(root, { id = 'studio', title, extraStyles = false, initial = '' } = {}) {
  const styles = extraStyles ? [...STYLES, ...EXTRA] : STYLES;
  let original = initial, versions = [], cur = -1, showDiff = true, pane = 'refined', busy = false, lastStyle = 'concise';
  const KEY = 'studio:' + id;

  const draw = () => {
    const v = versions[cur];
    root.innerHTML = String(html`
      <div class="studio-tabs tabs" role="tablist">${[['original', L('Özgün', 'Original')], ['refined', L('İyileştirilmiş', 'Refined')], ['explain', L('Açıklama', 'Explanation')]].map(([k, t]) => html`<button role="tab" data-pane="${k}" class="${pane === k ? 'on' : ''}" aria-selected="${pane === k}">${t}</button>`)}</div>
      <div class="studio-actions" role="toolbar" aria-label="${L('Dönüşümler', 'Transformations')}">${styles.map(([k, tr, en]) => html`<button class="chip ${v?.style === k ? 'on' : ''}" data-style="${k}" ${busy ? 'disabled' : ''}>${L(tr, en)}</button>`)}
        <button class="chip" data-explain ${!v || busy ? 'disabled' : ''}>${icon('bulb')}${L('Değişiklikleri açıkla', 'Explain changes')}</button></div>
      <div class="studio">
        <section class="${pane === 'original' ? 'on' : ''}"><div class="pane-head"><span class="eyebrow">${L('Özgün', 'Original')}</span><span class="tiny muted" id="cnt"></span></div>
          <textarea class="input" id="orig" aria-label="${L('Özgün metin', 'Original text')}" placeholder="${L('Cümleni ya da paragrafını yaz… (dil korunur)', 'Write your sentence or paragraph… (language is preserved)')}">${original}</textarea></section>
        <section class="${pane === 'refined' ? 'on' : ''}"><div class="pane-head"><span class="eyebrow">${L('İyileştirilmiş', 'Refined')}${v ? ' · ' + L(...(styles.find((s) => s[0] === v.style) || ['', '', '']).slice(1)) : ''}</span>
          <span class="row" style="gap:2px"><button class="icon-btn" id="diffT" title="${L('Farkları göster/gizle', 'Toggle diff')}" aria-pressed="${showDiff}" ${v ? '' : 'disabled'}>${icon('layers')}</button><button class="icon-btn" id="undo" title="${L('Geri al', 'Undo')}" ${cur > 0 ? '' : 'disabled'}>${icon('undo')}</button><button class="icon-btn" id="copy" title="${L('Kopyala', 'Copy')}" ${v ? '' : 'disabled'}>${icon('copy')}</button></span></div>
          <div class="out" id="ref" aria-live="polite">${v ? '' : html`<span class="muted small">${L('Bir dönüşüm seç. Değişiklikler yeşil (eklenen) ve kırmızı (çıkarılan) olarak işaretlenir.', 'Choose a transformation. Changes are marked green (added) and red (removed).')}</span>`}</div>
          ${versions.length ? html`<div class="versions" style="margin-top:12px"><span class="tiny muted" style="align-self:center">${icon('history')}</span>${versions.map((x, i) => html`<button class="chip ${i === cur ? 'on' : ''}" data-ver="${i}" title="${new Date(x.at).toLocaleTimeString()}">v${i + 1} · ${L(...(styles.find((s) => s[0] === x.style) || ['', x.style, x.style]).slice(1))}</button>`)}</div>` : ''}</section>
        <section class="${pane === 'explain' ? 'on' : ''}"><div class="pane-head"><span class="eyebrow">${L('Açıklama', 'Explanation')}</span>${v ? srcBadge('AI') : ''}</div><div class="explain" id="exp">${v?.explain ? '' : html`<span class="muted small">${L('Her dönüşümle birlikte neyin neden değiştiği burada açıklanır.', 'What changed and why appears here with every transformation.')}</span>`}</div></section>
      </div>
      <div class="btn-row" style="margin-top:var(--s-4);flex-wrap:wrap">
        <button class="btn" id="iterate" ${v ? '' : 'disabled'} title="${L('İyileştirilmiş metni yeni özgün metin yap', 'Make the refined text the new original')}">${icon('repeat')}${L('Bunu temel al', 'Build on this')}</button>
        <button class="btn" id="save" ${v ? '' : 'disabled'}>${icon('check')}${L('Kaydet', 'Save')} <kbd class="hide-m">Ctrl S</kbd></button>
        <button class="btn" id="note" ${v ? '' : 'disabled'}>${icon('note')}${L('Deftere gönder', 'Send to notebook')}</button>
        <button class="btn" id="card" ${v ? '' : 'disabled'}>${icon('layers')}${L('Alıştırma kartı oluştur', 'Create practice card')}</button>
      </div>`);
    if (v) { $('#ref', root).innerHTML = showDiff ? diffHtml(v.source, v.text) : esc(v.text); if (v.explain) $('#exp', root).innerHTML = md(v.explain); }
    const ta = $('#orig', root);
    const count = () => { $('#cnt', root).textContent = ta.value.trim() ? ta.value.trim().split(/\s+/).length + ' ' + L('kelime', 'words') : ''; };
    ta.addEventListener('input', () => { original = ta.value; count(); }); count();
    root.querySelectorAll('[data-pane]').forEach((b) => (b.onclick = () => { pane = b.dataset.pane; draw(); }));
    root.querySelectorAll('[data-style]').forEach((b) => (b.onclick = () => run(b.dataset.style)));
    root.querySelector('[data-explain]')?.addEventListener('click', explain);
    root.querySelectorAll('[data-ver]').forEach((b) => (b.onclick = () => { cur = Number(b.dataset.ver); draw(); }));
    $('#diffT', root).onclick = () => { showDiff = !showDiff; draw(); };
    $('#undo', root).onclick = () => { if (cur > 0) { cur--; draw(); toast(L('Önceki sürüme dönüldü.', 'Back to the previous version.'), 'info', 1400); } };
    $('#copy', root).onclick = async () => { try { await navigator.clipboard.writeText(versions[cur].text); toast(L('Kopyalandı.', 'Copied.'), 'ok', 1400); } catch { toast(L('Pano erişimi yok.', 'Clipboard not available.'), 'bad'); } };
    $('#iterate', root).onclick = () => { original = versions[cur].text; pane = 'original'; draw(); };
    $('#save', root).onclick = save;
    $('#note', root).onclick = () => { const x = versions[cur]; saveNote({ title: title || L('Stüdyo', 'Studio'), text: `${L('Özgün', 'Original')}:\n${x.source}\n\n${L('İyileştirilmiş', 'Refined')} (${x.style}):\n${x.text}${x.explain ? '\n\n' + x.explain : ''}`, source: L('Belagat Stüdyosu', 'Eloquence Studio') }); };
    $('#card', root).onclick = async () => { const x = versions[cur]; const st = styles.find((s) => s[0] === x.style); await addCard({ kind: 'custom', ref: 'studio:' + uid('x'), front: `${L(st[1], st[2])}: “${x.source}”`, back: x.text, deck: L('Belagat', 'Eloquence'), extra: { src: 'AI' } }); toast(L('Alıştırma kartı eklendi: özgün cümleyi görüp dönüşümü hatırlayacaksın.', 'Practice card added: you will see the original and recall the transformation.'), 'ok'); document.dispatchEvent(new Event('verbum:cards-changed')); };
    setActions({ submit: () => run(lastStyle), save: () => versions[cur] && save() });
    setContext({ label: title || L('Stüdyo', 'Studio'), text: (original ? 'Original: ' + original : '') + (versions[cur]?.text ? '\nRefined: ' + versions[cur].text : '') });
  };

  async function save() { await db.put('sessions', { id: KEY, kind: 'studio', at: new Date().toISOString(), original, versions: versions.slice(-20) }); toast(L('Stüdyo oturumu kaydedildi.', 'Studio session saved.'), 'ok', 1600); }

  async function run(style) {
    const src = ($('#orig', root)?.value || '').trim();
    if (!src) { toast(L('Önce bir metin yaz.', 'Write some text first.'), 'warn'); $('#orig', root)?.focus(); return; }
    if (!(await aiReady())) { $('#ref', root).innerHTML = String(configureAI()); return; }
    lastStyle = style; busy = true; original = src; pane = 'refined';
    const st = styles.find((s) => s[0] === style);
    const v = { style, source: src, text: '', explain: '', at: Date.now() };
    versions = versions.slice(0, cur + 1); versions.push(v); cur = versions.length - 1; draw();
    const ref = $('#ref', root), exp = $('#exp', root);
    ref.innerHTML = String(html`<span class="spinner"></span>`);
    try {
      const full = await ai({ feature: 'studio', maxTokens: 1400,
        system: 'You are VERBUM\'s Literary Editor and Rhetorician. Preserve the intended meaning exactly; never add claims that were not in the original. Keep the language of the original text. Precision over ornament.',
        prompt: `Rewrite the text to be ${st[2].toLowerCase()} (${style}).\nReturn EXACTLY this format:\n<<<REFINED>>>\n(the rewritten text only)\n<<<WHY>>>\n(a short numbered list of what changed and why: word choice, structure, rhythm, register, devices; then one line on any meaning risk)\n\nText:\n${src}`,
        onText: (t) => { const [a, b] = t.split('<<<WHY>>>'); ref.textContent = a.replace('<<<REFINED>>>', '').trim(); if (b) exp.innerHTML = md(b.trim()); } });
      const [a, b] = full.split('<<<WHY>>>');
      v.text = a.replace('<<<REFINED>>>', '').trim(); v.explain = (b || '').trim();
      if (!v.text) throw new Error(L('Boş yanıt.', 'Empty response.'));
    } catch (e) { versions.pop(); cur = versions.length - 1; busy = false; draw(); $('#ref', root).innerHTML = String(html`<div class="notice bad">${e.message}</div>`); return; }
    busy = false; draw();
  }
  async function explain() {
    const v = versions[cur]; if (!v) return;
    pane = 'explain'; draw();
    const exp = $('#exp', root); exp.innerHTML = String(html`<span class="spinner"></span>`);
    try {
      v.explain = await ai({ feature: 'studio', maxTokens: 900, system: 'You are VERBUM\'s Literary Editor. Teach, do not flatter.', prompt: `Explain, change by change, how the REFINED version differs from the ORIGINAL and why each change works (or where it costs something). Name rhetorical devices precisely. End with one transferable rule.\nORIGINAL: ${v.source}\nREFINED: ${v.text}`, onText: (t) => { exp.innerHTML = md(t); } });
      draw();
    } catch (e) { exp.innerHTML = String(html`<div class="notice bad">${e.message}</div>`); }
  }
  (async () => { const s = await db.get('sessions', KEY); if (s && !initial) { original = s.original || ''; versions = s.versions || []; cur = versions.length - 1; } draw(); })();
}
