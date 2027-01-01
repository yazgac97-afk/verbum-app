import { html, $, uid, todayKey } from '../core/util.js';
import { L, toast, setContext } from '../core/state.js';
import { icon, srcBadge } from '../ui/components.js';
import { db } from '../core/db.js';
import { aiJSON, aiReady } from '../ai/client.js';
import { configureAI } from './shared.js';
import { speakText, canSpeak } from '../core/speech.js';
import { talkStats } from '../core/talkstats.js';
import { recorderUI } from './speak.js';
import { FRAMEWORKS } from '../data/konusma.js';

// v1.0 — KONUŞMA HAZIRLIĞI: prepare a real upcoming talk (meeting, presentation, negotiation): opening,
// key message, reasons, likely objections with answers, a clear ask — then rehearse it out loud.
// What you type is sent to the AI only when you press “Hazırla”.
const GOALS = [['karar', 'Karar almak / onay istemek'], ['sat', 'Satış / teklif'], ['bilgi', 'Bilgi vermek / rapor'], ['pazarlik', 'Pazarlık'], ['kotu', 'Kötü haber vermek'], ['tanitim', 'Kendini / şirketini tanıtmak']];
const FW_FOR = { karar: 'pcf', sat: 'monroe', bilgi: 'nnn', pazarlik: 'itiraz', kotu: 'nnn', tanitim: 'gsg' };

export async function render(el, params) {
  if (params[0] === 'p') return view(el, params[1]);
  if (params[0] === 'itiraz') return rehearseObjections(el, params[1]);
  return form(el);
}

async function list() { return (await db.byIndex('sessions', 'kind', 'prep')).sort((a, b) => b.at.localeCompare(a.at)); }

