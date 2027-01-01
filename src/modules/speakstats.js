import { html, raw } from '../core/util.js';
import { L } from '../core/state.js';
import { icon } from '../ui/components.js';
import { db, kvGet } from '../core/db.js';

// v1.0 — Speaking progress from the sessions stored on this device (speak, akici, ikna, dogru).
const avg4 = (p) => (p ? (p.netlik + p.akicilik + p.ikna + p.dil) / 4 : null);
const r1 = (x) => Math.round(x * 10) / 10;

function line(values, { w = 560, h = 120, max = null, color = 'var(--accent)', label = '' } = {}) {
  const vs = values.filter((v) => v != null);
  if (vs.length < 2) return html`<p class="small muted">${L('Grafik için en az iki kayıt gerekli.', 'At least two records are needed for a chart.')}</p>`;
  const M = max ?? Math.max(...vs, 1), step = w / (values.length - 1 || 1);
  const pts = values.map((v, i) => (v == null ? null : [i * step, h - 8 - ((h - 16) * v) / M])).filter(Boolean);
  return html`<svg class="ssp" viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}">${raw(`<polyline fill="none" stroke="${color}" stroke-width="2.2" stroke-linejoin="round" points="${pts.map((p) => p.join(',')).join(' ')}"/>` + pts.map((p) => `<circle cx="${p[0]}" cy="${p[1]}" r="3" fill="${color}"/>`).join(''))}</svg>`;
}

