// Review-side UI for memory aids: the per-card keyword hint and the memory-chain pages (#/review/chain).
import { html, raw, $, $$, esc, relDays } from '../core/util.js';
import { L, state, toast } from '../core/state.js';
import { icon, spinner, modal } from '../ui/components.js';
import { db } from '../core/db.js';
import { aiReady, AIError } from '../ai/client.js';
import { isWordCard, setMnemo, normMnemo, generateMnemo, generateChain, saveChain, listChains } from '../srs/mnemonic.js';
import { check } from '../academies/kit.js';

const srcLabel = (m) => (m.src === 'user' ? html`<span class="badge b">${L('Senin ipucun', 'Your hint')}</span>` : html`<span class="badge d" title="${L('AI yazdı; köken notu varsa doğrulanmamıştır', 'Written by AI; any origin note is unverified')}">${L('AI ipucu', 'AI hint')}</span>`);

/** Front-of-card cue: only the sound bridge (it points to the image without giving the answer away). */
export function cueHtml(card) {
  const m = card.extra?.mnemo;
  if (!m) return '';
  return html`<button class="btn ghost sm mn-cue" id="mnCue" type="button" aria-expanded="false">${icon('bulb')}${L('Ses köprüsü', 'Sound bridge')}</button><div class="mn-cue-out small" id="mnCueOut" hidden><b>${m.keyword}</b>${m.sound ? html` <span class="muted">· ${m.sound}</span>` : ''}</div>`;
}
export function bindCue(root) {
  const b = $('#mnCue', root); if (!b) return;
  b.onclick = (e) => { e.stopPropagation(); const o = $('#mnCueOut', root); o.hidden = !o.hidden; b.setAttribute('aria-expanded', String(!o.hidden)); };
}

