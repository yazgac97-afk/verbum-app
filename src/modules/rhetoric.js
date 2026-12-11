import { html, raw, $ } from '../core/util.js';
import { L, setContext } from '../core/state.js';
import { icon, srcBadge } from '../ui/components.js';
import { CLASSICAL, DEVICES, TRANSFORMS } from '../data/curriculum.js';
import { runAI, configureAI } from './shared.js';
import { aiJSON, aiReady } from '../ai/client.js';
import { db } from '../core/db.js';
import { diagnose, findings } from '../core/textdiag.js';
import { esc } from '../core/util.js';
import { addCard } from '../srs/srs.js';
import { toast } from '../core/state.js';
import { mountStudio } from '../ui/studio.js';

// 05 · RHETORIC ACADEMY — classical canon, devices, transformation engine, argument architect.
export async function render(el, params) {
  if (params[0] === 'device') return device(el, params[1]);
  if (params[0] === 'engine') return engine(el);
  if (params[0] === 'argument') return argument(el);
  if (params[0] === 'analyze') return analyze(el);
  el.innerHTML = String(html`
    <div class="hero"><h1>${L('Retorik Akademisi', 'Rhetoric Academy')}</h1><p class="lede">${L('Klasik retoriğin beş kanonu ve söz sanatları; her teknik için örnek, alıştırma ve konuşma görevi.', 'The five canons of classical rhetoric and the figures of speech; examples, exercises and speaking tasks for each.')}</p></div>
    <div class="grid g3">
      <a class="card feature hover" href="#/rhetoric/analyze" style="text-decoration:none;color:inherit"><div class="caps">${L('Araç', 'Tool')}</div><h2 style="margin-top:6px">${L('Metin Çözümleyici', 'Text Analyser')}</h2><p class="ink2">${L('Bir konuşma ya da yazı yapıştır; kullanılan söz sanatları metnin içinde işaretlenir, her biri için güven düzeyi gösterilir.', 'Paste a speech or text; the devices it uses are highlighted in place, each with a confidence level.')}</p></a>
      <a class="card feature hover" href="#/rhetoric/engine" style="text-decoration:none;color:inherit"><div class="caps">${L('Araç', 'Tool')}</div><h2 style="margin-top:6px">${L('Retorik Dönüşüm Motoru', 'Rhetoric Transformation Engine')}</h2><p class="ink2">${L('Bir cümleyi anlamını koruyarak 10 farklı üsluba dönüştür; neyin neden değiştiğini gör.', 'Recast a sentence into 10 styles while preserving its meaning; see exactly what changed and why.')}</p></a>
      <a class="card feature hover" href="#/rhetoric/argument" style="text-decoration:none;color:inherit"><div class="caps">${L('Araç', 'Tool')}</div><h2 style="margin-top:6px">${L('Argüman Mimarı', 'Argument Architect')}</h2><p class="ink2">${L('İddia, kanıt, taviz, karşı argüman ve sonuçla sağlam bir argüman kur.', 'Build a sound argument: claim, evidence, concession, counterargument, conclusion.')}</p></a>
    </div>
    <div class="section-title"><h2>${L('Klasik retorik', 'Classical rhetoric')}</h2>${srcBadge('C')}</div>
    <div class="grid gauto">${CLASSICAL.map((c) => html`<div class="card"><h3>${c.name}</h3><p class="serif">${L(c.tr, c.en)}</p></div>`)}</div>
    <div class="section-title"><h2>${L('Söz sanatları', 'Rhetorical devices')}</h2>${srcBadge('C')}</div>
    ${GROUPS.map((g) => html`<div class="dev-group"><h3 class="dev-group-h">${L(g.tr, g.en)} <span class="tiny muted">${g.ids.length}</span></h3><p class="small muted" style="margin:0 0 var(--s-3)">${L(g.dtr, g.den)}</p>
      <div class="grid gauto">${g.ids.map((id) => DEVICES.find((d) => d.id === id)).filter(Boolean).map((d) => html`<a class="card hover" href="#/rhetoric/device/${d.id}" style="text-decoration:none;color:inherit"><h3>${d.name}</h3><div class="muted small">${d.trName}</div><p class="serif small" style="margin-top:6px">${L(d.tr, d.en)}</p></a>`)}</div></div>`)}
    <p class="tiny muted" style="margin-top:12px">${L('Tanımlar Verbum’un kendi ifadesiyle genel retorik terminolojisidir. Kütüphanendeki Elements of Eloquence ve Thank You for Arguing kitaplarından kaynaklı dersler sonraki aşamada bu bölüme eklenecek.', 'Definitions are Verbum’s own wording of standard terminology. Source-cited lessons from Elements of Eloquence and Thank You for Arguing in your library are added here in the next stage.')}</p>`);
}

