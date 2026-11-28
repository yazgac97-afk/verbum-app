import { html, $, md, uid } from '../core/util.js';
import { L, state, toast } from '../core/state.js';
import { icon, srcBadge, confirmBox } from '../ui/components.js';
import { ai, aiReady } from '../ai/client.js';
import { askBooks, listBooks } from '../books/library.js';
import { db, kvGet, kvSet } from '../core/db.js';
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

const DEPTH = { short: ['Kısa', 'Brief', 'Answer briefly: at most ~120 words unless the user asks for more.', 600], balanced: ['Dengeli', 'Balanced', 'Answer with balanced depth.', 1400], deep: ['Derin', 'In depth', 'Answer in depth with structure (headings, tables where useful) and nuance; flag uncertainty.', 2600] };
const convTitle = (h) => { const u = h.find((x) => x.role === 'user'); return u ? u.content.replace(/\s+/g, ' ').slice(0, 48) + (u.content.length > 48 ? '…' : '') : L('Yeni sohbet', 'New chat'); };
async function conversations(mode) {
  let list = (await db.byIndex('sessions', 'kind', 'mentor-conv')).filter((c) => c.mode === mode);
  // One-time migration of the single v0.3 conversation per mode into the conversation list.
  const legacy = await db.get('sessions', 'mentor:' + mode);
  if (legacy?.history?.length && !legacy.migrated) {
    const c = { id: uid('mc'), kind: 'mentor-conv', mode, title: convTitle(legacy.history), at: legacy.at || new Date().toISOString(), history: legacy.history };
    await db.putAtomic([['sessions', c], ['sessions', { ...legacy, migrated: c.id }]]); list.push(c);
  }
  return list.sort((x, y) => String(y.at).localeCompare(String(x.at)));
}

