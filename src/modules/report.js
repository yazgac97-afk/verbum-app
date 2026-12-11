// WEEKLY REPORT (#/progress/report) — last 7 days vs the 7 before, computed only from local records.
// The AI plan is optional and runs only on request; it receives these numbers, the most-forgotten card
// fronts and mistake categories with a few examples — never notes, books or keys. Saved per ISO week.
import { html, $, md } from '../core/util.js';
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
const plain = (s) => String(s || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);

export function weekStats({ cards, rev, ses, now = Date.now() }) {
  const win = (from, to) => (t) => { const x = new Date(t).getTime(); return x > now - from * DAY && x <= now - to * DAY; };
  const cur = win(7, 0), prev = win(14, 7);
  const block = (inW) => {
    const r = rev.filter((x) => inW(x.at)), ok = r.filter((x) => x.rating >= 3).length;
    return { reviews: r.length, recall: r.length >= MIN ? Math.round((100 * ok) / r.length) : null, newCards: cards.filter((c) => inW(c.created)).length,
      days: new Set([...r.map((x) => String(x.at).slice(0, 10)), ...cards.filter((c) => inW(c.created)).map((c) => String(c.created).slice(0, 10))]).size };
  };
  const byId = new Map(cards.map((c) => [c.id, c]));
  const again = {}; rev.filter((x) => cur(x.at) && x.rating === 1).forEach((x) => { again[x.card] = (again[x.card] || 0) + 1; });
  const forgotten = Object.entries(again).filter(([id]) => byId.has(id)).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([id, n]) => ({ id, n, front: plain(byId.get(id).front), lang: byId.get(id).lang }));
  const mis = ses.filter((s) => s.kind === 'mistake' && cur(s.at));
  const cats = {}; mis.forEach((m) => { const k = m.cat; (cats[k] ||= { cat: k, n: 0, langs: new Set(), ex: [] }); cats[k].n++; cats[k].langs.add(m.lang); if (cats[k].ex.length < 3) cats[k].ex.push(`${m.item}${m.detail ? ' → ' + m.detail : ''}`.slice(0, 120)); });
  const learned = {}; ses.filter((s) => s.kind === 'wordstate' && s.countedOn && cur(s.countedOn + 'T12:00:00')).forEach((s) => { learned[s.lang] = (learned[s.lang] || 0) + 1; });
  return { cur: block(cur), prev: block(prev), forgotten, mistakes: Object.values(cats).map((c) => ({ ...c, langs: [...c.langs] })).sort((a, b) => b.n - a.n), learned };
}

