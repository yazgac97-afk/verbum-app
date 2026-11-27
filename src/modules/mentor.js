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
// ChatGPT-like layout: one centred column, mode picker, starters, unbubbled answers, sticky composer.
// Turkish display descriptions (the English text in AI_MODES[3] stays the system prompt).
const MODE_TR = {
  lexicographer: 'Kelimelerin sözlük usulü ayrıntılı çözümlemesi: anlamlar, üslup, eşdizimler, yakın anlamlılar, sık yapılan hatalar.',
  etymologist: 'Kelimelerin tarihsel kökeni ve gelişimi. Asla uydurmaz; güven düzeyi verir, gerektiğinde Etimoloji Atlası’nda kontrolü önerir.',
  rhetorician: 'Dilin ikna ve üslup açısından çözümlemesi; söz sanatlarını tam adıyla belirtir.',
  socratic: 'Yalnızca yönlendirici sorularla öğretir; içgörüye ulaşana kadar cevap değil ipucu verir.',
  partner: 'Gerçekçi, doğal bir sohbet partneri; kısa konuşur ve soru sorar.',
  speech: 'Sözlü iletişim pratiği: yapı, öz, sunuş ipuçları (yalnızca metin dökümünden).',
  editor: 'Yazarın sesini koruyarak yazılı anlatımı iyileştirir; her değişikliği açıklar.',
  scholar: 'Yüklediğin kitaplardan, kaynak göstererek yanıt verir.',
  persuasion: 'Kanıt düzeyleriyle etik etki stratejileri; manipülasyonu işaretler.',
  examiner: 'Her seferinde bir soruyla zorlayıcı değerlendirme yapar, puanlar ve zorluğu ayarlar.',
};
const modeDesc = (m) => L(MODE_TR[m[0]] || m[3], m[3]);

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

// Conversation starters per mode — each is sent as a real message when tapped.
const STARTERS = {
  lexicographer: [['“Müstesna” ile “istisnai” arasındaki fark ne?', 'What separates “müstesna” from “istisnai”?'], ['“Perspicacious” kelimesini örneklerle açıkla', 'Explain “perspicacious” with examples'], ['“Mütevazı” için üç yakın anlamlı kelime', 'Three near-synonyms for “modest”']],
  etymologist: [['“Kitap” kelimesinin kökeni nedir?', 'Where does the word “salary” come from?'], ['Fransızcadan Türkçeye geçen 5 zarif kelime', 'Five elegant French loanwords in Turkish'], ['“Nostalji” nasıl oluştu?', 'How was “nostalgia” formed?']],
  rhetorician: [['Bu cümledeki söz sanatını bul: “Gel, ne olursan ol yine gel.”', 'Name the device in “Ask not what your country can do for you.”'], ['Anafora ile epifora farkı', 'Anaphora vs. epiphora'], ['Bir açılış konuşmasını retorik olarak güçlendir', 'Strengthen an opening line rhetorically']],
  socratic: [['Bana sorularla “ethos”u öğret', 'Teach me “ethos” through questions'], ['İkna ile manipülasyonun farkını sorgulat', 'Help me question persuasion vs. manipulation']],
  partner: [['Bir iş yemeğinde sohbet başlatalım', 'Let’s start a business-dinner conversation'], ['Bana bir konu sor, ben cevaplayayım', 'Ask me a topic and I’ll answer']],
  speech: [['60 saniyelik bir kendini tanıtma yapısı', 'A structure for a 60-second introduction'], ['Konuşmamdaki dolgu kelimelerini nasıl azaltırım?', 'How do I cut filler words when I speak?']],
  editor: [['Bu paragrafı daha akıcı yap', 'Make this paragraph flow better'], ['Resmî bir e-postayı sadeleştir', 'Simplify a formal email']],
  scholar: [['Kitaplarımda “ilk izlenim” hakkında ne yazıyor?', 'What do my books say about first impressions?'], ['Kütüphanemden üç temel fikir özetle', 'Summarise three key ideas from my library']],
  persuasion: [['Etik bir şekilde fiyat itirazına nasıl yanıt veririm?', 'How do I answer a price objection ethically?'], ['Karşılıklılık ilkesini bir örnekle açıkla', 'Explain reciprocity with an example']],
  examiner: [['Bana zor bir kelime sınavı yap', 'Give me a hard vocabulary test'], ['Retorik bilgimi ölç', 'Assess my rhetoric knowledge']],
};

