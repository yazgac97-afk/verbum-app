import { html, $, uid, todayKey, shuffle } from '../core/util.js';
import { L, toast, setContext } from '../core/state.js';
import { icon, srcBadge } from '../ui/components.js';
import { db } from '../core/db.js';
import { listenOnce, voiceInputSupport, speakText, canSpeak } from '../core/speech.js';
import { BOZUK, SOYLEYIS, IFADE } from '../data/dogru.js';
import { SPEAKING_TOPICS } from '../data/curriculum.js';
import { recorderUI } from './speak.js';
import { talkStats } from '../core/talkstats.js';

// v1.0 — DOĞRU TÜRKÇE: expression faults, commonly mis-said words and a phrase bank for speaking,
// each with an out-loud drill.
const norm = (s) => String(s || '').toLocaleLowerCase('tr-TR').replace(/[^\p{L}\d\s]/gu, ' ').replace(/\s+/g, ' ').trim();
const KATS = [...new Set(BOZUK.map((b) => b.kat))];
const REG = { g: 'günlük', r: 'resmî / iş', n: 'her ortamda' };

export async function render(el, params) {
  const v = params[0];
  if (v === 'bozuk') return bozuk(el);
  if (v === 'soyleyis') return soyleyis(el);
  if (v === 'ifade') return ifade(el, params[1]);
  if (v === 'quiz') return quiz(el);
  if (v === 'soyle') return sayRight(el);
  if (v === 'kullan') return usePhrases(el);
  return home(el);
}

async function home(el) {
  setContext({ label: L('Doğru Türkçe', 'Correct Turkish') });
  const ses = (await db.byIndex('sessions', 'kind', 'dogru')).sort((a, b) => b.at.localeCompare(a.at));
  el.innerHTML = String(html`<div class="hero"><div class="eyebrow">${L('Dil', 'Language')}</div><h1>${L('Doğru Türkçe', 'Correct Turkish')}</h1>
      <p class="lede">${L('Konuşmayı bozan anlatım hataları, sık yanlış söylenen kelimeler ve konuşmayı akıcı bağlayan ifadeler. Okuyup geçme: her bölümün sesli bir alıştırması var.', 'Expression faults, commonly mis-said words and a phrase bank — each with an out-loud drill.')}</p></div>
    <div class="grid g3">
      <a class="card hover ik-drill" href="#/dogru/quiz"><span class="hc-ic">${icon('goal')}</span><h3>${L('Hatayı bul', 'Spot the error')}</h3><p class="small ink2">${L('10 soru: hangi cümlede anlatım bozukluğu var, hangi söyleyiş doğru?', '10 questions on faults and pronunciation.')}</p></a>
      <a class="card hover ik-drill" href="#/dogru/soyle"><span class="hc-ic">${icon('mic')}</span><h3>${L('Doğrusunu söyle', 'Say it right')}</h3><p class="small ink2">${L('Bozuk cümleyi gör, düzeltilmiş hâlini sesli söyle.', 'See a faulty sentence, say the corrected one.')}</p></a>
      <a class="card hover ik-drill" href="#/dogru/kullan"><span class="hc-ic">${icon('chat')}</span><h3>${L('İfadeleri konuşmada kullan', 'Use the phrases')}</h3><p class="small ink2">${L('Üç bağlayıcı ifade verilir; 60 saniyelik konuşmanda hepsini kullan. Hangisini kullandığın otomatik bulunur.', 'Use three given phrases in a 60-second talk; detected automatically.')}</p></a>
    </div>
    <div class="grid g3" style="margin-top:var(--s-4)">
      <a class="card hover" href="#/dogru/bozuk"><div class="caps">${BOZUK.length} ${L('örnek', 'examples')}</div><h3 style="margin-top:6px">${L('Anlatım bozuklukları', 'Expression faults')}</h3><p class="small ink2">${KATS.join(' · ')}</p></a>
      <a class="card hover" href="#/dogru/soyleyis"><div class="caps">${SOYLEYIS.length} ${L('kelime', 'words')}</div><h3 style="margin-top:6px">${L('Sık yanlış söylenenler', 'Often mis-said')}</h3><p class="small ink2">${SOYLEYIS.slice(0, 6).map((x) => x[0]).join(', ')}…</p></a>
      <a class="card hover" href="#/dogru/ifade"><div class="caps">${IFADE.reduce((a, c) => a + c.items.length, 0)} ${L('ifade', 'phrases')}</div><h3 style="margin-top:6px">${L('İfade bankası', 'Phrase bank')}</h3><p class="small ink2">${IFADE.map((c) => c.t).slice(0, 5).join(' · ')}…</p></a>
    </div>
    ${ses.length ? html`<div class="section-title"><h2>${L('Son çalışmaların', 'Recent practice')}</h2></div><div class="stack">${ses.slice(0, 5).map((s) => html`<div class="card row between"><span><b>${s.title}</b><br><span class="tiny muted">${new Date(s.at).toLocaleString('tr-TR')}</span></span><span class="chip">${s.score}/${s.max}</span></div>`)}</div>` : ''}`);
}

