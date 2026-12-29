import { html, raw, $, $$, md, uid, shuffle, pick } from '../core/util.js';
import { L, state, setContext, toast } from '../core/state.js';
import { icon, progressBar, spinner } from '../ui/components.js';
import { db, kvGet, kvSet } from '../core/db.js';
import { aiJSON, aiReady, AIError } from '../ai/client.js';
import { configureAI } from './shared.js';
import { addCard } from '../srs/srs.js';
import { recordMistake, currentAcademy } from '../academies/profile.js';
import { LANG_ACADEMIES } from '../academies/registry.js';
import { ZARIF } from '../data/zarif.js';
import { DEVICES } from '../data/curriculum.js';
import { TRACKS, LESSON_INDEX } from '../data/lessons.js';
import { setActions } from '../ui/shortcuts.js';

// 13 · AI EGZERSİZLERİ — drill modules. The AI writes a set of exercises (multiple choice, fill-in or
// rewrite) for a learning area; every item is validated before it is shown, answers are explained, rewrite
// answers are graded by the AI. Without AI, modules that have local material (Zarif Türkçe data, rhetoric
// devices, your cards, the lessons’ self-checks) build a set on the device.
const T = (p) => L(p[0], p[1]);
const LANGN = { tr: ['Türkçe', 'Turkish'], en: ['İngilizce', 'English'], fr: ['Fransızca', 'French'], it: ['İtalyanca', 'Italian'], es: ['İspanyolca', 'Spanish'] };
const LN = (k) => T(LANGN[k] || [k, k]);
const LNEN = (k) => (LANGN[k] || [k, k])[1];
const acLang = () => (LANG_ACADEMIES.includes(currentAcademy().id) ? currentAcademy().id : 'en');

export const DRILLS = [
  { id: 'meaning', icon: 'book', t: ['Kelime anlamı ve bağlam', 'Word meaning in context'], d: ['İleri düzey kelimeleri cümle içinde anlamak ve doğru yerde kullanmak.', 'Understand advanced words in sentences and use them in the right place.'], types: ['mc', 'cloze'], langs: ['tr', 'en', 'ac'], tracks: ['vocab'], own: true,
    topic: 'advanced vocabulary: meaning in context, register (everyday/formal/literary), collocations; sentences must show the word in natural use' },
  { id: 'synonym', icon: 'layers', t: ['Eş anlam, nüans, yalancı eş', 'Synonyms, nuance, false friends'], d: ['Yakın anlamlı kelimeler arasındaki farkı ve yalancı eşleri ayırt etmek.', 'Tell near-synonyms apart and avoid false friends.'], types: ['mc', 'cloze'], langs: ['tr', 'en', 'ac'], tracks: ['etym', 'vocab'],
    topic: 'near-synonyms and their nuance (which fits this sentence best and why), plus false friends between Turkish and the target language' },
  { id: 'zarif', icon: 'bolt', t: ['Zarif Türkçe', 'Refined Turkish'], d: ['Doğru bağlaç, isabetli fiil ve gönderim sözleriyle cümleyi inceltmek.', 'Refine sentences with the right connector, precise verb and reference word.'], types: ['mc', 'cloze', 'rewrite'], langs: ['tr'], tracks: ['zarif'], local: 'zarif',
    topic: 'refined Turkish: choosing the right connector (contrast, counter-expectation, consequence, addition), precise verbs instead of all-purpose ones, clear reference words; register labels matter' },
  { id: 'rhetoric', icon: 'scale', t: ['Söz sanatını tanı', 'Identify the figure'], d: ['Cümledeki söz sanatını ve ikna kanıtını (ethos, pathos, logos) tanımak.', 'Recognise the figure of speech and the proof (ethos, pathos, logos) in a sentence.'], types: ['mc'], langs: ['tr', 'en'], tracks: ['rhetoric'], local: 'rhetoric',
    topic: 'rhetorical figures (anaphora, epistrophe, antithesis, chiasmus, tricolon, parallelism, rhetorical question, metaphor) and Aristotle’s proofs (ethos, pathos, logos); each item shows an ORIGINAL example sentence you wrote (never a real quotation) and asks which device or proof it uses' },
  { id: 'fallacy', icon: 'warn', t: ['Safsatayı yakala', 'Spot the fallacy'], d: ['Çürük akıl yürütmeyi adlandırmak ve nasıl cevap verileceğini bilmek.', 'Name faulty reasoning and know how to answer it.'], types: ['mc'], langs: ['tr', 'en'], tracks: ['rhetoric'],
    topic: 'logical fallacies (ad hominem, straw man, false dilemma, slippery slope, appeal to false authority, circular reasoning, hasty generalisation); each item is a short ORIGINAL argument; ask which fallacy it commits' },
  { id: 'eloquence', icon: 'quill', t: ['Cümleyi incelt', 'Refine the sentence'], d: ['Açıklık, yalınlık, ritim ve somutluk için cümleyi yeniden yazmak; AI puanlar.', 'Rewrite for clarity, economy, rhythm and concreteness; the AI scores it.'], types: ['rewrite', 'mc'], langs: ['tr', 'en'], tracks: ['eloquence'],
    topic: 'style editing: redundancy (e.g. “geri iade”), fillers, inflated noun chains, passive hiding the actor, overlong sentences, vague reference; rewrite items give a flawed sentence to improve; mc items ask which version is better' },
  { id: 'argument', icon: 'goal', t: ['Argüman kur', 'Build an argument'], d: ['İddia, kanıt, gerekçe ve niteleyiciyle kısa bir argüman yazmak; AI puanlar.', 'Write a short argument with claim, grounds, warrant and qualifier; the AI scores it.'], types: ['rewrite', 'mc'], langs: ['tr', 'en'], tracks: ['rhetoric', 'speak'],
    topic: 'argument building (Toulmin: claim, grounds, warrant, qualifier, rebuttal) and ethical persuasion; rewrite items give a situation and ask for a 2–4 sentence argument; mc items ask which element is missing or which reply is strongest' },
  { id: 'translate', icon: 'translate', t: ['Çeviri', 'Translation'], d: ['Doğal ve doğru çeviri; AI anlamı, dil bilgisini ve doğallığı puanlar.', 'Natural, accurate translation; the AI scores meaning, grammar and naturalness.'], types: ['rewrite'], langs: ['ac', 'en', 'fr', 'it', 'es'], tracks: ['lang'], dir: true,
    topic: 'translation of short, natural sentences (work, daily life, finance, culture) at the learner’s level; each item gives one sentence to translate' },
  { id: 'grammar', icon: 'layers', t: ['Dil bilgisi', 'Grammar'], d: ['Seviyene göre çekim, zaman, edat ve yapı soruları.', 'Conjugation, tense, preposition and structure questions at your level.'], types: ['mc', 'cloze'], langs: ['ac', 'en', 'fr', 'it', 'es'], tracks: ['lang'],
    topic: 'grammar at the learner’s level: verb forms and tenses, agreement, prepositions, articles, pronouns, subjunctive/conditional where relevant; each item tests ONE point' },
  { id: 'cards', icon: 'repeat', t: ['Kendi kartlarımdan', 'From my cards'], d: ['Kartlarındaki kelimelerle yeni bağlam cümleleri ve hatırlama soruları.', 'New context sentences and recall questions built from your own cards.'], types: ['mc', 'cloze'], langs: ['auto'], tracks: ['vocab'], local: 'cards', own: true,
    topic: 'recall of the learner’s own saved words (given in MY WORDS): new natural context sentences, meaning choice, fill-in' },
  { id: 'etym', icon: 'tree', t: ['Köken okuma', 'Reading origins'], d: ['Sözlüğünde kayıtlı kökenlerden sorular; AI yalnızca kayıtlı kaynak metni kullanır.', 'Questions from origins saved in your Lexicon; the AI uses only the saved source text.'], types: ['mc'], langs: ['auto'], tracks: ['etym'], needsLex: true,
    topic: 'word origins — ONLY facts stated in SOURCE (the learner’s saved dictionary entries); roots, borrowing path, related words; never add origins not in SOURCE' },
  // v0.8 — master brief §XII “conversational agility”: a timed reply under light pressure, graded by AI.
  { id: 'agility', icon: 'bolt', t: ['Sohbet çevikliği', 'Conversational agility'], d: ['Beklenmedik bir söze 45 saniyede kısa, yerinde ve zarif bir cevap ver; süre bitince cevap otomatik gönderilir.', 'Answer an unexpected line in 45 seconds — short, apt and graceful; the answer is submitted automatically when time is up.'], types: ['rewrite'], langs: ['tr', 'en'], tracks: ['speak'], timed: 45,
    topic: 'conversational agility: each item is ONE line someone says to the learner in a realistic situation (an unexpected question, a mild provocation, a compliment, an awkward silence, a topic change, a request to summarise, a sharp follow-up in a meeting); the learner must reply in 1–2 sentences. Put the situation in brackets first, then the line in quotes. Criteria: brief, relevant, keeps the conversation going, calm and courteous; model: one strong reply' },
];
const DRILL = Object.fromEntries(DRILLS.map((d) => [d.id, d]));

