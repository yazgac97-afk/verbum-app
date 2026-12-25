import { html, $, $$, esc, md, uid } from '../core/util.js';
import { L, state, toast, setContext } from '../core/state.js';
import { db } from '../core/db.js';
import { icon, srcBadge } from './components.js';
import { ai, aiReady } from '../ai/client.js';
import { addCard } from '../srs/srs.js';
import { saveNote } from '../core/notebook.js';
import { setActions } from './shortcuts.js';
import { configureAI } from '../modules/shared.js';
import { diagnose, findings } from '../core/textdiag.js';
import { compareFacets } from '../core/invariants.js';

// Three-pane refinement studio (spec §7): Original · Refined (with word-level diff) · Explanation.
// Undo, version history, copy, save, send to notebook, create a practice card.

// Transformation profiles. Each carries a one-line brief so the model and the learner read the
// same definition of the register.
export const STYLES = [
  ['concise', 'Kısalt', 'Concise', 'fewest words, same meaning; remove redundancy and hedges that add nothing'],
  ['elegant', 'Zarif', 'Elegant', 'balanced rhythm and exact diction, without ornament or rare words for their own sake'],
  ['diplomatic', 'Diplomatik', 'Diplomatic', 'tactful, face-saving, firm on substance; no blame language'],
  ['intellectual', 'Entelektüel', 'Intellectual', 'precise concepts and careful qualification, as in a thoughtful essay'],
  ['professional', 'Profesyonel', 'Professional', 'clear business register: direct, courteous, action-oriented'],
  ['assertive', 'Kararlı', 'Assertive', 'confident and direct; active voice; no apologetic softeners'],
  ['literary', 'Edebî', 'Literary', 'imagery and cadence of literary prose, still faithful to the content'],
  ['natural', 'Doğal', 'Natural', 'how a fluent, educated native speaker would actually say it'],
  ['formal', 'Resmî', 'Formal', 'formal written register suitable for official correspondence'],
  ['persuasive', 'İkna edici', 'Persuasive', 'stronger case through structure and emphasis, adding no new claims'],
];
const EXTRA = [['restrained', 'Ölçülü', 'Restrained', 'understated, calm, no superlatives'], ['authoritative', 'Otoriter', 'Authoritative', 'expert voice that signals command of the subject'], ['conversational', 'Sohbet havası', 'Conversational', 'relaxed spoken register']];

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
// Raw diff (whitespace kept) grouped into reviewable changes. Accepting every change gives the refined text,
// rejecting every change gives the original back exactly.
export function hunks(a, b) {
  // Words carry their trailing space, so changes line up by word ("bugün" alone, not "ancak bugün").
  const tok = (s) => String(s).match(/^\s+|[\p{L}\p{N}’'-]+\s*|[^\s\p{L}\p{N}]\s*/gu) || [];
  const A = tok(a), B = tok(b), n = A.length, m = B.length, key = (x) => x.trim();
  if (n * m > 4e6) return [{ h: { del: a, ins: b } }];
  const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = key(A[i]) === key(B[j]) ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out = []; let i = 0, j = 0, h = null;
  const flush = () => { if (h) { out.push(h.del.trim() === h.ins.trim() ? { eq: h.ins, a: h.del } : { h }); h = null; } };
  const ch = (t, x) => { if (!h) h = { del: '', ins: '' }; h[t] += x; };
  while (i < n && j < m) { if (key(A[i]) === key(B[j])) { flush(); out.push({ eq: B[j], a: A[i] }); i++; j++; } else if (dp[i + 1][j] >= dp[i][j + 1]) ch('del', A[i++]); else ch('ins', B[j++]); }
  while (i < n) ch('del', A[i++]); while (j < m) ch('ins', B[j++]);
  flush();
  return out;
};
// Accepting all gives the refined text; rejecting all gives the original back exactly.
export const compose = (parts, dec) => { let k = 0; const none = dec.length && dec.every((d) => d === false); return parts.map((p) => (p.eq != null ? (none ? p.a ?? p.eq : p.eq) : dec[k++] === false ? p.h.del : p.h.ins)).join(''); };
export const diffHtml = (a, b) => wordDiff(a, b).map((p) => (p.t === 'eq' ? esc(p.s) : p.t === 'ins' ? `<ins>${esc(p.s)}</ins>` : `<del>${esc(p.s)}</del>`)).join('');

export function mountStudio(root, { id = 'studio', title, extraStyles = false, initial = '' } = {}) {
  const styles = extraStyles ? [...STYLES, ...EXTRA] : STYLES;
  let original = initial, versions = [], cur = -1, showDiff = true, pane = 'original', busy = false, lastStyle = 'concise', alts = null, savedAt = 0, saveT = null, multi = false, picked = [], decStack = [], eng = null;
  const KEY = 'studio:' + id;
  const styleName = (k) => L(...(styles.find((s) => s[0] === k) || ['', k, k]).slice(1, 3));
  const vName = (v) => (v.styles || [v.style]).map(styleName).join(' + ');
  // The text the learner actually chose: the refined text with any rejected change put back.
  const chosen = (v) => (v ? (v.dec && v.dec.some((d) => d === false) ? compose(hunks(v.source, v.text), v.dec) : v.text) : '');

  const draw = () => {
    const v = versions[cur];
    root.innerHTML = String(html`
      <div class="studio-tabs tabs" role="tablist">${[['original', L('Özgün', 'Original')], ['refined', L('İyileştirilmiş', 'Refined')], ['explain', L('Açıklama', 'Explanation')]].map(([k, t]) => html`<button role="tab" data-pane="${k}" class="${pane === k ? 'on' : ''}" aria-selected="${pane === k}">${t}</button>`)}</div>
      <div class="studio-actions" role="toolbar" aria-label="${L('Dönüşümler', 'Transformations')}">${styles.map(([k, tr, en]) => html`<button class="chip ${(multi ? picked.includes(k) : (v?.styles || [v?.style]).includes(k)) ? 'on' : ''}" data-style="${k}" ${multi ? html`aria-pressed="${picked.includes(k)}"` : ''} ${busy ? 'disabled' : ''}>${L(tr, en)}</button>`)}
        <label class="chip studio-multi" title="${L('Birden çok üslubu birlikte uygula (en çok 3)', 'Apply several styles together (up to 3)')}"><input type="checkbox" id="multi" ${multi ? 'checked' : ''}> ${L('Birleştir', 'Combine')}</label>
        ${multi ? html`<button class="btn primary sm" id="runMulti" ${picked.length && !busy ? '' : 'disabled'}>${icon('spark')}${picked.length ? picked.map(styleName).join(' + ') : L('Üslup seç', 'Pick styles')}</button>` : ''}
        <button class="chip" data-explain ${!v || busy ? 'disabled' : ''}>${icon('bulb')}${L('Değişiklikleri açıkla', 'Explain changes')}</button>
        <button class="chip" data-alts ${busy ? 'disabled' : ''} title="${L('Seçili üslupta üç farklı seçenek', 'Three options in the selected style')}">${icon('layers')}${L('3 seçenek', '3 options')}</button></div>
      <div class="studio">
        <section class="${pane === 'original' ? 'on' : ''}"><div class="pane-head"><span class="eyebrow">${L('Özgün', 'Original')}</span><span class="tiny muted" id="cnt"></span></div>
          <textarea class="input" id="orig" aria-label="${L('Özgün metin', 'Original text')}" placeholder="${L('Cümleni ya da paragrafını yaz… (dil korunur)', 'Write your sentence or paragraph… (language is preserved)')}">${original}</textarea>
          <div class="diag" id="diag" aria-live="polite"></div></section>
        <section class="${pane === 'refined' ? 'on' : ''}"><div class="pane-head"><span class="eyebrow">${L('İyileştirilmiş', 'Refined')}${v ? ' · ' + vName(v) : ''}</span>
          <span class="row" style="gap:2px"><button class="icon-btn" id="diffT" title="${L('Farkları göster/gizle', 'Toggle diff')}" aria-pressed="${showDiff}" ${v ? '' : 'disabled'}>${icon('layers')}</button><button class="icon-btn" id="undo" title="${L('Önceki sürüm', 'Previous version')}" aria-label="${L('Önceki sürüm', 'Previous version')}" ${cur > 0 ? '' : 'disabled'}>${icon('undo')}</button><button class="icon-btn" id="redo" title="${L('Sonraki sürüm', 'Next version')}" aria-label="${L('Sonraki sürüm', 'Next version')}" ${cur < versions.length - 1 ? '' : 'disabled'}>${icon('redo')}</button><button class="icon-btn" id="copy" title="${L('Kopyala', 'Copy')}" ${v ? '' : 'disabled'}>${icon('copy')}</button></span></div>
          ${v?.meaning ? html`<div class="meaning ${v.meaning.ok ? 'ok' : 'warn'}">${icon(v.meaning.ok ? 'check' : 'warn')}<span><strong>${v.meaning.ok ? L('Anlam korunmuş görünüyor', 'Meaning appears preserved') : L('Anlam kaymış olabilir', 'Meaning may have shifted')}</strong>${v.meaning.note ? ' — ' + v.meaning.note : ''} <span class="tiny muted">(${L('AI öz-denetimi; kendin de kontrol et', 'AI self-check; verify yourself')})</span></span></div>` : ''}
          <div class="out" id="ref" aria-live="polite">${v ? '' : html`<span class="muted small">${L('Bir dönüşüm seç. Değişiklikler yeşil (eklenen) ve kırmızı (çıkarılan) olarak işaretlenir.', 'Choose a transformation. Changes are marked green (added) and red (removed).')}</span>`}</div>
          <div id="review"></div><div id="eng"></div>
          <div id="alts">${alts ? html`<div class="alts"><div class="eyebrow">${L('Seçenekler', 'Options')} · ${L(...(styles.find((x) => x[0] === alts.style) || ['', '', '']).slice(1, 3))}</div>${alts.items.map((a, i) => html`<div class="alt"><p class="serif">${a}</p><button class="btn sm" data-pick="${i}">${icon('check')}${L('Bunu kullan', 'Use this')}</button></div>`)}</div>` : ''}</div>
          ${versions.length ? html`<div class="versions" style="margin-top:12px"><span class="tiny muted" style="align-self:center">${icon('history')}</span>${versions.map((x, i) => html`<button class="chip ${i === cur ? 'on' : ''}" data-ver="${i}" title="${new Date(x.at).toLocaleTimeString()}">v${i + 1} · ${vName(x)}</button>`)}</div>` : ''}</section>
        <section class="${pane === 'explain' ? 'on' : ''}"><div class="pane-head"><span class="eyebrow">${L('Açıklama', 'Explanation')}</span>${v ? srcBadge('AI') : ''}</div><div class="explain" id="exp">${v?.explain ? '' : html`<span class="muted small">${L('Her dönüşümle birlikte neyin neden değiştiği burada açıklanır.', 'What changed and why appears here with every transformation.')}</span>`}</div></section>
      </div>
      <div class="btn-row" style="margin-top:var(--s-4);flex-wrap:wrap">
        <button class="btn" id="iterate" ${v ? '' : 'disabled'} title="${L('İyileştirilmiş metni yeni özgün metin yap', 'Make the refined text the new original')}">${icon('repeat')}${L('Bunu temel al', 'Build on this')}</button>
        <button class="btn" id="save" ${v ? '' : 'disabled'}>${icon('check')}${L('Kaydet', 'Save')} <kbd class="hide-m">Ctrl S</kbd></button>
        <button class="btn" id="note" ${v ? '' : 'disabled'}>${icon('note')}${L('Deftere gönder', 'Send to notebook')}</button>
        <button class="btn" id="card" ${v ? '' : 'disabled'}>${icon('layers')}${L('Kalıbı karta çevir', 'Card from this pattern')}</button>
        <button class="btn" id="study" ${v ? '' : 'disabled'} title="${L('Seçtiğin dönüşüm kalıbıyla iki yeni cümle üzerinde çalış', 'Practise the chosen pattern on two new sentences')}">${icon('dumbbell')}${L('Kalıbı çalış', 'Study the pattern')}</button>
        <button class="btn ghost" id="engBtn" ${v ? '' : 'disabled'}>${icon('globe')}${L('İngilizce karşılığıyla karşılaştır', 'Compare with the English equivalent')}</button>
      </div>`);
    if (v) { drawRef(); if (v.explain) $('#exp', root).innerHTML = md(v.explain); }
    const ta = $('#orig', root);
    const count = () => { $('#cnt', root).textContent = ta.value.trim() ? ta.value.trim().split(/\s+/).length + ' ' + L('kelime', 'words') : ''; };
    const diagEl = $('#diag', root);
    const drawDiag = () => {
      const t = ta.value.trim();
      if (t.split(/\s+/).length < 6) { diagEl.innerHTML = ''; return; }
      const f = findings(diagnose(t), L);
      diagEl.innerHTML = String(html`<div class="diag-head"><span class="eyebrow">${L('Teşhis', 'Diagnostics')}</span><span class="tiny muted">${L('kural tabanlı · cihazda · AI değil', 'rule-based · on device · not AI')}</span></div>
        ${f.length ? html`<ul class="diag-list">${f.map((x) => html`<li class="${x.sev}"><span>${x.label}</span><span class="tiny muted">${x.detail.slice(0, 5).join(' · ')}</span></li>`)}</ul>` : html`<div class="tiny muted">${L('Belirgin bir sorun bulunmadı (uzun cümle, tekrar, dolgu, muğlaklık, mutlak ifade).', 'No notable issues (long sentences, repetition, fillers, vagueness, absolutes).')}</div>`}`);
    };
    let dT = null;
    ta.addEventListener('input', () => { original = ta.value; count(); clearTimeout(dT); dT = setTimeout(drawDiag, 250); autosave(); }); count(); drawDiag();
    root.querySelectorAll('[data-pane]').forEach((b) => (b.onclick = () => { pane = b.dataset.pane; draw(); }));
    root.querySelectorAll('[data-style]').forEach((b) => (b.onclick = () => { if (!multi) return run(b.dataset.style); const k = b.dataset.style; picked = picked.includes(k) ? picked.filter((x) => x !== k) : [...picked, k].slice(-3); draw(); }));
    $('#multi', root).onchange = (e) => { multi = e.target.checked; picked = []; draw(); };
    $('#runMulti', root)?.addEventListener('click', () => run(picked.slice()));
    root.querySelector('[data-explain]')?.addEventListener('click', explain);
    root.querySelectorAll('[data-ver]').forEach((b) => (b.onclick = () => { cur = Number(b.dataset.ver); draw(); }));
    $('#diffT', root).onclick = () => { showDiff = !showDiff; draw(); };
    $('#undo', root).onclick = () => { if (cur > 0) { cur--; draw(); toast(L('Önceki sürüme dönüldü.', 'Back to the previous version.'), 'info', 1400); } };
    $('#redo', root).onclick = () => { if (cur < versions.length - 1) { cur++; draw(); } };
    root.querySelector('[data-alts]')?.addEventListener('click', alternatives);
    root.querySelectorAll('[data-pick]').forEach((b) => (b.onclick = () => { const text = alts.items[Number(b.dataset.pick)]; versions = versions.slice(0, cur + 1); versions.push({ style: alts.style, source: alts.source, text, explain: '', at: Date.now(), alt: true }); cur = versions.length - 1; alts = null; draw(); autosave(true); }));
    $('#copy', root).onclick = async () => { try { await navigator.clipboard.writeText(chosen(versions[cur])); toast(L('Kopyalandı.', 'Copied.'), 'ok', 1400); } catch { toast(L('Pano erişimi yok.', 'Clipboard not available.'), 'bad'); } };
    $('#iterate', root).onclick = () => { original = chosen(versions[cur]); pane = 'original'; draw(); };
    $('#save', root).onclick = save;
    $('#note', root).onclick = () => { const x = versions[cur]; saveNote({ title: title || L('Stüdyo', 'Studio'), text: `${L('Özgün', 'Original')}:\n${x.source}\n\n${L('Seçtiğin', 'Chosen')} (${vName(x)}):\n${chosen(x)}${x.explain ? '\n\n' + x.explain : ''}`, source: L('Belagat Stüdyosu', 'Eloquence Studio') }); };
    $('#card', root).onclick = async () => { const x = versions[cur]; await addCard({ kind: 'custom', ref: 'studio:' + uid('x'), front: `${vName(x)}: “${x.source}”`, back: chosen(x), deck: L('Belagat', 'Eloquence'), extra: { src: x.dec?.some((d) => d === false) ? 'AI+user' : 'AI', pattern: vName(x) } }); toast(L('Kalıp kartı eklendi: özgün cümleyi görüp seçtiğin dönüşümü hatırlayacaksın.', 'Pattern card added: you will see the original and recall the transformation you chose.'), 'ok'); document.dispatchEvent(new Event('verbum:cards-changed')); };
    $('#study', root).onclick = () => { const x = versions[cur]; globalThis.verbumAsk?.(`Teach me the rewriting pattern I chose (${(x.styles || [x.style]).join(' + ')}). ORIGINAL: ${x.source}\nMY CHOSEN VERSION: ${chosen(x)}\nName the pattern in one line, then give me TWO new short sentences in the same language to rewrite the same way, one at a time; wait for my answer before giving feedback. Keep numbers, names, dates, negation, conditions and certainty unchanged.`, { mode: 'editor', label: L('Kalıbı çalış', 'Study the pattern') }); };
    $('#engBtn', root).onclick = english;
    setActions({ submit: () => run(multi && picked.length ? picked.slice() : lastStyle), save: () => versions[cur] && save(), undo: undoDecision });
    setContext({ label: title || L('Stüdyo', 'Studio'), text: (original ? 'Original: ' + original : '') + (versions[cur]?.text ? '\nRefined: ' + chosen(versions[cur]) : '') });
  };

  // Refined pane: the chosen text with its changes, then the changes one by one (accept / reject / undo),
  // each with the critical-change flags found on the device.
  function drawRef() {
    const v = versions[cur]; if (!v || !v.text) return;
    const parts = hunks(v.source, v.text), n = parts.filter((p) => p.h).length;
    if (!v.dec || v.dec.length !== n) v.dec = Array(n).fill(true);
    let k = 0;
    $('#ref', root).innerHTML = showDiff ? parts.map((p) => { if (p.eq != null) return esc(p.eq); const i = k++; return v.dec[i] ? `${p.h.del.trim() ? `<del>${esc(p.h.del)}</del>` : ''}<ins data-h="${i}">${esc(p.h.ins)}</ins>` : `<span class="kept" data-h="${i}" title="${esc(L('Özgün hâli korundu', 'Original kept'))}">${esc(p.h.del)}</span>`; }).join('') : esc(chosen(v));
    const flagsOf = (h) => compareFacets(h.del, h.ins);
    const total = compareFacets(v.source, chosen(v));
    const ch = parts.filter((p) => p.h).map((p) => p.h);
    $('#review', root).innerHTML = n ? String(html`<div class="chg-box">
      <div class="row between" style="align-items:center;gap:8px;flex-wrap:wrap"><span class="eyebrow">${L(`Değişiklikler · ${n}`, `Changes · ${n}`)}</span>
        <span class="row" style="gap:6px;flex-wrap:wrap"><button class="btn ghost sm" id="decUndo" ${decStack.length ? '' : 'disabled'} title="${L('Son kabul/ret kararını geri al', 'Undo the last accept/reject')}">${icon('undo')}${L('Son kararı geri al', 'Undo last decision')}</button><button class="btn ghost sm" id="decAll">${icon('check')}${L('Tümünü kabul et', 'Accept all')}</button><button class="btn ghost sm" id="decNone">${icon('refresh')}${L('Özgüne döndür', 'Revert to original')}</button></span></div>
      ${total.length ? html`<div class="notice warn small" style="margin:8px 0">${icon('warn')}<div class="grow"><b>${L('Kritik içerik değişmiş olabilir', 'Critical content may have changed')}</b> <span class="tiny muted">${L('(cihazda kural tabanlı denetim; AI değil)', '(rule-based check on device; not AI)')}</span><ul class="crit">${total.map((f) => html`<li><b>${f.label}</b>: ${f.lost.length ? html`${L('çıkan', 'removed')} <s>${f.lost.join(', ')}</s>` : ''}${f.lost.length && f.added.length ? ' · ' : ''}${f.added.length ? html`${L('giren', 'added')} <u>${f.added.join(', ')}</u>` : ''}${f.note ? html` — ${f.note}` : ''}</li>`)}</ul></div></div>` : html`<p class="tiny ok-t" style="margin:6px 0">${icon('ok')} ${L('Sayı, ad, tarih, olumsuzluk, özne, koşul ve kesinlik korunmuş görünüyor (kural tabanlı denetim).', 'Numbers, names, dates, negation, subject, condition and certainty look preserved (rule-based check).')}</p>`}
      <ol class="chg-list">${ch.map((h, i) => { const fl = flagsOf(h); return html`<li class="chg ${v.dec[i] ? 'acc' : 'rej'} ${fl.length ? 'risk' : ''}" data-i="${i}">
        <div class="chg-txt"><span class="chg-old">${h.del.trim() ? h.del.trim() : html`<i class="muted">${L('(yok)', '(none)')}</i>`}</span> <span aria-hidden="true">→</span> <span class="chg-new">${h.ins.trim() ? h.ins.trim() : html`<i class="muted">${L('(silindi)', '(deleted)')}</i>`}</span></div>
        ${fl.length ? html`<div class="chg-flags">${fl.map((f) => html`<span class="badge warn" title="${f.note || ''}">${icon('warn')}${f.label}${f.note ? ': ' + f.note : ''}</span>`)}</div>` : ''}
        <div class="seg chg-act" role="radiogroup" aria-label="${L('Değişiklik', 'Change')} ${i + 1}"><button data-dec="1" class="${v.dec[i] ? 'on' : ''}" role="radio" aria-checked="${!!v.dec[i]}">${icon('check')}${L('Kabul', 'Accept')}</button><button data-dec="0" class="${v.dec[i] ? '' : 'on'}" role="radio" aria-checked="${!v.dec[i]}">${icon('x')}${L('Reddet', 'Reject')}</button></div></li>`; })}</ol></div>`) : '';
    const decide = (next) => { decStack.push({ ver: cur, dec: v.dec.slice() }); v.dec = next; drawRef(); autosave(true); setContext({ ...(state.context || {}), text: 'Original: ' + v.source + '\nRefined: ' + chosen(v) }); };
    $$('.chg [data-dec]', root).forEach((b) => (b.onclick = () => { const i = Number(b.closest('.chg').dataset.i), want = b.dataset.dec === '1'; if (v.dec[i] === want) return; const d = v.dec.slice(); d[i] = want; decide(d); }));
    $('#decAll', root)?.addEventListener('click', () => decide(v.dec.map(() => true)));
    $('#decNone', root)?.addEventListener('click', () => decide(v.dec.map(() => false)));
    $('#decUndo', root)?.addEventListener('click', undoDecision);
    $$('#ref [data-h]', root).forEach((x) => (x.onclick = () => $(`.chg[data-i="${x.dataset.h}"]`, root)?.scrollIntoView({ block: 'nearest' })));
  }
  function undoDecision() {
    const last = decStack.pop(); if (!last) return;
    cur = last.ver; versions[cur].dec = last.dec; draw(); autosave(true);
    toast(L('Son karar geri alındı.', 'Last decision undone.'), 'info', 1200);
  }
  // English equivalent of the original and of the chosen version, with the same invariants, to compare register.
  async function english() {
    const v = versions[cur]; if (!v) return;
    const box = $('#eng', root);
    if (!(await aiReady())) { box.innerHTML = String(configureAI()); return; }
    box.innerHTML = String(html`<div class="eng-box"><span class="spinner"></span></div>`);
    try {
      const out = await ai({ feature: 'studio', maxTokens: 500, system: 'You are a precise bilingual editor. Translate faithfully; keep numbers, names, dates, negation, conditions and the exact degree of certainty or commitment (e.g. "we can consider" ≠ "we will consider").',
        prompt: `Give the natural English equivalent of each text, matching its register. Return EXACTLY:\n<<<A>>>\n(English of ORIGINAL)\n<<<B>>>\n(English of CHOSEN)\n<<<NOTE>>>\n(one sentence: how the register differs)\n\nORIGINAL: ${v.source}\nCHOSEN: ${chosen(v)}` });
      const [, a = '', rest = ''] = out.split(/<<<A>>>|<<<B>>>/); const [b, note = ''] = rest.split('<<<NOTE>>>');
      const fa = compareFacets(a.trim(), b.trim());
      box.innerHTML = String(html`<div class="eng-box"><div class="eyebrow">${L('İngilizce karşılık', 'English equivalent')} ${srcBadge('AI')}</div>
        <div class="grid g2" style="gap:10px"><div><div class="tiny muted">${L('Özgün', 'Original')}</div><p lang="en" class="serif">${a.trim()}</p></div><div><div class="tiny muted">${L('Seçtiğin', 'Chosen')}</div><p lang="en" class="serif">${(b || '').trim()}</p></div></div>
        ${note.trim() ? html`<p class="small">${note.trim()}</p>` : ''}${fa.length ? html`<p class="tiny warn-t">${icon('warn')} ${L('İngilizce karşılıklarda da fark var', 'The English versions also differ in')}: ${fa.map((f) => f.label).join(', ')}</p>` : ''}</div>`);
    } catch (e) { box.innerHTML = String(html`<div class="notice bad">${e.message}</div>`); }
  }

  async function persist() { await db.put('sessions', { id: KEY, kind: 'studio', at: new Date().toISOString(), original, versions: versions.slice(-20) }); savedAt = Date.now(); }
  // Autosave: the session is written shortly after every edit and immediately after each result.
  function autosave(now) { clearTimeout(saveT); saveT = setTimeout(() => persist().catch(() => {}), now ? 0 : 1200); }
  async function save() { await persist(); toast(L('Stüdyo oturumu kaydedildi.', 'Studio session saved.'), 'ok', 1600); }

  async function run(styleArg) {
    const list = Array.isArray(styleArg) ? styleArg : [styleArg], style = list[0];
    const src = ($('#orig', root)?.value || '').trim();
    if (!src) { toast(L('Önce bir metin yaz.', 'Write some text first.'), 'warn'); $('#orig', root)?.focus(); return; }
    if (!(await aiReady())) { $('#ref', root).innerHTML = String(configureAI()); return; }
    lastStyle = style; busy = true; original = src; pane = 'refined';
    const briefs = list.map((k) => { const st = styles.find((s) => s[0] === k); return `"${k}" (${st[3]})`; }).join(' AND ');
    const v = { style, styles: list, source: src, text: '', explain: '', at: Date.now() };
    versions = versions.slice(0, cur + 1); versions.push(v); cur = versions.length - 1; draw();
    const ref = $('#ref', root), exp = $('#exp', root);
    ref.innerHTML = String(html`<span class="spinner"></span>`);
    try {
      const full = await ai({ feature: 'studio', maxTokens: 1400,
        system: 'You are VERBUM\'s Literary Editor and Rhetorician. Preserve the intended meaning exactly; never add claims that were not in the original. Keep the language of the original text. Precision over ornament. Never change numbers, names, dates or time limits, negation, the subject, conditions, or the degree of certainty/commitment (a possibility such as "we can consider" must not become a promise such as "we will consider"; a refusal limited to "today" must not become an open-ended refusal).',
        prompt: `Rewrite the text applying ${list.length > 1 ? 'ALL of these profiles together' : 'the profile'}: ${briefs}.\nReturn EXACTLY this format:\n<<<REFINED>>>\n(the rewritten text only)\n<<<WHY>>>\n(a short numbered list of what changed and why: word choice, structure, rhythm, register, devices)\n<<<MEANING>>>\n(first word PRESERVED or SHIFTED, then one short sentence naming any nuance, claim or emphasis that changed)\n\nText:\n${src}`,
        onText: (t) => { const [a, b] = t.split('<<<WHY>>>'); ref.textContent = a.replace('<<<REFINED>>>', '').trim(); if (b) exp.innerHTML = md(b.split('<<<MEANING>>>')[0].trim()); } });
      const [a, rest = ''] = full.split('<<<WHY>>>');
      const [b, m = ''] = rest.split('<<<MEANING>>>');
      v.text = a.replace('<<<REFINED>>>', '').trim(); v.explain = (b || '').trim();
      const mm = m.trim();
      if (mm) v.meaning = { ok: !/^\W*shift/i.test(mm), note: mm.replace(/^\W*(PRESERVED|SHIFTED)\W*/i, '').trim() };
      if (!v.text) throw new Error(L('Boş yanıt.', 'Empty response.'));
    } catch (e) { versions.pop(); cur = versions.length - 1; busy = false; draw(); $('#ref', root).innerHTML = String(html`<div class="notice bad">${e.message}</div>`); return; }
    busy = false; alts = null; draw(); autosave(true);
  }
  async function alternatives() {
    const src = ($('#orig', root)?.value || '').trim();
    if (!src) { toast(L('Önce bir metin yaz.', 'Write some text first.'), 'warn'); return; }
    if (!(await aiReady())) { pane = 'refined'; draw(); $('#ref', root).innerHTML = String(configureAI()); return; }
    const style = versions[cur]?.style || lastStyle, st = styles.find((x) => x[0] === style);
    busy = true; pane = 'refined'; alts = null; draw();
    const box = $('#alts', root); box.innerHTML = String(html`<span class="spinner"></span>`);
    try {
      const full = await ai({ feature: 'studio', maxTokens: 1400, system: 'You are VERBUM\'s Literary Editor. Preserve the meaning exactly and keep the language of the original.',
        prompt: `Write three clearly different rewrites of the text in the "${style}" profile (${st[3]}). Vary structure, not just synonyms. Return EXACTLY:\n<<<1>>>\n...\n<<<2>>>\n...\n<<<3>>>\n...\n\nText:\n${src}` });
      const items = full.split(/<<<\d>>>/).map((x) => x.trim()).filter(Boolean).slice(0, 3);
      if (!items.length) throw new Error(L('Yanıt beklenen biçimde değil.', 'The response was not in the expected format.'));
      alts = { style, source: src, items };
    } catch (e) { busy = false; draw(); $('#alts', root).innerHTML = String(html`<div class="notice bad">${e.message}</div>`); return; }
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
