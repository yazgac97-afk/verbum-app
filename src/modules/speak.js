import { html, raw, $, uid, todayKey } from '../core/util.js';
import { L, state, toast, setContext, setSetting } from '../core/state.js';
import { icon, srcBadge } from '../ui/components.js';
import { db, kvGet, kvSet } from '../core/db.js';
import { aiJSON, aiReady } from '../ai/client.js';
import { configureAI } from './shared.js';
import { createRecorder, recorderSupport, MIC_MSG } from '../core/recorder.js';
import { talkStats, observations } from '../core/talkstats.js';
import { speakText, stopSpeaking, canSpeak } from '../core/speech.js';
import { TASKS, CATS, FRAMEWORKS, OPENERS, CLOSERS } from '../data/konusma.js';
import { diffHtml } from '../ui/studio.js';
import { recommendations } from './speakstats.js';

// v1.0 — KONUŞMA STÜDYOSU: the heart of Verbum. Speak (or type) → measurements → coach feedback with an
// improved version of YOUR talk → say it again → see the difference. Every session is saved on the device.
const FW = Object.fromEntries(FRAMEWORKS.map((f) => [f.id, f]));
const DUR = [30, 45, 60, 90, 120, 180];
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
// Today's task rotates daily; if the user chose focus areas, it rotates within those categories.
export const taskOfDay = (offset = 0) => { const f = state.settings.speakFocus || []; const pool = f.length ? TASKS.filter((t) => f.includes(t.cat)) : TASKS; const list = pool.length ? pool : TASKS; return list[(Math.floor(Date.now() / 86400000) + offset) % list.length]; };

export async function speakSessions() { return (await db.byIndex('sessions', 'kind', 'speak')).sort((a, b) => b.at.localeCompare(a.at)); }

export async function render(el, params) {
  if (params[0] === 't') return session(el, TASKS.find((t) => t.id === params[1]) || taskOfDay());
  if (params[0] === 'free') return session(el, null, decodeURIComponent(params[1] || ''), Number(params[2]) || 0, params[3] || '');
  if (params[0] === 's') return review(el, params[1]);
  return home(el);
}

