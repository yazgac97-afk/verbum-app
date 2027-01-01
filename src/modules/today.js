import { html, $, seededRandom, shuffle, todayKey, fmtDate } from '../core/util.js';
import { L, state, setSetting, setContext, HOME_SECTIONS, toast } from '../core/state.js';
import { icon, srcBadge, progressBar } from '../ui/components.js';
import { TR_LISTS, EN_LISTS } from '../data/wordlists.js';
import { DEVICES, SPEAKING_TOPICS } from '../data/curriculum.js';
import { LOWNDES } from '../data/masterclass-lowndes.js';
import { YES, YES_FAMILIES } from '../data/masterclass-yes.js';
import { ZARIF } from '../data/zarif.js';
import { programmeSummary } from './plan.js';
import { db } from '../core/db.js';
import { dueCards, learnState } from '../srs/srs.js';
import { lookup, summarize } from '../lexicon/lookup.js';
import { runAI, chainView, uiLang, speak } from './shared.js';
import { SCREENS } from '../ui/nav.js';
import { speakSessions, taskOfDay, patterns } from './speak.js';
import { recommendations } from './speakstats.js';
import { CATS as SP_CATS } from '../data/konusma.js';
import { BOZUK, IFADE } from '../data/dogru.js';

// TODAY — a compact daily dashboard: KPIs, today's words, review queue, recommended practice.
// Stable selection per date (same on every device).
export const SECTION_NAMES = {
  speak: ['Bugünün konuşma antrenmanı', 'Today’s speaking workout'], continue: ['Devam et ve önerilenler', 'Continue & recommended'], word: ['Günün kelimeleri', 'Words of the day'], etymology: ['Günün kökeni', 'Etymology of the day'],
  rhetoric: ['Retorik içgörü', 'Rhetoric insight'], challenge: ['Günün Türkçesi', 'Turkish of the day'], review: ['Tekrar kuyruğu', 'Review queue'],
  progress: ['İlerleme', 'Progress'], masterclass: ['Masterclass ilkesi', 'Masterclass principle'],
  plan: ['Bugünün programı', 'Today’s programme'], sentence: ['Günün zarif cümlesi', 'Elegant sentence of the day'], quote: ['Günün alıntısı', 'Quotation of the day'],
};
const SIDE = new Set(['continue', 'plan', 'review', 'progress', 'quote']);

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
    sentence: ZARIF.filter((z) => z.before && z.after)[dayIndex % ZARIF.filter((z) => z.before && z.after).length], dayIndex,
    newTr: tr.slice(0, n), newEn: en.slice(0, n),
  };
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
  const cont0 = recent[0] ? { href: recent[0].href, label: recent[0].label } : due.length ? { href: '#/review', label: L('Tekrar oturumu', 'Review session') } : { href: '#/academy/daily', label: L('Günün kelime seti', 'Today’s word set') };
  const focus = (s.priorities || []).slice(0, 2).map((k) => L(...(PRIO_NAMES[k] || [k, k]))).join(' · ');
  const pinned = s.home.pinned || [];
  const order = [...pinned.filter((x) => s.home.order.includes(x)), ...s.home.order.filter((x) => !pinned.includes(x))].filter((x) => !s.home.hidden.includes(x));
  setContext({ label: L('Bugün', 'Today'), word: p.trWord?.word, lang: 'tr' });

  // Quotation of the day: only quotations the user marked as verified (sourced) can be chosen.
  const verified = (await db.byIndex('notes', 'kind', 'quote')).filter((q) => q.status === 'authentic' && q.text);
  const qod = verified.length ? verified[p.dayIndex % verified.length] : null;
  const prog = await programmeSummary().catch(() => null);
  // v1.0 speaking workout: built from the speaking sessions saved on this device.
  const spAll = await speakSessions();
  const spToday = spAll.filter((x) => x.day === today || x.at.slice(0, 10) === today);
  const spDays = new Set(spAll.map((x) => x.day || x.at.slice(0, 10)));
  let spStreak = 0; for (let d = new Date(); ; d.setDate(d.getDate() - 1)) { const k = todayKey(d); if (spDays.has(k)) spStreak++; else if (spStreak === 0 && k === today) continue; else break; }
  const sp10 = spAll.slice(0, 10);
  const spFill = sp10.length ? Math.round((sp10.reduce((a, x) => a + (x.stats?.fillerRate || 0), 0) / sp10.length) * 10) / 10 : null;
  const { focus: spFocus } = await patterns();
  const tDay = taskOfDay();
  const warm = SPEAKING_TOPICS.tr[p.dayIndex % SPEAKING_TOPICS.tr.length];
  const noRetry = spAll.find((x) => !x.retry && x.day !== today);
  const steps = [
    { id: 'warm', icon: 'bolt', t: L('Isınma · 30 saniye dolgusuz konuş', 'Warm-up · 30 seconds, no fillers'), s: `“${warm}”`, href: `#/speak/free/${encodeURIComponent(warm)}/30`, done: spToday.some((x) => x.target === 30 && x.task === 'free') },
    { id: 'task', icon: 'mic', t: L('Bugünün görevi', 'Today’s task') + ' · ' + tDay.t, s: SP_CATS.find((c) => c.id === tDay.cat).t + ' · ' + (tDay.sure < 60 ? tDay.sure + ' ' + L('sn', 's') : Math.round(tDay.sure / 60 * 10) / 10 + ' ' + L('dk', 'min')), href: `#/speak/t/${tDay.id}`, done: spToday.some((x) => x.task === tDay.id) },
    { id: 'retry', icon: 'repeat', t: L('Daha iyi hâlini söyle', 'Say the better version'), s: L('Bugünkü konuşmanı koçun önerisiyle bir kez daha söyle', 'Say today’s talk again with the coach’s version'), href: spToday[0] ? `#/speak/s/${spToday[0].id}` : `#/speak/t/${tDay.id}`, done: spToday.some((x) => x.retry) },
  ];
  const spDone = steps.filter((x) => x.done).length;
  const spRec = spAll.length ? (await recommendations(1))[0] : null;
  const nextStep = steps.find((x) => !x.done);
  const cont = nextStep ? { href: nextStep.href, label: nextStep.t } : cont0;
  const weak = last30.some((r) => r.rating < 3);
  const recs = [
    due.length ? { href: '#/review', icon: 'repeat', t: L('Tekrar oturumu', 'Review session'), s: L(`${due.length} kart bekliyor`, `${due.length} cards due`) } : null,
    { href: '#/gym/play/mixed/all', icon: 'dumbbell', t: L('Karışık pratik', 'Mixed practice'), s: L('Kelime, köken, retorik · 10 soru', 'Words, origins, rhetoric · 10 questions') },
    weak ? { href: '#/gym/play/weak/all', icon: 'goal', t: L('Zayıf nokta antrenmanı', 'Weakness training'), s: L('Son 30 günde zorlandıkların', 'What you missed in the last 30 days') } : { href: '#/gym/play/timed/all', icon: 'clock', t: L('Zamanlı pratik', 'Timed practice'), s: L('90 saniye', '90 seconds') },
  ].filter(Boolean);
  const head = (id, extra = '') => html`<header><h3>${L(...SECTION_NAMES[id])}</h3><div class="tools">${extra}</div></header>`;
  const wrow = (lang, item, label, lead = false) => item ? html`<a class="word-row ${lead ? 'lead' : ''}" data-wordcard data-word="${item.word}" data-lang="${lang}" href="#/lexicon/${encodeURIComponent(item.word)}/${lang}">
      <span class="w">${item.word}</span><span class="tag">${label}</span><span class="d"><span class="skeleton" style="display:block;height:12px;width:70%;margin-top:4px"></span></span></a>` : '';

  const SEC = {
    speak: () => html`<section class="panel-card sp-today" data-s="speak">${head('speak', html`<a class="btn ghost sm" href="#/speak">${icon('mic')}<span>${L('Stüdyo', 'Studio')}</span></a>`)}<div class="body">
      <div class="small muted" style="margin-bottom:6px">${spDone}/${steps.length} ${L('adım · yaklaşık 10 dakika', 'steps · about 10 minutes')}</div>${progressBar(spDone / steps.length)}
      ${spFocus[0] ? html`<div class="notice" style="margin:10px 0 4px">${icon('goal')}<div class="small"><b>${L('Bugün dikkat et:', 'Watch today:')}</b> ${spFocus[0].t}</div></div>` : ''}
      ${steps.map((x, i) => html`<a class="rec-row ${x.done ? 'done' : ''}" href="${x.href}" data-step="${x.id}"><span class="ic">${icon(x.done ? 'check' : x.icon)}</span><span class="grow"><div class="t">${i + 1}. ${x.t}</div><div class="s">${x.s}</div></span>${icon('chevron')}</a>`)}
      ${spRec ? html`<a class="rec-row" href="${spRec.href}" data-step="rec"><span class="ic">${icon(spRec.icon)}</span><span class="grow"><div class="t">${L('Sana özel', 'For you')}: ${spRec.t}</div><div class="s">${spRec.why}</div></span>${icon('chevron')}</a>` : ''}
      ${noRetry && !spToday.length ? html`<p class="tiny muted" style="margin:8px 0 0">${L('Önceki bir konuşmanı henüz tekrar etmedin:', 'You haven’t retried an earlier talk:')} <a href="#/speak/s/${noRetry.id}">${noRetry.title}</a></p>` : ''}</div></section>`,
    continue: () => html`<section class="panel-card" data-s="continue">${head('continue')}<div class="body">
      ${recent.slice(0, 2).map((r) => html`<a class="rec-row" href="${r.href}"><span class="ic">${icon(SCREENS[r.id].icon)}</span><span class="grow"><div class="t clamp2">${r.label}</div><div class="s">${L('Kaldığın yer', 'Where you left off')}</div></span>${icon('chevron')}</a>`)}
      ${recs.map((r) => html`<a class="rec-row" href="${r.href}"><span class="ic">${icon(r.icon)}</span><span class="grow"><div class="t">${r.t}</div><div class="s">${r.s}</div></span>${icon('chevron')}</a>`)}</div></section>`,
    word: () => html`<section class="panel-card" data-s="word">${head('word', html`<button class="icon-btn sm" data-speak="${p.trWord?.word || ''}" data-sl="tr" aria-label="${L('Dinle', 'Listen')}" title="${L('Dinle', 'Listen')}">${icon('speaker')}</button>`)}<div class="body">
      ${wrow('tr', p.trWord, TR_LISTS[p.trWord?.list] ? L(TR_LISTS[p.trWord.list].tr, TR_LISTS[p.trWord.list].en) : 'TR', true)}
      ${wrow('en', p.enWord, L('İngilizce', 'English'))}
      ${!quick ? wrow('tr', p.ottoman, L('Osmanlıca', 'Ottoman')) : ''}
      ${deep ? wrow('tr', p.literary, L('Edebî', 'Literary')) : ''}
      <div class="row" style="margin-top:10px"><a class="btn sm primary" href="#/academy/daily">${icon('cap')}<span>${L(`Günün setini çalış · ${p.newTr.length}+${p.newEn.length}`, `Study today’s set · ${p.newTr.length}+${p.newEn.length}`)}</span></a>${!quick ? html`<button class="btn ghost sm" id="sentBtn">${icon('quill')}<span>${L('Örnek cümle', 'Example sentence')}</span></button>` : ''}</div><div id="sentOut" class="ai-slot" style="margin-top:10px"></div></div></section>`,
    etymology: () => p.etymology ? html`<section class="panel-card" data-s="etymology">${head('etymology', html`<a class="btn ghost sm" href="#/atlas/${encodeURIComponent(p.etymology.word)}/en">${icon('tree')}<span>${L('Atlas', 'Atlas')}</span></a>`)}<div class="body">
      <a class="word-row" href="#/lexicon/${encodeURIComponent(p.etymology.word)}/en" style="padding-top:4px"><span class="w">${p.etymology.word}</span><span class="tag">EN</span></a>
      <div id="etyBody" class="small"><span class="skeleton" style="display:block;height:32px"></span></div></div></section>` : '',
    rhetoric: () => quick ? '' : html`<section class="panel-card" data-s="rhetoric">${head('rhetoric', srcBadge('C'))}<div class="body">
      <a class="rec-row" href="#/rhetoric/device/${p.device.id}"><span class="ic">${icon('scale')}</span><span class="grow"><div class="t">${p.device.name} <span class="muted">· ${p.device.trName}</span></div><div class="small ink2 clamp2" style="white-space:normal">${L(p.device.tr, p.device.en)}</div></span></a></div></section>`,
    challenge: () => { const bz = BOZUK[p.dayIndex % BOZUK.length]; const cat = IFADE[p.dayIndex % IFADE.length]; const ph = cat.items[Math.floor(p.dayIndex / IFADE.length) % cat.items.length][0];
      return html`<section class="panel-card" data-s="challenge">${head('challenge', html`<a class="btn ghost sm" href="#/dogru">${icon('check')}<span>${L('Doğru Türkçe', 'Correct Turkish')}</span></a>`)}<div class="body">
      <div class="small muted">${L('Böyle deme', 'Don’t say')} · ${bz.kat}</div><p style="margin:2px 0 4px"><del>${bz.yanlis}</del></p>
      <div class="small muted">${L('Böyle de', 'Say')}</div><p style="margin:2px 0 4px;font-family:var(--serif);font-size:var(--t-md)">${bz.dogru}</p><p class="small ink2" style="margin:0 0 10px">${bz.neden}</p>
      <div class="small muted">${L('Günün ifadesi', 'Phrase of the day')} · ${cat.t}</div><p style="margin:2px 0 0;font-family:var(--serif);font-size:var(--t-md)">${ph}</p>
      <div class="row" style="margin-top:10px;gap:6px;flex-wrap:wrap"><a class="btn sm" href="#/dogru/soyle">${icon('mic')}<span>${L('Doğrusunu söyle', 'Say it right')}</span></a><a class="btn ghost sm" href="#/dogru/kullan">${L('İfadeleri konuşmada kullan', 'Use phrases in a talk')}</a></div></div></section>`; },
    masterclass: () => quick ? '' : html`<section class="panel-card" data-s="masterclass">${head('masterclass', srcBadge('B'))}<div class="body">
      <a class="rec-row" href="#/masterclass/yes/${p.yes.n}"><span class="ic">${icon('star')}</span><span class="grow"><div class="t clamp2" style="white-space:normal">${p.yes.title}</div><div class="s">Yes! · ${L('Bölüm', 'Chapter')} ${p.yes.n} · ${L(...YES_FAMILIES[p.yes.family])}</div></span></a>
      <a class="rec-row" href="#/masterclass/lowndes/${p.lowndes.n}"><span class="ic">${icon('users')}</span><span class="grow"><div class="t clamp2" style="white-space:normal">#${p.lowndes.n} ${p.lowndes.name}</div><div class="s">Lowndes · p. ${p.lowndes.page}</div></span></a></div></section>`,
    plan: () => prog ? html`<section class="panel-card" data-s="plan">${head('plan', html`<a class="btn ghost sm" href="#/plan">${icon('calendar')}<span>${L('Program', 'Programme')}</span></a>`)}<div class="body">
      <div class="small muted" style="margin-bottom:6px">${prog.minutes} ${L('dk', 'min')} · ${prog.done}/${prog.total} ${L('adım tamam', 'steps done')}</div>${progressBar(prog.total ? prog.done / prog.total : 0)}
      ${prog.next ? html`<a class="rec-row" href="${prog.next.href}" style="margin-top:6px"><span class="ic">${icon(prog.next.icon)}</span><span class="grow"><div class="t">${prog.next.t}</div><div class="s">${prog.next.block} · ≈ ${prog.next.mins} ${L('dk', 'min')}</div></span>${icon('chevron')}</a>` : html`<p class="small" style="margin:8px 0 0">${L('Bugünün programı tamam.', 'Today’s programme is done.')}</p>`}</div></section>` : '',
    sentence: () => p.sentence ? html`<section class="panel-card" data-s="sentence">${head('sentence', srcBadge('A', L('Zarif Türkçe verisi (TDK ile denetlendi)', 'Refined Turkish data (checked against TDK)')))}<div class="body">
      <div class="small muted">${L('Önce', 'Before')}</div><p style="margin:2px 0 8px">${p.sentence.before}</p>
      <div class="small muted">${L('Sonra', 'After')}</div><p style="margin:2px 0 8px;font-family:var(--serif);font-size:var(--t-md)">${p.sentence.after}</p>
      <p class="small ink2" style="margin:0">${p.sentence.tip || ''}</p>
      <div class="row" style="margin-top:10px;gap:6px;flex-wrap:wrap"><a class="btn sm" href="#/zarif/k/${p.sentence.id}">${icon('layers')}<span>${L('Dersi aç', 'Open the lesson')}</span></a><a class="btn ghost sm" href="#/lessons/zarif/connectors">${icon('cap')}<span>${L('Bağlaç dersi', 'Connector lesson')}</span></a></div></div></section>` : '',
    quote: () => html`<section class="panel-card" data-s="quote">${head('quote', qod ? srcBadge('A', L('Doğrulanmış alıntı', 'Verified quotation')) : '')}<div class="body">
      ${qod ? html`<blockquote class="qod">“${qod.text}”</blockquote><div class="small">— ${qod.author || '?'}${qod.source ? html`, <span class="muted">${qod.source}</span>` : ''}</div>${qod.original ? html`<div class="tiny muted" style="margin-top:4px">${qod.original}</div>` : ''}
        <div class="row" style="margin-top:10px"><a class="btn ghost sm" href="#/quotes">${icon('quote')}<span>${L('Alıntılar', 'Quotations')}</span></a></div>`
        : html`<p class="small muted" style="margin:0">${L('Günün alıntısı yalnızca kaynağıyla doğruladığın alıntılardan seçilir. Alıntılar’da bir alıntıya kaynak ekleyip “Doğrulanmış” işaretle.', 'The quotation of the day is chosen only from quotations you verified with a source. Add a source to a quotation in Quotations and mark it “Verified”.')}</p><div class="row" style="margin-top:8px"><a class="btn sm" href="#/quotes">${icon('quote')}<span>${L('Alıntılara git', 'Go to Quotations')}</span></a></div>`}</div></section>`,
    review: () => html`<section class="panel-card" data-s="review">${head('review', html`<span class="badge ${due.length ? 'b' : ''}">${due.length}</span>`)}<div class="body">
      ${due.length ? html`${due.slice(0, 4).map((c) => html`<div class="queue-row"><span class="grow">${c.front}</span><span class="tiny muted">${c.deck}</span></div>`)}${due.length > 4 ? html`<div class="tiny muted" style="padding:4px 0">+${due.length - 4}</div>` : ''}<a class="btn primary block" href="#/review" style="margin-top:8px">${icon('repeat')}<span>${L('Tekrara başla', 'Start review')}</span></a>`
        : html`<p class="small muted" style="margin:0">${L('Bugün için bekleyen kart yok. Sözlükte bir kelimeyi kaydederek kart ekleyebilirsin.', 'No cards due today. Save a word from the Lexicon to add cards.')}</p>`}</div></section>`,
    progress: () => html`<section class="panel-card" data-s="progress">${head('progress', html`<a class="btn ghost sm" href="#/progress">${icon('chart')}<span>${L('Analiz', 'Analytics')}</span></a>`)}<div class="body">
      <div class="grid g2 keep2" style="gap:8px">${[[reviewedToday, L('bugünkü tekrar', 'reviews today')], [mastered, L('ustalaşılan kart', 'cards mastered')], [cards.length, L('toplam kart', 'total cards')], [rev.length, L('toplam tekrar', 'total reviews')]].map(([v, l]) => html`<div class="stat"><div class="v" style="font-size:var(--t-lg)">${v}</div><div class="l">${l}</div></div>`)}</div></div></section>`,
  };

  el.innerHTML = String(html`
  <div class="today-head">
    <div class="grow"><h1>${L('Bugün', 'Today')}</h1><div class="sub">${fmtDate(new Date(), uiLang())} · ${L('Odak', 'Focus')}: ${focus || L('dengeli', 'balanced')}</div></div>
    <div class="seg" role="radiogroup" aria-label="${L('Öğrenme modu', 'Learning mode')}">${[['quick', L('Hızlı', 'Quick')], ['standard', L('Standart', 'Standard')], ['deep', L('Derin', 'Deep')]].map(([v, t]) => html`<button data-mode="${v}" class="${mode === v ? 'on' : ''}" role="radio" aria-checked="${mode === v}">${t}</button>`)}</div>
    <button class="icon-btn" id="custBtn" aria-pressed="${customise}" aria-label="${L('Düzenle', 'Customise')}" title="${L('Bugün ekranını düzenle', 'Customise Today')}">${icon('sliders')}</button>
    <a class="btn primary" href="${cont.href}" id="contBtn">${icon('play')}<span>${L('Devam et', 'Continue')}</span></a>
  </div>
  <div class="kpis">
    <a class="kpi" href="#/speak"><div class="v">${spToday.length}</div><div class="l">${L('bugünkü konuşma', 'talks today')}</div></a>
    <div class="kpi"><div class="v">${spStreak}</div><div class="l">${L('gün konuşma serisi', 'day speaking streak')}</div></div>
    <a class="kpi" href="#/progress"><div class="v">${spFill ?? '—'}</div><div class="l">${L('dolgu / 100 kelime (son 10)', 'fillers / 100 words (last 10)')}</div></a>
    <a class="kpi" href="#/review"><div class="v">${due.length}</div><div class="l">${L('bekleyen tekrar', 'reviews due')}</div></a>
  </div>
  ${customise ? customisePanel(s) : ''}
  <div class="today-grid">
    <div class="today-col">${order.filter((x) => !SIDE.has(x)).map((x) => SEC[x] ? SEC[x]() : '')}</div>
    <div class="today-col">${order.filter((x) => SIDE.has(x)).map((x) => SEC[x] ? SEC[x]() : '')}</div>
  </div>
  ${order.length === 0 ? html`<div class="empty"><h3>${L('Tüm bölümler gizli', 'All sections are hidden')}</h3><a class="btn" href="#/today/customise">${L('Düzenle', 'Customise')}</a></div>` : ''}`);

  // ── Wiring ──
  el.querySelectorAll('[data-mode]').forEach((b) => (b.onclick = async () => { await setSetting('defaultLearningMode', b.dataset.mode, { silent: true }); await setSetting('dailyFormat', b.dataset.mode, { silent: true }); render(el, params); }));
  $('#custBtn', el).onclick = () => { location.hash = customise ? '#/today' : '#/today/customise'; };
  el.querySelectorAll('[data-speak]').forEach((b) => (b.onclick = () => speak(b.dataset.speak, b.dataset.sl)));
  if (customise) wireCustomise(el, () => render(el, params));
  el.querySelectorAll('[data-wordcard]').forEach(async (card, i) => {
    const entry = await lookup(card.dataset.word, card.dataset.lang); const sum = summarize(entry);
    const body = card.querySelector('.d'); if (!body) return;
    if (!entry.found) { body.innerHTML = String(html`<span class="muted">${L('Kaynağa şu an ulaşılamadı; açınca yeniden denenir.', 'Source unreachable right now; retried when opened.')}</span>`); return; }
    body.innerHTML = String(html`<span class="clamp2">${sum.ipa?.length && card.classList.contains('lead') ? html`<span class="ipa">${sum.ipa[0]}</span> · ` : ''}${sum.defs[0]?.def || ''}</span>`);
    if (card.classList.contains('lead')) setContext({ label: L('Bugün', 'Today'), word: card.dataset.word, lang: 'tr', def: sum.defs[0]?.def || '' });
  });
  if (p.etymology && $('#etyBody', el)) {
    const entry = await lookup(p.etymology.word, 'en'); const sum = summarize(entry);
    const box = $('#etyBody', el); if (!box) return;
    box.innerHTML = entry.found && sum.etymology ? chainView(entry.wikt.title, 'en', sum.etymology) + String(html`<details class="acc" style="border-bottom:0"><summary class="small">${L('Köken açıklaması', 'Etymology note')}</summary><div class="acc-body"><p class="small ink2">${sum.etymology.text}</p><div class="tiny muted">Wiktionary · CC BY-SA 4.0</div></div></details>`) : String(html`<span class="muted small">${L('Bu kelimenin köken kaydına şu an ulaşılamadı.', 'The etymology record could not be reached right now.')}</span>`);
  }
  $('#sentBtn', el)?.addEventListener('click', () => runAI($('#sentOut', el), {
    system: 'You are VERBUM\'s Literary Editor.', feature: 'today',
    prompt: `Write ONE elegant, natural sentence in Turkish using "${p.trWord?.word}" and ONE in English using "${p.enWord?.word}". Each must sound like something an eloquent person would really say, not ornamental. After each, one line on why the word fits there. Label both as your own examples.`,
    maxTokens: 500,
  }));
}