// Curriculum order: from the most audible patterns (repetition) to the subtlest (tone, framing).
const GROUPS = [
  { tr: '1 · Tekrar', en: '1 · Repetition', dtr: 'Kulağa en kolay gelen kalıplar: aynı sözün planlı tekrarı.', den: 'The most audible patterns: planned repetition of words.', ids: ['anaphora', 'epistrophe', 'repetition'] },
  { tr: '2 · Yapı ve denge', en: '2 · Structure & balance', dtr: 'Cümlenin iskeletiyle anlam kurmak: denge, sıra, ritim.', den: 'Meaning through sentence architecture: balance, order, rhythm.', ids: ['parallelism', 'tricolon', 'antithesis', 'chiasmus', 'contrast', 'asyndeton', 'polysyndeton'] },
  { tr: '3 · İmge ve karşılaştırma', en: '3 · Imagery & comparison', dtr: 'Soyutu somutla anlatmak.', den: 'Explaining the abstract through the concrete.', ids: ['metaphor', 'analogy', 'narrative'] },
  { tr: '4 · Ton ve ölçü', en: '4 · Tone & proportion', dtr: 'Söylenenle kastedilen arasındaki mesafeyi yönetmek.', den: 'Managing the gap between what is said and what is meant.', ids: ['understatement', 'litotes', 'hyperbole', 'irony', 'rhetorical-question'] },
  { tr: '5 · İkna hamleleri', en: '5 · Persuasive moves', dtr: 'Karşı tarafı hesaba katan, çerçeveyi değiştiren hamleler.', den: 'Moves that account for the other side or change the frame.', ids: ['concession', 'reframing'] },
];