// ── Home ──
async function home(el) {
  setContext({ label: L('Konuşma Stüdyosu', 'Speaking Studio') });
  const ses = await speakSessions();
  const today = ses.filter((s) => s.at.slice(0, 10) === new Date().toISOString().slice(0, 10)).length;
  const last10 = ses.slice(0, 10);
  const avg = (f) => (last10.length ? Math.round((last10.reduce((a, s) => a + f(s), 0) / last10.length) * 10) / 10 : null);
  const sup = recorderSupport();
  const t0 = taskOfDay();
  const doneIds = new Set(ses.map((s) => s.task));
  const recs = ses.length ? await recommendations(3) : [];
  el.innerHTML = String(html`
    <div class="hero"><div class="eyebrow">${L('Konuş', 'Speak')}</div><h1>${L('Konuşma Stüdyosu', 'Speaking Studio')}</h1>

      <p class="lede">${L('Bir görev seç, konuş, ölçümlerini ve koçun yorumunu gör. Sonra aynı şeyi daha iyi hâliyle bir kez daha söyle. Düzgün ve ikna edici konuşma böyle, tekrar ederek gelişir.', 'Pick a task, speak, see your measurements and the coach’s feedback, then say it again — better.')}</p>
      <ol class="sp-how"><li><b>${L('Konuş', 'Speak')}</b> ${L('mikrofona ya da yaz', 'into the mic or type')}</li><li><b>${L('Ölç', 'Measure')}</b> ${L('dolgu, çekingen ifade, hız', 'fillers, hedges, pace')}</li><li><b>${L('Koç', 'Coach')}</b> ${L('düzeltmeler ve daha iyi hâli', 'fixes and a better version')}</li><li><b>${L('Tekrar söyle', 'Say it again')}</b> ${L('farkı gör', 'see the difference')}</li></ol></div>
    <div class="sp-hero card">
      <div class="grow"><div class="caps">${L('Bugünün görevi', 'Today’s task')} · ${CATS.find((c) => c.id === t0.cat).t}</div>
        <h2 style="margin:6px 0 4px">${t0.t}</h2><p class="small ink2" style="margin:0">${t0.brief}</p></div>
      <a class="btn primary lg" href="#/speak/t/${t0.id}" id="spGo">${icon('mic')}${L('Başla', 'Start')}</a>
    </div>
    <div class="card sp-focus" style="margin-top:var(--s-3)"><div class="row between" style="flex-wrap:wrap;gap:8px"><span class="small"><b>${L('En çok nerede ikna edici konuşmak istiyorsun?', 'Where do you most want to speak persuasively?')}</b> <span class="muted">${L('Bugünün görevi bu alanlardan seçilir.', 'Today’s task is picked from these.')}</span></span></div>
      <div class="chips" style="margin-top:8px" role="group" aria-label="${L('Odak alanları', 'Focus areas')}">${CATS.map((c) => html`<button class="chip ${(state.settings.speakFocus || []).includes(c.id) ? 'on' : ''}" data-focus="${c.id}" aria-pressed="${(state.settings.speakFocus || []).includes(c.id)}">${c.t}</button>`)}</div></div>
    ${sup.ok ? '' : html`<div class="notice warn" style="margin-top:10px">${icon('micoff')}<div class="small">${L('Bu ortamda sesle yazıya çevirme yok; zamanlayıcıyla konuşup metni yazabilir ya da klavyenin dikte (mikrofon) tuşunu kullanabilirsin.', 'No speech-to-text here; use the timer and type, or keyboard dictation.')}</div></div>`}
    <div class="grid g4 keep2 sp-kpis" style="margin-top:var(--s-4)">
      <div class="stat card"><div class="v">${today}</div><div class="l">${L('bugünkü konuşma', 'talks today')}</div></div>
      <div class="stat card"><div class="v">${ses.length}</div><div class="l">${L('toplam konuşma', 'talks in total')}</div></div>
      <div class="stat card"><div class="v">${avg((s) => s.stats?.fillerRate ?? 0) ?? '—'}</div><div class="l">${L('dolgu / 100 kelime (son 10)', 'fillers / 100 words (last 10)')}</div></div>
      <div class="stat card"><div class="v">${avg((s) => s.ai?.puan ? (s.ai.puan.netlik + s.ai.puan.akicilik + s.ai.puan.ikna + s.ai.puan.dil) / 4 : 0) || '—'}</div><div class="l">${L('koç puanı ort. (10 üzerinden)', 'coach score avg (of 10)')}</div></div>
    </div>
    ${recs.length ? html`<div class="section-title"><h2>${L('Sana özel', 'For you')}</h2><span class="small muted">${L('Son konuşmalarının ölçümlerinden', 'From your recent talks')}</span></div><div class="grid g3">${recs.map((r) => html`<a class="card hover sp-rec-card" href="${r.href}"><div class="row" style="gap:8px">${icon(r.icon)}<b>${r.t}</b></div><div class="small ink2" style="margin-top:4px">${r.why}</div></a>`)}</div>` : ''}
    <div class="section-title"><h2>${L('Serbest konuşma', 'Free talk')}</h2></div>
    <form class="card row" id="freeF" style="gap:8px;flex-wrap:wrap"><input class="input grow" id="freeQ" placeholder="${L('Kendi konunu yaz: yarınki toplantı, bir fikir, bir olay…', 'Your own topic: tomorrow’s meeting, an idea…')}" aria-label="${L('Konu', 'Topic')}"><button class="btn">${icon('mic')}${L('Bu konuda konuş', 'Talk about this')}</button></form>
    ${CATS.map((c) => html`<div class="section-title"><h2>${c.t}</h2><span class="small muted">${c.d}</span></div>
      <div class="grid gauto">${TASKS.filter((t) => t.cat === c.id).map((t) => html`<a class="card hover sp-task" href="#/speak/t/${t.id}" data-task="${t.id}"><div class="row between"><b>${t.t}</b>${doneIds.has(t.id) ? html`<span class="chip on" title="${L('Daha önce konuştun', 'Done before')}">${icon('check')}</span>` : ''}</div><div class="small ink2" style="margin-top:4px">${t.brief}</div><div class="tiny muted" style="margin-top:6px">${fmt(t.sure)} · ${FW[t.cerceve].t.split(':')[0]}</div></a>`)}</div>`)}
    ${ses.length ? html`<div class="section-title"><h2>${L('Son konuşmaların', 'Your recent talks')}</h2></div><div class="stack">${ses.slice(0, 8).map((s) => html`<a class="card hover row between" href="#/speak/s/${s.id}"><span><b>${s.title}</b><br><span class="tiny muted">${new Date(s.at).toLocaleString('tr-TR')} · ${s.stats.words} ${L('kelime', 'words')} · ${s.stats.fillerTotal} ${L('dolgu', 'fillers')}${s.retry ? ' · ' + L('tekrar edildi', 'retried') : ''}</span></span>${s.ai?.puan ? html`<span class="chip">${Math.round(((s.ai.puan.netlik + s.ai.puan.akicilik + s.ai.puan.ikna + s.ai.puan.dil) / 4) * 10) / 10}/10</span>` : ''}</a>`)}</div>` : ''}`);
  el.querySelectorAll('[data-focus]').forEach((b) => (b.onclick = async () => { const f = new Set(state.settings.speakFocus || []); f.has(b.dataset.focus) ? f.delete(b.dataset.focus) : f.add(b.dataset.focus); await setSetting('speakFocus', [...f]); home(el); }));
  $('#freeF', el).onsubmit = (e) => { e.preventDefault(); const v = $('#freeQ', el).value.trim(); if (!v) { $('#freeQ', el).focus(); return; } location.hash = '#/speak/free/' + encodeURIComponent(v); };
}