const TYPES = { mixed: ['Karışık', 'Mixed'], mc: ['Çoktan seçmeli', 'Multiple choice'], cloze: ['Boşluk doldurma', 'Fill in the blank'], rewrite: ['Yeniden yazma / çeviri', 'Rewrite / translate'] };

export async function render(el, params) {
  const [a, b] = [params[0], params[1]];
  if (a === 'history') return history(el, b);
  if (a === 'lesson' && LESSON_INDEX[b]) return setup(el, lessonDrill(b));
  if (DRILL[a]) return setup(el, DRILL[a]);
  return home(el);
}

function lessonDrill(key) {
  const { track, lesson } = LESSON_INDEX[key];
  return { id: 'lesson', key, icon: 'layers', t: [`Ders: ${lesson.t[0]}`, `Lesson: ${lesson.t[1]}`], d: [`“${lesson.t[0]}” dersindeki kavramlarla egzersiz.`, `Drills on the concepts of “${lesson.t[1]}”.`], types: ['mc', 'cloze', 'rewrite'], langs: track.id === 'lang' ? ['ac', 'en'] : ['tr', 'en'], tracks: [track.id], lessonKey: key,
    topic: `the lesson “${lesson.t[1]}”. LESSON CONTENT: ${lesson.kav[1]}\nEXAMPLES: ${lesson.ex[1]}` };
}

async function drillSessions(mod) { return (await db.byIndex('sessions', 'kind', 'drill')).filter((s) => !mod || s.module === mod).sort((x, y) => y.at.localeCompare(x.at)); }
const avg = (a) => (a.length ? Math.round(a.reduce((s, x) => s + (x.score || 0), 0) / a.length) : null);

async function home(el) {
  setContext({ label: L('AI Egzersizleri', 'AI Drills') });
  const ready = await aiReady(), all = await drillSessions();
  el.innerHTML = String(html`<div class="hero"><div class="eyebrow">VERBUM · ${L('PRATİK', 'PRACTICE')}</div><h1>${L('AI Egzersizleri', 'AI Drills')}</h1>
      <p class="lede">${L('Her modül bir öğrenme alanı. AI senin seviyene göre bir set yazar; her cevabın gerekçesini görürsün, yeniden yazma sorularını AI puanlar, sonunda yanlışlarını tekrar çözersin.', 'Each module is a learning area. The AI writes a set at your level; you see the reasoning for every answer, the AI scores rewrite answers, and at the end you retry your mistakes.')}</p></div>
    ${!ready ? html`<div class="notice" style="margin-bottom:var(--gap)"><div class="grow">${L('AI bağlı değil. “Yerel” etiketli modüller kendi verinden set üretir; diğerleri için AI anahtarını ekle.', 'AI is not connected. Modules marked “Local” build sets from your own data; add an AI key for the rest.')}</div><a class="btn sm" href="#/aisettings">${icon('key')}${L('AI ayarları', 'AI settings')}</a></div>` : ''}
    <div class="row" style="gap:8px;margin-bottom:var(--s-4);flex-wrap:wrap"><a class="btn ghost sm" href="#/drills/history" id="drHist">${icon('history')}${L('Geçmiş ve yanlışlar', 'History and mistakes')}${all.length ? html` · ${all.length}` : ''}</a></div>
    <div class="hub-grid">${DRILLS.map((d) => { const s = all.filter((x) => x.module === d.id); return html`<div class="hub-card" data-drill="${d.id}"><span class="hc-ic">${icon(d.icon)}</span><h3><a class="hc-link" href="#/drills/${d.id}">${T(d.t)}</a></h3><p>${T(d.d)}</p>
      <div class="hc-meta"><span>${d.types.map((x) => T(TYPES[x])).join(' · ')}</span>${d.local || d.tracks?.length ? html`<span class="badge">${L('Yerel', 'Local')}</span>` : ''}${s.length ? html`<span>${s.length} ${L('set', 'sets')} · ${L('ort.', 'avg')} <b>${avg(s)}%</b></span>` : ''}</div></div>`; })}</div>`);
}