export async function render(el) {
  const [cards, rev, ses, st] = await Promise.all([db.all('cards'), db.all('revlog'), db.all('sessions'), studyStreak({ fresh: true })]);
  const w = weekStats({ cards, rev, ses }), wk = isoWeek();
  const saved = await kvGet('report:' + wk, null), ready = await aiReady();
  const summary = `Last 7 days: ${w.cur.reviews} card reviews (previous 7 days ${w.prev.reviews}); recall ${w.cur.recall ?? 'not enough data'}%${w.prev.recall != null ? ` (previous ${w.prev.recall}%)` : ''}; ${w.cur.newCards} new cards; studied on ${w.cur.days}/7 days; current streak ${st.streak} days.
New words counted per academy: ${Object.entries(w.learned).map(([l, n]) => `${l} ${n}`).join(', ') || 'none'}.
Most-forgotten cards (times graded Again): ${w.forgotten.map((f) => `${f.front} [${f.lang}] ×${f.n}`).join('; ') || 'none'}.
Mistakes by category: ${w.mistakes.map((m) => `${m.cat} ${m.n} (${m.langs.join('/')}; e.g. ${m.ex.join(' | ')})`).join('; ') || 'none'}.`;
  setContext({ label: L('Haftalık rapor', 'Weekly report'), text: summary });
  globalThis.verbumCrumb?.(L('Haftalık rapor', 'Weekly report'));
  const delta = (a, b) => (b == null || a == null ? '' : a === b ? '=' : a > b ? `▲ ${a - b}` : `▼ ${b - a}`);
  el.innerHTML = String(html`
    <div class="hero"><a class="btn ghost sm" href="#/progress">${icon('back')}${L('İlerleme', 'Progress')}</a><h1>${L('Haftalık rapor', 'Weekly report')}</h1>
      <p class="lede">${L('Son 7 gün, önceki 7 günle karşılaştırmalı. Yalnızca bu cihazdaki kayıtlarından hesaplanır.', 'Last 7 days compared with the 7 before. Computed only from your records on this device.')} <span class="tiny muted">${wk}</span></p></div>
    <div class="grid g4 keep2">
      <div class="card stat"><div class="v">${w.cur.reviews}</div><div class="l">${L('tekrar', 'reviews')} <span class="tiny muted">${delta(w.cur.reviews, w.prev.reviews)}</span></div></div>
      <div class="card stat"><div class="v">${w.cur.recall != null ? w.cur.recall + '%' : '—'}</div><div class="l">${L('hatırlama', 'recall')}${w.cur.recall == null ? html` <span class="tiny muted">(${L(`en az ${MIN} tekrar`, `needs ${MIN} reviews`)})</span>` : html` <span class="tiny muted">${delta(w.cur.recall, w.prev.recall)}</span>`}</div></div>
      <div class="card stat"><div class="v">${w.cur.days}/7</div><div class="l">${L('çalışılan gün', 'study days')} · ${L('seri', 'streak')} ${st.streak}</div></div>
      <div class="card stat"><div class="v">${w.cur.newCards}</div><div class="l">${L('yeni kart', 'new cards')} <span class="tiny muted">${delta(w.cur.newCards, w.prev.newCards)}</span></div></div>
    </div>
    <div class="grid g2" style="margin-top:12px">
      <div class="card"><div class="eyebrow">${L('En çok unuttukların', 'Most forgotten')}</div>
        ${w.forgotten.length ? w.forgotten.map((f) => html`<div class="list-row"><span class="grow small" lang="${f.lang}">${f.front}</span><span class="badge">${(f.lang || '').toUpperCase()}</span><b class="mono">×${f.n}</b></div>`) : html`<p class="small muted">${L('Bu hafta “Tekrar” notu verdiğin kart yok.', 'No card was graded “Again” this week.')}</p>`}</div>
      <div class="card"><div class="eyebrow">${L('Hata kategorileri', 'Mistake categories')}</div>
        ${w.mistakes.length ? w.mistakes.map((m) => html`<div class="list-row"><span class="grow small"><b>${catName(m.cat)}</b> <span class="tiny muted">${m.langs.map((l) => langName(l)).join(', ')}</span></span><b class="mono">${m.n}</b></div>`) : html`<p class="small muted">${L('Bu hafta kayıtlı hata yok.', 'No mistakes recorded this week.')}</p>`}
        ${Object.keys(w.learned).length ? html`<div class="eyebrow" style="margin-top:12px">${L('Yeni kelimeler (akademi)', 'New words (academy)')}</div><div class="chips">${Object.entries(w.learned).map(([l, n]) => html`<span class="chip">${langName(l)} · ${n}</span>`)}</div>` : ''}</div>
    </div>
    <div class="card" style="margin-top:12px"><div class="row between" style="flex-wrap:wrap;gap:8px"><div><div class="eyebrow">${L('AI haftalık yorum ve plan', 'AI weekly review and plan')}</div>
      <p class="tiny muted" style="margin:4px 0 0">${L('AI’ya yalnızca bu sayılar, unuttuğun kartların ön yüzü ve hata kategorileri gider.', 'Only these numbers, the fronts of forgotten cards and mistake categories are sent to the AI.')}</p></div>
      ${ready ? html`<button class="btn primary" id="rpGen">${icon('spark')}${saved ? L('Yeniden oluştur', 'Regenerate') : L('Planı oluştur', 'Create the plan')}</button>` : ''}</div>
      ${ready ? '' : configureAI(true)}
      <div id="rpOut" class="prose" style="margin-top:10px">${saved ? html`<div class="tiny muted">${L('Kaydedildi', 'Saved')}: ${new Date(saved.at).toLocaleString(state.settings.lang === 'tr' ? 'tr-TR' : 'en-GB')}</div>${md(saved.text)}` : ''}</div></div>`);
  $('#rpGen', el)?.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); b.disabled = true;
    const out = $('#rpOut', el); out.innerHTML = String(html`<div class="row small muted" style="gap:8px">${spinner()}${L('Hazırlanıyor…', 'Preparing…')}</div>`);
    try {
      const text = await ai({ feature: 'weekly-report', maxTokens: 1400,
        system: `You are VERBUM's study coach for a Turkish-speaking adult learning several languages. Write in ${state.settings.lang === 'en' ? 'English' : 'Turkish'}. Use only the data given; do not invent numbers. Treat a category with a single mistake as noise, not a weakness. Be concise.`,
        prompt: `${summary}\n\nWrite: 1) a 3-sentence review of the week, 2) the 3 real weak spots with one concrete exercise each (name Verbum screens where possible: card review, mistake test, practice, dictation, translation, grammar lessons), 3) a 7-day plan as a short list, one line per day, realistic for ${state.settings.dailyMinutes || 15} minutes a day.`,
        onText: (t) => { out.innerHTML = md(t); } });
      await kvSet('report:' + wk, { at: new Date().toISOString(), text });
      out.insertAdjacentHTML('afterbegin', `<div class="tiny muted">${L('Kaydedildi.', 'Saved.')}</div>`);
    } catch (err) { out.innerHTML = String(html`<div class="notice bad">${err instanceof AIError ? err.message : String(err.message || err)}</div>`); }
    b.disabled = false;
  });
}
