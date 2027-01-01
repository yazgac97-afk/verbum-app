import { html, $, uid, todayKey, shuffle } from '../core/util.js';
import { L, toast, setContext } from '../core/state.js';
import { icon } from '../ui/components.js';
import { db } from '../core/db.js';
import { listenOnce, voiceInputSupport, speakText, canSpeak } from '../core/speech.js';
import { talkStats } from '../core/talkstats.js';
import { TABU, QUICK_QS, TEKERLEME, SHADOW, READ_PASSAGES, SUMMARY_PROMPTS } from '../data/konusma.js';
import { SPEAKING_TOPICS } from '../data/curriculum.js';
import { recorderUI } from './speak.js';
import { ZARIF } from '../data/zarif.js';

// v1.0 — AKICILIK EGZERSİZLERİ: short, measurable speaking drills that work without AI.
// Scores come from counting the recognised text (fillers, words, forbidden words, word match, pace).
const norm = (s) => String(s || '').toLocaleLowerCase('tr-TR').replace(/[^\p{L}\d\s]/gu, ' ').replace(/\s+/g, ' ').trim();
// Word-level LCS ratio: how much of the target was said, in order.
export function matchRatio(said, target) {
  const a = norm(said).split(' ').filter(Boolean), b = norm(target).split(' ').filter(Boolean);
  if (!a.length || !b.length) return 0;
  const dp = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
  return dp[a.length][b.length] / b.length;
}

export const DRILLS = [
  { id: 'dolgusuz', icon: 'bolt', t: 'Dolgusuz konuş', d: '30 ya da 60 saniye, “yani, şey, işte, eee” olmadan. Hedef: sıfır dolgu.' },
  { id: 'ozet', icon: 'target', t: 'Tek cümlede söyle', d: 'Bir şeyi 20 saniyede, en fazla 25 kelimelik tek cümleyle anlat.' },
  { id: 'tabu', icon: 'scale', t: 'Basitçe anlat (tabu)', d: 'Bir kavramı, verilen dört kelimeyi kullanmadan anlat. Netlik ve kelime esnekliği.' },
  { id: 'hizli', icon: 'clock', t: 'Hızlı soru-cevap', d: 'Beş soru, her birine 20 saniye. Kısa, net, dolgusuz cevap.' },
  { id: 'golge', icon: 'speaker', t: 'Dinle ve tekrarla (gölgeleme)', d: 'İyi kurulmuş bir cümleyi dinle, aynı ritimle tekrar et. Ne kadarını doğru söylediğin ölçülür.' },
  { id: 'oku', icon: 'book', t: 'Sesli oku, hızını ayarla', d: 'Bir paragrafı sesli oku. Hedef: dakikada 110–150 kelime ve eksiksiz okuma.' },
  { id: 'tekerleme', icon: 'repeat', t: 'Tekerleme', d: 'Diksiyon ısınması: tekerlemeyi hızlı ve doğru söyle.' },
  { id: 'kelime', icon: 'cap', t: 'Kelimeyle konuş', d: 'Kartlarındaki (ya da Zarif Türkçe’deki) üç kelimeyi 60 saniyelik konuşmada doğal biçimde kullan. Öğrendiğin kelime konuşmana geçsin.' },
];

export async function render(el, params) {
  const d = params[0];
  if (d === 'dolgusuz') return dolgusuz(el, Number(params[1]) || 60);
  if (d === 'ozet') return ozet(el);
  if (d === 'tabu') return tabu(el);
  if (d === 'hizli') return hizli(el);
  if (d === 'golge') return repeatDrill(el, 'golge');
  if (d === 'tekerleme') return repeatDrill(el, 'tekerleme');
  if (d === 'oku') return oku(el);
  if (d === 'kelime') return kelime(el, params[1] ? decodeURIComponent(params[1]) : '');
  return home(el);
}