// ── Module page: before you start (settings) · your statistics · how it works ──
async function setup(el, mod) {
  setContext({ label: L('AI Egzersizi', 'AI Drill') + ' · ' + T(mod.t), exercise: T(mod.d) });
  globalThis.verbumCrumb?.(T(mod.t));
  const ready = await aiReady();
  const pref = (await kvGet('drills:pref', {})) || {};
  const p = { n: pref.n || 10, level: pref.level || 3, type: mod.types.includes(pref.type) || pref.type === 'mixed' ? pref.type : mod.types.length > 1 ? 'mixed' : mod.types[0], lang: mod.langs.includes(pref.lang) ? pref.lang : mod.langs[0], dir: pref.dir || 'to', own: false, src: ready ? 'ai' : 'local' };
  const sess = await drillSessions(mod.id === 'lesson' ? 'lesson' : mod.id);
  const mine = mod.lessonKey ? sess.filter((s) => s.lessonKey === mod.lessonKey) : sess;
  const canLocal = !!(mod.local || mod.tracks?.length);
  const langOpts = mod.langs.filter((x) => x !== 'auto').map((x) => (x === 'ac' ? acLang() : x)).filter((x, i, a) => a.indexOf(x) === i);
  if (p.lang === 'ac') p.lang = acLang();
  if (!langOpts.length) p.lang = 'auto'; else if (!langOpts.includes(p.lang)) p.lang = langOpts[0];
  const seg = (name, opts, cur) => html`<div class="seg" role="radiogroup" data-seg="${name}">${opts.map(([v, lab]) => html`<button role="radio" data-v="${v}" class="${String(cur) === String(v) ? 'on' : ''}" aria-checked="${String(cur) === String(v)}">${lab}</button>`)}</div>`;
  el.innerHTML = String(html`<div class="hero" style="max-width:none"><a class="btn ghost sm" href="${mod.lessonKey ? '#/lessons/' + mod.lessonKey.replace('.', '/') : '#/drills'}">${icon('back')}${mod.lessonKey ? L('Derse dön', 'Back to lesson') : L('Bütün modüller', 'All modules')}</a>
      <div class="eyebrow" style="margin-top:10px">${L('AI EGZERSİZİ', 'AI DRILL')}</div><h1>${T(mod.t)}</h1><p class="lede">${T(mod.d)}</p></div>
    <div class="mod-grid">
      <div class="card"><h3 style="margin-top:0">${L('Başlamadan önce', 'Before you start')}</h3>
        <div class="dr-form">
          <label class="dr-l">${L('Soru sayısı', 'Questions')}</label>${seg('n', [[5, '5'], [10, '10'], [15, '15']], p.n)}
          <label class="dr-l">${L('Zorluk', 'Difficulty')}</label>${seg('level', [[1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5']], p.level)}
          ${mod.types.length > 1 ? html`<label class="dr-l">${L('Soru türü', 'Question type')}</label>${seg('type', [['mixed', T(TYPES.mixed)], ...mod.types.map((x) => [x, T(TYPES[x])])], p.type)}` : ''}
          ${langOpts.length > 1 ? html`<label class="dr-l">${L('Dil', 'Language')}</label>${seg('lang', langOpts.map((x) => [x, LN(x)]), p.lang)}` : ''}
          ${mod.dir ? html`<label class="dr-l">${L('Yön', 'Direction')}</label>${seg('dir', [['to', L('Türkçeden →', 'From Turkish →')], ['from', L('→ Türkçeye', '→ Into Turkish')]], p.dir)}` : ''}
          ${mod.own ? html`<label class="dr-l">${L('Kaynak', 'Source')}</label><label class="row" style="gap:8px"><input type="checkbox" id="drOwn" ${mod.id === 'cards' ? 'checked disabled' : ''}> <span class="small">${L('Kendi kart kelimelerimden (en çok 40 kelime AI’a gider)', 'From my card words (at most 40 words go to the AI)')}</span></label>` : ''}
          <label class="dr-l">${L('Üretim', 'Built by')}</label>${seg('src', [['ai', L('AI', 'AI')], ...(canLocal ? [['local', L('Yerel (AI’sız)', 'Local (no AI)')]] : [])], p.src)}
        </div>
        ${!ready && !canLocal ? configureAI(true) : ''}
        <dl class="mod-facts"><dt>${L('Süre', 'Time')}</dt><dd>≈ ${Math.max(3, Math.round(p.n * (mod.types.includes('rewrite') ? 1.2 : 0.6)))} ${L('dk', 'min')}</dd><dt>${L('Kayıt', 'Saved')}</dt><dd>${L('Sonuç ve yanlışlar bu cihazda saklanır.', 'Results and mistakes stay on this device.')}</dd><dt>${L('AI’a giden', 'Sent to AI')}</dt><dd>${L('Modül konusu, seviye ve (seçtiysen) kart kelimelerin; kitap metni gitmez.', 'The module topic, level and (if chosen) your card words; no book text.')}</dd></dl>
        <button class="btn primary lg" id="drStart">${icon('play')}${L('Başla', 'Start')}</button> <span class="small muted" id="drMsg"></span>
      </div>
      <div class="card"><h3 style="margin-top:0">${L('İstatistiklerin', 'Your statistics')}</h3>
        ${mine.length ? html`<div class="mod-stats"><div class="mod-stat"><b>${mine.length}</b><span>${L('set', 'sets')}</span></div><div class="mod-stat"><b>${avg(mine)}%</b><span>${L('ortalama', 'average')}</span></div><div class="mod-stat"><b>${mine[0].score}%</b><span>${L('son set', 'last set')}</span></div><div class="mod-stat"><b>${Math.max(...mine.map((s) => s.score))}%</b><span>${L('en iyi', 'best')}</span></div></div>
          <div class="dr-trend" aria-label="${L('Son setlerin puanı', 'Scores of recent sets')}">${mine.slice(0, 12).reverse().map((s) => html`<span style="height:${Math.max(6, s.score)}%" title="${new Date(s.at).toLocaleDateString(L('tr-TR', 'en-GB'))} · ${s.score}%"></span>`)}</div>
          <div class="stack" style="gap:4px;margin-top:10px">${mine.slice(0, 4).map((s) => html`<a class="row small dr-hrow" href="#/drills/history/${s.id}"><span class="grow">${new Date(s.at).toLocaleString(L('tr-TR', 'en-GB'))}</span><b>${s.score}%</b><span class="muted">${s.correct}/${s.n}</span></a>`)}</div>`
          : html`<p class="small muted">${L('Bu modülde henüz set çözmedin. İlk setten sonra puan, gidişat ve yanlışların burada görünür.', 'No sets in this module yet. After your first set, scores, trend and mistakes appear here.')}</p>`}
      </div>
    </div>
    <div class="card" style="margin-top:var(--gap)"><h3 style="margin-top:0">${L('Nasıl çalışır', 'How it works')}</h3><ol class="mod-how">
      <li>${L('Ayarları seç ve “Başla”ya bas. AI seti yazar; her soru gösterilmeden önce denetlenir, bozuk soru atılır.', 'Choose the settings and press Start. The AI writes the set; every item is checked before it is shown and broken ones are dropped.')}</li>
      <li>${L('Çoktan seçmelide 1–4 tuşları, boşlukta Enter çalışır. Takılırsan “İpucu”ya bas.', 'Keys 1–4 work for multiple choice, Enter for fill-ins. Stuck? Press “Hint”.')}</li>
      <li>${L('Yeniden yazma ve çeviride AI cevabını 0–10 puanlar, iyi yanları ve iyileştirmeyi gösterir, örnek bir cevap verir.', 'For rewrite and translation the AI scores your answer 0–10, shows what works and what to improve, and gives a model answer.')}</li>
      <li>${L('Her cevaptan sonra gerekçe gelir. “Neden?” koçla sohbeti açar, “Kart yap” soruyu kartlarına ekler.', 'After each answer you get the reasoning. “Why?” opens a chat with the coach, “Make card” adds it to your cards.')}</li>
      <li>${L('Sonunda puanını, yanlışlarını ve açıklamalarını görürsün; yanlışları tekrar çözebilir ya da benzer yeni bir set isteyebilirsin.', 'At the end you see your score, mistakes and explanations; retry the mistakes or ask for a similar new set.')}</li>
      ${mod.tracks?.length ? html`<li>${L('Konuyu önce okumak istersen:', 'Want to read the topic first?')} ${mod.tracks.map((tid) => { const tr = TRACKS.find((x) => x.id === tid); return tr ? html`<a href="#/lessons/${tid}">${T(tr.t)}</a> ` : ''; })}</li>` : ''}
    </ol></div>`);
  $$('[data-seg]', el).forEach((g) => g.addEventListener('click', (e) => { const b = e.target.closest('button[data-v]'); if (!b) return; $$('button', g).forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); }); const k = g.dataset.seg; p[k] = /^\d+$/.test(b.dataset.v) ? +b.dataset.v : b.dataset.v; }));
  $('#drStart', el).onclick = async () => {
    if ($('#drOwn', el)) p.own = $('#drOwn', el).checked;
    kvSet('drills:pref', { n: p.n, level: p.level, type: p.type, lang: p.lang, dir: p.dir }).catch(() => {});
    const btn = $('#drStart', el), msg = $('#drMsg', el);
    btn.disabled = true; msg.innerHTML = String(spinner(p.src === 'ai' ? L('AI seti yazıyor…', 'The AI is writing the set…') : L('Set hazırlanıyor…', 'Preparing the set…')));
    try {
      const items = p.src === 'local' ? await localSet(mod, p) : await aiSet(mod, p);
      if (!items.length) throw new Error(L('Bu ayarlarla soru üretilemedi.', 'No questions could be built with these settings.'));
      player(el, mod, p, items);
    } catch (e) {
      btn.disabled = false;
      msg.innerHTML = String(html`<span class="bad">${e.message || e}</span>${canLocal && p.src === 'ai' ? html` <button class="btn ghost sm" id="drLocal">${L('Yerel set dene', 'Try a local set')}</button>` : ''}`);
      const lb = $('#drLocal', el); if (lb) lb.onclick = () => { p.src = 'local'; $('#drStart', el).click(); };
    }
  };
}