function customisePanel(s) {
  const pinned = s.home.pinned || [];
  return html`<div class="card" style="margin-bottom:var(--gap)" id="custPanel"><div class="row between"><h3 style="margin:0">${L('Bugün ekranını düzenle', 'Customise Today')}</h3><div class="row" style="gap:8px"><span class="small muted">${L('Yoğunluk', 'Density')}</span><div class="seg">${[['compact', L('Sıkı', 'Compact')], ['comfortable', L('Rahat', 'Comfortable')], ['spacious', L('Geniş', 'Spacious')]].map(([v, t]) => html`<button data-dens="${v}" class="${s.density === v ? 'on' : ''}">${t}</button>`)}</div></div></div>
    <p class="small muted" style="margin:6px 0 12px">${L('Sürükle ya da oklarla sırala; göz ile gizle/göster; iğne ile en üste sabitle.', 'Drag or use the arrows to reorder; toggle visibility; pin to keep at the top.')}</p>
    <div class="stack customise-list" id="cl">${s.home.order.map((id, i) => html`<div class="list-row" draggable="true" data-id="${id}">${icon('grip')}<span class="grow">${L(...SECTION_NAMES[id])} <span class="tiny muted">${SIDE.has(id) ? L('· yan sütun', '· side column') : ''}</span></span>
      <button class="icon-btn" data-up="${i}" ${i === 0 ? 'disabled' : ''} aria-label="${L('Yukarı', 'Move up')}">${icon('up')}</button><button class="icon-btn" data-down="${i}" ${i === s.home.order.length - 1 ? 'disabled' : ''} aria-label="${L('Aşağı', 'Move down')}">${icon('down')}</button>
      <button class="icon-btn ${pinned.includes(id) ? 'on' : ''}" data-pinsec="${id}" aria-pressed="${pinned.includes(id)}" title="${L('Üste sabitle', 'Pin to top')}">${icon('pin')}</button>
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
