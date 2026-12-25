// ZARİF TÜRKÇE (#/zarif) — refined alternatives to everyday Turkish connectors, verbs and pronouns.
//   #/zarif            overview by category (connectors first) with register legend
//   #/zarif/k/<id>     one item: alternatives with register, nuance, TDK link, before → after, trap
//   #/zarif/test[/cat] 10-question practice (function match + hand-written traps), number keys work
//   #/zarif/studio     "Cümleni incelt": local detection of plain connectors/pronouns + optional AI rewrite
import { html, $, $$, shuffle, md } from '../core/util.js';
import { L, state, setContext, toast } from '../core/state.js';
import { icon, spinner } from '../ui/components.js';
import { kvGet, kvSet } from '../core/db.js';
import { ai, aiReady, AIError } from '../ai/client.js';
import { configureAI } from './shared.js';
import { addCard } from '../srs/srs.js';
import { ZARIF, ZARIF_CATS, ZARIF_REG, ZARIF_TRAPS, tdkUrl } from '../data/zarif.js';

const reg = (r) => { const x = ZARIF_REG[r] || ZARIF_REG.yazi; return html`<span class="badge ${x[2]}">${L(x[0], x[1])}</span>`; };
const byId = (id) => ZARIF.find((z) => z.id === id);
const lexHref = (w) => `#/lexicon/${encodeURIComponent(String(w).replace(/^-/, '').split(/\s*[/…]\s*/)[0].trim())}/tr`;
const lookupable = (w) => !/^-|…/.test(w);
const crumb = (t) => globalThis.verbumCrumb?.(t);

export async function render(el, params = {}) {
  const p = Object.values(params);
  if (p[0] === 'k' && byId(p[1])) return item(el, byId(p[1]));
  if (p[0] === 'test') return test(el, p[1]);
  if (p[0] === 'studio') return studio(el);
  return overview(el);
}

async function overview(el) {
  const stats = await kvGet('zarif:stats', { tests: 0, best: 0, last: null });
  setContext({ label: L('Zarif Türkçe', 'Refined Turkish'), lang: 'tr', text: `Refined Turkish module: everyday connectors, verbs and pronouns with refined alternatives. Items: ${ZARIF.map((z) => `${z.plain} → ${z.alts.map((a) => a.w).join(', ')}`).join(' | ').slice(0, 2600)}` });
  el.innerHTML = String(html`
    <div class="hero"><h1>${L('Zarif Türkçe', 'Refined Turkish')}</h1>
      <p class="lede">${L('Günlük bağlaç, fiil ve zamirlerin yerine geçebilecek daha şık, daha isabetli karşılıklar. Her biri için üslup, nüans, örnek ve tuzak.', 'Smarter, more precise alternatives to everyday Turkish connectors, verbs and pronouns, each with register, nuance, an example and a trap.')}</p>
      <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:10px">
        <a class="btn primary" href="#/zarif/test">${icon('check')}${L('10 soruluk test', '10-question test')}</a>
        <a class="btn" href="#/zarif/test/conj">${icon('bolt')}${L('Sadece bağlaçlar', 'Connectors only')}</a>
        <a class="btn" href="#/zarif/studio">${icon('quill')}${L('Cümleni incelt', 'Refine your sentence')}</a>
        ${stats.tests ? html`<span class="tiny muted" style="align-self:center">${L(`${stats.tests} test · en iyi ${stats.best}/10`, `${stats.tests} tests · best ${stats.best}/10`)}</span>` : ''}
      </div></div>
    <div class="card" style="margin-bottom:12px"><div class="row" style="gap:8px;flex-wrap:wrap;align-items:center"><span class="eyebrow" style="margin:0">${L('Üslup', 'Register')}</span>${Object.keys(ZARIF_REG).map((k) => reg(k))}</div>
      <p class="tiny muted" style="margin:8px 0 0">${L('Her karşılığın sözcük türü ve anlamı TDK Güncel Türkçe Sözlük’ten kontrol edildi; açıklamalar Verbum’un kendi ifadesidir. Kelimeye dokununca Sözlük’te TDK maddesi açılır. “Edebî tını” ve “eskimiş” karşılıkları ölçülü kullan: bir paragrafta bir tane, yerinde.', 'Each alternative’s word class and meaning was checked against the TDK Turkish dictionary; explanations are Verbum’s own wording. Tap a word to open the TDK entry in Lexicon. Use “elevated” and “dated” items sparingly: one per paragraph, where it fits.')}</p></div>
    ${ZARIF_CATS.map((c) => html`<div class="section-title"><h2>${L(c.tr, c.en)}</h2><span class="tiny muted">${ZARIF.filter((z) => z.cat === c.id).length}</span></div>
      <p class="small muted" style="margin:-4px 0 10px">${L(c.dtr, c.den)}</p>
      <div class="grid gauto">${ZARIF.filter((z) => z.cat === c.id).map((z) => html`<a class="card hover zf-card" href="#/zarif/k/${z.id}" style="text-decoration:none;color:inherit">
        <div class="row between"><b class="zf-plain">${z.plain}</b><span class="tiny muted">${z.role}</span></div>
        <div class="zf-arrow small">${z.alts.map((a) => a.w).join(' · ')}</div></a>`)}</div>`)}`);
}

