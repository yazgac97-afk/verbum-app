// Language academies — skills: listening & dictation, pronunciation, AI conversation, translation
// lab and reading. TTS is always labelled as synthetic; no pronunciation "score" is invented.
import { html, raw, $, $$, md, shuffle, uid } from '../core/util.js';
import { L, state, toast } from '../core/state.js';
import { icon, spinner, emptyState } from '../ui/components.js';
import { db } from '../core/db.js';
import { ai, aiJSON, aiReady, AIError } from '../ai/client.js';
import { configureAI } from './shared.js';
import { lookup, summarize } from '../lexicon/lookup.js';
import { saveNote } from '../core/notebook.js';
import { recordMistake, mistakes, recurring, MISTAKE_CATS } from '../academies/profile.js';
import { langName, langEn, LEVELS } from '../academies/registry.js';
import { player, sayOnce, stopAll, check, diffWords, diffHtml, toDeck, provenance, ipaFor, voiceInfo, norm, laCtx } from '../academies/kit.js';
import { recognitionSupport, isAndroidApp } from '../core/speech.js';

const lvlIdx = (l) => Math.max(0, LEVELS.indexOf(l));
const seg = (items, cur, base) => html`<div class="seg" style="margin-bottom:var(--s-4)">${items.map(([id, t]) => html`<a class="seg-a ${cur === id ? 'on' : ''}" ${cur === id ? raw('aria-current="true"') : ''} href="${base}/${id}">${t}</a>`)}</div>`;
const explainLang = (prof) => ({ tr: 'Turkish', en: 'English', target: 'the target language', both: 'Turkish, with key terms also in the target language' }[prof.explain] || 'Turkish');

// ─────────────────────────── Listening & dictation ───────────────────────────
export async function listen(el, params, { lang, P, prof }) {
  const mode = params[0] === 'dictation' ? 'dictation' : 'dialogues';
  const base = `#/la/${lang}/listen`;
  const tabs = seg([['dialogues', L('Diyaloglar', 'Dialogues')], ['dictation', L('Dikte', 'Dictation')]], mode, base);
  if (mode === 'dictation') return dictation(el, tabs, lang, P, prof, params[1]);
  const id = params[0];
  const d = P.dialogues.find((x) => x.id === id);
  if (!d) {
    laCtx({ text: 'Dialogues: ' + P.dialogues.map((x) => `${x.t} (${x.lvl})`).join('; ') + '. Reading texts: ' + P.reading.map((r) => `${r.t} (${r.lvl})`).join('; ') });
    el.innerHTML = String(html`${tabs}<p class="small muted">${L('Tüm sesler cihazın sentetik konuşma motoruyla okunur (insan kaydı değildir).', 'All audio is read by the device’s synthetic speech engine (not human recordings).')} ${voiceInfo(lang, prof.region).text}</p>
      <div class="card">${P.dialogues.map((x) => html`<a class="list-row" href="${base}/${x.id}"><span class="grow"><b lang="${lang}">${x.t}</b><div class="small muted">${x.tt} · ${x.lines.length} ${L('replik', 'lines')}</div></span><span class="badge">${x.lvl}</span></a>`)}</div>
      <h2 class="section-title">${L('Okuma metinleri (sesli)', 'Reading texts (audio)')}</h2><div class="card">${P.reading.map((r) => html`<a class="list-row" href="#/la/${lang}/reading/${r.id}"><span class="grow"><b lang="${lang}">${r.t}</b></span><span class="badge">${r.lvl}</span></a>`)}</div>`);
    return;
  }
  laCtx({ lesson: `${d.t} — ${d.tt} (${d.lvl})`, lessonText: d.lines.map(([who, t, tr]) => `${who}: ${t} (${tr})`).join('\n') + (d.note ? '\nNote: ' + d.note : '') });
  el.innerHTML = String(html`<a class="btn ghost sm" href="${base}">${icon('back')}${L('Dinleme', 'Listening')}</a>
    <h2 lang="${lang}">${d.t} <span class="muted small">· ${d.tt} · ${d.lvl}</span></h2>
    <div id="pl"></div>
    ${d.note ? html`<div class="notice" style="margin-top:10px">${icon('info')}<div>${d.note}</div></div>` : ''}
    <h3>${L('Anlama soruları', 'Comprehension')}</h3><div id="qs"></div>
    <div class="row" style="gap:8px;margin-top:12px"><a class="btn" href="${base}/dictation/${d.id}">${icon('edit')}${L('Bu diyalogla dikte', 'Dictation with this dialogue')}</a><a class="btn ghost" href="#/la/${lang}/speak/${d.id}">${icon('chat')}${L('Bu sahneyi AI ile canlandır', 'Role-play this scene with AI')}</a></div>`);
  player($('#pl', el), d.lines.map(([who, text, tr]) => ({ who, text, tr })), lang, { region: prof.region, title: d.t, showText: false });
  const { quiz } = await import('./la.js');
  quiz($('#qs', el), d.qs.map((q) => ({ ...q, q: q.q })), lang, { cat: 'vocab', item: 'listen:' + d.id });
}

