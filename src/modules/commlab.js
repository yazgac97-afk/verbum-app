import { html, $ } from '../core/util.js';
import { L } from '../core/state.js';
import { icon } from '../ui/components.js';
import { SCENARIOS } from '../data/curriculum.js';
import { roleplay, MODES } from './roleplay.js';
import { runAI } from './shared.js';

// 07 · COMMUNICATION LAB — scenario library + adaptive AI characters + conversation rehearsal.
export async function render(el, params) {
  if (params[0] === 'rehearse') return rehearse(el);
  if (params[0]) {
    const s = SCENARIOS.find((x) => x.id === params[0]);
    if (s) return brief(el, s);
  }
  el.innerHTML = String(html`
    <div class="hero"><h1>${L('İletişim Laboratuvarı', 'Communication Lab')}</h1><p class="lede">${L('Gerçekçi konuşmaları, farklı iletişim tarzlarındaki AI karakterlerle prova et. Karakter senaryoya değil, senin söylediklerine tepki verir.', 'Rehearse realistic conversations with AI characters of different styles. The character reacts to what you actually say, not to a script.')}</p></div>
    <a class="card feature hover" href="#/commlab/rehearse" style="text-decoration:none;color:inherit;display:block;margin-bottom:16px"><div class="caps">${L('Konuşma provası', 'Conversation rehearsal')}</div><h2 style="margin-top:6px">${L('Yaklaşan gerçek bir konuşmana hazırlan', 'Prepare for a real upcoming conversation')}</h2><p class="ink2">${L('Durumu anlat; AI karşı tarafı canlandırsın.', 'Describe the situation; the AI plays the other side.')}</p></a>
    <div class="grid gauto">${SCENARIOS.map((s) => html`<a class="card hover" href="#/commlab/${s.id}" style="text-decoration:none;color:inherit"><div class="row between"><h3 style="margin:0">${L(s.tr, s.en)}</h3><span class="tiny muted">${'●'.repeat(s.level)}${'○'.repeat(4 - s.level)}</span></div><p class="small ink2" style="margin-top:8px">${L(s.bgTr, s.bgEn)}</p></a>`)}</div>`);
}

function brief(el, s) {
  el.innerHTML = String(html`<a class="btn ghost small" href="#/commlab">${icon('back')}${L('Laboratuvar', 'Lab')}</a>
    <div class="hero"><h1>${L(s.tr, s.en)}</h1></div>
    <div class="card"><p>${L(s.bgTr, s.bgEn)}</p><p><strong>${L('Hedef:', 'Objective:')}</strong> ${L(s.goalTr, s.goalEn)}</p><p><strong>${L('Karşındaki:', 'Interlocutor:')}</strong> ${L(s.who.tr, s.who.en)}</p>
      <label class="field"><span>${L('Zorluk modu', 'Difficulty mode')}</span><select class="input" id="mode">${MODES.map((m) => html`<option value="${m[0]}" ${m[0] === 'professional' ? 'selected' : ''}>${L(m[1], m[2])}</option>`)}</select></label>
      <button class="btn primary" id="go">${icon('chat')}${L('Konuşmayı başlat', 'Start the conversation')}</button></div>`);
  $('#go', el).onclick = () => { const m = $('#mode', el).value; roleplay(el, { scenario: s, modeId: m }); };
}

function rehearse(el) {
  el.innerHTML = String(html`<a class="btn ghost small" href="#/commlab">${icon('back')}${L('Laboratuvar', 'Lab')}</a>
    <div class="hero"><h1>${L('Konuşma provası', 'Conversation rehearsal')}</h1></div>
    <div class="card stack">
      <label class="field"><span>${L('Durum', 'Situation')}</span><textarea class="input" id="bg" placeholder="${L('Örn: Pazartesi bir bankanın hazine müdürüyle repo hattı için görüşeceğim…', 'E.g. On Monday I meet a bank treasurer about a funding line…')}"></textarea></label>
      <label class="field"><span>${L('Karşı taraf kim, nasıl biri?', 'Who is the other side?')}</span><input class="input" id="who"></label>
      <label class="field"><span>${L('Hedefin', 'Your objective')}</span><input class="input" id="goal"></label>
      <div class="row"><button class="btn" id="prep">${L('Önce hazırlık notu', 'Preparation brief first')}</button><button class="btn primary" id="go">${icon('chat')}${L('Provaya başla', 'Start rehearsal')}</button></div></div>
    <div class="card" id="o" style="margin-top:12px;display:none"></div><div id="rp"></div>`);
  const sc = () => ({ id: 'rehearsal', tr: 'Prova', en: 'Rehearsal', bgTr: $('#bg', el).value, bgEn: $('#bg', el).value, goalTr: $('#goal', el).value, goalEn: $('#goal', el).value, who: { tr: $('#who', el).value, en: $('#who', el).value }, level: 3 });
  $('#prep', el).onclick = () => { const s = sc(); if (!s.bgTr) return; const o = $('#o', el); o.style.display = ''; runAI(o, { system: 'You are VERBUM\'s Conversation Coach.', prompt: `Prepare me for this conversation. Situation: ${s.bgTr}. Other side: ${s.who.tr}. Objective: ${s.goalTr}.\nGive: likely concerns of the other side, 3 opening lines, key questions to ask, likely objections with calm responses, and what a good outcome looks like.` }); };
  $('#go', el).onclick = () => { const s = sc(); if (!s.bgTr) return; roleplay($('#rp', el), { scenario: s, modeId: 'professional' }); };
}
