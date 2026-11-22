import { html, $, seededRandom, shuffle, todayKey, fmtDate } from '../core/util.js';
import { L, state, setSetting, setContext, HOME_SECTIONS, toast } from '../core/state.js';
import { icon, srcBadge, progressBar } from '../ui/components.js';
import { TR_LISTS, EN_LISTS } from '../data/wordlists.js';
import { DEVICES, SPEAKING_TOPICS } from '../data/curriculum.js';
import { LOWNDES } from '../data/masterclass-lowndes.js';
import { YES, YES_FAMILIES } from '../data/masterclass-yes.js';
import { db } from '../core/db.js';
import { dueCards, learnState } from '../srs/srs.js';
import { lookup, summarize } from '../lexicon/lookup.js';
import { runAI, chainView, uiLang, speak } from './shared.js';
import { SCREENS } from '../ui/nav.js';

// TODAY — an editorial daily briefing. Stable selection per date (same on every device).
export const SECTION_NAMES = {
  continue: ['Kaldığın yerden devam', 'Continue learning'], word: ['Günün kelimeleri', 'Words of the day'], etymology: ['Günün kökeni', 'Etymology of the day'],
  rhetoric: ['Retorik içgörü', 'Rhetoric insight'], challenge: ['İletişim görevi', 'Communication challenge'], review: ['Tekrar kuyruğu', 'Review queue'],
  progress: ['İlerleme', 'Progress'], masterclass: ['Masterclass ilkesi', 'Masterclass principle'],
};
const SIDE = new Set(['continue', 'review', 'progress']);

export async function dailyPlan(date = new Date()) {
  const key = todayKey(date);
  const rnd = seededRandom('verbum-' + key);
  const cards = await db.all('cards');
  const known = new Set(cards.filter((c) => c.kind === 'word').map((c) => c.front.toLowerCase()));
  const fresh = (lists, exclude = []) => shuffle(Object.entries(lists).filter(([k]) => !exclude.includes(k)).flatMap(([k, v]) => v.words.map((w) => ({ word: w, list: k }))), rnd).filter((x) => !known.has(x.word.toLowerCase()));
  const tr = fresh(TR_LISTS, ['osmanli']);
  const en = fresh(EN_LISTS);
  const n = state.settings.newPerDay || 10;
  const dayIndex = Math.floor(date.getTime() / 86400000);
  return {
    key, trWord: tr[0], enWord: en[0],
    literary: fresh({ edebi: TR_LISTS.edebi }).find((x) => x.word !== tr[0]?.word),
    ottoman: fresh({ osmanli: TR_LISTS.osmanli })[0],
    etymology: fresh({ literary: EN_LISTS.literary, intellectual: EN_LISTS.intellectual }).find((x) => x.word !== en[0]?.word),
    device: DEVICES[dayIndex % DEVICES.length], yes: YES[dayIndex % YES.length], lowndes: LOWNDES[dayIndex % LOWNDES.length],
    topic: SPEAKING_TOPICS[state.settings.lang][dayIndex % SPEAKING_TOPICS.tr.length],
    newTr: tr.slice(0, n), newEn: en.slice(0, n),
  };
}

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return L('İyi geceler', 'Good night');
  if (h < 12) return L('Günaydın', 'Good morning');
  if (h < 18) return L('Tünaydın', 'Good afternoon');
  return L('İyi akşamlar', 'Good evening');
}
const PRIO_NAMES = { 'tr-eloquence': ['Türkçe belagat', 'Turkish eloquence'], 'en-eloquence': ['İngilizce belagat', 'English eloquence'], etymology: ['etimoloji', 'etymology'], historical: ['tarihî dil', 'historical language'], rhetoric: ['retorik', 'rhetoric'], communication: ['sosyal iletişim', 'social communication'], persuasion: ['ikna', 'persuasion'], literary: ['edebî kelime', 'literary vocabulary'], professional: ['profesyonel kelime', 'professional vocabulary'], books: ['kitap temelli öğrenme', 'book-based learning'] };