// Dictation: hear a sentence, type it; accents are shown as their own (teachable) error type.
function dictation(el, tabs, lang, P, prof, srcId) {
  const lines = [];
  P.dialogues.filter((d) => !srcId || d.id === srcId).forEach((d) => d.lines.forEach(([, t, tr]) => lines.push({ t, tr, lvl: d.lvl })));
  if (!srcId) P.reading.forEach((r) => r.paras.forEach(([t, tr]) => t.split(/(?<=[.!?])\s+/).forEach((x) => x.length < 140 && lines.push({ t: x, tr: '', lvl: r.lvl }))));
  const pool = shuffle(lines.filter((x) => lvlIdx(x.lvl) <= lvlIdx(prof.level) + 1).length >= 5 ? lines.filter((x) => lvlIdx(x.lvl) <= lvlIdx(prof.level) + 1) : lines);
  let k = 0, strict = sessionStorage.getItem('vdstrict') !== '0', rate = 0.85, plays = 0;
  const step = () => {
    stopAll();
    const item = pool[k % pool.length]; plays = 0;
    laCtx({ exercise: 'Dictation: I am writing down a sentence I hear (the text stays hidden until I check).' });
    el.innerHTML = String(html`${tabs}<div class="card"><div class="row between"><span class="eyebrow">${L('Dikte', 'Dictation')} · ${item.lvl}</span>
      <label class="lswitch"><input type="checkbox" id="strict" ${strict ? 'checked' : ''}><span>${L('Aksanlar zorunlu', 'Accents required')}</span></label></div>
      <div class="row" style="gap:8px;margin:10px 0;flex-wrap:wrap"><button class="btn primary" id="play">${icon('play')}${L('Dinle', 'Listen')}</button><button class="btn" id="slow">${icon('play')}${L('Yavaş', 'Slow')} 0.6×</button><span class="tiny muted" id="pc"></span></div>
      <p class="tiny muted">${voiceInfo(lang, prof.region).text} · ${L('İnsan kaydı değildir.', 'Not a human recording.')}</p>
      <textarea class="input" id="dt" rows="3" lang="${lang}" autocapitalize="none" spellcheck="false" aria-label="${L('Duyduğunu yaz', 'Type what you hear')}" placeholder="${L('Duyduğunu yaz…', 'Type what you hear…')}"></textarea>
      <div class="row" style="gap:8px;margin-top:8px"><button class="btn primary" id="chk">${L('Kontrol et', 'Check')}</button><button class="btn ghost" id="skip">${L('Atla', 'Skip')}</button></div><div id="fb"></div></div>`);
    const play = (r) => { plays++; $('#pc', el).textContent = L(`${plays}. dinleme`, `play ${plays}`); sayOnce(item.t, lang, { region: prof.region, rate: r }); };
    $('#play', el).onclick = () => play(rate); $('#slow', el).onclick = () => play(0.6);
    $('#strict', el).onchange = (e) => { strict = e.target.checked; try { sessionStorage.setItem('vdstrict', strict ? '1' : '0'); } catch {} };
    $('#skip', el).onclick = () => { k++; step(); };
    $('#chk', el).onclick = () => {
      const typed = $('#dt', el).value.trim(); if (!typed) { toast(L('Önce duyduğunu yaz.', 'Type what you heard first.'), 'warn'); return; }
      const d = diffWords(typed, item.t, lang);
      laCtx({ exercise: `Dictation — I wrote: ${typed}`, answer: item.t + (item.tr ? ' (' + item.tr + ')' : '') });
      const okAll = d.wrong === 0 && (strict ? d.accents === 0 : true) && !d.tokens.some((t) => t.kind === 'extra');
      if (d.accents) recordMistake(lang, 'spelling', item.t, `${d.accents} aksan`);
      if (d.wrong) recordMistake(lang, 'vocab', item.t, typed);
      $('#fb', el).innerHTML = String(html`<div class="feedback ${okAll ? 'ok' : ''}"><div class="verdict">${okAll ? L('Tam doğru', 'Exactly right') : L(`Doğruluk: %${Math.round(d.score * 100)}`, `Accuracy: ${Math.round(d.score * 100)}%`)}</div>
        ${diffHtml(d)}<p lang="${lang}"><b>${item.t}</b></p>${item.tr ? html`<p class="small muted">${item.tr}</p>` : ''}
        <p class="tiny muted">${L('Yeşil: doğru · Sarı: aksan/işaret · Kırmızı: yanlış · ⟨ ⟩: eksik · üstü çizili: fazla.', 'Green: right · Amber: accent/diacritic · Red: wrong · ⟨ ⟩: missing · struck: extra.')} ${!strict && d.accents ? L('Aksanlar bu ayarda hata sayılmadı ama işaretlendi.', 'Accents were not counted in this mode but are marked.') : ''}</p>
        <div class="row" style="gap:6px"><button class="btn sm ghost" id="mk">${icon('plus')}${L('Dinleme kartı', 'Listening card')}</button><button class="btn sm primary" id="nx">${L('Sonraki', 'Next')}${icon('chevron')}</button></div></div>`);
      $('#mk', el).onclick = () => toDeck({ lang, sub: 'listen', front: '🔊 ' + item.t, back: item.t + (item.tr ? '\n' + item.tr : ''), ref: `la:${lang}:d:${item.t}`, extra: { audio: true } });
      $('#nx', el).onclick = () => { k++; step(); };
    };
  };
  step();
}

