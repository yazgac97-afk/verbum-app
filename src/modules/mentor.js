import { html, $, md, uid } from '../core/util.js';
import { L, state, toast } from '../core/state.js';
import { icon, srcBadge } from '../ui/components.js';
import { ai, aiReady } from '../ai/client.js';
import { askBooks, listBooks } from '../books/library.js';
import { db } from '../core/db.js';
import { learnState } from '../srs/srs.js';
import { configureAI } from './shared.js';
import { saveNote } from '../core/notebook.js';
import { makeCards } from '../ui/aipanel.js';
import { setContext } from '../core/state.js';

// 11 · AI VERBUM MENTOR — ten modes; Book Scholar mode answers from the user's library with citations.
export const AI_MODES = [
  ['lexicographer', 'Sözlükçü', 'Lexicographer', 'Detailed dictionary-style analysis of words: senses, register, collocations, near-synonyms, common mistakes.'],
  ['etymologist', 'Etimolog', 'Etymologist', 'Historical origin and development of words. Never invent; give confidence levels and say when a source should be checked in the Etymology Atlas.'],
  ['rhetorician', 'Retorikçi', 'Rhetorician', 'Persuasive and stylistic analysis of language; names devices precisely.'],
  ['socratic', 'Sokratik öğretmen', 'Socratic tutor', 'Teach only through guided questions; give hints, not answers, until the learner reaches the insight.'],
  ['partner', 'Sohbet partneri', 'Conversation partner', 'Realistic, natural dialogue partner; keeps turns short and asks back.'],
  ['speech', 'Konuşma koçu', 'Speech coach', 'Verbal communication practice: structure, concision, delivery tips from transcripts only.'],
  ['editor', 'Edebî editör', 'Literary editor', 'Improve written expression while keeping the author\'s voice; explain every change.'],
  ['scholar', 'Kitap uzmanı', 'Book scholar', 'Answers from the user\'s uploaded books with citations.'],
  ['persuasion', 'İkna koçu', 'Persuasion coach', 'Ethical influence strategies with evidence levels; flags manipulation.'],
  ['examiner', 'Dil sınav görevlisi', 'Language examiner', 'Conducts challenging assessments one question at a time, scores answers and adapts difficulty.'],
];

