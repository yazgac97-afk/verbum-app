// AI everywhere: one source of ready-made, context-aware AI actions for every screen, an inline AI
// strip under each page header, and an "ask about the selection" bubble. Everything runs through the
// AI Mentor panel, so answers keep the conversation, can be saved to the notebook or turned into cards.
import { html, raw, $, $$, esc } from '../core/util.js';
import { state, L, setSetting, setContext, toast } from '../core/state.js';
import { icon } from '../ui/components.js';
import { pushLayer, popLayer, dropLayer } from '../ui/layers.js';
import { canSpeak } from '../core/speech.js';

const LN = { tr: 'Turkish', en: 'English', fr: 'French', it: 'Italian', es: 'Spanish', ota: 'Ottoman Turkish' };
const q = (s) => `“${String(s).slice(0, 80)}”`;
// Screens where an AI strip would only duplicate an AI chat that is already the screen, or where help
// would distort a measurement (the placement test).
const NO_STRIP = new Set(['mentor', 'aisettings', 'settings', 'appearance', 'explore', 'practice']);
const NO_STRIP_LA = new Set(['professor', 'speak', 'settings']);
/** AI is locked while a measurement runs (the placement test): no panel, no shortcuts, no requests. */
export function aiLocked(route = state.route) { const p = route?.params || {}; return route?.name === 'la' && p[1] === 'placement' && p[2] === 'run'; }
export function stripAllowed(route = state.route) {
  if (!route) return false;
  if (NO_STRIP.has(route.name)) return false;
  const p = route.params || {};
  if (route.name === 'la' && (NO_STRIP_LA.has(p[1]) || (p[1] === 'placement' && p[2] === 'run'))) return false;
  if (route.name === 'poly' && ['professor', 'packs'].includes(p[0])) return false;
  if (route.name === 'pro' && p[0] === 'studio') return false;
  return true;
}