function device(el, id) {
  const d = DEVICES.find((x) => x.id === id) || DEVICES[0];
  setContext({ label: L('Retorik', 'Rhetoric') + ' · ' + d.name, lesson: `${d.name} (${d.trName})`, lessonText: L(d.tr, d.en) });
  el.innerHTML = String(html`<a class="btn ghost small" href="#/rhetoric">${icon('back')}${L('Retorik', 'Rhetoric')}</a>
    <div class="hero"><div class="caps">${d.trName}</div><h1>${d.name}</h1><p class="lede">${L(d.tr, d.en)}</p>${srcBadge('C')}</div>
    <div class="row"><button class="btn" data-a="lesson">${L('Tam ders', 'Full lesson')}</button><button class="btn" data-a="examples">${L('TR/EN örnekler', 'TR/EN examples')}</button><button class="btn" data-a="spot">${L('Bul bakalım (alıştırma)', 'Spot it (exercise)')}</button><button class="btn" data-a="challenge">${L('Konuşma görevi', 'Speaking challenge')}</button><button class="btn" id="card">${icon('bookmark')}${L('Kart yap', 'Make a card')}</button></div>
    <div class="card" id="out" style="margin-top:14px;display:none"></div>
    <div class="section-title"><h3>${L('Kendi örneğini yaz', 'Write your own example')}</h3></div>
    <div class="card"><textarea class="input" id="mine" placeholder="${L('Bu tekniği kullanan bir cümle yaz…', 'Write a sentence using this device…')}"></textarea><button class="btn primary" id="check" style="margin-top:10px">${L('Değerlendir', 'Evaluate')}</button><div id="checkOut" style="margin-top:12px"></div></div>`);
  const out = $('#out', el);
  const sys = 'You are VERBUM\'s Rhetorician: a classical rhetoric scholar with a modern editor\'s ear.';
  const tasks = {
    lesson: `Teach the device "${d.name}" as a full lesson: (1) definition, (2) historical background (only well-established facts; say if uncertain), (3) the intuition for why it works, (4) 2 examples in Turkish and 2 in English (your own, labelled), (5) appropriate contexts, (6) common mistakes, (7) a short exercise with answer key.`,
    examples: `Write 3 Turkish and 3 English examples of "${d.name}" across contexts (business, personal, public speaking). Label them as your own. Do not attribute any example to a real person unless it is a well-documented quotation, and if so give the source.`,
    spot: `Create a 5-item exercise: 5 short sentences (mix Turkish and English), some using "${d.name}" and some using other devices. Ask the learner to identify which use "${d.name}". Put the answer key at the end under a heading "Cevaplar / Answers".`,
    challenge: `Give the learner a 60-second speaking challenge that requires using "${d.name}" at least twice, with a concrete topic and audience, plus 3 criteria for self-assessment.`,
  };
  el.querySelectorAll('[data-a]').forEach((b) => (b.onclick = () => { out.style.display = ''; runAI(out, { system: sys, prompt: tasks[b.dataset.a] }); }));
  $('#check', el).onclick = () => { const v = $('#mine', el).value.trim(); if (v) runAI($('#checkOut', el), { system: sys, prompt: `The learner tried to use "${d.name}": "${v}". Does it work? Score 1–5, explain precisely, then give two stronger versions.`, maxTokens: 600 }); };
  $('#card', el).onclick = async () => { const r = await addCard({ kind: 'rhetoric', ref: 'device:' + d.id, front: `${d.name} (${d.trName})`, back: L(d.tr, d.en), deck: L('Retorik', 'Rhetoric') }); toast(r.duplicate ? L('Zaten var.', 'Already there.') : L('Kart eklendi.', 'Card added.'), 'ok'); document.dispatchEvent(new Event('verbum:cards-changed')); };
}

function engine(el) {
  globalThis.verbumCrumb?.(L('Dönüşüm motoru', 'Transformation engine'));
  el.innerHTML = String(html`<a class="btn ghost small" href="#/rhetoric">${icon('back')}${L('Retorik', 'Rhetoric')}</a>
    <div class="hero" style="margin:var(--s-4) 0 var(--s-6)"><h1>${L('Retorik Dönüşüm Motoru', 'Rhetoric Transformation Engine')}</h1><p class="lede">${L('Anlam korunur, üslup değişir. Ne değişti ve neden — tek tek açıklanır.', 'Meaning stays, style changes. What changed and why — explained point by point.')}</p></div>
    <div id="studio"></div>`);
  mountStudio($('#studio', el), { id: 'rhetoric', title: L('Retorik Dönüşüm Motoru', 'Rhetoric Transformation Engine'), extraStyles: true });
}