// ── Building sets ──
function levelText(n) { return ['beginner (A2)', 'lower intermediate (B1)', 'intermediate (B2)', 'advanced (C1)', 'expert / very fine distinctions (C2)'][Math.max(0, Math.min(4, n - 1))]; }
function wantTypes(mod, p) { return p.type === 'mixed' ? mod.types : [p.type]; }

async function aiSet(mod, p) {
  if (!(await aiReady())) throw new AIError('NOT_CONFIGURED', L('AI bağlı değil. AI ayarlarından anahtarını ekle ya da yerel seti seç.', 'AI is not connected. Add your key in AI settings or choose a local set.'));
  const types = wantTypes(mod, p);
  let extra = '';
  if (mod.own && (p.own || mod.id === 'cards')) {
    const words = (await db.all('cards')).filter((c) => c.front && String(c.front).length < 40).slice(-40).map((c) => c.front);
    if (mod.id === 'cards' && words.length < 3) throw new Error(L('Bu modül için en az 3 kartın olmalı.', 'You need at least 3 cards for this module.'));
    extra += `\nMY WORDS (use these): ${words.join(' | ')}`;
  }
  if (mod.needsLex) {
    const lex = (await db.all('lex')).map((e) => ({ w: e.word, l: e.lang, ety: JSON.stringify(e.etymology || e.ety || e.data?.etymology || '').slice(0, 500) })).filter((x) => x.ety && x.ety.length > 12).slice(-25);
    if (lex.length < 3) throw new Error(L('Sözlüğünde kökeni kayıtlı en az 3 kelime olmalı. Önce Sözlük ya da Atlas’ta birkaç kelime aç.', 'You need at least 3 words with a saved origin in your Lexicon. Open a few words in Lexicon or Atlas first.'));
    extra += `\nSOURCE (saved dictionary entries; use ONLY these facts):\n${lex.map((x) => `- ${x.w} (${x.l}): ${x.ety}`).join('\n')}`;
  }
  const lang = p.lang || 'tr';
  const target = lang === 'auto' ? 'the language of each given word' : mod.id === 'translate' ? (p.dir === 'to' ? `Turkish → ${LNEN(lang)} (the learner translates INTO ${LNEN(lang)})` : `${LNEN(lang)} → Turkish (the learner translates INTO Turkish)`) : `${LNEN(lang)}`;
  const ui = state.settings.lang === 'tr' ? 'Turkish' : 'English';
  const system = `You write practice exercises for VERBUM, a personal language and eloquence trainer.
Write ${p.n} exercise items on: ${mod.topic}.${extra}
Target language of the exercise content: ${target}. Learner level: ${levelText(p.level)}.
Write prompts, hints and explanations in ${ui}; quoted example sentences stay in the target language.
Allowed item types: ${types.join(', ')}${types.length > 1 ? ' (mix them)' : ''}.
JSON schema: {"items":[ ... ]} where each item is one of:
- {"type":"mc","prompt":"…","options":["…","…","…","…"],"answer":0,"hint":"…","explain":"why the answer is right and the others wrong, 1–3 sentences"}
- {"type":"cloze","prompt":"sentence with ___ for the missing word or form","answer":"…","accept":["other correct forms"],"hint":"…","explain":"…"}
- {"type":"rewrite","prompt":"the task and the text to rewrite/translate","criteria":["2–4 short checks"],"model":"one model answer","explain":"what a good answer does"}
Rules: exactly ONE correct option per mc item (3–4 options, all plausible, no “all of the above”); the cloze blank has one clear answer; no two items test the same thing; no real quotations, no invented statistics, no invented etymologies; examples are your own.`;
  const r = await aiJSON({ system, prompt: L('Seti yaz.', 'Write the set.'), maxTokens: 3200, feature: 'drill', temperature: 0.7 });
  const items = validate(r?.items || (Array.isArray(r) ? r : []), types);
  if (items.length < Math.max(2, Math.ceil(p.n / 2))) throw new AIError('INVALID_RESPONSE', L('AI’ın setinde yeterince geçerli soru yoktu. Tekrar dene.', 'The AI’s set did not have enough valid items. Try again.'));
  return items.slice(0, p.n).map((x) => ({ ...x, src: 'ai', lang }));
}