/** Actions for the current context: [{ id, label, prompt, mode? }], most specific first. */
export function actionsFor(c = state.context || {}, route = state.route || {}) {
  const A = [], add = (id, label, prompt, mode) => { if (!A.some((a) => a.id === id)) A.push({ id, label, prompt, mode }); };
  const lang = c.lang && LN[c.lang] ? c.lang : '';
  const lname = LN[lang] || '';
  const p = route.params || {}, sec = route.name === 'la' ? p[1] || 'home' : route.name === 'poly' ? p[0] || 'home' : route.name === 'pro' ? p[0] || 'phrases' : '';
  const isLa = route.name === 'la';

  // ── screen-specific actions ──
  if (isLa) {
    if (sec === 'home') { add('plan', L('Bugünü planla', 'Plan my session'), `Using the plan and numbers on screen, make me a concrete ${c.minutes || 20}-minute ${lname} study plan for today, in order, with what to do in each step.`, 'tutor'); add('focus', L('Neye odaklanayım?', 'What to focus on?'), `Based on my level and recurring mistakes on screen, what should I focus on in ${lname} this week and why? Be specific.`, 'tutor'); }
    if (sec === 'conj' && c.word) { add('irreg', L('Düzensizlikleri açıkla', 'Explain irregular forms'), `Explain what is irregular about the ${lname} verb ${q(c.word)} across its tenses, and give memory tricks for the hardest forms.`, 'tutor'); add('tenses', L('Hangi zaman ne zaman?', 'When is each tense used?'), `For the ${lname} verb ${q(c.word)}, explain when to use each main tense, with one short example sentence per tense and a Turkish translation.`, 'tutor'); add('drill', L('5 soruyla sına', 'Drill me (5 questions)'), `Drill me on conjugating the ${lname} verb ${q(c.word)}: ask 5 questions one at a time (person + tense), wait for my answer, then correct me.`, 'socratic'); }
    if (sec === 'listen') { add('expr', L('İfadeleri açıkla', 'Explain the expressions'), `Explain the useful ${lname} expressions in this dialogue: meaning, register and when I would use them.`, 'tutor'); add('roleplay', L('Bu sahneyi canlandır', 'Role-play this scene'), `Let's role-play this scene in ${lname}. You play the other person; keep your lines short and wait for my reply each time. Correct my mistakes briefly.`, 'tutor'); add('culture', L('Kültürel notlar', 'Cultural notes'), `What cultural or politeness conventions matter in this ${lname} situation? Keep it practical.`, 'tutor'); }
    if (sec === 'reading') { add('sum', L('Özetle', 'Summarise'), `Summarise this ${lname} text in 3 short bullet points.`, 'tutor'); add('hard', L('Zor cümleleri açıkla', 'Explain hard sentences'), `Pick the 3 hardest sentences of this ${lname} text and explain their grammar and meaning.`, 'tutor'); add('vocab', L('Kelime listesi çıkar', 'Vocabulary list'), `Make a vocabulary list (word — meaning — example) of the 8 most useful words in this ${lname} text for my level.`, 'tutor'); add('qs', L('Bana soru sor', 'Ask me questions'), `Ask me 3 comprehension questions about this ${lname} text, one at a time, in ${lname}. Wait for each answer.`, 'socratic'); }
    if (sec === 'translate' && c.exercise) { add('alt', L('Farklı çeviriler', 'Other valid translations'), `Give 3 natural, valid alternative translations of: ${q(c.exercise)} and explain the nuance between them.`, 'tutor'); add('trap', L('Tuzaklar', 'Traps'), `What are the typical traps for a Turkish speaker when translating ${q(c.exercise)}?`, 'tutor'); }
    if (sec === 'pron') { add('tips', L('Türkçe konuşan için ipuçları', 'Tips for Turkish speakers'), `Give practical, specific tips for a Turkish speaker to pronounce the sounds in this ${lname} pronunciation topic, with mouth-position cues.`, 'tutor'); add('pairs', L('Daha fazla minimal çift', 'More minimal pairs'), `List 8 more ${lname} minimal pairs for this topic with IPA and meanings. Only real words.`, 'tutor'); }
    if (sec === 'idioms') { add('story', L('Bunlarla hikâye yaz', 'Use them in a story'), `Write a short ${lname} story (level ${c.level || 'B1'}) that uses 5 of these expressions naturally, then list them with meanings in Turkish.`, 'tutor'); add('quiz', L('Deyim quiz', 'Idiom quiz'), `Quiz me on these ${lname} expressions: give me a situation in Turkish, I answer with the right expression. One at a time.`, 'socratic'); }
    if (sec === 'pro') { add('email', L('Bu kalıplarla e-posta', 'Write an email with these'), `Write a short professional ${lname} email that uses several of these phrases naturally; then explain the register choices in Turkish.`, 'editor'); add('meeting', L('Toplantı provası', 'Rehearse a meeting'), `Let's rehearse a short business meeting in ${lname}. You chair the meeting; I answer. Correct my phrasing briefly after each turn.`, 'tutor'); }
    if (sec === 'culture') { add('more', L('Daha fazlasını anlat', 'Tell me more'), `Tell me more about the topics on this screen. Do not invent quotations; if you quote, only use well-known public-domain lines and name the work, otherwise paraphrase. Flag anything uncertain.`, 'general'); add('read', L('Ne okumalıyım?', 'What should I read?'), `Given my ${lname} level, which works by these authors could I realistically read, and in what order? Mention adapted/graded editions if relevant.`, 'tutor'); }
    if (sec === 'rhetoric') add('write', L('Örnek yaz', 'Write examples'), `Write 3 new ${lname} examples of the devices on screen for a business or debate context, each with a Turkish translation.`, 'rhetorician');
    if (sec === 'progress' || sec === 'notebook' || sec === 'review') add('coach', L('İlerlememi yorumla', 'Interpret my progress'), `Look at the ${lname} progress and mistake data on screen. What are my real weak spots (ignore one-off mistakes) and what should I do this week?`, 'tutor');
    if (sec === 'grammar' && c.lesson) add('turkish', L('Türkçeyle karşılaştır', 'Compare with Turkish'), `Compare this ${lname} grammar point (${c.lesson}) with how Turkish expresses the same idea, and list the mistakes Turkish speakers typically make.`, 'tutor');
    if (sec === 'sentences' || sec === 'practice') add('more', L('Benzer alıştırma', 'Similar exercise'), `Give me 3 more ${lname} exercises of the same type and level as the one on screen, one at a time; wait for my answer and correct it.`, 'socratic');
    if (sec === 'discover') add('pick', L('Hangilerini öğreneyim?', 'Which should I learn?'), `From the words on screen, pick the 10 most useful for a ${c.level || 'beginner'} ${lname} learner working in finance, with meanings in Turkish.`, 'tutor');
  }
  if (route.name === 'poly') {
    if (sec === 'compare' || sec === 'home') add('patterns', L('Ortak kalıpları göster', 'Show the patterns'), 'Using the comparison on screen, explain the regular sound and spelling correspondences between French, Italian and Spanish that would help me guess new words. Flag exceptions.', 'etymologist');
    if (sec === 'romance') add('explain', L('Tabloyu açıkla', 'Explain this table'), 'Explain the table on screen with one example sentence per language and the most common mix-up between Italian and Spanish here.', 'tutor');
    if (sec === 'falsefriends') { add('more', L('Daha fazla yalancı eş', 'More false friends'), 'List 8 more false friends between English and French/Italian/Spanish that are not on screen. Only include pairs you are sure about.', 'lexicographer'); add('quiz', L('Beni sına', 'Quiz me'), 'Quiz me on false friends: give me a sentence with a gap in French, Italian or Spanish and two options. One at a time.', 'socratic'); }
    if (sec === 'etym') add('family', L('Kök ailesini genişlet', 'Extend a root family'), 'Pick one Latin root on screen and extend its family with more words in English, French, Italian, Spanish and (only if certain) Turkish loanwords. Give confidence levels.', 'etymologist');
  }
  if (route.name === 'pro') { add('email', L('E-posta yaz', 'Draft an email'), 'Using phrases on screen, draft a short professional email in the language I choose; ask me which language and what the email is about first.', 'editor'); add('compare', L('Dillerdeki farklar', 'Register differences'), 'Explain the register differences between the languages for the phrases on screen (directness, formality, typical closings).', 'tutor'); }
  if (route.name === 'today') add('plan', L('15 dakikamı planla', 'Plan my 15 minutes'), 'Looking at today’s screen (word of the day, reviews due), plan 15 focused minutes for me in Verbum, step by step.', 'general');
  if (route.name === 'review') { if (c.word) add('mnemo', L('Hafıza ipucu', 'Memory hint'), `Give me a keyword-method memory hint for ${q(c.word)}: a familiar Turkish sound-alike word plus one vivid image that joins it to the meaning.`, 'lexicographer'); }
  if (route.name === 'progress') { add('interpret', L('İlerlememi yorumla', 'Interpret my progress'), 'Interpret the analytics on screen: what is going well, what is weak (ignore one-off mistakes), and one concrete change for this week.', 'general'); add('plan', L('Haftalık plan', 'Weekly plan'), 'Make me a realistic 7-day plan (minutes per day) based on the numbers on screen.', 'general'); }
  if (route.name === 'rhetoric' && c.lesson) { add('device', L('Bu figürü açıkla', 'Explain this device'), 'Explain the rhetorical device on screen with 2 classic and 2 modern examples (label your own examples as such).', 'rhetorician'); add('exercise', L('Alıştırma ver', 'Give me an exercise'), 'Give me a short exercise to practise the device on screen, then evaluate my answer.', 'socratic'); }
  if (route.name === 'zarif') {
    if (c.word) { add('zf-ex', L('Bu karşılıklarla 3 cümle', '3 sentences with these'), 'Write three natural Turkish sentences, one per register (everyday, written, formal), using the alternatives on screen; mark which alternative each uses and why it fits.', 'tutor'); add('zf-diff', L('Aralarındaki fark', 'How they differ'), 'Explain the nuance and register differences between the alternatives on screen, with one short Turkish example each. Do not invent meanings beyond common dictionary senses.', 'lexicographer'); }
    if (c.text && !c.exercise) add('zf-quiz', L('Beni sına', 'Quiz me'), 'Quiz me with 5 fill-in-the-blank Turkish sentences that need one of the refined connectors from this module; one at a time, wait for my answer.', 'socratic');
  }
  if (route.name === 'eloquence') { add('improve', L('Cümlemi geliştir', 'Improve my sentence'), 'Improve the text on screen in three versions — more concise, more formal, more persuasive — and explain each change.', 'editor'); add('rhythm', L('Ritim ve vurgu', 'Rhythm & emphasis'), 'Analyse the rhythm and emphasis of the text on screen and show how to deliver it aloud (pauses, stressed words).', 'rhetorician'); }
  if (route.name === 'commlab' || route.name === 'roleplay') { add('scenario', L('Senaryo öner', 'Suggest a scenario'), 'Suggest a realistic communication scenario I could practise this week, then play the other person and wait for my reply.', 'persuasion'); add('review', L('Cevabımı değerlendir', 'Review my reply'), 'Review the reply on screen: tone, clarity, assertiveness, and give a stronger version.', 'editor'); }
  if (route.name === 'persuasion') { add('analyse', L('Mesajı analiz et', 'Analyse a message'), 'Analyse the message on screen: which influence principles does it use, is anything manipulative, and how could it be more ethical and effective?', 'persuasion'); }
  if (route.name === 'masterclass' && c.lesson) add('scenario', L('Senaryo ver', 'Give me a scenario'), 'Give me a realistic scenario to apply this technique, then wait for my answer and coach me.', 'persuasion');
  if (route.name === 'library' && c.book && !c.passage) { add('ideas', L('Ana fikirler', 'Key ideas'), `What are the key ideas of “${c.book}” in my library? Answer from the book text with citations.`, 'scholar'); add('discuss', L('Kitabı tartışalım', 'Discuss the book'), `Let's discuss “${c.book}”. Ask me a thought-provoking question about it, answer from the book where possible.`, 'scholar'); }
  if (['notes', 'quotes', 'collections'].includes(route.name)) { add('themes', L('Temaları bul', 'Find themes'), 'Look at the notes/quotations on screen and group them into themes; point out connections I may have missed.', 'general'); add('essay', L('Bunlardan yazı çıkar', 'Turn into an outline'), 'Turn the material on screen into an outline for a short essay, citing which note supports each point.', 'editor'); }

  // ── generic actions from what is on screen ──
  if (c.word) {
    const w = q(c.word), inL = lname && lang !== 'tr' ? ` (${lname})` : '';
    add('usage', L('Üslup ve kullanım', 'Register & usage'), `Explain the usage, register (formal/literary/everyday), collocations and common mistakes of ${w}${inL}.`, 'lexicographer');
    add('examples', L('3 doğal örnek', '3 natural examples'), `Write three natural example sentences with ${w}${inL} in different contexts, each with a Turkish translation. Label them as AI examples.`, 'lexicographer');
    add('nuance', L('Eş anlamlılar ve nüans', 'Synonyms & nuance'), `Give near-synonyms of ${w}${inL} and explain the nuance between them with a minimal example each.`, 'lexicographer');
    add('origin', L('Köken', 'Origin'), `Explain the origin of ${w}${inL}; flag uncertainty and give a confidence level. Do not invent.`, 'etymologist');
    if (route.name !== 'review') add('mnemo', L('Hafıza ipucu', 'Memory hint'), `Give me a keyword-method memory hint for ${w}: a familiar Turkish sound-alike word plus one vivid image that joins it to the meaning.`, 'lexicographer');
  }
  if (c.lesson) {
    add('simpler', L('Daha basit anlat', 'Explain more simply'), `Explain the current lesson (${c.lesson}) more simply, with one everyday analogy and 2 examples.`, 'tutor');
    add('lexamples', L('Daha fazla örnek', 'More examples'), `Give 5 more examples for the current lesson (${c.lesson}), from easy to harder${lname ? `, in ${lname} with Turkish translations` : ''}.`, 'tutor');
    add('quizme', L('Beni sına', 'Quiz me'), `Ask me 3 questions about the current lesson (${c.lesson}), one at a time. Wait for my answer each time and correct me.`, 'socratic');
  }
  if (c.passage) {
    add('pexplain', L('Pasajı açıkla', 'Explain the passage'), 'Explain the selected passage in plain language.', 'general');
    add('ptranslate', L('Çevir', 'Translate'), `Translate the selected passage naturally${lname && lang !== 'tr' ? ` from ${lname} into Turkish` : ' (TR↔EN)'} and note difficult phrases.`, 'tutor');
    add('pvocab', L('Önemli kelimeler', 'Key vocabulary'), 'List the most useful words and phrases in the selected passage with meanings and one example each.', 'lexicographer');
  }
  if (c.exercise) {
    add('hint', L('İpucu', 'Hint'), 'Give me a hint for the current exercise without revealing the answer.', 'socratic');
    if (c.answer) add('why', L('Neden böyle?', 'Why is this right?'), 'Explain why the correct answer to the current exercise is right and why the tempting wrong answers are wrong.', 'tutor');
  }
  if (c.text && !c.passage && !c.exercise && !c.lesson) {
    add('tsum', L('Özetle', 'Summarise'), 'Summarise the on-screen content in 3 bullet points.', 'general');
    add('texplain', L('Açıkla', 'Explain'), 'Explain the on-screen content in plain language and point out the one thing most worth remembering.', 'general');
    add('tquiz', L('Bunu bana sor', 'Quiz me on this'), 'Ask me 3 questions about the on-screen content, one at a time, and correct my answers.', 'socratic');
  }
  const noContent = !c.word && !c.lesson && !c.passage && !c.exercise && !c.text && !c.book;
  if (noContent || A.length < 2) {
    // The panel sends the visible screen text when a screen has no richer context.
    add('screen', L('Bu ekranı açıkla', 'Explain this screen'), 'Explain what I can do on this screen and which item here I should start with, given my level.', 'general');
    add('next', L('Sıradaki adım', 'Next step'), 'Looking at this screen, suggest the single most useful next step for me in the next 10 minutes.', 'tutor');
  }
  if (A.length < 3) add('today', L('Bugün ne çalışayım?', 'What should I study today?'), 'What should I study in Verbum today in 15 minutes? Suggest concrete modules and steps.', 'general');
  // Voice tutor: spoken drill in the study language (language academies; not where the screen is already a conversation).
  if (isLa && LN[lang] && lang !== 'tr' && !['speak', 'professor', 'placement'].includes(sec) && canSpeak()) A.push({ id: 'voice', label: L('Sesli öğretmen', 'Voice tutor'), prompt: `Start a short spoken drill in ${lname} based on this screen. Ask the first question.`, mode: 'tutor', voice: lang });
  return A;
}