export async function render(el, params) {
  const modeId = params[0] || 'lexicographer';
  const mode = AI_MODES.find((m) => m[0] === modeId) || AI_MODES[0];
  const ready = await aiReady();
  setContext({ label: 'AI Mentor · ' + L(mode[1], mode[2]) });
  const chatKey = 'mentor:' + mode[0];
  const saved = (await db.get('sessions', chatKey))?.history || [];
  el.innerHTML = String(html`
    <div class="hero"><h1>${L('AI Verbum Mentor', 'AI Verbum Mentor')}</h1><p class="lede">${L('On farklı modda kişisel dil, retorik ve iletişim öğretmenin. Bağlam her ekranda: kelimede, kitapta, alıştırmada.', 'Your personal language, rhetoric and communication tutor in ten modes — also available in context on every screen.')}</p></div>
    <div class="pill-tabs">${AI_MODES.map((m) => html`<a class="chip click ${m[0] === mode[0] ? 'on' : ''}" href="#/mentor/${m[0]}">${L(m[1], m[2])}</a>`)}</div>
    ${!ready ? configureAI() : ''}
    <div class="row between"><div class="small muted">${mode[3]}</div><div class="row"><button class="btn small" id="plan">${L('Kişisel çalışma programı', 'Personal study programme')}</button><button class="btn small ghost" id="clear">${L('Sohbeti temizle', 'Clear chat')}</button></div></div>
    <div class="chat" id="chat" style="margin-top:14px"></div>
    <div class="composer"><textarea class="input" id="msg" placeholder="${L('Sor ya da yaz…', 'Ask or write…')}"></textarea><button class="btn primary" id="send">${icon('arrow')}</button></div>`);
  const chat = $('#chat', el);
  const history = saved.slice();
  const actions = (d, text) => { if (!text || text === '…') return; d.dataset.text = text; d.insertAdjacentHTML('beforeend', `<div class="msg-actions"><button class="btn ghost sm" data-a="copy">${L('Kopyala', 'Copy')}</button><button class="btn ghost sm" data-a="note">${L('Deftere', 'To notebook')}</button><button class="btn ghost sm" data-a="cards">${L('Kart üret', 'Make flashcards')}</button></div>`); d.querySelectorAll('[data-a]').forEach((b) => (b.onclick = async () => { const t = d.dataset.text; if (b.dataset.a === 'copy') { try { await navigator.clipboard.writeText(t); toast(L('Kopyalandı.', 'Copied.'), 'ok', 1400); } catch { toast(L('Pano erişimi yok.', 'Clipboard not available.'), 'bad'); } } if (b.dataset.a === 'note') saveNote({ text: t, source: 'AI Mentor · ' + L(mode[1], mode[2]) }); if (b.dataset.a === 'cards') makeCards(t); })); };
  const add = (role, text, extra = '') => { const d = document.createElement('div'); d.className = 'msg ' + (role === 'user' ? 'user' : 'ai'); d.innerHTML = `<div class="who">${role === 'user' ? L('Sen', 'You') : 'Verbum'}</div>${md(text)}${extra}`; chat.appendChild(d); if (role !== 'user') actions(d, text); d.scrollIntoView({ block: 'end' }); return d; };
  history.forEach((h) => add(h.role, h.content));
  const persist = () => db.put('sessions', { id: chatKey, kind: 'mentor', at: new Date().toISOString(), history: history.slice(-30) });
  const send = async (textOverride) => {
    const v = (textOverride || $('#msg', el).value).trim(); if (!v) return;
    if (!(await aiReady())) { toast(L('Yapay zekâ yapılandırılmadı.', 'AI is not configured.'), 'warn'); location.hash = '#/aisettings'; return; }
    $('#msg', el).value = '';
    add('user', v);
    const d = add('ai', '…');
    try {
      let text;
      if (mode[0] === 'scholar') {
        if (!(await listBooks()).length) { d.innerHTML = `<div class="who">Verbum</div>${md(L('Kütüphanende kitap yok. Önce Kütüphane’den bir kitap ekle.', 'Your library is empty. Add a book in the Library first.'))}`; return; }
        const r = await askBooks(v, { history: history.slice(-6), onText: (full) => { d.innerHTML = `<div class="who">Verbum · ${L('Kitap uzmanı', 'Book scholar')}</div>${md(full)}`; } });
        text = r.empty ? L('Kitaplarında bu soruya uyan bir pasaj bulamadım.', 'I found no passage in your books for this question.') : r.answer;
        const refs = r.hits?.map((h, i) => `[${i + 1}] ${h.book?.title || ''}${h.chunk.chapter ? ' · ' + h.chunk.chapter : ''}${h.chunk.page != null ? ' · p. ' + h.chunk.page : ''}`).join('<br>') || '';
        d.innerHTML = `<div class="who">Verbum · ${L('Kitap uzmanı', 'Book scholar')}</div>${md(text)}${refs ? `<details class="tiny muted" style="margin-top:6px"><summary>${L('Kaynaklar', 'Sources')}</summary>${refs}</details>` : ''}${r.verification?.unverified?.length ? `<div class="badge warn">${L('Doğrulanamayan alıntı var', 'Unverified quotation present')}</div>` : ''}`;
      } else {
        text = await ai({ system: `You are VERBUM's AI mentor in ${mode[2].toUpperCase()} MODE: ${mode[3]}`, messages: [...history.slice(-12), { role: 'user', content: v }], onText: (full) => { d.innerHTML = `<div class="who">Verbum</div>${md(full)}`; } });
      }
      history.push({ role: 'user', content: v }, { role: 'assistant', content: text });
      actions(d, text);
      persist();
    } catch (e) { d.innerHTML = `<div class="notice bad">${e.message}</div>`; }
  };
  $('#send', el).onclick = () => send();
  $('#msg', el).addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
  $('#clear', el).onclick = async () => { history.length = 0; chat.innerHTML = ''; await persist(); };
  $('#plan', el).onclick = async () => {
    const cards = await db.all('cards'); const rev = await db.all('revlog'); const ses = await db.all('sessions');
    const byKind = {}; cards.forEach((c) => { const s = learnState(c); byKind[c.kind] = byKind[c.kind] || {}; byKind[c.kind][s] = (byKind[c.kind][s] || 0) + 1; });
    const lapses = cards.filter((c) => c.fsrs.lapses >= 2).map((c) => c.front).slice(0, 15);
    const recentAcc = rev.slice(-200); const acc = recentAcc.length ? Math.round(100 * recentAcc.filter((r) => r.rating >= 3).length / recentAcc.length) : null;
    send(`Create my personal study programme for the next 7 days. My data: card states by kind ${JSON.stringify(byKind)}; recent review accuracy ${acc ?? 'n/a'}%; hardest items: ${lapses.join(', ') || 'none yet'}; speaking sessions ${ses.filter((s) => s.kind === 'speaking').length}; conversation sessions ${ses.filter((s) => s.kind === 'conversation').length}; daily time ${state.settings.dailyMinutes} min; priorities ${state.settings.priorities.join(', ')}. Diagnose weaknesses from this data only, and map each day to specific Verbum modules (Today, Academy, Rhetoric, Eloquence, Communication Lab, Lowndes × Yes!, Review).`);
  };
}
