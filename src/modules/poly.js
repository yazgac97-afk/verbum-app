// POLYGLOT ACADEMY — comparative learning across Turkish, English, French, Italian and Spanish,
// the consolidated multilingual dashboard and the Language Pack Center (#/poly/<section>).
import { html, raw, $, $$, md, shuffle, pick } from '../core/util.js';
import { L, state, toast, setContext } from '../core/state.js';
const pctx = (extra) => setContext({ ...(state.context || {}), text: undefined, ...extra });
import { icon, spinner } from '../ui/components.js';
import { db } from '../core/db.js';
import { ai, aiReady, AIError } from '../ai/client.js';
import { configureAI } from './shared.js';
import { saveNote } from '../core/notebook.js';
import { academy, academyName, ACADEMIES, LANG_ACADEMIES, langName } from '../academies/registry.js';
import { getProfile, wordStates, mistakes, recurring, recordMistake } from '../academies/profile.js';
import { pack, packList, packEnabled, setPackEnabled, freqList } from '../academies/packs.js';
import { sayOnce, toDeck, provenance } from '../academies/kit.js';
import { conjugate, VERB_COMPARE, withPronoun } from '../academies/conj.js';

const SECS = [['home', 'chart', 'Panel', 'Dashboard'], ['compare', 'grid', 'Kavram karşılaştırma', 'Concept comparison'], ['romance', 'layers', 'Romans Laboratuvarı', 'Romance Lab'], ['falsefriends', 'warn', 'Yalancı Eşler', 'False Friends'], ['etym', 'tree', 'Çok dilli etimoloji', 'Multilingual etymology'], ['professor', 'spark', 'Polyglot profesörü', 'Polyglot professor'], ['packs', 'download', 'Dil Paketi Merkezi', 'Language Pack Center']];
const LC = ['tr', 'en', 'fr', 'it', 'es'];

export async function render(el, params) {
  const sec = SECS.find((s) => s[0] === params[0])?.[0] || 'home';
  const a = academy('poly');
  if (state.settings.academy !== 'poly' && sec !== 'packs') { const { setSetting } = await import('../core/state.js'); await setSetting('academy', 'poly', { silent: true }); document.dispatchEvent(new CustomEvent('verbum:academy', { detail: { id: 'poly' } })); }
  document.documentElement.style.setProperty('--academy', a.accent);
  const name = L(...SECS.find((s) => s[0] === sec).slice(2));
  globalThis.verbumCrumb?.(name);
  setContext({ label: `${academyName(a)} · ${name}` });
  el.innerHTML = String(html`<div class="la-head" style="--academy:${a.accent}"><div class="row" style="gap:10px;align-items:center"><span class="ac-code" aria-hidden="true">${a.code}</span><div class="grow"><div class="eyebrow">${L(...a.sub)}</div><h1 class="la-title">${academyName(a)}</h1></div></div>
    <nav class="pill-tabs la-nav" aria-label="${L('Bölümler', 'Sections')}">${SECS.map(([id, ic, tr, en]) => html`<a class="chip ${sec === id ? 'on' : ''}" href="#/poly/${id}" ${sec === id ? raw('aria-current="page"') : ''}>${icon(ic)}${L(tr, en)}</a>`)}</nav></div><div id="pb"></div>`);
  const body = $('#pb', el);
  const P = pack('poly');
  await ({ home, compare, romance, falsefriends, etym, professor, packs }[sec])(body, Object.values(params).slice(1), P);
}