async function item(el, z) {
  crumb(z.plain);
  setContext({ label: L('Zarif Türkçe', 'Refined Turkish'), lang: 'tr', word: z.plain, lesson: `${z.plain} → ${z.alts.map((a) => a.w).join(', ')}`,
    lessonText: `${z.role}. Alternatives: ${z.alts.map((a) => `${a.w} [${a.reg}]: ${a.note}`).join(' ')} Example: "${z.before}" → "${z.after}".${z.trap ? ' Trap: ' + z.trap : ''}${z.tip ? ' Tip: ' + z.tip : ''}` });
  const i = ZARIF.indexOf(z), prev = ZARIF[i - 1], next = ZARIF[i + 1];
  el.innerHTML = String(html`
    <div class="hero"><a class="btn ghost sm" href="#/zarif">${icon('back')}${L('Zarif Türkçe', 'Refined Turkish')}</a>
      <div class="eyebrow" style="margin-top:8px">${L(...(() => { const c = ZARIF_CATS.find((x) => x.id === z.cat); return [c.tr, c.en]; })())} · ${z.role}</div>
      <h1 style="margin:4px 0">${z.plain} <span class="muted" style="font-weight:400">→</span></h1>
      <p class="lede small">${L('Aşağıdakiler aynı işi daha isabetli ya da daha şık görür. Üsluba dikkat et.', 'These do the same job more precisely or more elegantly. Mind the register.')} <span class="tiny muted">EN: ${z.en}</span></p></div>
    <div class="card"><p class="tiny muted" style="margin:0 0 6px">${L('Bir karşılığa dokun: ilişkisi, üslubu, doğal örneği, uymadığı yer ve kaynağı açılır. Değiştirmek her zaman gerekmez; sade söz çoğu zaman en iyisidir.', 'Tap an alternative for its relation, register, a natural example, where it does not fit and its source. A change is not always needed; the plain word is often best.')}</p><div class="zf-alts">${z.alts.map((a, k) => html`<div class="zf-alt">
      <div class="row zf-alt-row"><button class="list-row zf-alt-btn grow" data-alt="${k}" aria-expanded="false" aria-controls="zfd${k}"><span class="grow" style="text-align:left"><span class="row" style="gap:8px;align-items:baseline;flex-wrap:wrap"><b class="zf-word">${a.w}</b>${reg(a.reg)}</span>
        <span class="small ink2" style="display:block;margin:4px 0 0">${a.note}</span></span>${icon('chevdown')}</button>
        ${lookupable(a.w) ? html`<a class="zf-w icon-btn" href="${lexHref(a.w)}" title="${L('Sözlük’te TDK maddesi', 'TDK entry in Lexicon')}" aria-label="${L('Sözlük’te aç', 'Open in Lexicon')}: ${a.w}">${icon('book')}</a>` : ''}</div>
      <div class="zf-detail" id="zfd${k}" hidden>${altDetail(z, a)}</div></div>`)}</div></div>
    <div class="grid g2" style="margin-top:12px">
      <div class="card"><div class="eyebrow">${L('Önce', 'Before')}</div><p class="serif">${z.before}</p></div>
      <div class="card zf-after"><div class="eyebrow">${L('Sonra', 'After')}</div><p class="serif">${z.after}</p></div>
    </div>
    ${z.trap ? html`<div class="notice warn" style="margin-top:12px">${icon('warn')}<div><b>${L('Tuzak', 'Trap')}:</b> ${z.trap}</div></div>` : ''}
    ${z.tip ? html`<div class="notice" style="margin-top:12px">${icon('spark')}<div><b>${L('İpucu', 'Tip')}:</b> ${z.tip}</div></div>` : ''}
    <div class="row" style="gap:8px;margin-top:12px;flex-wrap:wrap">
      <button class="btn" id="zfCard">${icon('plus')}${L('Karta ekle', 'Add as a card')}</button>
      <a class="btn" href="#/zarif/test/${z.cat}">${icon('check')}${L('Bu bölümden test', 'Test this section')}</a>
      <span class="grow"></span>
      ${prev ? html`<a class="btn ghost sm" href="#/zarif/k/${prev.id}">${icon('back')}${prev.plain}</a>` : ''}
      ${next ? html`<a class="btn ghost sm" href="#/zarif/k/${next.id}">${next.plain} ${icon('chevron')}</a>` : ''}</div>`);
  $$('[data-alt]', el).forEach((b) => (b.onclick = () => { const d = $('#zfd' + b.dataset.alt, el); d.hidden = !d.hidden; b.setAttribute('aria-expanded', String(!d.hidden)); }));
  $('#zfCard', el).onclick = async (e) => {
    e.currentTarget.disabled = true;
    const { duplicate } = await addCard({ kind: 'sentence', lang: 'tr', ref: 'zarif:' + z.id, deck: L('Türkçe · Zarif Türkçe', 'Turkish · Refined Turkish'),
      front: `${z.plain} → ?\n(${z.role})\n\n${z.before}`, back: `${z.alts.map((a) => `${a.w} — ${L(...ZARIF_REG[a.reg].slice(0, 2))}`).join('\n')}\n\n${z.after}`, extra: { sub: 'expr', src: 'zarif' } });
    toast(duplicate ? L('Bu kart zaten destende.', 'This card is already in your deck.') : L('Karta dönüştürüldü.', 'Card created.'), duplicate ? 'info' : 'ok');
    document.dispatchEvent(new Event('verbum:cards-changed'));
  };
}

