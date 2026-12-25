// PROFESSIONAL LANGUAGE ACADEMY — finance, business, legal and diplomatic language across English,
// French, Italian and Spanish (#/pro/<section>). Phrases come from the language packs; the writing
// studio uses the user's own AI provider and never sends anything without an explicit request.
import { html, raw, $, $$, md } from '../core/util.js';
import { L, state, toast, setContext } from '../core/state.js';
import { icon, spinner } from '../ui/components.js';
import { ai, aiJSON, aiReady, AIError } from '../ai/client.js';
import { kvGet, kvSet } from '../core/db.js';
import { PRO_TASKS, PRO_KINDS, PRO_FORMS } from '../data/pro-tasks.js';
import { compareFacets, facets } from '../core/invariants.js';
import { configureAI } from './shared.js';
import { saveNote } from '../core/notebook.js';
import { academy, academyName, LANG_ACADEMIES, langName, langEn } from '../academies/registry.js';
import { getProfile } from '../academies/profile.js';
import { langPack } from '../academies/packs.js';
import { sayOnce, toDeck, provenance } from '../academies/kit.js';

const CAT = { email: ['E-posta', 'Email'], meeting: ['Toplantı', 'Meeting'], clarify: ['Netleştirme', 'Clarifying'], debate: ['Tartışma', 'Debate'], argue: ['Argüman', 'Argument'], business: ['İş', 'Business'], finance: ['Finans', 'Finance'], legal: ['Hukuk', 'Legal'], career: ['Kariyer', 'Career'] };
const SECS = [['tasks', 'mail', 'Yazışma görevleri', 'Correspondence tasks'], ['phrases', 'folder', 'Kalıplar', 'Phrases'], ['compare', 'grid', 'Dört dilde aynı işlev', 'Same function, four languages'], ['studio', 'quill', 'Yazı stüdyosu', 'Writing studio']];