async function form(el) {
  setContext({ label: L('Konuşma Hazırlığı', 'Talk Preparation') });
  const preps = await list();
  el.innerHTML = String(html`<div class="hero"><div class="eyebrow">${L('Konuş', 'Speak')}</div><h1>${L('Konuşma Hazırlığı', 'Talk Preparation')}</h1>
      <p class="lede">${L('Yaklaşan bir toplantı, sunum ya da pazarlık için konuşmanı hazırla: açılış, ana mesaj, gerekçeler, olası itirazlar ve cevapları, net bir kapanış. Sonra sesli prova et.', 'Prepare a real upcoming talk, then rehearse it out loud.')}</p></div>
    <form class="card stack" id="pf">
      <label class="field"><span>${L('Konu', 'Topic')}</span><input class="input" id="pTopic" data-no-draft required placeholder="${L('ör. Perşembe günkü komitede yeni arbitraj stratejisi', 'e.g. new strategy at Thursday’s committee')}"></label>
      <div class="grid g2" style="gap:var(--s-3)"><label class="field"><span>${L('Kime konuşacaksın?', 'Audience')}</span><input class="input" id="pWho" data-no-draft placeholder="${L('ör. yatırım komitesi, 5 kişi, risk odaklı', 'e.g. investment committee, risk-focused')}"></label>
        <label class="field"><span>${L('Amacın', 'Goal')}</span><select class="input" id="pGoal">${GOALS.map(([v, t]) => html`<option value="${v}">${t}</option>`)}</select></label></div>
      <div class="grid g2" style="gap:var(--s-3)"><label class="field"><span>${L('Onlardan tam olarak ne istiyorsun?', 'What exactly do you want from them?')}</span><input class="input" id="pAsk" data-no-draft placeholder="${L('ör. 5 milyon TL limit onayı', 'e.g. approval of a limit')}"></label>
        <label class="field"><span>${L('Süre', 'Duration')}</span><select class="input" id="pDur">${[1, 2, 3, 5, 10].map((m) => html`<option value="${m}" ${m === 3 ? 'selected' : ''}>${m} ${L('dakika', 'min')}</option>`)}</select></label></div>
      <label class="field"><span>${L('Bildiğin önemli noktalar, rakamlar, kaygılar (isteğe bağlı)', 'Key points, numbers, concerns (optional)')}</span><textarea class="input" id="pNotes" data-no-draft rows="4" placeholder="${L('Madde madde yazabilirsin. Uydurma rakam eklenmez; bilmediğin yerler [rakam] olarak bırakılır.', 'Bullet points are fine. No numbers are invented.')}"></textarea></label>
      <p class="tiny muted" style="margin:0">${icon('info')} ${L('Yazdıkların yalnızca “Hazırla”ya bastığında, ayarlı yapay zekâ sağlayıcına gönderilir. Gizli bilgileri yazmak zorunda değilsin.', 'Sent to your AI provider only when you press “Prepare”.')}</p>
      <div class="btn-row"><button class="btn primary">${icon('spark')}${L('Hazırla', 'Prepare')}</button></div>
    </form>
    <div id="pOut"></div>
    ${preps.length ? html`<div class="section-title"><h2>${L('Hazırlıkların', 'Your preparations')}</h2></div><div class="stack">${preps.slice(0, 10).map((p) => html`<a class="card hover row between" href="#/hazirlik/p/${p.id}"><span><b>${p.topic}</b><br><span class="tiny muted">${new Date(p.at).toLocaleString('tr-TR')} · ${GOALS.find((g) => g[0] === p.goal)?.[1] || ''}</span></span>${icon('chevron')}</a>`)}</div>` : ''}`);
  $('#pf', el).onsubmit = async (e) => {
    e.preventDefault();
    const inp = { topic: $('#pTopic', el).value.trim(), who: $('#pWho', el).value.trim(), goal: $('#pGoal', el).value, ask: $('#pAsk', el).value.trim(), mins: Number($('#pDur', el).value), notes: $('#pNotes', el).value.trim() };
    if (!inp.topic) { $('#pTopic', el).focus(); return; }
    const out = $('#pOut', el);
    if (!(await aiReady())) { out.innerHTML = String(configureAI()); return; }
    out.innerHTML = String(html`<div class="card"><span class="spinner"></span> ${L('Konuşman hazırlanıyor…', 'Preparing your talk…')}</div>`);
    const fw = FRAMEWORKS.find((f) => f.id === FW_FOR[inp.goal]);
    try {
      const g = await aiJSON({ feature: 'prep', maxTokens: 2400, temperature: 0.5,
        system: 'You are VERBUM\'s Turkish speech-preparation coach for a finance professional. Build a spoken talk plan in natural, confident, correct spoken Turkish. Never invent facts or numbers: where a figure is needed and not given, write [rakam] or [tarih]. Keep sentences short and speakable.',
        prompt: `Topic: ${inp.topic}\nAudience: ${inp.who || '-'}\nGoal: ${GOALS.find((x) => x[0] === inp.goal)[1]}\nThe ask: ${inp.ask || '-'}\nDuration: ${inp.mins} min\nSuggested structure: ${fw.t}\nSpeaker notes:\n${inp.notes || '-'}\n\nReturn ONLY JSON:\n{"ana_mesaj":"tek cümlelik ana mesaj","acilis":["3 farklı güçlü açılış cümlesi"],"akis":[{"baslik":"bölüm adı","soyle":"bu bölümde söylenecek 1-3 cümle"}],"gerekceler":[{"gerekce":"...","kanit":"somut kanıt ya da [rakam]"}],"itirazlar":[{"itiraz":"olası itiraz","cevap":"kısa cevap (konuşma dili)"}],"kapanis":"net istekle kapanış cümlesi","kacin":["bu konuşmada kaçınılacak 3 ifade ya da hata"],"kartlar":["prova için 4-6 kısa hatırlatma kartı"]}\nitirazlar: 4-6 items; akis: 3-5 items.` });
      const rec = { id: uid('ses'), kind: 'prep', at: new Date().toISOString(), day: todayKey(), ...inp, fw: fw.id, plan: g };
      await db.put('sessions', rec);
      location.hash = '#/hazirlik/p/' + rec.id;
    } catch (err) { out.innerHTML = String(html`<div class="notice bad">${icon('err')}<div class="small">${err.message || err}</div></div>`); }
  };
}