// What one alternative is, told only from the recorded data: relation (from the TDK note), register and
// where it does not fit (from the register), a natural example (only if the item's example uses it), source.
const UNFIT = {
  gunluk: ['Resmî yazışmada ve sözleşme dilinde laubali kaçabilir.', 'May sound too casual in formal letters and contracts.'],
  yazi: ['Arkadaşla sohbette ve kısa mesajda yapay durabilir.', 'May sound stiff in chat and short messages to friends.'],
  resmi: ['Gündelik konuşmada ve arkadaşa mesajda ağır kaçar.', 'Too heavy for everyday speech and messages to friends.'],
  edebi: ['Teknik raporda ve kısa iş mesajında süslü durur.', 'Ornate in technical reports and short work messages.'],
  eski: ['TDK eskimiş sayar: günümüz yazışmalarında çoğu zaman yadırganır.', 'Marked dated by TDK: usually odd in today’s correspondence.'],
};
function altDetail(z, a) {
  const tdk = /TDK/.test(a.note);
  const rel = /TDK[^.]*“[^”]+”/.test(a.note) ? L('TDK tanımında aynı anlam verilir', 'TDK gives the same meaning') : tdk ? L('TDK notuna dayalı yakın işlev', 'Close function, based on the TDK note') : L('Yakın işlev (editoryal not)', 'Close function (editorial note)');
  const ex = z.after && z.after.toLocaleLowerCase('tr-TR').includes(a.w.toLocaleLowerCase('tr-TR').replace(/^-/, '').split(' ')[0]) ? z.after : null;
  return html`<dl class="zf-dl">
    <dt>${L('İlişki', 'Relation')}</dt><dd>${rel} · “${z.plain}” → <b>${a.w}</b></dd>
    <dt>${L('Üslup', 'Register')}</dt><dd>${L(...ZARIF_REG[a.reg].slice(0, 2))}</dd>
    <dt>${L('Doğal örnek', 'Natural example')}</dt><dd>${ex ? html`<span class="serif">${ex}</span>` : html`<span class="muted">${L('Bu karşılık için kayıtlı örnek yok; AI şeridinden “örnek” isteyebilirsin.', 'No recorded example for this one; you can ask the AI strip for examples.')}</span>`}</dd>
    <dt>${L('Uymadığı yer', 'Where it does not fit')}</dt><dd>${L(...UNFIT[a.reg])}</dd>
    <dt>${L('Kaynak', 'Source')}</dt><dd>${tdk ? html`TDK Güncel Türkçe Sözlük${lookupable(a.w) ? html` · <a href="${tdkUrl(a.w)}" target="_blank" rel="noopener">sozluk.gov.tr</a>` : ''}` : L('Editoryal not (Verbum)', 'Editorial note (Verbum)')}</dd></dl>`;
}