export async function render(el, params) {
  const sec = SECS.find((s) => s[0] === params[0])?.[0] || 'tasks';
  const a = academy('pro');
  if (state.settings.academy !== 'pro') { const { setSetting } = await import('../core/state.js'); await setSetting('academy', 'pro', { silent: true }); document.dispatchEvent(new CustomEvent('verbum:academy', { detail: { id: 'pro' } })); }
  document.documentElement.style.setProperty('--academy', a.accent);
  globalThis.verbumCrumb?.(L(...SECS.find((s) => s[0] === sec).slice(2)));
  setContext({ label: academyName(a) });
  el.innerHTML = String(html`<div class="la-head" style="--academy:${a.accent}"><div class="row" style="gap:10px;align-items:center"><span class="ac-code" aria-hidden="true">${a.code}</span><div class="grow"><div class="eyebrow">${L(...a.sub)}</div><h1 class="la-title">${academyName(a)}</h1></div></div>
    <nav class="pill-tabs la-nav" aria-label="${L('Bölümler', 'Sections')}">${SECS.map(([id, ic, tr, en]) => html`<a class="chip ${sec === id ? 'on' : ''}" href="#/pro/${id}" ${sec === id ? raw('aria-current="page"') : ''}>${icon(ic)}${L(tr, en)}</a>`)}${LANG_ACADEMIES.map((l) => html`<a class="chip" href="#/la/${l}/pro">${l.toUpperCase()}</a>`)}</nav></div><div id="pb"></div>`);
  const all = LANG_ACADEMIES.flatMap((l) => (langPack(l)?.pro || []).map((p) => ({ ...p, lang: l })));
  await ({ tasks, phrases, compare, studio }[sec])($('#pb', el), Object.values(params).slice(1), all);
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

// ─────────────── Correspondence tasks (fictional; nothing is ever sent) ───────────────
const low = (s) => String(s || '').toLowerCase().replace(/i\u0307/g, 'i');
const digits = (s) => [...String(s).matchAll(/\d[\d.,\s]*\d|\d/g)].map((m) => m[0].replace(/[.,\s]/g, ''));
function found(text, group) {
  const t = low(text), ds = digits(text);
  return group.some((g) => { const gl = low(g); if (t.includes(gl)) return true; const gd = digits(g); return gd.length === 1 && /^\d+$/.test(g.replace(/[.,\s]/g, '')) && ds.includes(gd[0]); });
}
/** Local, explainable checks per dimension. Never a single blended score. */
export function checkReply(task, form, text) {
  const t = String(text || '').trim();
  const missing = task.keep.filter((g) => !found(t, g)).map((g) => g[0]);
  const missingAdd = task.add.filter((g) => !found(t, g)).map((g) => g[0]);
  const crit = compareFacets(task.msg, t).filter((f) => f.cls === 'mod' || f.cls === 'neg');
  // A promise: words of certainty (definitely, guaranteed, kesin), or a bare “will/‑ecek” with no hedge or negation at all.
  const F = facets(t);
  const promises = task.noCommit && (F.mod.includes('certain') || (F.mod.includes('commit') && !F.mod.includes('potential') && !F.neg.length));
  const acc = { ok: !missing.length && !missingAdd.length, notes: [...missing.map((x) => L(`Eksik: “${x}”`, `Missing: “${x}”`)), ...missingAdd.map((x) => L(`Görev gereği eklenmeli: “${x}”`, `Required by the task: “${x}”`))] };
  const cert = { ok: !promises, notes: promises ? [L('Söz verir gibi duruyor (‑ecek / will / kesin). Durum belirsiz; olasılık dili kullan.', 'Reads like a promise (will / definitely). The situation is uncertain; use the language of possibility.')] : crit.filter((f) => f.cls === 'neg' && f.lost.length).map((f) => f.note) };
  let fmt;
  if (form === 'email') { const first = t.split(/\n/)[0]; const g = /^(dear|hi|hello|good (morning|afternoon)|bonjour|madame|monsieur|buongiorno|gentile|estimad|sayın|merhaba|iyi günler)/i.test(first); const c = /(regards|best|sincerely|thank you|thanks|cordialement|bien à vous|cordiali saluti|saludos|saygılarımla|iyi çalışmalar|teşekkür)/i.test(t); fmt = { ok: g && c, notes: [...(g ? [] : [L('Selamlama yok.', 'No greeting.')]), ...(c ? [] : [L('Kapanış yok.', 'No sign-off.')])] }; }
  else if (form === 'desk') fmt = { ok: t.length > 0 && t.length <= 200, notes: t.length > 200 ? [L(`${t.length} karakter; masa mesajı için uzun (≤200).`, `${t.length} characters; long for a desk message (≤200).`)] : [] };
  else { const tr = /[çğıöşüİ]/.test(t) || /\b(ve|bir|için|ile|lütfen|rica|teşekkür)\b/i.test(t); fmt = { ok: tr, notes: tr ? [] : [L('Türkçe görünmüyor.', 'Does not look Turkish.')] }; }
  return { acc, cert, fmt, empty: !t };
}
async function tasks(el, params) {
  const id = params[0];
  const t = PRO_TASKS.find((x) => x.id === id);
  if (!t) {
    const done = await kvGet('pro:tasks', {});
    setContext({ ...(state.context || {}), text: 'Correspondence tasks: ' + PRO_TASKS.map((x) => `${x.kind}: ${x.msg}`).join(' | ') });
    el.innerHTML = String(html`<p class="small">${L('Kurgusal yazışmalar: gelen mesajı oku, aynı cevabı resmî e-posta, masa mesajı ve Türkçe olarak yaz. Rakamlar, tarihler ve “gösterge/indicative” gibi kayıtlar korunmalı. Hiçbir şey gönderilmez.', 'Fictional correspondence: read the incoming message and write the same reply as a formal email, a desk message and in Turkish. Figures, dates and qualifiers such as “indicative” must be kept. Nothing is ever sent.')}</p>
      <div class="card">${PRO_TASKS.map((x) => html`<a class="list-row" href="#/pro/tasks/${x.id}"><span class="badge">${x.lang.toUpperCase()}</span><span class="grow"><b lang="${x.lang}">${x.msg}</b><div class="small muted">${L(...PRO_KINDS[x.kind])} · ${x.from}</div></span>${done[x.id] ? html`<span class="badge a">${icon('check')}${done[x.id]}/3</span>` : ''}</a>`)}</div>`);
    return;
  }
  const KEY = 'pro:task:' + t.id;
  const saved = await kvGet(KEY, { drafts: {} });
  const ready = await aiReady();
  setContext({ ...(state.context || {}), label: L('Yazışma görevi', 'Correspondence task'), exercise: `Incoming (${t.lang}): ${t.msg}\nTask: ${t.task[1]}\nMust keep: ${t.keep.map((g) => g[0]).join(', ')}` });
  el.innerHTML = String(html`<a class="btn ghost sm" href="#/pro/tasks">${icon('back')}${L('Görevler', 'Tasks')}</a>
    <div class="card" style="margin-top:10px"><div class="row" style="gap:6px;flex-wrap:wrap"><span class="badge">${L(...PRO_KINDS[t.kind])}</span><span class="tiny muted">${t.from} · ${L('gelen mesaj', 'incoming message')}</span></div>
      <p class="serif" lang="${t.lang}" style="font-size:18px;margin:8px 0">“${t.msg}”</p><p class="small"><b>${L('Görev', 'Task')}:</b> ${L(...t.task)}</p>
      <p class="tiny muted">${L('Korunması gerekenler', 'Must be kept')}: ${t.keep.map((g) => html`<span class="chip sm">${g[0]}</span> `)}${t.add.length ? html` · ${L('eklenmesi gereken', 'must be added')}: ${t.add.map((g) => html`<span class="chip sm">${g[0]}</span> `)}` : ''}${t.noCommit ? html` · ${L('söz verme', 'no promises')}` : ''}</p></div>
    <div class="grid g3 pro-forms" style="margin-top:10px">${PRO_FORMS.map(([f, name, help]) => html`<div class="card stack" style="gap:6px"><label class="field"><span>${L(...name)}</span><textarea class="input" data-f="${f}" rows="${f === 'desk' ? 3 : 7}" ${f === 'tr' ? 'lang="tr"' : html`lang="${t.lang}"`}>${saved.drafts[f] || ''}</textarea><span class="field-help">${L(...help)}</span></label><div class="pro-check" id="chk-${f}" aria-live="polite"></div></div>`)}</div>
    <div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn primary" id="chk">${icon('check')}${L('Kontrol et', 'Check')} <kbd class="hide-m">Ctrl Enter</kbd></button>${ready ? html`<button class="btn" id="aiEval">${icon('spark')}${L('AI ile ayrı ayrı değerlendir', 'AI evaluation by dimension')}</button>` : ''}<span class="tiny muted" style="align-self:center">${L('Gönder düğmesi yok: bu bir alıştırma.', 'There is no send button: this is practice.')}</span></div>
    <div id="aiOut"></div>`);
  const drafts = () => Object.fromEntries($$('[data-f]', el).map((x) => [x.dataset.f, x.value]));
  let sT = 0;
  $$('[data-f]', el).forEach((x) => x.addEventListener('input', () => { clearTimeout(sT); sT = setTimeout(() => kvSet(KEY, { ...saved, drafts: drafts() }), 500); }));
  const dim = (name, r) => html`<li class="${r.ok ? 'ok-t' : 'warn-t'}">${icon(r.ok ? 'ok' : 'warn')} <b>${name}</b>${r.notes.length ? html`: ${r.notes.join(' ')}` : ''}</li>`;
  const runCheck = async () => {
    const d = drafts(); let good = 0;
    for (const [f] of PRO_FORMS) {
      const r = checkReply(t, f, d[f]); const box = $('#chk-' + f, el);
      if (r.empty) { box.innerHTML = String(html`<p class="tiny muted">${L('Boş', 'Empty')}</p>`); continue; }
      if (r.acc.ok && r.cert.ok && r.fmt.ok) good++;
      box.innerHTML = String(html`<ul class="pro-dims">${dim(L('Doğruluk', 'Accuracy'), r.acc)}${dim(L('Kesinlik', 'Certainty'), r.cert)}${dim(L('Biçim', 'Form'), r.fmt)}</ul><p class="tiny muted">${L('Ton ve netlik için AI değerlendirmesini kullan.', 'Use the AI evaluation for tone and clarity.')}</p>`);
    }
    const all = await kvGet('pro:tasks', {}); all[t.id] = Math.max(all[t.id] || 0, good); await kvSet('pro:tasks', all);
    await kvSet(KEY, { ...saved, drafts: d, checkedAt: new Date().toISOString() });
  };
  $('#chk', el).onclick = runCheck;
  $('#aiEval', el)?.addEventListener('click', async (e) => {
    const d = drafts(); if (!Object.values(d).some((x) => x.trim())) { toast(L('Önce en az bir cevap yaz.', 'Write at least one reply first.'), 'warn'); return; }
    const b = e.currentTarget; b.disabled = true; const out = $('#aiOut', el); out.classList.remove('ai-result'); out.innerHTML = String(spinner());
    try {
      const j = await aiJSON({ feature: 'pro-task', maxTokens: 900, system: 'You assess professional correspondence written by a Turkish learner. Score each reply separately on four dimensions, 1-5, with one short note each, in Turkish: accuracy (facts kept exactly), tone (fits the relationship), clarity, completeness (does what the task asks). Never merge dimensions. Be strict on changed figures, dates, qualifiers such as "indicative", and on promises the writer cannot make.',
        prompt: `Incoming: ${t.msg}\nTask: ${t.task[1]}\nMust keep: ${t.keep.map((g) => g[0]).join(', ')}${t.add.length ? '\nMust add: ' + t.add.map((g) => g[0]).join(', ') : ''}${t.noCommit ? '\nNo promises allowed.' : ''}\n\nReplies:\n${PRO_FORMS.filter(([f]) => d[f].trim()).map(([f]) => `[${f}]\n${d[f]}`).join('\n\n')}\n\nReturn {"email":{"accuracy":{"score":n,"note":""},"tone":{...},"clarity":{...},"completeness":{...}},"desk":{...},"tr":{...}} with only the forms given.` });
      const DN = { accuracy: L('Doğruluk', 'Accuracy'), tone: L('Ton', 'Tone'), clarity: L('Netlik', 'Clarity'), completeness: L('Eksiksizlik', 'Completeness') };
      out.classList.add('ai-result');
      out.innerHTML = String(html`<div class="card" style="margin-top:10px">${provenance('ai')}<div class="grid g3">${PRO_FORMS.filter(([f]) => j[f]).map(([f, name]) => html`<div><div class="eyebrow">${L(...name)}</div><ul class="pro-dims">${Object.entries(DN).map(([k, n]) => j[f][k] ? html`<li><b>${n}</b> ${Math.max(1, Math.min(5, Number(j[f][k].score) || 0))}/5 — <span class="small">${j[f][k].note || ''}</span></li>` : '')}</ul></div>`)}</div></div>`);
    } catch (err) { out.innerHTML = String(html`<div class="notice bad">${err instanceof AIError ? err.message : String(err.message || err)}</div>`); }
    b.disabled = false;
  });
  import('../ui/shortcuts.js').then((m) => m.setActions({ submit: runCheck }));
  if (Object.values(saved.drafts).some((x) => x && x.trim())) runCheck();
}