// Consolidated multilingual dashboard (spec: per-language and combined view).
async function home(el) {
  const [cards, revlog] = await Promise.all([db.all('cards'), db.all('revlog')]);
  const now = new Date(), since = Date.now() - 30 * 864e5;
  const cardLang = new Map(cards.map((c) => [c.id, c.lang || 'tr']));
  const rows = [];
  for (const l of LC) {
    const mine = cards.filter((c) => (c.lang || 'tr') === l);
    const prof = l === 'tr' ? null : await getProfile(l);
    const ws = l === 'tr' ? [] : [...(await wordStates(l)).values()];
    const rec = l === 'tr' ? [] : recurring(await mistakes(l)).filter((r) => r.recurring);
    rows.push({ l, cards: mine.length, due: mine.filter((c) => !c.suspended && new Date(c.fsrs.due) <= now).length, revs: revlog.filter((r) => cardLang.get(r.card) === l && new Date(r.at).getTime() >= since).length, known: ws.filter((s) => s.state === 'known').length, learning: ws.filter((s) => s.state === 'learning').length, level: prof?.level || '—', src: prof?.levelSource, rec: rec.length });
  }
  pctx({ text: rows.map((r) => `${r.l}: level ${r.level}, cards ${r.cards}, due ${r.due}, reviews 30d ${r.revs}, known ${r.known}, learning ${r.learning}, recurring weak spots ${r.rec}`).join('\n') });
  const tot = rows.reduce((a, r) => ({ cards: a.cards + r.cards, due: a.due + r.due, revs: a.revs + r.revs }), { cards: 0, due: 0, revs: 0 });
  el.innerHTML = String(html`<div class="kpis"><div class="kpi"><div class="l">${L('Tüm kartlar', 'All cards')}</div><div class="v">${tot.cards}</div></div><a class="kpi" href="#/review"><div class="l">${L('Bekleyen tekrar (tüm diller)', 'Due (all languages)')}</div><div class="v">${tot.due}</div></a><div class="kpi"><div class="l">${L('30 günde tekrar', 'Reviews, 30 days')}</div><div class="v">${tot.revs}</div></div></div>
    <div class="md-table-wrap"><table class="md-table"><thead><tr><th>${L('Dil', 'Language')}</th><th>${L('Seviye', 'Level')}</th><th>${L('Kart', 'Cards')}</th><th>${L('Bekleyen', 'Due')}</th><th>${L('30 gün tekrar', 'Reviews 30d')}</th><th>${L('Bilinen / öğrenilen', 'Known / learning')}</th><th>${L('Tekrarlayan zayıflık', 'Recurring weak spots')}</th><th></th></tr></thead>
      <tbody>${rows.map((r) => html`<tr><td><b>${langName(r.l)}</b></td><td>${r.level}${r.src === 'placement' ? '*' : ''}</td><td>${r.cards}</td><td>${r.due}</td><td>${r.revs}</td><td>${r.l === 'tr' ? '—' : `${r.known} / ${r.learning}`}</td><td>${r.l === 'tr' ? '—' : r.rec}</td><td>${r.due ? html`<a class="btn sm" href="#/review/lang/${r.l}">${L('Tekrar', 'Review')}</a>` : ''} <a class="btn sm ghost" href="${r.l === 'tr' ? '#/today' : '#/la/' + r.l}">${L('Aç', 'Open')}</a></td></tr>`)}</tbody></table></div>
    <p class="tiny muted">* ${L('seviye sınavı tahmini', 'placement-test estimate')} · ${L('Türkçe akademisinin kelime durumları kendi modülünde izlenir.', 'The Turkish academy tracks word states in its own module.')}</p>
    <div class="grid gauto-s" style="margin-top:var(--s-5)">${SECS.slice(1).map(([id, ic, tr, en]) => html`<a class="card hover la-tile" href="#/poly/${id}">${icon(ic)}<b>${L(tr, en)}</b></a>`)}<a class="card hover la-tile" href="#/la/fr/conj/compare">${icon('grid')}<b>${L('Çok dilli çekim karşılaştırması', 'Multilingual conjugation comparison')}</b></a></div>`);
}