export function validate(raw, types = ['mc', 'cloze', 'rewrite']) {
  const out = [], seen = new Set();
  for (const it of raw || []) {
    if (!it || typeof it !== 'object' || !types.includes(it.type)) continue;
    const prompt = String(it.prompt || '').trim(); if (!prompt || prompt.length > 900 || seen.has(prompt)) continue;
    if (it.type === 'mc') {
      const o = (it.options || []).map((x) => String(x).trim()).filter(Boolean);
      const a = Number(it.answer);
      if (o.length < 3 || o.length > 5 || new Set(o.map((x) => x.toLowerCase())).size !== o.length || !Number.isInteger(a) || a < 0 || a >= o.length) continue;
      out.push({ type: 'mc', prompt, options: o, answer: a, hint: String(it.hint || ''), explain: String(it.explain || '') });
    } else if (it.type === 'cloze') {
      const ans = String(it.answer || '').trim();
      if (!ans || !/_{2,}/.test(prompt)) continue;
      out.push({ type: 'cloze', prompt, answer: ans, accept: (it.accept || []).map(String).filter(Boolean), hint: String(it.hint || ''), explain: String(it.explain || '') });
    } else if (it.type === 'rewrite') {
      if (!String(it.model || '').trim()) continue;
      out.push({ type: 'rewrite', prompt, criteria: (it.criteria || []).map(String).filter(Boolean).slice(0, 4), model: String(it.model), explain: String(it.explain || '') });
    }
    seen.add(prompt);
  }
  return out;
}

async function localSet(mod, p) {
  let items = [];
  if (mod.local === 'zarif') {
    const pool = ZARIF.filter((z) => (z.alts || []).some((a) => a.reg !== 'gunluk'));
    for (const z of shuffle(pool).slice(0, p.n)) {
      const good = pick(z.alts.filter((a) => a.reg !== 'gunluk'));
      const others = shuffle(ZARIF.filter((x) => x.fn !== z.fn && x.cat === z.cat).flatMap((x) => x.alts.map((a) => a.w))).filter((w) => !z.alts.some((a) => a.w === w));
      const opts = [...new Set([good.w, ...others])].slice(0, 4);
      if (opts.length < 3) continue;
      const o = shuffle(opts);
      items.push({ type: 'mc', prompt: L(`“${z.plain}” (${z.role}) yerine kullanılabilecek karşılık hangisi?`, `Which word can replace “${z.plain}” (${z.en}) in Turkish?`), options: o, answer: o.indexOf(good.w), hint: L(`İşlev: ${z.role}`, `Function: ${z.en}`), explain: good.note || '', src: 'local', lang: 'tr' });
    }
  } else if (mod.local === 'rhetoric') {
    for (const d of shuffle(DEVICES).slice(0, p.n)) {
      const name = (x) => (state.settings.lang === 'tr' ? x.trName : x.name);
      const o = shuffle([d, ...shuffle(DEVICES.filter((x) => x.id !== d.id)).slice(0, 3)]);
      items.push({ type: 'mc', prompt: L(`Hangi söz sanatı tanımlanıyor? “${d.tr}”`, `Which figure is described? “${d.en}”`), options: o.map(name), answer: o.indexOf(d), hint: '', explain: L(`${d.trName} (${d.name}): ${d.tr}`, `${d.name}: ${d.en}`), src: 'local', lang: 'tr' });
    }
  } else if (mod.local === 'cards') {
    const cards = (await db.all('cards')).filter((c) => c.front && c.back && String(c.back).length < 160);
    if (cards.length < 4) throw new Error(L('Yerel set için en az 4 kartın olmalı.', 'You need at least 4 cards for a local set.'));
    for (const c of shuffle(cards).slice(0, p.n)) {
      const o = shuffle([c, ...shuffle(cards.filter((x) => x.id !== c.id && x.back !== c.back)).slice(0, 3)]);
      items.push({ type: 'mc', prompt: L(`“${c.front}” ne demek?`, `What does “${c.front}” mean?`), options: o.map((x) => String(x.back).slice(0, 120)), answer: o.indexOf(c), hint: '', explain: L(`Kartındaki cevap: ${c.back}`, `Your card says: ${c.back}`), src: 'local', lang: c.lang });
    }
  }
  if (items.length < p.n && mod.tracks?.length) {
    // The lessons’ self-check questions, for this module’s topic (or this one lesson).
    const ls = mod.lessonKey ? [LESSON_INDEX[mod.lessonKey].lesson] : TRACKS.filter((t) => mod.tracks.includes(t.id)).flatMap((t) => t.lessons);
    const qs = shuffle(ls.flatMap((l) => l.quiz));
    for (const q of qs) {
      if (items.length >= p.n) break;
      const order = shuffle(q.o.map((_, i) => i));
      items.push({ type: 'mc', prompt: T(q.q), options: order.map((i) => T(q.o[i])), answer: order.indexOf(q.a), hint: '', explain: T(q.why), src: 'local', lang: 'tr' });
    }
  }
  return items.slice(0, p.n);
}

// ── Player ──
const norm = (s) => String(s || '').toLocaleLowerCase('tr-TR').normalize('NFC').replace(/[.,!?;:"“”'’«»()]/g, '').replace(/\s+/g, ' ').trim();
function lev(a, b) { const m = a.length, n = b.length; if (Math.abs(m - n) > 2) return 9; const d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]); for (let j = 1; j <= n; j++) d[0][j] = j; for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[m][n]; }
export function checkCloze(item, given) {
  const g = norm(given), ok = [item.answer, ...(item.accept || [])].map(norm);
  if (ok.includes(g)) return { ok: true };
  if (g.length > 4 && ok.some((x) => lev(g, x) <= 1)) return { ok: true, typo: true };
  return { ok: false };
}