export async function render(el, params) {
  const modeId = params[0] || 'lexicographer';
  const mode = AI_MODES.find((m) => m[0] === modeId) || AI_MODES[0];
  const ready = await aiReady();
  setContext({ label: 'AI Mentor · ' + L(mode[1], mode[2]) });
  const convs = await conversations(mode[0]);
  let conv = convs.find((c) => c.id === params[1]) || (params[1] === 'new' ? null : convs[0]) || null;
  let depth = await kvGet('mentor:depth', 'balanced'); if (!DEPTH[depth]) depth = 'balanced';
  const starters = STARTERS[mode[0]] || STARTERS.lexicographer;
  const history = conv ? conv.history.slice() : [];
  el.innerHTML = String(html`
    <div class="chat-shell">
      <div class="chat-top">
        <select class="input" id="modeSel" aria-label="${L('Mentor modu', 'Mentor mode')}">${AI_MODES.map((m) => html`<option value="${m[0]}" ${m[0] === mode[0] ? 'selected' : ''}>${L(m[1], m[2])}</option>`)}</select>
        <select class="input conv-sel" id="convSel" aria-label="${L('Sohbetler', 'Conversations')}"><option value="new" ${!conv ? 'selected' : ''}>${L('＋ Yeni sohbet', '＋ New chat')}</option>${convs.map((c) => html`<option value="${c.id}" ${conv?.id === c.id ? 'selected' : ''}>${c.title} · ${new Date(c.at).toLocaleDateString()}</option>`)}</select>
        <span class="grow"></span>
        <div class="seg depth" role="radiogroup" aria-label="${L('Cevap derinliği', 'Answer depth')}">${Object.entries(DEPTH).map(([k, d]) => html`<button role="radio" data-depth="${k}" class="${depth === k ? 'on' : ''}" aria-checked="${depth === k}">${L(d[0], d[1])}</button>`)}</div>
        <button class="btn ghost sm" id="newChat" title="${L('Yeni sohbet', 'New chat')}">${icon('plus')}<span class="hide-m">${L('Yeni', 'New')}</span></button>
        <button class="btn ghost sm" id="plan" title="${L('Verilerine göre 7 günlük program', 'A 7-day programme from your data')}">${icon('calendar')}<span class="hide-m">${L('Program', 'Programme')}</span></button>
        <button class="icon-btn" id="clear" aria-label="${L('Bu sohbeti sil', 'Delete this chat')}" title="${L('Bu sohbeti sil', 'Delete this chat')}" ${conv ? '' : 'disabled'}>${icon('trash')}</button>
      </div>
      ${!ready ? configureAI() : ''}
      <div class="chat-empty" id="chatEmpty" ${history.length ? 'hidden' : ''}>
        <h2>${L('Bugün neyi inceleyelim?', 'What shall we explore today?')}</h2>
        <p class="small muted" style="max-width:52ch">${L(mode[1], mode[2])} · ${modeDesc(mode)}</p>
        <div class="chips">${starters.map((t) => html`<button class="chip" data-starter="${L(t[0], t[1])}">${L(t[0], t[1])}</button>`)}</div>
      </div>
      <div class="chat" id="chat"></div>
      <div class="composer"><textarea class="input" id="msg" rows="1" placeholder="${L('Verbum’a sor…', 'Ask Verbum…')}" aria-label="${L('Mesaj', 'Message')}"></textarea><button class="btn primary" id="send" aria-label="${L('Gönder', 'Send')}" title="${L('Gönder', 'Send')} (Enter)">${icon('up')}</button></div>
    </div>`);
  const chat = $('#chat', el);
  let busy = null; // AbortController while a reply is streaming
  const who = () => `<div class="who">Verbum${mode[0] === 'scholar' ? ' · ' + L('Kitap uzmanı', 'Book scholar') : ''}</div>`;
  const actions = (d, text, last) => { if (!text) return; d.dataset.text = text; d.querySelector('.msg-actions')?.remove(); d.insertAdjacentHTML('beforeend', `<div class="msg-actions"><button class="icon-btn sm" data-a="copy" title="${L('Kopyala', 'Copy')}" aria-label="${L('Kopyala', 'Copy')}">${icon('copy')}</button><button class="icon-btn sm" data-a="note" title="${L('Deftere kaydet', 'Save to notebook')}" aria-label="${L('Deftere kaydet', 'Save to notebook')}">${icon('note')}</button><button class="icon-btn sm" data-a="cards" title="${L('Kart yap', 'Make cards')}" aria-label="${L('Kart yap', 'Make cards')}">${icon('layers')}</button>${last ? `<button class="icon-btn sm" data-a="regen" title="${L('Yeniden yanıtla', 'Regenerate')}" aria-label="${L('Yeniden yanıtla', 'Regenerate')}">${icon('refresh')}</button>` : ''}</div>`); };
  const add = (role, text) => { const d = document.createElement('div'); d.className = 'msg ' + (role === 'user' ? 'user' : 'ai'); d.innerHTML = role === 'user' ? `<div class="who">${L('Sen', 'You')}</div><div class="ai-out">${md(text)}</div>` : `${who()}<div class="ai-out">${md(text)}</div>`; chat.appendChild(d); $('#chatEmpty', el).hidden = true; d.scrollIntoView({ block: 'end', behavior: 'smooth' }); return d; };
  history.forEach((h, i) => { const d = add(h.role, h.content); if (h.role !== 'user') actions(d, h.content, i === history.length - 1); });
  const persist = async () => {
    if (!history.length) return;
    if (!conv) { conv = { id: uid('mc'), kind: 'mentor-conv', mode: mode[0], title: convTitle(history), at: new Date().toISOString(), history: [] }; window.history.replaceState(window.history.state, '', `#/mentor/${mode[0]}/${conv.id}`);
      const sel = $('#convSel', el), o = document.createElement('option'); o.value = conv.id; o.textContent = `${conv.title} · ${new Date(conv.at).toLocaleDateString()}`; sel.insertBefore(o, sel.options[1] || null); sel.value = conv.id; $('#clear', el).disabled = false; }
    conv.history = history.slice(-40); conv.at = new Date().toISOString(); if (!conv.title || conv.title === L('Yeni sohbet', 'New chat')) conv.title = convTitle(history);
    await db.put('sessions', conv);
  };
  const setBusy = (ctrl) => { busy = ctrl; const b = $('#send', el); b.innerHTML = String(ctrl ? icon('stop') : icon('up')); b.setAttribute('aria-label', ctrl ? L('Durdur', 'Stop') : L('Gönder', 'Send')); b.title = ctrl ? L('Durdur', 'Stop') : L('Gönder', 'Send') + ' (Enter)'; b.classList.toggle('danger', !!ctrl); };
  // Produces one assistant reply for the current history (user message already pushed).
  const reply = async (d) => {
    const ctrl = new AbortController(); setBusy(ctrl);
    const v = history[history.length - 1].content, prior = history.slice(0, -1);
    const dsc = DEPTH[depth];
    let partial = '';
    const stream = (full) => { partial = full; d.innerHTML = `${who()}<div class="ai-out">${md(full)}</div>`; };
    try {
      let text, extra = '';
      if (mode[0] === 'scholar') {
        if (!(await listBooks()).length) { d.innerHTML = `${who()}${md(L('Kütüphanende kitap yok. Önce Kütüphane’den bir kitap ekle.', 'Your library is empty. Add a book in the Library first.'))}`; history.pop(); return; }
        const r = await askBooks(v, { history: prior.slice(-6), onText: stream, signal: ctrl.signal, maxTokens: dsc[3] });
        text = r.empty ? L('Kitaplarında bu soruya uyan bir pasaj bulamadım.', 'I found no passage in your books for this question.') : r.answer;
        const refs = r.hits?.map((h, i) => `[${i + 1}] ${h.book?.title || ''}${h.chunk.chapter ? ' · ' + h.chunk.chapter : ''}${h.chunk.page != null ? ' · p. ' + h.chunk.page : ''}`).join('<br>') || '';
        extra = `${refs ? `<details class="tiny muted" style="margin-top:6px"><summary>${L('Kaynaklar', 'Sources')}</summary>${refs}</details>` : ''}${r.verification?.unverified?.length ? `<div class="badge warn">${L('Doğrulanamayan alıntı var', 'Unverified quotation present')}</div>` : ''}`;
      } else {
        text = await ai({ system: `You are VERBUM's AI mentor in ${mode[2].toUpperCase()} MODE: ${mode[3]}\n${dsc[2]}`, messages: [...prior.slice(-12), { role: 'user', content: v }], onText: stream, signal: ctrl.signal, maxTokens: dsc[3] });
      }
      d.innerHTML = `${who()}<div class="ai-out">${md(text)}</div>${extra}`;
      history.push({ role: 'assistant', content: text });
      chat.querySelectorAll('.msg.ai [data-a="regen"]').forEach((x) => x.remove());
      actions(d, text, true);
      await persist();
    } catch (e) {
      if (e.code === 'CANCELLED' && partial) {
        // Keep what arrived; it is marked as stopped so the context stays honest.
        const text = partial + '\n\n_(' + L('durduruldu', 'stopped') + ')_';
        d.innerHTML = `${who()}<div class="ai-out">${md(text)}</div>`; history.push({ role: 'assistant', content: text }); actions(d, text, true); await persist();
      } else {
        d.innerHTML = `${who()}<div class="notice ${e.code === 'CANCELLED' ? '' : 'bad'}"><div class="grow"><strong>${e.code === 'CANCELLED' ? L('Durduruldu', 'Stopped') : e.message}</strong>${e.code && e.code !== 'CANCELLED' ? `<div class="tiny muted">${e.code}</div>` : ''}</div><button class="btn sm" data-retry>${icon('refresh')}${L('Tekrar dene', 'Retry')}</button></div>`;
        d.querySelector('[data-retry]').onclick = () => { if (busy) return; d.innerHTML = `${who()}<div class="ai-out">…</div>`; reply(d); };
      }
    } finally { setBusy(null); }
  };
  const send = async (textOverride) => {
    if (busy) { busy.abort(); return; }
    const v = (textOverride || $('#msg', el).value).trim(); if (!v) return;
    if (!(await aiReady())) { toast(L('Yapay zekâ yapılandırılmadı.', 'AI is not configured.'), 'warn'); location.hash = '#/aisettings'; return; }
    $('#msg', el).value = '';
    // A previous failed turn (user message without reply) is replaced, not duplicated.
    if (history.length && history[history.length - 1].role === 'user') { history.pop(); chat.lastElementChild?.remove(); chat.lastElementChild?.remove(); }
    add('user', v); history.push({ role: 'user', content: v });
    await reply(add('ai', '…'));
  };
  chat.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const d = b.closest('.msg'), text = d.dataset.text;
    if (b.dataset.a === 'copy') { try { await navigator.clipboard.writeText(text); toast(L('Kopyalandı.', 'Copied.'), 'ok', 1200); } catch { toast(L('Pano erişimi yok.', 'Clipboard not available.'), 'bad'); } }
    if (b.dataset.a === 'note') saveNote({ title: 'AI Mentor · ' + L(mode[1], mode[2]), text, source: 'AI Mentor', route: location.hash });
    if (b.dataset.a === 'cards') makeCards(text);
    if (b.dataset.a === 'regen' && !busy) { history.pop(); d.innerHTML = `${who()}<div class="ai-out">…</div>`; reply(d); }
  });
  const box = $('#msg', el);
  const grow = () => { box.style.height = 'auto'; box.style.height = Math.min(box.scrollHeight, window.innerHeight * 0.4) + 'px'; };
  box.addEventListener('input', grow);
  $('#send', el).onclick = () => { send(); grow(); };
  box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); grow(); } });
  $('#modeSel', el).onchange = (e) => { location.hash = '#/mentor/' + e.target.value; };
  $('#convSel', el).onchange = (e) => { location.hash = `#/mentor/${mode[0]}/${e.target.value}`; };
  $('#newChat', el).onclick = () => { location.hash = `#/mentor/${mode[0]}/new`; };
  el.querySelectorAll('[data-depth]').forEach((b) => (b.onclick = () => { depth = b.dataset.depth; kvSet('mentor:depth', depth); el.querySelectorAll('[data-depth]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); }); }));
  el.querySelectorAll('[data-starter]').forEach((b) => (b.onclick = () => send(b.dataset.starter)));
  $('#clear', el).onclick = async () => { if (!conv) return; if (!(await confirmBox(L('Bu sohbet silinsin mi?', 'Delete this conversation?')))) return; await db.del('sessions', conv.id); location.hash = `#/mentor/${mode[0]}/new`; };
  $('#plan', el).onclick = async () => {
    const cards = await db.all('cards'); const rev = await db.all('revlog'); const ses = await db.all('sessions');
    const byKind = {}; cards.forEach((c) => { const s = learnState(c); byKind[c.kind] = byKind[c.kind] || {}; byKind[c.kind][s] = (byKind[c.kind][s] || 0) + 1; });
    const lapses = cards.filter((c) => c.fsrs.lapses >= 2).map((c) => c.front).slice(0, 15);
    const recentAcc = rev.slice(-200); const acc = recentAcc.length ? Math.round(100 * recentAcc.filter((r) => r.rating >= 3).length / recentAcc.length) : null;
    send(`Create my personal study programme for the next 7 days. My data: card states by kind ${JSON.stringify(byKind)}; recent review accuracy ${acc ?? 'n/a'}%; hardest items: ${lapses.join(', ') || 'none yet'}; speaking sessions ${ses.filter((s) => s.kind === 'speaking').length}; conversation sessions ${ses.filter((s) => s.kind === 'conversation').length}; daily time ${state.settings.dailyMinutes} min; priorities ${state.settings.priorities.join(', ')}. Diagnose weaknesses from this data only, and map each day to specific Verbum modules (Today, Academy, Rhetoric, Eloquence, Communication Lab, Lowndes × Yes!, Review).`);
  };
}
