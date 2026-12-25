// AI KOÇ — the shared, interactive layer of every Verbum chat (side panel and the full-screen Koç page).
// Modelled on Marginalia's AI: chat-first, a "Sohbet et" under every answer, chat about a selection before
// any AI output, and questions about one part of an answer that are answered inside that same answer.
// It is dynamic: it knows (on the device) the learner's level, due cards, recurring mistakes and latest own
// sentences, suggests the next step, and can put clickable quizzes and cards straight into the conversation.
import { html, $, $$, md, esc, uid } from '../core/util.js';
import { state, L, toast } from '../core/state.js';
import { db } from '../core/db.js';
import { icon } from '../ui/components.js';
import { ai, aiReady, AIError } from './client.js';
import { addCard } from '../srs/srs.js';
import { recordMistake } from '../academies/profile.js';

// One list of chat modes for the side panel and the Koç page.
export const COACH_MODES = [
  ['general', 'Genel sohbet', 'General chat', 'A helpful, knowledgeable assistant and study coach. The user may ask about the screen or about anything else; use the screen context only when it is relevant.'],
  ['tutor', 'Dil öğretmeni', 'Language tutor', 'A patient language teacher for a Turkish-speaking adult: explanations in the reply language, examples in the target language with translations, brief corrections of the learner\'s mistakes, adapted to the learner\'s level. In interactive drills ask one question at a time and wait.'],
  ['lexicographer', 'Sözlükçü', 'Lexicographer', 'Detailed dictionary-style analysis of words: senses, register, collocations, near-synonyms, common mistakes.'],
  ['etymologist', 'Etimolog', 'Etymologist', 'Historical origin and development of words. Never invent; give confidence levels and say when a source should be checked in the Etymology Atlas.'],
  ['rhetorician', 'Retorikçi', 'Rhetorician', 'Persuasive and stylistic analysis of language; names devices precisely.'],
  ['socratic', 'Sokratik öğretmen', 'Socratic tutor', 'Teach only through guided questions; give hints, not answers, until the learner reaches the insight.'],
  ['partner', 'Sohbet partneri', 'Conversation partner', 'Realistic, natural dialogue partner; keeps turns short and asks back.'],
  ['speech', 'Konuşma koçu', 'Speech coach', 'Verbal communication practice: structure, concision, delivery tips from transcripts only.'],
  ['editor', 'Edebî editör', 'Literary editor', 'Improve written expression while keeping the author\'s voice; explain every change.'],
  ['scholar', 'Kitap uzmanı', 'Book scholar', 'Answers from the user\'s uploaded books with citations.'],
  ['persuasion', 'İkna koçu', 'Persuasion coach', 'Ethical influence strategies with evidence levels; flags manipulation.'],
  ['examiner', 'Dil sınav görevlisi', 'Language examiner', 'Conducts challenging assessments one question at a time (use quiz blocks), scores answers and adapts difficulty.'],
];
export const convTitle = (h) => { const u = h.find((x) => x.role === 'user'); const t = u ? (u.display || u.content).replace(/^✦ /, '') : ''; return t ? t.replace(/\s+/g, ' ').slice(0, 48) + (t.length > 48 ? '…' : '') : L('Yeni sohbet', 'New chat'); };
/** All saved conversations (panel and Koç page share them), newest first. */
export async function allConversations() {
  return (await db.byIndex('sessions', 'kind', 'mentor-conv')).sort((x, y) => String(y.at).localeCompare(String(x.at)));
}

const LN = { tr: 'Turkish', en: 'English', fr: 'French', it: 'Italian', es: 'Spanish', ota: 'Ottoman Turkish' };
const ACAD = ['en', 'fr', 'it', 'es'];

