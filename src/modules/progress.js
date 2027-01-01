import { html, raw, $ } from '../core/util.js';
import { L, state } from '../core/state.js';
import { db } from '../core/db.js';
import { learnState, STATE_LABEL } from '../srs/srs.js';
import { progressBar, icon } from '../ui/components.js';
import { LOWNDES } from '../data/masterclass-lowndes.js';
import { YES } from '../data/masterclass-yes.js';
import { TRACKS } from '../data/lessons.js';
import { DRILLS } from './drills.js';
import { GAMES } from './gym.js';
import { kvGet } from '../core/db.js';
import { speakingProgress } from './speakstats.js';

// 16 · PROGRESS & ANALYTICS — computed only from your own records. No population comparisons,
// no "intelligence scores".
const RANGES = [[7, '7 gün', '7 days'], [30, '30 gün', '30 days'], [90, '90 gün', '90 days'], [365, '1 yıl', '1 year'], [0, 'Tümü', 'All time']];
const MIN_REVIEWS = 20; // below this, percentages are too noisy to show
const pct = (a, b) => (b >= MIN_REVIEWS ? Math.round((100 * a) / b) : null);
const info = (t) => html`<details class="stat-info"><summary aria-label="${L('Nasıl hesaplanır?', 'How is this calculated?')}">?</summary><p class="tiny">${t}</p></details>`;