async function compare(el, params, P) {
  let q = params[0] || '';
  // Phones show two languages first (Türkçe + one chosen language); wider screens show all five. Headers stay put.
  const NAMES = ['Türkçe', 'English', 'Français', 'Italiano', 'Español'];
  let pair = Number(sessionStorage.getItem('vpolyPair') || 1), all = !matchMedia('(max-width: 599px)').matches || sessionStorage.getItem('vpolyAll') === '1';
  const draw = () => {
    const list = P.concepts.filter((c) => !q || c.slice(0, 5).join(' ').toLocaleLowerCase('tr').includes(q.toLocaleLowerCase('tr')));
    pctx({ text: list.slice(0, 40).map((c) => `${c[0]}: EN ${c[1]} | FR ${c[2]} | IT ${c[3]} | ES ${c[4]} — ${c[5]}`).join('\n') });
    const cols = all ? [1, 2, 3, 4] : [pair];
    $('#ctl', el).innerHTML = String(html`<div class="row" style="gap:6px;flex-wrap:wrap;align-items:center">${all ? '' : html`<div class="seg" role="radiogroup" aria-label="${L('Karşılaştırılan dil', 'Language compared')}">${[1, 2, 3, 4].map((i) => html`<button data-pair="${i}" class="${pair === i ? 'on' : ''}" role="radio" aria-checked="${pair === i}">${['', 'EN', 'FR', 'IT', 'ES'][i]}</button>`)}</div>`}
      <button class="btn ghost sm" id="allT" aria-pressed="${all}">${all ? L('İki dil göster', 'Show two languages') : L('Tüm diller', 'All languages')}</button><span class="tiny muted">${L(`${list.length} kavram`, `${list.length} concepts`)}</span></div>`);
    $('#ct', el).innerHTML = String(html`<table class="md-table poly-tbl"><thead><tr><th>Türkçe</th>${cols.map((i) => html`<th>${NAMES[i]}</th>`)}</tr></thead><tbody>${list.map((c) => html`<tr><td><b>${c[0]}</b></td>${cols.map((i) => html`<td><button class="linkish" data-say="${P.concepts.indexOf(c)}:${i}" lang="${LC[i]}">${c[i]}</button></td>`)}</tr><tr class="sub"><td colspan="${cols.length + 1}" class="tiny muted"><span class="badge plain rel-badge">${L('Ortak köken / ses değişimi', 'Common origin / sound change')}</span> ${c[5]}</td></tr>`)}</tbody></table>`);
    $$('[data-say]', el).forEach((b) => (b.onclick = () => { const [r, i] = b.dataset.say.split(':').map(Number); sayOnce(P.concepts[r][i].replace(/\s*\(.*?\)/g, ''), LC[i]); }));
    $$('[data-pair]', el).forEach((b) => (b.onclick = () => { pair = Number(b.dataset.pair); sessionStorage.setItem('vpolyPair', pair); draw(); }));
    $('#allT', el).onclick = () => { all = !all; sessionStorage.setItem('vpolyAll', all ? '1' : '0'); draw(); };
  };
  el.innerHTML = String(html`<p class="small muted">${provenance('editorial')} ${L('Her satırın altında kısa köken/ses değişimi notu vardır. Kelimeye dokununca o dilde okunur.', 'Each row has a short origin/sound-change note. Tap a word to hear it in that language.')}</p>
    <div class="search-field" style="margin:8px 0">${icon('search')}<input class="input" id="cq" value="${q}" aria-label="${L('Kavram ara', 'Search concept')}" placeholder="${L('Kavram ara (ör. gece, book)…', 'Search a concept (e.g. night, livre)…')}"></div><div id="ctl" style="margin-bottom:8px"></div><div class="md-table-wrap poly-wrap" id="ct"></div>`);
  $('#cq', el).oninput = (e) => { q = e.target.value; draw(); };
  draw();
}

