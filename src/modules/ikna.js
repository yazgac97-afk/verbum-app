import { html, $, uid, todayKey, shuffle } from '../core/util.js';
import { L, toast, setContext } from '../core/state.js';
import { icon, srcBadge } from '../ui/components.js';
import { db } from '../core/db.js';
import { aiJSON, aiReady } from '../ai/client.js';
import { configureAI } from './shared.js';
import { listenOnce, voiceInputSupport, speakText, canSpeak } from '../core/speech.js';
import { talkStats } from '../core/talkstats.js';
import { FRAMEWORKS, OBJECTIONS, WEAK_LINES, TASKS } from '../data/konusma.js';
import { recorderUI } from './speak.js';

// v1.0 — İKNA ATÖLYESİ: persuasion structures you can build and say, objection handling and
// committed sentences. Everything is practised out loud (or typed) and saved on the device.
const FW = Object.fromEntries(FRAMEWORKS.map((f) => [f.id, f]));

export const PRINCIPLES = [
  { id: 'bluf', t: 'Sonucu başta söyle', d: 'Dinleyen ilk cümlede ne istediğini ya da ne düşündüğünü bilirse geri kalanı bu çerçevede dinler. Önce sonuç, sonra gerekçe.', zayif: 'Şimdi, bildiğiniz gibi piyasalar son dönemde biraz dalgalı, biz de ekipçe uzun uzun konuştuk ve sonunda şöyle bir noktaya geldik…', guclu: 'Önerim şu: pozisyonu yarıya indirelim. Nedenini iki cümlede anlatayım.' },
  { id: 'siz', t: 'Dinleyenin kazancını konuş', d: 'İnsanlar önce “bu bana ne kazandırır?” diye dinler. “Biz şunu yaptık” yerine “siz bu sayede…” de.', zayif: 'Biz yeni bir raporlama sistemi geliştirdik, çok gelişmiş bir altyapısı var.', guclu: 'Bu sistemle ay sonu raporunuzu üç gün yerine bir saatte alırsınız.' },
  { id: 'somut', t: 'Soyut değil somut konuş', d: 'Sayı, tarih, isim ve örnek, “çok”, “ciddi”, “önemli” gibi sıfatlardan daha ikna edicidir.', zayif: 'Bu değişiklik ciddi bir tasarruf sağlar.', guclu: 'Bu değişiklik yılda yaklaşık 400 bin lira tasarruf sağlar; bu iki kişinin yıllık maliyeti kadar.' },
  { id: 'uclu', t: 'Üçlü kural', d: 'Üç gerekçe, üç adım, üç örnek akılda kalır. Dördüncüyü eklemek çoğu zaman ilk üçünü zayıflatır.', zayif: 'Bunun birçok faydası var, verimlilik, maliyet, moral, hız, kalite, müşteri memnuniyeti…', guclu: 'Üç faydası var: daha hızlı, daha ucuz, daha az hata.' },
  { id: 'karsi', t: 'Karşı görüşü önce sen söyle', d: 'Aklındaki itirazı karşındakinden önce dile getirip cevaplamak güven verir ve itirazın gücünü azaltır.', zayif: 'Bu strateji çok iyi, kesin kazandırır.', guclu: '“Bu riskli değil mi?” diye düşünebilirsiniz. Haklı bir soru; riski şu iki önlemle sınırlıyoruz.' },
  { id: 'ucayak', t: 'Güven, mantık, duygu', d: 'Aristoteles’in Retorik’inde anlattığı üç ikna yolu: konuşanın güvenilirliği (ethos), kanıt ve akıl yürütme (logos), dinleyenin duyguları (pathos). Güçlü bir konuşma üçüne de dokunur.', zayif: 'Bu ürünü almanız lazım, çok iyi bir ürün.', guclu: 'On iki yıldır bu alandayım (güven). Müşterilerimizin yüzde sekseni ikinci yılı yeniledi (mantık). Sabah işe gelip sorunsuz çalışan bir sistem görmek rahatlatıyor (duygu).' },
  { id: 'istek', t: 'Net bir istekle bitir', d: 'Konuşmanın sonunda dinleyenden ne istediğini açıkça söyle: bir karar, bir tarih, bir onay.', zayif: 'Neyse, siz bir düşünün, bakarız.', guclu: 'Cuma gününe kadar onay verirseniz ay başında başlarız. Uygun mu?' },
  { id: 'kararli', t: 'Kısa cümle, kararlı fiil', d: '“Sanırım, belki, gibi, bir şekilde” gibi ifadeler söylediğin şeyin gücünü azaltır. Emin olduğun yerde emin konuş.', zayif: 'Sanırım bu yöntem belki daha verimli olabilir gibi.', guclu: 'Bu yöntem daha verimli: aynı işi yarı sürede bitiriyoruz.' },
  { id: 'sessizlik', t: 'Sessizliği kullan', d: 'Önemli cümleden önce kısa bir duraklama dikkati toplar; bir rakamı ya da isteği söyledikten sonra susmak, “yani, şey” diye doldurmaktan daha güçlüdür.', zayif: 'Fiyatımız 250 bin lira, yani şey, tabii konuşabiliriz, esnetebiliriz yani…', guclu: 'Fiyatımız 250 bin lira. (sus ve bekle)' },
  { id: 'cerceve', t: 'Çerçeveyi seç', d: 'Aynı bilgi kazanç olarak da kaçınılan kayıp olarak da anlatılabilir ve farklı etki yaratır; buna çerçeveleme etkisi denir. Dinleyenin kaygısına uygun çerçeveyi seç.', zayif: 'Bu sigorta yıllık 12 bin lira.', guclu: 'Ayda bin liraya, bir yangında bütün stoğu kaybetme riskini kapatıyorsunuz.' },
];