export async function render(el, params = {}) {
  if (params[0] === 'report') return (await import('./report.js')).render(el, Object.values(params).slice(1));
  const cards = await db.all('cards'), rev = await db.all('revlog'), ses = await db.all('sessions');
  const range = Number(sessionStorage.getItem('vrange') ?? 30);
  const since = range ? Date.now() - range * 86400000 : 0;
  const inR = (t) => t && new Date(t).getTime() >= since;
  const states = {}; cards.forEach((c) => { const s = c.suspended ? null : learnState(c); if (s) states[s] = (states[s] || 0) + 1; });
  const words = cards.filter((c) => c.kind === 'word');
  const retained = words.filter((c) => !c.suspended && ['REVIEWING', 'MASTERED'].includes(learnState(c))).length;
  const rr = rev.filter((r) => inR(r.at));
  const acc = pct(rr.filter((r) => r.rating >= 3).length, rr.length);
  const prod = rr.filter((r) => r.dir === 'production'), recog = rr.filter((r) => r.dir === 'recognition');
  const accProd = pct(prod.filter((r) => r.rating >= 3).length, prod.length), accRec = pct(recog.filter((r) => r.rating >= 3).length, recog.length);
  const timed = rr.filter((r) => r.ms > 0 && r.ms < 120000);
  const avgMs = timed.length >= MIN_REVIEWS ? timed.reduce((a, r) => a + r.ms, 0) / timed.length : null;
  const added = cards.filter((c) => inR(c.created)).length;
  const studyDays = new Set([...rr.map((r) => r.at.slice(0, 10)), ...ses.filter((x) => inR(x.at)).map((x) => x.at.slice(0, 10))]).size;
  const rangeLabel = L(...(RANGES.find((r) => r[0] === range) || RANGES[1]).slice(1));
  const noData = (n) => html`<span class="nodata" title="${L(`En az ${MIN_REVIEWS} tekrar gerekir`, `Needs at least ${MIN_REVIEWS} reviews`)}">${L('yetersiz veri', 'not enough data')}<span class="tiny muted"> · ${n}/${MIN_REVIEWS}</span></span>`;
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
  // v0.8 — mastery by area (master brief §XVI): lessons, drill modules, gym game types. Only own records;
  // fewer than 3 attempts shows “not enough data” instead of a percentage.
  const lessonsDone = (await kvGet('lessons:done', {})) || {};
  const lessonRows = TRACKS.map((t) => { const ds = t.lessons.map((l) => lessonsDone[t.id + '.' + l.id]).filter(Boolean); const sc = ds.length ? Math.round((100 * ds.reduce((a, d) => a + d.score / Math.max(1, d.of), 0)) / ds.length) : null; return { title: L(...t.t), n: ds.length, of: t.lessons.length, sc, href: '#/lessons/' + t.id }; });
  const drillSes = ses.filter((x) => x.kind === 'drill' && inR(x.at));
  const drillRows = DRILLS.map((d) => { const xs = drillSes.filter((x) => x.module === d.id).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 5); return { title: L(...d.t), n: xs.length, sc: xs.length >= 3 ? Math.round(xs.reduce((a, x) => a + x.score, 0) / xs.length) : null, href: '#/drills/' + d.id }; }).filter((r) => r.n);
  const gymTot = {}; ses.filter((x) => x.kind === 'gym' && inR(x.at) && x.perType).forEach((x) => Object.entries(x.perType).forEach(([k, [ok, n]]) => { const g = (gymTot[k] ||= [0, 0]); g[0] += ok; g[1] += n; }));
  const gymRows = GAMES.filter(([id]) => gymTot[id]).map(([id, tr, en]) => ({ title: L(tr, en), n: gymTot[id][1], sc: gymTot[id][1] >= 3 ? Math.round((100 * gymTot[id][0]) / gymTot[id][1]) : null, href: '#/gym/play/mixed/' + id }));
  const level = (sc) => (sc == null ? '' : sc >= 80 ? L('ustalık', 'mastery') : sc >= 60 ? L('gelişiyor', 'developing') : L('çalışılmalı', 'needs work'));
  const mrow = (r, unit) => html`<a class="mrow" href="${r.href}"><span class="grow">${r.title}</span><span class="tiny muted">${r.of ? `${r.n}/${r.of}` : `${r.n} ${unit}`}</span><span class="mv ${r.sc == null ? '' : r.sc >= 80 ? 'ok' : r.sc >= 60 ? 'mid' : 'low'}">${r.of && !r.n ? '—' : r.sc == null ? L('veri az', 'too few') : r.sc + '%'}</span><span class="tiny muted ml">${r.of && !r.n ? L('başlanmadı', 'not started') : level(r.sc)}</span></a>`;
  const weakest = cards.filter((c) => c.fsrs.lapses > 0).sort((a, b) => b.fsrs.lapses - a.fsrs.lapses).slice(0, 10);
  const spHtml = await speakingProgress();
  el.innerHTML = String(html`
    <div class="hero"><h1>${L('İlerleme', 'Progress & Analytics')}</h1><p class="lede">${L('Yalnızca senin kayıtlarından hesaplanır.', 'Computed only from your own records.')}</p><a class="btn sm" href="#/progress/report" style="margin-top:8px">${icon('chart')}${L('Haftalık rapor', 'Weekly report')}</a></div>
    <div style="margin-bottom:var(--s-5)">${spHtml}</div>
    <div class="row between" style="flex-wrap:wrap;gap:8px;margin-bottom:var(--s-4)"><div class="seg" role="radiogroup" aria-label="${L('Dönem', 'Period')}">${RANGES.map(([d, tr, en]) => html`<button role="radio" data-range="${d}" class="${range === d ? 'on' : ''}" aria-checked="${range === d}">${L(tr, en)}</button>`)}</div><span class="tiny muted">${L('Seçili dönem', 'Selected period')}: ${rangeLabel}</span></div>
    <div class="grid g4 keep2">
      <div class="card stat"><div class="v">${rr.length}</div><div class="l">${L('tekrar', 'reviews')}</div>${info(L('Seçili dönemde verdiğin hatırlama notu sayısı (Tekrar/Zor/İyi/Kolay).', 'Number of recall grades (Again/Hard/Good/Easy) you gave in the selected period.'))}</div>
      <div class="card stat"><div class="v">${acc != null ? acc + '%' : noData(rr.length)}</div><div class="l">${L('hatırlama oranı', 'recall rate')}</div>${info(L('“İyi” ya da “Kolay” verilen tekrarların payı. “Zor” ve “Tekrar” hatırlanmamış sayılır. 20 tekrardan azsa gösterilmez.', 'Share of reviews graded Good or Easy; Hard and Again count as not recalled. Hidden below 20 reviews.'))}</div>
      <div class="card stat"><div class="v">${studyDays}</div><div class="l">${L('çalışılan gün', 'study days')}</div>${info(L('En az bir tekrar ya da kayıtlı oturum olan gün sayısı.', 'Days with at least one review or recorded session.'))}</div>
      <div class="card stat"><div class="v">${added}</div><div class="l">${L('yeni kart', 'new cards')}</div>${info(L('Seçili dönemde oluşturulan kart sayısı.', 'Cards created in the selected period.'))}</div>
    </div>
    <div class="grid g4 keep2" style="margin-top:12px">
      <div class="card stat"><div class="v">${words.length}</div><div class="l">${L('kelime kartı', 'word cards')}</div>${info(L('Tüm zamanlar; dönemden bağımsız.', 'All time; independent of the period.'))}</div>
      <div class="card stat"><div class="v">${retained}</div><div class="l">${L('kalıcı hafızada', 'retained')}</div>${info(L('Durumu “Tekrarda” ya da “Ustalaşıldı” olan kelime kartları (askıdakiler hariç). Ustalaşıldı: FSRS kararlılığı ≥ 60 gün.', 'Word cards in Reviewing or Mastered (suspended excluded). Mastered: FSRS stability ≥ 60 days.'))}</div>
      <div class="card stat"><div class="v">${accProd != null ? accProd + '%' : noData(prod.length)}</div><div class="l">${L('aktif hatırlama', 'active recall')}</div>${info(L('Tanımdan kelimeyi üretmen istenen (üretim yönü) tekrarlarda hatırlama oranı. Tanıma yönü' + (accRec != null ? ': %' + accRec : ': yetersiz veri') + '.', 'Recall rate on production-direction reviews (definition → word). Recognition direction' + (accRec != null ? ': ' + accRec + '%' : ': not enough data') + '.'))}</div>
      <div class="card stat"><div class="v">${avgMs != null ? (avgMs / 1000).toFixed(1) + ' s' : noData(timed.length)}</div><div class="l">${L('ort. yanıt süresi', 'avg response time')}</div>${info(L('Kart gösterildikten notu verene kadar geçen ortalama süre (2 dakikadan uzun olanlar dışarıda).', 'Average time from showing a card to grading it (over 2 minutes excluded).'))}</div>
    </div>
    <div class="section-title"><h3>${L('Çalışma takvimi', 'Training calendar')}</h3><span class="small muted">${L('Günlük seri', 'Day streak')}: <strong>${streak}</strong></span></div>
    <div class="card"><div class="heat">${days.map((d) => { const n = dayCount[d] || 0; return raw(`<i class="${n > 20 ? 'l3' : n > 8 ? 'l2' : n ? 'l1' : ''}" title="${d}: ${n}"></i>`); })}</div></div>
    <div class="grid g2" style="margin-top:16px">
      <div class="card"><div class="caps">${L('Haftalık tekrar (son 12 hafta)', 'Weekly reviews (last 12 weeks)')}</div>
        <svg viewBox="0 0 360 120" style="width:100%;margin-top:10px">${raw(weeks.map((w, i) => `<rect x="${i * 30 + 4}" y="${110 - 100 * w.n / maxW}" width="22" height="${100 * w.n / maxW}" rx="3" fill="var(--line-strong)"/><rect x="${i * 30 + 4}" y="${110 - 100 * w.ok / maxW}" width="22" height="${100 * w.ok / maxW}" rx="3" fill="var(--accent)"/>`).join(''))}</svg>
        <div class="tiny muted">${L('Vurgu rengi: doğru hatırlanan · gri: toplam', 'Accent: recalled correctly · grey: total')}</div></div>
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
    <div class="section-title"><h3>${L('Alan bazında ustalık', 'Mastery by area')}</h3>${info(L('Dersler: tamamlanan dersler ve ortalama “kendini dene” puanı. Egzersizler: modül başına son 5 setin ortalaması. Pratik Salonu: oyun türü başına doğru oranı (v0.8 ve sonrası oturumlar). En az 3 deneme yoksa yüzde gösterilmez. ≥80% ustalık, 60–79% gelişiyor.', 'Lessons: completed lessons and average self-test score. Drills: mean of the last 5 sets per module. Gym: accuracy per game type (sessions from v0.8 on). No percentage below 3 attempts. ≥80% mastery, 60–79% developing.'))}</div>
    <div class="grid g3 mastery-grid">
      <div class="card"><div class="caps">${L('Dersler', 'Lessons')}</div><div class="stack" style="margin-top:8px;gap:2px">${lessonRows.map((r) => mrow({ ...r, sc: r.n ? r.sc : null }))}</div></div>
      <div class="card"><div class="caps">${L('AI egzersizleri', 'AI drills')} · ${rangeLabel}</div>${drillRows.length ? html`<div class="stack" style="margin-top:8px;gap:2px">${drillRows.map((r) => mrow(r, L('set', 'sets')))}</div>` : html`<p class="small muted">${L('Bu dönemde egzersiz seti yok.', 'No drill sets in this period.')} <a href="#/drills">${L('Egzersizler', 'Drills')} →</a></p>`}</div>
      <div class="card"><div class="caps">${L('Pratik Salonu', 'Practice Gym')} · ${rangeLabel}</div>${gymRows.length ? html`<div class="stack" style="margin-top:8px;gap:2px">${gymRows.map((r) => mrow(r, L('soru', 'questions')))}</div>` : html`<p class="small muted">${L('Bu dönemde oyun türü kaydı yok.', 'No game-type records in this period.')} <a href="#/gym">${L('Salon', 'Gym')} →</a></p>`}</div>
    </div>
    <div class="section-title"><h3>${L('Zayıf noktalar', 'Weak spots')}</h3></div>
    <div class="card">${weakest.length ? weakest.map((c) => html`<div class="list-row"><span class="grow">${c.front}</span><span class="badge bad">${c.fsrs.lapses} ${L('unutma', 'lapses')}</span></div>`) : html`<span class="muted small">${L('Henüz yok.', 'None yet.')}</span>`}
      ${weakest.length ? html`<a class="btn small" href="#/gym/play/weak/all" style="margin-top:10px">${L('Zayıf nokta antrenmanı', 'Weakness training')}</a>` : ''}</div>`);
  el.querySelectorAll('[data-range]').forEach((b) => (b.onclick = () => { sessionStorage.setItem('vrange', b.dataset.range); render(el); }));
}