async function romance(el, params, P) {
  const t = P.tables.find((x) => x.id === params[0]) || null;
  pctx({ text: t ? `${t.t}\n${t.cols.join(' | ')}\n${t.rows.map((r) => r.join(' | ')).join('\n')}\n${t.note}` : P.tables.map((x) => x.t + ': ' + x.note).join('\n') });
  if (!t) {
    el.innerHTML = String(html`<p class="small">${L('Fransızca, İtalyanca ve İspanyolcayı birlikte öğrenmek, ortak Latince kökeni ve sistematik farkları görünce hızlanır. Her tablo bir dil bilgisi alanını üç dilde yan yana koyar.', 'Learning French, Italian and Spanish together speeds up once you see their shared Latin origin and systematic differences. Each table puts one area side by side in all three.')}</p>
      <div class="grid g2">${P.tables.map((x) => html`<a class="card hover" href="#/poly/romance/${x.id}"><b>${x.t}</b><div class="small muted">${x.note}</div></a>`)}<a class="card hover" href="#/la/fr/conj/compare"><b>${L('Fiil çekimi karşılaştırması', 'Verb conjugation comparison')}</b><div class="small muted">${L('Aynı fiil üç dilde, canlı çekim motoruyla.', 'The same verb in three languages, from the live conjugation engine.')}</div></a></div>
      <h2 class="section-title">${L('Hızlı fiil karşılaştırması', 'Quick verb comparison')}</h2><div class="md-table-wrap"><table class="md-table"><thead><tr><th>Türkçe</th><th>Français</th><th>Italiano</th><th>Español</th></tr></thead><tbody>${VERB_COMPARE.map((r) => html`<tr><td>${r[0]}</td>${[['fr', 1], ['it', 2], ['es', 3]].map(([l, i]) => { const inf = r[i].split(' / ')[0]; const c = conjugate(l, inf); const t0 = { fr: 'present', it: 'presente', es: 'presente' }[l]; return html`<td><b lang="${l}">${r[i]}</b><div class="tiny muted" lang="${l}">${c ? withPronoun(l, 0, c.tenses[t0][0], t0) : ''}</div></td>`; })}</tr>`)}</tbody></table></div>`);
    return;
  }
  el.innerHTML = String(html`<a class="btn ghost sm" href="#/poly/romance">${icon('back')}${L('Romans Laboratuvarı', 'Romance Lab')}</a><h2>${t.t}</h2>
    <div class="md-table-wrap"><table class="md-table"><thead><tr>${t.cols.map((c) => html`<th>${c}</th>`)}</tr></thead><tbody>${t.rows.map((r) => html`<tr>${r.map((c, i) => html`<td lang="${['', 'fr', 'it', 'es'][i] || ''}">${c}</td>`)}</tr>`)}</tbody></table></div><div class="notice" style="margin-top:10px">${icon('bulb')}<div>${t.note}</div></div>`);
}

