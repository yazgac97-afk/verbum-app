import { html, raw, $, md, uid, download } from '../core/util.js';
import { L, state, toast } from '../core/state.js';
import { icon, spinner, srcBadge } from '../ui/components.js';
import { ai, aiJSON, aiReady } from '../ai/client.js';
import { db } from '../core/db.js';
import { addCard } from '../srs/srs.js';
import { runAI } from './shared.js';
import { listenOnce, voiceInputSupport, speakText, stopSpeaking, canSpeak } from '../core/speech.js';
import { talkStats } from '../core/talkstats.js';

// Shared conversation simulator used by the Communication Lab and the Lowndes × Yes! lab.
// The character adapts to what the user actually says (no fixed script); evaluation is separate.
export const MODES = [
  ['beginner', 'Başlangıç', 'Beginner', 'The character is friendly, patient and gives openings.'],
  ['professional', 'Profesyonel', 'Professional', 'The character is realistic: polite but busy, with genuine interests and limits.'],
  ['advanced', 'İleri', 'Advanced', 'The character is sharp, sceptical, tests vague claims and changes topic if bored.'],
  ['pressure', 'Yüksek baskı', 'High pressure', 'The character is under time pressure, interrupts, pushes back hard and raises objections.'],
  ['improv', 'Doğaçlama', 'Improvisation', 'Introduce one unexpected twist every few turns (new person joins, surprising fact, topic change).'],
];

// Interlocutor communication styles (master brief §XI) — layered on top of the scenario's character.
export const STYLES = [
  ['natural', 'Senaryodaki gibi', 'As in the scenario', ''],
  ['warm', 'Sıcak ve konuşkan', 'Warm and talkative', 'Communication style: warm, expressive, tells small personal stories, appreciates humour and personal interest.'],
  ['analytical', 'Analitik', 'Analytical', 'Communication style: precise and data-minded; asks for evidence, numbers and definitions; dislikes vague claims.'],
  ['dominant', 'Baskın', 'Dominant', 'Communication style: direct, decisive, interrupts, steers the conversation and respects people who hold their ground calmly.'],
  ['reserved', 'Çekingen', 'Reserved', 'Communication style: quiet, gives short answers, opens up only gradually to patient, genuine questions.'],
  ['sceptical', 'Şüpheci', 'Sceptical', 'Communication style: doubts claims, asks “how do you know?”, warms up only to honest, specific answers.'],
  ['distracted', 'Dalgın ve aceleci', 'Distracted and hurried', 'Communication style: busy, glances at the phone, loses interest in long answers; rewards brevity.'],
];