export async function render(el, params) {
  const s = state.settings;
  const customise = params[0] === 'customise';
  const p = await dailyPlan();
  const mode = s.defaultLearningMode || 'standard';
  const quick = mode === 'quick', deep = mode === 'deep';
  const [due, cards, rev] = await Promise.all([dueCards({ limit: 999 }), db.all('cards'), db.all('revlog')]);
  const today = new Date().toISOString().slice(0, 10);
  const learnedToday = cards.filter((c) => c.kind === 'word' && c.created.slice(0, 10) === today).length;
  const goal = (s.newPerDay || 10) * 2;
  const reviewedToday = rev.filter((r) => r.at.startsWith(today)).length;
  const dayset = new Set(rev.map((r) => r.at.slice(0, 10)).concat(cards.map((c) => c.created.slice(0, 10))));
  let streak = 0; for (let d = new Date(); ; d.setDate(d.getDate() - 1)) { if (dayset.has(d.toISOString().slice(0, 10))) streak++; else if (streak === 0 && d.toISOString().slice(0, 10) === today) continue; else break; }
  const last30 = rev.filter((r) => Date.now() - new Date(r.at) < 30 * 86400000);
  const acc = last30.length ? Math.round(100 * last30.filter((r) => r.rating >= 3).length / last30.length) : null;
  const mastered = cards.filter((c) => learnState(c) === 'MASTERED').length;
  const recent = (s.recents || []).filter((r) => SCREENS[r.id] && r.id !== 'today').slice(0, 4);
  const cont = recent[0] ? { href: recent[0].href, label: recent[0].label } : due.length ? { href: '#/review', label: L('Tekrar oturumu', 'Review session') } : { href: '#/academy/daily', label: L('Günün kelime seti', 'Today’s word set') };
  const focus = (s.priorities || []).slice(0, 2).map((k) => L(...(PRIO_NAMES[k] || [k, k]))).join(' · ');
  const pinned = s.home.pinned || [];
  const order = [...pinned.filter((x) => s.home.order.includes(x)), ...s.home.order.filter((x) => !pinned.includes(x))].filter((x) => !s.home.hidden.includes(x));
  setContext({ label: L('Bugün', 'Today'), word: p.trWord?.word, lang: 'tr' });

  const SEC = {
    continue: () => html`<div class="brief-section" data-s="continue"><div class="eyebrow"><span>${L(...SECTION_NAMES.continue)}</span></div>
      ${recent.length ? html`<div class="stack">${recent.map((r) => html`<a class="brief-item row" href="${r.href}">${icon(SCREENS[r.id].icon)}<span class="grow small">${r.label}</span>${icon('chevron')}</a>`)}</div>` : html`<p class="small muted">${L('Açtığın dersler, kelimeler ve kitaplar burada belirir.', 'Lessons, words and books you open appear here.')}</p>`}</div>`,
    word: () => html`<div class="brief-section" data-s="word">
      <div class="feature-word" data-wordcard data-word="${p.trWord?.word || ''}" data-lang="tr">
        <div class="eyebrow"><span>${L('Günün Türkçe kelimesi', 'Turkish word of the day')}</span><span>${TR_LISTS[p.trWord?.list] ? L(TR_LISTS[p.trWord.list].tr, TR_LISTS[p.trWord.list].en) : ''}</span></div>
        <div class="headword">${p.trWord?.word || ''}</div>
        <div class="wbody"><span class="skeleton" style="display:block;height:18px;width:70%"></span></div>
        <div class="btn-row" style="margin-top:14px"><a class="btn primary sm" href="#/lexicon/${encodeURIComponent(p.trWord?.word || '')}/tr">${L('Girişi aç', 'Open entry')} ${icon('arrow')}</a><button class="btn sm" data-speak="${p.trWord?.word || ''}" data-sl="tr">${icon('speaker')}${L('Dinle', 'Listen')}</button></div>
      </div>
      <div class="grid g2" style="margin-top:var(--s-4)">
        ${mini('en', p.enWord, L('İngilizce', 'English'))}
        ${!quick ? mini('tr', p.ottoman, L('Tarihî / Osmanlıca', 'Historical / Ottoman')) : ''}
        ${deep ? mini('tr', p.literary, L('Nadir ve edebî', 'Rare & literary')) : ''}
      </div>
      <div class="row" style="margin-top:var(--s-3);gap:8px"><a class="btn sm" href="#/academy/daily">${L(`Günün ${p.newTr.length}+${p.newEn.length} setini çalış`, `Study today’s ${p.newTr.length}+${p.newEn.length} set`)}</a>${!quick ? html`<button class="btn ghost sm" id="sentBtn">${icon('quill')}${L('Bu kelimelerle zarif bir cümle', 'An elegant sentence with these words')}</button>` : ''}</div><div id="sentOut" style="margin-top:10px"></div></div>`,
    etymology: () => p.etymology ? html`<div class="brief-section" data-s="etymology"><div class="eyebrow"><span>${L(...SECTION_NAMES.etymology)}</span><a class="chip" href="#/atlas/${encodeURIComponent(p.etymology.word)}/en">${icon('tree')}${L('Atlas', 'Atlas')}</a></div>
      <h3 class="serif" style="margin:4px 0">${p.etymology.word}</h3><div id="etyBody" class="small muted"><span class="skeleton" style="display:block;height:40px"></span></div></div>` : '',
    rhetoric: () => quick ? '' : html`<div class="brief-section" data-s="rhetoric"><div class="eyebrow"><span>${L(...SECTION_NAMES.rhetoric)}</span>${srcBadge('C')}</div>
      <a class="brief-item" href="#/rhetoric/device/${p.device.id}"><h4>${p.device.name} <span class="muted small">· ${p.device.trName}</span></h4><p class="serif" style="margin:4px 0 0">${L(p.device.tr, p.device.en)}</p></a></div>`,
    challenge: () => html`<div class="brief-section" data-s="challenge"><div class="eyebrow"><span>${L(...SECTION_NAMES.challenge)}</span></div>
      <p class="serif" style="font-size:var(--t-lg);margin:4px 0 6px">“${p.topic}”</p><p class="small muted">${L('60 saniye konuş ya da yaz; yapı, açıklık ve kelime seçimine geri bildirim al.', 'Speak or write for 60 seconds; get feedback on structure, clarity and word choice.')}</p>
      <div class="row" style="gap:8px;margin-top:8px"><a class="btn primary sm" href="#/eloquence/challenge">${icon('mic')}${L('Başla', 'Start')}</a><a class="btn ghost sm" href="#/masterclass/lowndes/${p.lowndes.n}">${L('İpucu: Lowndes', 'Tip: Lowndes')} #${p.lowndes.n}</a></div></div>`,
    masterclass: () => quick ? '' : html`<div class="brief-section" data-s="masterclass"><div class="eyebrow"><span>${L(...SECTION_NAMES.masterclass)}</span>${srcBadge('B')}</div>
      <a class="brief-item" href="#/masterclass/yes/${p.yes.n}"><div class="tiny muted">Yes! · ${L('Bölüm', 'Chapter')} ${p.yes.n} · ${L(...YES_FAMILIES[p.yes.family])}</div><h4>${p.yes.title}</h4><p class="small ink2 clamp2" style="margin:2px 0 0">${L(p.yes.useTr, p.yes.useEn)}</p></a>
      <a class="brief-item" href="#/masterclass/lowndes/${p.lowndes.n}"><div class="tiny muted">Lowndes · p. ${p.lowndes.page}</div><h4>#${p.lowndes.n} ${p.lowndes.name}</h4><p class="small ink2 clamp2" style="margin:2px 0 0">${L(p.lowndes.tr, p.lowndes.en)}</p></a></div>`,
    review: () => html`<div class="brief-section" data-s="review"><div class="eyebrow"><span>${L(...SECTION_NAMES.review)}</span><span>${due.length}</span></div>
      ${due.length ? html`<div class="stack small" style="margin-bottom:10px">${due.slice(0, 4).map((c) => html`<div class="row between"><span class="clamp2">${c.front}</span><span class="tiny muted">${c.deck}</span></div>`)}${due.length > 4 ? html`<div class="tiny muted">+${due.length - 4}</div>` : ''}</div><a class="btn primary block" href="#/review">${icon('repeat')}${L('Tekrara başla', 'Start review')}</a>`
        : html`<p class="small muted">${L('Bugün için bekleyen kart yok. Yeni kelime eklemek için sözlükte bir kelimeyi kaydet.', 'No cards due today. Save a word from the Lexicon to add new ones.')}</p>`}</div>`,
    progress: () => html`<div class="brief-section" data-s="progress"><div class="eyebrow"><span>${L(...SECTION_NAMES.progress)}</span><a class="chip" href="#/progress">${L('Analiz', 'Analytics')}</a></div>
      <div class="small">${L('Bugün eklenen kelime', 'Words added today')} · <strong>${learnedToday}</strong> / ${goal}</div><div style="margin:6px 0 12px">${progressBar(learnedToday / goal)}</div>
      <div class="grid g2" style="gap:10px">${[[streak, L('gün seri', 'day streak')], [reviewedToday, L('bugünkü tekrar', 'reviews today')], [acc == null ? '—' : acc + '%', L('30 gün doğruluk', '30-day accuracy')], [mastered, L('ustalaşılan', 'mastered')]].map(([v, l]) => html`<div><div class="serif" style="font-size:var(--t-xl)">${v}</div><div class="tiny muted">${l}</div></div>`)}</div></div>`,
  };

  el.innerHTML = String(html`
  <div class="brief-head">
    <div><div class="eyebrow">${fmtDate(new Date(), uiLang())}</div><div class="greet">${greeting()}.</div>
      <div class="focus">${L('Öğrenme odağın', 'Your learning focus')}: <strong>${focus || L('dengeli', 'balanced')}</strong> · ${due.length ? L(`${due.length} kart bekliyor`, `${due.length} cards due`) : L('kuyruk boş', 'queue clear')}</div></div>
    <div class="row" style="gap:8px;flex-wrap:wrap">
      <div class="seg" role="radiogroup" aria-label="${L('Öğrenme modu', 'Learning mode')}">${[['quick', L('Hızlı', 'Quick')], ['standard', L('Standart', 'Standard')], ['deep', L('Derin', 'Deep')]].map(([v, t]) => html`<button data-mode="${v}" class="${mode === v ? 'on' : ''}" role="radio" aria-checked="${mode === v}">${t}</button>`)}</div>
      <button class="btn ghost" id="custBtn" aria-pressed="${customise}">${icon('sliders')}${L('Düzenle', 'Customise')}</button>
      <a class="btn primary" href="${cont.href}" id="contBtn">${icon('play')}${L('Öğrenmeye devam et', 'Continue learning')}</a>
    </div>
  </div>
  ${customise ? customisePanel(s) : ''}
  <div class="brief">
    <div>${order.filter((x) => !SIDE.has(x)).map((x) => SEC[x] ? SEC[x]() : '')}</div>
    <aside>${order.filter((x) => SIDE.has(x)).map((x) => SEC[x] ? SEC[x]() : '')}</aside>
  </div>
  ${order.length === 0 ? html`<div class="empty"><h3>${L('Tüm bölümler gizli', 'All sections are hidden')}</h3><a class="btn" href="#/today/customise">${L('Düzenle', 'Customise')}</a></div>` : ''}`);

  // ── Wiring ──
  el.querySelectorAll('[data-mode]').forEach((b) => (b.onclick = async () => { await setSetting('defaultLearningMode', b.dataset.mode, { silent: true }); await setSetting('dailyFormat', b.dataset.mode, { silent: true }); render(el, params); }));
  $('#custBtn', el).onclick = () => { location.hash = customise ? '#/today' : '#/today/customise'; };
  el.querySelectorAll('[data-speak]').forEach((b) => (b.onclick = () => speak(b.dataset.speak, b.dataset.sl)));
  if (customise) wireCustomise(el, () => render(el, params));
  el.querySelectorAll('[data-wordcard]').forEach(async (card) => {
    const entry = await lookup(card.dataset.word, card.dataset.lang); const sum = summarize(entry);
    const body = card.querySelector('.wbody'); if (!body) return;
    if (!entry.found) { body.innerHTML = String(html`<span class="muted small">${L('Kaynağa şu an ulaşılamadı; açınca tekrar denenecek.', 'Source unreachable right now; will retry when opened.')}</span>`); return; }
    const big = card.classList.contains('feature-word');
    body.innerHTML = String(html`${big && sum.ipa?.length ? html`<div class="ipa">${sum.ipa[0]}</div>` : ''}<p class="${big ? 'def' : 'small ink2 clamp3'}" style="margin:6px 0">${sum.defs[0]?.def || ''}</p>${big && sum.examples[0] ? html`<p class="small muted"><em>${sum.examples[0].text}</em></p>` : ''}<div class="tiny muted">${entry.sources.map((x) => x.name).join(' · ')}</div>`);
    if (big) setContext({ label: L('Bugün', 'Today'), word: card.dataset.word, lang: 'tr', def: sum.defs[0]?.def || '' });
  });
  if (p.etymology && $('#etyBody', el)) {
    const entry = await lookup(p.etymology.word, 'en'); const sum = summarize(entry);
    const box = $('#etyBody', el); if (!box) return;
    box.innerHTML = entry.found && sum.etymology ? chainView(entry.wikt.title, 'en', sum.etymology) + String(html`<p class="small muted clamp3" style="margin-top:8px">${sum.etymology.text}</p><div class="tiny muted">Wiktionary · CC BY-SA 4.0</div>`) : String(html`<span class="muted small">${L('Bu kelimenin köken kaydına şu an ulaşılamadı.', 'The etymology record could not be reached right now.')}</span>`);
  }
  $('#sentBtn', el)?.addEventListener('click', () => runAI($('#sentOut', el), {
    system: 'You are VERBUM\'s Literary Editor.', feature: 'today',
    prompt: `Write ONE elegant, natural sentence in Turkish using "${p.trWord?.word}" and ONE in English using "${p.enWord?.word}". Each must sound like something an eloquent person would really say, not ornamental. After each, one line on why the word fits there. Label both as your own examples.`,
    maxTokens: 500,
  }));
}