async function falsefriends(el, params, P) {
  const ff = P.falseFriends;
  if (params[0] === 'quiz') {
    let right = 0, n = 0;
    const step = () => {
      const f = pick(ff); const opts = shuffle([f[3], ...shuffle(ff.filter((x) => x[3] !== f[3])).slice(0, 3).map((x) => x[3])]);
      el.innerHTML = String(html`<a class="btn ghost sm" href="#/poly/falsefriends">${icon('back')}${L('Liste', 'List')}</a><div class="card" style="margin-top:8px"><div class="small muted">${right}/${n}</div><p class="la-q"><span class="badge">${f[1].toUpperCase()}</span> <b lang="${f[1]}">${f[0]}</b> <span class="muted small">(${L('benzediği', 'looks like')}: ${f[2]})</span></p><p class="small">${L('Gerçek anlamı nedir?', 'What does it really mean?')}</p>
        <div class="options">${opts.map((o, k) => html`<button class="option" data-o="${o}"><span class="key">${k + 1}</span>${o}</button>`)}</div><div id="fb"></div></div>`);
      $$('[data-o]', el).forEach((b) => (b.onclick = () => { n++; const ok = b.dataset.o === f[3]; if (ok) right++; else recordMistake(f[1], 'falsefriend', f[0], b.dataset.o); $$('[data-o]', el).forEach((x) => { x.disabled = true; x.classList.add(x.dataset.o === f[3] ? 'right' : x === b ? 'wrong' : 'dim'); }); $('#fb', el).innerHTML = String(html`<div class="feedback ${ok ? 'ok' : ''}"><p class="small">${f[4] !== '—' ? html`${L('Benzediği anlam için', 'For the look-alike meaning use')}: <b>${f[4]}</b>. ` : ''}${f[5]}</p><button class="btn sm primary" id="nx">${L('Sonraki', 'Next')}</button></div>`); $('#nx', el).onclick = step; }));
    };
    return step();
  }
  const lf = params[0] || '';
  const list = ff.filter((f) => !lf || f[1] === lf);
  pctx({ text: list.map((f) => `${f[1]} ${f[0]} looks like ${f[2]} but means ${f[3]}${f[4] !== '—' ? '; use ' + f[4] : ''}`).join('\n') });
  const guessFirst = sessionStorage.getItem('vffShow') !== '1';
  const trap = (f) => (String(f[4]).match(/\(([^)]+)\)/) || [])[1];
  el.innerHTML = String(html`<div class="row between" style="margin-bottom:10px;flex-wrap:wrap;gap:8px"><div class="chips">${['', 'fr', 'it', 'es'].map((l) => html`<a class="chip ${lf === l ? 'on' : ''}" href="#/poly/falsefriends/${l}">${l ? langName(l) : L('Tümü', 'All')}</a>`)}</div><div class="row" style="gap:6px"><button class="btn sm ghost" id="ffMode">${guessFirst ? L('Anlamları hep göster', 'Always show meanings') : L('Önce anlamı seç', 'Choose the meaning first')}</button><a class="btn sm primary" href="#/poly/falsefriends/quiz">${icon('goal')}${L('Sına', 'Quiz')}</a></div></div>
    <p class="tiny muted"><span class="badge plain rel-badge">${L('Biçim/ses benzerliği · anlam farklı', 'Form/sound similarity · different meaning')}</span> ${L('Yalancı eşler birbirine benzer ama aynı anlama gelmez. Ortak köken ayrı bir bilgidir; hafıza ipuçları dilbilimsel köken iddia etmez.', 'False friends look alike but do not mean the same. Common origin is separate information; memory hints make no linguistic claim.')}</p>
    <div class="card">${list.map((f) => html`<div class="list-row ff-row" style="align-items:flex-start"><span class="badge">${f[1].toUpperCase()}</span><div class="grow"><b lang="${f[1]}">${f[0]}</b> <span class="small muted">≠ ${f[2]}</span>${guessFirst && trap(f) ? html`<div class="ff-guess" data-ff="${ff.indexOf(f)}"><span class="tiny muted">${L('Ne demek?', 'What does it mean?')}</span> ${shuffle([f[3], trap(f)]).map((o) => html`<button class="chip sm" data-g="${o}">${o}</button>`)}</div><div class="ff-ans" hidden>` : html`<div>`}<div class="small">${f[3]}</div>${f[4] !== '—' ? html`<div class="tiny muted">${L('Doğrusu', 'Use instead')}: ${f[4]}</div>` : ''}${f[5] ? html`<div class="tiny muted">${f[5]}</div>` : ''}</div></div><button class="icon-btn" data-card="${ff.indexOf(f)}" aria-label="${L('Karta ekle', 'Add card')}">${icon('plus')}</button></div>`)}</div>`);
  $('#ffMode', el).onclick = () => { sessionStorage.setItem('vffShow', guessFirst ? '1' : '0'); falsefriends(el, params, P); };
  $$('.ff-guess', el).forEach((g) => g.addEventListener('click', (e) => {
    const b = e.target.closest('[data-g]'); if (!b) return; const f = ff[g.dataset.ff], ok = b.dataset.g === f[3];
    $$('[data-g]', g).forEach((x) => { x.disabled = true; x.classList.add(x.dataset.g === f[3] ? 'on' : x === b ? 'bad' : 'dim'); });
    g.insertAdjacentHTML('beforeend', String(html` <span class="tiny ${ok ? 'ok-t' : 'warn-t'}">${ok ? L('Doğru', 'Right') : L('Tuzak: benzediği kelimenin anlamı', 'Trap: the look-alike’s meaning')}</span>`));
    if (!ok) recordMistake(f[1], 'falsefriend', f[0], b.dataset.g);
    g.nextElementSibling.hidden = false;
  }));
  $$('[data-card]', el).forEach((b) => (b.onclick = () => { const f = ff[b.dataset.card]; toDeck({ lang: f[1], sub: 'vocab', front: `${f[0]} (≠ ${f[2]})`, back: `${f[3]}${f[4] !== '—' ? '\n→ ' + f[4] : ''}`, ref: `poly:ff:${f[1]}:${f[0]}` }); }));
}