const back = () => html`<a class="btn ghost small" href="#/dogru">${icon('back')}${L('Doğru Türkçe', 'Correct Turkish')}</a>`;

function bozuk(el) {
  globalThis.verbumCrumb?.(L('Anlatım bozuklukları', 'Expression faults'));
  el.innerHTML = String(html`${back()}<div class="hero" style="margin-top:var(--s-3)"><h1>${L('Anlatım bozuklukları', 'Expression faults')}</h1><p class="lede">${L('Konuşurken en sık duyulan bozukluklar. Her birinde yanlışı, doğrusunu ve nedenini görürsün.', 'The most common faults in speech, with the correct form and why.')}</p></div>
    ${KATS.map((k) => html`<div class="section-title"><h2>${k}</h2></div><div class="stack">${BOZUK.filter((b) => b.kat === k).map((b) => html`<div class="card dg-row"><div class="dg-w"><del>${b.yanlis}</del></div><div class="dg-r">${icon('arrow')} <b>${b.dogru}</b>${canSpeak() ? html` <button class="icon-btn sm" data-say="${b.dogru}" aria-label="${L('Dinle', 'Listen')}">${icon('speaker')}</button>` : ''}</div><div class="small ink2">${b.neden}</div></div>`)}</div>`)}
    <div class="btn-row" style="margin-top:var(--s-4)"><a class="btn primary" href="#/dogru/soyle">${icon('mic')}${L('Sesli alıştırma', 'Out-loud drill')}</a><a class="btn" href="#/dogru/quiz">${L('Hatayı bul', 'Spot the error')}</a></div>`);
  el.querySelectorAll('[data-say]').forEach((b) => (b.onclick = () => speakText(b.dataset.say, 'tr')));
}

function soyleyis(el) {
  globalThis.verbumCrumb?.(L('Sık yanlış söylenenler', 'Often mis-said'));
  el.innerHTML = String(html`${back()}<div class="hero" style="margin-top:var(--s-3)"><h1>${L('Sık yanlış söylenenler', 'Often mis-said words')}</h1><p class="lede">${L('Doğru biçimler TDK Yazım Kılavuzu’na göredir. Sözlükte açmak için kelimeye dokun.', 'Correct forms per the TDK spelling guide. Tap to open in the Lexicon.')}</p></div>
    <div class="card"><table class="sp-cmp dg-t"><thead><tr><th>${L('Doğru', 'Correct')}</th><th>${L('Yanlış', 'Wrong')}</th><th></th></tr></thead><tbody>${SOYLEYIS.map(([d, y]) => html`<tr><td><a href="#/lexicon/${encodeURIComponent(d)}/tr"><b>${d}</b></a></td><td><del>${y}</del></td><td>${canSpeak() ? html`<button class="icon-btn sm" data-say="${d}" aria-label="${L('Dinle', 'Listen')}: ${d}">${icon('speaker')}</button>` : ''}</td></tr>`)}</tbody></table>
    <p class="tiny muted" style="margin-top:8px">${srcBadge('A', 'TDK')} ${L('Kaynak: TDK Güncel Türkçe Sözlük ve Yazım Kılavuzu (sozluk.gov.tr). Sözlük sayfasında kelimenin kaydı canlı olarak kontrol edilir.', 'Source: TDK dictionary and spelling guide; checked live on the Lexicon page.')}</p></div>`);
  el.querySelectorAll('[data-say]').forEach((b) => (b.onclick = () => speakText(b.dataset.say, 'tr')));
}