/** Rules every Verbum chat follows, plus the interactive protocol the renderer understands. */
export function coachRules() {
  const reply = state.settings.lang === 'en' ? 'English' : 'Turkish';
  return `COACH RULES
- Answer the question directly and briefly first; add detail only when it helps. Never say a question is off-topic, outside the material or "not in the book" — just answer it.
- Reply in ${reply} unless the learner writes in another language or asks for one; examples in the target language keep their language, with a translation.
- Be a coach, not a lecturer: when it helps learning, end with ONE short question or task for the learner.
- Never invent quotations, sources, etymologies, dictionary entries or statistics; say when you are unsure.
INTERACTIVE BLOCKS (optional, use only when they help; the app renders them as buttons):
- A multiple-choice check: a fenced block \`\`\`quiz
{"q":"question","options":["a","b","c"],"answer":"b","why":"one-line reason","lang":"fr"}
\`\`\` (exactly one correct option, copied verbatim into "answer"; at most 2 quiz blocks per reply).
- A flashcard worth keeping: \`\`\`card
{"front":"word or phrase","back":"meaning in ${reply}","lang":"fr","example":"optional example"}
\`\`\`
- Follow-up suggestions: the LAST line may be "<<<NEXT>>> short suggestion | short suggestion | short suggestion" (max 3, each under 40 characters, in ${reply}, phrased as something the learner would say).`;
}

/** A short, on-device picture of where the learner stands. Sent only as removable context. */
export async function learnerSnapshot() {
  const [cards, mis, prods] = await Promise.all([db.all('cards'), db.byIndex('sessions', 'kind', 'mistake'), db.byIndex('sessions', 'kind', 'production')]);
  const now = new Date(), since = Date.now() - 30 * 864e5;
  const due = {}; cards.forEach((c) => { if (!c.suspended && new Date(c.fsrs?.due) <= now) due[c.lang || 'tr'] = (due[c.lang || 'tr'] || 0) + 1; });
  const byCat = {};
  mis.filter((m) => new Date(m.at).getTime() >= since).forEach((m) => { const k = `${m.lang}:${m.cat}`; (byCat[k] ||= { lang: m.lang, cat: m.cat, n: 0, ex: [] }); byCat[k].n++; if (byCat[k].ex.length < 2 && m.detail) byCat[k].ex.push(m.detail); });
  const weak = Object.values(byCat).filter((x) => x.n >= 3).sort((a, b) => b.n - a.n).slice(0, 3);
  const academy = state.settings.academy;
  let level = null;
  if (ACAD.includes(academy)) { try { const { getProfile } = await import('../academies/profile.js'); const p = await getProfile(academy); level = { lvl: p.level, src: p.levelSource }; } catch {} }
  const recent = prods.sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 2).map((p) => p.text);
  return { academy, level, due, weak, recent, cards: cards.length };
}
export function snapshotText(s) {
  if (!s) return '';
  const parts = [];
  if (s.academy && LN[s.academy]) parts.push(`Current academy: ${LN[s.academy]}${s.level ? `, study level ${s.level.lvl} (${s.level.src === 'default' ? 'not measured' : s.level.src})` : ''}`);
  const d = Object.entries(s.due).map(([l, n]) => `${LN[l] || l} ${n}`).join(', ');
  if (d) parts.push(`Cards due now: ${d}`);
  if (s.weak.length) parts.push(`Recurring mistakes (last 30 days): ${s.weak.map((w) => `${LN[w.lang] || w.lang} ${w.cat} ×${w.n}${w.ex.length ? ' (e.g. ' + w.ex.join('; ') + ')' : ''}`).join(' | ')}`);
  if (s.recent.length) parts.push(`Learner's latest own sentences: ${s.recent.map((t) => `"${t}"`).join(' ')}`);
  return parts.length ? 'LEARNER STATE (from the app, on this device)\n' + parts.join('\n') : '';
}
export function snapshotLabel(s) {
  if (!s) return '';
  const due = Object.values(s.due).reduce((a, b) => a + b, 0);
  return [s.level ? `${s.academy?.toUpperCase()} ${s.level.lvl}` : '', due ? L(`${due} kart bekliyor`, `${due} cards due`) : '', s.weak.length ? L(`${s.weak.length} zayıf nokta`, `${s.weak.length} weak spots`) : ''].filter(Boolean).join(' · ') || L('öğrenme durumu', 'learning state');
}

