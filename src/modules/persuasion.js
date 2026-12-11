import { html, raw, $, esc } from '../core/util.js';
import { aiJSON, aiReady } from '../ai/client.js';
import { configureAI } from './shared.js';
import { L, toast, setContext } from '../core/state.js';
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
  setContext({ label: L('İkna', 'Persuasion') + ' · ' + L(t[1], t[2]), lesson: L(t[1], t[2]) });
  el.innerHTML = String(html`<a class="btn ghost small" href="#/persuasion">${icon('back')}${L('İkna', 'Persuasion')}</a>
    <div class="hero"><h1>${L(t[1], t[2])}</h1></div>
    ${chs.length ? html`<div class="section-title"><h3>${L('Kitabındaki bölümler', 'Chapters in your book')}</h3>${srcBadge('B')}</div>
      <div class="stack">${chs.map((c) => html`<a class="card hover" href="#/masterclass/yes/${c.n}" style="text-decoration:none;color:inherit;display:block"><div class="caps">Yes! · ${L('Bölüm', 'Chapter')} ${c.n}</div><h3 style="margin-top:4px">${c.title}</h3><p class="serif small">${L(c.findingTr, c.findingEn)}</p></a>`)}</div>` : html`<div class="notice">${L('Yes! kitabında bu konuya ayrılmış bir bölüm yok. Aşağıdaki ders genel bilgidir ve öyle işaretlenir.', 'Yes! has no chapter dedicated to this topic. The lesson below is general knowledge and labelled as such.')}</div>`}
    <div class="section-title"><h3>${L('Kanıt düzeyiyle ders', 'Lesson with evidence levels')}</h3></div>
    <button class="btn" id="go">${icon('spark')}${L('Dersi oluştur', 'Generate the lesson')}</button><div class="card" id="o" style="margin-top:12px;display:none"></div>`);
  $('#go', el).onclick = () => { const o = $('#o', el); o.style.display = ''; runAI(o, { system: 'You are VERBUM\'s Persuasion Coach: research-literate, ethical, sceptical of pop psychology.', prompt: `Teach "${t[2]}". Structure: mechanism; what the evidence supports, classified as STRONG / CONTEXT-DEPENDENT / CONTESTED / POPULAR BUT WEAK (be honest about replication problems where you know of them, and say when you are unsure); ethical use; how it is abused (manipulation signs); one practical exercise. ${chs.length ? 'The user\'s book Yes! covers it in chapters ' + chs.map((c) => c.n).join(', ') + ' — refer to them by number only; do not invent their content.' : ''}` }); };
}