function ifade(el, id) {
  globalThis.verbumCrumb?.(L('İfade bankası', 'Phrase bank'));
  const cats = id ? IFADE.filter((c) => c.id === id) : IFADE;
  el.innerHTML = String(html`${back()}<div class="hero" style="margin-top:var(--s-3)"><h1>${L('İfade bankası', 'Phrase bank')}</h1><p class="lede">${L('Konuşmanı bağlayan, düşünmek için zaman kazandıran ve net kapatan kalıplar. “yani, şey” yerine bunları kullan.', 'Phrases that link, buy thinking time and close clearly — use them instead of fillers.')}</p></div>
    <div class="chips" style="margin-bottom:var(--s-3)"><a class="chip ${!id ? 'on' : ''}" href="#/dogru/ifade">${L('Tümü', 'All')}</a>${IFADE.map((c) => html`<a class="chip ${id === c.id ? 'on' : ''}" href="#/dogru/ifade/${c.id}">${c.t}</a>`)}</div>
    ${cats.map((c) => html`<div class="section-title"><h2>${c.t}</h2></div><div class="grid gauto">${c.items.map(([t, r]) => html`<div class="card dg-ph"><p class="serif" style="margin:0;font-size:var(--t-md)">${t}</p><div class="row between" style="margin-top:6px"><span class="tiny muted">${REG[r]}</span>${canSpeak() ? html`<button class="icon-btn sm" data-say="${t.replace(/…/g, '')}" aria-label="${L('Dinle', 'Listen')}">${icon('speaker')}</button>` : ''}</div></div>`)}</div>`)}
    <div class="btn-row" style="margin-top:var(--s-4)"><a class="btn primary" href="#/dogru/kullan">${icon('mic')}${L('Konuşmada kullan', 'Use them in a talk')}</a></div>`);
  el.querySelectorAll('[data-say]').forEach((b) => (b.onclick = () => speakText(b.dataset.say, 'tr')));
}

async function save(title, score, max, items) { await db.put('sessions', { id: uid('ses'), kind: 'dogru', at: new Date().toISOString(), day: todayKey(), title, score, max, items }); }

function quiz(el) {
  globalThis.verbumCrumb?.(L('Hatayı bul', 'Spot the error'));
  const qs = [];
  shuffle(BOZUK.slice()).slice(0, 6).forEach((b) => { const others = shuffle(BOZUK.filter((x) => x !== b)).slice(0, 3).map((x) => x.dogru.split(' / ')[0]); qs.push({ type: 'bozuk', q: L('Hangi cümlede anlatım bozukluğu var?', 'Which sentence has a fault?'), opts: shuffle([b.yanlis, ...others]), ans: b.yanlis, why: html`<b>${b.dogru}</b> — ${b.neden}` }); });
  shuffle(SOYLEYIS.slice()).slice(0, 4).forEach(([d, y]) => qs.push({ type: 'soy', q: L('Hangisi doğru?', 'Which is correct?'), opts: shuffle([d, y]), ans: d, why: html`${L('Doğrusu', 'Correct')}: <b>${d}</b> (TDK)` }));
  const set = shuffle(qs); let i = 0, score = 0; const items = [];
  const draw = () => {
    const q = set[i];
    el.innerHTML = String(html`${back()}<div class="hero" style="margin-top:var(--s-3)"><div class="caps">${L('Hatayı bul', 'Spot the error')} · ${i + 1}/${set.length} · ${score} ${L('doğru', 'correct')}</div><h1 style="font-size:1.4rem">${q.q}</h1></div>
      <div class="stack" id="qOpts">${q.opts.map((o, k) => html`<button class="option card" data-k="${k}">${o}</button>`)}</div><div id="qWhy" style="margin-top:10px"></div>`);
    el.querySelectorAll('[data-k]').forEach((b) => (b.onclick = () => {
      if (el.querySelector('.option.right')) return;
      const pick = q.opts[Number(b.dataset.k)], okk = pick === q.ans; if (okk) score++; items.push({ q: q.ans, ok: okk });
      el.querySelectorAll('[data-k]').forEach((x) => { const o = q.opts[Number(x.dataset.k)]; if (o === q.ans) x.classList.add('right'); else if (x === b) x.classList.add('wrong'); x.disabled = true; });
      $('#qWhy', el).innerHTML = String(html`<div class="notice ${okk ? 'ok' : 'warn'}">${icon(okk ? 'ok' : 'warn')}<div class="small">${q.why}</div></div><div class="btn-row" style="margin-top:8px"><button class="btn primary" id="qNext">${i + 1 < set.length ? L('Sıradaki', 'Next') : L('Bitir', 'Finish')} ${icon('arrow')}</button></div>`);
      $('#qNext', el).onclick = async () => { if (++i < set.length) return draw(); await save(L('Hatayı bul', 'Spot the error'), score, set.length, items); done(); };
    }));
  };
  const done = () => { el.innerHTML = String(html`${back()}<div class="hero" style="margin-top:var(--s-3)"><div class="caps">${L('Bitti', 'Done')}</div><h1>${score}/${set.length}</h1></div><div class="btn-row"><button class="btn primary" id="again">${icon('repeat')}${L('Yeni tur', 'New round')}</button><a class="btn" href="#/dogru/soyle">${L('Doğrusunu söyle', 'Say it right')}</a></div>`); $('#again', el).onclick = () => quiz(el); };
  draw();
}