export async function speakingProgress({ compact = false } = {}) {
  const all = await db.all('sessions');
  const sp = all.filter((s) => s.kind === 'speak').sort((a, b) => a.at.localeCompare(b.at));
  const ak = all.filter((s) => s.kind === 'akici'), ik = all.filter((s) => s.kind === 'ikna'), dg = all.filter((s) => s.kind === 'dogru');
  const pat = (await kvGet('speak:patterns', null)) || { fillers: {}, hedges: {}, talks: 0, words: 0 };
  const focus = (await kvGet('speak:focus', [])) || [];
  if (!sp.length && !ak.length && !ik.length && !dg.length) return html`<div class="card"><div class="caps">${L('Konuşma gelişimi', 'Speaking progress')}</div><p class="small muted" style="margin:6px 0 10px">${L('Henüz konuşma kaydın yok. İlk konuşmandan sonra dolgu oranın, koç puanların ve hızın burada izlenir.', 'No talks yet. After your first talk, fillers, coach scores and pace are tracked here.')}</p><a class="btn sm primary" href="#/speak">${icon('mic')}${L('İlk konuşmanı yap', 'Do your first talk')}</a></div>`;
  const last = sp.slice(-20);
  const fr = last.map((s) => s.stats?.fillerRate ?? null);
  const sc = last.map((s) => (s.ai?.puan ? r1(avg4(s.ai.puan)) : null));
  const first5 = sp.slice(0, 5), last5 = sp.slice(-5);
  const mean = (xs, f) => { const v = xs.map(f).filter((x) => x != null); return v.length ? r1(v.reduce((a, b) => a + b, 0) / v.length) : null; };
  const fr0 = mean(first5, (s) => s.stats?.fillerRate), fr1 = mean(last5, (s) => s.stats?.fillerRate);
  const sc0 = mean(first5, (s) => avg4(s.ai?.puan)), sc1 = mean(last5, (s) => avg4(s.ai?.puan));
  const retries = sp.filter((s) => s.retry).length;
  const weekAgo = Date.now() - 7 * 86400000;
  const week = sp.filter((s) => new Date(s.at) > weekAgo).length;
  const topF = Object.entries(pat.fillers).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const topH = Object.entries(pat.hedges).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const dims = ['netlik', 'akicilik', 'ikna', 'dil'].map((k) => [k, mean(sp.slice(-10), (s) => s.ai?.puan?.[k] ?? null)]);
  const trend = (a, b, lowerBetter) => (a == null || b == null || sp.length < 6 ? '' : (lowerBetter ? b < a : b > a) ? html` <span class="tiny" style="color:var(--ok)">${icon('trend')} ${a} → ${b}</span>` : html` <span class="tiny muted">${a} → ${b}</span>`);
  return html`<div class="card ssp-card"><div class="row between"><span class="caps">${L('Konuşma gelişimi', 'Speaking progress')}</span><a class="tiny" href="#/speak">${L('Stüdyo', 'Studio')} →</a></div>
    <div class="grid g4 keep2" style="margin-top:10px">
      <div class="stat"><div class="v">${sp.length}</div><div class="l">${L('konuşma', 'talks')} · ${week} ${L('bu hafta', 'this week')}</div></div>
      <div class="stat"><div class="v">${fr1 ?? '—'}</div><div class="l">${L('dolgu / 100 kelime (son 5)', 'fillers / 100 words (last 5)')}${trend(fr0, fr1, true)}</div></div>
      <div class="stat"><div class="v">${sc1 ?? '—'}</div><div class="l">${L('koç puanı (son 5)', 'coach score (last 5)')}${trend(sc0, sc1, false)}</div></div>
      <div class="stat"><div class="v">${retries}</div><div class="l">${L('tekrar edilen konuşma', 'talks retried')}</div></div>
    </div>
    ${compact ? '' : html`<div class="grid g2" style="margin-top:12px">
      <div><div class="small muted">${L('Dolgu oranı — son 20 konuşma (düşük iyi)', 'Filler rate — last 20 talks (lower is better)')}</div>${line(fr, { color: 'var(--warn)', label: L('Dolgu oranı', 'Filler rate') })}</div>
      <div><div class="small muted">${L('Koç puanı ortalaması — son 20 (10 üzerinden)', 'Coach score — last 20 (of 10)')}</div>${line(sc, { max: 10, label: L('Koç puanı', 'Coach score') })}</div></div>
    <div class="grid g3" style="margin-top:12px">
      <div><div class="caps">${L('Puan boyutları (son 10)', 'Score dimensions (last 10)')}</div>${dims.map(([k, v]) => html`<div class="ssp-bar"><span>${{ netlik: 'Netlik', akicilik: 'Akıcılık', ikna: 'İkna', dil: 'Dil' }[k]}</span><i style="--w:${v ? v * 10 : 0}%"></i><b>${v ?? '—'}</b></div>`)}</div>
      <div><div class="caps">${L('En sık dolgu kelimelerin', 'Your top fillers')}</div>${topF.length ? html`<div class="chips" style="margin-top:6px">${topF.map(([w, c]) => html`<span class="chip">${w} ×${c}</span>`)}</div>` : html`<p class="small muted">—</p>`}
        <div class="caps" style="margin-top:10px">${L('En sık çekingen ifadelerin', 'Your top hedges')}</div>${topH.length ? html`<div class="chips" style="margin-top:6px">${topH.map(([w, c]) => html`<span class="chip">${w} ×${c}</span>`)}</div>` : html`<p class="small muted">—</p>`}</div>
      <div><div class="caps">${L('Koçun son odak önerileri', 'Coach’s recent focus points')}</div>${focus.length ? html`<ul class="sp-list small">${focus.slice(0, 5).map((f) => html`<li>${f.t}</li>`)}</ul>` : html`<p class="small muted">—</p>`}</div>
    </div>
    <div class="row small muted" style="gap:14px;flex-wrap:wrap;margin-top:12px"><span>${L('Akıcılık egzersizi', 'Fluency drills')}: <b>${ak.length}</b></span><span>${L('İkna çalışması', 'Persuasion practice')}: <b>${ik.length}</b></span><span>${L('Doğru Türkçe', 'Correct Turkish')}: <b>${dg.length}</b></span><span>${L('Toplam konuşulan kelime', 'Words spoken')}: <b>${pat.words}</b></span></div>`}
  </div>`;
}
