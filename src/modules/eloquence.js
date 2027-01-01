import { html, raw, $, uid } from '../core/util.js';
import { L, state, toast, setContext } from '../core/state.js';
import { mountStudio } from '../ui/studio.js';
import { icon, srcBadge } from '../ui/components.js';
import { ELOQUENCE_DRILLS, SPEAKING_TOPICS } from '../data/curriculum.js';
import { runAI } from './shared.js';
import { db } from '../core/db.js';
import { tokenize } from '../core/turkish.js';
import { recognitionSupport } from '../core/speech.js';
import { diagnose, findings } from '../core/textdiag.js';
import { aiJSON, aiReady } from '../ai/client.js';
import { diffHtml } from '../ui/studio.js';
import { configureAI } from './shared.js';

// 06 · ELOQUENCE STUDIO — drills, timed speaking with transcript analytics, contextual replacement.
const FILLERS = {
  tr: ['şey', 'yani', 'hani', 'işte', 'ee', 'eee', 'ıı', 'ııı', 'aslında', 'falan', 'filan', 'mesela', 'açıkçası', 'resmen'],
  en: ['um', 'uh', 'erm', 'like', 'you know', 'basically', 'actually', 'literally', 'i mean', 'sort of', 'kind of', 'so yeah'],
};

export function speechStats(text, seconds, lang) {
  const lowerText = ` ${text.toLocaleLowerCase(lang === 'tr' ? 'tr-TR' : 'en-GB')} `;
  const words = text.trim().split(/\s+/).filter(Boolean);
  const fillers = {};
  for (const f of FILLERS[lang] || FILLERS.en) {
    const re = new RegExp(`(?<![\\p{L}])${f.replace(/ /g, '\\s+')}(?![\\p{L}])`, 'giu');
    const n = (lowerText.match(re) || []).length;
    if (n) fillers[f] = n;
  }
  const freq = {};
  tokenize(text).filter((t) => t.length > 3).forEach((t) => (freq[t] = (freq[t] || 0) + 1));
  const repeated = Object.entries(freq).filter(([, n]) => n >= 3).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const sentences = text.split(/[.!?…]+/).filter((s) => s.trim());
  return { words: words.length, wpm: seconds ? Math.round(words.length / (seconds / 60)) : null, fillers, fillerTotal: Object.values(fillers).reduce((a, b) => a + b, 0), repeated, avgSentence: sentences.length ? Math.round(words.length / sentences.length) : words.length };
}

export async function render(el, params) {
  if (params[0] === 'challenge') return challenge(el, null);
  if (params[0] === 'drill') return challenge(el, ELOQUENCE_DRILLS.find((d) => d.id === params[1]));
  if (params[0] === 'replace') return replacer(el);
  setContext({ label: L('Belagat Stüdyosu', 'Eloquence Studio') });
  el.innerHTML = String(html`
    <div class="hero" style="margin-bottom:var(--s-6)"><div class="eyebrow">${L('Öğren', 'Learn')}</div><h1>${L('Belagat Stüdyosu', 'Eloquence Studio')}</h1><p class="lede">${L('Yaz, bir dönüşüm seç, farkı gör ve nedenini öğren. Konuşma görevlerinde dolgu kelimeleri, hız ve tekrarlar cihazında hesaplanır.', 'Write, choose a transformation, see the difference and learn why. Speaking tasks measure fillers, pace and repetition on your device.')}</p></div>
    <div id="studio"></div>
    <div class="section-title"><h2>${L('Konuşma ve yazma görevleri', 'Speaking & writing tasks')}</h2></div>
    <div class="grid g2">
      <a class="card hover" href="#/speak"><div class="eyebrow">${L('Konuşma', 'Speaking')}</div><h3 style="margin-top:6px">${L('Konuşma Stüdyosu', 'Speaking Studio')}</h3><p class="small ink2">${L('Sesli konuş, ölçümlerini ve koçun yorumunu gör, daha iyi hâlini tekrar söyle.', 'Speak, get measured and coached, say it again better.')}</p></a>
      <a class="card hover" href="#/eloquence/challenge"><div class="eyebrow">${L('Günlük', 'Daily')}</div><h3 style="margin-top:6px">${L('Günün belagat görevi', 'Daily eloquence challenge')}</h3><p class="small ink2">${L('60 saniyelik doğaçlama konuşma + geri bildirim.', 'A 60-second improvised talk + feedback.')}</p></a>
      <a class="card hover" href="#/eloquence/replace"><div class="eyebrow">${L('Araç', 'Tool')}</div><h3 style="margin-top:6px">${L('Bağlamsal kelime değiştirme', 'Contextual word replacement')}</h3><p class="small ink2">${L('Metnindeki muğlak ifadeleri bul; daha kesinlerini öner.', 'Find vague wording and get more precise options.')}</p></a>
    </div>
    <div class="section-title"><h2>${L('Alıştırmalar', 'Drills')}</h2></div>
    <div class="grid gauto">${ELOQUENCE_DRILLS.map((d) => html`<a class="card hover" href="#/eloquence/drill/${d.id}"><p class="serif" style="font-size:var(--t-md);margin:0">${L(d.tr, d.en)}</p><div class="row" style="margin-top:10px">${d.timed ? html`<span class="chip">${icon('mic')} ${d.timed}s</span>` : html`<span class="chip">${icon('quill')} ${L('yazılı', 'written')}</span>`}</div></a>`)}</div>`);
  mountStudio($('#studio', el), { id: 'eloquence', title: L('Belagat Stüdyosu', 'Eloquence Studio') });
}

