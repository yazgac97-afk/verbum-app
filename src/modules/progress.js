import { html, raw } from '../core/util.js';
import { L, state } from '../core/state.js';
import { db } from '../core/db.js';
import { learnState, STATE_LABEL } from '../srs/srs.js';
import { progressBar } from '../ui/components.js';
import { LOWNDES } from '../data/masterclass-lowndes.js';
import { YES } from '../data/masterclass-yes.js';

// 16 · PROGRESS & ANALYTICS — computed only from your own records. No population comparisons,
// no "intelligence scores".
export async function render(el) {
  const cards = await db.all('cards'), rev = await db.all('revlog'), ses = await db.all('sessions');
  const states = {}; cards.forEach((c) => { const s = learnState(c); states[s] = (states[s] || 0) + 1; });
  const words = cards.filter((c) => c.kind === 'word');
  const retained = words.filter((c) => ['REVIEWING', 'MASTERED'].includes(learnState(c))).length;
  const last30 = rev.filter((r) => Date.now() - new Date(r.at) < 30 * 86400000);
  const acc = last30.length ? Math.round(100 * last30.filter((r) => r.rating >= 3).length / last30.length) : null;
  // Activity heatmap (last 26 weeks)
  const dayCount = {};
  [...rev.map((r) => r.at), ...ses.map((s) => s.at), ...cards.map((c) => c.created)].forEach((t) => { if (!t) return; const k = t.slice(0, 10); dayCount[k] = (dayCount[k] || 0) + 1; });
  const days = []; const start = new Date(); start.setDate(start.getDate() - 7 * 26 + 1); start.setDate(start.getDate() - start.getDay());
  for (let d = new Date(start); d <= new Date(); d.setDate(d.getDate() + 1)) days.push(d.toISOString().slice(0, 10));
  let streak = 0; for (let d = new Date(); ; d.setDate(d.getDate() - 1)) { if (dayCount[d.toISOString().slice(0, 10)]) streak++; else break; }
  const kinds = {}; cards.forEach((c) => { kinds[c.kind] = kinds[c.kind] || { n: 0, m: 0 }; kinds[c.kind].n++; if (learnState(c) === 'MASTERED') kinds[c.kind].m++; });
  const lowCards = cards.filter((c) => c.extra?.book === 'lowndes'), yesCards = cards.filter((c) => c.extra?.book === 'yes');
  // Weekly reviews bars (last 12 weeks)
  const weeks = Array.from({ length: 12 }, (_, i) => { const end = Date.now() - i * 7 * 86400000; const st = end - 7 * 86400000; const r = rev.filter((x) => { const t = new Date(x.at).getTime(); return t > st && t <= end; }); return { n: r.length, ok: r.filter((x) => x.rating >= 3).length }; }).reverse();
  const maxW = Math.max(1, ...weeks.map((w) => w.n));
  const weakest = cards.filter((c) => c.fsrs.lapses > 0).sort((a, b) => b.fsrs.lapses - a.fsrs.lapses).slice(0, 10);
  el.innerHTML = String(html`
    <div class="hero"><h1>${L('İlerleme', 'Progress & Analytics')}</h1><p class="lede">${L('Yalnızca senin kayıtlarından hesaplanır.', 'Computed only from your own records.')}</p></div>
    <div class="grid g4 keep2">
      <div class="card stat"><div class="v">${words.length}</div><div class="l">${L('öğrenilen kelime (kartta)', 'words learned (in cards)')}</div></div>
      <div class="card stat"><div class="v">${retained}</div><div class="l">${L('kalıcı hafızada (tekrarda/ustalaşılmış)', 'retained (reviewing/mastered)')}</div></div>
      <div class="card stat"><div class="v">${acc ?? '—'}${acc != null ? '%' : ''}</div><div class="l">${L('son 30 gün tekrar doğruluğu', 'review accuracy, last 30 days')}</div></div>
      <div class="card stat"><div class="v">${streak}</div><div class="l">${L('günlük seri', 'day streak')}</div></div>
    </div>
    <div class="section-title"><h3>${L('Çalışma takvimi', 'Training calendar')}</h3></div>
    <div class="card"><div class="heat">${days.map((d) => { const n = dayCount[d] || 0; return raw(`<i class="${n > 20 ? 'l3' : n > 8 ? 'l2' : n ? 'l1' : ''}" title="${d}: ${n}"></i>`); })}</div></div>
    <div class="grid g2" style="margin-top:16px">
      <div class="card"><div class="caps">${L('Haftalık tekrar (son 12 hafta)', 'Weekly reviews (last 12 weeks)')}</div>
        <svg viewBox="0 0 360 120" style="width:100%;margin-top:10px">${raw(weeks.map((w, i) => `<rect x="${i * 30 + 4}" y="${110 - 100 * w.n / maxW}" width="22" height="${100 * w.n / maxW}" rx="3" fill="var(--line-strong)"/><rect x="${i * 30 + 4}" y="${110 - 100 * w.ok / maxW}" width="22" height="${100 * w.ok / maxW}" rx="3" fill="var(--accent)"/>`).join(''))}</svg>
        <div class="tiny muted">${L('Altın: doğru hatırlanan · gri: toplam', 'Gold: recalled correctly · grey: total')}</div></div>
      <div class="card"><div class="caps">${L('Kart durumları', 'Card states')}</div><div class="stack" style="margin-top:10px">${Object.entries(STATE_LABEL).map(([k, v]) => html`<div><div class="row between small"><span>${L(...v)}</span><span>${states[k] || 0}</span></div>${raw(String(progressBar((states[k] || 0) / Math.max(1, cards.length))))}</div>`)}</div></div>
    </div>
    <div class="grid g3" style="margin-top:16px">
      <div class="card"><div class="caps">${L('Konu bazında ustalık', 'Mastery by topic')}</div><div class="stack" style="margin-top:10px">${Object.entries(kinds).map(([k, v]) => html`<div><div class="row between small"><span>${k}</span><span>${v.m}/${v.n}</span></div>${raw(String(progressBar(v.m / Math.max(1, v.n))))}</div>`)}</div></div>
      <div class="card"><div class="caps">Lowndes × Yes!</div><div class="stack" style="margin-top:10px">
        <div><div class="row between small"><span>Lowndes</span><span>${lowCards.length}/${LOWNDES.length}</span></div>${raw(String(progressBar(lowCards.length / LOWNDES.length)))}</div>
        <div><div class="row between small"><span>Yes!</span><span>${yesCards.length}/${YES.length}</span></div>${raw(String(progressBar(yesCards.length / YES.length)))}</div></div></div>
      <div class="card"><div class="caps">${L('Uygulama', 'Practice')}</div><div class="stack small" style="margin-top:10px">
        <div class="row between"><span>${L('Konuşma görevleri', 'Speaking exercises')}</span><strong>${ses.filter((s) => s.kind === 'speaking').length}</strong></div>
        <div class="row between"><span>${L('Konuşma simülasyonları', 'Conversation simulations')}</span><strong>${ses.filter((s) => s.kind === 'conversation').length}</strong></div>
        <div class="row between"><span>${L('Pratik salonu oturumları', 'Gym sessions')}</span><strong>${ses.filter((s) => s.kind === 'gym').length}</strong></div></div></div>
    </div>
    <div class="section-title"><h3>${L('Zayıf noktalar', 'Weak spots')}</h3></div>
    <div class="card">${weakest.length ? weakest.map((c) => html`<div class="list-row"><span class="grow">${c.front}</span><span class="badge bad">${c.fsrs.lapses} ${L('unutma', 'lapses')}</span></div>`) : html`<span class="muted small">${L('Henüz yok.', 'None yet.')}</span>`}
      ${weakest.length ? html`<a class="btn small" href="#/gym/play/weak/all" style="margin-top:10px">${L('Zayıf nokta antrenmanı', 'Weakness training')}</a>` : ''}</div>`);
}
