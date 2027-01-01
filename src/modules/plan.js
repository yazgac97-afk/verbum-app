import { html, $, $$, todayKey } from '../core/util.js';
import { L, state, setSetting, setContext, toast } from '../core/state.js';
import { icon, progressBar } from '../ui/components.js';
import { db, kvGet, kvSet } from '../core/db.js';
import { taskOfDay } from './speak.js';
import { dueCards } from '../srs/srs.js';
import { DEVICES } from '../data/curriculum.js';
import { LOWNDES } from '../data/masterclass-lowndes.js';
import { TRACKS } from '../data/lessons.js';
import { visitsOf } from '../ui/catalog.js';
import { currentAcademy } from '../academies/profile.js';
import { LANG_ACADEMIES } from '../academies/registry.js';

// DAILY PROGRAMME (master brief XXV) — morning / afternoon / evening blocks sized to the daily time
// (5, 15, 30 or 60 minutes). It adapts to actual data: due cards, recent mistakes, the next unfinished
// lesson, the weakest AI-drill module and what was already done today. Steps tick themselves when the
// activity is detected on this device; any step can also be ticked by hand.
const BLOCKS = [['morning', 'Sabah', 'Morning', 'sun'], ['afternoon', 'Öğle', 'Afternoon', 'clock'], ['evening', 'Akşam', 'Evening', 'moon']];

async function facts() {
  const today = todayKey();
  const iso = new Date().toISOString().slice(0, 10);
  const [due, rev, sess, done] = await Promise.all([dueCards({ limit: 9999 }), db.all('revlog'), db.all('sessions'), kvGet('lessons:done', {})]);
  const reviewedToday = rev.filter((r) => r.at.startsWith(iso)).length;
  const dayIndex = Math.floor(Date.now() / 86400000);
  const drills = sess.filter((s) => s.kind === 'drill');
  const byMod = {};
  for (const s of drills) (byMod[s.module] = byMod[s.module] || []).push(s.score);
  const weakest = Object.entries(byMod).filter(([m, a]) => m !== 'lesson' && a.length).map(([m, a]) => [m, Math.round(a.reduce((x, y) => x + y, 0) / a.length)]).sort((a, b) => a[1] - b[1])[0] || null;
  const mistakes7 = sess.filter((s) => s.kind === 'mistake' && Date.now() - new Date(s.at) < 7 * 86400000).length;
  const next = TRACKS.flatMap((t) => t.lessons.map((l) => [t, l])).find(([t, l]) => !(done || {})[t.id + '.' + l.id]);
  const todayLess = Object.entries(done || {}).some(([, v]) => v.at?.startsWith(iso));
  const drillToday = (m) => drills.some((s) => s.at.startsWith(iso) && (!m || s.module === m));
  const convToday = sess.some((s) => s.kind === 'conversation' && s.at?.startsWith(iso));
  const visitedToday = async (id) => (await visitsOf(id))?.last?.startsWith(iso);
  const kindToday = (k, f = () => true) => sess.some((s) => s.kind === k && (s.day === today || s.at?.startsWith(iso)) && f(s));
  return { today, iso, due: due.length, reviewedToday, dayIndex, weakest, mistakes7, next, todayLess, drillToday, convToday, visitedToday, kindToday };
}

const DRILL_NAMES = { meaning: ['Kelime anlamı', 'Word meaning'], synonym: ['Eş anlam ve nüans', 'Synonyms and nuance'], zarif: ['Zarif Türkçe', 'Refined Turkish'], rhetoric: ['Söz sanatı', 'Figures'], fallacy: ['Safsata', 'Fallacies'], eloquence: ['Cümleyi incelt', 'Refine the sentence'], argument: ['Argüman kur', 'Build an argument'], translate: ['Çeviri', 'Translation'], grammar: ['Dil bilgisi', 'Grammar'], cards: ['Kendi kartlarım', 'My cards'], etym: ['Köken okuma', 'Origins'], agility: ['Konuşma çevikliği', 'Conversational agility'] };