/** Local next-step suggestions for the coach's empty state (no AI needed to show them). */
export function suggestions(s) {
  const out = [];
  const name = (l) => L(...({ tr: ['Türkçe', 'Turkish'], en: ['İngilizce', 'English'], fr: ['Fransızca', 'French'], it: ['İtalyanca', 'Italian'], es: ['İspanyolca', 'Spanish'] }[l] || [l, l]));
  for (const w of s?.weak || []) out.push({ icon: 'goal', t: L(`${name(w.lang)} · ${w.cat}: ${w.n} hata — benimle 3 soruluk alıştırma`, `${name(w.lang)} · ${w.cat}: ${w.n} mistakes — a 3-question drill with me`), prompt: `Coach me on my recurring ${LN[w.lang] || w.lang} mistake category "${w.cat}"${w.ex.length ? ` (my errors: ${w.ex.join('; ')})` : ''}. Explain the rule in three lines, then give me ONE quiz block; after I answer, the next one, three in total.` });
  const dueTop = Object.entries(s?.due || {}).sort((a, b) => b[1] - a[1])[0];
  if (dueTop) out.push({ icon: 'repeat', t: L(`${name(dueTop[0])}: ${dueTop[1]} kart bekliyor — 5 dk oturum`, `${name(dueTop[0])}: ${dueTop[1]} cards due — 5-minute session`), href: ACAD.includes(dueTop[0]) ? `#/la/${dueTop[0]}/session/5` : '#/review' });
  if (s?.recent?.length) out.push({ icon: 'edit', t: L('Son kurduğun cümleyi birlikte inceleyelim', 'Let’s review your latest own sentence'), prompt: `Review my latest sentence: "${s.recent[0]}". Is it correct and natural? Give the corrected version if needed, one line of why, then ask me to write a new one using the same structure.` });
  const a = ACAD.includes(s?.academy) ? s.academy : 'en';
  out.push({ icon: 'chat', t: L(`${name(a)} kısa sohbet: bana sorular sor`, `Short ${name(a)} conversation: ask me questions`), prompt: `Let's practise ${LN[a]} conversation at my level. Ask me one short question at a time in ${LN[a]}, correct my answer in one line, then ask the next.` });
  out.push({ icon: 'cap', t: L('Seviyeme uygun 3 yeni kelime öğret', 'Teach me 3 new words at my level'), prompt: `Teach me three useful new ${LN[a]} words at my level: for each one a card block, then one quiz block that checks all three.` });
  return out.slice(0, 5);
}

// ── Reply parsing & rendering ──
/** Splits a reply into markdown text, interactive blocks and follow-up suggestions. Incomplete blocks
 *  (still streaming) are hidden until they close, so half-written JSON never shows. */
