import { html, $ } from '../core/util.js';
import { aiReady, currentProvider, PROVIDERS } from '../ai/client.js';
import { configureAI } from './shared.js';
import { L, toast, setContext } from '../core/state.js';
import { icon } from '../ui/components.js';
import { SCENARIOS } from '../data/curriculum.js';
import { roleplay, MODES, STYLES } from './roleplay.js';
import { runAI } from './shared.js';

// 07 · COMMUNICATION LAB — scenario library + adaptive AI characters + conversation rehearsal.
export async function render(el, params) {
  if (params[0] === 'rehearse') return rehearse(el);
  if (params[0]) {
    const s = SCENARIOS.find((x) => x.id === params[0]);
    if (s) return brief(el, s);
  }
  const cat = sessionStorage.getItem('vcommcat') || 'all';
  el.innerHTML = String(html`
    <div class="hero"><h1>${L('İletişim Laboratuvarı', 'Communication Lab')}</h1><p class="lede">${L('Gerçekçi konuşmaları, farklı iletişim tarzlarındaki AI karakterlerle prova et. Karakter senaryoya değil, senin söylediklerine tepki verir.', 'Rehearse realistic conversations with AI characters of different styles. The character reacts to what you actually say, not to a script.')}</p></div>
    <a class="card feature hover" href="#/commlab/rehearse" style="text-decoration:none;color:inherit;display:block;margin-bottom:16px"><div class="caps">${L('Konuşma provası', 'Conversation rehearsal')}</div><h2 style="margin-top:6px">${L('Yaklaşan gerçek bir konuşmana hazırlan', 'Prepare for a real upcoming conversation')}</h2><p class="ink2">${L('Durumu anlat; AI karşı tarafı canlandırsın.', 'Describe the situation; the AI plays the other side.')}</p></a>
    <div class="row between" style="flex-wrap:wrap;gap:8px;margin-bottom:var(--s-4)"><div class="chips" role="radiogroup" aria-label="${L('Bağlam', 'Context')}">${CATS.map(([k, tr, en]) => html`<button class="chip ${cat === k ? 'on' : ''}" role="radio" aria-checked="${cat === k}" data-cat="${k}">${L(tr, en)}</button>`)}</div><span class="tiny muted">${L('● zorluk', '● difficulty')}</span></div>
    <div class="grid gauto" id="scen">${SCENARIOS.filter((s) => cat === 'all' || CAT_OF[s.id] === cat).map((s) => html`<a class="card hover" href="#/commlab/${s.id}" style="text-decoration:none;color:inherit"><div class="row between"><h3 style="margin:0">${L(s.tr, s.en)}</h3><span class="tiny muted" aria-label="${L('zorluk', 'difficulty')} ${s.level}/4">${'●'.repeat(s.level)}${'○'.repeat(4 - s.level)}</span></div><div class="tiny muted" style="margin-top:4px">${L(...(CATS.find((c) => c[0] === CAT_OF[s.id]) || ['', '', '']).slice(1, 3))}</div><p class="small ink2" style="margin-top:8px">${L(s.bgTr, s.bgEn)}</p></a>`)}</div>`);
  el.querySelectorAll('[data-cat]').forEach((b) => (b.onclick = () => { sessionStorage.setItem('vcommcat', b.dataset.cat); render(el, []); }));
}

const CATS = [['all', 'Tümü', 'All'], ['social', 'Sosyal', 'Social'], ['professional', 'Profesyonel', 'Professional'], ['difficult', 'Zor konuşmalar', 'Difficult conversations'], ['intellectual', 'Fikir tartışması', 'Ideas & debate']];
const CAT_OF = { 'first-meeting': 'social', 'small-talk': 'social', humour: 'social', group: 'social', networking: 'professional', interview: 'professional', negotiation: 'professional', difficult: 'difficult', disagreement: 'difficult', refusal: 'difficult', 'hard-question': 'difficult', intellectual: 'intellectual', business: 'professional', social: 'social', presentation: 'professional', conflict: 'difficult', listening: 'social', rapport: 'professional', introduction: 'professional' };