async function view(el, id) {
  const p = await db.get('sessions', id);
  if (!p) { el.innerHTML = String(html`<div class="empty"><h3>${L('Hazırlık bulunamadı', 'Not found')}</h3><a class="btn" href="#/hazirlik">${L('Hazırlık', 'Preparation')}</a></div>`); return; }
  globalThis.verbumCrumb?.(p.topic);
  const g = p.plan || {};
  const arr = (x) => (Array.isArray(x) ? x : []);
  const script = [arr(g.acilis)[0], ...arr(g.akis).map((a) => a.soyle), g.kapanis].filter(Boolean).join(' ');
  el.innerHTML = String(html`<a class="btn ghost small" href="#/hazirlik">${icon('back')}${L('Hazırlık', 'Preparation')}</a>
    <div class="hero" style="margin-top:var(--s-3)"><div class="caps">${GOALS.find((x) => x[0] === p.goal)?.[1] || ''} · ${p.mins} ${L('dk', 'min')}${p.who ? ' · ' + p.who : ''}</div><h1 style="font-size:1.6rem">${p.topic}</h1>
      ${g.ana_mesaj ? html`<p class="lede"><b>${L('Ana mesaj', 'Key message')}:</b> ${g.ana_mesaj}</p>` : ''}</div>
    <div class="btn-row" style="flex-wrap:wrap;margin-bottom:var(--s-4)"><a class="btn primary" href="#/speak/free/${encodeURIComponent(p.topic)}/${Math.min(180, p.mins * 60)}/${p.fw}">${icon('mic')}${L('Baştan sona prova et', 'Rehearse it all')}</a>
      ${arr(g.itirazlar).length ? html`<a class="btn" href="#/hazirlik/itiraz/${p.id}">${icon('scale')}${L('İtirazlarla prova', 'Rehearse the objections')}</a>` : ''}
      ${canSpeak() && script ? html`<button class="btn ghost" id="hear">${icon('speaker')}${L('Örnek akışı dinle', 'Listen to the flow')}</button>` : ''}</div>
    <div class="grid g2 hz-grid">
      <div class="stack">
        ${arr(g.acilis).length ? html`<div class="card"><div class="row between"><span class="caps">${L('Açılış seçenekleri', 'Openers')}</span>${srcBadge('AI')}</div><ol class="sp-list">${arr(g.acilis).map((x) => html`<li class="serif">${x}</li>`)}</ol></div>` : ''}
        ${arr(g.akis).length ? html`<div class="card"><div class="caps">${L('Konuşma akışı', 'Flow')}</div><ol class="ik-steps" style="margin-top:8px">${arr(g.akis).map((a, i) => html`<li><div class="ik-n">${i + 1}</div><div><b>${a.baslik}</b><div class="small serif">${a.soyle}</div></div></li>`)}</ol></div>` : ''}
        ${g.kapanis ? html`<div class="card"><div class="caps">${L('Kapanış ve istek', 'Close & ask')}</div><p class="serif" style="font-size:var(--t-md);margin:6px 0 0">${g.kapanis}</p></div>` : ''}
      </div>
      <div class="stack">
        ${arr(g.gerekceler).length ? html`<div class="card"><div class="caps">${L('Gerekçeler ve kanıt', 'Reasons & evidence')}</div><ul class="sp-list">${arr(g.gerekceler).map((x) => html`<li><b>${x.gerekce}</b><div class="tiny muted">${x.kanit}</div></li>`)}</ul></div>` : ''}
        ${arr(g.itirazlar).length ? html`<div class="card"><div class="caps">${L('Olası itirazlar', 'Likely objections')}</div><ul class="sp-list">${arr(g.itirazlar).map((x) => html`<li><b>“${x.itiraz}”</b><div class="small">${x.cevap}</div></li>`)}</ul></div>` : ''}
        ${arr(g.kacin).length ? html`<div class="card"><div class="caps">${L('Kaçın', 'Avoid')}</div><ul class="sp-list">${arr(g.kacin).map((x) => html`<li>${x}</li>`)}</ul></div>` : ''}
        ${arr(g.kartlar).length ? html`<div class="card"><div class="caps">${L('Prova kartları', 'Cue cards')}</div><div class="hz-cards">${arr(g.kartlar).map((x, i) => html`<div class="hz-card"><span class="tiny muted">${i + 1}</span> ${x}</div>`)}</div></div>` : ''}
      </div></div>
    <p class="tiny muted" style="margin-top:var(--s-3)">${L('Rakam ve tarih gereken yerler [rakam], [tarih] olarak bırakıldı; konuşmadan önce kendi verinle doldur.', 'Figures are left as [rakam]/[tarih] — fill them in with your own data.')}</p>`);
  $('#hear', el)?.addEventListener('click', () => speakText(script.replace(/\[[^\]]+\]/g, ''), 'tr', { rate: 0.95 }));
}