// ── Inline AI strip (below the page header) ──
let stripTimer = 0;
export function scheduleStrip() { clearTimeout(stripTimer); stripTimer = setTimeout(renderStrip, 40); }
function contextSummary(c) {
  return c.word ? `${L('Kelime', 'Word')}: ${c.word}` : c.lesson ? `${L('Ders', 'Lesson')}: ${c.lesson}` : c.passage ? L('Seçili pasaj', 'Selected passage') : c.exercise ? L('Alıştırma', 'Exercise') : c.book ? `${L('Kitap', 'Book')}: ${c.book}` : c.text ? L('Ekrandaki içerik', 'On-screen content') : c.label || '';
}
export function renderStrip() {
  const page = $('#page'); if (!page) return;
  let strip = $('#aiStrip', page);
  if (!stripAllowed()) { strip?.remove(); return; }
  const c = state.context || {}, acts = actionsFor(c), collapsed = !!state.settings.aiStrip?.collapsed;
  if (!strip) { strip = document.createElement('section'); strip.id = 'aiStrip'; strip.className = 'ai-strip'; strip.setAttribute('aria-label', L('Yapay zekâ eylemleri', 'AI actions')); }
  // Place it right after the screen's own header when there is one, otherwise at the top.
  const view = page.firstElementChild;
  const anchor = view && (view.querySelector(':scope > .la-head, :scope > .hero, :scope > .page-head, :scope > div > .la-head') || null);
  if (anchor) { if (strip.previousElementSibling !== anchor) anchor.after(strip); }
  else if (view && strip.parentElement !== view) view.prepend(strip);
  else if (!view && strip.parentElement !== page) page.prepend(strip);
  // After an answer, "why is this right?" leads; the voice tutor always keeps its slot at the end.
  const why = acts.find((x) => x.id === 'why'), vo = acts.find((x) => x.id === 'voice');
  const rest = acts.filter((x) => x !== why && x !== vo);
  const shown = [...(why ? [why] : []), ...rest.slice(0, 6 - (why ? 1 : 0) - (vo ? 1 : 0)), ...(vo ? [vo] : [])];
  // Compact by default: the one or two most relevant actions + "Ask" + "All"; content stays first.
  // Appearance → "AI strip: full" pins the full strip; "All" expands it for this screen only.
  const full = !!state.settings.aiStrip?.full || stripExpanded === location.hash;
  const top = primary(shown);
  strip.classList.toggle('collapsed', collapsed);
  strip.classList.toggle('compact', !collapsed && !full);
  const ctxChip = html`<span class="tiny muted ais-ctx" title="${L('AI’nin gördüğü bağlam', 'What the AI sees')}">${icon('eye')} ${contextSummary(c)}</span>`;
  strip.innerHTML = String(html`<button class="ai-strip-tag" id="aisToggle" aria-expanded="${!collapsed}" title="${collapsed ? L('Yapay zekâ eylemlerini göster', 'Show AI actions') : L('Gizle', 'Hide')}">${icon('spark')}<span>AI</span></button>
    ${collapsed ? html`<span class="tiny muted ais-ctx">${contextSummary(c)}</span>` : full ? html`
    <div class="ais-acts" role="group" aria-label="${L('Hazır AI eylemleri', 'Ready AI actions')}">${shown.map((a, i) => html`<button class="chip ais-act" data-ais="${i}" title="${a.prompt}">${a.label}</button>`)}</div>
    <form class="ais-ask" id="aisAsk" role="search"><input class="input sm" id="aisIn" autocomplete="off" placeholder="${L('Bu ekran hakkında ya da başka bir şey sor…', 'Ask about this screen — or anything…')}" aria-label="${L('Yapay zekâya sor', 'Ask the AI')}"><button class="btn primary sm" aria-label="${L('Sor', 'Ask')}">${icon('up')}</button></form>
    ${ctxChip}${state.settings.aiStrip?.full ? '' : html`<button class="btn ghost sm ais-more" id="aisLess">${L('Daha az', 'Less')}</button>`}` : html`
    <div class="ais-acts" role="group" aria-label="${L('Hazır AI eylemleri', 'Ready AI actions')}">${top.map((a) => html`<button class="chip ais-act" data-ais="${shown.indexOf(a)}" title="${a.prompt}">${a.label}</button>`)}
      <button class="chip ais-ask-btn" id="aisAskBtn" title="${L('Bu ekran hakkında ya da başka bir şey sor', 'Ask about this screen — or anything')}">${icon('chat')}${L('Sor', 'Ask')}</button>
      ${shown.length > top.length ? html`<button class="chip ais-more" id="aisMore" aria-expanded="false">${L('Tümü', 'All')} <span class="muted">${shown.length}</span></button>` : ''}</div>`}`);
  $('#aisToggle', strip).onclick = () => { setSetting('aiStrip.collapsed', !collapsed, { silent: true }); renderStrip(); };
  $$('[data-ais]', strip).forEach((b) => (b.onclick = () => runAction(shown[Number(b.dataset.ais)])));
  $('#aisAskBtn', strip)?.addEventListener('click', () => openAsk(''));
  $('#aisMore', strip)?.addEventListener('click', () => { stripExpanded = location.hash; renderStrip(); $('#aiStrip .ais-act')?.focus(); });
  $('#aisLess', strip)?.addEventListener('click', () => { stripExpanded = ''; renderStrip(); });
  const f = $('#aisAsk', strip);
  if (f) f.onsubmit = (e) => { e.preventDefault(); const v = $('#aisIn', strip).value.trim(); if (!v) { openAsk(''); return; } $('#aisIn', strip).value = ''; openAsk(v); };
}
let stripExpanded = '';
// The two most useful actions for this screen (lesson: compare + quiz; after an answer: why; exercise: hint).
const PRI = ['why', 'hint', 'turkish', 'quizme', 'zf-diff', 'zf-ex', 'irreg', 'sum', 'alt', 'plan', 'usage', 'pexplain', 'ptranslate', 'improve', 'patterns', 'interpret', 'coach'];
export function primary(acts) {
  const picked = PRI.map((id) => acts.find((a) => a.id === id)).filter(Boolean).slice(0, 2);
  for (const a of acts) { if (picked.length >= 2) break; if (!picked.includes(a) && a.id !== 'voice') picked.push(a); }
  return picked;
}
// Help that gives away part of the answer marks the current attempt as assisted (reviews, tests, mistakes).
const ASSISTING = new Set(['hint', 'why', 'answer', 'irreg', 'zf-diff', 'zf-ex']);
export function runAction(a) {
  if (!a) return;
  if (ASSISTING.has(a.id)) document.dispatchEvent(new CustomEvent('verbum:assisted', { detail: { id: a.id } }));
  globalThis.verbumAsk?.(a.prompt, { mode: a.mode, label: a.label, voice: a.voice });
}
function openAsk(text) { globalThis.verbumAsk?.(text || null); }