async function etym(el, _p, P) {
  pctx({ text: P.etym.map((f) => `Lat. ${f.root} (${f.meaning}): ` + f.words.map((w) => `${w[0]} ${w[1]}`).join(', ')).join('\n') });
  el.innerHTML = String(html`<p class="small muted">${provenance('editorial')} ${L('Yalnız yerleşik Latince etimolojiler. Daha ayrıntılı köken zinciri için kelimeyi Etimoloji Atlası’nda ya da ilgili akademinin Etimoloji bölümünde ara (Wiktionary verisi).', 'Only well-established Latin etyma. For a detailed origin chain search the word in the Etymology Atlas or the academy’s Etymology section (Wiktionary data).')}</p>
    <div class="grid g2">${P.etym.map((f) => html`<div class="card"><div class="eyebrow">Lat. ${f.root} — ${f.meaning}</div>${f.words.map(([l, w, tr]) => html`<div class="list-row"><span class="badge plain">${l.toUpperCase()}</span><span class="grow"><b lang="${l}">${w}</b> <span class="small muted">${tr}</span></span>${l === 'tr' ? '' : html`<a class="icon-btn sm" href="#/la/${l}/etym/${encodeURIComponent(w.split(' ')[0])}" aria-label="${L('Kökeni aç', 'Open origin')}">${icon('tree')}</a>`}</div>`)}</div>`)}</div>`);
}

async function professor(el) {
  const profs = await Promise.all(LANG_ACADEMIES.map(async (l) => [l, (await getProfile(l)).level]));
  const system = `You are a polyglot professor of comparative linguistics for a Turkish-speaking adult who studies English, French, Italian and Spanish (levels: ${profs.map(([l, v]) => `${l} ${v}`).join(', ')}). Explain in Turkish unless asked otherwise. Compare structures across the languages (and with Turkish), point out false friends and interference (e.g. mixing Italian and Spanish), and give parallel examples in a table when useful. Only state etymologies you are confident are established.`;
  let msgs = []; const key = 'vprof:poly';
  try { msgs = JSON.parse(sessionStorage.getItem(key) || '[]'); } catch {}
  el.innerHTML = String(html`${(await aiReady()) ? '' : configureAI()}<div class="chips" style="margin-bottom:8px">${[L('İtalyanca ve İspanyolcada geçmiş zamanları karşılaştır', 'Compare past tenses in Italian and Spanish'), L('Fransızca subjonctif ile İspanyolca subjuntivo farkları', 'Differences between French subjonctif and Spanish subjuntivo'), L('Türkçedeki Fransızca kökenli kelimelerde anlam kaymaları', 'Meaning shifts in French loanwords in Turkish')].map((s) => html`<button class="chip" data-sug="${s}">${s}</button>`)}</div>
    <div class="chat-shell"><div class="chat" id="chat" aria-live="polite"></div><form class="composer" id="pf"><textarea class="input" id="pi" rows="2" aria-label="${L('Sorun', 'Your question')}"></textarea><div class="row" style="gap:6px"><button class="btn primary">${icon('send')}${L('Sor', 'Ask')}</button><button class="btn ghost" type="button" id="pstop" hidden>${L('Durdur', 'Stop')}</button><button class="btn ghost" type="button" id="pclear">${L('Yeni konuşma', 'New conversation')}</button><button class="btn ghost" type="button" id="psave">${icon('note')}${L('Deftere kaydet', 'Save to notebook')}</button></div></form></div>`);
  const chat = $('#chat', el); let ctl = null;
  const bubble = (m) => { const d = document.createElement('div'); d.className = 'msg ' + (m.role === 'user' ? 'me' : 'ai'); d.innerHTML = m.role === 'user' ? String(html`<p>${m.content}</p>`) : md(m.content); chat.appendChild(d); chat.scrollTop = chat.scrollHeight; return d; };
  msgs.forEach(bubble);
  const ask = async (v) => {
    if (!v || ctl) return; if (!(await aiReady())) { toast(L('Önce yapay zekâyı yapılandır.', 'Configure AI first.'), 'warn'); return; }
    msgs.push({ role: 'user', content: v }); bubble(msgs.at(-1)); const out = bubble({ role: 'assistant', content: '' }); out.innerHTML = String(spinner());
    ctl = new AbortController(); $('#pstop', el).hidden = false;
    try { const t = await ai({ system, messages: msgs.slice(-12), signal: ctl.signal, feature: 'poly-professor', onText: (x) => { out.innerHTML = md(x); } }); out.innerHTML = md(t); msgs.push({ role: 'assistant', content: t }); try { sessionStorage.setItem(key, JSON.stringify(msgs.slice(-20))); } catch {} }
    catch (e) { out.innerHTML = String(html`<div class="notice bad">${e instanceof AIError ? e.message : String(e.message || e)}</div>`); msgs.pop(); }
    finally { ctl = null; $('#pstop', el).hidden = true; }
  };
  $('#pf', el).onsubmit = (e) => { e.preventDefault(); const v = $('#pi', el).value.trim(); $('#pi', el).value = ''; ask(v); };
  $$("[data-sug]", el).forEach((b) => (b.onclick = () => ask(b.dataset.sug)));
  $('#pstop', el).onclick = () => ctl?.abort();
  $('#pclear', el).onclick = () => { msgs = []; sessionStorage.removeItem(key); chat.innerHTML = ''; };
  $('#psave', el).onclick = async () => { if (!msgs.length) return; await saveNote({ title: 'Polyglot', text: msgs.map((m) => m.content).join('\n\n'), source: 'Verbum AI', tags: ['poly'] }); toast(L('Kaydedildi.', 'Saved.'), 'ok'); };
}