async function rehearseObjections(el, id) {
  const p = await db.get('sessions', id);
  const obs = (p?.plan?.itirazlar || []).filter((x) => x && x.itiraz);
  if (!p || !obs.length) { location.hash = '#/hazirlik'; return; }
  globalThis.verbumCrumb?.(L('İtirazlarla prova', 'Objection rehearsal'));
  let i = 0; const res = [];
  const draw = () => {
    const o = obs[i];
    el.innerHTML = String(html`<a class="btn ghost small" href="#/hazirlik/p/${p.id}">${icon('back')}${p.topic}</a>
      <div class="hero" style="margin-top:var(--s-3)"><div class="caps">${L('İtirazlarla prova', 'Objection rehearsal')} · ${i + 1}/${obs.length}</div><h1 style="font-size:1.5rem">“${o.itiraz}”</h1></div>
      <div class="card">${canSpeak() ? html`<button class="btn sm ghost" id="hear">${icon('speaker')}${L('İtirazı dinle', 'Hear it')}</button>` : ''}<div id="rec" style="margin-top:10px"></div><div id="out" style="margin-top:10px"></div></div>`);
    $('#hear', el)?.addEventListener('click', () => speakText(o.itiraz, 'tr'));
    recorderUI($('#rec', el), { seconds: 45, label: L('Cevabın', 'Your answer'), onDone: async (t) => {
      const out = $('#out', el); const st = talkStats(t);
      out.innerHTML = String(html`<p class="small">${L('Dolgu', 'Fillers')}: <b>${st.fillerTotal}</b> · ${L('Çekingen', 'Hedges')}: <b>${st.hedgeTotal}</b></p><details class="acc"><summary>${L('Hazırlıktaki cevap', 'Prepared answer')}</summary><p class="small serif">${o.cevap}</p></details><div id="ai"></div>
        <div class="btn-row" style="margin-top:8px"><button class="btn primary" id="next">${i + 1 < obs.length ? L('Sıradaki itiraz', 'Next objection') : L('Bitir', 'Finish')} ${icon('arrow')}</button></div>`);
      const r = { itiraz: o.itiraz, t, score: null }; res.push(r);
      $('#next', el).onclick = async () => { if (++i < obs.length) return draw(); p.rehearsals = [...(p.rehearsals || []), { at: new Date().toISOString(), items: res }]; await db.put('sessions', p); location.hash = '#/hazirlik/p/' + p.id; toast(L('Prova kaydedildi.', 'Rehearsal saved.'), 'ok'); };
      if (!(await aiReady())) return;
      const box = $('#ai', out); box.innerHTML = String(html`<span class="spinner"></span>`);
      try {
        const g = await aiJSON({ feature: 'prep', maxTokens: 400, system: 'You are VERBUM\'s Turkish negotiation coach. Score a spoken reply to an objection (speech-recognition transcript). Turkish, concise.', prompt: `Topic: ${p.topic}\nObjection: ${o.itiraz}\nPrepared answer: ${o.cevap}\nSpoken reply: """${t}"""\nReturn ONLY JSON {"puan":1-10,"yorum":"1-2 cümle","daha_iyi":"daha güçlü bir cevap (konuşma dili)"}` });
        r.score = Math.max(1, Math.min(10, Number(g.puan) || 0));
        box.innerHTML = String(html`<p class="small"><b>${r.score}/10</b> · ${g.yorum || ''}</p>${g.daha_iyi ? html`<div class="sp-better serif">${g.daha_iyi}</div>` : ''}`);
      } catch (e) { box.innerHTML = String(html`<p class="tiny muted">${e.message || e}</p>`); }
    } });
  };
  draw();
}