function player(el, mod, p, items, meta = {}) {
  const t0 = Date.now();
  const res = items.map(() => ({ given: null, ok: null, hinted: false }));
  let i = 0;
  const draw = () => {
    const it = items[i], r = res[i];
    const nOk = res.filter((x) => x.ok).length;
    el.innerHTML = String(html`<div class="dr-play">
      <div class="dr-top"><a class="btn ghost sm" href="${mod.lessonKey ? '#/drills/lesson/' + mod.lessonKey : '#/drills/' + mod.id}" id="drQuit">${icon('x')}${L('Bitir', 'Quit')}</a><b class="grow">${T(mod.t)}</b><span class="small muted">${i + 1}/${items.length} · ✓ ${nOk}</span></div>
      ${progressBar(i / items.length)}
      <div class="card dr-item" data-type="${it.type}" data-no-draft>
        <div class="eyebrow">${T(TYPES[it.type])}${it.src === 'local' ? ' · ' + L('yerel', 'local') : ''}</div>
        <div class="dr-q">${raw(md(it.prompt))}</div>
        ${it.type === 'mc' ? html`<div class="stack" style="gap:6px">${it.options.map((o, k) => html`<button class="option" data-k="${k}"><span class="key">${k + 1}</span><span>${o}</span></button>`)}</div>` : ''}
        ${it.type === 'cloze' ? html`<form class="row dr-cloze" style="gap:8px"><input class="input" id="drIn" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${L('Cevabını yaz', 'Type your answer')}" aria-label="${L('Cevap', 'Answer')}"><button class="btn primary" type="submit">${L('Kontrol', 'Check')}</button></form>` : ''}
        ${it.type === 'rewrite' ? html`<textarea class="input" id="drIn" rows="4" placeholder="${L('Cevabını yaz…', 'Write your answer…')}" aria-label="${L('Cevap', 'Answer')}"></textarea>${it.criteria?.length ? html`<div class="tiny muted" style="margin-top:6px">${L('Ölçütler', 'Criteria')}: ${it.criteria.join(' · ')}</div>` : ''}<div class="row" style="gap:8px;margin-top:8px"><button class="btn primary" id="drGrade">${L('Değerlendir', 'Evaluate')}</button></div>` : ''}
        ${it.hint && it.type !== 'rewrite' ? html`<button class="btn ghost sm" id="drHint" style="margin-top:8px">${icon('bulb')}${L('İpucu', 'Hint')}</button><div class="small muted dr-hint" hidden>${it.hint}</div>` : ''}
        <div class="dr-fb" id="drFb" hidden></div>
      </div></div>`);
    setActions({ next: () => { if (res[i].ok != null) nextQ(); } });
    $('#drHint', el)?.addEventListener('click', () => { r.hinted = true; $('.dr-hint', el).hidden = false; $('#drHint', el).remove(); });
    if (it.type === 'mc') $$('.option', el).forEach((b) => (b.onclick = () => answer(+b.dataset.k)));
    if (it.type === 'cloze') { $('#drIn', el).focus(); $('.dr-cloze', el).onsubmit = (e) => { e.preventDefault(); const v = $('#drIn', el).value.trim(); if (v) answer(v); }; }
    if (it.type === 'rewrite') { $('#drIn', el).focus(); $('#drGrade', el).onclick = () => { const v = $('#drIn', el).value.trim(); if (v) gradeRewrite(v); }; }
    if (it.type === 'rewrite' && mod.timed && r.ok == null) startClock();
  };
  // Timed items (agility): a visible countdown; at zero the current text is submitted as it is.
  let clock = null;
  const stopClock = () => { clearInterval(clock); clock = null; };
  const startClock = () => {
    stopClock(); const end = Date.now() + mod.timed * 1000; const at = i;
    const box = document.createElement('div'); box.className = 'dr-clock'; box.setAttribute('role', 'timer'); box.setAttribute('aria-live', 'off');
    $('.dr-item .eyebrow', el)?.after(box);
    const tickFn = () => {
      if (!el.isConnected || at !== i || res[at].given != null) return stopClock();
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      box.innerHTML = String(html`<span class="timer ${left <= 10 ? 'low' : ''}">${left}s</span><span class="dr-clock-bar"><span style="width:${(100 * left) / mod.timed}%"></span></span>`);
      if (left <= 0) { stopClock(); const v = $('#drIn', el)?.value.trim(); if (v) gradeRewrite(v); else { res[at].given = ''; res[at].ok = false; $('#drIn', el).disabled = true; $('#drGrade', el).disabled = true; feedback(false, html`<div class="small">${L('Süre doldu, cevap yazılmadı.', 'Time ran out with no answer.')}</div><div class="card small" style="margin:8px 0"><b>${L('Örnek cevap', 'Model answer')}:</b> ${items[at].model}</div>`); } }
    };
    tickFn(); clock = setInterval(tickFn, 250);
  };
  const keys = (e) => {
    if (!el.isConnected) { document.removeEventListener('keydown', keys); return; }
    const it = items[i]; if (!it || e.target.closest?.('input, textarea')) { if (e.key === 'Enter' && res[i]?.ok != null && it?.type === 'cloze') { e.preventDefault(); nextQ(); } return; }
    if (it.type === 'mc' && res[i].ok == null && /^[1-5]$/.test(e.key) && +e.key <= it.options.length) answer(+e.key - 1);
    else if (e.key === 'Enter' && res[i].ok != null) { e.preventDefault(); nextQ(); }
  };
  document.addEventListener('keydown', keys);
  const feedback = (ok, body) => {
    const fb = $('#drFb', el); fb.hidden = false;
    const it = items[i];
    fb.innerHTML = String(html`<div class="dr-verdict ${ok ? 'ok' : 'bad'}">${ok ? icon('ok') : icon('err')}<b>${ok ? L('Doğru', 'Correct') : L('Yanlış', 'Not quite')}</b></div>${body}
      ${it.explain ? html`<div class="small dr-ex">${raw(md(it.explain))}</div>` : ''}
      <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:10px"><button class="btn ghost sm" id="drWhy">${icon('chat')}${L('Neden? Koça sor', 'Why? Ask the coach')}</button><button class="btn ghost sm" id="drCard">${icon('layers')}${L('Kart yap', 'Make card')}</button><span class="grow"></span><button class="btn primary" id="drNext">${i + 1 < items.length ? L('Sonraki', 'Next') + ' →' : L('Sonucu gör', 'See result')}</button></div>`);
    $('#drNext', el).onclick = nextQ; $('#drNext', el).focus({ preventScroll: true });
    $('#drWhy', el).onclick = () => globalThis.verbumChat?.({ quote: `${it.prompt}${it.options ? '\n' + it.options.map((o, k) => `${k + 1}) ${o}`).join('\n') : ''}\n${L('Benim cevabım', 'My answer')}: ${typeof res[i].given === 'number' ? it.options[res[i].given] : res[i].given}\n${L('Doğru cevap', 'Correct answer')}: ${it.type === 'mc' ? it.options[it.answer] : it.type === 'cloze' ? it.answer : it.model}`, label: T(mod.t) });
    $('#drCard', el).onclick = async () => {
      const back = it.type === 'mc' ? it.options[it.answer] : it.type === 'cloze' ? it.answer : it.model;
      const { duplicate } = await addCard({ kind: 'custom', lang: LANG_ACADEMIES.includes(it.lang) ? it.lang : undefined, ref: `drill:${norm(it.prompt).slice(0, 80)}`, front: it.prompt.replace(/_{2,}/g, '___'), back: back + (it.explain ? '\n\n' + it.explain : ''), deck: L('AI Egzersiz', 'AI Drills') });
      toast(duplicate ? L('Bu kart zaten var.', 'This card already exists.') : L('Kart eklendi.', 'Card added.'), duplicate ? 'info' : 'ok', 1400);
      $('#drCard', el).disabled = true;
    };
  };
  const answer = (given) => {
    const it = items[i], r = res[i]; if (r.ok != null) return;
    r.given = given;
    if (it.type === 'mc') {
      r.ok = given === it.answer;
      $$('.option', el).forEach((b) => { b.disabled = true; const k = +b.dataset.k; if (k === it.answer) b.classList.add('right'); else if (k === given) b.classList.add('wrong'); else b.classList.add('dim'); });
      feedback(r.ok, r.ok ? '' : html`<div class="small">${L('Doğrusu', 'Answer')}: <b>${it.options[it.answer]}</b></div>`);
    } else {
      const c = checkCloze(it, given); r.ok = c.ok;
      $('#drIn', el).disabled = true; $('.dr-cloze button', el).disabled = true;
      feedback(r.ok, html`<div class="small">${c.typo ? L('Küçük bir yazım farkı var; doğru sayıldı. ', 'Small spelling difference; counted as correct. ') : ''}${L('Doğrusu', 'Answer')}: <b>${it.answer}</b>${it.accept?.length ? html` <span class="muted">(${L('ya da', 'or')} ${it.accept.join(', ')})</span>` : ''}</div>`);
    }
    if (!r.ok && LANG_ACADEMIES.includes(it.lang)) Promise.resolve().then(() => recordMistake(it.lang, 'drill', it.prompt.slice(0, 160), `${typeof given === 'number' ? it.options[given] : given} → ${it.type === 'mc' ? it.options[it.answer] : it.answer}`)).catch(() => {});
  };
  const gradeRewrite = async (text) => {
    stopClock();
    const it = items[i], r = res[i];
    r.given = text; $('#drIn', el).disabled = true; $('#drGrade', el).disabled = true;
    const fbWait = $('#drFb', el); fbWait.hidden = false; fbWait.innerHTML = String(spinner(L('Değerlendiriliyor…', 'Evaluating…')));
    if (!(await aiReady())) {
      fbWait.innerHTML = String(html`<div class="small">${L('AI bağlı değil; örnek cevapla kendin karşılaştır.', 'AI is not connected; compare with the model answer yourself.')}</div><div class="card small" style="margin:8px 0"><b>${L('Örnek cevap', 'Model answer')}:</b> ${it.model}</div><div class="row" style="gap:6px"><button class="btn sm" data-self="1">${L('Doğru saydım', 'I count it right')}</button><button class="btn sm" data-self="0">${L('Yanlış saydım', 'I count it wrong')}</button></div>`);
      $$('[data-self]', el).forEach((b) => (b.onclick = () => { r.ok = b.dataset.self === '1'; r.self = true; feedback(r.ok, html`<div class="card small" style="margin:8px 0"><b>${L('Örnek cevap', 'Model answer')}:</b> ${it.model}</div>`); }));
      return;
    }
    try {
      const g = await aiJSON({ system: `You grade one exercise answer for VERBUM.${mod.timed ? ' This was a timed conversational reply: reward brevity, relevance and poise; do not penalise small typos.' : ''} Be fair, specific and brief. Reply in ${state.settings.lang === 'tr' ? 'Turkish' : 'English'} (keep target-language text as is).
JSON: {"score":0-10,"good":["…"],"improve":["…"],"better":"an improved version of the learner's answer (keep their idea)"}
Score 7+ means the answer meets the task. Judge meaning, grammar and naturalness; do not invent facts.`, prompt: `TASK: ${it.prompt}\nCRITERIA: ${(it.criteria || []).join('; ')}\nMODEL ANSWER (one possibility): ${it.model}\nLEARNER ANSWER: ${text}`, maxTokens: 700, feature: 'drill-grade' });
      const sc = Math.max(0, Math.min(10, Math.round(Number(g.score) || 0)));
      r.ok = sc >= 7; r.score = sc; r.better = String(g.better || '');
      feedback(r.ok, html`<div class="dr-score"><b>${sc}/10</b></div>
        ${(g.good || []).length ? html`<div class="small"><b>${L('İyi yanlar', 'What works')}:</b><ul>${g.good.map((x) => html`<li>${x}</li>`)}</ul></div>` : ''}
        ${(g.improve || []).length ? html`<div class="small"><b>${L('İyileştir', 'Improve')}:</b><ul>${g.improve.map((x) => html`<li>${x}</li>`)}</ul></div>` : ''}
        ${g.better ? html`<div class="card small" style="margin:8px 0"><b>${L('Senin cevabının iyileştirilmiş hâli', 'Your answer, improved')}:</b> ${g.better}</div>` : ''}
        <div class="small muted"><b>${L('Örnek cevap', 'Model answer')}:</b> ${it.model}</div>`);
    } catch (e) {
      $('#drFb', el).innerHTML = String(html`<div class="notice bad"><div class="grow">${e.message}</div><button class="btn sm" id="drRetryG">${L('Tekrar dene', 'Retry')}</button></div>`);
      $('#drRetryG', el).onclick = () => gradeRewrite(text);
    }
  };
  const nextQ = () => { if (i + 1 < items.length) { i++; draw(); window.scrollTo(0, 0); } else finish(); };
  const finish = async () => {
    document.removeEventListener('keydown', keys); setActions({}); stopClock();
    const n = items.length, correct = res.filter((r) => r.ok).length, score = Math.round((100 * correct) / n);
    const s = { id: uid('drill'), kind: 'drill', module: mod.id, lessonKey: mod.lessonKey || undefined, title: T(mod.t), at: new Date().toISOString(), score, n, correct, secs: Math.round((Date.now() - t0) / 1000), src: items[0]?.src || 'ai', settings: { n: p.n, level: p.level, type: p.type, lang: p.lang, dir: p.dir }, retryOf: meta.retryOf, items: items.map((it, k) => ({ ...it, given: res[k].given, ok: res[k].ok, hinted: res[k].hinted, score: res[k].score })) };
    await db.put('sessions', s);
    result(el, mod, p, s);
  };
  draw();
}