// ─────────────────────────── Pronunciation studio ───────────────────────────
export async function pron(el, params, { lang, P, prof }) {
  const t = P.pron.find((x) => x.id === params[0]);
  if (!t) {
    el.innerHTML = String(html`<div class="notice">${icon('info')}<div>${L('Telaffuz stüdyosu IPA, yavaş/normal sentetik okuma, minimal çiftlerle kulak eğitimi ve kendi sesini kaydedip dinleme sunar. Verbum telaffuzuna puan vermez: tarayıcının konuşma tanıma özelliği bilimsel bir telaffuz ölçümü değildir.', 'The pronunciation studio offers IPA, slow/normal synthetic reading, minimal-pair ear training and recording yourself for playback. Verbum does not score your pronunciation: browser speech recognition is not a scientific pronunciation measure.')}</div></div>
      <div class="card" style="margin-top:10px">${P.pron.map((x) => html`<a class="list-row" href="#/la/${lang}/pron/${x.id}"><span class="grow"><b lang="${lang}">${x.t}</b><div class="small muted">${x.tt}</div></span><span class="tiny muted">${x.items.length} · ${x.pairs.length} ${L('çift', 'pairs')}</span></a>`)}</div>`);
    return;
  }
  laCtx({ lesson: `${t.t} — ${t.tt}`, lessonText: `${t.body}\nWords: ${t.items.map(([w, ipa, tr]) => `${w} /${ipa}/ = ${tr}`).join('; ')}\nMinimal pairs: ${t.pairs.map((p) => p.join('/')).join(', ')}` });
  el.innerHTML = String(html`<a class="btn ghost sm" href="#/la/${lang}/pron">${icon('back')}${L('Telaffuz', 'Pronunciation')}</a>
    <h2 lang="${lang}">${t.t} <span class="muted small">· ${t.tt}</span></h2><div class="prose">${raw(md(t.body))}</div>
    <p class="tiny muted">${voiceInfo(lang, prof.region).text} · ${L('İnsan kaydı değildir.', 'Not a human recording.')}</p>
    <div class="card">${t.items.map(([w, ipa, tr], k) => html`<div class="list-row"><div class="grow"><b lang="${lang}">${w}</b> <span class="ipa">/${ipaFor(ipa, lang, prof.region)}/</span><div class="small muted">${tr}</div></div><button class="btn sm" data-n="${k}">${icon('speaker')}${L('Normal', 'Normal')}</button><button class="btn sm ghost" data-s="${k}">${L('Yavaş', 'Slow')}</button></div>`)}</div>
    ${t.pairs.length ? html`<h3>${L('Minimal çiftler — kulak eğitimi', 'Minimal pairs — ear training')}</h3><div class="card" id="mp"></div>` : ''}
    <h3>${L('Kendini kaydet', 'Record yourself')}</h3><div class="card" id="rec"></div>`);
  $$('[data-n]', el).forEach((b) => (b.onclick = () => sayOnce(t.items[b.dataset.n][0], lang, { region: prof.region })));
  $$('[data-s]', el).forEach((b) => (b.onclick = () => sayOnce(t.items[b.dataset.s][0], lang, { region: prof.region, rate: 0.55 })));
  if (t.pairs.length) pairs($('#mp', el), t.pairs, lang, prof);
  recorder($('#rec', el), t.items.map((x) => x[0]), lang, prof);
}
function pairs(host, list, lang, prof) {
  let right = 0, n = 0;
  const step = () => {
    const [a, b] = list[Math.floor(Math.random() * list.length)]; const target = Math.random() < 0.5 ? a : b;
    host.innerHTML = String(html`<p class="small">${L('Bir kelime okunacak. Hangisini duydun?', 'One word will be read. Which did you hear?')} <span class="muted">${right}/${n}</span></p>
      <div class="row" style="gap:8px;margin-bottom:10px"><button class="btn primary" id="hear">${icon('play')}${L('Dinle', 'Listen')}</button><button class="btn ghost sm" id="hearA">${a}</button><button class="btn ghost sm" id="hearB">${b}</button></div>
      <div class="options">${[a, b].map((w) => html`<button class="option" data-w="${w}"><span lang="${lang}">${w}</span></button>`)}</div><div id="pf"></div>`);
    $('#hear', host).onclick = () => sayOnce(target, lang, { region: prof.region, rate: 0.9 });
    $('#hearA', host).onclick = () => sayOnce(a, lang, { region: prof.region }); $('#hearB', host).onclick = () => sayOnce(b, lang, { region: prof.region });
    $$('[data-w]', host).forEach((o) => (o.onclick = () => {
      n++; const ok = o.dataset.w === target; if (ok) right++; else recordMistake(lang, 'pron', `${a}/${b}`, `${o.dataset.w} ≠ ${target}`);
      $$('[data-w]', host).forEach((x) => { x.disabled = true; x.classList.add(x.dataset.w === target ? 'right' : x === o ? 'wrong' : 'dim'); });
      $('#pf', host).innerHTML = String(html`<div class="feedback ${ok ? 'ok' : ''}"><div class="verdict">${ok ? L('Doğru', 'Correct') : L('Okunan', 'It was') + ': ' + target}</div><p class="tiny muted">${L('Sentetik seslerde bazı ayrımlar gerçek konuşmadan daha az belirgin olabilir.', 'Some contrasts can be less distinct in synthetic voices than in real speech.')}</p><button class="btn sm primary" id="pn">${L('Sonraki', 'Next')}</button></div>`);
      $('#pn', host).onclick = step;
    }));
  };
  step();
}
// Browser recording for self-comparison (kept in memory only; never uploaded).
function recorder(host, words, lang, prof) {
  if (isAndroidApp() || typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    host.innerHTML = String(html`<p class="small muted">${isAndroidApp() ? L('Android uygulaması şu an mikrofon izni istemiyor; kayıt özelliği bu sürümde yalnız masaüstü/tarayıcıda çalışır. Kelimeyi dinleyip yüksek sesle tekrar etmen yine de en etkili alıştırmadır.', 'The Android app does not request microphone permission yet; recording works only on desktop/browser in this version. Listening and repeating aloud is still the most effective practice.') : L('Bu tarayıcı ses kaydını desteklemiyor.', 'This browser does not support audio recording.')}</p>`);
    return;
  }
  let mr = null, chunks = [], url = '';
  const draw = (recording) => {
    host.innerHTML = String(html`<p class="small">${L('Bir kelime seç, önce dinle, sonra kendini kaydet ve karşılaştır. Kayıt yalnız bu sayfada bellekte tutulur, hiçbir yere gönderilmez.', 'Pick a word, listen, then record yourself and compare. The recording stays in this page’s memory and is never sent anywhere.')}</p>
      <div class="row" style="gap:8px;flex-wrap:wrap"><select class="input sm" id="rw" aria-label="${L('Kelime', 'Word')}" lang="${lang}">${words.map((w) => html`<option>${w}</option>`)}</select><button class="btn" id="rl">${icon('speaker')}${L('Model', 'Model')}</button>
      <button class="btn ${recording ? 'primary' : ''}" id="rr">${icon(recording ? 'stop' : 'mic')}${recording ? L('Durdur', 'Stop') : L('Kaydet', 'Record')}</button>${url ? html`<audio controls src="${url}" aria-label="${L('Kaydın', 'Your recording')}"></audio>` : ''}</div>`);
    $('#rl', host).onclick = () => sayOnce($('#rw', host).value, lang, { region: prof.region });
    $('#rr', host).onclick = async () => {
      if (mr && mr.state === 'recording') { mr.stop(); return; }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        chunks = []; mr = new MediaRecorder(stream);
        mr.ondataavailable = (e) => chunks.push(e.data);
        mr.onstop = () => { stream.getTracks().forEach((t) => t.stop()); if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(new Blob(chunks, { type: mr.mimeType || 'audio/webm' })); draw(false); };
        mr.start(); draw(true);
        setTimeout(() => mr && mr.state === 'recording' && mr.stop(), 15000);
      } catch (e) { toast(L('Mikrofona erişilemedi: ', 'Microphone unavailable: ') + e.message, 'warn'); }
    };
  };
  draw(false);
}