// Language Pack Center: real counts, sizes, versions and sources; switching a pack off hides its
// content but never deletes cards, word states, notes or history.
async function packs(el) {
  const list = packList();
  const COUNT = (p) => p.words ? { [L('kelime biçimi', 'word forms')]: p.words.split('\n').length } : Object.fromEntries(Object.entries(p).filter(([, v]) => Array.isArray(v)).map(([k, v]) => [k, v.length]));
  const rows = list.map((x) => { const p = pack(x.name); return { ...x, p, on: packEnabled(x.name) }; }).filter((r) => r.p);
  const fmt = (b) => (b > 1e6 ? (b / 1e6).toFixed(2) + ' MB' : Math.round(b / 1024) + ' KB');
  el.innerHTML = String(html`<p class="small">${L('Tüm paketler uygulamanın içinde gelir ve çevrimdışı çalışır. Bir paketi kapatmak yalnız içeriğini gizler; kartların, kelime durumların, notların ve geçmişin silinmez.', 'All packs ship inside the app and work offline. Switching a pack off only hides its content; your cards, word states, notes and history are never deleted.')}</p>
    <div class="card">${rows.map((r) => html`<div class="list-row" style="align-items:flex-start"><div class="grow"><b>${r.name}</b> <span class="tiny muted">v${r.p.version || '1'} · ${fmt(r.bytes)}</span><div class="small muted">${r.p.source || ''}${r.p.licence ? ' · ' + r.p.licence : ''}</div><div class="tiny">${Object.entries(COUNT(r.p)).filter(([k]) => !['lang', 'version'].includes(k)).map(([k, v]) => `${k}: ${v}`).join(' · ')}</div></div>
      <label class="lswitch"><input type="checkbox" data-pk="${r.name}" ${r.on ? 'checked' : ''} aria-label="${r.name}"><span>${r.on ? L('Açık', 'On') : L('Kapalı', 'Off')}</span></label></div>`)}</div>
    <p class="tiny muted">${L('Canlı sözlük: Wiktionary (CC BY-SA 4.0) — ağ gerektirir, sonuçlar cihazda önbelleğe alınır. Sıklık listeleri: wordfreq (veri CC BY-SA 4.0).', 'Live dictionary: Wiktionary (CC BY-SA 4.0) — needs a network; results are cached on the device. Frequency lists: wordfreq (data CC BY-SA 4.0).')}</p>`);
  $$('[data-pk]', el).forEach((c) => (c.onchange = () => { setPackEnabled(c.dataset.pk, c.checked); toast(c.checked ? L('Paket açıldı.', 'Pack enabled.') : L('Paket kapatıldı; ilerlemen korunuyor.', 'Pack disabled; your progress is kept.'), 'ok'); globalThis.verbumRefresh(); }));
}
export { freqList };
