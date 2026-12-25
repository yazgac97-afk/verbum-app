// WEEKLY REPORT (#/progress/report) — last 7 days vs the 7 before, computed only from local records.
// The AI plan is optional and runs only on request; it receives these numbers, the most-forgotten card
// fronts and mistake categories with a few examples — never notes, books or keys. Saved per ISO week.
import { html, raw, $, md } from '../core/util.js';
import { L, state, setContext } from '../core/state.js';
import { db, kvGet, kvSet } from '../core/db.js';
import { icon, spinner } from '../ui/components.js';
import { ai, aiReady, AIError } from '../ai/client.js';
import { configureAI } from './shared.js';
import { MISTAKE_CATS } from '../academies/profile.js';
import { langName } from '../academies/registry.js';
import { studyStreak } from '../core/stats.js';

const DAY = 864e5, MIN = 20;
const catName = (c) => L(...(MISTAKE_CATS.find((x) => x[0] === c) || [c, c, c]).slice(1));
export function isoWeek(d = new Date()) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return `${t.getUTCFullYear()}-W${String(Math.ceil(((t - y0) / DAY + 1) / 7)).padStart(2, '0')}`;
}
const localDay = (t) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };
const plain = (s) => String(s || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);

/** The two windows being compared, as calendar days in local time.
 *  rolling: today and the 6 days before vs the 7 before that. calendar: this Monday–Sunday week (to today) vs last week. */
export function windows(mode = 'rolling', now = Date.now()) {
  const day0 = (n) => { const d = new Date(now); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - n); return d; };
  if (mode === 'calendar') { const back = (new Date(now).getDay() + 6) % 7; return { cur: [day0(back), day0(back - 6)], prev: [day0(back + 7), day0(back + 1)] }; }
  return { cur: [day0(6), day0(0)], prev: [day0(13), day0(7)] };
}
export function weekStats({ cards, rev, ses, now = Date.now(), mode = 'rolling' }) {
  // Calendar-day windows (local time). (A rolling 7×24 h window can touch 8 calendar dates, which showed "8/7 study days".)
  const W = windows(mode, now);
  const inside = ([a, b]) => (t) => { const x = new Date(t).getTime(), end = new Date(b); end.setHours(23, 59, 59, 999); return x >= a.getTime() && x <= Math.min(end.getTime(), now); };
  const cur = inside(W.cur), prev = inside(W.prev);
  const block = (inW) => {
    const r = rev.filter((x) => inW(x.at)), ok = r.filter((x) => x.rating >= 3).length;
    return { reviews: r.length, recall: r.length >= MIN ? Math.round((100 * ok) / r.length) : null, newCards: cards.filter((c) => inW(c.created)).length,
      days: new Set([...r.map((x) => localDay(x.at)), ...cards.filter((c) => inW(c.created)).map((c) => localDay(c.created))]).size };
  };
  const byId = new Map(cards.map((c) => [c.id, c]));
  const again = {}; rev.filter((x) => cur(x.at) && x.rating === 1).forEach((x) => { again[x.card] = (again[x.card] || 0) + 1; });
  const forgotten = Object.entries(again).filter(([id]) => byId.has(id)).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([id, n]) => ({ id, n, front: plain(byId.get(id).front), lang: byId.get(id).lang }));
  const mis = ses.filter((s) => s.kind === 'mistake' && cur(s.at));
  const cats = {}; mis.forEach((m) => { const k = m.cat; (cats[k] ||= { cat: k, n: 0, langs: new Set(), ex: [] }); cats[k].n++; cats[k].langs.add(m.lang); if (cats[k].ex.length < 3) cats[k].ex.push(`${m.item}${m.detail ? ' → ' + m.detail : ''}`.slice(0, 120)); });
  const learned = {}; ses.filter((s) => s.kind === 'wordstate' && s.countedOn && cur(s.countedOn + 'T12:00:00')).forEach((s) => { learned[s.lang] = (learned[s.lang] || 0) + 1; });
  return { range: W, cur: block(cur), prev: block(prev), forgotten, mistakes: Object.values(cats).map((c) => ({ ...c, langs: [...c.langs] })).sort((a, b) => b.n - a.n), learned };
}