async function home(el) {
  setContext({ label: L('Akıcılık Egzersizleri', 'Fluency Drills') });
  const ses = (await db.byIndex('sessions', 'kind', 'akici')).sort((a, b) => b.at.localeCompare(a.at));
  const last = (id) => ses.find((s) => s.drill === id);
  el.innerHTML = String(html`<div class="hero"><div class="eyebrow">${L('Konuş', 'Speak')}</div><h1>${L('Akıcılık Egzersizleri', 'Fluency Drills')}</h1>
      <p class="lede">${L('Kısa, ölçülebilir, her gün yapılacak konuşma egzersizleri. Yapay zekâ gerekmez; sonuç söylediğin metinden sayılır.', 'Short, measurable daily drills. No AI needed; results are counted from what you said.')}</p></div>
    ${voiceInputSupport().ok ? '' : html`<div class="notice warn">${icon('micoff')}<div class="small">${L('Bu ortamda sesle yazıya çevirme yok; yazarak ya da klavyenin dikte tuşuyla çalışabilirsin.', 'No speech-to-text here; type or use keyboard dictation.')}</div></div>`}
    <div class="grid gauto" style="margin-top:var(--s-3)">${DRILLS.map((x) => { const l = last(x.id); return html`<a class="card hover ik-drill" href="#/akici/${x.id}" data-drill="${x.id}"><span class="hc-ic">${icon(x.icon)}</span><h3>${x.t}</h3><p class="small ink2">${x.d}</p>${l ? html`<div class="tiny muted">${L('Son', 'Last')}: ${l.score}${l.max ? '/' + l.max : ''} · ${new Date(l.at).toLocaleDateString('tr-TR')}</div>` : ''}</a>`; })}</div>`);
}

const back = () => html`<a class="btn ghost small" href="#/akici">${icon('back')}${L('Egzersizler', 'Drills')}</a>`;
const save = (drill, title, score, max, extra = {}) => db.put('sessions', { id: uid('ses'), kind: 'akici', drill, at: new Date().toISOString(), day: todayKey(), title, score, max, ...extra });
const head = (caps, title, lede = '') => html`${back()}<div class="hero" style="margin-top:var(--s-3)"><div class="caps">${caps}</div><h1 style="font-size:1.5rem">${title}</h1>${lede ? html`<p class="lede">${lede}</p>` : ''}</div>`;

function dolgusuz(el, secs) {
  globalThis.verbumCrumb?.(L('Dolgusuz konuş', 'No fillers'));
  const topic = shuffle(SPEAKING_TOPICS.tr.slice())[0];
  el.innerHTML = String(html`${head(L('Dolgusuz konuş', 'No fillers'), `“${topic}”`, L('Bu konuda konuş. Duraksaman gerekirse sus; “yani, şey, işte, eee” deme.', 'Speak on this. If you need to pause, stay silent.'))}
    <div class="card"><div class="seg" role="radiogroup" aria-label="${L('Süre', 'Duration')}">${[30, 60].map((d) => html`<a role="radio" class="${d === secs ? 'on' : ''}" aria-checked="${d === secs}" href="#/akici/dolgusuz/${d}">${d} sn</a>`)}</div><div id="rec" style="margin-top:12px"></div><div id="out" style="margin-top:10px"></div></div>`);
  recorderUI($('#rec', el), { seconds: secs, label: L('Söylediklerin', 'What you said'), onDone: async (t, s) => {
    const st = talkStats(t, s);
    $('#out', el).innerHTML = String(html`<div class="notice ${st.fillerTotal ? 'warn' : 'ok'}">${icon(st.fillerTotal ? 'warn' : 'ok')}<div class="small"><b>${st.fillerTotal} ${L('dolgu', 'fillers')}</b>${st.fillerTotal ? ' — ' + Object.entries(st.fillers).map(([w, c]) => `${w} ×${c}`).join(', ') : ' — ' + L('harika, hiç yok.', 'none — great.')} · ${st.words} ${L('kelime', 'words')}${st.wpm ? ' · ' + st.wpm + ' ' + L('kelime/dk', 'wpm') : ''}</div></div>
      <div class="btn-row" style="margin-top:8px"><button class="btn primary" id="again">${icon('repeat')}${L('Yeni konu', 'New topic')}</button><a class="btn" href="#/speak/free/${encodeURIComponent(topic)}">${L('Bu konuyu koçla çalış', 'Work on it with the coach')}</a></div>`);
    $('#again', el).onclick = () => dolgusuz(el, secs);
    await save('dolgusuz', L('Dolgusuz konuş', 'No fillers'), st.fillerTotal, null, { transcript: t, stats: st, topic });
  } });
}