/** Back-of-card panel: the full keyword mnemonic, with create / regenerate / edit / delete. */
export function panelHtml(card) {
  if (!isWordCard(card)) return '';
  const m = card.extra?.mnemo;
  return html`<section class="mn-panel" aria-label="${L('Hafıza ipucu', 'Memory hint')}">
    <div class="row between" style="align-items:center;gap:8px"><span class="eyebrow">${icon('brain')} ${L('Hafıza ipucu', 'Memory hint')}</span>${m ? srcLabel(m) : ''}</div>
    ${m ? html`<div class="mn-bridge"><span lang="${card.lang || 'tr'}"><b>${card.front}</b></span> ≈ <b>${m.keyword}</b>${m.sound ? html` <span class="muted small">(${m.sound})</span>` : ''}</div>
      <p class="mn-image">${m.image}</p>${m.etym ? html`<p class="tiny muted">${L('Köken notu (doğrulanmadı)', 'Origin note (unverified)')}: ${m.etym}</p>` : ''}`
      : html`<p class="small muted">${L('Bu kart için henüz ipucu yok. Anahtar kelime yöntemi: kelimeye ses olarak benzeyen tanıdık bir Türkçe kelime bul, sonra onu anlamla birleştiren canlı bir sahne hayal et.', 'No hint for this card yet. Keyword method: find a familiar Turkish word that sounds like it, then imagine one vivid scene that joins it to the meaning.')}</p>`}
    <div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn sm" data-mn="gen" type="button">${icon('spark')}${m ? L('Yeni ipucu üret', 'New hint') : L('İpucu üret (AI)', 'Create hint (AI)')}</button><button class="btn sm ghost" data-mn="edit" type="button">${icon('edit')}${m ? L('Düzenle', 'Edit') : L('Kendim yazayım', 'Write my own')}</button>${m ? html`<button class="btn sm ghost" data-mn="del" type="button">${icon('trash')}${L('Kaldır', 'Remove')}</button>` : ''}${card.extra?.chain ? html`<a class="btn sm ghost" href="#/review/chain/${card.extra.chain}">${icon('tree')}${L('Zincirini aç', 'Open its chain')}</a>` : ''}</div>
    <div class="mn-out"></div></section>`;
}
export function bindPanel(root, card, rerender) {
  const box = $('.mn-panel', root); if (!box) return;
  const out = $('.mn-out', box);
  box.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-mn]'); if (!b) return;
    e.stopPropagation();
    const act = b.dataset.mn;
    if (act === 'gen') {
      if (!(await aiReady())) { out.innerHTML = String(html`<div class="notice warn small">${L('AI yapılandırılmadı. İpucunu kendin yazabilir ya da', 'AI is not configured. Write your own hint or')} <a href="#/aisettings">${L('AI’yı yapılandırabilirsin', 'configure AI')}</a>.</div>`); return; }
      b.disabled = true; out.innerHTML = String(spinner(L('İpucu yazılıyor…', 'Writing a hint…')));
      try { const m = await generateMnemo(card); card.extra = { ...(card.extra || {}), mnemo: m }; rerender(); }
      catch (err) { out.innerHTML = String(html`<div class="notice bad small">${err instanceof AIError && err.code === 'INVALID_RESPONSE' ? L('AI kullanılabilir bir ipucu yazamadı (görüntü ses köprüsünü içermiyordu). Tekrar dene ya da kendin yaz.', 'The AI could not write a usable hint (the image did not contain the sound bridge). Try again or write your own.') : err.message}</div>`); b.disabled = false; }
    }
    if (act === 'edit') editMnemo(card, () => rerender());
    if (act === 'del') { await setMnemo(card.id, null); if (card.extra) delete card.extra.mnemo; rerender(); }
  });
}
export function editMnemo(card, done) {
  const m = card.extra?.mnemo || {};
  const dlg = modal(`<h3 style="margin-top:0">${esc(L('Hafıza ipucu', 'Memory hint'))} — ${esc(card.front)}</h3>
    <p class="small muted">${esc(L('1) Kelimeye ses olarak benzeyen tanıdık bir Türkçe kelime seç. 2) Bu kelimeyi anlamla birleştiren tek, canlı, biraz absürt bir sahne yaz. Kendi uydurduğun görüntü en iyi akılda kalandır.', '1) Pick a familiar Turkish word that sounds like it. 2) Write one vivid, slightly absurd scene joining it to the meaning. A picture you make up yourself sticks best.'))}</p>
    <p class="small"><b>${esc(L('Anlam', 'Meaning'))}:</b> ${esc(String(card.back).slice(0, 200))}</p>
    <label class="field"><span>${esc(L('Ses köprüsü (benzeyen kelime)', 'Sound bridge (sound-alike word)'))}</span><input class="input" id="mnK" value="${esc(m.keyword || '')}"></label>
    <label class="field"><span>${esc(L('Ses benzerliği (isteğe bağlı)', 'How it sounds alike (optional)'))}</span><input class="input" id="mnS" value="${esc(m.sound || '')}"></label>
    <label class="field"><span>${esc(L('Görüntü / sahne', 'Image / scene'))}</span><textarea class="input" id="mnI" rows="3">${esc(m.image || '')}</textarea></label>
    <div class="row" style="justify-content:flex-end;gap:8px;margin-top:12px"><button class="btn" data-close>${esc(L('Vazgeç', 'Cancel'))}</button><button class="btn primary" id="mnOk">${esc(L('Kaydet', 'Save'))}</button></div>`, { label: L('Hafıza ipucu', 'Memory hint') });
  $('#mnOk', dlg.el).onclick = async () => {
    const keyword = $('#mnK', dlg.el).value.trim(), image = $('#mnI', dlg.el).value.trim();
    if (!keyword || !image) { toast(L('Ses köprüsü ve görüntü gerekli.', 'A sound bridge and an image are needed.'), 'warn'); return; }
    const mn = normMnemo({ keyword, sound: $('#mnS', dlg.el).value, image, etym: '' }, 'user');
    await setMnemo(card.id, mn); card.extra = { ...(card.extra || {}), mnemo: mn };
    dlg.dismiss(); toast(L('İpucu kaydedildi.', 'Hint saved.'), 'ok'); done?.();
  };
}

