import { html, raw, $ } from '../core/util.js';
import { L } from '../core/state.js';
import { icon, srcBadge } from '../ui/components.js';
import { CLASSICAL, DEVICES, TRANSFORMS } from '../data/curriculum.js';
import { runAI } from './shared.js';
import { addCard } from '../srs/srs.js';
import { toast } from '../core/state.js';
import { mountStudio } from '../ui/studio.js';

// 05 · RHETORIC ACADEMY — classical canon, devices, transformation engine, argument architect.
export async function render(el, params) {
  if (params[0] === 'device') return device(el, params[1]);
  if (params[0] === 'engine') return engine(el);
  if (params[0] === 'argument') return argument(el);
  el.innerHTML = String(html`
    <div class="hero"><h1>${L('Retorik Akademisi', 'Rhetoric Academy')}</h1><p class="lede">${L('Klasik retoriğin beş kanonu ve söz sanatları; her teknik için örnek, alıştırma ve konuşma görevi.', 'The five canons of classical rhetoric and the figures of speech; examples, exercises and speaking tasks for each.')}</p></div>
    <div class="grid g2">
      <a class="card feature hover" href="#/rhetoric/engine" style="text-decoration:none;color:inherit"><div class="caps">${L('Araç', 'Tool')}</div><h2 style="margin-top:6px">${L('Retorik Dönüşüm Motoru', 'Rhetoric Transformation Engine')}</h2><p class="ink2">${L('Bir cümleyi anlamını koruyarak 10 farklı üsluba dönüştür; neyin neden değiştiğini gör.', 'Recast a sentence into 10 styles while preserving its meaning; see exactly what changed and why.')}</p></a>
      <a class="card feature hover" href="#/rhetoric/argument" style="text-decoration:none;color:inherit"><div class="caps">${L('Araç', 'Tool')}</div><h2 style="margin-top:6px">${L('Argüman Mimarı', 'Argument Architect')}</h2><p class="ink2">${L('İddia, kanıt, taviz, karşı argüman ve sonuçla sağlam bir argüman kur.', 'Build a sound argument: claim, evidence, concession, counterargument, conclusion.')}</p></a>
    </div>
    <div class="section-title"><h2>${L('Klasik retorik', 'Classical rhetoric')}</h2>${srcBadge('C')}</div>
    <div class="grid gauto">${CLASSICAL.map((c) => html`<div class="card"><h3>${c.name}</h3><p class="serif">${L(c.tr, c.en)}</p></div>`)}</div>
    <div class="section-title"><h2>${L('Söz sanatları', 'Rhetorical devices')}</h2>${srcBadge('C')}</div>
    <div class="grid gauto">${DEVICES.map((d) => html`<a class="card hover" href="#/rhetoric/device/${d.id}" style="text-decoration:none;color:inherit"><h3>${d.name}</h3><div class="muted small">${d.trName}</div><p class="serif small" style="margin-top:6px">${L(d.tr, d.en)}</p></a>`)}</div>
    <p class="tiny muted" style="margin-top:12px">${L('Tanımlar Verbum’un kendi ifadesiyle genel retorik terminolojisidir. Kütüphanendeki Elements of Eloquence ve Thank You for Arguing kitaplarından kaynaklı dersler sonraki aşamada bu bölüme eklenecek.', 'Definitions are Verbum’s own wording of standard terminology. Source-cited lessons from Elements of Eloquence and Thank You for Arguing in your library are added here in the next stage.')}</p>`);
}

function device(el, id) {
  const d = DEVICES.find((x) => x.id === id) || DEVICES[0];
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

function argument(el) {
  el.innerHTML = String(html`<a class="btn ghost small" href="#/rhetoric">${icon('back')}${L('Retorik', 'Rhetoric')}</a>
    <div class="hero"><h1>${L('Argüman Mimarı', 'Argument Architect')}</h1></div>
    <div class="grid g2"><div class="card stack">
      ${[['claim', L('İddia', 'Claim')], ['evidence', L('Kanıt', 'Evidence')], ['concession', L('Taviz (karşı tarafın haklı noktası)', 'Concession')], ['counter', L('Karşı argümana cevap', 'Rebuttal')], ['conclusion', L('Sonuç', 'Conclusion')]].map(([k, l]) => html`<label class="field"><span>${l}</span><textarea class="input" data-f="${k}" style="min-height:64px"></textarea></label>`)}
      <button class="btn primary" id="eval">${L('Argümanı değerlendir', 'Evaluate the argument')}</button></div>
      <div class="card" id="out"><div class="caps">${L('Nasıl kullanılır?', 'How to use')}</div><p class="small ink2" style="margin-top:8px">${L('Alanları doldur ya da yalnızca iddiayı yazıp “değerlendir”e bas; AI eksik parçaları soru sorarak tamamlatır, mantık hatalarını ve abartılmış kanıtı işaretler.', 'Fill the fields, or write just the claim and press evaluate; the AI prompts for missing parts and flags fallacies and overstated evidence.')}</p></div></div>`);
  $('#eval', el).onclick = () => {
    const f = Object.fromEntries([...el.querySelectorAll('[data-f]')].map((t) => [t.dataset.f, t.value.trim()]));
    if (!f.claim) return;
    runAI($('#out', el), { system: 'You are VERBUM\'s Socratic argument coach.', prompt: `Evaluate this argument structure. For each part: strength 1–5 and why. Flag logical fallacies, overstated evidence, missing warrants. For empty parts, ask 1–2 Socratic questions to help the learner build them. End with a tightened 5-sentence version.\n${JSON.stringify(f, null, 1)}` });
  };
}