function ozet(el) {
  globalThis.verbumCrumb?.(L('Tek cümlede söyle', 'One sentence'));
  const p = shuffle(SUMMARY_PROMPTS.slice())[0];
  el.innerHTML = String(html`${head(L('Tek cümlede söyle', 'One sentence'), L(`${p} tek cümlede anlat.`, `Say ${p} in one sentence.`), L('En fazla 25 kelime. Önce ne söyleyeceğini iki saniye düşün, sonra tek nefeste söyle.', 'At most 25 words.'))}
    <div class="card"><div id="rec"></div><div id="out" style="margin-top:10px"></div></div>`);
  recorderUI($('#rec', el), { seconds: 20, label: L('Cümlen', 'Your sentence'), onDone: async (t) => {
    const st = talkStats(t); const okk = st.words <= 25 && st.fillerTotal === 0;
    $('#out', el).innerHTML = String(html`<div class="notice ${okk ? 'ok' : 'warn'}">${icon(okk ? 'ok' : 'warn')}<div class="small"><b>${st.words} ${L('kelime', 'words')}</b> ${st.words <= 25 ? L('— sınırın içinde.', '— within the limit.') : L('— uzun; özü bul ve kısalt.', '— too long.')} ${st.fillerTotal ? L(`${st.fillerTotal} dolgu var.`, `${st.fillerTotal} fillers.`) : ''}</div></div>
      <div class="btn-row" style="margin-top:8px"><button class="btn primary" id="again">${icon('repeat')}${L('Yeni konu', 'New prompt')}</button></div>`);
    $('#again', el).onclick = () => ozet(el);
    await save('ozet', L('Tek cümlede söyle', 'One sentence'), st.words, 25, { transcript: t, ok: okk });
  } });
}

function tabu(el) {
  globalThis.verbumCrumb?.(L('Basitçe anlat', 'Explain simply'));
  const c = shuffle(TABU.slice())[0];
  el.innerHTML = String(html`${head(L('Basitçe anlat (tabu)', 'Explain simply (taboo)'), c.k, L('Bu kavramı 45 saniyede anlat. Aşağıdaki kelimeleri ve kavramın kendisini kullanma.', 'Explain in 45 seconds without these words or the concept itself.'))}
    <div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:var(--s-3)">${[c.k, ...c.yasak].map((w) => html`<span class="chip dg-ban">${icon('x')} ${w}</span>`)}</div>
    <div class="card"><div id="rec"></div><div id="out" style="margin-top:10px"></div></div>`);
  recorderUI($('#rec', el), { seconds: 45, label: L('Anlatımın', 'Your explanation'), onDone: async (t) => {
    const words = norm(t).split(' ');
    const roots = [c.k, ...c.yasak].map((w) => norm(w).split(' ')[0].slice(0, Math.max(4, Math.min(6, norm(w).length))));
    const hits = [...new Set(words.filter((w) => roots.some((r) => w.startsWith(r))))];
    const st = talkStats(t);
    $('#out', el).innerHTML = String(html`<div class="notice ${hits.length ? 'warn' : 'ok'}">${icon(hits.length ? 'warn' : 'ok')}<div class="small">${hits.length ? html`<b>${hits.length} ${L('yasaklı kelime', 'banned words')}:</b> ${hits.join(', ')}` : html`<b>${L('Temiz!', 'Clean!')}</b> ${L('Yasaklı kelime kullanmadın.', 'No banned words.')}`} · ${st.words} ${L('kelime', 'words')} · ${st.fillerTotal} ${L('dolgu', 'fillers')}</div></div>
      <div class="btn-row" style="margin-top:8px"><button class="btn primary" id="again">${icon('repeat')}${L('Yeni kavram', 'New concept')}</button></div>`);
    $('#again', el).onclick = () => tabu(el);
    await save('tabu', L('Basitçe anlat', 'Explain simply') + ': ' + c.k, hits.length, null, { transcript: t, hits });
  } });
}