export async function render(el, params) {
  if (params[0] === 'fw') return fwPage(el, FW[params[1]] || FRAMEWORKS[0]);
  if (params[0] === 'itiraz') return objections(el);
  if (params[0] === 'guclu') return committed(el);
  if (params[0] === 'ilke') return principle(el, PRINCIPLES.find((p) => p.id === params[1]) || PRINCIPLES[0]);
  return home(el);
}

async function home(el) {
  setContext({ label: L('İkna Atölyesi', 'Persuasion Workshop') });
  const ses = (await db.byIndex('sessions', 'kind', 'ikna')).sort((a, b) => b.at.localeCompare(a.at));
  el.innerHTML = String(html`<div class="hero"><div class="eyebrow">${L('Konuş', 'Speak')}</div><h1>${L('İkna Atölyesi', 'Persuasion Workshop')}</h1>
      <p class="lede">${L('İkna edici konuşmanın yapıları, ilkeleri ve itiraz karşılama. Her şeyi sesli çalışırsın: önce kur, sonra söyle.', 'Structures, principles and objection handling for persuasive speaking — practised out loud.')}</p></div>
    <div class="grid g3">
      <a class="card hover ik-drill" href="#/ikna/itiraz"><span class="hc-ic">${icon('scale')}</span><h3>${L('İtiraz karşılama', 'Handle objections')}</h3><p class="small ink2">${L('Karşı taraf “çok riskli”, “pahalı”, “zamanı değil” der; sen 45 saniyede cevap verirsin. Koç, Kabul et · Netleştir · Cevapla · Teyit et adımlarına göre değerlendirir.', 'You answer real objections in 45 seconds; scored on the four steps.')}</p></a>
      <a class="card hover ik-drill" href="#/ikna/guclu"><span class="hc-ic">${icon('bolt')}</span><h3>${L('Kararlı cümle', 'Committed sentences')}</h3><p class="small ink2">${L('Çekingen, dolgulu cümleleri aynı anlamda net ve güçlü söyle. Çekingen ifade ve dolgu sayısı anında ölçülür.', 'Say hedged sentences firmly; hedges and fillers are counted instantly.')}</p></a>
      <a class="card hover ik-drill" href="#/speak/t/${shuffle(TASKS.filter((t) => ['is', 'ikna', 'itiraz'].includes(t.cat)))[0].id}"><span class="hc-ic">${icon('mic')}</span><h3>${L('İkna görevi konuş', 'Speak a persuasion task')}</h3><p class="small ink2">${L('Konuşma Stüdyosu’nda rastgele bir iş ya da fikir savunma görevi.', 'A random business or argument task in the Speaking Studio.')}</p></a>
    </div>
    <div class="section-title"><h2>${L('Konuşma yapıları', 'Speech structures')}</h2><span class="small muted">${L('Önce öğren, sonra kendi konunla kur ve söyle', 'Learn, build with your topic, say it')}</span></div>
    <div class="grid gauto">${FRAMEWORKS.map((f) => html`<a class="card hover" href="#/ikna/fw/${f.id}" data-fw="${f.id}"><b>${f.t}</b><div class="small ink2" style="margin-top:4px">${L('Ne zaman', 'When')}: ${f.k}</div><div class="tiny muted" style="margin-top:6px">${f.steps.map((s) => s[0]).join(' → ')}</div></a>`)}</div>
    <div class="section-title"><h2>${L('İkna ilkeleri', 'Principles')}</h2></div>
    <div class="grid gauto">${PRINCIPLES.map((p, i) => html`<a class="card hover" href="#/ikna/ilke/${p.id}" data-ilke="${p.id}"><div class="eyebrow">${i + 1}</div><b>${p.t}</b><div class="small ink2 clamp2" style="margin-top:4px">${p.d}</div></a>`)}</div>
    ${ses.length ? html`<div class="section-title"><h2>${L('Son çalışmaların', 'Recent practice')}</h2></div><div class="stack">${ses.slice(0, 6).map((s) => html`<div class="card row between"><span><b>${s.title}</b><br><span class="tiny muted">${new Date(s.at).toLocaleString('tr-TR')}</span></span><span class="chip">${s.score ?? '—'}${s.max ? '/' + s.max : ''}</span></div>`)}</div>` : ''}`);
}