function mini(lang, item, label) {
  if (!item) return '';
  const lists = lang === 'tr' ? TR_LISTS : EN_LISTS;
  return html`<a class="card hover" data-wordcard data-word="${item.word}" data-lang="${lang}" href="#/lexicon/${encodeURIComponent(item.word)}/${lang}">
    <div class="eyebrow" style="display:flex;justify-content:space-between"><span>${label}</span><span>${lists[item.list] ? L(lists[item.list].tr, lists[item.list].en) : ''}</span></div>
    <div class="headword" style="margin-top:6px">${item.word}</div><div class="wbody"><span class="skeleton" style="display:block;height:14px;width:80%;margin-top:8px"></span></div></a>`;
}

function customisePanel(s) {
  const pinned = s.home.pinned || [];
  return html`<div class="card" style="margin-bottom:var(--s-8)" id="custPanel"><div class="row between"><h3 style="margin:0">${L('Bugün ekranını düzenle', 'Customise Today')}</h3><div class="row" style="gap:8px"><span class="small muted">${L('Yoğunluk', 'Density')}</span><div class="seg">${[['comfortable', L('Rahat', 'Comfortable')], ['compact', L('Sıkı', 'Compact')]].map(([v, t]) => html`<button data-dens="${v}" class="${s.density === v ? 'on' : ''}">${t}</button>`)}</div></div></div>
    <p class="small muted" style="margin:6px 0 12px">${L('Sürükle ya da oklarla sırala; göz ile gizle/göster; iğne ile en üste sabitle.', 'Drag or use the arrows to reorder; toggle visibility; pin to keep at the top.')}</p>
    <div class="stack customise-list" id="cl">${s.home.order.map((id, i) => html`<div class="list-row" draggable="true" data-id="${id}">${icon('grip')}<span class="grow">${L(...SECTION_NAMES[id])} <span class="tiny muted">${SIDE.has(id) ? L('· yan sütun', '· side column') : ''}</span></span>
      <button class="icon-btn" data-up="${i}" ${i === 0 ? 'disabled' : ''} aria-label="${L('Yukarı', 'Move up')}">↑</button><button class="icon-btn" data-down="${i}" ${i === s.home.order.length - 1 ? 'disabled' : ''} aria-label="${L('Aşağı', 'Move down')}">↓</button>
      <button class="icon-btn ${pinned.includes(id) ? 'on' : ''}" data-pinsec="${id}" aria-pressed="${pinned.includes(id)}" title="${L('Üste sabitle', 'Pin to top')}" style="${pinned.includes(id) ? 'color:var(--accent)' : ''}">${icon('pin')}</button>
      <button class="icon-btn" data-hide="${id}" aria-pressed="${!s.home.hidden.includes(id)}" title="${s.home.hidden.includes(id) ? L('Göster', 'Show') : L('Gizle', 'Hide')}">${icon(s.home.hidden.includes(id) ? 'eyeoff' : 'eye')}</button></div>`)}</div>
    <div class="row" style="justify-content:space-between;margin-top:12px"><button class="btn ghost sm" id="custReset">${L('Varsayılana dön', 'Reset')}</button><a class="btn primary sm" href="#/today">${L('Bitti', 'Done')}</a></div></div>`;
}
function wireCustomise(el, again) {
  const s = state.settings;
  const save = async (home) => { await setSetting('home', { ...s.home, ...home }, { silent: true }); again(); };
  el.querySelectorAll('[data-up]').forEach((b) => (b.onclick = () => { const o = s.home.order.slice(), i = Number(b.dataset.up); [o[i - 1], o[i]] = [o[i], o[i - 1]]; save({ order: o }); }));
  el.querySelectorAll('[data-down]').forEach((b) => (b.onclick = () => { const o = s.home.order.slice(), i = Number(b.dataset.down); [o[i + 1], o[i]] = [o[i], o[i + 1]]; save({ order: o }); }));
  el.querySelectorAll('[data-hide]').forEach((b) => (b.onclick = () => { const h = new Set(s.home.hidden); h.has(b.dataset.hide) ? h.delete(b.dataset.hide) : h.add(b.dataset.hide); save({ hidden: [...h] }); }));
  el.querySelectorAll('[data-pinsec]').forEach((b) => (b.onclick = () => { const p = new Set(s.home.pinned || []); p.has(b.dataset.pinsec) ? p.delete(b.dataset.pinsec) : p.add(b.dataset.pinsec); save({ pinned: [...p] }); }));
  el.querySelectorAll('[data-dens]').forEach((b) => (b.onclick = async () => { await setSetting('density', b.dataset.dens); again(); }));
  $('#custReset', el).onclick = () => save({ order: HOME_SECTIONS.slice(), hidden: [], pinned: [] });
  let drag = null;
  el.querySelectorAll('#cl [draggable]').forEach((r) => {
    r.addEventListener('dragstart', () => { drag = r.dataset.id; r.style.opacity = '.4'; });
    r.addEventListener('dragend', () => { r.style.opacity = ''; });
    r.addEventListener('dragover', (e) => e.preventDefault());
    r.addEventListener('drop', (e) => { e.preventDefault(); if (!drag || drag === r.dataset.id) return; const o = s.home.order.filter((x) => x !== drag); o.splice(o.indexOf(r.dataset.id), 0, drag); save({ order: o }); });
  });
}