// Builds today's steps for the chosen minutes. Every step: { id, block, mins, t, why, href, icon, auto }.
export async function buildProgramme(minutes = state.settings.dailyMinutes || 15) {
  const f = await facts();
  const dev = DEVICES[f.dayIndex % DEVICES.length], low = LOWNDES[f.dayIndex % LOWNDES.length];
  const ac = currentAcademy();
  const revMins = Math.max(2, Math.min(15, Math.ceil(f.due * 8 / 60)));
  const tDay = taskOfDay();
  const all = [
    { id: 'warm', block: 'morning', mins: 2, core: true, icon: 'bolt', href: '#/akici/dolgusuz/30', t: L('Isınma: 30 saniye dolgusuz konuş', 'Warm-up: 30 seconds, no fillers'), why: L('Akıcılık egzersizi; dolgu sayısı ölçülür', 'Fluency drill; fillers are counted'), auto: () => f.kindToday('akici') || f.kindToday('speak', (x) => x.target === 30) },
    { id: 'talk', block: 'morning', mins: Math.max(3, Math.ceil(tDay.sure / 60) + 3), core: true, icon: 'mic', href: `#/speak/t/${tDay.id}`, t: L('Bugünün konuşması: ', 'Today’s talk: ') + tDay.t, why: L('Konuş, koçun yorumunu al, daha iyi hâlini tekrar söyle', 'Speak, get coached, say it again better'), auto: () => f.kindToday('speak', (x) => x.task === tDay.id) },
    { id: 'review', block: 'morning', mins: revMins, icon: 'repeat', href: '#/review', t: L('Kart tekrarı', 'Card review'), why: f.due ? L(`${f.due} kart bekliyor (kart başına ~8 sn)`, `${f.due} cards due (~8 s per card)`) : L('Bekleyen kart yok; yeni kelimelerle başla', 'No cards due; start with new words'), auto: () => f.due === 0 || f.reviewedToday >= Math.min(20, f.due + f.reviewedToday), core: true },
    { id: 'words', block: 'morning', mins: 4, icon: 'cap', href: '#/academy/daily', t: L('Günün kelimeleri (TR + EN)', 'Words of the day (TR + EN)'), why: L('Yeni kelime, örnek ve köken', 'New words with examples and origins'), auto: () => f.visitedToday('academy'), core: true },
    { id: 'ety', block: 'morning', mins: 3, icon: 'tree', href: '#/atlas', t: L('Günün kökeni', 'Etymology of the day'), why: L('Kaynaklı köken zinciri', 'A sourced origin chain'), auto: () => f.visitedToday('atlas') },
    { id: 'lesson', block: 'afternoon', mins: f.next ? f.next[1].mins : 8, icon: 'layers', href: f.next ? `#/lessons/${f.next[0].id}/${f.next[1].id}` : '#/lessons', t: f.next ? L('Ders: ', 'Lesson: ') + L(...f.next[1].t) : L('Bir dersi tekrar et', 'Revisit a lesson'), why: L('Sıradaki tamamlanmamış ders', 'Your next unfinished lesson'), auto: () => f.todayLess },
    { id: 'device', block: 'afternoon', mins: 3, icon: 'scale', href: `#/rhetoric/device/${dev.id}`, t: L('Retorik teknik: ', 'Rhetorical technique: ') + L(dev.trName, dev.name), why: L('Günün söz sanatı; kendi cümleni kur', 'Figure of the day; write your own sentence'), auto: () => f.visitedToday('rhetoric') },
    { id: 'refine', block: 'afternoon', mins: 6, icon: 'quill', href: '#/drills/eloquence', t: L('Cümle inceltme (AI egzersizi)', 'Sentence refinement (AI drill)'), why: L('Açıklık, yalınlık, ritim', 'Clarity, economy, rhythm'), auto: () => f.drillToday('eloquence') },
    { id: 'ikna', block: 'afternoon', mins: 5, icon: 'scale', href: f.dayIndex % 2 ? '#/ikna/itiraz' : '#/ikna/guclu', t: f.dayIndex % 2 ? L('İtiraz karşılama', 'Handle objections') : L('Kararlı cümle', 'Committed sentences'), why: L('İkna Atölyesi: sesli, kısa tur', 'Persuasion Workshop: a short spoken round'), auto: () => f.kindToday('ikna') },
    { id: 'dogru', block: 'afternoon', mins: 4, icon: 'check', href: f.dayIndex % 2 ? '#/dogru/soyle' : '#/dogru/quiz', t: L('Doğru Türkçe', 'Correct Turkish'), why: L('Anlatım bozuklukları ve söyleyiş', 'Expression faults and pronunciation'), auto: () => f.kindToday('dogru') },
    { id: 'lowndes', block: 'evening', mins: 6, icon: 'users', href: `#/masterclass/lowndes/${low.n}`, t: `Lowndes #${low.n}: ${low.name}`, why: L('Lowndes × Yes! alıştırması', 'Lowndes × Yes! exercise'), auto: () => f.visitedToday('masterclass') },
    { id: 'conv', block: 'evening', mins: 10, icon: 'chat', href: '#/commlab', t: L('AI konuşma simülasyonu', 'AI conversation simulation'), why: L('Gerçekçi bir senaryoda pratik ve geri bildirim', 'Practice a realistic scenario with feedback'), auto: () => f.convToday },
    { id: 'retry', block: 'evening', mins: 3, icon: 'repeat', href: '#/speak', t: L('Bir konuşmanı yeniden söyle', 'Say a talk again'), why: L('Koçun geliştirdiği hâliyle ikinci deneme', 'Second try with the coach’s version'), auto: () => f.kindToday('speak', (x) => !!x.retry) },
    { id: 'review2', block: 'evening', mins: 3, icon: 'repeat', href: '#/review', t: L('Akşam tekrarı', 'Evening review'), why: L('Gün içinde eklenen kartlar', 'Cards added during the day'), auto: () => f.due === 0 && f.reviewedToday > 0 },
  ];
  // Nothing due and nothing reviewed today → no review steps (a step that is "done" without any work would be misleading).
  if (!f.due && !f.reviewedToday) for (const id of ['review', 'review2']) all.splice(all.findIndex((x) => x.id === id), 1);
  // Adaptive inserts
  if (f.weakest) all.splice(6, 0, { id: 'weak', block: 'afternoon', mins: 6, icon: 'goal', href: `#/drills/${f.weakest[0]}`, t: L('Zayıf alan: ', 'Weak area: ') + L(...(DRILL_NAMES[f.weakest[0]] || [f.weakest[0], f.weakest[0]])), why: L(`Ortalaman %${f.weakest[1]}; bir set daha`, `Your average is ${f.weakest[1]}%; one more set`), auto: () => f.drillToday(f.weakest[0]), core: f.weakest[1] < 60 });
  if (f.mistakes7 && LANG_ACADEMIES.includes(ac.id)) all.splice(2, 0, { id: 'mistakes', block: 'morning', mins: 5, icon: 'warn', href: `#/la/${ac.id}/mistaketest`, t: L('Hatalarımdan test', 'Test from my mistakes'), why: L(`Son 7 günde ${f.mistakes7} hata kaydı`, `${f.mistakes7} mistakes logged in 7 days`), auto: () => f.visitedToday('academy') });
  // Fit the budget: core steps first, then the rest in order, until the minutes are used.
  const budget = Number(minutes) || 15;
  const order = [...all.filter((s) => s.core), ...all.filter((s) => !s.core)];
  const pick = new Set(); let used = 0;
  for (const s of order) { if (used + s.mins <= budget || pick.size === 0) { pick.add(s.id); used += s.mins; } }
  const steps = all.filter((s) => pick.has(s.id));
  const manual = (await kvGet('plan:' + f.today, {})) || {};
  for (const s of steps) s.done = !!manual[s.id] || !!(await s.auto?.());
  return { minutes: budget, used, steps, today: f.today };
}