function principle(el, p) {
  globalThis.verbumCrumb?.(p.t);
  el.innerHTML = String(html`<a class="btn ghost small" href="#/ikna">${icon('back')}${L('Atölye', 'Workshop')}</a>
    <div class="hero" style="margin-top:var(--s-3)"><div class="caps">${L('İkna ilkesi', 'Principle')}</div><h1 style="font-size:1.7rem">${p.t}</h1><p class="lede">${p.d}</p></div>
    <div class="grid g2"><div class="card"><div class="caps">${L('Zayıf', 'Weak')}</div><p class="serif" style="font-size:var(--t-md)">${p.zayif}</p></div>
      <div class="card"><div class="caps">${L('Güçlü', 'Strong')}</div><p class="serif" style="font-size:var(--t-md)">${p.guclu}</p>${canSpeak() ? html`<button class="btn sm" id="say">${icon('speaker')}${L('Dinle', 'Listen')}</button>` : ''}</div></div>
    <div class="card" style="margin-top:var(--s-4)"><div class="caps">${L('Şimdi sen', 'Your turn')}</div><p class="small">${L('Zayıf cümleyi bu ilkeye göre kendi cümlelerinle güçlü söyle. Sonra aynı ilkeyi kendi işinden bir konuda dene.', 'Say the weak line strongly in your own words, then apply the principle to your own topic.')}</p>
      <div id="pRec"></div><div id="pOut" style="margin-top:10px"></div></div>`);
  $('#say', el)?.addEventListener('click', () => speakText(p.guclu, 'tr', { rate: 0.95 }));
  recorderUI($('#pRec', el), { seconds: 45, label: L('Senin söyleyişin', 'Your version'), onDone: async (t) => {
    const out = $('#pOut', el); const st = talkStats(t);
    out.innerHTML = String(html`<p class="small">${L('Dolgu', 'Fillers')}: <b>${st.fillerTotal}</b> · ${L('Çekingen ifade', 'Hedges')}: <b>${st.hedgeTotal}</b> · ${L('Kelime', 'Words')}: <b>${st.words}</b></p><div id="pAi"></div>`);
    if (!(await aiReady())) return;
    const box = $('#pAi', out); box.innerHTML = String(html`<span class="spinner"></span>`);
    try {
      const g = await aiJSON({ feature: 'ikna', maxTokens: 500, system: 'You are VERBUM\'s Turkish persuasion coach. Evaluate one spoken attempt (speech-recognition transcript) against one persuasion principle. Turkish output, concise.', prompt: `Principle: ${p.t} — ${p.d}\nWeak original: ${p.zayif}\nLearner said: """${t}"""\nReturn ONLY JSON {"puan":1-10,"iyi":"1 cümle","gelistir":"1 cümle","ornek":"daha güçlü bir söyleyiş (konuşma dili)"}` });
      box.innerHTML = String(html`<div class="row between"><b>${Math.max(1, Math.min(10, Number(g.puan) || 0))}/10</b>${srcBadge('AI')}</div><p class="small">${icon('ok')} ${g.iyi || ''}</p><p class="small">${icon('target')} ${g.gelistir || ''}</p>${g.ornek ? html`<div class="sp-better serif">${g.ornek}</div>` : ''}`);
      await db.put('sessions', { id: uid('ses'), kind: 'ikna', mode: 'ilke', at: new Date().toISOString(), day: todayKey(), title: L('İlke', 'Principle') + ': ' + p.t, score: Number(g.puan) || null, max: 10, transcript: t });
    } catch (e) { box.innerHTML = String(html`<p class="tiny muted">${e.message || e}</p>`); }
  } });
}