// ─────────────── Memory chains (#/review/chain[/new|/<id>[/test]]) ───────────────
const stepHtml = (s, lang, reveal = true) => esc(s).replace(/\[\[([^\]]+)\]\]/g, (_, w) => (reveal ? `<mark class="mn-w" lang="${esc(lang)}">${w}</mark>` : '<span class="gap">____</span>'));
export async function chains(el, params) {
  if (params[1] === 'new') return newChain(el);
  if (params[1]) return chainView(el, params[1], params[2] === 'test');
  const list = await listChains();
  globalThis.verbumCrumb?.(L('Hafıza zincirleri', 'Memory chains'));
  el.innerHTML = String(html`<a class="btn ghost sm" href="#/review">${icon('back')}${L('Tekrar', 'Review')}</a>
    <div class="hero"><h1>${L('Hafıza zincirleri', 'Memory chains')}</h1><p class="lede">${L('Aynı gün öğrendiğin kelimeleri sırayla tek bir hikâyede birbirine bağlar: her kelime bir sonrakine “kapı açar”. Zinciri baştan sona yürüyerek bütün kelimeleri birlikte hatırlarsın.', 'Links the words you learned on the same day into one story in order: each word “opens the door” to the next. Walk the chain from start to end to recall all of them together.')}</p></div>
    <a class="btn primary" href="#/review/chain/new">${icon('plus')}${L('Yeni zincir', 'New chain')}</a>
    <div class="card" style="margin-top:12px" id="bulk"></div>
    <div class="card" style="margin-top:12px">${list.length ? list.map((c) => html`<a class="list-row" href="#/review/chain/${c.id}"><span class="grow"><b>${c.title || L('Zincir', 'Chain')}</b><div class="small muted">${c.words.join(' → ')}</div></span><span class="tiny muted">${relDays(c.at, state.settings.lang)}</span></a>`) : html`<p class="muted small">${L('Henüz zincir yok.', 'No chains yet.')}</p>`}</div>`);
  bulkHints($('#bulk', el));
}
// Existing word cards without a hint: create them in one go, with progress and a stop button.
async function bulkHints(box) {
  const missing = (await db.all('cards')).filter((c) => isWordCard(c) && !c.extra?.mnemo);
  const ready = await aiReady();
  box.innerHTML = String(html`<div class="eyebrow">${L('Kelime kartlarındaki ipuçları', 'Hints on your word cards')}</div><p class="small">${missing.length ? L(`${missing.length} kelime kartında henüz hafıza ipucu yok.`, `${missing.length} word cards have no memory hint yet.`) : L('Bütün kelime kartlarında ipucu var.', 'Every word card has a hint.')}</p>
    ${missing.length && ready ? html`<div class="row" style="gap:8px"><button class="btn sm" id="bGo">${icon('spark')}${L(`Eksik ${missing.length} ipucunu üret`, `Create the ${missing.length} missing hints`)}</button><button class="btn sm ghost" id="bStop" hidden>${L('Durdur', 'Stop')}</button><span class="small muted" id="bSt"></span></div><p class="tiny muted">${L('Kart başına bir küçük AI isteği gider (kendi anahtarınla).', 'One small AI request per card (with your own key).')}</p>` : missing.length ? html`<p class="tiny muted">${L('Toplu üretim için AI gerekir; tek tek kendi ipucunu tekrar ekranında yazabilirsin.', 'Bulk creation needs AI; you can write hints one by one on the review screen.')}</p>` : ''}`);
  let stop = false;
  $('#bGo', box)?.addEventListener('click', async (e) => {
    e.target.disabled = true; $('#bStop', box).hidden = false; let ok = 0, bad = 0;
    for (const [i, c] of missing.entries()) {
      if (stop) break;
      $('#bSt', box).textContent = `${i + 1}/${missing.length} · ${c.front}`;
      try { await generateMnemo(c); ok++; } catch (err) { bad++; if (err instanceof AIError && !['INVALID_RESPONSE'].includes(err.code)) { $('#bSt', box).textContent = err.message; break; } }
    }
    $('#bStop', box).hidden = true;
    toast(L(`${ok} ipucu yazıldı${bad ? `, ${bad} kart atlandı` : ''}.`, `${ok} hints written${bad ? `, ${bad} cards skipped` : ''}.`), ok ? 'ok' : 'warn');
    bulkHints(box);
  });
  $('#bStop', box)?.addEventListener('click', () => { stop = true; });
}
async function newChain(el) {
  const since = Date.now() - 7 * 864e5;
  const cards = (await db.all('cards')).filter((c) => isWordCard(c) && new Date(c.created).getTime() >= since).sort((a, b) => b.created.localeCompare(a.created));
  const today = new Date().toISOString().slice(0, 10);
  const ready = await aiReady();
  el.innerHTML = String(html`<a class="btn ghost sm" href="#/review/chain">${icon('back')}${L('Zincirler', 'Chains')}</a><h2>${L('Yeni hafıza zinciri', 'New memory chain')}</h2>
    ${cards.length < 2 ? html`<div class="empty"><p>${L('Son 7 günde en az 2 kelime kartı gerekir.', 'At least 2 word cards from the last 7 days are needed.')}</p></div>` : html`
    <p class="small">${L('3–8 kelime seç (en verimli aralık). Sıra, listedeki sıradır.', 'Pick 3–8 words (the most effective range). The order is the list order.')}</p>
    <div class="card">${cards.map((c, i) => html`<label class="list-row" style="cursor:pointer"><input type="checkbox" data-c="${c.id}" ${c.created.slice(0, 10) === today && i < 8 ? 'checked' : ''}><span class="grow"><b lang="${c.lang}">${c.front}</b><div class="small muted clamp2">${c.back}</div></span><span class="tiny muted">${relDays(c.created, state.settings.lang)}</span></label>`)}</div>
    <div class="row" style="gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn primary" id="gen" ${ready ? '' : 'disabled'}>${icon('spark')}${L('AI zinciri yazsın', 'Let the AI write the chain')}</button><button class="btn" id="own">${icon('edit')}${L('Kendim yazayım', 'Write it myself')}</button><span class="small muted" id="cnt"></span></div>${ready ? '' : html`<p class="tiny muted">${L('AI yapılandırılmadığı için zinciri kendin yazabilirsin.', 'AI is not configured, so you can write the chain yourself.')}</p>`}<div id="out"></div>`}`);
  const picked = () => $$('[data-c]', el).filter((x) => x.checked).map((x) => cards.find((c) => c.id === x.dataset.c));
  const upd = () => { const n = picked().length; const c = $('#cnt', el); if (c) c.textContent = L(`${n} kelime seçili`, `${n} selected`); };
  $$('[data-c]', el).forEach((x) => (x.onchange = upd)); upd();
  const valid = (sel) => { if (sel.length < 2 || sel.length > 10) { toast(L('2–10 kelime seç.', 'Pick 2–10 words.'), 'warn'); return false; } return true; };
  $('#gen', el)?.addEventListener('click', async (e) => {
    const sel = picked(); if (!valid(sel)) return;
    e.target.disabled = true; $('#out', el).innerHTML = String(spinner(L('Zincir yazılıyor…', 'Writing the chain…')));
    try { const ch = await generateChain(sel); location.hash = `#/review/chain/${ch.id}`; }
    catch (err) { $('#out', el).innerHTML = String(html`<div class="notice bad">${err instanceof AIError && err.code === 'INVALID_RESPONSE' ? L('AI her kelimeyi doğru sırayla içeren bir zincir yazamadı; tekrar dene ya da kendin yaz.', 'The AI could not write a chain containing every word in order; try again or write it yourself.') : err.message}</div>`); e.target.disabled = false; }
  });
  $('#own', el)?.addEventListener('click', () => {
    const sel = picked(); if (!valid(sel)) return;
    $('#out', el).innerHTML = String(html`<div class="card stack" style="margin-top:12px"><p class="small">${L('Her kelime için bir cümle yaz; cümle kelimeyi içersin ve bir sonrakine bağlansın.', 'Write one sentence per word; it must contain the word and lead into the next one.')}</p><input class="input" id="ttl" placeholder="${L('Başlık', 'Title')}" aria-label="${L('Başlık', 'Title')}">
      ${sel.map((c, i) => html`<label class="field"><span>${i + 1}. <b lang="${c.lang}">${c.front}</b> — <span class="muted">${String(c.back).slice(0, 80)}</span></span><textarea class="input" rows="2" data-st="${i}"></textarea></label>`)}<button class="btn primary" id="sv">${L('Zinciri kaydet', 'Save the chain')}</button></div>`);
    $('#sv', el).onclick = async () => {
      const steps = sel.map((c, i) => $(`[data-st="${i}"]`, el).value.trim());
      const miss = steps.findIndex((s, i) => !s.toLocaleLowerCase('tr-TR').includes(sel[i].front.toLocaleLowerCase('tr-TR')));
      if (miss >= 0) { toast(L(`${miss + 1}. cümle “${sel[miss].front}” kelimesini içermeli.`, `Sentence ${miss + 1} must contain “${sel[miss].front}”.`), 'warn'); return; }
      const marked = steps.map((s, i) => { const w = sel[i].front, k = s.toLocaleLowerCase('tr-TR').indexOf(w.toLocaleLowerCase('tr-TR')); return s.slice(0, k) + '[[' + s.slice(k, k + w.length) + ']]' + s.slice(k + w.length); });
      const ch = await saveChain(sel, $('#ttl', el).value.trim(), marked, 'user'); location.hash = `#/review/chain/${ch.id}`;
    };
  });
}
async function chainView(el, id, test) {
  const ch = await db.get('sessions', id);
  if (!ch || ch.kind !== 'mchain') { el.innerHTML = String(html`<a class="btn ghost sm" href="#/review/chain">${icon('back')}${L('Zincirler', 'Chains')}</a><p>${L('Zincir bulunamadı.', 'Chain not found.')}</p>`); return; }
  const cards = await Promise.all(ch.cards.map((cid) => db.get('cards', cid)));
  const lang = cards.find(Boolean)?.lang || 'tr';
  globalThis.verbumCrumb?.(`${L('Hafıza zinciri', 'Memory chain')} · ${ch.title || ''}`.replace(/ · $/, ''));
  el.innerHTML = String(html`<a class="btn ghost sm" href="#/review/chain">${icon('back')}${L('Zincirler', 'Chains')}</a>
    <div class="row between" style="align-items:center;gap:8px;flex-wrap:wrap"><h2>${ch.title || L('Hafıza zinciri', 'Memory chain')}</h2>${ch.src === 'ai' ? html`<span class="badge d">${L('AI yazdı', 'Written by AI')}</span>` : html`<span class="badge b">${L('Senin zincirin', 'Your chain')}</span>`}</div>
    <div class="seg" style="margin-bottom:12px"><a class="seg-a ${test ? '' : 'on'}" href="#/review/chain/${id}">${L('Oku', 'Read')}</a><a class="seg-a ${test ? 'on' : ''}" href="#/review/chain/${id}/test">${L('Zinciri yürü (sına)', 'Walk the chain (test)')}</a></div>
    <ol class="mn-chain">${ch.steps.map((s, i) => html`<li><p>${raw(stepHtml(s, lang, !test))}</p>${test ? html`<form class="row mn-t" data-i="${i}" style="gap:6px"><input class="input sm grow" lang="${lang}" autocomplete="off" autocapitalize="none" aria-label="${L('Kelime', 'Word')} ${i + 1}"><button class="btn sm">${L('Kontrol', 'Check')}</button></form><div class="tiny" data-fb="${i}"></div>` : html`<div class="tiny muted">${cards[i] ? String(cards[i].back).slice(0, 140) : ''}</div>`}</li>`)}</ol>
    ${test ? html`<p class="small muted">${L('Hikâyeyi baştan yürü; her boşluğa o sahnedeki kelimeyi yaz.', 'Walk the story from the start; type the word that belongs in each scene.')}</p>` : ''}`);
  $$('.mn-t', el).forEach((f) => (f.onsubmit = (e) => {
    e.preventDefault(); const i = Number(f.dataset.i), v = $('input', f).value, w = ch.words[i];
    const r = check(v, w, lang); const fb = $(`[data-fb="${i}"]`, el);
    fb.innerHTML = r.ok ? String(html`<span style="color:var(--ok)">✓ ${w}</span>`) : r.accentOnly ? String(html`<span style="color:var(--warn)">${L('Aksan', 'Accent')}: ${w}</span>`) : String(html`<span style="color:var(--bad)">${L('Doğrusu', 'Answer')}: ${w}</span>`);
    const next = $(`.mn-t[data-i="${i + 1}"] input`, el); if (next) next.focus();
  }));
}