export async function render(el, params) {
  const modeId = params[0] || 'lexicographer';
  const mode = AI_MODES.find((m) => m[0] === modeId) || AI_MODES[0];
  const ready = await aiReady();
  setContext({ label: 'AI Mentor · ' + L(mode[1], mode[2]) });
  const chatKey = 'mentor:' + mode[0];
  const saved = (await db.get('sessions', chatKey))?.history || [];
  const starters = STARTERS[mode[0]] || STARTERS.lexicographer;
  el.innerHTML = String(html`
    <div class="chat-shell">
      <div class="chat-top">
        <select class="input" id="modeSel" aria-label="${L('Mentor modu', 'Mentor mode')}">${AI_MODES.map((m) => html`<option value="${m[0]}" ${m[0] === mode[0] ? 'selected' : ''}>${L(m[1], m[2])}</option>`)}</select>
        <span class="grow small muted hide-m clamp2">${modeDesc(mode)}</span>
        <button class="btn ghost sm" id="plan" title="${L('Verilerine göre 7 günlük program', 'A 7-day programme from your data')}">${icon('calendar')}<span>${L('Çalışma programı', 'Study programme')}</span></button>
        <button class="icon-btn" id="clear" aria-label="${L('Sohbeti temizle', 'Clear chat')}" title="${L('Sohbeti temizle', 'Clear chat')}">${icon('trash')}</button>
      </div>
      ${!ready ? configureAI() : ''}
      <div class="chat-empty" id="chatEmpty" ${saved.length ? 'hidden' : ''}>
        <h2>${L('Bugün neyi inceleyelim?', 'What shall we explore today?')}</h2>
        <p class="small muted" style="max-width:52ch">${L(mode[1], mode[2])} · ${modeDesc(mode)}</p>
        <div class="chips">${starters.map((t) => html`<button class="chip" data-starter="${L(t[0], t[1])}">${L(t[0], t[1])}</button>`)}</div>
      </div>
      <div class="chat" id="chat"></div>
      <div class="composer"><textarea class="input" id="msg" rows="1" placeholder="${L('Verbum’a sor…', 'Ask Verbum…')}" aria-label="${L('Mesaj', 'Message')}"></textarea><button class="btn primary" id="send" aria-label="${L('Gönder', 'Send')}" title="${L('Gönder', 'Send')} (Enter)">${icon('up')}</button></div>
    </div>`);
  const chat = $('#chat', el);
  const history = saved.slice();
  const actions = (d, text) => { if (!text || text === '…') return; d.dataset.text = text; d.insertAdjacentHTML('beforeend', `<div class="msg-actions"><button class="icon-btn sm" data-a="copy" title="${L('Kopyala', 'Copy')}" aria-label="${L('Kopyala', 'Copy')}">${icon('copy')}</button><button class="icon-btn sm" data-a="note" title="${L('Deftere kaydet', 'Save to notebook')}" aria-label="${L('Deftere kaydet', 'Save to notebook')}">${icon('note')}</button><button class="icon-btn sm" data-a="cards" title="${L('Kart üret', 'Make flashcards')}" aria-label="${L('Kart üret', 'Make flashcards')}">${icon('layers')}</button></div>`); d.querySelectorAll('[data-a]').forEach((b) => (b.onclick = async () => { const t = d.dataset.text; if (b.dataset.a === 'copy') { try { await navigator.clipboard.writeText(t); toast(L('Kopyalandı.', 'Copied.'), 'ok', 1400); } catch { toast(L('Pano erişimi yok.', 'Clipboard not available.'), 'bad'); } } if (b.dataset.a === 'note') saveNote({ text: t, source: 'AI Mentor · ' + L(mode[1], mode[2]) }); if (b.dataset.a === 'cards') makeCards(t); })); };
  const add = (role, text, extra = '') => { const d = document.createElement('div'); d.className = 'msg ' + (role === 'user' ? 'user' : 'ai'); d.innerHTML = `<div class="who">${role === 'user' ? L('Sen', 'You') : 'Verbum'}</div><div class="ai-out">${md(text)}</div>${extra}`; chat.appendChild(d); $('#chatEmpty', el).hidden = true; if (role !== 'user') actions(d, text); d.scrollIntoView({ block: 'end' }); return d; };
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
        const r = await askBooks(v, { history: history.slice(-6), onText: (full) => { d.innerHTML = `<div class="who">Verbum · ${L('Kitap uzmanı', 'Book scholar')}</div><div class="ai-out">${md(full)}</div>`; } });
        text = r.empty ? L('Kitaplarında bu soruya uyan bir pasaj bulamadım.', 'I found no passage in your books for this question.') : r.answer;
        const refs = r.hits?.map((h, i) => `[${i + 1}] ${h.book?.title || ''}${h.chunk.chapter ? ' · ' + h.chunk.chapter : ''}${h.chunk.page != null ? ' · p. ' + h.chunk.page : ''}`).join('<br>') || '';
        d.innerHTML = `<div class="who">Verbum · ${L('Kitap uzmanı', 'Book scholar')}</div><div class="ai-out">${md(text)}</div>${refs ? `<details class="tiny muted" style="margin-top:6px"><summary>${L('Kaynaklar', 'Sources')}</summary>${refs}</details>` : ''}${r.verification?.unverified?.length ? `<div class="badge warn">${L('Doğrulanamayan alıntı var', 'Unverified quotation present')}</div>` : ''}`;
      } else {
        text = await ai({ system: `You are VERBUM's AI mentor in ${mode[2].toUpperCase()} MODE: ${mode[3]}`, messages: [...history.slice(-12), { role: 'user', content: v }], onText: (full) => { d.innerHTML = `<div class="who">Verbum</div><div class="ai-out">${md(full)}</div>`; } });
      }
      history.push({ role: 'user', content: v }, { role: 'assistant', content: text });
      actions(d, text);
      persist();
    } catch (e) { d.innerHTML = `<div class="notice bad">${e.message}</div>`; }
  };
  const box = $('#msg', el);
  const grow = () => { box.style.height = 'auto'; box.style.height = Math.min(box.scrollHeight, window.innerHeight * 0.4) + 'px'; };
  box.addEventListener('input', grow);
  $('#send', el).onclick = () => { send(); grow(); };
  box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); grow(); } });
  $('#modeSel', el).onchange = (e) => { location.hash = '#/mentor/' + e.target.value; };
  el.querySelectorAll('[data-starter]').forEach((b) => (b.onclick = () => send(b.dataset.starter)));
  $('#clear', el).onclick = async () => { history.length = 0; chat.innerHTML = ''; $('#chatEmpty', el).hidden = false; await persist(); };
  $('#plan', el).onclick = async () => {
    const cards = await db.all('cards'); const rev = await db.all('revlog'); const ses = await db.all('sessions');
    const byKind = {}; cards.forEach((c) => { const s = learnState(c); byKind[c.kind] = byKind[c.kind] || {}; byKind[c.kind][s] = (byKind[c.kind][s] || 0) + 1; });
    const lapses = cards.filter((c) => c.fsrs.lapses >= 2).map((c) => c.front).slice(0, 15);
    const recentAcc = rev.slice(-200); const acc = recentAcc.length ? Math.round(100 * recentAcc.filter((r) => r.rating >= 3).length / recentAcc.length) : null;
    send(`Create my personal study programme for the next 7 days. My data: card states by kind ${JSON.stringify(byKind)}; recent review accuracy ${acc ?? 'n/a'}%; hardest items: ${lapses.join(', ') || 'none yet'}; speaking sessions ${ses.filter((s) => s.kind === 'speaking').length}; conversation sessions ${ses.filter((s) => s.kind === 'conversation').length}; daily time ${state.settings.dailyMinutes} min; priorities ${state.settings.priorities.join(', ')}. Diagnose weaknesses from this data only, and map each day to specific Verbum modules (Today, Academy, Rhetoric, Eloquence, Communication Lab, Lowndes × Yes!, Review).`);
  };
}