// Small one-shot mic next to a textarea (short answers).
function miniMic(btn, ta) {
  if (!voiceInputSupport().ok) { btn.hidden = true; return; }
  btn.onclick = async () => {
    btn.disabled = true; btn.classList.add('on');
    const r = await listenOnce('tr', { timeoutMs: 30000 });
    btn.disabled = false; btn.classList.remove('on');
    if (r.ok) { ta.value = (ta.value ? ta.value.trim() + ' ' : '') + r.text; ta.dispatchEvent(new Event('input', { bubbles: true })); }
    else if (r.reason !== 'cancel') toast(L('Ses algılanamadı; yazarak devam edebilirsin.', 'No speech captured; you can type.'), 'warn');
  };
}

function fwPage(el, fw) {
  globalThis.verbumCrumb?.(fw.t.split(':')[0]);
  const tasks = TASKS.filter((t) => t.cerceve === fw.id);
  el.innerHTML = String(html`<a class="btn ghost small" href="#/ikna">${icon('back')}${L('Atölye', 'Workshop')}</a>
    <div class="hero" style="margin-top:var(--s-3)"><div class="caps">${L('Konuşma yapısı', 'Speech structure')}</div><h1 style="font-size:1.7rem">${fw.t}</h1><p class="lede">${L('Ne zaman kullanılır', 'When to use')}: ${fw.k}</p></div>
    <div class="card"><ol class="ik-steps">${fw.steps.map(([h, d, ex], i) => html`<li><div class="ik-n">${i + 1}</div><div><b>${h}</b><div class="small ink2">${d}</div><div class="small serif" style="margin-top:4px">“${ex}”</div></div></li>`)}</ol>
      ${canSpeak() ? html`<button class="btn sm" id="sayEx">${icon('speaker')}${L('Örneği baştan sona dinle', 'Listen to the whole example')}</button>` : ''}</div>
    <div class="section-title"><h2>${L('Kendi konunla kur', 'Build it with your topic')}</h2></div>
    <div class="card"><label class="field"><span>${L('Konu', 'Topic')}</span><textarea class="input" id="ikTopic" rows="2" data-no-draft placeholder="${L('ör. Komiteye yeni fon önerisi', 'e.g. a new fund proposal')}">${tasks[0]?.t || ''}</textarea></label>
      <div class="stack" style="margin-top:10px">${fw.steps.map(([h, d], i) => html`<label class="field ik-field"><span>${i + 1}. ${h} <span class="tiny muted">— ${d}</span></span><div class="row" style="gap:6px;align-items:flex-start"><textarea class="input grow" rows="2" data-step="${i}" data-no-draft></textarea><button class="icon-btn ik-mic" data-mic="${i}" aria-label="${L('Sesle doldur', 'Dictate')}: ${h}" title="${L('Sesle doldur', 'Dictate')}">${icon('mic')}</button></div></label>`)}</div>
      <div class="btn-row" style="margin-top:10px;flex-wrap:wrap"><button class="btn primary" id="ikBuild">${icon('spark')}${L('Birleştir ve değerlendir', 'Assemble & review')}</button><button class="btn" id="ikSpeak">${icon('mic')}${L('Bu yapıyla konuş', 'Speak with this structure')}</button></div>
      <div id="ikOut" style="margin-top:12px"></div></div>
    ${tasks.length ? html`<div class="section-title"><h2>${L('Bu yapıya uygun görevler', 'Tasks that fit this structure')}</h2></div><div class="grid gauto">${tasks.map((t) => html`<a class="card hover" href="#/speak/t/${t.id}"><b>${t.t}</b><div class="small ink2">${t.brief}</div></a>`)}</div>` : ''}`);
  $('#sayEx', el)?.addEventListener('click', () => speakText(fw.steps.map((s) => s[2]).join(' '), 'tr', { rate: 0.95 }));
  el.querySelectorAll('[data-mic]').forEach((b) => miniMic(b, el.querySelector(`[data-step="${b.dataset.mic}"]`)));
  $('#ikSpeak', el).onclick = () => { const t = $('#ikTopic', el).value.trim() || fw.t; location.hash = `#/speak/free/${encodeURIComponent(t)}/90/${fw.id}`; };
  $('#ikBuild', el).onclick = async () => {
    const parts = [...el.querySelectorAll('[data-step]')].map((x) => x.value.trim());
    const topic = $('#ikTopic', el).value.trim();
    if (parts.filter(Boolean).length < Math.min(2, fw.steps.length)) { toast(L('En az iki adımı doldur.', 'Fill at least two steps.'), 'warn'); return; }
    const out = $('#ikOut', el);
    const joined = parts.filter(Boolean).join(' ');
    const empty = fw.steps.filter((_, i) => !parts[i]).map((s) => s[0]);
    out.innerHTML = String(html`<div class="caps">${L('Birleştirilmiş konuşman', 'Your assembled talk')}</div><div class="sp-better serif">${joined}</div>${empty.length ? html`<p class="small" style="color:var(--warn)">${icon('warn')} ${L('Eksik adım', 'Missing step')}: ${empty.join(', ')}</p>` : ''}<div id="ikAi"></div>`);
    if (!(await aiReady())) { $('#ikAi', out).innerHTML = String(configureAI(true)); return; }
    const box = $('#ikAi', out); box.innerHTML = String(html`<span class="spinner"></span> ${L('Koç inceliyor…', 'Reviewing…')}`);
    try {
      const g = await aiJSON({ feature: 'ikna', maxTokens: 1200, temperature: 0.4, system: 'You are VERBUM\'s Turkish persuasion coach. The learner built a short talk step by step with a given structure. Give step-by-step feedback and a polished spoken version that keeps the learner\'s facts (never invent numbers — use [rakam] placeholders). Natural spoken Turkish.',
        prompt: `Structure: ${fw.t}\nTopic: ${topic || '-'}\n${fw.steps.map((s, i) => `Step ${i + 1} (${s[0]}): ${parts[i] || '(boş)'}`).join('\n')}\nReturn ONLY JSON {"adimlar":[{"adim":"adım adı","yorum":"1 cümle, somut"}],"metin":"cilalanmış konuşma metni (konuşma dili, 60-120 kelime)","genel":"1-2 cümle genel değerlendirme","puan":1-10}` });
      box.innerHTML = String(html`<div class="row between" style="margin-top:10px"><span class="caps">${L('Koçun yorumu', 'Coach')}</span>${srcBadge('AI')}</div>
        ${g.genel ? html`<p class="small">${g.genel}</p>` : ''}
        ${Array.isArray(g.adimlar) ? html`<ul class="small sp-list">${g.adimlar.slice(0, 6).map((a) => html`<li><b>${a.adim}:</b> ${a.yorum}</li>`)}</ul>` : ''}
        ${g.metin ? html`<div class="caps" style="margin-top:8px">${L('Cilalanmış hâli', 'Polished version')}</div><div class="sp-better serif">${g.metin}</div>
          <div class="btn-row" style="margin-top:8px">${canSpeak() ? html`<button class="btn sm" id="ikListen">${icon('speaker')}${L('Dinle', 'Listen')}</button>` : ''}<a class="btn sm primary" href="#/speak/free/${encodeURIComponent(topic || fw.t)}/90/${fw.id}">${icon('mic')}${L('Şimdi baştan sona söyle', 'Now say it all')}</a></div>` : ''}`);
      $('#ikListen', box)?.addEventListener('click', () => speakText(g.metin, 'tr', { rate: 0.95 }));
      await db.put('sessions', { id: uid('ses'), kind: 'ikna', mode: 'yapi', fw: fw.id, at: new Date().toISOString(), day: todayKey(), title: L('Yapı', 'Structure') + ': ' + fw.t.split(':')[0] + (topic ? ' · ' + topic : ''), score: Number(g.puan) || null, max: 10, parts, polished: g.metin || '' });
    } catch (e) { box.innerHTML = String(html`<p class="tiny muted">${e.message || e}</p>`); }
  };
}

