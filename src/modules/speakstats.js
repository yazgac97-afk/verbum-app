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

// Personal recommendations from the last talks' measurements and coach scores (no AI call).
export async function recommendations(max = 3) {
  const all = await db.all('sessions');
  const sp = all.filter((s) => s.kind === 'speak').sort((a, b) => b.at.localeCompare(a.at));
  const recs = [];
  if (!sp.length) return [{ icon: 'mic', t: L('İlk konuşmanı yap', 'Do your first talk'), why: L('Öneriler konuşmalarından çıkar; önce bir görev konuş.', 'Recommendations come from your talks.'), href: '#/speak' }];
  const last = sp.slice(0, 10);
  const m = (f) => { const v = last.map(f).filter((x) => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const fr = m((s) => s.stats?.fillerRate), hedge = m((s) => s.stats?.hedgeTotal), weak = m((s) => s.stats?.weakRate), longS = m((s) => s.stats?.longSentences);
  if (fr != null && fr >= 3) recs.push({ w: fr, icon: 'bolt', t: L('Dolgusuz konuşma egzersizi', 'No-filler drill'), why: L(`Son konuşmalarında 100 kelimede ortalama ${r1(fr)} dolgu var; hedef 2’nin altı.`, `Avg ${r1(fr)} fillers per 100 words; target below 2.`), href: '#/akici/dolgusuz/30' });
  if (hedge != null && hedge >= 1.5) recs.push({ w: hedge * 2, icon: 'scale', t: L('Kararlı cümle turu', 'Committed sentences round'), why: L(`Konuşma başına ortalama ${r1(hedge)} çekingen ifade (“sanırım, galiba…”).`, `Avg ${r1(hedge)} hedges per talk.`), href: '#/ikna/guclu' });
  if (weak != null && weak >= 8) recs.push({ w: weak / 2, icon: 'quill', t: L('Kısa cümle, kararlı fiil', 'Short sentences, strong verbs'), why: L('“yapmak/etmek” fiillerini sık kullanıyorsun; daha dolu fiillerle söyle.', 'You use do/make verbs a lot.'), href: '#/ikna/ilke/kararli' });
  if (longS != null && longS >= 1) recs.push({ w: 3, icon: 'target', t: L('Tek cümlede söyle', 'Say it in one sentence'), why: L('Cümlelerin uzuyor; özü tek cümleye sığdırmayı çalış.', 'Your sentences run long.'), href: '#/akici/ozet' });
  const dims = [['netlik', '#/akici/ozet', L('Netlik', 'Clarity'), L('Tek cümlede söyle', 'One sentence')], ['akicilik', '#/akici/golge', L('Akıcılık', 'Fluency'), L('Dinle ve tekrarla', 'Shadowing')], ['ikna', '#/ikna/itiraz', L('İkna', 'Persuasion'), L('İtiraz karşılama', 'Objections')], ['dil', '#/dogru/soyle', L('Dil', 'Language'), L('Doğrusunu söyle', 'Say it right')]];
  const scored = dims.map(([k, href, name, drill]) => [k, m((s) => s.ai?.puan?.[k] ?? null), href, name, drill]).filter((x) => x[1] != null).sort((a, b) => a[1] - b[1]);
  if (scored.length && scored[0][1] < 7.5) { const [, v, href, name, drill] = scored[0]; recs.push({ w: (10 - v), icon: 'goal', t: drill, why: L(`En düşük puan boyutun: ${name} (${r1(v)}/10).`, `Your lowest dimension: ${name} (${r1(v)}/10).`), href }); }
  if (!sp.slice(0, 5).some((s) => s.retry)) recs.push({ w: 2.5, icon: 'repeat', t: L('Bir konuşmanı daha iyi hâliyle tekrar söyle', 'Say a talk again, better'), why: L('Son 5 konuşmanın hiçbirini tekrar etmedin; gelişme en çok ikinci denemede olur.', 'You haven’t retried any of your last 5 talks.'), href: `#/speak/s/${sp[0].id}` });
  const cats = new Set(sp.map((s) => s.cat));
  const { CATS, TASKS } = await import('../data/konusma.js');
  const untried = CATS.find((c) => !cats.has(c.id));
  if (untried) { const t = TASKS.find((x) => x.cat === untried.id); recs.push({ w: 1, icon: 'mic', t: L('Yeni alan: ', 'New area: ') + untried.t, why: L('Bu türde hiç konuşmadın: ', 'You haven’t tried this type: ') + t.t, href: `#/speak/t/${t.id}` }); }
  return recs.sort((a, b) => b.w - a.w).slice(0, max);
}
