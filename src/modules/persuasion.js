import { html, $ } from '../core/util.js';
import { L } from '../core/state.js';
import { icon, srcBadge } from '../ui/components.js';
import { PERSUASION_TOPICS } from '../data/curriculum.js';
import { YES } from '../data/masterclass-yes.js';
import { runAI } from './shared.js';

// 08 · PERSUASION & SOCIAL INTELLIGENCE — topic map grounded in Yes! where the book covers it,
// evidence-level teaching elsewhere, and a manipulation-recognition trainer.
const MAP = { 'social-proof': [1, 2, 3, 4, 21, 49], reciprocity: [9, 10, 11, 12, 13], commitment: [14, 15, 16, 17, 18, 19, 20, 40], authority: [22, 23, 24], scarcity: [33], framing: [6, 41, 42], anchoring: [7, 39], contrast: [7, 39], 'loss-aversion': [34], choice: [5, 7], trust: [26, 27, 28], objections: [26, 27], negotiation: [44, 47], rapport: [29, 30, 31, 32], norms: [3, 4, 42], perspective: [48, 49, 50] };

export async function render(el, params) {
  if (params[0] === 'manipulation') return manip(el);
  if (params[0] === 'topic') return topic(el, params[1]);
  el.innerHTML = String(html`
    <div class="hero"><h1>${L('İkna ve Sosyal Zekâ', 'Persuasion & Social Intelligence')}</h1><p class="lede">${L('İkna ilkelerini şeffaf ve saygılı biçimde kullanmayı — ve manipülasyonu tanımayı — öğren. Kanıt düzeyi her zaman ayrılır: güçlü bulgu, bağlama bağlı bulgu, tartışmalı iddia.', 'Learn to use persuasion transparently and respectfully — and to recognise manipulation. Evidence levels are always separated: strong, context-dependent, contested.')}</p></div>
    <a class="card feature hover" href="#/persuasion/manipulation" style="text-decoration:none;color:inherit;display:block;margin-bottom:16px"><div class="caps">${L('Savunma', 'Defence')}</div><h2 style="margin-top:6px">${L('Manipülasyon dedektörü', 'Manipulation detector')}</h2><p class="ink2">${L('Bir mesajı, teklifi ya da e-postayı yapıştır; baskı taktiklerini, yanıltıcı çerçeveleri ve sahte aciliyeti işaretlesin.', 'Paste a message, offer or email; it flags pressure tactics, misleading frames and false urgency.')}</p></a>
    <div class="grid gauto">${PERSUASION_TOPICS.map(([id, tr, en]) => { const ch = MAP[id] || []; return html`<a class="card hover" href="#/persuasion/topic/${id}" style="text-decoration:none;color:inherit"><h3>${L(tr, en)}</h3><div class="small muted">${ch.length ? L(`Yes!: ${ch.length} bölüm`, `Yes!: ${ch.length} chapters`) : L('Kitapta ayrı bölüm yok', 'No dedicated chapter in Yes!')}</div></a>`; })}</div>`);
}

function topic(el, id) {
  const t = PERSUASION_TOPICS.find((x) => x[0] === id) || PERSUASION_TOPICS[0];
  const chs = (MAP[id] || []).map((n) => YES[n - 1]);
  el.innerHTML = String(html`<a class="btn ghost small" href="#/persuasion">${icon('back')}${L('İkna', 'Persuasion')}</a>
    <div class="hero"><h1>${L(t[1], t[2])}</h1></div>
    ${chs.length ? html`<div class="section-title"><h3>${L('Kitabındaki bölümler', 'Chapters in your book')}</h3>${srcBadge('B')}</div>
      <div class="stack">${chs.map((c) => html`<a class="card hover" href="#/masterclass/yes/${c.n}" style="text-decoration:none;color:inherit;display:block"><div class="caps">Yes! · ${L('Bölüm', 'Chapter')} ${c.n}</div><h3 style="margin-top:4px">${c.title}</h3><p class="serif small">${L(c.findingTr, c.findingEn)}</p></a>`)}</div>` : html`<div class="notice">${L('Yes! kitabında bu konuya ayrılmış bir bölüm yok. Aşağıdaki ders genel bilgidir ve öyle işaretlenir.', 'Yes! has no chapter dedicated to this topic. The lesson below is general knowledge and labelled as such.')}</div>`}
    <div class="section-title"><h3>${L('Kanıt düzeyiyle ders', 'Lesson with evidence levels')}</h3></div>
    <button class="btn" id="go">${icon('spark')}${L('Dersi oluştur', 'Generate the lesson')}</button><div class="card" id="o" style="margin-top:12px;display:none"></div>`);
  $('#go', el).onclick = () => { const o = $('#o', el); o.style.display = ''; runAI(o, { system: 'You are VERBUM\'s Persuasion Coach: research-literate, ethical, sceptical of pop psychology.', prompt: `Teach "${t[2]}". Structure: mechanism; what the evidence supports, classified as STRONG / CONTEXT-DEPENDENT / CONTESTED / POPULAR BUT WEAK (be honest about replication problems where you know of them, and say when you are unsure); ethical use; how it is abused (manipulation signs); one practical exercise. ${chs.length ? 'The user\'s book Yes! covers it in chapters ' + chs.map((c) => c.n).join(', ') + ' — refer to them by number only; do not invent their content.' : ''}` }); };
}

function manip(el) {
  el.innerHTML = String(html`<a class="btn ghost small" href="#/persuasion">${icon('back')}${L('İkna', 'Persuasion')}</a>
    <div class="hero"><h1>${L('Manipülasyon dedektörü', 'Manipulation detector')}</h1></div>
    <div class="card"><textarea class="input" id="t" style="min-height:150px" placeholder="${L('Bir satış mesajı, e-posta, reklam ya da konuşma metni…', 'A sales message, email, ad or conversation…')}"></textarea><button class="btn primary" id="go" style="margin-top:10px">${L('Analiz et', 'Analyse')}</button></div>
    <div class="card" id="o" style="margin-top:12px;display:none"></div>`);
  $('#go', el).onclick = () => { const v = $('#t', el).value.trim(); if (!v) return; const o = $('#o', el); o.style.display = ''; runAI(o, { system: 'You are VERBUM\'s Persuasion Coach, defensive mode.', prompt: `Analyse this text for influence techniques. For each: quote the phrase, name the technique, say whether its use here is transparent/legitimate or manipulative (false scarcity, fake social proof, guilt, foot-in-the-door pressure, misleading anchor, etc.), and how to respond. End with an overall risk rating and a calm reply the reader could send.\n\n${v}` }); };
}
