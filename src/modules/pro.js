// PROFESSIONAL LANGUAGE ACADEMY — finance, business, legal and diplomatic language across English,
// French, Italian and Spanish (#/pro/<section>). Phrases come from the language packs; the writing
// studio uses the user's own AI provider and never sends anything without an explicit request.
import { html, raw, $, $$, md } from '../core/util.js';
import { L, state, toast, setContext } from '../core/state.js';
import { icon, spinner } from '../ui/components.js';
import { ai, aiReady, AIError } from '../ai/client.js';
import { configureAI } from './shared.js';
import { saveNote } from '../core/notebook.js';
import { academy, academyName, LANG_ACADEMIES, langName, langEn } from '../academies/registry.js';
import { getProfile } from '../academies/profile.js';
import { langPack } from '../academies/packs.js';
import { sayOnce, toDeck, provenance } from '../academies/kit.js';

const CAT = { email: ['E-posta', 'Email'], meeting: ['Toplantı', 'Meeting'], clarify: ['Netleştirme', 'Clarifying'], debate: ['Tartışma', 'Debate'], argue: ['Argüman', 'Argument'], business: ['İş', 'Business'], finance: ['Finans', 'Finance'], legal: ['Hukuk', 'Legal'], career: ['Kariyer', 'Career'] };
const SECS = [['phrases', 'folder', 'Kalıplar', 'Phrases'], ['compare', 'grid', 'Dört dilde aynı işlev', 'Same function, four languages'], ['studio', 'quill', 'Yazı stüdyosu', 'Writing studio']];

export async function render(el, params) {
  const sec = SECS.find((s) => s[0] === params[0])?.[0] || 'phrases';
  const a = academy('pro');
  if (state.settings.academy !== 'pro') { const { setSetting } = await import('../core/state.js'); await setSetting('academy', 'pro', { silent: true }); document.dispatchEvent(new CustomEvent('verbum:academy', { detail: { id: 'pro' } })); }
  document.documentElement.style.setProperty('--academy', a.accent);
  globalThis.verbumCrumb?.(L(...SECS.find((s) => s[0] === sec).slice(2)));
  setContext({ label: academyName(a) });
  el.innerHTML = String(html`<div class="la-head" style="--academy:${a.accent}"><div class="row" style="gap:10px;align-items:center"><span class="ac-code" aria-hidden="true">${a.code}</span><div class="grow"><div class="eyebrow">${L(...a.sub)}</div><h1 class="la-title">${academyName(a)}</h1></div></div>
    <nav class="pill-tabs la-nav" aria-label="${L('Bölümler', 'Sections')}">${SECS.map(([id, ic, tr, en]) => html`<a class="chip ${sec === id ? 'on' : ''}" href="#/pro/${id}" ${sec === id ? raw('aria-current="page"') : ''}>${icon(ic)}${L(tr, en)}</a>`)}${LANG_ACADEMIES.map((l) => html`<a class="chip" href="#/la/${l}/pro">${l.toUpperCase()}</a>`)}</nav></div><div id="pb"></div>`);
  const all = LANG_ACADEMIES.flatMap((l) => (langPack(l)?.pro || []).map((p) => ({ ...p, lang: l })));
  await ({ phrases, compare, studio }[sec])($('#pb', el), Object.values(params).slice(1), all);
}

async function phrases(el, params, all) {
  const lf = params[0] || '', cf = params[1] || '';
  const list = all.filter((p) => (!lf || p.lang === lf) && (!cf || p.cat === cf));
  const cats = [...new Set(all.map((p) => p.cat))];
  setContext({ ...(state.context || {}), text: list.slice(0, 60).map((p) => `[${p.lang}] ${p.x} — ${p.tr} (${p.cat})`).join('\n') });
  el.innerHTML = String(html`<p class="small muted">${provenance('editorial')} ${L('Kalıplar ilgili akademilerin paketlerinden gelir; her biri sesli dinlenip karta dönüştürülebilir.', 'Phrases come from each academy’s pack; each can be played and turned into a card.')}</p>
    <div class="chips" style="margin:8px 0">${['', ...LANG_ACADEMIES].map((l) => html`<a class="chip ${lf === l ? 'on' : ''}" href="#/pro/phrases/${l}/${cf}">${l ? langName(l) : L('Tüm diller', 'All languages')}</a>`)}</div>
    <div class="chips" style="margin-bottom:10px">${['', ...cats].map((c) => html`<a class="chip ${cf === c ? 'on' : ''}" href="#/pro/phrases/${lf}/${c}">${c ? L(...(CAT[c] || [c, c])) : L('Tüm alanlar', 'All areas')}</a>`)}</div>
    <div class="card">${list.map((p) => html`<div class="list-row" style="align-items:flex-start"><span class="badge">${p.lang.toUpperCase()}</span><button class="icon-btn" data-say="${all.indexOf(p)}" aria-label="${L('Sesli oku', 'Read aloud')}">${icon('speaker')}</button><div class="grow"><b lang="${p.lang}">${p.x}</b> <span class="badge c">${L(...(CAT[p.cat] || [p.cat, p.cat]))}</span><div class="small">${p.tr}</div><div class="small muted"><em lang="${p.lang}">${p.ex}</em></div></div><button class="icon-btn" data-card="${all.indexOf(p)}" aria-label="${L('Karta ekle', 'Add card')}">${icon('plus')}</button></div>`)}</div>`);
  $$('[data-say]', el).forEach((b) => (b.onclick = () => { const p = all[b.dataset.say]; sayOnce(p.ex, p.lang); }));
  $$('[data-card]', el).forEach((b) => (b.onclick = () => { const p = all[b.dataset.card]; toDeck({ lang: p.lang, sub: 'expr', front: p.x, back: `${p.tr}\n${p.ex}`, ref: `la:${p.lang}:p:${p.x}` }); }));
}