const fmtRange = ([a, b]) => { const loc = state.settings.lang === 'tr' ? 'tr-TR' : 'en-GB'; const same = a.getMonth() === b.getMonth(); return `${a.toLocaleDateString(loc, same ? { day: 'numeric' } : { day: 'numeric', month: 'long' })}–${b.toLocaleDateString(loc, { day: 'numeric', month: 'long', year: 'numeric' })}`; };
/** “%74 → %80, +6 yüzde puanı” — recall change in percentage points, never as a relative percent. */
export function recallDelta(a, b) {
  if (a == null) return '';
  if (b == null) return L(`%${a} (önceki dönemde yeterli veri yok)`, `${a}% (not enough data in the previous period)`);
  const d = a - b;
  return L(`%${b} → %${a}, ${d > 0 ? '+' : d < 0 ? '−' : '±'}${Math.abs(d)} yüzde puanı`, `${b}% → ${a}%, ${d > 0 ? '+' : d < 0 ? '−' : '±'}${Math.abs(d)} percentage points`);
}
export async function render(el, params = []) {
  const mode = params[0] === 'cal' ? 'calendar' : 'rolling';
  const [cards, rev, ses, st] = await Promise.all([db.all('cards'), db.all('revlog'), db.all('sessions'), studyStreak({ fresh: true })]);
  const w = weekStats({ cards, rev, ses, mode }), wk = isoWeek();
  const saved = await kvGet('report:' + wk, null), ready = await aiReady();
  const now = new Date(), due = cards.filter((c) => !c.suspended && new Date(c.fsrs.due) <= now);
  // A weakness needs repeated evidence: categories with fewer than 3 mistakes are shown, but not called weak.
  const weak = w.mistakes.filter((m) => m.n >= 3), thin = w.mistakes.filter((m) => m.n < 3);
  const dueByLang = {}; due.forEach((c) => { dueByLang[c.lang] = (dueByLang[c.lang] || 0) + 1; });
  const topLang = Object.entries(dueByLang).sort((a, b) => b[1] - a[1])[0]?.[0];
  const plan = [];
  if (due.length) plan.push({ t: L(`${due.length} bekleyen kartı tekrar et`, `Review your ${due.length} due cards`), href: topLang && Object.keys(dueByLang).length === 1 ? `#/review/lang/${topLang}` : '#/review' });
  weak.slice(0, 2).forEach((m) => { const l = m.langs[0]; plan.push({ t: L(`${catName(m.cat)}: hatalarından kısa test (${m.n} hata)`, `${catName(m.cat)}: a short test from your mistakes (${m.n})`), href: ['en', 'fr', 'it', 'es'].includes(l) ? `#/la/${l}/mistaketest` : '#/practice' }); });
  if (w.forgotten.length) plan.push({ t: L(`En çok unuttuğun ${w.forgotten.length} kartın hafıza ipucunu güçlendir`, `Strengthen memory aids for your ${w.forgotten.length} most-forgotten cards`), href: '#/review/browse' });
  if (w.cur.days < 4) { const l = state.settings.academy; plan.push({ t: L('Her gün 5 dakikalık bir oturum: seriyi kur', 'A 5-minute session every day: build the streak'), href: ['en', 'fr', 'it', 'es'].includes(l) ? `#/la/${l}/session/5` : '#/today' }); }
  const summary = `${mode === 'calendar' ? 'Calendar week' : 'Last 7 days'} (${fmtRange(w.range.cur)}): ${w.cur.reviews} card reviews (previous period ${fmtRange(w.range.prev)}: ${w.prev.reviews}); recall ${w.cur.recall ?? 'not enough data'}%${w.prev.recall != null ? ` (previous ${w.prev.recall}%)` : ''}; ${w.cur.newCards} new cards; studied on ${w.cur.days}/7 days; current streak ${st.streak} days.
New words counted per academy: ${Object.entries(w.learned).map(([l, n]) => `${l} ${n}`).join(', ') || 'none'}.
Most-forgotten cards (times graded Again): ${w.forgotten.map((f) => `${f.front} [${f.lang}] ×${f.n}`).join('; ') || 'none'}.
Mistakes by category: ${w.mistakes.map((m) => `${m.cat} ${m.n} (${m.langs.join('/')}; e.g. ${m.ex.join(' | ')})`).join('; ') || 'none'}.`;
  setContext({ label: L('Haftalık rapor', 'Weekly report'), text: summary });
  globalThis.verbumCrumb?.(L('Haftalık rapor', 'Weekly report'));
  const delta = (a, b) => (b == null || a == null ? '' : a === b ? '=' : a > b ? `▲ ${a - b}` : `▼ ${b - a}`);
  el.innerHTML = String(html`
    <div class="hero"><a class="btn ghost sm" href="#/progress">${icon('back')}${L('İlerleme', 'Progress')}</a><h1>${L('Haftalık rapor', 'Weekly report')}</h1>
      <div class="seg" role="radiogroup" aria-label="${L('Dönem', 'Period')}" style="margin:6px 0"><a class="seg-a ${mode === 'rolling' ? 'on' : ''}" href="#/progress/report" role="radio" aria-checked="${mode === 'rolling'}">${L('Son 7 gün', 'Last 7 days')}</a><a class="seg-a ${mode === 'calendar' ? 'on' : ''}" href="#/progress/report/cal" role="radio" aria-checked="${mode === 'calendar'}">${L('Takvim haftası (Pzt–Paz)', 'Calendar week (Mon–Sun)')}</a></div>
      <p class="lede"><b>${fmtRange(w.range.cur)}</b>${mode === 'rolling' ? L(' (bugün dahil)', ' (today included)') : L(' (bu hafta, bugüne kadar)', ' (this week, so far)')} · ${L('karşılaştırma', 'compared with')}: ${fmtRange(w.range.prev)}. <span class="tiny muted">${L('Yalnızca bu cihazdaki kayıtlarından hesaplanır', 'Computed only from your records on this device')} · ${wk}</span></p></div>
    <h2 class="section-title">1 · ${L('Ne yaptım?', 'What did I do?')}</h2>
    <div class="grid g4 keep2">
      <a class="card stat hover" href="#/review/browse"><div class="v">${w.cur.reviews}</div><div class="l">${L('kart tekrarı', 'card reviews')} <span class="tiny muted nowrap">${delta(w.cur.reviews, w.prev.reviews)}</span></div></a>
      <div class="card stat"><div class="v">${w.cur.recall != null ? '%' + w.cur.recall : '—'}</div><div class="l">${L('hatırlama (İyi/Kolay oranı)', 'recall (Good/Easy share)')}${w.cur.recall == null ? html` <span class="tiny muted">(${L(`en az ${MIN} tekrar gerekir`, `needs ${MIN} reviews`)})</span>` : html`<div class="tiny muted">${recallDelta(w.cur.recall, w.prev.recall)}</div>`}</div></div>
      <div class="card stat"><div class="v">${w.cur.days}/7</div><div class="l">${L('çalışılan gün', 'study days')} · ${L('seri', 'streak')} ${st.streak}</div></div>
      <div class="card stat"><div class="v">${w.cur.newCards}</div><div class="l">${L('yeni kart', 'new cards')} <span class="tiny muted nowrap">${delta(w.cur.newCards, w.prev.newCards)}</span></div></div>
    </div>
    <p class="tiny muted" style="margin:6px 0 0">${L('“Yeni kart”: destene herhangi bir yerden eklenen kart (sözlük, okuma, ders, stüdyo…). “Yeni kelime (akademi)”: Kelime Akademisi’nde “Biliyorum” ya da “Öğreniyorum” ile o gün sayılan kelime; kart oluşturmayabilir.', '“New card”: a card added to your deck from anywhere (lexicon, reading, lesson, studio…). “New word (academy)”: a word counted that day in the Vocabulary Academy with “I know it” or “Learning”; it may not create a card.')}</p>
    ${Object.keys(w.learned).length ? html`<div class="chips" style="margin-top:6px"><span class="tiny muted" style="align-self:center">${L('Yeni kelime (akademi)', 'New words (academy)')}:</span>${Object.entries(w.learned).map(([l, n]) => html`<a class="chip" href="#/la/${l}/words">${langName(l)} · ${n}</a>`)}</div>` : ''}
    <h2 class="section-title">2 · ${L('Nerede zorlanıyorum?', 'Where am I struggling?')}</h2>
    <div class="grid g2">
      <div class="card"><div class="eyebrow">${L('En çok unuttukların', 'Most forgotten')}</div>
        ${w.forgotten.length ? w.forgotten.map((f) => html`<a class="list-row" href="#/review/card/${f.id}"><span class="grow small" lang="${f.lang}">${f.front}</span><span class="badge">${(f.lang || '').toUpperCase()}</span><b class="mono nowrap">×${f.n}</b></a>`) : html`<p class="small muted">${L('Bu dönemde “Tekrar” notu verdiğin kart yok.', 'No card was graded “Again” in this period.')}</p>`}</div>
      <div class="card"><div class="eyebrow">${L('Hata kategorileri', 'Mistake categories')}</div>
        ${weak.length ? weak.map((m) => html`<a class="list-row" href="${['en', 'fr', 'it', 'es'].includes(m.langs[0]) ? `#/la/${m.langs[0]}/mistaketest` : '#/practice'}"><span class="grow small"><b>${catName(m.cat)}</b> <span class="tiny muted">${m.langs.map((l) => langName(l)).join(', ')}</span></span><b class="mono nowrap">${m.n}</b></a>`) : html`<p class="small muted">${L('Tekrarlayan (3+) bir hata kategorisi yok.', 'No recurring (3+) mistake category.')}</p>`}
        ${thin.length ? html`<p class="tiny muted" style="margin-top:8px">${L('Henüz zayıflık sayılmaz (1–2 hata)', 'Not yet a weakness (1–2 mistakes)')}: ${thin.map((m) => `${catName(m.cat)} ${m.n}`).join(', ')}</p>` : ''}</div>
    </div>
    <h2 class="section-title">3 · ${L('Şimdi ne yapmalıyım?', 'What should I do next?')}</h2>
    <div class="card">${plan.length ? html`<ol class="la-plan">${plan.map((x) => html`<li><a href="${x.href}">${x.t}</a></li>`)}</ol>` : html`<p class="small muted">${L('Yapılacak acil bir şey yok; yeni bir ders ya da okuma metni seçebilirsin.', 'Nothing urgent; pick a new lesson or reading text.')}</p>`}
      <p class="tiny muted">${L('Bu öneriler cihazda, yukarıdaki sayılardan üretildi (AI kullanılmadı).', 'These suggestions were made on the device from the numbers above (no AI).')}</p></div>
    <div class="card" style="margin-top:12px"><div class="row between" style="flex-wrap:wrap;gap:8px"><div><div class="eyebrow">${L('AI haftalık yorum ve plan (isteğe bağlı)', 'AI weekly review and plan (optional)')}</div>
      <p class="tiny muted" style="margin:4px 0 0">${L('AI’ya yalnızca bu sayılar, unuttuğun kartların ön yüzü ve hata kategorileri gider.', 'Only these numbers, the fronts of forgotten cards and mistake categories are sent to the AI.')}</p></div>
      ${ready ? html`<button class="btn primary" id="rpGen">${icon('spark')}${saved ? L('Yeniden oluştur', 'Regenerate') : L('Planı oluştur', 'Create the plan')}</button>` : ''}</div>
      ${ready ? '' : configureAI(true)}
      <div id="rpOut" class="prose ${saved ? 'ai-result' : ''}" style="margin-top:10px">${saved ? html`<div class="tiny muted">${L('Kaydedildi', 'Saved')}: ${new Date(saved.at).toLocaleString(state.settings.lang === 'tr' ? 'tr-TR' : 'en-GB')}</div>${raw(md(saved.text))}` : ''}</div></div>`);
  $('#rpGen', el)?.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); b.disabled = true;
    const out = $('#rpOut', el); out.classList.remove('ai-result'); out.innerHTML = String(html`<div class="row small muted" style="gap:8px">${spinner()}${L('Hazırlanıyor…', 'Preparing…')}</div>`);
    try {
      const text = await ai({ feature: 'weekly-report', maxTokens: 1400,
        system: `You are VERBUM's study coach for a Turkish-speaking adult learning several languages. Write in ${state.settings.lang === 'en' ? 'English' : 'Turkish'}. Use only the data given; do not invent numbers. Treat a category with a single mistake as noise, not a weakness. Be concise.`,
        prompt: `${summary}\n\nWrite: 1) a 3-sentence review of the week, 2) the 3 real weak spots with one concrete exercise each (name Verbum screens where possible: card review, mistake test, practice, dictation, translation, grammar lessons), 3) a 7-day plan as a short list, one line per day, realistic for ${state.settings.dailyMinutes || 15} minutes a day.`,
        onText: (t) => { out.innerHTML = md(t); } });
      await kvSet('report:' + wk, { at: new Date().toISOString(), text });
      out.insertAdjacentHTML('afterbegin', `<div class="tiny muted">${L('Kaydedildi.', 'Saved.')}</div>`);
      out.classList.add('ai-result');
    } catch (err) { out.innerHTML = String(html`<div class="notice bad">${err instanceof AIError ? err.message : String(err.message || err)}</div>`); }
    b.disabled = false;
  });
}