function brief(el, s) {
  globalThis.verbumCrumb?.(L(s.tr, s.en));
  setContext({ label: L('İletişim Laboratuvarı', 'Communication Lab') + ' · ' + L(s.tr, s.en), lesson: L(s.tr, s.en), lessonText: `${L(s.bgTr, s.bgEn)}\n${L(s.goalTr, s.goalEn)}` });
  el.innerHTML = String(html`<a class="btn ghost small" href="#/commlab">${icon('back')}${L('Laboratuvar', 'Lab')}</a>
    <div class="hero"><h1>${L(s.tr, s.en)}</h1></div>
    <div class="card"><p>${L(s.bgTr, s.bgEn)}</p><p><strong>${L('Hedef:', 'Objective:')}</strong> ${L(s.goalTr, s.goalEn)}</p><p><strong>${L('Karşındaki:', 'Interlocutor:')}</strong> ${L(s.who.tr, s.who.en)}</p>
      <label class="field"><span>${L('Zorluk modu', 'Difficulty mode')}</span><select class="input" id="mode">${MODES.map((m) => html`<option value="${m[0]}" ${m[0] === 'professional' ? 'selected' : ''}>${L(m[1], m[2])}</option>`)}</select></label>
      <label class="field"><span>${L('Karşı tarafın iletişim tarzı', 'Interlocutor style')}</span><select class="input" id="style">${STYLES.map((m) => html`<option value="${m[0]}">${L(m[1], m[2])}</option>`)}</select></label>
      <label class="field"><span>${L('Kendi ayrıntın (isteğe bağlı)', 'Your own detail (optional)')}</span><input class="input" id="twist" placeholder="${L('Örn: karşımdaki kişi rakip bir şirkette çalışıyor', 'E.g. the other person works for a competitor')}"></label>
      <p class="tiny muted">${L('Karakter yalnızca senin yazdıklarına tepki verir; ipucunu konuşma sırasında istediğinde alırsın.', 'The character only reacts to what you write; ask for a hint whenever you want one during the conversation.')}</p>
      <button class="btn primary" id="go">${icon('chat')}${L('Konuşmayı başlat', 'Start the conversation')}</button></div>`);
  $('#go', el).onclick = () => { const m = $('#mode', el).value, tw = $('#twist', el).value.trim(); const sc = tw ? { ...s, bgTr: s.bgTr + ' ' + tw, bgEn: s.bgEn + ' ' + tw } : s; roleplay(el, { scenario: sc, modeId: m, styleId: $('#style', el).value }); };
}