function result(el, mod, p, s) {
  const wrong = s.items.filter((x) => !x.ok);
  el.innerHTML = String(html`<div class="hero"><div class="eyebrow">${L('SONUÇ', 'RESULT')} · ${T(mod.t)}</div><h1>${s.score}%</h1><p class="lede">${s.correct}/${s.n} ${L('doğru', 'correct')} · ${Math.max(1, Math.round(s.secs / 60))} ${L('dk', 'min')}${s.score >= 80 ? ' · ' + L('Çok iyi. Bir zorluk seviyesi yukarı çıkmayı dene.', 'Very good. Try one difficulty level up.') : s.score < 50 ? ' · ' + L('Önce ilgili dersi okuyup sonra yanlışları tekrar çöz.', 'Read the related lesson, then retry your mistakes.') : ''}</p></div>
    <div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:var(--gap)">
      ${wrong.length ? html`<button class="btn primary" id="drRetry">${icon('refresh')}${L('Yanlışları tekrar çöz', 'Retry mistakes')} (${wrong.length})</button>` : ''}
      <button class="btn" id="drAgain">${icon('bolt')}${L('Benzer yeni set', 'Similar new set')}</button>
      ${wrong.length ? html`<button class="btn" id="drSum">${icon('spark')}${L('AI: zayıf noktalarım', 'AI: my weak spots')}</button>` : ''}
      <a class="btn ghost" href="${mod.lessonKey ? '#/drills/lesson/' + mod.lessonKey : '#/drills/' + mod.id}">${L('Modüle dön', 'Back to module')}</a></div>
    <div id="drSumOut"></div>
    <div class="stack" style="gap:8px">${s.items.map((it, k) => html`<details class="card dr-rev ${it.ok ? 'ok' : 'bad'}" ${it.ok ? '' : 'open'}><summary><b>${it.ok ? '✓' : '✗'} ${k + 1}.</b> ${it.prompt.replace(/\n/g, ' ').slice(0, 140)}</summary>
      <div class="small" style="margin-top:8px">${L('Senin cevabın', 'Your answer')}: <b>${it.type === 'mc' ? it.options[it.given] ?? '—' : it.given ?? '—'}</b>${it.score != null ? ` · ${it.score}/10` : ''}<br>${L('Doğrusu', 'Answer')}: <b>${it.type === 'mc' ? it.options[it.answer] : it.type === 'cloze' ? it.answer : it.model}</b></div>
      ${it.explain ? html`<div class="small muted" style="margin-top:6px">${raw(md(it.explain))}</div>` : ''}</details>`)}</div>`);
  $('#drRetry', el)?.addEventListener('click', () => player(el, mod, p, shuffle(wrong.map(({ given, ok, hinted, score, ...it }) => it)), { retryOf: s.id }));
  $('#drAgain', el).onclick = () => render(el, mod.lessonKey ? ['lesson', mod.lessonKey] : [mod.id]).then(() => $('#drStart', el)?.click());
  $('#drSum', el)?.addEventListener('click', async () => {
    const out = $('#drSumOut', el);
    if (!(await aiReady())) { out.innerHTML = String(configureAI(true)); return; }
    out.innerHTML = String(spinner(L('Yanlışların inceleniyor…', 'Reviewing your mistakes…')));
    try {
      const { ai } = await import('../ai/client.js');
      const text = await ai({ system: `You are VERBUM's coach. Look at the learner's wrong answers and name the 1–3 underlying weak points (patterns, not item-by-item). For each: one-line explanation, one tiny rule or memory hook, and one new practice question with its answer hidden behind "Cevap:"/"Answer:". Be brief. Reply in ${state.settings.lang === 'tr' ? 'Turkish' : 'English'}.`, prompt: wrong.map((it) => `Q: ${it.prompt}\nMy answer: ${it.type === 'mc' ? it.options[it.given] : it.given}\nCorrect: ${it.type === 'mc' ? it.options[it.answer] : it.type === 'cloze' ? it.answer : it.model}`).join('\n\n'), maxTokens: 900, feature: 'drill-summary' });
      out.innerHTML = String(html`<div class="card ai-result prose" style="margin-bottom:var(--gap)">${raw(md(text))}</div>`);
    } catch (e) { out.innerHTML = String(html`<div class="notice bad">${e.message}</div>`); }
  });
}