// ── Recorder block (reused for first try and retry) ──
export function recorderUI(box, { seconds, onDone, label }) {
  const sup = recorderSupport();
  box.innerHTML = String(html`<div class="sp-rec">
      <button class="sp-mic" id="rMic" aria-label="${L('Konuşmaya başla', 'Start speaking')}">${icon(sup.ok ? 'mic' : 'timer')}</button>
      <div class="grow"><div class="row" style="gap:10px;align-items:baseline"><span class="sp-timer" id="rTime">${fmt(seconds)}</span><span class="small muted" id="rState" aria-live="polite">${sup.ok ? (sup.engine === 'android' ? L('Mikrofona bas; telefonun ses tanıma penceresi açılır. Her cümleden sonra kendiliğinden yeniden dinler.', 'Tap the mic; the phone’s recogniser opens and keeps listening phrase by phrase.') : L('Mikrofona bas ve konuş; metin canlı yazılır.', 'Tap the mic and speak; text appears live.')) : L('Zamanlayıcıyı başlat, konuş; sonra ne söylediğini yaz ya da dikte kullan.', 'Start the timer, speak, then type or dictate.')}</span></div>
        <div class="sp-bar" aria-hidden="true"><i id="rBar"></i></div></div>
    </div>
    <label class="field" style="margin-top:10px"><span>${label}</span><textarea class="input sp-tx" id="rTx" data-no-draft placeholder="${L('Konuştukça burada görünür. Düzeltebilir ya da doğrudan yazabilirsin.', 'Appears as you speak. You can edit or type.')}"></textarea></label>
    <div class="btn-row" style="flex-wrap:wrap"><button class="btn primary" id="rDone">${icon('check')}${L('Bitti, değerlendir', 'Done — evaluate')}</button><button class="btn ghost" id="rClear">${icon('refresh')}${L('Sıfırla', 'Reset')}</button></div>`);
  const tx = $('#rTx', box), mic = $('#rMic', box);
  let tick = null;
  const rec = createRecorder({
    lang: 'tr', onText: (t) => { tx.value = t; },
    onState: (s, info) => {
      const st = $('#rState', box); if (!st) return;
      if (s === 'listening') st.innerHTML = String(html`<span class="rec-dot"></span> ${info.reason === 'timer-only' ? L('Süre işliyor — konuş', 'Timer running — speak') : L('Dinleniyor…', 'Listening…')}`);
      if (s === 'error' || s === 'paused') st.textContent = MIC_MSG[info.reason] ? L(...MIC_MSG[info.reason]) : L('Mikrofon hatası: ', 'Microphone error: ') + info.reason;
      if (s === 'idle') st.textContent = L(`Konuşma süresi: ${fmt(rec.elapsed)}`, `Speaking time: ${fmt(rec.elapsed)}`);
      mic.classList.toggle('on', rec.running); mic.setAttribute('aria-label', rec.running ? L('Durdur', 'Stop') : L('Konuşmaya başla', 'Start speaking')); mic.innerHTML = String(icon(rec.running ? 'stop' : sup.ok ? 'mic' : 'timer'));
      if (!rec.running) { clearInterval(tick); tick = null; }
    },
  });
  const draw = () => { const used = rec.elapsed, left = Math.max(0, seconds - used); const t = $('#rTime', box); if (!t) return stop(); t.textContent = fmt(Math.ceil(left)); t.classList.toggle('over', used > seconds); $('#rBar', box).style.width = Math.min(100, (used / seconds) * 100) + '%'; if (left <= 0 && rec.running) rec.stop(); };
  const start = () => { rec.start(tx.value); tick = setInterval(draw, 250); };
  const stop = () => { rec.stop(); clearInterval(tick); tick = null; };
  mic.onclick = () => (rec.running ? stop() : start());
  $('#rClear', box).onclick = () => { stop(); rec.reset(); tx.value = ''; $('#rTime', box).textContent = fmt(seconds); $('#rBar', box).style.width = '0%'; $('#rState', box).textContent = ''; };
  $('#rDone', box).onclick = () => { stop(); const t = tx.value.trim(); if (t.split(/\s+/).length < 5) { toast(L('Biraz daha konuş: en az birkaç cümle gerekli.', 'Say a bit more: at least a few sentences.'), 'warn'); return; } onDone(t, rec.elapsed); };
  const leave = () => { stop(); removeEventListener('hashchange', leave); document.removeEventListener('visibilitychange', onVis); };
  const onVis = () => { if (document.hidden) stop(); };
  addEventListener('hashchange', leave); document.addEventListener('visibilitychange', onVis);
  return { setSeconds: (s) => { seconds = s; if (!rec.running) $('#rTime', box).textContent = fmt(s); } };
}