const DURATIONS = [30, 60, 90, 120, 180];
const fmt = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
const MIC_ERR = {
  'not-allowed': ['Mikrofon izni verilmedi. Tarayıcı/uygulama ayarlarından izin verebilir ya da metni yazabilirsin.', 'Microphone permission was denied. Allow it in browser/app settings, or type your text.'],
  'service-not-allowed': ['Konuşma tanıma servisi bu ortamda kullanılamıyor. Metni yazabilirsin.', 'The speech recognition service is not allowed here. You can type your text.'],
  'audio-capture': ['Mikrofon bulunamadı.', 'No microphone was found.'],
  'no-speech': ['Ses algılanmadı — mikrofona daha yakın konuş.', 'No speech detected — speak closer to the microphone.'],
  network: ['Tanıma servisine ulaşılamadı (internet gerekebilir).', 'Could not reach the recognition service (it may need internet).'],
};
function challenge(el, drill) {
  const lang = state.settings.lang;
  const topics = SPEAKING_TOPICS[lang];
  const topic = topics[Math.floor(Date.now() / 86400000) % topics.length];
  const written = drill && !drill.timed;
  let seconds = Number(sessionStorage.getItem('vspeak')) || drill?.timed || 60;
  if (drill?.timed && !sessionStorage.getItem('vspeak')) seconds = drill.timed;
  const sup = recognitionSupport();
  const supNote = sup.ok ? L('Konuşma tanıma tarayıcının servisini kullanır; tarayıcıya göre ses çevrimiçi bir servise gönderilebilir. Döküm sonradan düzenlenebilir.', 'Recognition uses the browser’s speech service; depending on the browser, audio may be sent to an online service. The transcript stays editable.')
    : sup.reason === 'android' ? L('Android uygulamasında konuşma tanıma yok. Zamanlayıcıyı başlatıp konuş, sonra dökümü yaz — ya da klavyenin mikrofon (dikte) tuşunu kullan.', 'Speech recognition is not available in the Android app. Start the timer and speak, then type the transcript — or use your keyboard’s microphone (dictation) key.')
    : L('Bu tarayıcı konuşma tanımayı desteklemiyor. Zamanlayıcı çalışır; dökümü yazabilir ya da dikte kullanabilirsin.', 'This browser does not support speech recognition. The timer still works; type the transcript or use dictation.');
  el.innerHTML = String(html`<a class="btn ghost small" href="#/eloquence">${icon('back')}${L('Stüdyo', 'Studio')}</a>
    <div class="hero"><div class="caps">${drill ? L('Alıştırma', 'Drill') : L('Günün görevi', 'Today’s challenge')}</div><h1 style="font-size:1.7rem" id="spTitle">${drill ? L(drill.tr, drill.en) : ''}</h1></div>
    <div class="card"><label class="field"><span>${drill?.needs === 'text' ? L('Üzerinde çalışılacak metin', 'Text to work on') : L('Konu', 'Topic')}</span><input class="input" id="topic" data-draft="sp-topic" value="${drill?.needs === 'text' ? '' : topic}"></label>
      ${!written ? html`<div class="field" style="display:grid;gap:6px;margin-top:12px"><span>${L('Süre', 'Duration')}</span><div class="seg" role="radiogroup" aria-label="${L('Süre', 'Duration')}" id="spDur">${DURATIONS.map((d) => html`<button role="radio" data-dur="${d}" class="${d === seconds ? 'on' : ''}" aria-checked="${d === seconds}">${d % 60 ? d + L(' sn', 's') : d / 60 + L(' dk', ' min')}</button>`)}</div></div>
      <div class="sp-run"><button class="btn primary" id="rec">${icon(sup.ok ? 'mic' : 'timer')}${sup.ok ? L('Konuşmaya başla', 'Start speaking') : L('Zamanlayıcıyı başlat', 'Start timer')}</button>
        <span id="timer" class="sp-timer" aria-live="off">${fmt(seconds)}</span><span id="recState" class="small muted" aria-live="polite"></span></div>
      <div class="sp-bar" aria-hidden="true"><i id="spBar"></i></div>
      <div class="notice ${sup.ok ? '' : 'warn'}" style="margin-top:10px">${icon(sup.ok ? 'info' : 'micoff')}<div class="small">${supNote}${!sup.ok && sup.reason === 'android' ? html` <a href="#/speak/free/${encodeURIComponent(topic)}">${L('Sesle çalışmak için bu konuyu Konuşma Stüdyosu’nda aç →', 'To practise by voice, open this topic in the Speaking Studio →')}</a>` : ''}</div></div>` : ''}
      <label class="field" style="margin-top:12px"><span>${written ? L('Cevabın', 'Your answer') : L('Metin dökümü (düzenleyebilirsin)', 'Transcript (editable)')}</span><textarea class="input" id="tx" style="min-height:140px"></textarea></label>
      <button class="btn primary" id="fb">${L('Geri bildirim al', 'Get feedback')}</button></div>
    <div class="grid g2" style="margin-top:14px"><div class="card" id="stats"><div class="caps">${L('Ölçümler', 'Measurements')}</div><p class="small muted" style="margin-top:6px">${L('Kelime sayısı, dakikadaki kelime, dolgu kelimeleri ve tekrarlar burada görünecek. Bunlar metin dökümünden hesaplanır; ses tonu analizi yapılmaz.', 'Word count, words per minute, fillers and repetitions appear here, computed from the transcript; no acoustic analysis is performed.')}</p></div>
    <div class="card" id="ai"><div class="caps">${L('AI geri bildirimi', 'AI feedback')}</div></div></div>`);
  const setTitle = () => { if (!drill) $('#spTitle', el).textContent = L(`Bu konuda ${seconds % 60 ? seconds + ' saniye' : seconds / 60 + ' dakika'} konuş`, `Speak for ${seconds % 60 ? seconds + ' seconds' : seconds / 60 + (seconds === 60 ? ' minute' : ' minutes')} on this topic`); };
  setTitle();
  let started = 0, elapsed = 0, rec = null, tick = null, running = false, finalText = '';
  const setBtn = () => { const b = $('#rec', el); if (b) b.innerHTML = String(running ? html`${icon('stop')}${L('Bitir', 'Stop')}` : html`${icon(sup.ok ? 'mic' : 'timer')}${elapsed ? L('Yeniden başla', 'Restart') : sup.ok ? L('Konuşmaya başla', 'Start speaking') : L('Zamanlayıcıyı başlat', 'Start timer')}`); };
  // Stops the timer AND releases the microphone stream; safe to call more than once.
  const stop = () => {
    if (!running) return;
    running = false; clearInterval(tick); tick = null;
    if (rec) { rec.onend = null; try { rec.stop(); } catch {} rec = null; }
    elapsed = Math.min(seconds, (Date.now() - started) / 1000);
    const rs = $('#recState', el); if (rs) rs.textContent = L(`Süre: ${fmt(elapsed)}`, `Time: ${fmt(elapsed)}`);
    setBtn(); el.querySelectorAll('[data-dur]').forEach((b) => (b.disabled = false));
  };
  const startRec = () => {
    rec = new sup.SR(); rec.lang = lang === 'tr' ? 'tr-TR' : 'en-GB'; rec.continuous = true; rec.interimResults = true;
    rec.onresult = (e) => { let interim = ''; for (let i = e.resultIndex; i < e.results.length; i++) { if (e.results[i].isFinal) finalText += e.results[i][0].transcript + ' '; else interim += e.results[i][0].transcript; } $('#tx', el).value = (finalText + interim).trim(); };
    rec.onerror = (e) => { if (e.error === 'aborted') return; const m = MIC_ERR[e.error]; $('#recState', el).textContent = m ? L(...m) : L('Mikrofon hatası: ', 'Microphone error: ') + e.error; if (['not-allowed', 'service-not-allowed', 'audio-capture'].includes(e.error)) { if (rec) rec.onend = null; rec = null; } };
    // Recognition engines end a session after silence; keep listening while the timer runs.
    rec.onend = () => { if (running && rec) { try { rec.start(); } catch { rec = null; } } };
    try { rec.start(); $('#recState', el).innerHTML = `<span class="rec-dot"></span> ${L('Dinleniyor', 'Listening')}`; } catch (e) { rec = null; $('#recState', el).textContent = L('Mikrofon başlatılamadı.', 'Could not start the microphone.'); }
  };
  el.querySelectorAll('[data-dur]').forEach((b) => (b.onclick = () => { if (running) return; seconds = Number(b.dataset.dur); sessionStorage.setItem('vspeak', String(seconds)); el.querySelectorAll('[data-dur]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); }); $('#timer', el).textContent = fmt(seconds); $('#spBar', el).style.width = '0'; setTitle(); }));
  $('#rec', el)?.addEventListener('click', () => {
    if (running) { stop(); return; }
    started = Date.now(); elapsed = 0; running = true; finalText = $('#tx', el).value ? $('#tx', el).value.trim() + ' ' : '';
    el.querySelectorAll('[data-dur]').forEach((b) => (b.disabled = true)); setBtn();
    tick = setInterval(() => { const used = (Date.now() - started) / 1000, left = Math.max(0, seconds - used); $('#timer', el).textContent = fmt(Math.ceil(left)); $('#spBar', el).style.width = Math.min(100, (used / seconds) * 100) + '%'; if (!left) stop(); }, 250);
    if (sup.ok) startRec(); else $('#recState', el).textContent = L('Süre işliyor', 'Timer running');
  });
  // Leaving the screen or backgrounding the app must release the microphone.
  const leave = () => { stop(); removeEventListener('hashchange', leave); document.removeEventListener('visibilitychange', onVis); };
  const onVis = () => { if (document.hidden) stop(); };
  addEventListener('hashchange', leave); document.addEventListener('visibilitychange', onVis);
  $('#fb', el).onclick = async () => {
    const t = $('#tx', el).value.trim(); if (!t) { toast(L('Önce dökümü yaz ya da konuş.', 'Speak or type the transcript first.'), 'warn'); return; }
    stop();
    const secs = elapsed;
    const st = speechStats(t, written ? 0 : secs, lang);
    $('#stats', el).innerHTML = String(html`<div class="caps">${L('Ölçümler', 'Measurements')}</div><div class="grid g2" style="margin-top:10px">
      <div class="stat"><div class="v">${st.words}</div><div class="l">${L('kelime', 'words')}</div></div>
      <div class="stat"><div class="v">${st.wpm ?? '—'}</div><div class="l">${L('kelime/dakika', 'words/min')}</div></div>
      <div class="stat"><div class="v">${st.fillerTotal}</div><div class="l">${L('dolgu kelimesi', 'filler words')}</div></div>
      <div class="stat"><div class="v">${st.avgSentence}</div><div class="l">${L('ort. cümle uzunluğu', 'avg sentence length')}</div></div></div>
      ${!written && !secs ? html`<p class="tiny muted" style="margin-top:8px">${L('Zamanlayıcı kullanılmadığı için hız hesaplanmadı.', 'Pace was not computed because the timer was not used.')}</p>` : ''}
      ${st.fillerTotal ? html`<div class="row" style="margin-top:10px">${Object.entries(st.fillers).map(([f, n]) => html`<span class="chip">${f} ×${n}</span>`)}</div>` : ''}
      ${st.repeated.length ? html`<div class="small muted" style="margin-top:10px">${L('Sık tekrar:', 'Frequent repetition:')} ${st.repeated.map(([w, n]) => `${w} ×${n}`).join(', ')}</div>` : ''}`);
    const task = drill ? L(drill.tr, drill.en) : `Improvised ${seconds}-second talk`;
    const text = await runAI($('#ai', el), { system: 'You are VERBUM\'s Speech Coach. Evaluate CONTENT separately from DELIVERY. You only have a transcript and the measured numbers — never claim to hear tone, pitch or emotion, and never infer personality.', prompt: `Task: ${task} (target ${seconds}s${secs ? `, actual ${Math.round(secs)}s` : ''})\nTopic/text: ${$('#topic', el).value}\nTranscript: "${t}"\nMeasured: ${JSON.stringify(st)}\n\nGive scores 1–5 with one-line reasons for: clarity, coherence, structure, vocabulary, concision, persuasiveness, register/contextual suitability. Then: the 3 highest-impact improvements, a rewritten model version (label it your own), and one follow-up drill.` });
    if (text) await db.put('sessions', { id: uid('ses'), kind: 'speaking', at: new Date().toISOString(), task, target: seconds, seconds: Math.round(secs), transcript: t, stats: st, feedback: text });
  };
}

// Contextual word replacement: the AI proposes spans + alternatives, Verbum verifies each span
// exists in the text, and the learner accepts or rejects every suggestion individually.
function replacer(el) {
  globalThis.verbumCrumb?.(L('Kelime değiştirme', 'Word replacement'));
  let text = '', sugg = [];
  el.innerHTML = String(html`<a class="btn ghost small" href="#/eloquence">${icon('back')}${L('Stüdyo', 'Studio')}</a>
    <div class="hero" style="margin:var(--s-4) 0 var(--s-6)"><h1>${L('Bağlamsal kelime değiştirme', 'Contextual word replacement')}</h1><p class="lede">${L('Muğlak, tekrar eden ya da klişe ifadeleri bul; her öneriyi tek tek kabul ya da reddet.', 'Find vague, repeated or clichéd wording; accept or reject each suggestion individually.')}</p></div>
    <div class="card"><textarea class="input" id="t" style="min-height:160px" placeholder="${L('Bir e-posta, paragraf ya da konuşma metni yapıştır…', 'Paste an email, paragraph or speech…')}"></textarea>
      <div class="diag" id="rDiag"></div>
      <button class="btn primary" id="go" style="margin-top:10px">${icon('scan')}${L('Önerileri getir', 'Get suggestions')}</button></div>
    <div id="o" style="margin-top:var(--s-4)"></div>`);
  const ta = $('#t', el), o = $('#o', el);
  const drawDiag = () => { const v = ta.value.trim(); const box = $('#rDiag', el); if (v.split(/\s+/).length < 6) { box.innerHTML = ''; return; } const f = findings(diagnose(v), L).filter((x) => ['rep', 'fill', 'vague'].includes(x.k)); box.innerHTML = f.length ? String(html`<div class="diag-head"><span class="eyebrow">${L('Teşhis', 'Diagnostics')}</span><span class="tiny muted">${L('kural tabanlı · AI değil', 'rule-based · not AI')}</span></div><ul class="diag-list">${f.map((x) => html`<li class="${x.sev}"><span>${x.label}</span><span class="tiny muted">${x.detail.slice(0, 6).join(' · ')}</span></li>`)}</ul>`) : ''; };
  let dT; ta.addEventListener('input', () => { clearTimeout(dT); dT = setTimeout(drawDiag, 250); }); setTimeout(drawDiag, 50);
  const revised = () => { let r = text; [...sugg].filter((x) => x.state === 'yes').sort((a, b) => b.start - a.start).forEach((x) => { r = r.slice(0, x.start) + x.alts[x.pick] + r.slice(x.end); }); return r; };
  const draw = () => {
    const nYes = sugg.filter((x) => x.state === 'yes').length, nPend = sugg.filter((x) => x.state === 'pending').length;
    o.innerHTML = String(html`<div class="grid g2 rep-grid"><div class="card"><div class="row between"><span class="eyebrow">${L('Öneriler', 'Suggestions')} · ${sugg.length}</span>${srcBadge('AI')}</div>
        <div class="btn-row" style="margin:8px 0;flex-wrap:wrap"><button class="btn sm" data-all="yes" ${nPend ? '' : 'disabled'}>${icon('check')}${L('Kalanları kabul et', 'Accept remaining')}</button><button class="btn sm ghost" data-all="no" ${nPend ? '' : 'disabled'}>${icon('x')}${L('Kalanları reddet', 'Reject remaining')}</button></div>
        <ol class="rep-list">${sugg.map((x, i) => html`<li class="rep ${x.state}" data-i="${i}"><div class="rep-orig"><del>${x.orig}</del> ${icon('arrow')} <span class="rep-alts" role="radiogroup">${x.alts.map((a, j) => html`<button class="chip ${j === x.pick ? 'on' : ''}" role="radio" aria-checked="${j === x.pick}" data-pick="${j}">${a}</button>`)}</span></div>
          ${x.why ? html`<div class="small ink2">${x.why}</div>` : ''}
          <div class="row" style="gap:6px;margin-top:6px"><button class="btn sm ${x.state === 'yes' ? 'primary' : ''}" data-st="yes" aria-pressed="${x.state === 'yes'}">${icon('check')}${L('Kabul', 'Accept')}</button><button class="btn sm ${x.state === 'no' ? 'danger' : ''}" data-st="no" aria-pressed="${x.state === 'no'}">${icon('x')}${L('Reddet', 'Reject')}</button><span class="tiny muted">${x.state === 'yes' ? L('kabul edildi', 'accepted') : x.state === 'no' ? L('reddedildi', 'rejected') : L('karar bekliyor', 'pending')}</span></div></li>`)}</ol></div>
      <div class="card"><div class="row between"><span class="eyebrow">${L('Düzeltilmiş metin', 'Revised text')} · ${nYes} ${L('değişiklik', 'changes')}</span><button class="icon-btn" id="rCopy" title="${L('Kopyala', 'Copy')}" aria-label="${L('Kopyala', 'Copy')}">${icon('copy')}</button></div>
        <div class="out serif" id="rOut" style="margin-top:8px"></div>
        <div class="btn-row" style="margin-top:10px;flex-wrap:wrap"><button class="btn" id="rApply" ${nYes ? '' : 'disabled'}>${icon('repeat')}${L('Metne uygula', 'Apply to the text')}</button></div>
        <p class="tiny muted">${L('Yalnızca kabul ettiğin değişiklikler uygulanır. Anlamın korunduğunu kendin de kontrol et.', 'Only the changes you accept are applied. Check yourself that the meaning is preserved.')}</p></div></div>`);
    $('#rOut', el).innerHTML = diffHtml(text, revised());
    o.querySelectorAll('.rep').forEach((li) => {
      const x = sugg[Number(li.dataset.i)];
      li.querySelectorAll('[data-pick]').forEach((b) => (b.onclick = () => { x.pick = Number(b.dataset.pick); if (x.state === 'pending') x.state = 'yes'; draw(); }));
      li.querySelectorAll('[data-st]').forEach((b) => (b.onclick = () => { x.state = x.state === b.dataset.st ? 'pending' : b.dataset.st; draw(); }));
    });
    o.querySelectorAll('[data-all]').forEach((b) => (b.onclick = () => { sugg.forEach((x) => { if (x.state === 'pending') x.state = b.dataset.all; }); draw(); }));
    $('#rCopy', el).onclick = async () => { try { await navigator.clipboard.writeText(revised()); toast(L('Kopyalandı.', 'Copied.'), 'ok', 1200); } catch { toast(L('Pano erişimi yok.', 'Clipboard not available.'), 'bad'); } };
    $('#rApply', el).onclick = () => { ta.value = revised(); ta.dispatchEvent(new Event('input', { bubbles: true })); sugg = []; o.innerHTML = ''; toast(L('Kabul edilen değişiklikler metne uygulandı.', 'Accepted changes applied to the text.'), 'ok', 1600); };
  };
  $('#go', el).onclick = async () => {
    text = ta.value.trim(); if (!text) { toast(L('Önce bir metin yapıştır.', 'Paste a text first.'), 'warn'); return; }
    if (!(await aiReady())) { o.innerHTML = String(configureAI()); return; }
    o.innerHTML = String(html`<div class="card"><span class="spinner"></span> ${L('İnceleniyor…', 'Reviewing…')}</div>`);
    let items;
    try {
      items = await aiJSON({ feature: 'replace', maxTokens: 1600, system: 'You are VERBUM\'s Literary Editor. Precision over ornament: never replace a plain word with a rarer one unless it is genuinely more exact. Keep the writer\'s voice and language.',
        prompt: `Find imprecise, vague, repetitive or clichéd wording in the text. Return a JSON array (max 12 items, in text order). Each item: {"original": an exact contiguous substring copied character-for-character from the text (a word or short phrase); "alternatives": 1–3 replacements that fit grammatically in place, in the same language; "why": one short sentence in ${L('Turkish', 'English')}}. Never change the meaning. Return [] if nothing needs changing.\n\nTEXT:\n${text}` });
    } catch (e) { o.innerHTML = String(html`<div class="notice bad">${e.message || e}</div>`); return; }
    if (!Array.isArray(items)) items = [];
    let from = 0, dropped = 0; const used = [];
    sugg = [];
    for (const it of items) {
      const q = String(it?.original || ''), alts = (Array.isArray(it?.alternatives) ? it.alternatives : []).map(String).map((x) => x.trim()).filter((x) => x && x !== q).slice(0, 3);
      if (!q.trim() || !alts.length) { dropped++; continue; }
      let i = text.indexOf(q, from); if (i < 0) i = text.indexOf(q);
      while (i >= 0 && used.some(([s0, e0]) => i < e0 && i + q.length > s0)) i = text.indexOf(q, i + 1);
      if (i < 0) { dropped++; continue; }
      used.push([i, i + q.length]); from = i + q.length;
      sugg.push({ orig: q, start: i, end: i + q.length, alts, pick: 0, why: String(it.why || ''), state: 'pending' });
    }
    if (!sugg.length) { o.innerHTML = String(html`<div class="card"><p class="small">${L('Değiştirilmesi gereken bir ifade bulunamadı.', 'No wording needed changing.')}</p>${dropped ? html`<p class="tiny muted">${L(`${dropped} öneri metinde bulunamadığı için atlandı.`, `${dropped} suggestion(s) skipped because they were not found in the text.`)}</p>` : ''}</div>`); return; }
    draw();
    if (dropped) toast(L(`${dropped} öneri metinde birebir bulunamadığı için gösterilmedi.`, `${dropped} suggestion(s) hidden: not found verbatim in the text.`), 'info', 2600);
  };
}