// Question bank: (1) which alternative does the same job as the plain word (distractors come from items with
// a different function, so exactly one option is right); (2) the hand-written TDK-based traps.
export function buildQuiz(cat, n = 10, rnd = Math.random) {
  const pool = ZARIF.filter((z) => !cat || z.cat === cat);
  const qs = [];
  for (const z of shuffle(pool.slice(), rnd)) {
    const right = z.alts[Math.floor(rnd() * z.alts.length)];
    const others = shuffle(ZARIF.filter((o) => o.fn !== z.fn && o.cat === z.cat).flatMap((o) => o.alts.map((a) => a.w)).filter((w) => !z.alts.some((a) => a.w === w)), rnd);
    const opts = [...new Set(others)].slice(0, 3);
    if (opts.length < 3) continue;
    qs.push({ kind: 'match', id: z.id, q: L(`“${z.plain}” (${z.role.toLocaleLowerCase('tr-TR')}) yerine hangisi aynı işi görür?`, `Which one does the job of “${z.plain}” (${z.en})?`), a: right.w, o: opts, why: `${right.w}: ${right.note}`, ex: z.after });
  }
  const traps = (!cat || cat === 'conj' || cat === 'verb' || cat === 'pron') ? ZARIF_TRAPS.map((t) => ({ kind: 'trap', q: t.q, a: t.a, o: t.o.filter((x) => x !== t.a), why: t.why, accept: t.accept || [], ambiguous: !!t.ambiguous })) : [];
  const nTrap = Math.min(traps.length, cat ? 3 : 4);
  const out = [...shuffle(traps, rnd).slice(0, nTrap), ...qs.slice(0, n - nTrap)];
  return shuffle(out, rnd).slice(0, n);
}