// ── Text analyser: AI proposes devices, Verbum verifies every quoted span against the text ──
function firstWord(s) { return (s.trim().match(/^[\p{L}’'-]+/u) || [''])[0].toLocaleLowerCase('tr-TR'); }
function ruleFindings(text) {
  // Deterministic: consecutive sentences/clauses opening with the same word (anaphora candidates).
  const parts = text.split(/(?<=[.!?…;])\s+|\n+/).map((x) => x.trim()).filter(Boolean), out = [];
  for (let i = 0; i < parts.length;) {
    const w = firstWord(parts[i]); let j = i + 1;
    while (j < parts.length && w.length > 1 && firstWord(parts[j]) === w) j++;
    if (j - i >= 2) out.push({ device: 'Anaphora', word: w, n: j - i, quote: parts[i].length > 60 ? parts[i].slice(0, 60) + '…' : parts[i] });
    i = j;
  }
  return out;
}
function analyze(el) {
  globalThis.verbumCrumb?.(L('Metin çözümleyici', 'Text analyser'));
  el.innerHTML = String(html`<a class="btn ghost small" href="#/rhetoric">${icon('back')}${L('Retorik', 'Rhetoric')}</a>
    <div class="hero" style="margin:var(--s-4) 0 var(--s-6)"><h1>${L('Metin Çözümleyici', 'Text Analyser')}</h1><p class="lede">${L('Bir konuşma, yazı ya da e-posta yapıştır. Kullanılan söz sanatları metnin içinde işaretlenir.', 'Paste a speech, essay or email. The devices it uses are marked in place.')}</p></div>
    <div class="card"><textarea class="input" id="anText" data-draft="rhetoric-analyze" style="min-height:180px" placeholder="${L('Metni buraya yapıştır…', 'Paste the text here…')}"></textarea>
      <div class="row" style="margin-top:10px;flex-wrap:wrap"><button class="btn primary" id="anGo">${icon('scan')}${L('Çözümle', 'Analyse')}</button><span class="tiny muted">${L('AI’nin alıntıladığı her parça metinde birebir aranır; bulunamayanlar gösterilmez.', 'Every span the AI quotes is checked verbatim against your text; unmatched ones are discarded.')}</span></div></div>
    <div id="anOut" style="margin-top:var(--s-5)"></div>`);
  $('#anGo', el).onclick = async () => {
    const text = $('#anText', el).value.trim(), out = $('#anOut', el);
    if (!text) { toast(L('Önce bir metin yapıştır.', 'Paste a text first.'), 'warn'); return; }
    const rules = ruleFindings(text);
    if (!(await aiReady())) { out.innerHTML = String(html`${configureAI()}${ruleBox(rules)}`); return; }
    out.innerHTML = String(html`<div class="card"><span class="spinner"></span> ${L('Çözümleniyor…', 'Analysing…')}</div>`);
    let items;
    try {
      items = await aiJSON({ feature: 'rhetoric-analyze', maxTokens: 1800, system: 'You are VERBUM\'s Rhetorician. You identify only devices that are actually present. You never invent quotations.',
        prompt: `Identify rhetorical devices present in the text. Prefer these names when they fit: ${DEVICES.map((d) => d.name).join(', ')}; otherwise use a standard term.\nReturn a JSON array (max 12 items, most confident first). Each item: {"quote": an exact contiguous substring copied character-for-character from the text, at most 25 words; "device": the name; "confidence": "high" | "medium" | "low"; "why": one short sentence in ${L('Turkish', 'English')}}.\nUse "low" when the reading is debatable. Return [] if there are none.\n\nTEXT:\n${text}` });
    } catch (e) { out.innerHTML = String(html`<div class="notice bad">${e.message || e}</div>${ruleBox(rules)}`); return; }
    if (!Array.isArray(items)) items = [];
    const low = text.toLocaleLowerCase('tr-TR'); let dropped = 0; const found = [];
    for (const it of items) {
      const q = String(it?.quote || '').trim(); if (!q) { dropped++; continue; }
      let i = text.indexOf(q); if (i < 0) i = low.indexOf(q.toLocaleLowerCase('tr-TR'));
      if (i < 0) { dropped++; continue; }
      found.push({ start: i, end: i + q.length, device: String(it.device || '?'), conf: ['high', 'medium', 'low'].includes(it.confidence) ? it.confidence : 'low', why: String(it.why || '') });
    }
    // Non-overlapping marks in text order; overlapping findings stay in the list.
    const marks = [], byStart = [...found].sort((a, b) => a.start - b.start);
    let last = -1; byStart.forEach((f) => { if (f.start >= last) { marks.push(f); last = f.end; } });
    let pos = 0, body = '';
    marks.forEach((m) => { const n = found.indexOf(m) + 1; body += esc(text.slice(pos, m.start)) + `<mark class="dev-mark c-${m.conf}" title="${esc(m.device)}">${esc(text.slice(m.start, m.end))}<sup>${n}</sup></mark>`; pos = m.end; });
    body += esc(text.slice(pos));
    const CONF = { high: L('yüksek güven', 'high confidence'), medium: L('orta güven', 'medium confidence'), low: L('düşük güven · tartışmalı', 'low confidence · debatable') };
    const devLink = (name) => { const d = DEVICES.find((x) => x.name.toLowerCase() === name.toLowerCase()); return d ? html`<a href="#/rhetoric/device/${d.id}">${d.name}</a> <span class="tiny muted">${d.trName}</span>` : html`<strong>${name}</strong>`; };
    out.innerHTML = String(html`<div class="grid g2 an-grid"><div class="card"><div class="row between"><span class="eyebrow">${L('Metin', 'Text')}</span><span class="tiny muted">${found.length} ${L('bulgu', 'findings')}</span></div><div class="an-text serif">${raw(body.replace(/\n/g, '<br>'))}</div>
        <div class="row tiny" style="gap:12px;margin-top:10px;flex-wrap:wrap"><span><i class="dot c-high"></i>${CONF.high}</span><span><i class="dot c-medium"></i>${CONF.medium}</span><span><i class="dot c-low"></i>${CONF.low}</span></div></div>
      <div class="stack" style="gap:var(--s-3)"><div class="card"><div class="row between"><span class="eyebrow">${L('Bulgular', 'Findings')}</span>${srcBadge('AI')}</div>
        ${found.length ? html`<ol class="an-list">${found.map((f) => html`<li><div>${devLink(f.device)} <span class="chip sm c-${f.conf}">${CONF[f.conf]}</span></div><div class="serif small">“${text.slice(f.start, f.end)}”</div>${f.why ? html`<div class="small ink2">${f.why}</div>` : ''}</li>`)}</ol>` : html`<p class="small muted">${L('Doğrulanabilir bir söz sanatı bulunamadı.', 'No verifiable devices were found.')}</p>`}
        ${dropped ? html`<p class="tiny muted">${L(`${dropped} öneri, alıntısı metinde birebir bulunamadığı için gösterilmedi.`, `${dropped} suggestion(s) hidden because their quote was not found verbatim in the text.`)}</p>` : ''}
        <p class="tiny muted">${L('Bu bir yorumdur; özellikle düşük güvenli bulgular tartışmaya açıktır.', 'This is an interpretation; low-confidence findings in particular are open to debate.')}</p></div>
        ${ruleBox(rules)}</div></div>`);
  };
}
function ruleBox(rules) {
  if (!rules.length) return '';
  return html`<div class="card"><div class="row between"><span class="eyebrow">${L('Kural tabanlı tespit', 'Rule-based detection')}</span><span class="tiny muted">${L('cihazda · AI değil', 'on device · not AI')}</span></div>
    <ul class="small" style="margin:8px 0 0;padding-left:18px">${rules.map((r) => html`<li>${L('Baş tekrarı adayı', 'Anaphora candidate')}: <strong>“${r.word}”</strong> × ${r.n} — <span class="muted">${r.quote}</span></li>`)}</ul></div>`;
}

// ── Argument Architect ──
const ARG_FIELDS = [
  ['claim', 'İddia', 'Claim', 'Savunduğun şey, tek cümlede.', 'What you argue for, in one sentence.'],
  ['reasons', 'Gerekçeler', 'Reasons', 'İddiayı neden doğru bulduğun.', 'Why you hold the claim to be true.'],
  ['evidence', 'Kanıt', 'Evidence', 'Veri, örnek, kaynak — kaynağını yaz.', 'Data, examples, sources — name the source.'],
  ['warrant', 'Bağ', 'Warrant', 'Bu kanıt iddiayı neden destekliyor?', 'Why does this evidence support the claim?'],
  ['assumptions', 'Varsayımlar', 'Assumptions', 'Doğru kabul edip kanıtlamadığın şeyler.', 'What you take for granted without proving it.'],
  ['concession', 'Taviz', 'Concession', 'Karşı tarafın haklı olduğu nokta.', 'Where the other side has a point.'],
  ['rebuttal', 'Karşı argümana cevap', 'Rebuttal', 'En güçlü itiraz ve cevabın.', 'The strongest objection and your answer.'],
  ['conclusion', 'Sonuç', 'Conclusion', 'Okur/dinleyici ne düşünmeli ya da yapmalı?', 'What should the audience think or do?'],
];
const ARG_KEY = 'argument:draft';
function argChecks(f, conf) {
  const out = [];
  const miss = ARG_FIELDS.filter(([k]) => ['claim', 'evidence', 'warrant', 'rebuttal'].includes(k) && !f[k]).map((x) => L(x[1], x[2]));
  if (miss.length) out.push(['warn', L('Eksik temel parçalar: ', 'Missing core parts: ') + miss.join(', ')]);
  if (f.claim) {
    const d = diagnose(f.claim);
    if (d.absolutes.length) out.push(['warn', L('İddiada mutlak ifade var (', 'Absolute wording in the claim (') + d.absolutes.map((x) => x[0]).join(', ') + L(') — kanıt yükünü ağırlaştırır.', ') — it raises the burden of proof.')]);
    if (d.words > 35) out.push(['info', L(`İddia ${d.words} kelime; tek ve net bir cümle daha güçlü olur.`, `The claim is ${d.words} words; one clear sentence is stronger.`)]);
  }
  if (f.evidence && !/\d|https?:|“|"|«|according|göre|kaynak|source|rapor|report|study|araştırma/i.test(f.evidence)) out.push(['info', L('Kanıtta sayı, kaynak ya da alıntı işareti görünmüyor (sezgisel kontrol).', 'The evidence shows no figure, source or quotation marker (heuristic check).')]);
  if (Number(conf) >= 5 && !f.assumptions) out.push(['info', L('Güven 5/5 ama varsayımlar boş — gerçekten hiç varsayım yok mu?', 'Confidence is 5/5 but assumptions are empty — are there really none?')]);
  if (f.evidence && !f.warrant) out.push(['info', L('Kanıt var ama bağ yok: kanıtın iddiayı nasıl desteklediğini açıkla.', 'Evidence without a warrant: explain how it supports the claim.')]);
  return out;
}
const sentence = (t) => { t = t.trim(); return t && !/[.!?…]$/.test(t) ? t + '.' : t; };

async function argument(el) {
  globalThis.verbumCrumb?.(L('Argüman mimarı', 'Argument architect'));
  const saved = (await db.get('sessions', ARG_KEY)) || {};
  let f = saved.fields || {}, order = (saved.order || []).filter((k) => ARG_FIELDS.some((x) => x[0] === k)), conf = saved.conf || 3, saveT = null;
  ARG_FIELDS.forEach(([k]) => { if (!order.includes(k)) order.push(k); });
  const persist = () => { clearTimeout(saveT); saveT = setTimeout(() => db.put('sessions', { id: ARG_KEY, kind: 'argument-draft', at: new Date().toISOString(), fields: f, order, conf }).catch(() => {}), 600); };
  el.innerHTML = String(html`<a class="btn ghost small" href="#/rhetoric">${icon('back')}${L('Retorik', 'Rhetoric')}</a>
    <div class="hero" style="margin:var(--s-4) 0 var(--s-6)"><h1>${L('Argüman Mimarı', 'Argument Architect')}</h1><p class="lede">${L('Parçaları doldur, sırasını değiştir, eksikleri gör; sonunda tek bir paragrafa dönüştür. Taslak otomatik kaydedilir.', 'Fill the parts, reorder them, see what is missing, then turn it into one paragraph. The draft saves automatically.')}</p></div>
    <div class="grid g2 arg-grid"><div class="card stack" id="argFields" data-no-draft></div>
      <div class="stack" style="gap:var(--s-4)">
        <div class="card"><label class="field"><span>${L('İddiaya güvenin', 'Your confidence in the claim')}: <strong id="confV">${conf}/5</strong></span><input type="range" id="conf" min="1" max="5" step="1" value="${conf}"></label><p class="tiny muted" style="margin:0">${L('Paragraf yazılırken çekince dili buna göre ayarlanır.', 'Hedging in the paragraph is calibrated to this.')}</p></div>
        <div class="card"><div class="row between"><span class="eyebrow">${L('Yapı kontrolü', 'Structure check')}</span><span class="tiny muted">${L('kural tabanlı · AI değil', 'rule-based · not AI')}</span></div><ul class="diag-list" id="argChecks" style="margin-top:8px"></ul></div>
        <div class="card"><div class="row between"><span class="eyebrow">${L('Paragraf', 'Paragraph')}</span><button class="icon-btn" id="argCopy" title="${L('Kopyala', 'Copy')}" aria-label="${L('Kopyala', 'Copy')}">${icon('copy')}</button></div>
          <p class="serif" id="argPara" style="margin:8px 0"></p><p class="tiny muted" id="argParaSrc">${L('Parçalar senin sıranla birleştirilir (AI yok).', 'Parts joined in your order (no AI).')}</p>
          <div class="btn-row" style="flex-wrap:wrap"><button class="btn" id="argPolish">${icon('spark')}${L('AI ile akıcı paragraf', 'Fluent paragraph with AI')}</button><button class="btn" id="argEval">${L('Argümanı değerlendir', 'Evaluate the argument')}</button><button class="btn ghost" id="argNote">${icon('note')}${L('Deftere', 'To notebook')}</button><button class="btn ghost" id="argClear">${icon('trash')}${L('Temizle', 'Clear')}</button></div></div>
        <div class="card" id="argOut" hidden></div></div></div>`);
  const fieldsEl = $('#argFields', el);
  const assemble = () => order.map((k) => sentence(f[k] || '')).filter(Boolean).join(' ');
  const refresh = () => {
    $('#argChecks', el).innerHTML = String(html`${argChecks(f, conf).map(([sev, t]) => html`<li class="${sev}">${t}</li>`)}`) || String(html`<li>${L('Temel yapı tamam.', 'Core structure complete.')}</li>`);
    $('#argPara', el).textContent = assemble() || L('Henüz bir şey yazmadın.', 'Nothing written yet.');
  };
  const drawFields = () => {
    fieldsEl.innerHTML = String(html`${order.map((k, i) => { const d = ARG_FIELDS.find((x) => x[0] === k); return html`<div class="arg-field" data-k="${k}"><div class="row between"><label for="af-${k}" class="arg-label">${L(d[1], d[2])}</label>
      <span class="row" style="gap:2px"><button class="icon-btn sm" data-mv="-1" aria-label="${L('Yukarı taşı', 'Move up')}" ${i === 0 ? 'disabled' : ''}>${icon('up')}</button><button class="icon-btn sm" data-mv="1" aria-label="${L('Aşağı taşı', 'Move down')}" ${i === order.length - 1 ? 'disabled' : ''}>${icon('down')}</button></span></div>
      <textarea class="input" id="af-${k}" data-af="${k}" rows="2" placeholder="${L(d[3], d[4])}">${f[k] || ''}</textarea></div>`; })}`);
    fieldsEl.querySelectorAll('[data-af]').forEach((t) => t.addEventListener('input', () => { f[t.dataset.af] = t.value.trim(); refresh(); persist(); }));
    fieldsEl.querySelectorAll('[data-mv]').forEach((b) => (b.onclick = () => { const k = b.closest('[data-k]').dataset.k, i = order.indexOf(k), j = i + Number(b.dataset.mv); if (j < 0 || j >= order.length) return; [order[i], order[j]] = [order[j], order[i]]; drawFields(); refresh(); persist(); fieldsEl.querySelector(`[data-k="${k}"] [data-mv="${b.dataset.mv}"]`)?.focus(); }));
  };
  drawFields(); refresh();
  $('#conf', el).oninput = (e) => { conf = Number(e.target.value); $('#confV', el).textContent = conf + '/5'; refresh(); persist(); };
  $('#argCopy', el).onclick = async () => { try { await navigator.clipboard.writeText($('#argPara', el).textContent); toast(L('Kopyalandı.', 'Copied.'), 'ok', 1200); } catch { toast(L('Pano erişimi yok.', 'Clipboard not available.'), 'bad'); } };
  $('#argClear', el).onclick = () => { if (!Object.values(f).some(Boolean)) return; f = {}; order = ARG_FIELDS.map((x) => x[0]); conf = 3; $('#conf', el).value = 3; $('#confV', el).textContent = '3/5'; drawFields(); refresh(); persist(); toast(L('Taslak temizlendi.', 'Draft cleared.'), 'info', 1400); };
  $('#argNote', el).onclick = async () => { const { saveNote } = await import('../core/notebook.js'); saveNote({ title: L('Argüman: ', 'Argument: ') + (f.claim || '').slice(0, 60), text: ARG_FIELDS.filter(([k]) => f[k]).map(([k, tr, en]) => `${L(tr, en)}: ${f[k]}`).join('\n') + `\n\n${L('Güven', 'Confidence')}: ${conf}/5\n\n${$('#argPara', el).textContent}`, source: L('Argüman Mimarı', 'Argument Architect'), tags: ['argument'] }); };
  const payload = () => JSON.stringify({ order, confidence: `${conf}/5`, parts: Object.fromEntries(order.filter((k) => f[k]).map((k) => [k, f[k]])) }, null, 1);
  $('#argPolish', el).onclick = async () => {
    if (!f.claim) { toast(L('Önce iddiayı yaz.', 'Write the claim first.'), 'warn'); return; }
    const out = $('#argOut', el); out.hidden = false;
    const text = await runAI(out, { system: 'You are VERBUM\'s Rhetorician and editor.', maxTokens: 700, prompt: `Write ONE fluent paragraph from these argument parts, keeping their order and adding NO new facts, figures or sources. Calibrate hedging to the stated confidence (1 = very tentative, 5 = firm but not absolute). Write in the language the parts are written in. Return only the paragraph.\n${payload()}` });
    if (text) { $('#argPara', el).textContent = text.trim(); $('#argParaSrc', el).textContent = L('AI ile yazıldı — yeni bir bilgi eklemediğini kontrol et.', 'Written with AI — check that it added no new information.'); out.hidden = true; }
  };
  $('#argEval', el).onclick = () => {
    if (!f.claim) { toast(L('Önce iddiayı yaz.', 'Write the claim first.'), 'warn'); return; }
    const out = $('#argOut', el); out.hidden = false;
    runAI(out, { system: 'You are VERBUM\'s Socratic argument coach.', prompt: `Evaluate this argument. For each filled part: strength 1–5 and why. Check whether the warrant really connects evidence to claim, whether the assumptions are reasonable, and whether the stated confidence matches the evidence. Flag logical fallacies and overstated evidence. For empty parts ask 1–2 Socratic questions. Do not invent evidence.\n${payload()}` });
  };
}
