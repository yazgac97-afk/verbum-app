import { html, raw, $, uid } from '../core/util.js';
import { L, state, toast, setContext } from '../core/state.js';
import { mountStudio } from '../ui/studio.js';
import { icon, srcBadge } from '../ui/components.js';
import { ELOQUENCE_DRILLS, SPEAKING_TOPICS } from '../data/curriculum.js';
import { runAI } from './shared.js';
import { db } from '../core/db.js';
import { tokenize } from '../core/turkish.js';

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
      <a class="card hover" href="#/eloquence/challenge"><div class="eyebrow">${L('Günlük', 'Daily')}</div><h3 style="margin-top:6px">${L('Günün belagat görevi', 'Daily eloquence challenge')}</h3><p class="small ink2">${L('60 saniyelik doğaçlama konuşma + geri bildirim.', 'A 60-second improvised talk + feedback.')}</p></a>
      <a class="card hover" href="#/eloquence/replace"><div class="eyebrow">${L('Araç', 'Tool')}</div><h3 style="margin-top:6px">${L('Bağlamsal kelime değiştirme', 'Contextual word replacement')}</h3><p class="small ink2">${L('Metnindeki muğlak ifadeleri bul; daha kesinlerini öner.', 'Find vague wording and get more precise options.')}</p></a>
    </div>
    <div class="section-title"><h2>${L('Alıştırmalar', 'Drills')}</h2></div>
    <div class="grid gauto">${ELOQUENCE_DRILLS.map((d) => html`<a class="card hover" href="#/eloquence/drill/${d.id}"><p class="serif" style="font-size:var(--t-md);margin:0">${L(d.tr, d.en)}</p><div class="row" style="margin-top:10px">${d.timed ? html`<span class="chip">${icon('mic')} ${d.timed}s</span>` : html`<span class="chip">${icon('quill')} ${L('yazılı', 'written')}</span>`}</div></a>`)}</div>`);
  mountStudio($('#studio', el), { id: 'eloquence', title: L('Belagat Stüdyosu', 'Eloquence Studio') });
}

function challenge(el, drill) {
  const lang = state.settings.lang;
  const topics = SPEAKING_TOPICS[lang];
  const topic = topics[Math.floor(Date.now() / 86400000) % topics.length];
  const seconds = drill?.timed || 60;
  const SR = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
  const written = drill && !drill.timed;
  el.innerHTML = String(html`<a class="btn ghost small" href="#/eloquence">${icon('back')}${L('Stüdyo', 'Studio')}</a>
    <div class="hero"><div class="caps">${drill ? L('Alıştırma', 'Drill') : L('Günün görevi', 'Today’s challenge')}</div><h1 style="font-size:1.7rem">${drill ? L(drill.tr, drill.en) : L('Bu konuda 60 saniye konuş', 'Speak for 60 seconds on this topic')}</h1></div>
    <div class="card"><label class="field"><span>${drill?.needs === 'text' ? L('Üzerinde çalışılacak metin', 'Text to work on') : L('Konu', 'Topic')}</span><input class="input" id="topic" value="${drill?.needs === 'text' ? '' : topic}"></label>
      <div class="row">${!written ? html`<button class="btn primary" id="rec">${icon('mic')}${L('Konuşmaya başla', 'Start speaking')}</button><span id="timer" class="serif" style="font-size:1.6rem">${seconds}s</span><span id="recState" class="small muted"></span>` : ''}</div>
      ${!written && !SR ? html`<div class="notice warn" style="margin-top:10px">${L('Bu cihazda konuşma tanıma yok (Android WebView’de genelde desteklenmez). Konuşmanı aşağıya yazabilir ya da telefonunun klavye dikte özelliğini kullanabilirsin; zamanlayıcı yine çalışır.', 'Speech recognition is not available here (usually unsupported in Android WebView). Type your answer below or use your keyboard’s dictation; the timer still works.')}</div>` : ''}
      <label class="field" style="margin-top:12px"><span>${written ? L('Cevabın', 'Your answer') : L('Metin dökümü (düzenleyebilirsin)', 'Transcript (editable)')}</span><textarea class="input" id="tx" style="min-height:140px"></textarea></label>
      <button class="btn primary" id="fb">${L('Geri bildirim al', 'Get feedback')}</button></div>
    <div class="grid g2" style="margin-top:14px"><div class="card" id="stats"><div class="caps">${L('Ölçümler', 'Measurements')}</div><p class="small muted" style="margin-top:6px">${L('Kelime sayısı, dakikadaki kelime, dolgu kelimeleri ve tekrarlar burada görünecek. Bunlar metin dökümünden hesaplanır; ses tonu analizi yapılmaz.', 'Word count, words per minute, fillers and repetitions appear here, computed from the transcript; no acoustic analysis is performed.')}</p></div>
    <div class="card" id="ai"><div class="caps">${L('AI geri bildirimi', 'AI feedback')}</div></div></div>`);
  let started = 0, elapsed = 0, rec = null, tick = null;
  const stop = () => { clearInterval(tick); if (rec) try { rec.stop(); } catch {} rec = null; elapsed = (Date.now() - started) / 1000; $('#rec', el).innerHTML = String(html`${icon('mic')}${L('Yeniden başla', 'Restart')}`); $('#recState', el).textContent = ''; };
  $('#rec', el)?.addEventListener('click', () => {
    if (rec || tick && started && elapsed === 0) { stop(); return; }
    started = Date.now(); elapsed = 0;
    $('#rec', el).innerHTML = String(html`${icon('stop')}${L('Bitir', 'Stop')}`);
    tick = setInterval(() => { const left = Math.max(0, seconds - Math.round((Date.now() - started) / 1000)); $('#timer', el).textContent = left + 's'; if (!left) stop(); }, 250);
    if (SR) {
      rec = new SR(); rec.lang = lang === 'tr' ? 'tr-TR' : 'en-GB'; rec.continuous = true; rec.interimResults = true;
      let finalText = '';
      rec.onresult = (e) => { let interim = ''; for (let i = e.resultIndex; i < e.results.length; i++) { if (e.results[i].isFinal) finalText += e.results[i][0].transcript + ' '; else interim += e.results[i][0].transcript; } $('#tx', el).value = (finalText + interim).trim(); };
      rec.onerror = (e) => { $('#recState', el).textContent = L('Mikrofon hatası: ', 'Microphone error: ') + e.error; };
      rec.start(); $('#recState', el).innerHTML = '<span class="rec-dot"></span>';
    }
  });
  $('#fb', el).onclick = async () => {
    const t = $('#tx', el).value.trim(); if (!t) return;
    const secs = elapsed || (started ? (Date.now() - started) / 1000 : 0);
    const st = speechStats(t, written ? 0 : secs, lang);
    $('#stats', el).innerHTML = String(html`<div class="caps">${L('Ölçümler', 'Measurements')}</div><div class="grid g2" style="margin-top:10px">
      <div class="stat"><div class="v">${st.words}</div><div class="l">${L('kelime', 'words')}</div></div>
      <div class="stat"><div class="v">${st.wpm ?? '—'}</div><div class="l">${L('kelime/dakika', 'words/min')}</div></div>
      <div class="stat"><div class="v">${st.fillerTotal}</div><div class="l">${L('dolgu kelimesi', 'filler words')}</div></div>
      <div class="stat"><div class="v">${st.avgSentence}</div><div class="l">${L('ort. cümle uzunluğu', 'avg sentence length')}</div></div></div>
      ${st.fillerTotal ? html`<div class="row" style="margin-top:10px">${Object.entries(st.fillers).map(([f, n]) => html`<span class="chip">${f} ×${n}</span>`)}</div>` : ''}
      ${st.repeated.length ? html`<div class="small muted" style="margin-top:10px">${L('Sık tekrar:', 'Frequent repetition:')} ${st.repeated.map(([w, n]) => `${w} ×${n}`).join(', ')}</div>` : ''}`);
    const task = drill ? L(drill.tr, drill.en) : 'Improvised 60-second talk';
    const text = await runAI($('#ai', el), { system: 'You are VERBUM\'s Speech Coach. Evaluate CONTENT separately from DELIVERY. You only have a transcript and the measured numbers — never claim to hear tone, pitch or emotion, and never infer personality.', prompt: `Task: ${task}\nTopic/text: ${$('#topic', el).value}\nTranscript: "${t}"\nMeasured: ${JSON.stringify(st)}\n\nGive scores 1–5 with one-line reasons for: clarity, coherence, structure, vocabulary, concision, persuasiveness, register/contextual suitability. Then: the 3 highest-impact improvements, a rewritten model version (label it your own), and one follow-up drill.` });
    if (text) await db.put('sessions', { id: uid('ses'), kind: 'speaking', at: new Date().toISOString(), task, transcript: t, stats: st, feedback: text });
  };
}

function replacer(el) {
  el.innerHTML = String(html`<a class="btn ghost small" href="#/eloquence">${icon('back')}${L('Stüdyo', 'Studio')}</a>
    <div class="hero"><h1>${L('Bağlamsal kelime değiştirme', 'Contextual word replacement')}</h1></div>
    <div class="card"><textarea class="input" id="t" style="min-height:160px" placeholder="${L('Bir e-posta, paragraf ya da konuşma metni yapıştır…', 'Paste an email, paragraph or speech…')}"></textarea><button class="btn primary" id="go" style="margin-top:10px">${L('İncele', 'Review')}</button></div>
    <div class="card" id="o" style="margin-top:12px;display:none"></div>`);
  $('#go', el).onclick = () => { const v = $('#t', el).value.trim(); if (!v) return; const o = $('#o', el); o.style.display = ''; runAI(o, { system: 'You are VERBUM\'s Literary Editor. Precision over ornament: never replace a plain word with a rarer one unless it is genuinely more exact. Keep the writer\'s voice.', prompt: `Identify imprecise, vague, repetitive or clichéd wording in this text. Present a table-like list: original → suggested alternative(s) → why it is more precise. Then show the revised text. Do not change meaning.\n\n${v}` }); };
}