async function test(el, cat) {
  const c = ZARIF_CATS.find((x) => x.id === cat);
  crumb(c ? L(c.tr, c.en) : L('Test', 'Test'));
  const qs = buildQuiz(c ? cat : null);
  const flagged = await kvGet('zarif:flagged', []);
  const qs2 = qs.filter((q) => !flagged.includes(q.q));
  qs.length = 0; qs.push(...qs2);
  let i = 0, right = 0, counted = 0; const wrong = [];
  const show = () => {
    if (i >= qs.length) return finish();
    const q = qs[i], opts = shuffle([...new Set([q.a, ...q.o])]);
    setContext({ label: L('Zarif Türkçe · test', 'Refined Turkish · test'), lang: 'tr', exercise: `${q.q}\nOptions: ${opts.join(' / ')}`, answer: undefined });
    el.innerHTML = String(html`<div class="hero"><a class="btn ghost sm" href="#/zarif">${icon('back')}${L('Zarif Türkçe', 'Refined Turkish')}</a></div>
      <div class="card" id="zfQuiz"><div class="row between"><span class="eyebrow">${i + 1}/${qs.length}${c ? ' · ' + L(c.tr, c.en) : ''}</span><span class="tiny muted">${q.kind === 'trap' ? L('Tuzak sorusu', 'Trap question') : L('İşlev eşleştirme', 'Function match')} · ${right} ✓</span></div>
        <p class="lead" style="margin:10px 0 12px">${q.q}</p>
        <div class="options">${opts.map((o, k) => html`<button class="option" data-o="${o}"><span class="key">${k + 1}</span><span>${o}</span></button>`)}</div>
        <div id="zfFb"></div></div>`);
    $$('[data-o]', el).forEach((b) => (b.onclick = () => {
      const okSet = [q.a, ...(q.accept || [])];
      $$('[data-o]', el).forEach((x) => { x.disabled = true; if (okSet.includes(x.dataset.o)) x.classList.add('right'); });
      const ok = okSet.includes(b.dataset.o);
      // Questions under editorial review never count against the learner (nor towards the score).
      if (!q.ambiguous) { counted++; if (ok) right++; else wrong.push({ ...q, given: b.dataset.o }); }
      if (!ok) b.classList.add('wrong');
      setContext({ label: L('Zarif Türkçe · test', 'Refined Turkish · test'), lang: 'tr', exercise: `${q.q}\nOptions: ${opts.join(' / ')}\nLearner chose: ${b.dataset.o}`, answer: q.a });
      $('#zfFb', el).innerHTML = String(html`<div class="feedback ${ok ? 'ok' : 'bad'}" style="margin-top:12px"><b>${ok ? L('Doğru.', 'Correct.') : L('Doğrusu: ', 'Correct answer: ') + q.a}</b><p class="small" style="margin:6px 0 0">${q.why}</p>${q.ex ? html`<p class="small serif" style="margin:6px 0 0">${q.ex}</p>` : ''}</div>
        <div class="row" style="gap:8px;margin-top:10px">${q.id ? html`<a class="btn ghost sm" href="#/zarif/k/${q.id}">${L('Konuyu aç', 'Open the item')}</a>` : ''}<button class="btn primary" id="nx">${i + 1 < qs.length ? L('Sonraki', 'Next') : L('Sonucu gör', 'See result')} <kbd>N</kbd></button></div>`);
      $('#zfFb', el).insertAdjacentHTML('beforeend', String(html`${q.ambiguous ? html`<p class="notice small" style="margin-top:8px">${icon('info')} ${L('Editoryal incelemede: iki okuma da kabul edildi; bu soru puana ve hatalara sayılmaz.', 'Under editorial review: both readings accepted; this question does not count towards score or mistakes.')}</p>` : ''}<button class="linkish tiny" id="zfFlag" style="margin-top:6px">${icon('warn')}${L('Soruda sorun var', 'Something is wrong with this question')}</button>`));
      $('#zfFlag', el).onclick = async (ev) => {
        const fl = await kvGet('zarif:flagged', []); if (!fl.includes(q.q)) fl.push(q.q); await kvSet('zarif:flagged', fl);
        if (!q.ambiguous) { counted--; if (ok) right--; else wrong.pop(); }
        q.ambiguous = true; ev.currentTarget.replaceWith(Object.assign(document.createElement('span'), { className: 'tiny muted', textContent: L('Bildirildi: bu soru puana sayılmayacak ve testlerden çıkarıldı.', 'Reported: this question no longer counts and is left out of tests.') }));
      };
      $('#nx', el).onclick = () => { i++; show(); };
      $('#nx', el).focus({ preventScroll: true });
    }));
  };
  const finish = async () => {
    const st = await kvGet('zarif:stats', { tests: 0, best: 0, last: null });
    await kvSet('zarif:stats', { tests: st.tests + 1, best: Math.max(st.best, right), last: { at: new Date().toISOString(), score: right, of: counted, cat: cat || 'all' } });
    setContext({ label: L('Zarif Türkçe · sonuç', 'Refined Turkish · result'), lang: 'tr', text: `Refined Turkish test: ${right}/${counted}. Wrong: ${wrong.map((w) => `${w.q} (chose ${w.given}, correct ${w.a})`).join(' | ') || 'none'}` });
    el.innerHTML = String(html`<div class="hero"><a class="btn ghost sm" href="#/zarif">${icon('back')}${L('Zarif Türkçe', 'Refined Turkish')}</a></div>
      <div class="card"><div class="eyebrow">${L('Sonuç', 'Result')}</div><h2 style="margin:4px 0">${right} / ${counted}</h2>${counted < qs.length ? html`<p class="tiny muted">${L(`${qs.length - counted} soru editoryal incelemede ya da bildirildiği için sayılmadı.`, `${qs.length - counted} question(s) not counted (under editorial review or reported).`)}</p>` : ''}
      ${wrong.length ? wrong.map((w) => html`<div class="list-row"><span class="grow small">${w.q} — <b>${w.a}</b> <span class="muted">(${w.given})</span></span>${w.id ? html`<a class="btn ghost sm" href="#/zarif/k/${w.id}">${L('Aç', 'Open')}</a>` : ''}</div>`) : html`<p class="small">${L('Hepsi doğru.', 'All correct.')}</p>`}
      <div class="row" style="gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn primary" id="zfAgain">${icon('undo')}${L('Yeni test', 'New test')}</button><a class="btn" href="#/zarif">${L('Konulara dön', 'Back to items')}</a></div></div>`);
    $('#zfAgain', el).onclick = () => test(el, cat);
  };
  show();
}