export function parseReply(text, streaming = false) {
  let body = String(text || '');
  let next = [];
  const m = body.match(/\n?<<<NEXT>>>\s*(.*)\s*$/s);
  if (m) { next = m[1].split('|').map((x) => x.trim().replace(/^["“]|["”]$/g, '')).filter((x) => x && x.length <= 80).slice(0, 3); body = body.slice(0, m.index); }
  else if (streaming) body = body.replace(/\n?<<<?N?E?X?T?>?>?>?[^\n]*$/, '');
  const blocks = [];
  body = body.replace(/```(quiz|card)\s*\n?([\s\S]*?)```/g, (all, kind, json) => {
    try { const o = JSON.parse(json.trim()); if (kind === 'quiz' && o.q && Array.isArray(o.options) && o.options.includes(o.answer) && new Set(o.options).size === o.options.length) { blocks.push({ kind, o }); return `\n\n@@BLOCK${blocks.length - 1}@@\n\n`; }
      if (kind === 'card' && o.front && o.back) { blocks.push({ kind, o }); return `\n\n@@BLOCK${blocks.length - 1}@@\n\n`; } } catch {}
    return ''; // malformed block: dropped rather than shown as raw JSON
  });
  if (streaming) body = body.replace(/```(quiz|card)[\s\S]*$/, '\n\n_' + L('alıştırma hazırlanıyor…', 'preparing an exercise…') + '_');
  return { body: body.trim(), blocks, next };
}
/** The text of a reply as a person reads it (for copying, notes, cards and history context). */
export function plainReply(text) {
  const { body, blocks } = parseReply(text);
  return body.replace(/@@BLOCK(\d+)@@/g, (_, i) => { const b = blocks[+i]; return b.kind === 'quiz' ? `${b.o.q} (${b.o.options.join(' / ')})` : `${b.o.front} — ${b.o.back}`; });
}

/** Renders a reply into `out` (an .ai-out element). Interactive pieces call back through opts. */
export function renderReply(out, text, { streaming = false, onSend, msg } = {}) {
  const { body, blocks, next } = parseReply(text, streaming);
  out.innerHTML = md(body).replace(/<p>@@BLOCK(\d+)@@<\/p>|@@BLOCK(\d+)@@/g, (_, a, b) => `<div class="co-block" data-b="${a ?? b}"></div>`);
  blocks.forEach((b, i) => { const host = out.querySelector(`.co-block[data-b="${i}"]`); if (host) (b.kind === 'quiz' ? quizBlock : cardBlock)(host, b.o, { onSend, msg }); });
  // Sub-answers asked inside this reply stay attached to the paragraph they were asked about.
  (msg?.subs || []).filter((s) => s.a).forEach((s) => placeSub(out, s, { onSend, msg }));
  const nx = out.parentElement?.querySelector(':scope > .co-next');
  nx?.remove();
  if (!streaming && next.length && onSend) {
    const row = document.createElement('div'); row.className = 'co-next'; row.setAttribute('role', 'group'); row.setAttribute('aria-label', L('Önerilen devam', 'Suggested follow-ups'));
    row.innerHTML = next.map((n, i) => `<button class="chip" data-nx="${i}">${esc(n)}</button>`).join('');
    row.querySelectorAll('[data-nx]').forEach((b) => (b.onclick = () => onSend(next[+b.dataset.nx])));
    out.after(row);
  }
}
function quizBlock(host, o, { onSend, msg }) {
  const lang = o.lang && LN[o.lang] ? o.lang : state.settings.academy || 'en';
  const done = msg?.answers?.[o.q];
  host.className = 'co-block co-quiz';
  host.innerHTML = String(html`<div class="co-q"><span class="badge">${L('Alıştırma', 'Exercise')}</span> <span lang="${lang}">${o.q}</span></div><div class="co-opts">${o.options.map((x, i) => html`<button class="option sm" data-oi="${i}"><span class="key">${i + 1}</span><span lang="${lang}">${x}</span></button>`)}</div><div class="co-fb" aria-live="polite"></div>`);
  const show = async (pick, record) => {
    const ok = pick === o.answer;
    host.querySelectorAll('[data-oi]').forEach((x) => { x.disabled = true; const v = o.options[+x.dataset.oi]; x.classList.add(v === o.answer ? 'right' : v === pick ? 'wrong' : 'dim'); });
    host.querySelector('.co-fb').innerHTML = String(html`<div class="small ${ok ? 'ok-t' : 'warn-t'}">${icon(ok ? 'check' : 'x')} ${ok ? L('Doğru', 'Correct') : html`${L('Doğrusu', 'Correct answer')}: <b lang="${lang}">${o.answer}</b>`}${o.why ? html` — ${o.why}` : ''}</div>
      ${onSend ? html`<div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap">${ok ? html`<button class="chip" data-co="harder">${L('Bir zor soru daha', 'A harder one')}</button>` : html`<button class="chip" data-co="again">${icon('repeat')}${L('Bir daha dene', 'Try again')}</button><button class="chip" data-co="why">${L('Neden yanlış?', 'Why was it wrong?')}</button>`}</div>` : ''}`);
    host.querySelector('[data-co="again"]')?.addEventListener('click', () => onSend(`I got this wrong: "${o.q}" — I chose "${pick}". Give me ONE new quiz block on the same point in a new context.`, L('Bir daha dene', 'Try again')));
    host.querySelector('[data-co="why"]')?.addEventListener('click', () => onSend(`Why is "${pick}" wrong for "${o.q}" and "${o.answer}" right? Two lines, then what my choice would mean.`, L('Neden yanlış?', 'Why was it wrong?')));
    host.querySelector('[data-co="harder"]')?.addEventListener('click', () => onSend(`Correct. Give me ONE harder quiz block on the same point.`, L('Bir zor soru daha', 'A harder one')));
    if (record) {
      if (msg) { msg.answers = { ...(msg.answers || {}), [o.q]: pick }; msg.onChange?.(); }
      if (!ok && ACAD.includes(lang)) await recordMistake(lang, 'coach', o.q, `${pick} → ${o.answer}`);
    }
  };
  host.querySelectorAll('[data-oi]').forEach((b) => (b.onclick = () => show(o.options[+b.dataset.oi], true)));
  if (done != null) show(done, false);
}
function cardBlock(host, o) {
  const lang = o.lang && LN[o.lang] ? o.lang : null;
  host.className = 'co-block co-card';
  host.innerHTML = String(html`<div class="grow"><b ${lang ? html`lang="${lang}"` : ''}>${o.front}</b> — ${o.back}${o.example ? html`<div class="tiny muted" ${lang ? html`lang="${lang}"` : ''}>${o.example}</div>` : ''}</div><button class="btn sm" data-add>${icon('plus')}${L('Karta ekle', 'Add card')}</button>`);
  host.querySelector('[data-add]').onclick = async (e) => {
    const b = e.currentTarget; b.disabled = true;
    const { duplicate } = await addCard({ kind: 'custom', lang: lang || undefined, ref: `coach:${lang || 'x'}:${String(o.front).toLowerCase()}#${String(o.back).toLowerCase().slice(0, 40)}`, front: String(o.front), back: String(o.back), deck: L('AI Koç', 'AI Coach'), extra: { src: 'AI', example: o.example || '' } });
    b.innerHTML = String(html`${icon('check')}${duplicate ? L('Zaten var', 'Already there') : L('Eklendi', 'Added')}`);
    document.dispatchEvent(new Event('verbum:cards-changed'));
  };
}