export function roleplay(el, { scenario, modeId = 'professional', styleId = 'natural', strategy = '', grounding = '', onDone, exportable = true }) {
  const lang = state.settings.lang;
  const mode = MODES.find((m) => m[0] === modeId) || MODES[1];
  const style = STYLES.find((x) => x[0] === styleId) || STYLES[0];
  const history = [];
  const sys = `You are role-playing a character in a conversation-practice simulator. Stay fully in character; never coach during the conversation.
SCENARIO: ${L(scenario.bgTr, scenario.bgEn)}
YOUR CHARACTER: ${L(scenario.who.tr, scenario.who.en)}
DIFFICULTY: ${mode[3]}
${style[3] ? style[3] + '\n' : ''}React naturally and specifically to what the user actually says: warm up if they build rapport, cool down if they are pushy, generic or self-centred. Keep replies short (1–4 sentences), like real speech. Speak ${lang === 'tr' ? 'Turkish' : 'English'}. If the user writes [END], reply only with a natural closing line.`;
  el.innerHTML = String(html`
    <div class="card"><div class="row between"><div><div class="caps">${L('Senaryo', 'Scenario')} · ${L(mode[1], mode[2])}${style[3] ? ' · ' + L(style[1], style[2]) : ''}</div><h3 style="margin-top:4px">${L(scenario.tr, scenario.en)}</h3></div><button class="btn small" id="end">${L('Bitir ve değerlendir', 'End & evaluate')}</button></div>
      <p class="small ink2">${L(scenario.bgTr, scenario.bgEn)}</p><p class="small"><strong>${L('Hedefin:', 'Your objective:')}</strong> ${L(scenario.goalTr, scenario.goalEn)}</p>
      <p class="small"><strong>${L('Karşındaki:', 'Your interlocutor:')}</strong> ${L(scenario.who.tr, scenario.who.en)}</p>
      ${strategy ? html`<p class="small"><strong>${L('Seçtiğin strateji:', 'Your chosen strategy:')}</strong> ${strategy}</p>` : ''}</div>
    <div class="chat" id="chat" style="margin-top:14px"></div>
    <div class="composer"><textarea class="input" id="msg" placeholder="${L('İlk sözünü yaz… (Enter gönderir, Shift+Enter yeni satır)', 'Say your first line… (Enter sends, Shift+Enter new line)')}"></textarea>${voiceInputSupport().ok ? html`<button class="btn rp-mic" id="rpMic" aria-label="${L('Sesle söyle', 'Say it')}" title="${L('Sesle söyle — söylediğin gönderilir', 'Say it — it is sent')}">${icon('mic')}</button>` : ''}<button class="btn primary" id="send" aria-label="${L('Gönder', 'Send')}">${icon('arrow')}</button></div>
    ${canSpeak() ? html`<label class="row small" style="gap:6px;margin-top:6px;align-items:center"><input type="checkbox" id="rpVoice" ${localStorage.getItem('v-rpvoice') === '0' ? '' : 'checked'}> ${L('Karakterin cevaplarını sesli oku', 'Read the character’s replies aloud')}</label>` : ''}
    <div class="row" style="gap:6px;margin-top:8px;flex-wrap:wrap"><button class="btn sm ghost" id="hint">${icon('bulb')}${L('İpucu iste', 'Ask for a hint')}</button><button class="btn sm ghost" id="undoTurn">${icon('undo')}${L('Son sözümü geri al', 'Take back my last line')}</button>${exportable ? html`<button class="btn sm ghost" id="export">${icon('download')}${L('Dökümü dışa aktar', 'Export transcript')}</button>` : ''}</div>
    <div id="hintBox"></div>
    <div id="eval"></div>`);
  const chat = $('#chat', el);
  const add = (role, text) => { const d = document.createElement('div'); d.className = 'msg ' + (role === 'user' ? 'user' : 'ai'); d.innerHTML = `<div class="who">${role === 'user' ? L('Sen', 'You') : L('Karakter', 'Character')}</div>${md(text)}`; chat.appendChild(d); d.scrollIntoView({ block: 'end', behavior: 'smooth' }); return d; };
  const send = async () => {
    const v = $('#msg', el).value.trim(); if (!v) return;
    if (!(await aiReady())) { toast(L('Yapay zekâ yapılandırılmadı — Yapay Zekâ Ayarları açılıyor.', 'AI is not configured — opening AI Settings.'), 'warn'); location.hash = '#/aisettings'; return; }
    $('#msg', el).value = '';
    const ub = add('user', v); history.push({ role: 'user', content: v });
    const fs = talkStats(v); if (fs.fillerTotal || fs.hedgeTotal) { const t = document.createElement('div'); t.className = 'tiny rp-flag'; t.textContent = [fs.fillerTotal ? `${fs.fillerTotal} ${L('dolgu', 'filler')}: ${Object.keys(fs.fillers).join(', ')}` : '', fs.hedgeTotal ? `${fs.hedgeTotal} ${L('çekingen', 'hedge')}: ${Object.keys(fs.hedges).join(', ')}` : ''].filter(Boolean).join(' · '); ub?.appendChild?.(t); }
    const d = add('ai', '…');
    try {
      const r = await ai({ system: sys, messages: history, maxTokens: 300, onText: (full) => { d.innerHTML = `<div class="who">${L('Karakter', 'Character')}</div>${md(full)}`; } });
      history.push({ role: 'assistant', content: r });
      if ($('#rpVoice', el)?.checked) speakText(r.replace(/[*_#>`]/g, ''), lang === 'en' ? 'en' : 'tr');
    } catch (e) { d.innerHTML = `<div class="notice bad">${e.message}</div>`; history.pop(); }
  };
  $('#send', el).onclick = send;
  $('#rpVoice', el)?.addEventListener('change', (e) => { try { localStorage.setItem('v-rpvoice', e.target.checked ? '1' : '0'); } catch {} if (!e.target.checked) stopSpeaking(); });
  $('#rpMic', el)?.addEventListener('click', async (e) => {
    const b = e.currentTarget; if (b.classList.contains('on')) return;
    stopSpeaking(); b.classList.add('on');
    const r = await listenOnce(lang === 'en' ? 'en' : 'tr', { timeoutMs: 30000 });
    b.classList.remove('on');
    if (r.ok) { const m = $('#msg', el); m.value = (m.value ? m.value.trim() + ' ' : '') + r.text; send(); }
    else if (r.reason !== 'cancel') toast(L('Ses algılanamadı; yazarak devam edebilirsin.', 'No speech captured; you can type.'), 'warn');
  });
  let feedback = '';
  // Coaching stays outside the conversation: the character never sees the hint request.
  $('#hint', el).onclick = async () => {
    const box = $('#hintBox', el);
    if (!(await aiReady())) { toast(L('Yapay zekâ yapılandırılmadı.', 'AI is not configured.'), 'warn'); return; }
    box.innerHTML = String(html`<div class="notice" style="margin-top:8px"><span class="spinner"></span></div>`);
    const tr = history.map((h) => `${h.role === 'user' ? 'USER' : 'CHARACTER'}: ${h.content}`).join('\n') || '(the conversation has not started)';
    try {
      const t = await ai({ system: 'You are VERBUM\'s Conversation Coach whispering one hint. Do not write the user\'s line for them in full; suggest a direction and at most one example phrase.', maxTokens: 220, prompt: `Objective: ${L(scenario.goalTr, scenario.goalEn)}\n${strategy ? 'Strategy: ' + strategy + '\n' : ''}TRANSCRIPT\n${tr}\n\nGive ONE short hint (2–3 sentences) for the user's next move.` });
      box.innerHTML = String(html`<div class="notice hint-box" style="margin-top:8px">${icon('bulb')}<div class="small">${raw(md(t))}<div class="tiny muted">${L('Koç ipucu · karakter bunu görmez', 'Coach hint · the character does not see this')}</div></div><button class="icon-btn sm" data-close aria-label="${L('Kapat', 'Close')}">${icon('x')}</button></div>`);
      box.querySelector('[data-close]').onclick = () => (box.innerHTML = '');
    } catch (e) { box.innerHTML = String(html`<div class="notice bad" style="margin-top:8px">${e.message}</div>`); }
  };
  $('#undoTurn', el).onclick = () => {
    const i = history.map((h) => h.role).lastIndexOf('user'); if (i < 0) return;
    const removed = history.splice(i); const msgs = chat.querySelectorAll('.msg'); for (let k = 0; k < removed.length && msgs.length - 1 - k >= 0; k++) msgs[msgs.length - 1 - k].remove();
    $('#msg', el).value = removed[0].content; $('#msg', el).focus();
  };
  $('#export', el) && ($('#export', el).onclick = () => {
    if (!history.length) { toast(L('Henüz dışa aktarılacak bir konuşma yok.', 'There is no conversation to export yet.'), 'warn'); return; }
    const body = `# ${L(scenario.tr, scenario.en)} — ${L(mode[1], mode[2])}\n\n${L('Tarih', 'Date')}: ${new Date().toLocaleString()}\n\n## ${L('Durum', 'Situation')}\n${L(scenario.bgTr, scenario.bgEn)}\n\n## ${L('Hedef', 'Objective')}\n${L(scenario.goalTr, scenario.goalEn)}\n\n## ${L('Döküm', 'Transcript')}\n\n` + history.map((h) => `**${h.role === 'user' ? L('Sen', 'You') : L('Karakter', 'Character')}:** ${h.content}`).join('\n\n') + (feedback ? `\n\n## ${L('Değerlendirme (AI)', 'Evaluation (AI)')}\n\n${feedback}` : '') + '\n';
    const name = `verbum-prova-${new Date().toISOString().slice(0, 10)}.md`;
    try { if (globalThis.VerbumAndroid?.share) globalThis.VerbumAndroid.share(name, body); else download(name, body, 'text/markdown'); toast(L('Döküm hazırlandı.', 'Transcript exported.'), 'ok', 1500); } catch (e) { toast(L('Dışa aktarılamadı: ', 'Could not export: ') + e.message, 'bad'); }
  });
  $('#msg', el).addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
  $('#end', el).onclick = async () => {
    if (history.filter((h) => h.role === 'user').length < 2) { toast(L('Değerlendirme için biraz daha konuş.', 'Talk a little more before evaluating.')); return; }
    const transcript = history.map((h) => `${h.role === 'user' ? 'USER' : 'CHARACTER'}: ${h.content}`).join('\n');
    const ev = $('#eval', el);
    ev.innerHTML = '<div class="card" style="margin-top:14px"></div>';
    const text = await runAI(ev.firstChild, {
      system: `You are VERBUM's Conversation Coach. Evaluate the USER only, from the transcript. Never infer personality or honesty. ${grounding ? 'When you name a technique from the user\'s books, use ONLY the techniques listed in GROUNDING and cite them exactly as given (book + number). Do not invent techniques or attribute ideas to the authors that are not in GROUNDING.' : ''}`,
      prompt: `Objective: ${L(scenario.goalTr, scenario.goalEn)}\n${style[3] ? 'Interlocutor style the user had to adapt to: ' + style[2] + '\n' : ''}${strategy ? 'Chosen strategy: ' + strategy + '\n' : ''}${grounding ? 'GROUNDING (source-derived techniques the user studied):\n' + grounding + '\n' : ''}\nTRANSCRIPT\n${transcript}\n\nReturn: (1) scores 1–5 with one-line reasons for clarity, appropriateness, listening, rapport, persuasive reasoning; (2) ${grounding ? 'which listed techniques the user actually applied (quote their line) and which would have helped' : 'what worked and what did not, quoting the user\'s lines'}; (3) three better alternative responses to the weakest moment; (4) two reflection questions; (5) one follow-up exercise.${style[3] ? ' Also say in one line how well the user adapted to the interlocutor\'s style.' : ''}`,
    });
    if (text) {
      feedback = text;
      await db.put('sessions', { id: uid('ses'), kind: 'conversation', scenario: scenario.id, mode: modeId, style: styleId, at: new Date().toISOString(), transcript, feedback: text });
      ev.insertAdjacentHTML('beforeend', String(html`<div class="row" style="margin-top:10px"><button class="btn" id="mk">${icon('bookmark')}${L('Bu senaryoyu tekrar planına ekle', 'Schedule this scenario for review')}</button></div>`));
      $('#mk', ev).onclick = async () => { await addCard({ kind: 'custom', ref: 'scenario:' + scenario.id, front: L('Senaryo: ', 'Scenario: ') + L(scenario.tr, scenario.en), back: L(scenario.goalTr, scenario.goalEn), deck: L('Senaryolar', 'Scenarios') }); toast(L('Planlandı.', 'Scheduled.'), 'ok'); };
      onDone && onDone(text);
    }
  };
}