// Local detection: whole-word matches of plain connectors and pronouns that have an entry here.
const DETECT = [
  ['ama', 'ama'], ['fakat', 'ama'], ['çünkü', 'cunku'], ['madem', 'madem'], ['bu yüzden', 'buyuzden'], ['ayrıca', 'ayrica'], ['kısacası', 'kisacasi'],
  ['veya', 'veya'], ['ya da', 'veya'], ['eğer', 'eger'], ['rağmen', 'ragmen'], ['sonra', 'sonra'], ['ilk olarak', 'once'], ['aslında', 'aslinda'], ['özellikle', 'ozellikle'],
  ['aksine', 'aksine'], ['sözde', 'sozde'], ['neredeyse', 'neredeyse'], ['tabii ki', 'kesinlikle'], ['kesinlikle', 'kesinlikle'], ['belki', 'belki'],
];
export function detectPlain(text) {
  const low = ` ${String(text).toLocaleLowerCase('tr-TR')} `, found = [];
  for (const [w, id] of DETECT) {
    const re = new RegExp(`(?<![\\p{L}])${w.replace(/ /g, '\\s+')}(?![\\p{L}])`, 'gu');
    const n = (low.match(re) || []).length;
    if (n && !found.some((f) => f.id === id && f.w === w)) found.push({ w, id, n });
  }
  return found;
}