// ─────────────────────────── AI conversation academy ───────────────────────────
const SCENES = (lang) => [
  ['free', L('Serbest sohbet', 'Free conversation'), L('Günlük konular', 'Everyday topics')],
  ['cafe', L('Kafe / restoran', 'Café / restaurant'), L('Sipariş, hesap, istek', 'Ordering, bill, requests')],
  ['travel', L('Seyahat', 'Travel'), L('İstasyon, otel, yol tarifi', 'Station, hotel, directions')],
  ['work', L('İş toplantısı', 'Business meeting'), L('Öneri, itiraz, toparlama', 'Proposals, objections, wrap-up')],
  ['finance', L('Finans görüşmesi', 'Finance call'), L('Piyasa, ürün, risk', 'Markets, products, risk')],
  ['interview', L('İş görüşmesi', 'Job interview'), L('Deneyim, güçlü yanlar', 'Experience, strengths')],
  ['debate', L('Tartışma', 'Debate'), L('Görüş savunma, nüans', 'Defending a view, nuance')],
];
export async function speak(el, params, { lang, P, prof }) {
  const dlg = P.dialogues.find((d) => d.id === params[0]);
  const scene = dlg ? dlg.id : params[0] || '';
  if (!scene) {
    el.innerHTML = String(html`<p class="small muted">${L('AI, seçtiğin sahnede seninle hedef dilde konuşur; hatalarını kısa bir Türkçe notla düzeltir. Kendi API anahtarınla çalışır.', 'The AI talks with you in the target language in the chosen scene and corrects your mistakes with a short note. Uses your own API key.')}</p>
      ${(await aiReady()) ? '' : configureAI(true)}
      <div class="grid gauto-s" style="margin-top:10px">${SCENES(lang).map(([id, t, d]) => html`<a class="card hover" href="#/la/${lang}/speak/${id}"><b>${t}</b><div class="small muted">${d}</div></a>`)}${P.dialogues.map((d) => html`<a class="card hover" href="#/la/${lang}/speak/${d.id}"><b lang="${lang}">${d.t}</b><div class="small muted">${d.tt} · ${d.lvl}</div></a>`)}</div>`);
    return;
  }
  const title = dlg ? dlg.t : SCENES(lang).find((s) => s[0] === scene)?.[1] || scene;
  const rec = recurring(await mistakes(lang)).filter((r) => r.recurring).map((r) => r.cat);
  const system = `You are a warm, precise ${langEn(lang)} conversation partner for a Turkish speaker at CEFR level ${prof.level}${lang === 'es' ? ` who prefers ${prof.region === 'es-419' ? 'Latin American Spanish (ustedes, no vosotros)' : prof.region === 'mixed' ? 'neutral Spanish, noting regional variants' : 'Peninsular Spanish (vosotros)'}` : ''}.
Scene: ${dlg ? `${dlg.t} — role-play the other person in this situation: ${dlg.lines.map((l) => l[1]).join(' / ')}` : title}.
Rules: speak ONLY ${langEn(lang)} in your role line, adapted to ${prof.level} (short sentences for A1–A2). Keep each turn to 1–3 sentences and end with a question or prompt so the learner keeps talking.
After your role line, if the learner's last message had errors, add a line starting with "✎" giving the corrected sentence and a very short explanation in ${explainLang(prof)}. If there were no errors, omit the ✎ line. Do not over-correct style that is acceptable. ${rec.length ? `Pay extra attention to these recurring weak areas: ${rec.join(', ')}.` : ''}`;
  const msgs = [];
  el.innerHTML = String(html`<a class="btn ghost sm" href="#/la/${lang}/speak">${icon('back')}${L('Sahneler', 'Scenes')}</a><h2>${title}</h2>
    <div class="chat-shell la-chat"><div class="chat" id="chat" aria-live="polite"></div>
      <form class="composer" id="cf"><textarea class="input" id="ci" rows="2" lang="${lang}" placeholder="${L(`${langName(lang)} yaz…`, `Write in ${langName(lang)}…`)}" aria-label="${L('Mesajın', 'Your message')}"></textarea>
        <div class="row" style="gap:6px"><button class="btn primary" id="send">${icon('send')}${L('Gönder', 'Send')}</button><button class="btn ghost" type="button" id="stop" hidden>${icon('stop')}${L('Durdur', 'Stop')}</button><button class="btn ghost" type="button" id="start">${L('AI başlatsın', 'Let the AI start')}</button><button class="btn ghost" type="button" id="save">${icon('note')}${L('Deftere kaydet', 'Save to notebook')}</button></div></form></div>`);
  const chat = $('#chat', el); let ctl = null;
  const bubble = (role, text) => { const d = document.createElement('div'); d.className = 'msg ' + (role === 'user' ? 'me' : 'ai'); d.innerHTML = role === 'user' ? String(html`<p lang="${lang}">${text}</p>`) : md(text); chat.appendChild(d); chat.scrollTop = chat.scrollHeight; return d; };
  const run = async () => {
    if (!(await aiReady())) { chat.insertAdjacentHTML('beforeend', String(configureAI(true))); return; }
    const out = bubble('assistant', ''); out.innerHTML = String(spinner(L('Yazıyor…', 'Typing…')));
    ctl = new AbortController(); $('#stop', el).hidden = false; $('#send', el).disabled = true;
    try {
      const text = await ai({ system, messages: msgs.length ? msgs : [{ role: 'user', content: '(Start the conversation with your first line.)' }], signal: ctl.signal, maxTokens: 500, feature: 'la-speak', onText: (t) => { out.innerHTML = md(t); } });
      out.innerHTML = md(text); msgs.push({ role: 'assistant', content: text });
      const line = text.split('\n').find((l) => l.trim() && !l.startsWith('✎'));
      if (line) { const b = document.createElement('button'); b.className = 'icon-btn sm'; b.setAttribute('aria-label', L('Sesli oku', 'Read aloud')); b.innerHTML = String(icon('speaker')); b.onclick = () => sayOnce(line.replace(/[*_#>]/g, ''), lang, { region: prof.region }); out.appendChild(b); }
      const fix = text.split('\n').find((l) => l.startsWith('✎')); if (fix) recordMistake(lang, 'interference', 'conversation', fix.slice(1, 200));
    } catch (e) { out.innerHTML = String(html`<div class="notice bad">${e instanceof AIError ? e.message : String(e.message || e)}</div>`); }
    finally { ctl = null; $('#stop', el).hidden = true; $('#send', el).disabled = false; }
  };
  $('#cf', el).onsubmit = (e) => { e.preventDefault(); const v = $('#ci', el).value.trim(); if (!v || ctl) return; $('#ci', el).value = ''; bubble('user', v); msgs.push({ role: 'user', content: v }); run(); };
  $('#stop', el).onclick = () => ctl?.abort();
  $('#start', el).onclick = () => { if (!msgs.length && !ctl) run(); };
  $('#save', el).onclick = async () => { if (!msgs.length) { toast(L('Henüz kaydedilecek konuşma yok.', 'Nothing to save yet.'), 'warn'); return; } await saveNote({ title: `${langName(lang)} · ${title}`, text: msgs.map((m) => (m.role === 'user' ? '— ' : '') + m.content).join('\n\n'), source: 'Verbum AI conversation', tags: [lang, 'conversation'] }); toast(L('Dil defterine kaydedildi.', 'Saved to the language notebook.'), 'ok'); };
}

// ─────────────────────────── Translation lab ───────────────────────────
// A differing answer is never marked wrong only because it differs from a reference: it is either
// matched against several accepted translations, evaluated by the AI (if configured) or self-assessed.
export async function translate(el, params, { lang, P, prof }) {
  const dir = params[0] === 'from' ? 'from' : 'to';
  const items = shuffle(P.translate.filter((t) => lvlIdx(t.lvl) <= lvlIdx(prof.level) + 1).length >= 4 ? P.translate.filter((t) => lvlIdx(t.lvl) <= lvlIdx(prof.level) + 1) : P.translate.slice());
  let k = 0;
  const tabs = seg([['to', L(`Türkçe → ${langName(lang)}`, `Turkish → ${langName(lang)}`)], ['from', L(`${langName(lang)} → Türkçe`, `${langName(lang)} → Turkish`)]], dir, `#/la/${lang}/translate`);
  const step = () => {
    const it = items[k % items.length];
    const src = dir === 'to' ? it.src : it.ref[0], refs = dir === 'to' ? it.ref : [it.src];
    const tl = dir === 'to' ? lang : 'tr';
    laCtx({ exercise: `Translate into ${dir === 'to' ? langEn(lang) : 'Turkish'}: ${src}` });
    el.innerHTML = String(html`${tabs}<div class="card"><div class="row between"><span class="eyebrow">${it.lvl}</span><span class="tiny muted">${k + 1}/${items.length}</span></div>
      <p class="la-q" lang="${dir === 'to' ? 'tr' : lang}">${src}</p>
      <textarea class="input" id="ta" rows="3" lang="${tl}" aria-label="${L('Çevirin', 'Your translation')}" placeholder="${L('Çevirini yaz…', 'Write your translation…')}"></textarea>
      <div class="row" style="gap:8px;margin-top:8px"><button class="btn primary" id="chk">${L('Kontrol et', 'Check')}</button><button class="btn ghost" id="skip">${L('Atla', 'Skip')}</button></div><div id="fb"></div></div>`);
    $('#skip', el).onclick = () => { k++; step(); };
    $('#chk', el).onclick = async () => {
      const v = $('#ta', el).value.trim(); if (!v) return;
      laCtx({ exercise: `Translate into ${dir === 'to' ? langEn(lang) : 'Turkish'}: ${src} — my translation: ${v}`, answer: refs.join(' | ') });
      const r = check(v, refs, tl);
      const fb = $('#fb', el);
      const refsHtml = html`<div class="small"><b>${L('Kabul edilen çeviriler', 'Accepted translations')}:</b><ul>${refs.map((x) => html`<li lang="${tl}">${x}</li>`)}</ul>${it.note ? html`<p class="muted">${it.note}</p>` : ''}</div>`;
      const nextBtn = html`<button class="btn sm primary" id="nx">${L('Sonraki', 'Next')}${icon('chevron')}</button>`;
      const bindNext = () => { $('#nx', el).onclick = () => { k++; step(); }; };
      if (r.ok || r.accentOnly) {
        if (r.accentOnly) recordMistake(lang, 'spelling', src, v);
        fb.innerHTML = String(html`<div class="feedback ok"><div class="verdict">${r.ok ? L('Kabul edilen bir çeviriyle aynı', 'Matches an accepted translation') : L('Doğru, yalnız aksan/işaret hatası var', 'Right, except for accents/diacritics')}</div>${refsHtml}${nextBtn}</div>`); bindNext(); return;
      }
      const aiOk = await aiReady();
      fb.innerHTML = String(html`<div class="feedback"><div class="verdict" style="color:var(--ink)">${L('Referanslardan farklı — bu yanlış olduğu anlamına gelmez.', 'Different from the references — that does not mean it is wrong.')}</div>${refsHtml}
        <div class="row" style="gap:6px;flex-wrap:wrap">${aiOk ? html`<button class="btn sm primary" id="aiEval">${icon('spark')}${L('AI değerlendirsin', 'Ask AI to evaluate')}</button>` : ''}<button class="btn sm" id="selfOk">${icon('check')}${L('Benimki de doğru', 'Mine is also correct')}</button><button class="btn sm" id="selfBad">${icon('x')}${L('Hatalıydım', 'I made a mistake')}</button>${nextBtn}</div>${aiOk ? '' : html`<p class="tiny muted">${L('Yapay zekâ yapılandırılırsa farklı ama geçerli çeviriler otomatik değerlendirilebilir.', 'With AI configured, different but valid translations can be evaluated automatically.')}</p>`}<div id="aiOut"></div></div>`);
      bindNext();
      $('#selfOk', el).onclick = () => { toast(L('Not alındı; alternatif çeviri kabul edildi.', 'Noted; alternative translation accepted.'), 'ok'); k++; step(); };
      $('#selfBad', el).onclick = () => { recordMistake(lang, 'translate', src, v); toDeck({ lang, sub: 'translate', front: src, back: refs.join('\n'), ref: `la:${lang}:t:${src}` }); k++; step(); };
      $('#aiEval', el)?.addEventListener('click', async (e) => {
        e.target.disabled = true; const out = $('#aiOut', el); out.innerHTML = String(spinner());
        try {
          const j = await aiJSON({ feature: 'la-translate', maxTokens: 500, system: `You evaluate translations for a Turkish learner of ${langEn(lang)} (level ${prof.level}). Judge whether the learner's translation is a VALID translation of the source — it does not need to match the references. Accept natural alternatives, synonyms, different word order and register if meaning is preserved. Explain in ${explainLang(prof)}.`, prompt: `Source (${dir === 'to' ? 'Turkish' : langEn(lang)}): ${src}\nReference translations: ${refs.join(' | ')}\nLearner: ${v}\nReturn JSON: {"valid": true|false, "meaning_preserved": true|false, "issues": [{"type": "grammar|vocabulary|register|meaning|spelling", "text": "..."}], "corrected": "a corrected version of the learner's own sentence (keep their wording where possible)", "note": "one short sentence"}` });
          if (!j.valid) recordMistake(lang, (j.issues?.[0]?.type === 'grammar' ? 'tense' : 'translate'), src, v);
          out.innerHTML = String(html`<div class="notice ${j.valid ? 'ok' : 'warn'}" style="margin-top:8px">${provenance('ai')}<div><b>${j.valid ? L('Geçerli çeviri', 'Valid translation') : L('Düzeltme gerekli', 'Needs correction')}</b>${j.issues?.length ? html`<ul class="small">${j.issues.map((x) => html`<li><span class="badge">${x.type}</span> ${x.text}</li>`)}</ul>` : ''}${j.corrected ? html`<p lang="${tl}"><b>${j.corrected}</b></p>` : ''}${j.note ? html`<p class="small muted">${j.note}</p>` : ''}</div></div>`);
        } catch (err) { out.innerHTML = String(html`<div class="notice bad">${err.message}</div>`); e.target.disabled = false; }
      });
    };
  };
  step();
}

// ─────────────────────────── Reading academy & bilingual reader ───────────────────────────
export async function reading(el, params, { lang, P, prof }) {
  const r = P.reading.find((x) => x.id === params[0]);
  if (!r) {
    el.innerHTML = String(html`<div class="card">${P.reading.map((x) => html`<a class="list-row" href="#/la/${lang}/reading/${x.id}"><span class="grow"><b lang="${lang}">${x.t}</b><div class="small muted">${x.paras.length} ${L('paragraf', 'paragraphs')} · ${x.qs.length} ${L('soru', 'questions')}</div></span><span class="badge">${x.lvl}</span></a>`)}</div>
      <p class="small muted" style="margin-top:10px">${L('Kendi kitaplarını da okuyabilirsin: Kütüphane’ye yüklediğin kitaplar okuyucuda açılır; bir kelimeye dokununca sözlük açılır.', 'You can also read your own books: books uploaded to the Library open in the reader; tap a word to look it up.')} <a href="#/library">${L('Kütüphane', 'Library')}</a></p>`);
    return;
  }
  let mode = sessionStorage.getItem('vread') || 'bi'; // bi | hide | immersion
  laCtx({ text: `${r.t} (${r.lvl})\n` + r.paras.map(([a]) => a).join('\n'), title: r.t });
  let pl = null, cur = -1, follow = false;
  const draw = () => {
    stopAll();
    el.innerHTML = String(html`<a class="btn ghost sm" href="#/la/${lang}/reading">${icon('back')}${L('Okuma', 'Reading')}</a>
      <div class="row between" style="align-items:center;flex-wrap:wrap;gap:8px"><h2 lang="${lang}">${r.t} <span class="muted small">${r.lvl}</span></h2>
        <div class="seg" role="radiogroup" aria-label="${L('Çeviri gösterimi', 'Translation display')}">${[['bi', L('İki dilli', 'Bilingual'), L('Her cümlenin altında çevirisi', 'Translation under every sentence')], ['hide', L('Gizli çeviri', 'Hidden translation'), L('Yalnız açtığın cümlenin çevirisi', 'Only the sentence you open')], ['immersion', L('Tam dalış', 'Immersion'), L('Çeviri yok', 'No translation')]].map(([m, t, d]) => html`<button data-m="${m}" class="${mode === m ? 'on' : ''}" role="radio" aria-checked="${mode === m}" title="${d}">${t}</button>`)}</div></div>
      <div id="pl" class="rd-player"></div>
      <div class="la-reader" id="reader">${r.paras.map(([a, b], k) => html`<div class="la-para" id="para${k}" data-k="${k}"><p lang="${lang}" class="serif">${a.split(/(\s+)/).map((w) => (/\p{L}/u.test(w) ? html`<span class="tw" tabindex="0" role="button">${w}</span>` : w))}</p>${mode === 'bi' ? html`<p class="small muted rd-tr">${b}</p>` : mode === 'hide' ? html`<button class="linkish tiny rd-show" data-tr="${k}" aria-expanded="false">${L('Bu cümlenin çevirisi', 'Translate this sentence')}</button><p class="small muted rd-tr" hidden>${b}</p>` : ''}<div class="rd-panel" id="rp${k}" hidden></div></div>`)}</div>
      <button class="btn sm rd-back" id="rdBack" hidden>${icon('up')}${L('Okunan satıra dön', 'Back to the line being read')}</button>
      <p class="tiny muted" style="max-width:760px">${L('Bir kelimeye dokun ya da bir ifade seç: Kopyala, Açıkla, Çevir, Dinle, Karta ekle, Sor. Seçmek hiçbir yere bağlanmaz; yalnızca bastığın düğme çalışır.', 'Tap a word or select a phrase: Copy, Explain, Translate, Listen, Add card, Ask. Selecting connects nowhere; only the button you press does.')}</p>
      <h3>${L('Anlama soruları', 'Comprehension')}</h3><div id="qs"></div>`);
    // The text is shown once (in the reader); the player only plays it and highlights the current line.
    pl = player($('#pl', el), r.paras.map(([text, tr]) => ({ text, tr })), lang, { region: prof.region, title: r.t, external: true, onSeg: (k, playing) => mark(k, playing) });
    $$('[data-m]', el).forEach((b) => (b.onclick = () => { mode = b.dataset.m; try { sessionStorage.setItem('vread', mode); } catch {} draw(); }));
    $$('[data-tr]', el).forEach((b) => (b.onclick = () => { const p = b.nextElementSibling; p.hidden = !p.hidden; b.setAttribute('aria-expanded', String(!p.hidden)); }));
    // Tapping a word selects it (the selection toolbar then offers the actions); no lookup happens yet.
    $('#reader', el).addEventListener('click', (e) => {
      const w = e.target.closest('.tw'); if (!w) return;
      const s = getSelection(); if (s && String(s).trim().length > 1 && !s.isCollapsed) return; // keep a phrase selection
      const rg = document.createRange(); const tn = w.firstChild; const txt = tn.textContent; const a = txt.search(/\p{L}/u), z = txt.length - txt.split('').reverse().join('').search(/\p{L}/u);
      rg.setStart(tn, Math.max(0, a)); rg.setEnd(tn, z); s.removeAllRanges(); s.addRange(rg);
      import('../ai/assist.js').then((m) => m.refreshSelection());
    });
    $('#reader', el).addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.closest('.tw')) { e.preventDefault(); e.target.click(); } });
    $('#rdBack', el).onclick = () => { $('#para' + cur, el)?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
    import('./la.js').then(({ quiz }) => quiz($('#qs', el), r.qs, lang, { cat: 'vocab', item: 'read:' + r.id }));
  };
  // Highlight the line being read; never scroll the page under the reader. If the line is out of view,
  // offer “Okunan satıra dön”.
  const inView = (n) => { const b = n.getBoundingClientRect(); return b.bottom > 60 && b.top < innerHeight - 80; };
  const mark = (k, playing) => {
    cur = k;
    $$('.la-para', el).forEach((n) => n.classList.toggle('reading', playing && Number(n.dataset.k) === k));
    const n = $('#para' + k, el); const btn = $('#rdBack', el);
    if (btn) btn.hidden = !playing || !n || inView(n);
  };
  const onScroll = () => { const n = $('#para' + cur, el), btn = $('#rdBack', el); if (btn && n && !btn.dataset.off) btn.hidden = !n.classList.contains('reading') || inView(n); };
  addEventListener('scroll', onScroll, { passive: true });
  // Selection actions, handled here in context (no remote call unless the learner asks for one).
  const paraOf = (range) => { const n = range?.startContainer; const e = n && (n.nodeType === 1 ? n : n.parentElement); return e?.closest?.('.la-para'); };
  const clean = (t) => String(t).replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').replace(/\s+/g, ' ').trim();
  const nkey = (t) => clean(t).normalize('NFC').toLocaleLowerCase(lang);
  const meaningOf = (phrase) => {
    const k = nkey(phrase);
    const v = P.vocab.find((x) => nkey(x.l) === k || nkey(x.f) === k); if (v) return { text: v.tr, src: L('Akademi kelime listesi', 'Academy word list') };
    const id = (P.idioms || []).find((x) => nkey(x[0]) === k); if (id) return { text: id[1], src: L('Deyimler ve Kalıplar', 'Idioms & Expressions') };
    for (const q of r.qs) { const m = q.q.match(/["“](.+?)["”]/); if (m && nkey(m[1]) === k && q.a) return { text: q.a, src: L('Bu metnin anlama sorusu (editoryal)', 'This text’s comprehension question (editorial)') }; }
    return null;
  };
  const cardsFor = async (phrase) => { const k = nkey(phrase); return (await db.all('cards')).filter((c) => c.lang === lang && (c.extra?.phrase === k || nkey(c.front) === k)); };
  const DIR = { rec: L('tanıma: ifade → anlam', 'recognition: phrase → meaning'), prod: L('üretim: anlam → ifade', 'production: meaning → phrase') };
  const openPanel = async (act, text, range) => {
    const para = paraOf(range); if (!para) return false;
    const k = Number(para.dataset.k), [sent, tr] = r.paras[k], phrase = clean(text);
    if (!phrase) return false;
    $$('.rd-panel', el).forEach((x) => { x.hidden = true; x.innerHTML = ''; });
    const box = $('#rp' + k, el); box.hidden = false;
    const m = meaningOf(phrase), existing = await cardsFor(phrase), ready = await aiReady();
    laCtx({ text: sent, passage: phrase, word: phrase.includes(' ') ? undefined : phrase, title: r.t });
    const bold = (t) => { const i = t.toLocaleLowerCase(lang).indexOf(phrase.toLocaleLowerCase(lang)); return i < 0 ? t : html`${t.slice(0, i)}<mark>${t.slice(i, i + phrase.length)}</mark>${t.slice(i + phrase.length)}`; };
    const head = html`<div class="row between" style="align-items:center;gap:8px"><b lang="${lang}" class="rd-phrase">${phrase}</b><span class="row" style="gap:4px"><button class="icon-btn sm" data-p="say" aria-label="${L('Dinle', 'Listen')}">${icon('speaker')}</button><button class="icon-btn sm" data-p="close" aria-label="${L('Kapat', 'Close')}">${icon('x')}</button></span></div>`;
    const ctxHtml = html`<div class="rd-ctx"><div class="eyebrow">${L('Bağlamda', 'In context')}</div><p lang="${lang}" class="serif small">${bold(sent)}</p><p class="small muted">${tr}</p></div>`;
    const meaning = m ? html`<p class="small"><b>${L('Anlamı', 'Meaning')}:</b> ${m.text} <span class="tiny muted">· ${m.src}</span></p>` : html`<p class="small muted">${L('Yerel listelerde bu ifade için ayrı bir anlam kaydı yok; yukarıdaki cümle çevirisi bağlamı veriyor.', 'No separate local entry for this phrase; the sentence translation above gives the context.')}</p>`;
    const existingHtml = existing.length ? html`<div class="notice ok small" style="margin:8px 0">${icon('ok')}<div class="grow">${L('Bu ifade için kartın var', 'You already have a card for this phrase')}: ${existing.map((c) => html`<a class="chip" href="#/review/card/${c.id}">${icon('layers')}${L('Kartı aç', 'Open card')} · ${c.back.split('\n')[0].slice(0, 40)}${c.extra?.dir ? ' · ' + (c.extra.dir === 'prod' ? L('üretim', 'production') : L('tanıma', 'recognition')) : ''}</a>`)}</div></div>` : '';
    let body;
    if (act === 'card') body = html`${ctxHtml}${existingHtml}<form class="stack" id="rdCard" style="gap:8px;margin-top:8px"><label class="field"><span>${L('Ön yüz', 'Front')}</span><input class="input" id="rcF" lang="${lang}" value="${phrase}"></label>
        <label class="field"><span>${L('Anlam (bu bağlamdaki)', 'Meaning (in this context)')}</span><input class="input" id="rcB" value="${m ? m.text : ''}" placeholder="${L('Bu cümledeki anlamını yaz', 'Write what it means in this sentence')}"></label>
        <div class="seg" role="radiogroup" aria-label="${L('Yön', 'Direction')}"><button type="button" data-dir="rec" class="on" role="radio" aria-checked="true">${DIR.rec}</button><button type="button" data-dir="prod" role="radio" aria-checked="false">${DIR.prod}</button></div>
        <p class="tiny muted">${L('Örnek cümle ve çevirisi karta eklenir. Anlamı ya da yönü farklı kartlar birleştirilmez.', 'The example sentence and its translation are added. Cards with a different meaning or direction are never merged.')}</p>
        <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn primary sm">${icon('plus')}${existing.length ? L('Farklı anlam/yönle ekle', 'Add with another meaning/direction') : L('Karta ekle', 'Add card')}</button><button type="button" class="btn ghost sm" data-p="close">${L('Vazgeç', 'Cancel')}</button></div></form>`;
    else body = html`${ctxHtml}${meaning}${existingHtml}<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px">${existing.length ? '' : html`<button class="btn sm" data-p="card">${icon('plus')}${L('Karta ekle', 'Add card')}</button>`}
        ${phrase.includes(' ') ? '' : html`${m ? '' : html`<button class="btn sm" data-p="wikt">${icon('book')}${L('Tanımı getir (Wiktionary)', 'Fetch the definition (Wiktionary)')}</button>`}<a class="btn ghost sm" href="#/la/${lang}/dict/${encodeURIComponent(phrase.toLocaleLowerCase(lang))}">${icon('book')}${L('Sözlükte aç', 'Open in dictionary')}</a>`}
        ${ready ? html`<button class="btn ghost sm" data-p="ai">${icon('spark')}${act === 'translate' ? L('AI ile çevir', 'Translate with AI') : L('AI ile açıkla', 'Explain with AI')}</button>` : ''}</div>`;
    box.innerHTML = String(html`${head}${body}<div id="rdAfter${k}"></div>`);
    const after = (card, dup) => {
      $('#rdAfter' + k, box).innerHTML = String(html`<div class="notice ${dup ? 'info' : 'ok'} small" style="margin-top:8px">${icon(dup ? 'info' : 'ok')}<div class="grow">${dup ? L('Bu kart zaten var.', 'This card already exists.') : L('Kart eklendi.', 'Card added.')} <a href="#/review/card/${card.id}">${L('Kartı aç', 'Open card')}</a></div></div>
        <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px"><button class="btn sm" data-p="line">${icon('up')}${L('Satıra dön', 'Back to the line')}</button><button class="btn sm primary" data-p="own">${icon('edit')}${L('Kendi cümlende kullan', 'Use it in your own sentence')}</button></div><div id="rdOwn${k}"></div>`);
    };
    box.onclick = async (e) => {
      const b = e.target.closest('[data-p],[data-dir]'); if (!b) return;
      if (b.dataset.dir) { $$('[data-dir]', box).forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); }); return; }
      const a = b.dataset.p;
      if (a === 'close') { box.hidden = true; box.innerHTML = ''; return; }
      if (a === 'say') return sayOnce(phrase, lang, { region: prof.region });
      if (a === 'wikt') {
        b.disabled = true; const host = document.createElement('div'); host.className = 'small'; host.innerHTML = String(spinner()); b.after(host);
        const word = phrase.replace(/^(l|d|j|qu|n|s|c|m|t)['’]/i, '').toLocaleLowerCase(lang);
        const e = await lookup(word, lang).catch(() => null); const sm = summarize(e);
        host.innerHTML = sm?.defs?.length ? String(html`<p class="small" style="margin:6px 0">${sm.defs[0].def} <span class="tiny muted">· Wiktionary${e.fromCache ? ' · ' + L('cihazdaki kayıt', 'saved copy') : ''}</span></p>`) : String(html`<p class="small muted">${e?.networkFail || e?.offline ? L('Wiktionary’ye ulaşılamadı.', 'Could not reach Wiktionary.') : L('Tanım bulunamadı (çekimli biçim olabilir).', 'No definition found (may be an inflected form).')}</p>`);
        return;
      }
      if (a === 'card') return openPanel('card', text, range);
      if (a === 'line') { para.scrollIntoView({ block: 'center' }); para.classList.add('flash-line'); setTimeout(() => para.classList.remove('flash-line'), 1400); return; }
      if (a === 'ai') { globalThis.verbumAsk?.(act === 'translate' ? `Translate "${phrase}" as used in this sentence into Turkish and say whether it is literal or idiomatic: ${sent}` : `Explain "${phrase}" as used in this sentence (meaning here, register, one more natural example): ${sent}`, { mode: 'tutor' }); return; }
      if (a === 'own') {
        const host = $('#rdOwn' + k, box);
        host.innerHTML = String(html`<div class="stack" style="gap:6px;margin-top:8px"><label class="field"><span>${L('“' + phrase + '” ile kendi cümleni yaz', 'Write your own sentence with “' + phrase + '”')}</span><textarea class="input" id="rdOwnT" rows="2" lang="${lang}"></textarea></label><div class="row" style="gap:6px"><button class="btn primary sm" id="rdOwnS">${L('Kaydet', 'Save')}</button>${ready ? html`<button class="btn ghost sm" id="rdOwnA">${icon('spark')}${L('AI kontrol etsin', 'Let the AI check')}</button>` : ''}</div><div id="rdOwnFb" class="small"></div></div>`);
        $('#rdOwnT', host).focus();
        $('#rdOwnS', host).onclick = async () => {
          const t = $('#rdOwnT', host).value.trim(); if (!t) return;
          const used = t.toLocaleLowerCase(lang).includes(phrase.toLocaleLowerCase(lang));
          await db.put('sessions', { id: uid('prod'), kind: 'production', lang, phrase, source: 'reading:' + r.id, text: t, at: new Date().toISOString() });
          $('#rdOwnFb', host).innerHTML = String(html`<span class="${used ? 'ok-t' : 'warn-t'}">${icon(used ? 'ok' : 'warn')} ${used ? L('Kaydedildi. İfadeyi kullandın.', 'Saved. You used the phrase.') : L('Kaydedildi; ama cümlede “' + phrase + '” geçmiyor.', 'Saved — but “' + phrase + '” does not appear in it.')}</span>`);
        };
        $('#rdOwnA', host)?.addEventListener('click', () => { const t = $('#rdOwnT', host).value.trim(); if (t) globalThis.verbumAsk?.(`Check my sentence using "${phrase}" (${langEn(lang)}). Is the phrase used correctly and naturally? Give the corrected sentence if needed and one-sentence reason. My sentence: ${t}`, { mode: 'tutor' }); });
        return;
      }
    };
    const f = $('#rdCard', box);
    if (f) f.onsubmit = async (e) => {
      e.preventDefault();
      const front = $('#rcF', box).value.trim(), back = $('#rcB', box).value.trim(), dir = $('[data-dir].on', box)?.dataset.dir || 'rec';
      if (!front || !back) { (front ? $('#rcB', box) : $('#rcF', box)).focus(); toast(L('Ön yüz ve anlam gerekli.', 'Front and meaning are required.'), 'warn'); return; }
      // Card identity = language + item + meaning + direction.
      const ref = `la:${lang}:ph:${nkey(front)}#${nkey(back).slice(0, 60)}>${dir}`;
      const before = (await db.all('cards')).find((c) => c.ref === ref);
      const card = await toDeck({ lang, sub: 'expr', kind: 'sentence', front: dir === 'prod' ? back : front, back: dir === 'prod' ? front : back, ref, extra: { phrase: nkey(front), dir, example: sent, exTr: tr, src: m ? 'editorial' : 'user', source: 'reading:' + r.id } , quiet: true });
      after(card, !!before);
    };
    if (act === 'card') $('#rcB', box)[m ? 'select' : 'focus']();
    box.scrollIntoView({ block: 'nearest' });
    return true;
  };
  const onSel = (e) => {
    if (!el.isConnected) { document.removeEventListener('verbum:sel-action', onSel); removeEventListener('scroll', onScroll); return; }
    const { act, text, range } = e.detail;
    if (!['explain', 'translate', 'card'].includes(act) || !paraOf(range) || !el.contains(paraOf(range))) return;
    e.preventDefault(); openPanel(act, text, range);
  };
  document.addEventListener('verbum:sel-action', onSel);
  addEventListener('hashchange', () => { document.removeEventListener('verbum:sel-action', onSel); removeEventListener('scroll', onScroll); }, { once: true });
  draw();
}
export { norm };