// ── Ask about one part of an answer, answered inside that answer ──
const INLINE = [['ask', 'Burada sor', 'Ask here'], ['explain', 'Açıkla', 'Explain'], ['example', 'Örnek ver', 'Example'], ['chat', 'Sohbet et', 'Chat']];
let pill = null;
function hidePill() { if (pill) pill.hidden = true; }
/** Wires selection inside AI replies under `container` (panel body or coach page). */
export function enableInlineAsk(container, { getMsg, onSend, onChat, context }) {
  const check = () => setTimeout(() => {
    const s = getSelection(); const t = s ? String(s).trim() : '';
    if (!t || t.length < 2 || !s.rangeCount) { hidePill(); return; }
    const n = s.anchorNode && (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement);
    const out = n?.closest('.msg.ai .ai-out'); if (!out || !container.contains(out)) { hidePill(); return; }
    const r = s.getRangeAt(0).getBoundingClientRect();
    if (!pill) { pill = document.createElement('div'); pill.className = 'co-pill'; pill.setAttribute('role', 'toolbar'); pill.setAttribute('aria-label', L('Yanıtın bu kısmı', 'This part of the answer')); document.body.appendChild(pill); pill.addEventListener('mousedown', (e) => e.preventDefault()); }
    pill.innerHTML = INLINE.map(([k, tr, en]) => `<button data-in="${k}">${esc(L(tr, en))}</button>`).join('');
    pill.hidden = false;
    const coarse = matchMedia('(pointer: coarse)').matches;
    if (coarse) { pill.classList.add('dock'); pill.style.left = ''; pill.style.top = ''; }
    else { pill.classList.remove('dock'); pill.style.left = Math.max(8, Math.min(innerWidth - pill.offsetWidth - 8, r.left + r.width / 2 - pill.offsetWidth / 2)) + 'px'; pill.style.top = Math.min(innerHeight - pill.offsetHeight - 8, Math.max(8, r.top > pill.offsetHeight + 16 ? r.top - pill.offsetHeight - 8 : r.bottom + 8)) + 'px'; }
    const msgEl = out.closest('.msg'), quote = t.slice(0, 600);
    // The paragraph (or list item) holding the selection is where the inline answer goes.
    const anchorEl = n.closest('p, li, h1, h2, h3, h4, blockquote, td, .co-block') || out.lastElementChild;
    const anchorText = (anchorEl?.textContent || '').trim().slice(0, 80);
    pill.onclick = (e) => {
      const b = e.target.closest('[data-in]'); if (!b) return;
      hidePill(); try { getSelection().removeAllRanges(); } catch {}
      const msg = getMsg(msgEl); if (!msg) return;
      if (b.dataset.in === 'chat') { onChat(quote); return; }
      const preset = b.dataset.in === 'explain' ? L('Bu kısmı daha basit açıkla.', 'Explain this part more simply.') : b.dataset.in === 'example' ? L('Bu kısım için iki örnek ver.', 'Give two examples for this part.') : '';
      const sub = { id: uid('sub'), quote, anchor: anchorText, q: preset, a: '' };
      msg.subs = [...(msg.subs || []), sub];
      placeSub(out, sub, { onSend, msg, context, autoAsk: !!preset, editing: !preset });
    };
  }, 20);
  container.addEventListener('mouseup', check);
  container.addEventListener('touchend', check);
  container.addEventListener('keyup', (e) => { if (e.shiftKey) check(); });
  document.addEventListener('selectionchange', () => { clearTimeout(container._coSel); container._coSel = setTimeout(() => { const s = getSelection(); if (!s || s.isCollapsed) hidePill(); else check(); }, 450); });
}
function placeSub(out, sub, { onSend, msg, context, autoAsk, editing }) {
  let anchorEl = [...out.querySelectorAll('p, li, h1, h2, h3, h4, blockquote, td, .co-block')].find((x) => (x.textContent || '').trim().startsWith(sub.anchor)) || out.lastElementChild || out;
  if (anchorEl.matches('td')) anchorEl = anchorEl.closest('table') || anchorEl;
  if (anchorEl.matches('li')) anchorEl = anchorEl.closest('ul, ol') || anchorEl;
  const box = document.createElement('div'); box.className = 'co-sub'; box.dataset.sub = sub.id;
  anchorEl.after(box);
  const draw = () => {
    box.innerHTML = String(html`<div class="co-sub-q"><span class="grow"><span class="co-quote">“${sub.quote.length > 120 ? sub.quote.slice(0, 120) + '…' : sub.quote}”</span>${sub.q && !editing ? html` <b>${sub.q}</b>` : ''}</span><button class="icon-btn sm" data-sx aria-label="${L('Kapat', 'Close')}">${icon('x')}</button></div>
      ${editing ? html`<form class="row co-sub-f" style="gap:6px"><input class="input sm grow" placeholder="${L('Bu kısım hakkında sor…', 'Ask about this part…')}" aria-label="${L('Bu kısım hakkında sor', 'Ask about this part')}"><button class="btn primary sm">${icon('up')}</button></form>` : html`<div class="co-sub-a">${sub.a ? '' : html`<span class="spinner"></span>`}</div>`}
      ${sub.a && !editing ? html`<div class="row" style="gap:4px;margin-top:4px"><button class="chip sm" data-sm>${L('Ana sohbete taşı', 'Move to the main chat')}</button></div>` : ''}`);
    if (sub.a && !editing) renderReply(box.querySelector('.co-sub-a'), sub.a, { onSend }); // no msg: subs never nest
    box.querySelector('[data-sx]').onclick = () => { if (!sub.a) { msg.subs = (msg.subs || []).filter((x) => x.id !== sub.id); box.remove(); return; } msg.subs = (msg.subs || []).filter((x) => x.id !== sub.id); msg.onChange?.(); box.remove(); };
    box.querySelector('[data-sm]')?.addEventListener('click', () => onSend?.(`About this part of your answer: "${sub.quote}" — ${sub.q}`, sub.q));
    const f = box.querySelector('form');
    if (f) { const inp = f.querySelector('input'); setTimeout(() => inp.focus({ preventScroll: true }), 20); f.onsubmit = (e) => { e.preventDefault(); const v = inp.value.trim(); if (!v) return; sub.q = v; editing = false; ask(); }; }
  };
  const ask = async () => {
    draw();
    if (!(await aiReady())) { box.querySelector('.co-sub-a').innerHTML = String(html`<span class="small muted">${L('Yapay zekâ yapılandırılmadı.', 'AI is not configured.')}</span>`); return; }
    const outEl = box.querySelector('.co-sub-a');
    try {
      sub.a = await ai({ feature: 'coach-inline', maxTokens: 700,
        system: `You answer a follow-up about ONE part of your earlier answer, shown inline under that part. Be short (2-6 lines), specific to the quoted part, no preamble.\n${coachRules()}${context ? '\n\n' + context() : ''}`,
        messages: [{ role: 'user', content: `Your earlier answer was:\n<answer>\n${plainReply(msg.content || '').slice(0, 4000)}\n</answer>\n\nAbout this part of it: "${sub.quote}"\n${sub.q}` }],
        onText: (t) => { if (box.isConnected) renderReply(outEl, t, { streaming: true }); } });
    } catch (e) { sub.a = ''; if (box.isConnected) outEl.innerHTML = String(html`<span class="small bad-t">${e instanceof AIError && e.code === 'CANCELLED' ? L('Durduruldu.', 'Stopped.') : e.message}</span>`); return; }
    msg.onChange?.(); if (box.isConnected) draw();
  };
  if (autoAsk) ask(); else draw();
}

// ── "Sohbet et" under AI results anywhere in the app ──
// Any element marked .ai-result (a report plan, a studio explanation, a reading explanation…) gets a
// "Sohbet et" button that opens the coach with that text as context, without sending anything yet.
export function initChatAbout() {
  if (typeof document === 'undefined') return;
  const decorate = () => {
    document.querySelectorAll('#page .ai-result').forEach((el) => {
      if (el.querySelector(':scope > .chat-about') || !el.textContent.trim() || el.querySelector('.spinner')) return;
      const b = document.createElement('button'); b.className = 'btn ghost sm chat-about'; b.type = 'button';
      b.innerHTML = String(html`${icon('chat')}${L('Sohbet et', 'Chat about this')}`);
      b.onclick = () => { const txt = el.cloneNode(true); txt.querySelectorAll('.chat-about, button, .tiny.muted, .badge, .spinner').forEach((x) => x.remove()); globalThis.verbumChat?.({ quote: txt.innerText.trim().slice(0, 3000), label: el.dataset.label || state.context?.label || '' }); };
      el.appendChild(b);
    });
  };
  let t = 0;
  new MutationObserver(() => { clearTimeout(t); t = setTimeout(decorate, 250); }).observe(document.body, { childList: true, subtree: true });
}