// ── Objection drill: 5 rounds ──
function objections(el) {
  globalThis.verbumCrumb?.(L('İtiraz karşılama', 'Handle objections'));
  const set = shuffle(OBJECTIONS.slice()).slice(0, 5);
  const res = [];
  let i = 0;
  const draw = () => {
    const o = set[i];
    el.innerHTML = String(html`<a class="btn ghost small" href="#/ikna">${icon('back')}${L('Atölye', 'Workshop')}</a>
      <div class="hero" style="margin-top:var(--s-3)"><div class="caps">${L('İtiraz karşılama', 'Handle objections')} · ${i + 1}/${set.length}</div><h1 style="font-size:1.6rem">“${o.t}”</h1><p class="lede">${L('Durum', 'Situation')}: ${o.ctx}</p></div>
      <div class="card"><div class="row" style="gap:6px;flex-wrap:wrap">${FW.itiraz.steps.map((s, k) => html`<span class="chip">${k + 1}. ${s[0]}</span>`)}${canSpeak() ? html`<button class="btn sm ghost" id="hear">${icon('speaker')}${L('İtirazı dinle', 'Hear it')}</button>` : ''}</div>
        <div id="oRec" style="margin-top:12px"></div><div id="oOut" style="margin-top:12px"></div></div>`);
    $('#hear', el)?.addEventListener('click', () => speakText(o.t, 'tr'));
    recorderUI($('#oRec', el), { seconds: 45, label: L('Cevabın', 'Your answer'), onDone: (t) => grade(o, t) });
  };
  const grade = async (o, t) => {
    const out = $('#oOut', el); const st = talkStats(t);
    let g = null;
    if (await aiReady()) {
      out.innerHTML = String(html`<span class="spinner"></span> ${L('Koç değerlendiriyor…', 'Evaluating…')}`);
      try {
        g = await aiJSON({ feature: 'ikna', maxTokens: 700, system: 'You are VERBUM\'s Turkish negotiation coach. Evaluate a spoken reply (speech-recognition transcript) to a business objection using the steps: acknowledge, clarify, answer, confirm. Turkish output, concise, no invented facts.',
          prompt: `Situation: ${o.ctx}\nObjection: ${o.t}\nReply: """${t}"""\nReturn ONLY JSON {"puan":1-10,"adimlar":{"kabul":true/false,"netlestir":true/false,"cevapla":true/false,"teyit":true/false},"iyi":"1 cümle","gelistir":"1 cümle","ornek":"örnek bir cevap (konuşma dili, 40-70 kelime, uydurma rakam yok)"}` });
      } catch (e) { out.innerHTML = String(html`<p class="tiny muted">${e.message || e}</p>`); }
    }
    const a = g?.adimlar || {};
    const score = g ? Math.max(1, Math.min(10, Number(g.puan) || 0)) : null;
    res.push({ o: o.id, t, score, fillers: st.fillerTotal });
    out.innerHTML = String(html`${g ? html`<div class="row between"><b>${score}/10</b>${srcBadge('AI')}</div>
        <div class="row" style="gap:6px;flex-wrap:wrap;margin:8px 0">${[['kabul', 'Kabul'], ['netlestir', 'Netleştir'], ['cevapla', 'Cevapla'], ['teyit', 'Teyit']].map(([k, n]) => html`<span class="chip ${a[k] ? 'on' : ''}">${icon(a[k] ? 'check' : 'x')} ${n}</span>`)}</div>
        <p class="small">${icon('ok')} ${g.iyi || ''}</p><p class="small">${icon('target')} ${g.gelistir || ''}</p>${g.ornek ? html`<div class="caps">${L('Örnek cevap', 'Model answer')}</div><div class="sp-better serif">${g.ornek}</div>` : ''}` : configureAI(true)}
      <p class="tiny muted">${L('Dolgu', 'Fillers')}: ${st.fillerTotal} · ${L('Çekingen ifade', 'Hedges')}: ${st.hedgeTotal}</p>
      <div class="btn-row"><button class="btn primary" id="oNext">${i + 1 < set.length ? html`${icon('arrow')}${L('Sıradaki itiraz', 'Next objection')}` : html`${icon('check')}${L('Bitir', 'Finish')}`}</button></div>`);
    $('#oNext', el).onclick = async () => { if (++i < set.length) return draw(); await finish(); };
  };
  const finish = async () => {
    const scored = res.filter((r) => r.score != null);
    const avg = scored.length ? Math.round((scored.reduce((x, r) => x + r.score, 0) / scored.length) * 10) / 10 : null;
    await db.put('sessions', { id: uid('ses'), kind: 'ikna', mode: 'itiraz', at: new Date().toISOString(), day: todayKey(), title: L('İtiraz karşılama', 'Handle objections'), score: avg, max: 10, items: res });
    el.innerHTML = String(html`<div class="hero"><div class="caps">${L('Tur tamam', 'Round complete')}</div><h1>${avg != null ? avg + '/10' : L('Tamamlandı', 'Done')}</h1><p class="lede">${L(`${res.length} itirazı cevapladın.`, `You answered ${res.length} objections.`)}</p></div>
      <div class="btn-row"><a class="btn primary" href="#/ikna" id="again">${L('Atölyeye dön', 'Back to workshop')}</a><button class="btn" id="more">${icon('repeat')}${L('Yeni tur', 'New round')}</button></div>`);
    $('#more', el).onclick = () => objections(el);
  };
  draw();
}