function hizli(el) {
  globalThis.verbumCrumb?.(L('Hızlı soru-cevap', 'Rapid Q&A'));
  const qs = shuffle(QUICK_QS.slice()).slice(0, 5); let i = 0; const res = [];
  const draw = () => {
    el.innerHTML = String(html`${head(L('Hızlı soru-cevap', 'Rapid Q&A') + ` · ${i + 1}/${qs.length}`, qs[i], L('20 saniye. Kısa ve net cevap ver; ilk cümlede cevabı söyle.', '20 seconds. Answer first.'))}
      ${canSpeak() ? html`<button class="btn sm ghost" id="hear" style="margin-bottom:10px">${icon('speaker')}${L('Soruyu dinle', 'Hear the question')}</button>` : ''}
      <div class="card"><div id="rec"></div><div id="out" style="margin-top:10px"></div></div>`);
    $('#hear', el)?.addEventListener('click', () => speakText(qs[i], 'tr'));
    recorderUI($('#rec', el), { seconds: 20, label: L('Cevabın', 'Your answer'), onDone: (t, s) => {
      const st = talkStats(t, s); res.push({ q: qs[i], t, fillers: st.fillerTotal, words: st.words });
      $('#out', el).innerHTML = String(html`<p class="small">${st.words} ${L('kelime', 'words')} · <b>${st.fillerTotal}</b> ${L('dolgu', 'fillers')} · ${st.hedgeTotal} ${L('çekingen ifade', 'hedges')}</p><div class="btn-row"><button class="btn primary" id="next">${i + 1 < qs.length ? L('Sıradaki soru', 'Next question') : L('Bitir', 'Finish')} ${icon('arrow')}</button></div>`);
      $('#next', el).onclick = async () => { if (++i < qs.length) return draw(); const tot = res.reduce((a, r) => a + r.fillers, 0); await save('hizli', L('Hızlı soru-cevap', 'Rapid Q&A'), tot, null, { items: res }); el.innerHTML = String(html`${head(L('Bitti', 'Done'), L(`5 soruda toplam ${tot} dolgu`, `${tot} fillers in 5 answers`))}<div class="btn-row"><button class="btn primary" id="again">${icon('repeat')}${L('Yeni tur', 'New round')}</button></div>`); $('#again', el).onclick = () => hizli(el); };
    } });
  };
  draw();
}