export async function programmeSummary() {
  const p = await buildProgramme();
  const next = p.steps.find((s) => !s.done);
  return { minutes: p.minutes, total: p.steps.length, done: p.steps.filter((s) => s.done).length, next: next ? { ...next, block: L(...BLOCKS.find((b) => b[0] === next.block).slice(1, 3)) } : null };
}

export async function render(el) {
  setContext({ label: L('Günlük program', 'Daily programme') });
  const p = await buildProgramme();
  const total = p.steps.length, nDone = p.steps.filter((s) => s.done).length;
  el.innerHTML = String(html`<div class="hero"><div class="eyebrow">VERBUM · ${L('BUGÜN', 'TODAY')}</div><h1>${L('Günlük program', 'Daily programme')}</h1>
      <p class="lede">${L('Sabah, öğle ve akşam için senin verinden kurulan bir program. Süreyi seç; program bekleyen kartlarına, hatalarına, sıradaki derse ve zayıf egzersiz alanına göre değişir. Yaptığın adımlar kendiliğinden işaretlenir.', 'A morning, afternoon and evening programme built from your own data. Choose the time; the programme follows your due cards, mistakes, next lesson and weakest drill area. Steps you complete tick themselves.')}</p></div>
    <div class="card" style="margin-bottom:var(--gap)"><div class="row between" style="flex-wrap:wrap;gap:10px">
      <div class="seg" role="radiogroup" aria-label="${L('Günlük süre', 'Daily time')}" id="plMin">${[5, 15, 30, 60].map((m) => html`<button role="radio" data-m="${m}" class="${p.minutes === m ? 'on' : ''}" aria-checked="${p.minutes === m}">${m} ${L('dk', 'min')}</button>`)}</div>
      <div class="grow" style="min-width:180px;max-width:360px"><div class="small"><b>${nDone}/${total}</b> ${L('adım', 'steps')} · ≈ ${p.used} ${L('dk planlandı', 'min planned')}</div>${progressBar(total ? nDone / total : 0)}</div></div></div>
    <div class="pl-grid">${BLOCKS.map(([id, tr, en, ic]) => { const st = p.steps.filter((s) => s.block === id); return html`<section class="card pl-block" data-block="${id}"><h3 style="margin-top:0">${icon(ic)} ${L(tr, en)} <span class="tiny muted">≈ ${st.reduce((a, s) => a + s.mins, 0)} ${L('dk', 'min')}</span></h3>
      ${st.length ? html`<div class="stack" style="gap:8px">${st.map((s) => html`<div class="pl-step ${s.done ? 'done' : ''}" data-step="${s.id}">
        <label class="pl-check"><input type="checkbox" data-chk="${s.id}" ${s.done ? 'checked' : ''} aria-label="${L('Tamamlandı', 'Done')}: ${s.t}"></label>
        <div class="grow"><div class="pl-t">${icon(s.icon)} ${s.t}</div><div class="tiny muted">${s.why} · ≈ ${s.mins} ${L('dk', 'min')}</div></div>
        <a class="btn sm ${s.done ? 'ghost' : 'primary'}" href="${s.href}" data-go="${s.id}">${s.done ? L('Tekrar', 'Again') : L('Başla', 'Start')}</a></div>`)}</div>` : html`<p class="small muted">${L('Bu süre için bu blokta adım yok. Süreyi artırırsan eklenir.', 'No steps in this block at this time budget. Increase the time to add some.')}</p>`}</section>`; })}</div>
    <p class="tiny muted" style="margin-top:var(--gap)">${L('Otomatik işaret: tekrar sayın, bugün tamamladığın ders, egzersiz ve konuşma oturumları ile bugün açtığın ekranlardan anlaşılır (yalnızca bu cihazda).', 'Auto-ticks come from your review count, lessons, drills and conversations completed today, and the screens you opened today (this device only).')}</p>`);
  $$('[data-m]', el).forEach((b) => (b.onclick = async () => { await setSetting('dailyMinutes', Number(b.dataset.m)); render(el); }));
  $$('[data-chk]', el).forEach((c) => (c.onchange = async () => {
    const k = 'plan:' + p.today, m = (await kvGet(k, {})) || {};
    if (c.checked) m[c.dataset.chk] = true; else delete m[c.dataset.chk];
    await kvSet(k, m); render(el);
    if (c.checked) toast(L('Adım tamamlandı.', 'Step done.'), 'ok', 1100);
  }));
}
