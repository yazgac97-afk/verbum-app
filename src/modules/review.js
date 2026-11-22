import { html, $, relDays, uid } from '../core/util.js';
import { L, state, toast, setContext } from '../core/state.js';
import { setActions } from '../ui/shortcuts.js';
import { icon, confirmBox, progressBar } from '../ui/components.js';
import { db } from '../core/db.js';
import { dueCards, grade, preview, learnState, STATE_LABEL, addCard, Rating } from '../srs/srs.js';

// 13 · MEMORY & REVIEW — FSRS queue (recognition and production), card browser, card editor.
export async function render(el, params) {
  if (params[0] === 'browse') return browse(el);
  if (params[0] === 'new') return editor(el);
  const due = await dueCards({ limit: 300 });
  const all = await db.all('cards');
  if (!due.length) {
    const next = all.map((c) => new Date(c.fsrs.due)).sort((a, b) => a - b)[0];
    el.innerHTML = String(html`<div class="hero"><h1>${L('Hafıza ve Tekrar', 'Memory & Review')}</h1></div>
      <div class="empty"><h3>${L('Şu an tekrar edilecek kart yok', 'Nothing due right now')}</h3><p>${all.length ? L(`Sıradaki kart ${relDays(next, 'tr')}.`, `Next card ${relDays(next, 'en')}.`) : L('Sözlükten, Akademi’den ya da Masterclass’tan kart ekle.', 'Add cards from the Lexicon, Academy or Masterclass.')}</p>
      <div class="row" style="justify-content:center"><a class="btn" href="#/review/browse">${L('Kartlara göz at', 'Browse cards')} (${all.length})</a><a class="btn" href="#/review/new">${icon('plus')}${L('Kart oluştur', 'Create card')}</a><a class="btn primary" href="#/academy/daily">${L('Yeni kelimeler', 'New words')}</a></div></div>`);
    return;
  }
  let i = 0, shown = false, t0 = Date.now(), done = 0, againN = 0;
  const show = () => {
    if (i >= due.length) { document.body.classList.remove('focus-mode'); el.innerHTML = String(html`<div class="empty"><h3>${L('Bugünlük tamam', 'Done for now')} · ${done}</h3><p>${againN ? L(`${againN} kart “Tekrar” ile yakında yeniden gelecek.`, `${againN} cards marked “Again” will return soon.`) : L('Hepsi planlandı.', 'All scheduled.')}</p><div class="row" style="justify-content:center"><a class="btn" href="#/review/browse">${L('Kartlar', 'Cards')}</a><a class="btn primary" href="#/today">${L('Bugün', 'Today')}</a></div></div>`); document.dispatchEvent(new Event('verbum:cards-changed')); return; }
    const c = due[i];
    // Production practice: for word cards, alternate direction (definition → word) to test active recall.
    const produce = c.kind === 'word' && c.back && c.fsrs.reps % 2 === 1;
    const front = produce ? c.back : c.front, back = produce ? c.front : c.back;
    shown = false; t0 = Date.now();
    const p = preview(c);
    setContext({ label: L('Tekrar', 'Review'), exercise: front, word: c.kind === 'word' ? c.front : undefined, lang: c.lang });
    el.innerHTML = String(html`<div class="player">
      <div class="player-top"><a class="icon-btn" href="#/review/browse" aria-label="${L('Kartlar', 'Cards')}">${icon('layers')}</a>${progressBar(i / due.length)}<span class="small muted nowrap">${i + 1}/${due.length}</span></div>
      <div class="row" style="gap:6px;margin-bottom:10px"><span class="eyebrow">${c.deck}</span><span class="badge plain">${L(...STATE_LABEL[learnState(c)])}</span>${produce ? html`<span class="badge b">${L('üretim', 'production')}</span>` : ''}</div>
      <div class="flash-wrap"><div class="flash" id="fc" role="button" tabindex="0" aria-label="${L('Kartı çevir', 'Flip card')}">
        <div class="face"><span class="face-label eyebrow">${L('Ön', 'Front')}</span><div class="${produce ? 'def' : 'headword xl'}" style="${produce ? '' : 'font-size:clamp(2rem,6vw,3.4rem)'}">${front}</div><div class="tiny muted" style="margin-top:20px">${L('Cevabı aklında kur, sonra çevir', 'Recall the answer, then flip')} · <kbd>Space</kbd></div></div>
        <div class="face back"><span class="face-label eyebrow">${L('Arka', 'Back')}</span><div class="${produce ? 'headword xl' : 'def'}" style="white-space:pre-wrap">${back || '—'}</div>${c.extra?.example ? html`<p class="small muted" style="margin-top:10px"><em>${c.extra.example}</em></p>` : ''}${c.extra?.src === 'AI' ? html`<div class="badge d" style="margin-top:10px">${L('AI üretimi', 'AI-generated')}</div>` : ''}</div>
      </div></div>
      <div class="grades" id="grades" style="visibility:hidden" role="group" aria-label="${L('Hatırlama notu', 'Recall grade')}">
        <button class="btn g1" data-r="1">${L('Tekrar', 'Again')} <kbd>1</kbd><small>${relDays(p[1], state.settings.lang)}</small></button>
        <button class="btn g2" data-r="2">${L('Zor', 'Hard')} <kbd>2</kbd><small>${relDays(p[2], state.settings.lang)}</small></button>
        <button class="btn g3" data-r="3">${L('İyi', 'Good')} <kbd>3</kbd><small>${relDays(p[3], state.settings.lang)}</small></button>
        <button class="btn g4" data-r="4">${L('Kolay', 'Easy')} <kbd>4</kbd><small>${relDays(p[4], state.settings.lang)}</small></button></div>
      <div class="player-controls"><button class="btn ghost sm" id="speakBtn">${icon('speaker')}${L('Sesli oku', 'Read aloud')} <kbd class="hide-m">${(state.settings.shortcuts.repeat || 'r').toUpperCase()}</kbd></button><button class="btn ghost sm" id="skipBtn">${icon('skip')}${L('Sonra', 'Later')}</button></div></div>`);
    const flip = () => { shown = !shown; $('#fc', el).classList.toggle('flipped', shown); $('#grades', el).style.visibility = shown ? 'visible' : 'hidden'; };
    $('#fc', el).onclick = flip;
    $('#fc', el).onkeydown = (e) => { if (e.key === 'Enter') flip(); };
    const doGrade = async (r) => { if (!shown) return; await grade(c, r, { ms: Date.now() - t0 }); done++; if (r === 1) againN++; i++; show(); };
    el.querySelectorAll('[data-r]').forEach((b) => (b.onclick = () => doGrade(Number(b.dataset.r))));
    const say = () => { const t = c.kind === 'word' ? c.front : (shown ? back : front); import('./shared.js').then((m) => m.speak(t, c.lang || 'tr')); };
    $('#speakBtn', el).onclick = say;
    $('#skipBtn', el).onclick = () => { due.push(due.splice(i, 1)[0]); show(); };
    setActions({ toggle: flip, pick: (k) => k <= 4 && doGrade(k), repeat: say, next: () => (shown ? doGrade(3) : flip()) });
  };
  document.body.classList.add('focus-mode');
  show();
}