function repeatDrill(el, kind) {
  const isT = kind === 'tekerleme';
  globalThis.verbumCrumb?.(isT ? L('Tekerleme', 'Tongue twister') : L('Dinle ve tekrarla', 'Shadowing'));
  const set = shuffle((isT ? TEKERLEME : SHADOW).slice()).slice(0, 5); let i = 0; const res = [];
  const canMic = voiceInputSupport().ok;
  const draw = () => {
    const s = set[i];
    el.innerHTML = String(html`${head((isT ? L('Tekerleme', 'Tongue twister') : L('Dinle ve tekrarla', 'Shadowing')) + ` · ${i + 1}/${set.length}`, isT ? s : L('Dinle, sonra aynı ritimle tekrar et', 'Listen, then repeat with the same rhythm'))}
      <div class="card">${!isT ? html`<p class="serif sh-text" id="shText" style="font-size:var(--t-md)">${s}</p>` : ''}
        <div class="btn-row" style="flex-wrap:wrap">${canSpeak() ? html`<button class="btn" id="play">${icon('speaker')}${L('Dinle', 'Listen')}</button>` : ''}${!isT ? html`<button class="btn ghost" id="hide">${icon('eyeoff')}${L('Metni gizle', 'Hide text')}</button>` : ''}
          ${canMic ? html`<button class="btn primary" id="say">${icon('mic')}${L('Şimdi sen söyle', 'Now you say it')}</button>` : ''}</div>
        ${canMic ? '' : html`<textarea class="input" id="tIn" rows="2" data-no-draft style="margin-top:8px" placeholder="${L('Söylediğini yaz', 'Type what you said')}"></textarea><button class="btn primary" id="tGo" style="margin-top:6px">${L('Kontrol et', 'Check')}</button>`}
        <div id="out" style="margin-top:10px"></div></div>`);
    $('#play', el)?.addEventListener('click', () => speakText(s, 'tr', { rate: isT ? 1 : 0.95 }));
    $('#hide', el)?.addEventListener('click', () => $('#shText', el).classList.toggle('blur'));
    const check = (said) => {
      const r = Math.round(matchRatio(said, s) * 100); res.push({ s, said, r });
      $('#out', el).innerHTML = String(html`<div class="notice ${r >= 85 ? 'ok' : 'warn'}">${icon(r >= 85 ? 'ok' : 'warn')}<div class="small"><b>%${r}</b> ${L('doğru söylendi', 'matched')} · “${said}”</div></div><div class="btn-row" style="margin-top:8px"><button class="btn" id="retry">${icon('repeat')}${L('Tekrar dene', 'Try again')}</button><button class="btn primary" id="next">${i + 1 < set.length ? L('Sıradaki', 'Next') : L('Bitir', 'Finish')} ${icon('arrow')}</button></div>`);
      $('#retry', el).onclick = () => { res.pop(); draw(); };
      $('#next', el).onclick = async () => { if (++i < set.length) return draw(); const avg = Math.round(res.reduce((a, x) => a + x.r, 0) / res.length); await save(kind, isT ? L('Tekerleme', 'Tongue twister') : L('Dinle ve tekrarla', 'Shadowing'), avg, 100, { items: res }); el.innerHTML = String(html`${head(L('Bitti', 'Done'), `%${avg}`, L('ortalama doğruluk', 'average match'))}<div class="btn-row"><button class="btn primary" id="again">${icon('repeat')}${L('Yeni tur', 'New round')}</button></div>`); $('#again', el).onclick = () => repeatDrill(el, kind); };
    };
    $('#say', el)?.addEventListener('click', async (e) => { const b = e.currentTarget; b.disabled = true; b.classList.add('on'); const r = await listenOnce('tr', { timeoutMs: 20000 }); b.disabled = false; b.classList.remove('on'); if (r.ok) check(r.text); else if (r.reason !== 'cancel') toast(L('Ses algılanamadı.', 'No speech captured.'), 'warn'); });
    $('#tGo', el)?.addEventListener('click', () => { const v = $('#tIn', el).value.trim(); if (v) check(v); });
  };
  draw();
}

function oku(el) {
  globalThis.verbumCrumb?.(L('Sesli oku', 'Read aloud'));
  const p = shuffle(READ_PASSAGES.slice())[0];
  el.innerHTML = String(html`${head(L('Sesli oku, hızını ayarla', 'Read aloud, set your pace'), L('Bu paragrafı sesli oku', 'Read this paragraph aloud'), L('Virgülde kısa, noktada uzun dur. Hedef: dakikada 110–150 kelime.', 'Pause briefly at commas, longer at full stops. Target: 110–150 wpm.'))}
    <div class="card"><p class="serif" style="font-size:var(--t-md);line-height:1.8">${p}</p>${canSpeak() ? html`<button class="btn sm ghost" id="play">${icon('speaker')}${L('Örnek okuma', 'Model reading')}</button>` : ''}</div>
    <div class="card" style="margin-top:var(--s-3)"><div id="rec"></div><div id="out" style="margin-top:10px"></div></div>`);
  $('#play', el)?.addEventListener('click', () => speakText(p, 'tr', { rate: 0.95 }));
  recorderUI($('#rec', el), { seconds: 90, label: L('Okuduğun', 'What you read'), onDone: async (t, s) => {
    const st = talkStats(t, s); const r = Math.round(matchRatio(t, p) * 100); const wpm = st.wpm;
    const paceOk = wpm != null && wpm >= 110 && wpm <= 150;
    $('#out', el).innerHTML = String(html`<ul class="sp-obs"><li class="${r >= 85 ? 'ok' : 'warn'}">${icon(r >= 85 ? 'ok' : 'warn')}<span>${L(`Metnin %${r} kadarı doğru okundu.`, `${r}% of the text matched.`)}</span></li>
      <li class="${paceOk ? 'ok' : 'warn'}">${icon(paceOk ? 'ok' : 'warn')}<span>${wpm == null ? L('Hız hesaplanamadı (süre çok kısa).', 'Pace not computed.') : wpm > 150 ? L(`${wpm} kelime/dk — hızlı; noktalarda dur.`, `${wpm} wpm — fast.`) : wpm < 110 ? L(`${wpm} kelime/dk — yavaş; akışı koru.`, `${wpm} wpm — slow.`) : L(`${wpm} kelime/dk — ideal aralıkta.`, `${wpm} wpm — ideal.`)}</span></li></ul>
      <div class="btn-row" style="margin-top:8px"><button class="btn primary" id="again">${icon('repeat')}${L('Başka paragraf', 'Another passage')}</button></div>`);
    $('#again', el).onclick = () => oku(el);
    await save('oku', L('Sesli oku', 'Read aloud'), r, 100, { wpm, transcript: t });
  } });
}