function sayRight(el) {
  globalThis.verbumCrumb?.(L('Doğrusunu söyle', 'Say it right'));
  const set = shuffle(BOZUK.slice()).slice(0, 8); let i = 0, score = 0; const items = [];
  const canMic = voiceInputSupport().ok;
  const draw = () => {
    const b = set[i];
    el.innerHTML = String(html`${back()}<div class="hero" style="margin-top:var(--s-3)"><div class="caps">${L('Doğrusunu söyle', 'Say it right')} · ${i + 1}/${set.length}</div><h1 style="font-size:1.4rem" class="serif">“${b.yanlis}”</h1><p class="lede">${L('Bu cümledeki bozukluğu düzelterek sesli söyle.', 'Say the sentence correctly, out loud.')} <span class="chip">${b.kat}</span></p></div>
      <div class="card"><div class="row" style="gap:6px;align-items:flex-start"><textarea class="input grow" id="sIn" rows="2" data-no-draft placeholder="${canMic ? L('Mikrofona bas ve söyle — ya da yaz', 'Tap the mic and say it — or type') : L('Düzeltilmiş cümleyi yaz', 'Type the corrected sentence')}"></textarea>${canMic ? html`<button class="icon-btn ik-mic" id="sMic" aria-label="${L('Söyle', 'Say')}">${icon('mic')}</button>` : ''}</div>
        <div class="btn-row" style="margin-top:8px"><button class="btn primary" id="sGo">${icon('check')}${L('Kontrol et', 'Check')}</button></div><div id="sOut" style="margin-top:10px"></div></div>`);
    const ta = $('#sIn', el);
    $('#sMic', el)?.addEventListener('click', async (e) => { const btn = e.currentTarget; btn.classList.add('on'); const r = await listenOnce('tr', { timeoutMs: 20000 }); btn.classList.remove('on'); if (r.ok) { ta.value = r.text; $('#sGo', el).click(); } else if (r.reason !== 'cancel') toast(L('Ses algılanamadı.', 'No speech captured.'), 'warn'); });
    $('#sGo', el).onclick = () => {
      const said = norm(ta.value); if (!said) { ta.focus(); return; }
      const targets = b.dogru.split(' / ').map(norm);
      const wrongN = norm(b.yanlis);
      const overlap = (a, t) => { const A = new Set(a.split(' ')), T = t.split(' '); return T.filter((w) => A.has(w)).length / Math.max(T.length, a.split(' ').length); };
      const best = Math.max(...targets.map((t) => overlap(said, t)));
      const exact = targets.includes(said);
      const same = said === wrongN;
      const okk = exact || (best >= 0.85 && !same);
      if (okk) score++; items.push({ w: b.yanlis, said: ta.value, ok: okk });
      $('#sOut', el).innerHTML = String(html`<div class="notice ${okk ? 'ok' : 'warn'}">${icon(okk ? 'ok' : 'warn')}<div class="small">${same ? L('Cümleyi aynen tekrarladın; bozukluk duruyor.', 'You repeated the faulty sentence.') : okk ? L('Doğru.', 'Correct.') : L('Tam değil.', 'Not quite.')} ${L('Beklenen', 'Expected')}: <b>${b.dogru}</b><br>${b.neden}</div></div>
        <div class="btn-row" style="margin-top:8px"><button class="btn primary" id="sNext">${i + 1 < set.length ? L('Sıradaki', 'Next') : L('Bitir', 'Finish')} ${icon('arrow')}</button></div>`);
      $('#sGo', el).disabled = true;
      $('#sNext', el).onclick = async () => { if (++i < set.length) return draw(); await save(L('Doğrusunu söyle', 'Say it right'), score, set.length, items); el.innerHTML = String(html`${back()}<div class="hero" style="margin-top:var(--s-3)"><div class="caps">${L('Bitti', 'Done')}</div><h1>${score}/${set.length}</h1></div><div class="btn-row"><button class="btn primary" id="again">${icon('repeat')}${L('Yeni tur', 'New round')}</button></div>`); $('#again', el).onclick = () => sayRight(el); };
    };
  };
  draw();
}