async function studio(el) {
  crumb(L('Cümleni incelt', 'Refine your sentence'));
  const draft = await kvGet('zarif:draft', '');
  const ready = await aiReady();
  el.innerHTML = String(html`<div class="hero"><a class="btn ghost sm" href="#/zarif">${icon('back')}${L('Zarif Türkçe', 'Refined Turkish')}</a><h1>${L('Cümleni incelt', 'Refine your sentence')}</h1>
      <p class="lede">${L('Bir paragraf yaz ya da yapıştır. Günlük bağlaçlar hemen işaretlenir; istersen AI aynı metni anlamı koruyarak ve üsluba dikkat ederek inceltir.', 'Write or paste a paragraph. Everyday connectors are flagged at once; optionally the AI refines the same text, keeping the meaning and minding register.')}</p></div>
    <div class="card"><textarea class="input" id="zfText" rows="6" placeholder="${L('Örn. Toplantı uzun sürdü ama bir karar çıkmadı. Çünkü bütçe belli değildi. Ayrıca ekip eksikti.', 'e.g. Toplantı uzun sürdü ama bir karar çıkmadı. Çünkü bütçe belli değildi. Ayrıca ekip eksikti.')}">${draft}</textarea>
      <div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap;align-items:center">
        <label class="small">${L('Hedef üslup', 'Target register')} <select class="input sm" id="zfReg"><option value="yazi">${L('Yazı dili (rapor, e-posta)', 'Written (report, email)')}</option><option value="resmi">${L('Resmî yazışma', 'Formal correspondence')}</option><option value="edebi">${L('Edebî', 'Literary')}</option></select></label>
        ${ready ? html`<button class="btn primary" id="zfAI">${icon('spark')}${L('AI ile incelt', 'Refine with AI')}</button>` : ''}</div>
      ${ready ? '' : configureAI(true)}
      <div id="zfFound" style="margin-top:12px"></div><div id="zfOut" class="prose" style="margin-top:12px"></div></div>`);
  const ta = $('#zfText', el);
  const scan = () => {
    const f = detectPlain(ta.value);
    kvSet('zarif:draft', ta.value.slice(0, 4000));
    setContext({ label: L('Zarif Türkçe · stüdyo', 'Refined Turkish · studio'), lang: 'tr', text: ta.value.slice(0, 3000) || undefined });
    $('#zfFound', el).innerHTML = f.length ? String(html`<div class="eyebrow">${L('İnceltilebilecek sözler', 'Words you could refine')}</div>${f.map((x) => { const z = byId(x.id); return html`<div class="list-row"><b>${x.w}</b>${x.n > 1 ? html`<span class="badge">×${x.n}</span>` : ''}<span class="grow small ink2">→ ${z.alts.map((a) => a.w).join(' · ')}</span><a class="btn ghost sm" href="#/zarif/k/${z.id}">${L('Aç', 'Open')}</a></div>`; })}`)
      : ta.value.trim() ? String(html`<p class="small muted">${L('Listedeki günlük bağlaçlardan hiçbiri bulunmadı.', 'None of the listed everyday connectors were found.')}</p>`) : '';
  };
  let t = 0; ta.addEventListener('input', () => { clearTimeout(t); t = setTimeout(scan, 250); });
  scan();
  $('#zfAI', el)?.addEventListener('click', async (e) => {
    const text = ta.value.trim(); if (!text) { ta.focus(); return; }
    const b = e.currentTarget; b.disabled = true;
    const target = $('#zfReg', el).value, out = $('#zfOut', el);
    out.innerHTML = String(html`<div class="row small muted" style="gap:8px">${spinner()}${L('İnceltiliyor…', 'Refining…')}</div>`);
    const found = detectPlain(text).map((x) => { const z = byId(x.id); return `${x.w} → ${z.alts.map((a) => `${a.w} (${a.reg})`).join(', ')}`; });
    try {
      await ai({ feature: 'zarif-studio', maxTokens: 1200,
        system: `You are a Turkish style editor. Write in Turkish. Rewrite the learner's text in ${{ yazi: 'neutral written Turkish (reports, emails)', resmi: 'formal Turkish correspondence', edebi: 'literary Turkish' }[target]}, keeping the meaning exactly. Prefer the refined alternatives listed (their register is in brackets) but never force a dated or elevated word where it sounds unnatural; at most one elevated word per paragraph. Do not change a word that already fits the target register — no change for the sake of variety; every change must improve precision, rhythm or register, and an unchanged text is a valid answer. Keep numbers, names, dates, negation, conditions and certainty exactly. Do not invent words or meanings.`,
        prompt: `Text:\n"""${text.slice(0, 3000)}"""\n\nRefined alternatives available for the everyday words found:\n${found.join('\n') || '(none found — improve connectors and verbs where natural)'}\n\nReturn: 1) the refined text, 2) a short bullet list "değişen → yeni (neden)", 3) one sentence on register.`,
        onText: (txt) => { out.innerHTML = md(txt); } });
    } catch (err) { out.innerHTML = String(html`<div class="notice bad">${err instanceof AIError ? err.message : String(err.message || err)}</div>`); }
    b.disabled = false;
  });
}