async function browse(el) {
  const all = (await db.all('cards')).sort((a, b) => new Date(a.fsrs.due) - new Date(b.fsrs.due));
  const decks = [...new Set(all.map((c) => c.deck))];
  el.innerHTML = String(html`<a class="btn ghost small" href="#/review">${icon('back')}${L('Tekrar', 'Review')}</a>
    <div class="hero row between"><h1>${L('Kartlar', 'Cards')} <span class="muted">(${all.length})</span></h1><a class="btn" href="#/review/new">${icon('plus')}${L('Kart oluştur', 'Create card')}</a></div>
    <div class="row" style="margin-bottom:12px;gap:8px"><input class="input" id="fq" data-search placeholder="${L('Kartlarda ara…', 'Search cards…')}" style="max-width:280px"><select class="input" id="deck" style="width:auto"><option value="">${L('Tüm desteler', 'All decks')}</option>${decks.map((d) => html`<option>${d}</option>`)}</select></div>
    <div class="card" id="list"></div>`);
  const draw = () => {
    const d = $('#deck', el).value, fq = $('#fq', el).value.trim().toLocaleLowerCase();
    $('#list', el).innerHTML = String(html`${all.filter((c) => (!d || c.deck === d) && (!fq || (c.front + ' ' + c.back).toLocaleLowerCase().includes(fq))).map((c) => html`<div class="list-row"><div class="grow"><strong>${c.front}</strong><div class="small ink2 clamp2">${c.back}</div></div><span class="badge">${L(...STATE_LABEL[learnState(c)])}</span><span class="tiny muted" style="width:90px;text-align:right">${relDays(c.fsrs.due, state.settings.lang)}</span><button class="icon-btn" data-del="${c.id}" aria-label="${L('Sil', 'Delete')}">${icon('trash')}</button></div>`)}`);
    el.querySelectorAll('[data-del]').forEach((b) => (b.onclick = async () => { if (await confirmBox(L('Kart silinsin mi?', 'Delete this card?'))) { await db.del('cards', b.dataset.del); const k = all.findIndex((x) => x.id === b.dataset.del); all.splice(k, 1); draw(); document.dispatchEvent(new Event('verbum:cards-changed')); } }));
  };
  $('#deck', el).onchange = draw; $('#fq', el).oninput = draw; draw();
}

function editor(el) {
  el.innerHTML = String(html`<a class="btn ghost small" href="#/review">${icon('back')}${L('Tekrar', 'Review')}</a>
    <div class="hero"><h1>${L('Kart oluştur', 'Create card')}</h1></div>
    <div class="card stack"><label class="field"><span>${L('Ön yüz', 'Front')}</span><textarea class="input" id="f"></textarea></label><label class="field"><span>${L('Arka yüz', 'Back')}</span><textarea class="input" id="b"></textarea></label>
      <label class="field"><span>${L('Tür', 'Type')}</span><select class="input" id="k"><option value="custom">${L('Serbest', 'Custom')}</option><option value="word">${L('Kelime', 'Word')}</option><option value="etymology">${L('Etimoloji', 'Etymology')}</option><option value="rhetoric">${L('Retorik', 'Rhetoric')}</option><option value="sentence">${L('Cümle yeniden kurma', 'Sentence reconstruction')}</option></select></label>
      <label class="field"><span>${L('Deste', 'Deck')}</span><input class="input" id="d" value="${L('Kişisel', 'Personal')}"></label>
      <button class="btn primary" id="save">${L('Kaydet', 'Save')}</button></div>`);
  $('#save', el).onclick = async () => { const f = $('#f', el).value.trim(), b = $('#b', el).value.trim(); if (!f) return; await addCard({ kind: $('#k', el).value, front: f, back: b, deck: $('#d', el).value || 'Personal' }); toast(L('Kaydedildi.', 'Saved.'), 'ok'); $('#f', el).value = ''; $('#b', el).value = ''; document.dispatchEvent(new Event('verbum:cards-changed')); };
}