// Phrase cores: the part before “…” or “:”, used to detect a phrase in a transcript.
export const phraseCore = (p) => norm(p.split(/[…:]/)[0]).split(' ').slice(0, 4).join(' ');

function usePhrases(el) {
  globalThis.verbumCrumb?.(L('İfadeleri kullan', 'Use the phrases'));
  const cats = shuffle(IFADE.filter((c) => ['gorus', 'gerekce', 'ornek', 'ekleme', 'zitlik', 'sonuc', 'kapanis'].includes(c.id))).slice(0, 3);
  const picks = cats.map((c) => ({ cat: c.t, p: shuffle(c.items.slice())[0][0] }));
  const topic = shuffle(SPEAKING_TOPICS.tr.slice())[0];
  el.innerHTML = String(html`${back()}<div class="hero" style="margin-top:var(--s-3)"><div class="caps">${L('İfadeleri konuşmada kullan', 'Use the phrases in a talk')}</div><h1 style="font-size:1.5rem">“${topic}”</h1><p class="lede">${L('Bu konuda 60 saniye konuş ve şu üç ifadenin hepsini kullan:', 'Talk for 60 seconds and use all three phrases:')}</p></div>
    <div class="grid g3">${picks.map((x, k) => html`<div class="card dg-pick" data-pick="${k}"><div class="tiny muted">${x.cat}</div><p class="serif" style="margin:4px 0 0;font-size:var(--t-md)">${x.p}</p></div>`)}</div>
    <div class="card" style="margin-top:var(--s-3)"><div id="uRec"></div><div id="uOut" style="margin-top:10px"></div></div>`);
  recorderUI($('#uRec', el), { seconds: 60, label: L('Söylediklerin', 'What you said'), onDone: async (t) => {
    const n = norm(t); const used = picks.map((x) => n.includes(phraseCore(x.p)));
    el.querySelectorAll('[data-pick]').forEach((c, k) => c.classList.toggle('used', used[k]));
    const st = talkStats(t); const got = used.filter(Boolean).length;
    $('#uOut', el).innerHTML = String(html`<div class="notice ${got === 3 ? 'ok' : 'warn'}">${icon(got === 3 ? 'ok' : 'warn')}<div class="small"><b>${got}/3</b> ${L('ifadeyi kullandın.', 'phrases used.')} ${L('Dolgu', 'Fillers')}: ${st.fillerTotal}</div></div>
      <div class="btn-row" style="margin-top:8px"><button class="btn primary" id="uAgain">${icon('repeat')}${L('Yeni üçlü', 'New set')}</button></div>`);
    $('#uAgain', el).onclick = () => usePhrases(el);
    await save(L('İfadeleri kullan', 'Use the phrases'), got, 3, picks.map((x, k) => ({ p: x.p, used: used[k] })));
  } });
}