// ── Session ──
function session(el, task, freeTopic = '', secsArg = 0, fwArg = '') {
  const title = task ? task.t : freeTopic || L('Serbest konuşma', 'Free talk');
  globalThis.verbumCrumb?.(title);
  setContext({ label: L('Konuşma Stüdyosu', 'Speaking Studio'), title });
  const fw = FW[task?.cerceve || fwArg] || FW.prep;
  let seconds = task?.sure || (DUR.includes(secsArg) ? secsArg : 60);
  el.innerHTML = String(html`<a class="btn ghost small" href="#/speak">${icon('back')}${L('Stüdyo', 'Studio')}</a>
    <div class="hero" style="margin-top:var(--s-3)"><div class="caps">${task ? CATS.find((c) => c.id === task.cat).t : L('Serbest konuşma', 'Free talk')}</div><h1 style="font-size:1.6rem">${title}</h1>
      ${task ? html`<p class="lede">${task.brief}</p>` : ''}</div>
    <div class="grid sp-grid">
      <div class="stack">
        <div class="card"><div class="row between" style="flex-wrap:wrap;gap:8px"><span class="caps">${L('1 · Konuş', '1 · Speak')}</span>
          <div class="seg" role="radiogroup" aria-label="${L('Süre', 'Duration')}" id="spDur">${DUR.map((d) => html`<button role="radio" data-dur="${d}" class="${d === seconds ? 'on' : ''}" aria-checked="${d === seconds}">${d < 60 ? d + ' sn' : d / 60 + ' dk'}</button>`)}</div></div>
          <div class="sp-mobhelp"><button class="btn sm ghost" data-model style="margin-top:10px">${icon('speaker')}${L('Önce örnek konuşmayı dinle', 'Hear a model talk first')}</button><div class="sp-model"></div>${task ? html`<p class="small" style="margin:10px 0 0">${icon('bulb')} ${task.ipucu}</p>` : ''}
            <details class="acc"><summary>${L('Yapı', 'Structure')}: ${fw.t}</summary><ol class="sp-fw" style="margin-top:8px">${fw.steps.map(([h, d]) => html`<li><b>${h}</b> — ${d}</li>`)}</ol></details></div>
          <div id="rec1" style="margin-top:12px"></div></div>
        <div id="out"></div>
      </div>
      <aside class="stack sp-side">
        ${task ? html`<div class="card"><div class="caps">${L('İpucu', 'Tip')}</div><p class="small" style="margin:6px 0 0">${task.ipucu}</p></div>` : ''}
        <div class="card"><div class="caps">${L('Örnek konuşma', 'Model talk')}</div><p class="small ink2" style="margin:6px 0 8px">${L('Önce iyi bir örneği dinlemek istersen: koç bu görev için kısa bir örnek konuşma hazırlar ve sesli okur. Sonra kendi cümlelerinle konuş.', 'Hear a good example first, then speak in your own words.')}</p><button class="btn sm" data-model>${icon('speaker')}${L('Örnek konuşmayı getir', 'Get a model talk')}</button><div class="sp-model"></div></div>
        <div class="card"><div class="caps">${L('Önerilen yapı', 'Suggested structure')}</div><h3 style="margin:6px 0 8px;font-size:var(--t-md)">${fw.t}</h3>
          <ol class="sp-fw">${fw.steps.map(([h, d, ex]) => html`<li><b>${h}</b> — ${d}<div class="tiny muted">“${ex}”</div></li>`)}</ol>
          <a class="tiny" href="#/ikna/fw/${fw.id}">${L('Bu yapıyı öğren →', 'Learn this structure →')}</a></div>
        <div class="card"><div class="caps">${L('Güçlü açılışlar', 'Strong openers')}</div><ul class="small sp-list">${OPENERS.slice(0, 4).map((o) => html`<li>${o}</li>`)}</ul>
          <div class="caps" style="margin-top:8px">${L('Net kapanışlar', 'Clear closers')}</div><ul class="small sp-list">${CLOSERS.slice(0, 3).map((o) => html`<li>${o}</li>`)}</ul></div>
      </aside>
    </div>`);
  const r1 = recorderUI($('#rec1', el), { seconds, label: L('Söylediklerin', 'What you said'), onDone: (t, secs) => analyse(el, { task, title, fw, transcript: t, secs, seconds }) });
  el.querySelectorAll('[data-model]').forEach((b) => (b.onclick = () => modelTalk(b, b.nextElementSibling, { task, title, fw, seconds })));
  el.querySelectorAll('[data-dur]').forEach((b) => (b.onclick = () => { seconds = Number(b.dataset.dur); el.querySelectorAll('[data-dur]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); }); r1.setSeconds(seconds); }));
}

// Model talk: an example answer for this task, cached per task/topic on the device and read aloud.
async function modelTalk(btn, box, { task, title, fw, seconds }) {
  const key = 'speak:model:' + (task ? task.id : 'free:' + title.slice(0, 60));
  let text = await kvGet(key, null);
  if (!text) {
    if (!(await aiReady())) { box.innerHTML = String(configureAI(true)); return; }
    btn.disabled = true; box.innerHTML = String(html`<p class="small"><span class="spinner"></span> ${L('Örnek hazırlanıyor…', 'Preparing a model…')}</p>`);
    try {
      const g = await aiJSON({ feature: 'speak', maxTokens: 700, temperature: 0.6, system: 'You are VERBUM\'s Turkish speaking coach. Write a model spoken answer a confident, articulate Turkish professional would give. Natural spoken Turkish, short sentences, no fillers, no invented statistics (use [rakam] when a figure is needed).',
        prompt: `Task: ${title}${task ? ' — ' + task.brief : ''}\nStructure to follow: ${fw.t} (${fw.steps.map((x) => x[0]).join(' → ')})\nLength: about ${Math.round(seconds * 2.2)} words (${seconds} seconds of speech).\nReturn ONLY JSON {"metin":"örnek konuşma","yapi":["her adım için kısa etiket + ilk birkaç kelime"]}` });
      text = String(g.metin || '').trim();
      if (text) await kvSet(key, text);
    } catch (e) { box.innerHTML = String(html`<p class="tiny muted">${e.message || e}</p>`); btn.disabled = false; return; }
    btn.disabled = false;
  }
  if (!text) return;
  box.innerHTML = String(html`<div class="sp-better serif" style="font-size:var(--t-sm)">${text}</div><div class="row" style="gap:6px;margin-top:6px">${canSpeak() ? html`<button class="btn sm" data-play>${icon('play')}${L('Dinle', 'Listen')}</button>` : ''}<span class="tiny muted">${srcBadge('AI')} ${L('Ezberleme; fikri ve yapıyı al, kendi cümlelerinle söyle.', 'Don’t memorise; take the idea and structure.')}</span></div>`);
  box.querySelector('[data-play]')?.addEventListener('click', () => speakText(text.replace(/\[[^\]]+\]/g, ''), 'tr', { rate: 0.95 }));
}

function statsCard(st, heading) {
  const obs = observations(st, L);
  return html`<div class="card"><div class="caps">${heading}</div>
    <div class="grid g4 keep2 sp-mini" style="margin-top:10px">
      <div class="stat"><div class="v">${st.words}</div><div class="l">${L('kelime', 'words')}</div></div>
      <div class="stat"><div class="v">${st.wpm ?? '—'}</div><div class="l">${L('kelime/dk', 'wpm')}</div></div>
      <div class="stat"><div class="v ${st.fillerRate >= 4 ? 'bad' : ''}">${st.fillerTotal}</div><div class="l">${L('dolgu', 'fillers')}</div></div>
      <div class="stat"><div class="v">${st.hedgeTotal}</div><div class="l">${L('çekingen ifade', 'hedges')}</div></div></div>
    <ul class="sp-obs">${obs.map((o) => html`<li class="${o.k}">${icon(o.k === 'ok' ? 'ok' : 'warn')}<span>${o.t}</span></li>`)}</ul>
    <p class="tiny muted" style="margin:6px 0 0">${L('Bu ölçümler metinden sayılır; ses tonu ölçülmez. Ses tanıma bazen kelimeyi yanlış duyar — metni düzeltebilirsin.', 'Counted from the text; tone is not measured. The recogniser can mishear — you can edit the text.')}</p></div>`;
}

async function coach({ task, title, fw, transcript, secs, seconds, st }) {
  const g = await aiJSON({ feature: 'speak', maxTokens: 2200, temperature: 0.4,
    system: `You are VERBUM's Turkish speaking coach. The learner is a native Turkish speaker, a finance professional, who wants to speak more fluently, correctly and persuasively in Turkish. You only have a speech-recognition transcript (punctuation may be missing, some words may be misheard) and counted measurements; never claim to hear tone, accent or emotion, and never judge personality. Be concrete, warm and direct. All output in natural, correct modern Turkish (İstanbul Türkçesi), spoken register — not bookish.`,
    prompt: `Task: ${title}${task ? ' — ' + task.brief : ''}
Suggested structure: ${fw.t} (${fw.steps.map((s) => s[0]).join(' → ')})
Target: ${seconds}s; actual speaking time: ${Math.round(secs)}s
Measurements: ${JSON.stringify({ words: st.words, wpm: st.wpm, fillers: st.fillers, hedges: st.hedges, intensifiers: st.intens, weakVerbs: st.weakVerbs, repeated: st.repeated })}
Transcript:
"""${transcript}"""

Return ONLY JSON:
{"ozet": "1 cümle: ne anlattı",
 "puan": {"netlik": 1-10, "akicilik": 1-10, "ikna": 1-10, "dil": 1-10},
 "guclu": ["en fazla 3 somut güçlü yan"],
 "duzeltmeler": [{"once": "transkriptten BİREBİR kopyalanmış kısa bir ifade", "sonra": "daha iyi söyleniş", "neden": "kısa gerekçe (dilbilgisi, anlatım bozukluğu, gereksiz kelime, zayıf fiil, belirsizlik, dolgu…)"}],
 "yapi": {"ana_fikir_basta": true/false, "gerekce": true/false, "ornek": true/false, "net_kapanis": true/false, "yorum": "yapı hakkında 1-2 cümle"},
 "daha_iyi": "aynı içeriği, aynı kişinin ağzından, daha akıcı ve ikna edici söylenmiş hâli; konuşma dili; uydurma bilgi/sayı ekleme (gerekirse [rakam] gibi yer tutucu kullan); yaklaşık aynı uzunlukta",
 "tek_odak": "bir sonraki denemede odaklanılacak TEK şey",
 "tekrar_gorevi": "tekrar söylerken yapılacak somut talimat"}
"duzeltmeler" max 6 items; skip misrecognition-only issues.`,
  });
  if (!g || typeof g !== 'object') throw new Error(L('Koçtan geçerli bir cevap gelmedi.', 'No valid answer from the coach.'));
  const clamp = (x) => Math.max(1, Math.min(10, Math.round(Number(x) || 0)));
  g.puan = g.puan && typeof g.puan === 'object' ? { netlik: clamp(g.puan.netlik), akicilik: clamp(g.puan.akicilik), ikna: clamp(g.puan.ikna), dil: clamp(g.puan.dil) } : null;
  const low = transcript.toLocaleLowerCase('tr-TR');
  g.duzeltmeler = (Array.isArray(g.duzeltmeler) ? g.duzeltmeler : []).filter((d) => d && d.once && d.sonra && low.includes(String(d.once).toLocaleLowerCase('tr-TR'))).slice(0, 6);
  g.guclu = (Array.isArray(g.guclu) ? g.guclu : []).map(String).slice(0, 3);
  g.daha_iyi = String(g.daha_iyi || '');
  return g;
}

function coachCard(g) {
  const p = g.puan;
  const y = g.yapi || {};
  const check = (v, t) => html`<span class="chip ${v ? 'on' : ''}">${icon(v ? 'check' : 'x')} ${t}</span>`;
  return html`<div class="card sp-coach"><div class="row between"><span class="caps">${L('Koçun yorumu', 'Coach’s feedback')}</span>${srcBadge('AI')}</div>
    ${g.ozet ? html`<p class="small ink2" style="margin:6px 0 10px">${g.ozet}</p>` : ''}
    ${p ? html`<div class="grid g4 keep2 sp-mini">${[['netlik', 'Netlik'], ['akicilik', 'Akıcılık'], ['ikna', 'İkna'], ['dil', 'Dil']].map(([k, t]) => html`<div class="stat"><div class="v">${p[k]}</div><div class="l">${t} /10</div></div>`)}</div>` : ''}
    <div class="row" style="gap:6px;flex-wrap:wrap;margin:10px 0">${check(y.ana_fikir_basta, L('Ana fikir başta', 'Main point first'))}${check(y.gerekce, L('Gerekçe', 'Reason'))}${check(y.ornek, L('Örnek/kanıt', 'Example'))}${check(y.net_kapanis, L('Net kapanış', 'Clear close'))}</div>
    ${y.yorum ? html`<p class="small" style="margin:0 0 10px">${y.yorum}</p>` : ''}
    ${g.guclu.length ? html`<div class="caps">${L('İyi yaptıkların', 'What worked')}</div><ul class="small sp-list">${g.guclu.map((x) => html`<li>${x}</li>`)}</ul>` : ''}
    ${g.duzeltmeler.length ? html`<div class="caps" style="margin-top:8px">${L('Böyle söyle', 'Say it like this')}</div><ol class="sp-fix">${g.duzeltmeler.map((d) => html`<li><div><del>${d.once}</del> ${icon('arrow')} <b>${d.sonra}</b></div><div class="tiny muted">${d.neden || ''}</div></li>`)}</ol>` : ''}
    ${g.tek_odak ? html`<div class="notice" style="margin-top:10px">${icon('goal')}<div class="small"><b>${L('Bir sonraki denemede tek odak:', 'Single focus next time:')}</b> ${g.tek_odak}</div></div>` : ''}
  </div>`;
}

async function analyse(el, ctx) {
  const out = $('#out', el);
  const st = talkStats(ctx.transcript, ctx.secs);
  const rec = { id: uid('ses'), kind: 'speak', at: new Date().toISOString(), day: todayKey(), task: ctx.task?.id || 'free', title: ctx.title, cat: ctx.task?.cat || 'free', fw: ctx.fw.id, target: ctx.seconds, seconds: Math.round(ctx.secs), transcript: ctx.transcript, stats: st, ai: null };
  out.innerHTML = String(html`<div class="caps" style="margin:var(--s-4) 0 var(--s-2)">${L('2 · Sonuç', '2 · Result')}</div>${statsCard(st, L('Ölçümler', 'Measurements'))}<div id="coachBox" style="margin-top:var(--s-3)"></div><div id="retryBox" style="margin-top:var(--s-3)"></div>`);
  await db.put('sessions', rec);
  await bumpPatterns(st);
  const cb = $('#coachBox', out);
  if (!(await aiReady())) { cb.innerHTML = String(html`${configureAI()}<p class="tiny muted">${L('Yapay zekâ olmadan da ölçümler ve tekrar çalışır; koç yorumu ve iyileştirilmiş metin için bir anahtar gerekir.', 'Measurements and retry work without AI; the coach needs a key.')}</p>`); retryUI(el, ctx, rec, null); return; }
  cb.innerHTML = String(html`<div class="card"><span class="spinner"></span> ${L('Koç dinlediklerini inceliyor…', 'The coach is reviewing…')}</div>`);
  try {
    const g = await coach({ ...ctx, st });
    rec.ai = g; await db.put('sessions', rec);
    await pushFocus(g.tek_odak);
    if (!el.isConnected) return;
    cb.innerHTML = String(coachCard(g));
    retryUI(el, ctx, rec, g);
  } catch (e) {
    cb.innerHTML = String(html`<div class="notice bad">${icon('err')}<div class="small">${e.message || e}</div></div>`);
    retryUI(el, ctx, rec, null);
  }
}

function retryUI(el, ctx, rec, g) {
  const box = $('#retryBox', el); if (!box) return;
  box.innerHTML = String(html`<div class="card sp-retry"><div class="caps">${L('3 · Daha iyi hâlini söyle', '3 · Say the better version')}</div>
    ${g?.daha_iyi ? html`<div class="row between" style="margin-top:8px"><span class="small muted">${L('Senin konuşmanın geliştirilmiş hâli — önce oku ya da dinle, sonra kendi cümlelerinle tekrar söyle.', 'Your talk, improved — read or listen, then say it again in your own words.')}</span>
        ${canSpeak() ? html`<button class="btn sm" id="listen">${icon('speaker')}${L('Dinle', 'Listen')}</button>` : ''}</div>
      <div class="sp-better serif">${g.daha_iyi}</div>
      <details class="acc"><summary>${L('İlk hâlinle farkı göster', 'Show the difference with your first version')}</summary><div class="out small" style="margin-top:8px">${raw(diffHtml(ctx.transcript, g.daha_iyi))}</div></details>` : html`<p class="small muted">${L('Aynı konuyu bir kez daha anlat: bu kez dolgu kelimesi kullanmadan ve ana fikri ilk cümlede vererek.', 'Tell it once more: no fillers, main point first.')}</p>`}
    ${g?.tekrar_gorevi ? html`<div class="notice" style="margin-top:10px">${icon('target')}<div class="small"><b>${L('Tekrar görevi:', 'Retry task:')}</b> ${g.tekrar_gorevi}</div></div>` : ''}
    <div id="rec2" style="margin-top:12px"></div></div><div id="cmpBox" style="margin-top:var(--s-3)"></div>`);
  $('#listen', box)?.addEventListener('click', async (e) => { const b = e.currentTarget; if (b.dataset.on) { stopSpeaking(); delete b.dataset.on; b.innerHTML = String(html`${icon('speaker')}${L('Dinle', 'Listen')}`); return; } b.dataset.on = '1'; b.innerHTML = String(html`${icon('stop')}${L('Durdur', 'Stop')}`); const r = await speakText(g.daha_iyi, 'tr', { rate: 0.95, onEnd: () => { delete b.dataset.on; if (b.isConnected) b.innerHTML = String(html`${icon('speaker')}${L('Dinle', 'Listen')}`); } }); if (!r.ok) { toast(L('Bu cihazda sesli okuma kullanılamadı.', 'Text-to-speech unavailable on this device.'), 'warn'); delete b.dataset.on; b.innerHTML = String(html`${icon('speaker')}${L('Dinle', 'Listen')}`); } });
  recorderUI($('#rec2', box), { seconds: ctx.seconds, label: L('İkinci denemen', 'Your second try'), onDone: (t, secs) => compare(el, ctx, rec, g, t, secs) });
}

async function compare(el, ctx, rec, g, transcript, secs) {
  const st2 = talkStats(transcript, secs), st1 = rec.stats;
  const rows = [[L('Dolgu kelimesi', 'Fillers'), st1.fillerTotal, st2.fillerTotal, true], [L('Çekingen ifade', 'Hedges'), st1.hedgeTotal, st2.hedgeTotal, true], [L('Abartı/pekiştirme', 'Intensifiers'), st1.intensTotal, st2.intensTotal, true], [L('yapmak/etmek', 'do/make verbs'), st1.weakVerbs, st2.weakVerbs, true], [L('Kelime', 'Words'), st1.words, st2.words, null], [L('Kelime/dk', 'wpm'), st1.wpm ?? '—', st2.wpm ?? '—', null]];
  const box = $('#cmpBox', el);
  box.innerHTML = String(html`<div class="card"><div class="caps">${L('4 · Fark', '4 · Difference')}</div>
    <table class="sp-cmp"><thead><tr><th></th><th>${L('1. deneme', 'Try 1')}</th><th>${L('2. deneme', 'Try 2')}</th></tr></thead><tbody>${rows.map(([t, a, b, lowerBetter]) => html`<tr><td>${t}</td><td>${a}</td><td class="${lowerBetter && typeof a === 'number' && typeof b === 'number' ? (b < a ? 'ok' : b > a ? 'bad' : '') : ''}">${b}</td></tr>`)}</tbody></table>
    <div id="cmpAi" style="margin-top:10px"></div>
    <div class="btn-row" style="margin-top:10px;flex-wrap:wrap"><a class="btn primary" href="#/speak/t/${taskOfDay(1).id}">${icon('arrow')}${L('Sıradaki görev', 'Next task')}</a><a class="btn" href="#/speak">${L('Stüdyoya dön', 'Back to studio')}</a></div></div>`);
  rec.retry = { transcript, seconds: Math.round(secs), stats: st2, at: new Date().toISOString() };
  await db.put('sessions', rec);
  if (!(await aiReady())) return;
  const ca = $('#cmpAi', box); ca.innerHTML = String(html`<span class="spinner"></span> ${L('Koç iki denemeyi karşılaştırıyor…', 'Comparing both tries…')}`);
  try {
    const c = await aiJSON({ feature: 'speak', maxTokens: 700, temperature: 0.3, system: 'You are VERBUM\'s Turkish speaking coach. Compare two spoken attempts (speech-recognition transcripts) of the same task. Be specific and honest; Turkish output.',
      prompt: `Task: ${ctx.title}\nFocus given after try 1: ${g?.tek_odak || '-'}\nTry 1:\n"""${rec.transcript}"""\nTry 2:\n"""${transcript}"""\nReturn ONLY JSON {"gelisme": ["somut gelişmeler, max 3"], "kalan": ["hâlâ çalışılacak, max 2"], "odak_tutuldu": true/false, "puan2": {"netlik":1-10,"akicilik":1-10,"ikna":1-10,"dil":1-10}}` });
    rec.retry.ai = c; await db.put('sessions', rec);
    if (!ca.isConnected) return;
    ca.innerHTML = String(html`${Array.isArray(c.gelisme) && c.gelisme.length ? html`<div class="caps">${L('Gelişme', 'Improved')}</div><ul class="small sp-list">${c.gelisme.slice(0, 3).map((x) => html`<li>${x}</li>`)}</ul>` : ''}
      ${Array.isArray(c.kalan) && c.kalan.length ? html`<div class="caps">${L('Sıradaki çalışma', 'Still to work on')}</div><ul class="small sp-list">${c.kalan.slice(0, 2).map((x) => html`<li>${x}</li>`)}</ul>` : ''}
      ${c.odak_tutuldu != null ? html`<p class="small">${c.odak_tutuldu ? html`${icon('ok')} ${L('Odak noktasını uyguladın.', 'You applied the focus point.')}` : html`${icon('warn')} ${L('Odak noktası henüz oturmadı; bir tur daha dene.', 'The focus point is not there yet — one more round.')}`}</p>` : ''}`);
  } catch (e) { ca.innerHTML = String(html`<p class="tiny muted">${e.message || e}</p>`); }
}

// ── Personal pattern memory (on device): counts of fillers/hedges and the coach’s focus points ──
async function bumpPatterns(st) {
  const p = (await kvGet('speak:patterns', null)) || { fillers: {}, hedges: {}, talks: 0, words: 0 };
  p.talks++; p.words += st.words;
  for (const [k, v] of Object.entries(st.fillers)) p.fillers[k] = (p.fillers[k] || 0) + v;
  for (const [k, v] of Object.entries(st.hedges)) p.hedges[k] = (p.hedges[k] || 0) + v;
  await kvSet('speak:patterns', p);
}
async function pushFocus(f) {
  if (!f) return;
  const arr = (await kvGet('speak:focus', [])) || [];
  arr.unshift({ at: new Date().toISOString(), t: String(f).slice(0, 240) });
  await kvSet('speak:focus', arr.slice(0, 20));
}
export async function patterns() { return { p: (await kvGet('speak:patterns', null)) || { fillers: {}, hedges: {}, talks: 0, words: 0 }, focus: (await kvGet('speak:focus', [])) || [] }; }

// ── Review a saved session ──
async function review(el, id) {
  const s = await db.get('sessions', id);
  if (!s) { el.innerHTML = String(html`<div class="empty"><h3>${L('Konuşma bulunamadı', 'Talk not found')}</h3><a class="btn" href="#/speak">${L('Stüdyo', 'Studio')}</a></div>`); return; }
  globalThis.verbumCrumb?.(s.title);
  el.innerHTML = String(html`<a class="btn ghost small" href="#/speak">${icon('back')}${L('Stüdyo', 'Studio')}</a>
    <div class="hero" style="margin-top:var(--s-3)"><div class="caps">${new Date(s.at).toLocaleString('tr-TR')}</div><h1 style="font-size:1.6rem">${s.title}</h1></div>
    <div class="card"><div class="caps">${L('Söylediklerin', 'What you said')}</div><p class="serif" style="white-space:pre-wrap">${s.transcript}</p></div>
    <div style="margin-top:var(--s-3)">${statsCard(s.stats, L('Ölçümler', 'Measurements'))}</div>
    ${s.ai ? html`<div style="margin-top:var(--s-3)">${coachCard(s.ai)}</div>${s.ai.daha_iyi ? html`<div class="card" style="margin-top:var(--s-3)"><div class="caps">${L('Geliştirilmiş hâli', 'Improved version')}</div><div class="sp-better serif">${s.ai.daha_iyi}</div></div>` : ''}` : ''}
    ${s.retry ? html`<div class="card" style="margin-top:var(--s-3)"><div class="caps">${L('İkinci deneme', 'Second try')}</div><p class="serif" style="white-space:pre-wrap">${s.retry.transcript}</p><p class="small muted">${L('Dolgu', 'Fillers')}: ${s.stats.fillerTotal} → ${s.retry.stats.fillerTotal} · ${L('Çekingen', 'Hedges')}: ${s.stats.hedgeTotal} → ${s.retry.stats.hedgeTotal}</p></div>` : ''}
    <div class="btn-row" style="margin-top:var(--s-4)"><a class="btn primary" href="${s.task === 'free' ? '#/speak/free/' + encodeURIComponent(s.title) : '#/speak/t/' + s.task}">${icon('repeat')}${L('Bu görevi yeniden konuş', 'Speak this task again')}</a></div>`);
}