// ── Committed sentences: 8 rounds, instant local check + optional AI ──
function committed(el) {
  globalThis.verbumCrumb?.(L('Kararlı cümle', 'Committed sentences'));
  const set = shuffle(WEAK_LINES.slice()).slice(0, 8);
  let i = 0; const res = [];
  const draw = () => {
    const w = set[i];
    el.innerHTML = String(html`<a class="btn ghost small" href="#/ikna">${icon('back')}${L('Atölye', 'Workshop')}</a>
      <div class="hero" style="margin-top:var(--s-3)"><div class="caps">${L('Kararlı cümle', 'Committed sentence')} · ${i + 1}/${set.length}</div><h1 style="font-size:1.5rem" class="serif">“${w.w}”</h1><p class="lede">${L('Aynı mesajı net, kısa ve kararlı söyle. Gerekirse somut bir rakam ya da tarih ekle (uydurabilirsin; bu bir alıştırma).', 'Say it firmly and briefly; add a concrete number or date if useful.')}</p></div>
      <div class="card"><div class="row" style="gap:6px;align-items:flex-start"><textarea class="input grow" id="cIn" rows="3" data-no-draft placeholder="${L('Kararlı söyleyişin…', 'Your firm version…')}"></textarea><button class="icon-btn ik-mic" id="cMic" aria-label="${L('Sesle söyle', 'Say it')}">${icon('mic')}</button></div>
        <div class="btn-row" style="margin-top:8px;flex-wrap:wrap"><button class="btn primary" id="cGo">${icon('check')}${L('Kontrol et', 'Check')}</button><button class="btn ghost" id="cHint">${icon('bulb')}${L('İpucu', 'Hint')}</button></div><div id="cOut" style="margin-top:10px"></div></div>`);
    const ta = $('#cIn', el); miniMic($('#cMic', el), ta); ta.focus();
    $('#cHint', el).onclick = () => { $('#cOut', el).innerHTML = String(html`<p class="small">${icon('bulb')} ${L('Şöyle başlayabilirsin', 'You could start')}: <i>${w.h}</i></p>`); };
    $('#cGo', el).onclick = async () => {
      const t = ta.value.trim(); if (!t) { ta.focus(); return; }
      const st = talkStats(t), orig = talkStats(w.w);
      const clean = st.hedgeTotal === 0 && st.fillerTotal === 0;
      const shorter = st.words <= orig.words + 3;
      const out = $('#cOut', el);
      out.innerHTML = String(html`<ul class="sp-obs"><li class="${st.hedgeTotal ? 'bad' : 'ok'}">${icon(st.hedgeTotal ? 'warn' : 'ok')}<span>${st.hedgeTotal ? L(`Hâlâ ${st.hedgeTotal} çekingen ifade var: ${Object.keys(st.hedges).join(', ')}`, `Still ${st.hedgeTotal} hedge(s)`) : L('Çekingen ifade yok.', 'No hedges.')}</span></li>
        <li class="${st.fillerTotal ? 'bad' : 'ok'}">${icon(st.fillerTotal ? 'warn' : 'ok')}<span>${st.fillerTotal ? L(`${st.fillerTotal} dolgu: ${Object.keys(st.fillers).join(', ')}`, `${st.fillerTotal} filler(s)`) : L('Dolgu yok.', 'No fillers.')}</span></li>
        <li class="${shorter ? 'ok' : 'warn'}">${icon(shorter ? 'ok' : 'warn')}<span>${L(`${orig.words} kelimeden ${st.words} kelimeye.`, `${orig.words} → ${st.words} words.`)}</span></li></ul><div id="cAi"></div>
        <div class="btn-row" style="margin-top:8px"><button class="btn" id="cNext">${i + 1 < set.length ? L('Sıradaki', 'Next') : L('Bitir', 'Finish')} ${icon('arrow')}</button></div>`);
      const r = { w: w.w, t, clean, score: null }; res.push(r);
      $('#cNext', el).onclick = async () => { if (++i < set.length) return draw(); await finish(); };
      if (await aiReady()) {
        const box = $('#cAi', out); box.innerHTML = String(html`<span class="spinner"></span>`);
        try {
          const g = await aiJSON({ feature: 'ikna', maxTokens: 300, system: 'You are VERBUM\'s Turkish speaking coach. Judge whether a rewrite keeps the meaning of a hedged sentence while sounding firm, brief and natural in spoken Turkish. Turkish output.', prompt: `Original: ${w.w}\nRewrite: ${t}\nReturn ONLY JSON {"puan":1-10,"yorum":"1 cümle","daha_iyi":"tek cümlelik daha iyi söyleyiş"}` });
          r.score = Math.max(1, Math.min(10, Number(g.puan) || 0));
          box.innerHTML = String(html`<p class="small"><b>${r.score}/10</b> · ${g.yorum || ''}</p>${g.daha_iyi ? html`<div class="sp-better serif">${g.daha_iyi}</div>` : ''}`);
        } catch (e) { box.innerHTML = String(html`<p class="tiny muted">${e.message || e}</p>`); }
      }
    };
  };
  const finish = async () => {
    const clean = res.filter((r) => r.clean).length;
    await db.put('sessions', { id: uid('ses'), kind: 'ikna', mode: 'guclu', at: new Date().toISOString(), day: todayKey(), title: L('Kararlı cümle', 'Committed sentences'), score: clean, max: res.length, items: res });
    el.innerHTML = String(html`<div class="hero"><div class="caps">${L('Tur tamam', 'Round complete')}</div><h1>${clean}/${res.length}</h1><p class="lede">${L('cümleyi çekingen ifade ve dolgu olmadan söyledin.', 'sentences said without hedges or fillers.')}</p></div>
      <div class="btn-row"><a class="btn primary" href="#/ikna">${L('Atölyeye dön', 'Back to workshop')}</a><button class="btn" id="more">${icon('repeat')}${L('Yeni tur', 'New round')}</button></div>`);
    $('#more', el).onclick = () => committed(el);
  };
  draw();
}