async function compare(el, params, all) {
  const cats = [...new Set(all.map((p) => p.cat))];
  setContext({ ...(state.context || {}), text: all.slice(0, 80).map((p) => `[${p.lang}] ${p.x} — ${p.tr} (${p.cat})`).join('\n') });
  el.innerHTML = String(html`<p class="small">${L('Aynı iletişim işlevi için dört dilin kalıpları yan yana: e-posta, toplantı, itiraz, finans terimleri…', 'Phrases for the same communicative function side by side in four languages: email, meetings, objections, finance terms…')}</p>
    ${cats.map((c) => html`<h2 class="section-title">${L(...(CAT[c] || [c, c]))}</h2><div class="grid g2">${LANG_ACADEMIES.map((l) => { const ps = all.filter((p) => p.lang === l && p.cat === c); return ps.length ? html`<div class="card"><div class="eyebrow">${langName(l)}</div>${ps.map((p) => html`<div class="small" style="margin-bottom:6px"><b lang="${l}">${p.x}</b> — <span class="muted">${p.tr}</span></div>`)}</div>` : ''; })}</div>`)}`);
}

async function studio(el) {
  const ready = await aiReady();
  const kinds = [['email', L('İş e-postası', 'Business email')], ['followup', L('Takip e-postası', 'Follow-up email')], ['decline', L('Kibar ret', 'Polite decline')], ['summary', L('Yönetici özeti', 'Executive summary')], ['minutes', L('Toplantı notu', 'Meeting minutes')], ['pitch', L('Kısa sunum metni', 'Short pitch')]];
  el.innerHTML = String(html`${ready ? '' : configureAI()}<div class="card stack" style="max-width:760px">
    <div class="grid g2"><label class="field"><span>${L('Dil', 'Language')}</span><select class="input" id="sl">${LANG_ACADEMIES.map((l) => html`<option value="${l}">${langName(l)}</option>`)}</select></label>
      <label class="field"><span>${L('Metin türü', 'Text type')}</span><select class="input" id="sk">${kinds.map(([v, t]) => html`<option value="${v}">${t}</option>`)}</select></label></div>
    <label class="field"><span>${L('Ne söylemek istiyorsun? (Türkçe yazabilirsin)', 'What do you want to say? (You can write in Turkish)')}</span><textarea class="input" id="si" rows="5"></textarea><span class="field-help">${L('Metin yalnız “Yaz” deyince kendi AI sağlayıcına gönderilir. Gizli bilgi eklemekten kaçın.', 'The text is sent to your own AI provider only when you press “Write”. Avoid including confidential information.')}</span></label>
    <label class="field"><span>${L('Ton', 'Tone')}</span><select class="input" id="st"><option value="formal">${L('Resmî', 'Formal')}</option><option value="neutral" selected>${L('Nötr profesyonel', 'Neutral professional')}</option><option value="warm">${L('Sıcak profesyonel', 'Warm professional')}</option></select></label>
    <div class="row" style="gap:8px"><button class="btn primary" id="go">${icon('spark')}${L('Yaz', 'Write')}</button><button class="btn ghost" id="stop" hidden>${L('Durdur', 'Stop')}</button></div><div id="out"></div></div>`);
  let ctl = null, last = '';
  $('#go', el).onclick = async () => {
    const lang = $('#sl', el).value, kind = $('#sk', el).value, input = $('#si', el).value.trim();
    if (!input) { toast(L('Önce ne yazmak istediğini anlat.', 'Describe what you want to write first.'), 'warn'); return; }
    if (!(await aiReady())) { toast(L('Önce yapay zekâyı yapılandır.', 'Configure AI first.'), 'warn'); return; }
    const prof = await getProfile(lang);
    const out = $('#out', el); out.innerHTML = String(spinner()); ctl = new AbortController(); $('#stop', el).hidden = false;
    try {
      last = await ai({ signal: ctl.signal, feature: 'pro-studio', maxTokens: 1200, system: `You write professional ${langEn(lang)} for a Turkish professional (CEFR ${prof.level}) in finance/business. ${lang === 'es' ? `Regional preference: ${prof.region}.` : ''} First give the finished ${kinds.find((k) => k[0] === kind)[1]} in ${langEn(lang)} (tone: ${$('#st', el).value}). Then, under a heading "Notlar", explain in Turkish 3–6 key phrase choices (register, why this wording) so the learner can reuse them. Do not invent facts, figures, names or dates that the user did not give; use placeholders like [date] instead.`, prompt: input, onText: (t) => { out.innerHTML = md(t); } });
      out.innerHTML = String(html`${provenance('ai')}<div class="prose">${raw(md(last))}</div><div class="row" style="gap:6px;margin-top:8px"><button class="btn sm" id="cp">${icon('copy')}${L('Kopyala', 'Copy')}</button><button class="btn sm" id="sv">${icon('note')}${L('Deftere kaydet', 'Save to notebook')}</button></div>`);
      $('#cp', el).onclick = () => navigator.clipboard?.writeText(last).then(() => toast(L('Kopyalandı.', 'Copied.'), 'ok'));
      $('#sv', el).onclick = async () => { await saveNote({ title: `${langName(lang)} · ${kinds.find((k) => k[0] === kind)[1]}`, text: last, source: 'Verbum AI', tags: [lang, 'pro'] }); toast(L('Kaydedildi.', 'Saved.'), 'ok'); };
    } catch (e) { out.innerHTML = String(html`<div class="notice bad">${e instanceof AIError ? e.message : String(e.message || e)}</div>`); }
    finally { ctl = null; $('#stop', el).hidden = true; }
  };
  $('#stop', el).onclick = () => ctl?.abort();
}