// ── Selection toolbar: select text → Kopyala · Açıkla · Çevir · Karta ekle · Sor ──
// Selecting never calls a remote service; only a tap on a button does. Pages can take over an action by
// listening for `verbum:sel-action` and calling preventDefault() (the reader explains in context and makes
// phrase cards). The toolbar floats above or below the selection without covering it; when there is no
// room, or on touch screens (where the system menu sits on the selection), it docks at the bottom.
let bubble = null, selText = '', selRange = null, selLayer = null;
// On touch screens the docked toolbar is a layer: the system Back button closes it (and the selection) first.
function hideBubble(nav = false) {
  if (bubble) bubble.hidden = true;
  if (selLayer) { const id = selLayer; selLayer = null; if (nav === true) dropLayer(id); else return popLayer(id); }
  return Promise.resolve();
}
export function selectionText() { return selText; }
async function selAction(act) {
  const t = selText, range = selRange;
  await hideBubble(); // let the toolbar's history entry settle before anything navigates or opens a sheet
  if (act !== 'copy') { try { getSelection().removeAllRanges(); } catch {} }
  const ev = new CustomEvent('verbum:sel-action', { detail: { act, text: t, range }, cancelable: true });
  document.dispatchEvent(ev);
  if (ev.defaultPrevented) return;
  if (act === 'copy') { navigator.clipboard?.writeText(t).then(() => toast(L('Kopyalandı.', 'Copied.'), 'ok', 1200), () => toast(L('Kopyalanamadı.', 'Could not copy.'), 'warn')); return; }
  if (act === 'card') { try { sessionStorage.setItem('vprefill', JSON.stringify({ front: t, lang: state.context?.lang || '' })); } catch {} location.hash = '#/review/new'; return; }
  // Chat about the selection before any AI output: the coach opens with it quoted, nothing is sent yet.
  if (act === 'chat') { globalThis.verbumChat?.({ quote: t, label: state.context?.label || '' }); return; }
  if (act === 'say') { import('../modules/shared.js').then((m) => m.speak(t, state.context?.lang || 'tr')); return; }
  setContext({ ...(state.context || {}), passage: t });
  const lname = LN[state.context?.lang] || '';
  const P = {
    explain: ['Explain the selected passage in plain language.', 'general'],
    translate: [`Translate the selected passage naturally${lname && state.context?.lang !== 'tr' ? ` from ${lname} into Turkish` : ' (TR↔EN)'} and note difficult phrases.`, 'tutor'],
    words: ['List the most useful words and phrases in the selected passage with meanings and one example each.', 'lexicographer'],
  }[act];
  if (P) globalThis.verbumAsk?.(P[0], { mode: P[1] }); else globalThis.verbumAsk?.(null);
}
function showBubble(rect) {
  if (!bubble) {
    bubble = document.createElement('div'); bubble.className = 'ai-sel'; bubble.setAttribute('role', 'toolbar'); bubble.setAttribute('aria-label', L('Seçim araçları', 'Selection tools'));
    document.body.appendChild(bubble);
    bubble.addEventListener('mousedown', (e) => e.preventDefault()); // keep the selection
    bubble.addEventListener('click', (e) => { const b = e.target.closest('[data-sel]'); if (b) selAction(b.dataset.sel); });
  }
  const foreign = state.context?.lang && state.context.lang !== state.settings.lang;
  bubble.innerHTML = String(html`<button data-sel="copy">${icon('copy')}<span>${L('Kopyala', 'Copy')}</span></button><button data-sel="explain">${icon('info')}<span>${L('Açıkla', 'Explain')}</span></button><button data-sel="translate">${icon('globe')}<span>${L('Çevir', 'Translate')}</span></button>${foreign ? html`<button data-sel="say">${icon('speaker')}<span>${L('Dinle', 'Listen')}</span></button>` : ''}<button data-sel="card">${icon('plus')}<span>${L('Karta ekle', 'Add card')}</span></button><button data-sel="chat">${icon('chat')}<span>${L('Sohbet', 'Chat')}</span></button>`);
  bubble.hidden = false; bubble.classList.remove('dock', 'side');
  // Never over the text: in the free margin beside the selected block (vertical), otherwise docked at the bottom.
  const coarse = matchMedia('(pointer: coarse)').matches;
  const block = selRange?.commonAncestorContainer && (selRange.commonAncestorContainer.nodeType === 1 ? selRange.commonAncestorContainer : selRange.commonAncestorContainer.parentElement)?.closest('p, li, div, td, blockquote');
  const br = block?.getBoundingClientRect();
  const top0 = (document.querySelector('.topbar')?.getBoundingClientRect().bottom || 0) + 6;
  if (!coarse && br) {
    bubble.classList.add('side');
    const bw = bubble.offsetWidth || 130, bh = bubble.offsetHeight || 230;
    const right = (document.querySelector('#aiPanel:not([hidden])')?.getBoundingClientRect().left) || innerWidth;
    if (right - br.right >= bw + 20) {
      bubble.style.left = br.right + 14 + 'px';
      bubble.style.top = Math.max(top0, Math.min(innerHeight - bh - 8, rect.top - 6)) + 'px';
      return;
    }
    bubble.classList.remove('side');
  }
  bubble.classList.add('dock'); bubble.style.left = ''; bubble.style.top = '';
  if (coarse && !selLayer) selLayer = pushLayer(() => { selLayer = null; if (bubble) bubble.hidden = true; try { getSelection().removeAllRanges(); } catch {} }, 'selection');
}
/** Re-evaluate the current selection now (pages call this after selecting a word programmatically). */
export function refreshSelection() { onSelNow(); }
let onSelNow = () => {};
export function initAssist() {
  if (typeof document === 'undefined') return;
  document.addEventListener('verbum:context', scheduleStrip);
  addEventListener('verbum:rendered', scheduleStrip);
  const onSel = () => setTimeout(() => onSelNow(), 10);
  onSelNow = () => {
    const s = getSelection(); const t = s ? String(s).trim() : '';
    if (!t || t.length < 2 || t.length > 4000 || !s.rangeCount) { hideBubble(); return; }
    const node = s.anchorNode && (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement);
    if (!node || !node.closest('#page') || node.closest('input, textarea, [contenteditable="true"], .ai-strip, .flash, .chat .msg')) { hideBubble(); return; }
    if (!stripAllowed() && state.route?.name !== 'library') { hideBubble(); return; }
    selText = t; selRange = s.getRangeAt(0).cloneRange(); showBubble(s.getRangeAt(0).getBoundingClientRect());
  };
  document.addEventListener('mouseup', onSel);
  document.addEventListener('keyup', (e) => { if (e.key === 'Escape') hideBubble(); else if (e.shiftKey) onSel(); });
  document.addEventListener('touchend', onSel);
  // Android long-press selection (and handle dragging) only reports selectionchange.
  let selT = 0; document.addEventListener('selectionchange', () => { clearTimeout(selT); selT = setTimeout(onSel, 450); });
  addEventListener('scroll', () => { if (bubble && !bubble.classList.contains('dock')) hideBubble(); }, { passive: true });
  addEventListener('hashchange', () => hideBubble(true));
}