function rehearse(el) {
  globalThis.verbumCrumb?.(L('Konuşma provası', 'Conversation rehearsal'));
  const prov = PROVIDERS[currentProvider()]?.name || currentProvider();
  el.innerHTML = String(html`<a class="btn ghost small" href="#/commlab">${icon('back')}${L('Laboratuvar', 'Lab')}</a>
    <div class="hero" style="margin:var(--s-4) 0 var(--s-6)"><h1>${L('Konuşma provası', 'Conversation rehearsal')}</h1><p class="lede">${L('Gerçek bir görüşmeye hazırlan: önce hazırlık notu, sonra karşı tarafı canlandıran bir prova.', 'Prepare for a real meeting: a preparation brief first, then a rehearsal with the other side played by AI.')}</p></div>
    <div class="card stack" data-no-draft>
      <label class="field"><span>${L('Durum', 'Situation')}</span><textarea class="input" id="bg" placeholder="${L('Örn: Pazartesi bir bankanın hazine müdürüyle bir fonlama hattı için görüşeceğim…', 'E.g. On Monday I meet a bank treasurer about a funding line…')}"></textarea></label>
      <div class="grid g2" style="gap:var(--s-3)"><label class="field"><span>${L('Karşı taraf kim, nasıl biri?', 'Who is the other side?')}</span><input class="input" id="who"></label>
        <label class="field"><span>${L('Hedefin', 'Your objective')}</span><input class="input" id="goal"></label>
        <label class="field"><span>${L('Kırmızı çizgilerin / vazgeçemeyeceklerin', 'Your red lines')}</span><input class="input" id="lines"></label>
        <label class="field"><span>${L('En çok korktuğun itiraz', 'The objection you fear most')}</span><input class="input" id="fear"></label></div>
      <div class="grid g2" style="gap:var(--s-3)"><label class="field"><span>${L('Prova modu', 'Rehearsal mode')}</span><select class="input" id="mode">${MODES.map((m) => html`<option value="${m[0]}" ${m[0] === 'professional' ? 'selected' : ''}>${L(m[1], m[2])}</option>`)}</select></label><label class="field"><span>${L('Karşı tarafın iletişim tarzı', 'Interlocutor style')}</span><select class="input" id="style">${STYLES.map((m) => html`<option value="${m[0]}">${L(m[1], m[2])}</option>`)}</select></label></div>
      <div class="notice">${icon('info')}<div class="small">${L(`Yazdıkların hazırlık ve prova için ${prov} sağlayıcısına gönderilir. Gizli isim, rakam ve kurum adlarını takma adlarla değiştirmeni öneririz.`, `What you write is sent to ${prov} for the brief and the rehearsal. Consider replacing confidential names, figures and organisations with placeholders.`)}
        <label class="row" style="gap:8px;margin-top:6px;align-items:center"><input type="checkbox" id="consent"> <span>${L('Bu bilgilerin AI sağlayıcısına gönderilmesini onaylıyorum.', 'I agree to send these details to the AI provider.')}</span></label></div></div>
      <div class="row" style="flex-wrap:wrap"><button class="btn" id="prep">${L('Hazırlık notu', 'Preparation brief')}</button><button class="btn primary" id="go">${icon('chat')}${L('Provaya başla', 'Start rehearsal')}</button></div></div>
    <div class="card" id="o" style="margin-top:12px;display:none"></div><div id="rp" style="margin-top:12px"></div>`);
  const sc = () => {
    const v = (id) => $('#' + id, el).value.trim(), extra = [v('lines') && 'Red lines: ' + v('lines'), v('fear') && 'Feared objection: ' + v('fear')].filter(Boolean).join('. ');
    return { id: 'rehearsal', tr: 'Prova', en: 'Rehearsal', bgTr: v('bg'), bgEn: v('bg'), goalTr: v('goal'), goalEn: v('goal'), who: { tr: v('who'), en: v('who') }, level: 3, extra };
  };
  const ready = async () => {
    const s = sc();
    if (!s.bgTr) { toast(L('Önce durumu yaz.', 'Describe the situation first.'), 'warn'); $('#bg', el).focus(); return null; }
    if (!$('#consent', el).checked) { toast(L('Göndermeden önce onay kutusunu işaretle.', 'Tick the consent box before sending.'), 'warn'); $('#consent', el).focus(); return null; }
    if (!(await aiReady())) { const o = $('#o', el); o.style.display = ''; o.innerHTML = String(configureAI()); return null; }
    return s;
  };
  $('#prep', el).onclick = async () => { const s = await ready(); if (!s) return; const o = $('#o', el); o.style.display = ''; runAI(o, { system: 'You are VERBUM\'s Conversation Coach.', prompt: `Prepare me for this conversation. Situation: ${s.bgTr}. Other side: ${s.who.tr || 'not specified'}. Objective: ${s.goalTr || 'not specified'}. ${s.extra}\nGive, under clear headings: likely concerns and interests of the other side; 3 opening lines; key questions to ask; likely objections (start with the feared one if given) with calm responses; where my red lines are at risk and how to hold them; what a good outcome looks like. Do not invent facts about real people or organisations.` }); };
  $('#go', el).onclick = async () => { const s = await ready(); if (!s) return; if (s.extra) s.bgTr = s.bgEn = s.bgTr + ' (' + s.extra + ')'; roleplay($('#rp', el), { scenario: s, modeId: $('#mode', el).value, styleId: $('#style', el).value, exportable: true }); $('#rp', el).scrollIntoView({ block: 'start', behavior: 'smooth' }); };
}