// Deterministic pressure signals — counted, not judged.
const PRESSURE = {
  urgency: ['hemen', 'acele', 'son gün', 'son şans', 'bugün', 'şimdi', 'derhal', 'süre doluyor', 'kaçırma', 'now', 'today only', 'last chance', 'hurry', 'urgent', 'immediately', 'expires', 'deadline', 'don’t miss', "don't miss", 'act now'],
  scarcity: ['sınırlı', 'son ', 'tükeniyor', 'kalmadı', 'yalnızca', 'sadece', 'özel', 'limited', 'only', 'exclusive', 'few left', 'selling out', 'while supplies'],
  social: ['herkes', 'binlerce', 'çoğu kişi', 'en çok satan', 'everyone', 'thousands', 'most people', 'best-selling', 'bestselling', 'join'],
  authority: ['uzman', 'doktor', 'bilim', 'onaylı', 'resmi', 'expert', 'doctor', 'scientist', 'certified', 'official', 'approved'],
};
function pressureSignals(text) {
  const low = ' ' + text.toLocaleLowerCase('tr-TR') + ' ', out = [];
  const names = { urgency: L('Aciliyet', 'Urgency'), scarcity: L('Kıtlık', 'Scarcity'), social: L('Sosyal kanıt', 'Social proof'), authority: L('Otorite', 'Authority') };
  for (const [k, terms] of Object.entries(PRESSURE)) { const hit = terms.filter((t) => low.includes(t)); if (hit.length) out.push([names[k], hit]); }
  const caps = (text.match(/\b[A-ZÇĞİÖŞÜ]{4,}\b/g) || []).length, bangs = (text.match(/!/g) || []).length;
  if (caps >= 2) out.push([L('Büyük harfle vurgu', 'All-caps emphasis'), [`×${caps}`]]);
  if (bangs >= 3) out.push([L('Ünlem yoğunluğu', 'Exclamation density'), [`×${bangs}`]]);
  return out;
}
function manip(el) {
  globalThis.verbumCrumb?.(L('Manipülasyon dedektörü', 'Manipulation detector'));
  el.innerHTML = String(html`<a class="btn ghost small" href="#/persuasion">${icon('back')}${L('İkna', 'Persuasion')}</a>
    <div class="hero" style="margin:var(--s-4) 0 var(--s-6)"><h1>${L('Manipülasyon dedektörü', 'Manipulation detector')}</h1><p class="lede">${L('Bir satış mesajı, e-posta ya da teklif yapıştır. Etki teknikleri metnin içinde işaretlenir; her biri meşru mu, manipülatif mi, belirsiz mi diye ayrılır.', 'Paste a sales message, email or offer. Influence techniques are marked in place, each classed as legitimate, manipulative or unclear.')}</p></div>
    <div class="card"><textarea class="input" id="t" data-draft="manip" style="min-height:150px" placeholder="${L('Bir satış mesajı, e-posta, reklam ya da konuşma metni…', 'A sales message, email, ad or conversation…')}"></textarea>
      <div class="row" style="margin-top:10px;flex-wrap:wrap"><button class="btn primary" id="go">${icon('scan')}${L('Analiz et', 'Analyse')}</button><span class="tiny muted">${L('Alıntılar metinde birebir doğrulanır.', 'Quotes are verified verbatim against the text.')}</span></div></div>
    <div id="o" style="margin-top:var(--s-4)"></div>`);
  $('#go', el).onclick = async () => {
    const v = $('#t', el).value.trim(), o = $('#o', el); if (!v) { toast(L('Önce bir metin yapıştır.', 'Paste a text first.'), 'warn'); return; }
    const sig = pressureSignals(v);
    const sigBox = sig.length ? html`<div class="card"><div class="row between"><span class="eyebrow">${L('Baskı sinyalleri', 'Pressure signals')}</span><span class="tiny muted">${L('kural tabanlı · AI değil', 'rule-based · not AI')}</span></div><ul class="diag-list" style="margin-top:8px">${sig.map(([n, h]) => html`<li class="warn"><span>${n}</span><span class="tiny muted">${h.slice(0, 6).join(' · ')}</span></li>`)}</ul><p class="tiny muted" style="margin:8px 0 0">${L('Bir kelimenin geçmesi tek başına manipülasyon demek değildir.', 'A word appearing is not manipulation by itself.')}</p></div>` : '';
    if (!(await aiReady())) { o.innerHTML = String(html`${configureAI()}${sigBox}`); return; }
    o.innerHTML = String(html`<div class="card"><span class="spinner"></span> ${L('Analiz ediliyor…', 'Analysing…')}</div>`);
    let r;
    try {
      r = await aiJSON({ feature: 'manipulation', maxTokens: 1800, system: 'You are VERBUM\'s Persuasion Coach in defensive mode: fair, precise, never alarmist. Persuasion is not manipulation; distinguish them.',
        prompt: `Analyse the text for influence techniques. Return JSON: {"items": [{"quote": exact contiguous substring copied character-for-character from the text, "technique": name (e.g. false scarcity, fake social proof, guilt, foot-in-the-door, misleading anchor, authority, reciprocity), "use": "legitimate" | "manipulative" | "unclear", "why": one sentence, "response": one sentence on how to respond}], "risk": "low" | "medium" | "high", "summary": two sentences, "reply": a calm reply the reader could send}. Max 10 items. Write why/response/summary/reply in ${L('Turkish', 'English')}. Do not invent quotes.\n\nTEXT:\n${v}` });
    } catch (e) { o.innerHTML = String(html`<div class="notice bad">${e.message || e}</div>${sigBox}`); return; }
    const items = Array.isArray(r?.items) ? r.items : [], low = v.toLocaleLowerCase('tr-TR'), found = []; let dropped = 0;
    for (const it of items) { const q = String(it?.quote || '').trim(); let i = q ? v.indexOf(q) : -1; if (i < 0 && q) i = low.indexOf(q.toLocaleLowerCase('tr-TR')); if (i < 0) { dropped++; continue; } found.push({ start: i, end: i + q.length, tech: String(it.technique || '?'), use: ['legitimate', 'manipulative', 'unclear'].includes(it.use) ? it.use : 'unclear', why: String(it.why || ''), resp: String(it.response || '') }); }
    const marks = []; let last = -1; [...found].sort((a, b) => a.start - b.start).forEach((f) => { if (f.start >= last) { marks.push(f); last = f.end; } });
    let pos = 0, body = ''; marks.forEach((m) => { body += esc(v.slice(pos, m.start)) + `<mark class="mp-mark u-${m.use}" title="${esc(m.tech)}">${esc(v.slice(m.start, m.end))}<sup>${found.indexOf(m) + 1}</sup></mark>`; pos = m.end; }); body += esc(v.slice(pos));
    const USE = { legitimate: L('meşru / şeffaf', 'legitimate / transparent'), manipulative: L('manipülatif', 'manipulative'), unclear: L('belirsiz', 'unclear') };
    const risk = ['low', 'medium', 'high'].includes(r?.risk) ? r.risk : null, RISK = { low: L('Düşük risk', 'Low risk'), medium: L('Orta risk', 'Medium risk'), high: L('Yüksek risk', 'High risk') };
    o.innerHTML = String(html`<div class="grid g2 an-grid"><div class="stack" style="gap:var(--s-3)"><div class="card"><div class="row between"><span class="eyebrow">${L('Metin', 'Text')}</span>${risk ? html`<span class="risk r-${risk}">${RISK[risk]}</span>` : ''}</div><div class="an-text">${raw(body.replace(/\n/g, '<br>'))}</div>
        <div class="row tiny" style="gap:12px;margin-top:10px;flex-wrap:wrap">${Object.entries(USE).map(([k, t]) => html`<span><i class="dot u-${k}"></i>${t}</span>`)}</div></div>${sigBox}</div>
      <div class="stack" style="gap:var(--s-3)"><div class="card"><div class="row between"><span class="eyebrow">${L('Teknikler', 'Techniques')}</span>${srcBadge('AI')}</div>
        ${r?.summary ? html`<p class="small" style="margin:8px 0">${r.summary}</p>` : ''}
        ${found.length ? html`<ol class="an-list">${found.map((f) => html`<li><div><strong>${f.tech}</strong> <span class="chip u-${f.use}">${USE[f.use]}</span></div><div class="small serif">“${v.slice(f.start, f.end)}”</div>${f.why ? html`<div class="small ink2">${f.why}</div>` : ''}${f.resp ? html`<div class="small"><span class="muted">${L('Yanıt:', 'Response:')}</span> ${f.resp}</div>` : ''}</li>`)}</ol>` : html`<p class="small muted">${L('Doğrulanabilir bir etki tekniği bulunamadı.', 'No verifiable influence technique was found.')}</p>`}
        ${dropped ? html`<p class="tiny muted">${L(`${dropped} bulgu, alıntısı metinde bulunamadığı için gösterilmedi.`, `${dropped} finding(s) hidden: quote not found in the text.`)}</p>` : ''}</div>
        ${r?.reply ? html`<div class="card"><div class="row between"><span class="eyebrow">${L('Sakin bir yanıt taslağı', 'A calm reply draft')}</span><button class="icon-btn" id="mpCopy" aria-label="${L('Kopyala', 'Copy')}">${icon('copy')}</button></div><p class="serif" style="margin:8px 0 0" id="mpReply">${r.reply}</p></div>` : ''}</div></div>`);
    $('#mpCopy', o) && ($('#mpCopy', o).onclick = async () => { try { await navigator.clipboard.writeText($('#mpReply', o).textContent); toast(L('Kopyalandı.', 'Copied.'), 'ok', 1200); } catch { toast(L('Pano erişimi yok.', 'Clipboard not available.'), 'bad'); } });
  };
}