// ── History ──
async function history(el, id) {
  setContext({ label: L('Egzersiz geçmişi', 'Drill history') });
  const all = await drillSessions();
  if (id) {
    const s = all.find((x) => x.id === id);
    if (s) { const mod = s.module === 'lesson' && s.lessonKey && LESSON_INDEX[s.lessonKey] ? lessonDrill(s.lessonKey) : DRILL[s.module]; if (mod) { globalThis.verbumCrumb?.(s.title); return result(el, mod, { ...s.settings }, s); } }
  }
  el.innerHTML = String(html`<div class="hero"><a class="btn ghost sm" href="#/drills">${icon('back')}${L('AI Egzersizleri', 'AI Drills')}</a><h1 style="margin-top:8px">${L('Egzersiz geçmişi', 'Drill history')}</h1><p class="lede">${L('Her set, puanı ve yanlışlarıyla burada. Bir sete dokunup yanlışlarını yeniden çözebilirsin.', 'Every set with its score and mistakes. Open a set to retry its mistakes.')}</p></div>
    ${all.length ? html`<div class="card" style="margin-bottom:var(--gap)"><div class="dr-trend tall">${all.slice(0, 24).reverse().map((s) => html`<span style="height:${Math.max(6, s.score)}%" title="${s.title} · ${s.score}%"></span>`)}</div><div class="tiny muted">${L('Son setlerin puanı (soldan sağa eskiden yeniye)', 'Scores of recent sets (old → new)')}</div></div>
      <div class="stack" style="gap:6px">${all.map((s) => html`<a class="card hover row dr-hrow" href="#/drills/history/${s.id}" style="text-decoration:none;color:inherit;gap:12px"><span class="grow"><b>${s.title}</b><span class="tiny muted" style="display:block">${new Date(s.at).toLocaleString(L('tr-TR', 'en-GB'))} · ${s.src === 'local' ? L('yerel', 'local') : 'AI'}${s.retryOf ? ' · ' + L('tekrar', 'retry') : ''}</span></span><b>${s.score}%</b><span class="small muted">${s.correct}/${s.n}</span></a>`)}</div>`
      : html`<p class="muted">${L('Henüz set yok.', 'No sets yet.')} <a href="#/drills">${L('Bir modül seç', 'Pick a module')} →</a></p>`}`);
}