// Use words from your own cards (Turkish word cards first; Zarif Türkçe alternatives as a fallback).
async function kelime(el, given) {
  globalThis.verbumCrumb?.(L('Kelimeyle konuş', 'Speak with words'));
  const cards = (await db.all('cards')).filter((c) => c.lang === 'tr' && (c.kind === 'word' || c.kind === 'custom') && c.front && c.front.split(/\s+/).length <= 2);
  let pool = shuffle(cards.map((c) => ({ w: c.front, d: String(c.back || '').split('\n')[0].slice(0, 90), src: L('kartın', 'your card') })));
  if (pool.length < 3) pool = pool.concat(shuffle(ZARIF.flatMap((z) => z.alts.filter((a) => a.reg !== 'eskimis').map((a) => ({ w: a.w, d: z.plain, src: 'Zarif Türkçe' }))))).slice(0, 12);
  let words = pool.slice(0, 3);
  if (given) words = [{ w: given, d: '', src: L('seçtiğin kelime', 'your word') }, ...words.filter((x) => x.w !== given)].slice(0, 3);
  const topic = shuffle(SPEAKING_TOPICS.tr.slice())[0];
  el.innerHTML = String(html`${head(L('Kelimeyle konuş', 'Speak with words'), `“${topic}”`, L('Bu konuda (ya da istediğin bir konuda) 60 saniye konuş; şu üç kelimeyi doğal biçimde kullan:', 'Talk for 60 seconds and use these three words naturally:'))}
    <div class="grid g3">${words.map((x, k) => html`<div class="card dg-pick" data-pick="${k}"><b class="serif" style="font-size:var(--t-lg)">${x.w}</b>${x.d ? html`<div class="small ink2">${x.d}</div>` : ''}<div class="tiny muted">${x.src}</div></div>`)}</div>
    <div class="card" style="margin-top:var(--s-3)"><div id="rec"></div><div id="out" style="margin-top:10px"></div></div>`);
  recorderUI($('#rec', el), { seconds: 60, label: L('Söylediklerin', 'What you said'), onDone: async (t) => {
    const toks = norm(t).split(' ');
    const used = words.map((x) => { const stem = norm(x.w).split(' ')[0]; const root = stem.slice(0, Math.max(4, stem.length - 2)); return toks.some((w) => w.startsWith(root)); });
    el.querySelectorAll('[data-pick]').forEach((c, k) => c.classList.toggle('used', used[k]));
    const got = used.filter(Boolean).length; const st = talkStats(t);
    $('#out', el).innerHTML = String(html`<div class="notice ${got === words.length ? 'ok' : 'warn'}">${icon(got === words.length ? 'ok' : 'warn')}<div class="small"><b>${got}/${words.length}</b> ${L('kelimeyi kullandın.', 'words used.')} ${L('Dolgu', 'Fillers')}: ${st.fillerTotal}</div></div>
      <div class="btn-row" style="margin-top:8px"><button class="btn primary" id="again">${icon('repeat')}${L('Yeni kelimeler', 'New words')}</button></div>`);
    $('#again', el).onclick = () => kelime(el, '');
    await save('kelime', L('Kelimeyle konuş', 'Speak with words'), got, words.length, { words: words.map((x) => x.w), transcript: t });
  } });
}
