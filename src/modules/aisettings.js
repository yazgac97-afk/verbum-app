import { html, $, esc } from '../core/util.js';
import { L, state, setSetting, toast, setContext } from '../core/state.js';
import { kvGet, kvSet } from '../core/db.js';
import { setSecret, getSecret, secretInfo, delSecret, maskKey } from '../core/secure.js';
import { icon, confirmBox } from '../ui/components.js';
import { PROVIDERS, VERIFIED_PRICES, PRICES_VERIFIED_ON, listModels, testConnection, errorText, modelTier, priceFor, usageSummary, aiStatus, aiReady, emitStatus, currentProvider } from '../ai/client.js';
import { setActions } from '../ui/shortcuts.js';

// YAPAY ZEKÂ AYARLARI / AI SETTINGS — primary flow: PASTE KEY → SAVE → TEST → USE AI.
// Each provider keeps its own key (encrypted), model and endpoint. Nothing here claims success
// without a real response from the provider.

const TIER = { fast: ['HIZLI', 'FAST'], balanced: ['DENGELİ', 'BALANCED'], advanced: ['GELİŞMİŞ', 'ADVANCED'] };
const STORAGE_NOTE = () => globalThis.VerbumAndroid?.vaultEncrypt
  ? L('Anahtar Android Keystore ile şifrelenir (cihaz destekliyorsa donanım korumalı). Uygulama veritabanında yalnızca şifreli metin tutulur; dışa aktarım ve yedeklere girmez.', 'The key is encrypted with the Android Keystore (hardware-backed where supported). Only ciphertext is kept in the app database; it is never included in exports or backups.')
  : L('Anahtar, bu cihazda üretilen ve okunamayan (non-extractable) bir WebCrypto anahtarıyla AES-GCM ile şifrelenir; dışa aktarım ve yedeklere girmez, loglara yazılmaz. Bu, Windows Kimlik Bilgisi Yöneticisi değildir; en güçlü kurulum için Anthropic’te sunucu tarafı proxy modunu kullan.', 'The key is encrypted with AES-GCM under a non-extractable WebCrypto key created on this device; it is never included in exports or backups and never logged. This is not the Windows Credential Manager — for the strongest setup use server-side proxy mode for Anthropic.');

const fmtN = (n) => new Intl.NumberFormat(state.settings.lang === 'tr' ? 'tr-TR' : 'en-GB').format(n || 0);
const fmtUsd = (x) => x == null ? '—' : '$' + (x < 0.01 && x > 0 ? x.toFixed(4) : x.toFixed(2));
const fmtTime = (iso) => iso ? new Date(iso).toLocaleString(state.settings.lang === 'tr' ? 'tr-TR' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : '—';

export async function render(el, params) {
  const s = state.settings.ai;
  let p = params[0] && PROVIDERS[params[0]] ? params[0] : s.provider;
  setContext({ label: L('Yapay Zekâ Ayarları', 'AI Settings') });
  const cfg = s.providers[p] || {};
  const info = await secretInfo(p);
  const masked = info ? maskKey(await getSecret(p)) : '';
  const cached = await kvGet('models:' + p, null);
  const status = await aiStatus();
  const lastTest = (await kvGet('aitest:' + p, null));
  const u = await usageSummary();
  const active = p === s.provider;
  const proxy = p === 'anthropic' && cfg.mode === 'proxy';
  const stepDone = [!!info || proxy, !!info || proxy, !!cfg.model, lastTest?.code === 'CONNECTED' && lastTest.model === cfg.model];

  el.innerHTML = String(html`
  <div class="hero" style="margin-bottom:var(--s-6)"><div class="eyebrow">${L('Kişisel', 'Personal')}</div><h1>${L('Yapay Zekâ Ayarları', 'AI Settings')}</h1>
    <p class="lede">${L('Verbum’daki tüm yapay zekâ özellikleri (Mentor, sözlükçü, stüdyo, senaryolar, kitap uzmanı) buradaki tek yapılandırmayı kullanır.', 'Every AI feature in Verbum (Mentor, lexicographer, studio, scenarios, book scholar) uses this single configuration.')}</p></div>

  <div class="card" style="margin-bottom:var(--s-6)">
    <div class="row between" style="flex-wrap:wrap;gap:12px">
      <div><div class="eyebrow">${L('Durum', 'Status')}</div>
        <div class="row" style="margin-top:8px;gap:10px">${statusPill(active ? status : (lastTest?.code === 'CONNECTED' ? 'connected' : info || proxy ? 'unverified' : 'unconfigured'))}
          <span class="small ink2">${PROVIDERS[p].name}${cfg.model ? ' · ' + cfg.model : ''}${active ? html` · <strong>${L('aktif sağlayıcı', 'active provider')}</strong>` : ''}</span></div></div>
      <div class="row" style="gap:8px">${!active ? html`<button class="btn" id="makeActive">${L('Bu sağlayıcıyı kullan', 'Use this provider')}</button>` : ''}<a class="btn ${stepDone[3] && active ? 'primary' : ''}" href="#/mentor" ${stepDone[3] && active ? '' : 'aria-disabled="true"'}>${icon('spark')}${L('Yapay zekâyı kullan', 'Use AI')}</a></div>
    </div>
    <div class="steps" style="margin:18px 0 6px">${stepDone.map((d) => html`<i class="${d ? 'on' : ''}"></i>`)}</div>
    <div class="row tiny muted" style="justify-content:space-between">${[L('1 · Anahtarı yapıştır', '1 · Paste key'), L('2 · Kaydet', '2 · Save'), L('3 · Model seç', '3 · Pick model'), L('4 · Test et', '4 · Test')].map((t, i) => html`<span style="${stepDone[i] ? 'color:var(--ink)' : ''}">${t}</span>`)}</div>
  </div>

  <div class="settings-layout">
    <nav class="settings-nav" aria-label="${L('Bölümler', 'Sections')}">
      <a href="#ais-provider" class="on">${L('Sağlayıcı', 'Provider')}</a><a href="#ais-key">${L('API anahtarı', 'API key')}</a><a href="#ais-model">${L('Model', 'Model')}</a><a href="#ais-usage">${L('Kullanım', 'Usage')}</a><a href="#ais-limits">${L('Limitler', 'Limits')}</a><a href="#ais-prices">${L('Fiyatlar', 'Prices')}</a><a href="#ais-security">${L('Güvenlik', 'Security')}</a>
    </nav>
    <div>
      <section class="settings-section" id="ais-provider" style="border-top:0;padding-top:0">
        <h2>${L('Sağlayıcı', 'Provider')}</h2>
        <label class="field"><span>${L('Yapılandırılan sağlayıcı', 'Provider being configured')}</span>
          <select class="input" id="prov">${Object.entries(PROVIDERS).map(([id, v]) => html`<option value="${id}" ${id === p ? 'selected' : ''}>${v.name}${id === 'anthropic' ? L(' (varsayılan)', ' (default)') : ''}${id === s.provider ? ' ✓' : ''}</option>`)}</select></label>
        <p class="field-help">${L('Her sağlayıcının anahtarı, modeli ve adresi ayrı saklanır; birini değiştirmek diğerini etkilemez. Uygulama yalnızca “aktif” sağlayıcıyı kullanır.', 'Each provider keeps its own key, model and endpoint; changing one never affects another. The app uses only the “active” provider.')}</p>
        ${p === 'anthropic' ? html`<div class="field-label" style="margin-top:14px">${L('Bağlantı modu', 'Connection mode')}</div>
          <div class="seg" role="radiogroup"><button data-mode="direct" class="${cfg.mode !== 'proxy' ? 'on' : ''}">${L('Doğrudan (kendi anahtarım)', 'Direct (my own key)')}</button><button data-mode="proxy" class="${proxy ? 'on' : ''}">${L('Sunucu proxy', 'Server proxy')}</button></div>
          ${proxy ? html`<label class="field" style="margin-top:12px"><span>${L('Proxy adresi', 'Proxy URL')}</span><div class="key-field"><input class="input" id="base" value="${cfg.baseUrl || ''}" placeholder="https://verbum-proxy.example.workers.dev"><button class="btn" id="saveBase">${L('Kaydet', 'Save')}</button></div><div class="field-help">${L('Anahtar sunucunda kalır, uygulamaya hiç girmez. Kurulum: docs/AI-PROXY.md.', 'The key stays on your server and never enters the app. Setup: docs/AI-PROXY.md.')}</div></label>` : ''}` : ''}
        ${p === 'compatible' || p === 'openai' ? html`<label class="field" style="margin-top:14px"><span>${L('API temel adresi', 'API base URL')}</span><div class="key-field"><input class="input" id="base" value="${cfg.baseUrl || ''}" placeholder="${p === 'openai' ? 'https://api.openai.com' : 'https://…/v1'}"><button class="btn" id="saveBase">${L('Kaydet', 'Save')}</button></div><div class="field-help">${p === 'compatible' ? L('OpenAI Chat Completions biçimini destekleyen herhangi bir sağlayıcı (ör. OpenRouter, Groq, Mistral, yerel sunucu). Tarayıcıdan erişime (CORS) izin vermelidir.', 'Any provider that speaks the OpenAI Chat Completions format (e.g. OpenRouter, Groq, Mistral, a local server). It must allow browser access (CORS).') : L('Genellikle değiştirmen gerekmez.', 'Usually you do not need to change this.')}</div></label>` : ''}
      </section>

      ${proxy ? '' : html`<section class="settings-section" id="ais-key">
        <h2>${L('API anahtarı', 'API key')}</h2>
        <div class="notice warn" style="margin-bottom:14px">${icon('key')}<div>${L('Bir tüketici aboneliği (Claude Pro/Max, ChatGPT Plus, Gemini Advanced) API erişimi sağlamaz. Anahtarı sağlayıcının geliştirici konsolundan almalı ve orada faturalandırmayı açmalısın.', 'A consumer subscription (Claude Pro/Max, ChatGPT Plus, Gemini Advanced) does not provide API access. Get the key from the provider’s developer console and set up billing there.')} ${PROVIDERS[p].console ? html`<a href="${PROVIDERS[p].console}" target="_blank" rel="noopener">${L('Anahtar al', 'Get a key')} ↗</a>` : ''}</div></div>
        ${info ? html`<div class="list-row" style="margin-bottom:12px"><span class="grow"><span class="mono">${masked}</span><div class="tiny muted">${L('Kaydedildi', 'Saved')} ${fmtTime(info.savedAt)} · ${info.alg === 'android-keystore' ? 'Android Keystore' : 'AES-GCM (WebCrypto)'}</div></span>${statusPill(lastTest?.code === 'CONNECTED' && lastTest.model === cfg.model ? 'connected' : lastTest && lastTest.code !== 'CONNECTED' ? 'error' : 'unverified')}</div>` : ''}
        <label class="field"><span>${info ? L('Anahtarı değiştir', 'Replace key') : L('Anahtarını yapıştır', 'Paste your key')}</span>
          <div class="key-field"><input class="input" id="key" type="password" autocomplete="off" spellcheck="false" placeholder="${PROVIDERS[p].keyHint}" aria-label="API key">
          <button class="icon-btn" id="eye" title="${L('Göster / gizle', 'Show / hide')}" aria-label="${L('Göster / gizle', 'Show / hide')}" aria-pressed="false">${icon('eye')}</button></div></label>
        <div class="btn-row" style="flex-wrap:wrap">
          <button class="btn" id="paste">${icon('clipboard')}${L('Panodan yapıştır', 'Paste from clipboard')}</button>
          <button class="btn primary" id="save">${icon('check')}${L('Kaydet', 'Save')}</button>
          <button class="btn" id="test" ${info ? '' : 'disabled'}>${icon('wifi')}${L('Bağlantıyı test et', 'Test connection')}</button>
          ${info ? html`<button class="btn danger" id="del">${icon('trash')}${L('Sil', 'Delete')}</button>` : ''}
        </div>
        <div id="testOut" style="margin-top:14px" aria-live="polite">${lastTest ? testView(lastTest) : ''}</div>
      </section>`}
      ${proxy ? html`<section class="settings-section" id="ais-key"><h2>${L('Bağlantı testi', 'Connection test')}</h2><button class="btn primary" id="test" ${cfg.baseUrl ? '' : 'disabled'}>${icon('wifi')}${L('Bağlantıyı test et', 'Test connection')}</button><div id="testOut" style="margin-top:14px" aria-live="polite">${lastTest ? testView(lastTest) : ''}</div></section>` : ''}

      <section class="settings-section" id="ais-model">
        <div class="row between"><h2 style="margin:0">${L('Model', 'Model')}</h2><button class="btn small" id="refresh" ${info || proxy ? '' : 'disabled'}>${icon('refresh')}${L('Listeyi sağlayıcıdan getir', 'Fetch list from provider')}</button></div>
        <p class="field-help" style="margin:8px 0 14px">${L('Liste doğrudan sağlayıcının model uç noktasından gelir — uygulamaya gömülü eski model adı yoktur. Seçimin sen değiştirene kadar aynı kalır. Hız sınıfı Verbum’un model adına dayalı tahminidir.', 'The list comes straight from the provider’s models endpoint — no outdated model names are baked in. Your choice stays until you change it. Speed tier is Verbum’s estimate from the model name.')}
          ${cached ? html` · ${L('Son getirme', 'Last fetched')}: ${fmtTime(cached.at)}` : ''}</p>
        <div id="models">${modelList(p, cfg.model, cached?.list)}</div>
        <label class="field" style="margin-top:14px"><span>${L('Model kimliğini elle gir', 'Enter a model ID manually')}</span><div class="key-field"><input class="input" id="manual" value="${cfg.model || ''}" placeholder="model-id" spellcheck="false"><button class="btn" id="setManual">${L('Kullan', 'Use')}</button></div></label>
        <label class="field"><span>${L('Yanıt başına en fazla çıktı token’ı', 'Max output tokens per response')}</span><input class="input" type="number" min="256" max="16000" step="64" id="maxTok" value="${s.maxTokens}" style="max-width:180px"></label>
      </section>

      <section class="settings-section" id="ais-usage">
        <h2>${L('Kullanım', 'Usage')}</h2>
        <p class="field-help" style="margin-bottom:12px">${L('Bu cihazda Verbum’un yaptığı istekler. Maliyet bir TAHMİNDİR (liste fiyatı × token); gerçek fatura sağlayıcı konsolundadır.', 'Requests made by Verbum on this device. Cost is an ESTIMATE (list price × tokens); your real bill is in the provider console.')}</p>
        <div class="metric-strip">
          ${metric(L('Bugün', 'Today'), fmtN(u.today.n) + ' ' + L('istek', 'req.'), `${fmtN(u.today.inTok)} in · ${fmtN(u.today.outTok)} out`, fmtUsd(u.today.cost) + (u.today.unknownCost ? '+' : ''))}
          ${metric(L('Bu ay', 'This month'), fmtN(u.month.n) + ' ' + L('istek', 'req.'), `${fmtN(u.month.inTok)} in · ${fmtN(u.month.outTok)} out`, fmtUsd(u.month.cost) + (u.month.unknownCost ? '+' : ''))}
          ${metric(L('Toplam', 'All time'), fmtN(u.all.n) + ' ' + L('istek', 'req.'), `${fmtN(u.all.inTok)} in · ${fmtN(u.all.outTok)} out`, fmtUsd(u.all.cost) + (u.all.unknownCost ? '+' : ''))}
          ${metric(L('Son başarılı istek', 'Last success'), u.lastOk ? fmtTime(u.lastOk.at) : '—', u.lastOk ? `${u.lastOk.provider} · ${u.lastOk.model}` : '', u.lastOk ? (u.lastOk.ms ? u.lastOk.ms + ' ms' : '') : '')}
        </div>
        ${u.all.unknownCost ? html`<p class="tiny muted" style="margin-top:6px">${L('“+” : fiyatı bilinmeyen modellerin maliyeti dahil değil — Fiyatlar bölümünden ekleyebilirsin.', '“+”: cost of models with unknown prices is not included — add prices in the Prices section.')}</p>` : ''}
        <div class="eyebrow" style="margin:18px 0 8px">${L('Son 14 gün · istek sayısı', 'Last 14 days · requests')}</div>
        ${bars(u.byDay)}
        <div class="eyebrow" style="margin:18px 0 8px">${L('Son hatalar', 'Recent errors')}</div>
        ${u.errors.length ? html`<div class="stack">${u.errors.map((r) => html`<div class="list-row small"><span class="badge bad">${errorText(r.code)[0]}</span><span class="grow tiny muted">${r.provider} · ${r.model || '—'} · ${r.feature || ''}</span><span class="tiny muted nowrap">${fmtTime(r.at)}</span></div>`)}</div>` : html`<p class="small muted">${L('Hata yok.', 'No errors.')}</p>`}
      </section>

      <section class="settings-section" id="ais-limits">
        <h2>${L('Uyarılar ve uygulama içi limitler', 'Warnings and in-app limits')}</h2>
        <div class="notice" style="margin-bottom:14px">${L('Bu uyarılar ve limitler yalnızca Verbum içinde çalışır. Sağlayıcı faturalamasını SINIRLAMAZ; gerçek harcama limitini sağlayıcının konsolunda ayarla.', 'These warnings and limits work only inside Verbum. They do NOT cap provider billing; set a real spending limit in the provider’s console.')}</div>
        <div class="grid g3">
          <label class="field"><span>${L('Günlük maliyet uyarısı (USD, tahmini)', 'Daily cost warning (USD, estimated)')}</span><input class="input" type="number" min="0" step="0.5" data-lim="dailyWarnUsd" value="${s.limits.dailyWarnUsd || ''}" placeholder="0 = ${L('kapalı', 'off')}"></label>
          <label class="field"><span>${L('Aylık maliyet uyarısı (USD, tahmini)', 'Monthly cost warning (USD, estimated)')}</span><input class="input" type="number" min="0" step="1" data-lim="monthlyWarnUsd" value="${s.limits.monthlyWarnUsd || ''}" placeholder="0 = ${L('kapalı', 'off')}"></label>
          <label class="field"><span>${L('Günlük istek limiti (uygulama içi)', 'Daily request limit (in-app)')}</span><input class="input" type="number" min="0" step="10" data-lim="dailyRequests" value="${s.limits.dailyRequests || ''}" placeholder="0 = ${L('sınırsız', 'unlimited')}"></label>
        </div>
      </section>

      <section class="settings-section" id="ais-prices">
        <h2>${L('Fiyatlar (tahmin için)', 'Prices (for estimates)')}</h2>
        <p class="field-help" style="margin-bottom:12px">${L(`Anthropic liste fiyatları ${PRICES_VERIFIED_ON} tarihinde resmî fiyat sayfasından doğrulandı (milyon token başına USD). Diğer sağlayıcılar için fiyat girilmedikçe maliyet tahmini gösterilmez. Fiyatlar değişebilir.`, `Anthropic list prices were verified on the official pricing page on ${PRICES_VERIFIED_ON} (USD per million tokens). For other providers no estimate is shown unless you enter a price. Prices can change.`)}</p>
        <table class="shortcut-table"><tr><th>${L('Model', 'Model')}</th><th>${L('Girdi', 'Input')}</th><th>${L('Çıktı', 'Output')}</th><th></th></tr>
          ${[...new Set([...Object.keys(VERIFIED_PRICES), ...Object.keys(s.prices || {}), ...(cfg.model ? [cfg.model] : [])])].map((m) => { const pr = priceFor(m); return html`<tr><td class="mono small">${m}</td><td><input class="input" style="height:30px;width:90px" type="number" step="0.01" min="0" data-pin="${m}" aria-label="${m} · ${L('girdi fiyatı ($/1M token)', 'input price ($/1M tokens)')}" value="${pr ? pr.in : ''}"></td><td><input class="input" style="height:30px;width:90px" type="number" step="0.01" min="0" data-pout="${m}" aria-label="${m} · ${L('çıktı fiyatı ($/1M token)', 'output price ($/1M tokens)')}" value="${pr ? pr.out : ''}"></td><td class="tiny muted">${s.prices?.[m] ? L('senin girdiğin', 'your override') : VERIFIED_PRICES[m] ? L('doğrulanmış', 'verified') + (VERIFIED_PRICES[m].longOver ? L(' · 100k üstü istem farklı fiyat', ' · >100k prompts priced higher') : '') : L('bilinmiyor', 'unknown')}</td></tr>`; })}
        </table>
      </section>

      <section class="settings-section" id="ais-security">
        <h2>${L('Güvenlik', 'Security')}</h2>
        <ul class="small ink2" style="line-height:1.7">
          <li>${STORAGE_NOTE()}</li>
          <li>${L('Anahtar ekranda yalnızca maskeli gösterilir; hata mesajlarında ve kullanım kaydında hiçbir zaman yer almaz. Kullanım kaydı yalnızca token sayısı ve durum tutar — istem metni tutulmaz.', 'The key is only ever shown masked; it never appears in error messages or the usage log. The usage log holds token counts and status only — no prompt text.')}</li>
          <li>${L('Doğrudan modda istekler cihazından doğrudan sağlayıcıya gider; Verbum’un sunucusu yoktur.', 'In direct mode, requests go straight from your device to the provider; Verbum has no server.')}</li>
        </ul>
        <div class="btn-row" style="margin-top:12px"><button class="btn" id="rerun">${icon('play')}${L('Kurulum sihirbazını yeniden çalıştır', 'Run the setup wizard again')}</button></div>
      </section>
    </div>
  </div>`);

  // ── Wiring ──
  const reload = () => render(el, { 0: p });
  $('#prov', el).onchange = (e) => { location.hash = '#/aisettings/' + e.target.value; };
  $('#makeActive', el) && ($('#makeActive', el).onclick = async () => { await setSetting('ai.provider', p); toast(L(`${PROVIDERS[p].name} aktif sağlayıcı yapıldı.`, `${PROVIDERS[p].name} is now the active provider.`), 'ok'); reload(); });
  el.querySelectorAll('[data-mode]').forEach((b) => (b.onclick = async () => { await setSetting('ai.providers.anthropic.mode', b.dataset.mode); reload(); }));
  $('#saveBase', el) && ($('#saveBase', el).onclick = async () => { const v = $('#base', el).value.trim(); if (v && !/^https?:\/\//.test(v)) { toast(L('Adres http(s):// ile başlamalı.', 'The URL must start with http(s)://.'), 'bad'); return; } await setSetting(`ai.providers.${p}.baseUrl`, v); toast(L('Adres kaydedildi.', 'URL saved.'), 'ok'); reload(); });
  const keyIn = $('#key', el);
  if (keyIn) {
    $('#eye', el).onclick = (e) => { const show = keyIn.type === 'password'; keyIn.type = show ? 'text' : 'password'; e.currentTarget.setAttribute('aria-pressed', String(show)); e.currentTarget.innerHTML = String(icon(show ? 'eyeoff' : 'eye')); };
    $('#paste', el).onclick = async () => {
      try { const t = (await navigator.clipboard.readText()).trim(); if (!t) throw new Error('empty'); keyIn.value = t; keyIn.dispatchEvent(new Event('input')); toast(L('Panodan yapıştırıldı — şimdi Kaydet.', 'Pasted from clipboard — now Save.'), 'ok', 2200); $('#save', el).focus(); }
      catch { toast(L('Pano okunamadı. Alana uzun basıp (ya da Ctrl+V) “Yapıştır”ı seç.', 'Could not read the clipboard. Long-press the field (or Ctrl+V) and choose Paste.'), 'warn', 4500); keyIn.focus(); }
    };
    const saveKey = async () => {
      const v = keyIn.value.trim();
      if (!v) { toast(L('Önce anahtarı yapıştır.', 'Paste the key first.'), 'warn'); keyIn.focus(); return false; }
      if (/\s/.test(v) || v.length < 16) { toast(L('Bu bir API anahtarına benzemiyor (boşluk içeriyor ya da çok kısa).', 'This does not look like an API key (contains spaces or too short).'), 'bad'); return false; }
      const btn = $('#save', el); btn.classList.add('is-loading');
      await setSecret(p, v);
      keyIn.value = '';
      await kvSet('aitest:' + p, null);
      btn.classList.remove('is-loading');
      toast(L('Anahtar şifrelenip kaydedildi. Şimdi bağlantıyı test et.', 'Key encrypted and saved. Now test the connection.'), 'ok');
      emitStatus();
      return true;
    };
    $('#save', el).onclick = async () => { if (await saveKey()) { if (!s.providers[p].model) await autoModel(); reload(); } };
    keyIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('#save', el).click(); } });
    $('#del', el) && ($('#del', el).onclick = async () => { if (!(await confirmBox(L(`${PROVIDERS[p].name} anahtarı bu cihazdan silinsin mi?`, `Delete the ${PROVIDERS[p].name} key from this device?`)))) return; await delSecret(p); await kvSet('aitest:' + p, null); emitStatus(); toast(L('Anahtar silindi.', 'Key deleted.'), 'ok'); reload(); });
  }
  // If a model list is cached and nothing is selected yet, do NOT guess; ask the user to pick.
  async function autoModel() {
    try {
      const list = await listModels(p);
      await kvSet('models:' + p, { at: new Date().toISOString(), list });
    } catch (e) { /* the test step will report the classified error */ }
  }
  const doTest = async () => {
    const out = $('#testOut', el), btn = $('#test', el);
    if (keyIn && keyIn.value.trim()) { const ok = await (async () => { const v = keyIn.value.trim(); await setSecret(p, v); keyIn.value = ''; return true; })(); if (!ok) return; }
    if (!state.settings.ai.providers[p].model) { out.innerHTML = String(testView({ code: 'MODEL_UNAVAILABLE', at: new Date().toISOString(), noModel: true })); return; }
    btn.classList.add('is-loading'); btn.disabled = true;
    out.innerHTML = String(html`<div class="row small muted"><span class="spinner"></span>${L('Sağlayıcıya gerçek bir test isteği gönderiliyor…', 'Sending a real test request to the provider…')}</div>`);
    const prevProvider = state.settings.ai.provider;
    const r = await testConnection(p);
    const rec = { ...r, at: new Date().toISOString(), model: state.settings.ai.providers[p].model };
    await kvSet('aitest:' + p, rec);
    btn.classList.remove('is-loading'); btn.disabled = false;
    btn.classList.add(r.code === 'CONNECTED' ? 'is-success' : 'is-error'); setTimeout(() => btn.classList.remove('is-success', 'is-error'), 1600);
    if (r.code === 'CONNECTED' && prevProvider !== p && !(await aiReady(prevProvider))) await setSetting('ai.provider', p, { silent: true });
    emitStatus();
    reload();
  };
  $('#test', el) && ($('#test', el).onclick = doTest);
  setActions({ save: () => $('#save', el)?.click(), submit: () => $('#test', el)?.click() });

  $('#refresh', el) && ($('#refresh', el).onclick = async () => {
    const b = $('#refresh', el); b.classList.add('is-loading'); b.disabled = true;
    try { const list = await listModels(p); await kvSet('models:' + p, { at: new Date().toISOString(), list }); toast(L(`${list.length} model alındı.`, `${list.length} models received.`), 'ok'); reload(); }
    catch (e) { b.classList.remove('is-loading'); b.disabled = false; $('#models', el).insertAdjacentHTML('afterbegin', String(html`<div class="notice bad" style="margin-bottom:10px">${errorText(e.code)[0]} — ${e.message}</div>`)); }
  });
  el.querySelectorAll('[name="model"]').forEach((r) => (r.onchange = async () => { await setSetting(`ai.providers.${p}.model`, r.value); await kvSet('aitest:' + p, null); toast(L(`Model: ${r.value}. Şimdi test et.`, `Model: ${r.value}. Now test it.`), 'ok', 2200); reload(); }));
  $('#setManual', el).onclick = async () => { const v = $('#manual', el).value.trim(); if (!v) return; await setSetting(`ai.providers.${p}.model`, v); await kvSet('aitest:' + p, null); toast(L('Model ayarlandı. Şimdi test et.', 'Model set. Now test it.'), 'ok'); reload(); };
  $('#maxTok', el).onchange = (e) => setSetting('ai.maxTokens', Math.max(256, Math.min(16000, Number(e.target.value) || 1600)), { silent: true });
  el.querySelectorAll('[data-lim]').forEach((i) => (i.onchange = () => setSetting('ai.limits.' + i.dataset.lim, Math.max(0, Number(i.value) || 0), { silent: true }).then(() => toast(L('Kaydedildi.', 'Saved.'), 'ok', 1200))));
  const savePrice = async (m) => {
    const a = el.querySelector(`[data-pin="${CSS.escape(m)}"]`).value, b = el.querySelector(`[data-pout="${CSS.escape(m)}"]`).value;
    const prices = { ...(state.settings.ai.prices || {}) };
    if (a === '' && b === '') delete prices[m]; else prices[m] = { in: Number(a) || 0, out: Number(b) || 0 };
    await setSetting('ai.prices', prices, { silent: true }); toast(L('Fiyat kaydedildi.', 'Price saved.'), 'ok', 1200);
  };
  el.querySelectorAll('[data-pin],[data-pout]').forEach((i) => (i.onchange = () => savePrice(i.dataset.pin || i.dataset.pout)));
  $('#rerun', el).onclick = () => import('../ui/onboarding.js').then((m) => m.startOnboarding());
  const nav = el.querySelectorAll('.settings-nav a');
  nav.forEach((a) => (a.onclick = (e) => { e.preventDefault(); el.querySelector(a.getAttribute('href')).scrollIntoView({ behavior: state.settings.motion === 'off' ? 'auto' : 'smooth' }); nav.forEach((x) => x.classList.toggle('on', x === a)); }));
}

function statusPill(s) {
  const map = { connected: ['ok', 'Bağlı', 'Connected'], unconfigured: ['idle', 'Yapılandırılmadı', 'Not configured'], connecting: ['warn', 'Bağlanıyor', 'Connecting'], error: ['bad', 'Hata', 'Error'], offline: ['idle', 'Çevrimdışı', 'Offline'], unverified: ['warn', 'Test edilmedi', 'Not tested'] };
  const [c, tr, en] = map[s] || map.unconfigured;
  return html`<span class="status-pill ${c}">${L(tr, en)}</span>`;
}
export function testView(r) {
  if (r.noModel) return html`<div class="notice warn">${L('Önce bir model seç (listeyi getir ya da elle gir).', 'Pick a model first (fetch the list or enter one).')}</div>`;
  const [t, d] = errorText(r.code);
  const ok = r.code === 'CONNECTED';
  return html`<div class="notice ${ok ? 'ok' : 'bad'}">${icon(ok ? 'check' : 'x')}<div><strong>${t}</strong>${ok && r.ms ? html` · ${r.ms} ms` : ''} <span class="tiny muted">· ${fmtTime(r.at)}${r.model ? ' · ' + r.model : ''}</span><div class="small" style="margin-top:4px">${d}</div>${r.detail && !ok ? html`<details class="tiny muted" style="margin-top:6px"><summary>${L('Teknik ayrıntı', 'Technical detail')}</summary><code>${r.detail}</code></details>` : ''}</div></div>`;
}
function modelList(p, selected, list) {
  if (!list || !list.length) return html`<div class="notice">${L('Henüz model listesi alınmadı. Anahtarı kaydettikten sonra “Listeyi sağlayıcıdan getir”e bas.', 'No model list fetched yet. After saving the key, press “Fetch list from provider”.')}${selected ? html`<div class="small" style="margin-top:6px">${L('Şu anki seçim', 'Current selection')}: <span class="mono">${selected}</span></div>` : ''}</div>`;
  const inList = list.some((m) => m.id === selected);
  const order = { fast: 0, balanced: 1, advanced: 2 };
  const sorted = list.slice().sort((a, b) => order[modelTier(a.id)] - order[modelTier(b.id)]);
  return html`${selected && !inList ? html`<div class="notice warn" style="margin-bottom:10px">${L('Seçili model', 'The selected model')} <span class="mono">${selected}</span> ${L('sağlayıcının döndürdüğü listede yok. Otomatik değiştirilmedi — listeden başka bir model seç ya da test et.', 'is not in the list returned by the provider. It was not changed automatically — pick another model or test it.')}</div>` : ''}
    <div class="model-list stack" role="radiogroup">${sorted.map((m) => { const t = modelTier(m.id), pr = priceFor(m.id); return html`<label class="model-opt ${m.id === selected ? 'on' : ''}"><input type="radio" name="model" value="${m.id}" ${m.id === selected ? 'checked' : ''}>
      <div style="min-width:0"><div class="row" style="gap:8px"><strong class="clamp2">${m.name}</strong><span class="badge plain">${L(...TIER[t])}</span></div><div class="tiny muted mono">${m.id}</div>
      ${m.description ? html`<div class="tiny muted clamp2">${m.description}</div>` : ''}</div>
      <div class="tiny muted" style="text-align:right">${m.context ? html`<div>${fmtN(m.context)} ${L('bağlam', 'context')}</div>` : ''}${m.maxOut ? html`<div>${fmtN(m.maxOut)} ${L('çıktı', 'output')}</div>` : ''}${pr ? html`<div>$${pr.in} / $${pr.out} ${L('· MTok', '· MTok')}</div>` : ''}</div></label>`; })}</div>`;
}
function metric(label, big, sub, cost) { return html`<div class="stat"><div class="eyebrow">${label}</div><div class="v serif" style="font-size:var(--t-xl);margin-top:6px">${big}</div><div class="tiny muted">${sub}</div>${cost ? html`<div class="small" style="margin-top:4px">${cost} <span class="tiny muted">${cost.startsWith('$') || cost === '—' ? L('tahmini', 'estimated') : ''}</span></div>` : ''}</div>`; }
function bars(byDay) {
  const days = [...Array(14)].map((_, i) => { const d = new Date(Date.now() - (13 - i) * 86400000).toISOString().slice(0, 10); return [d, (byDay[d] || []).length]; });
  const max = Math.max(1, ...days.map((d) => d[1]));
  return html`<div class="bars" role="img" aria-label="${L('Son 14 günün istek sayıları', 'Requests over the last 14 days')}">${days.map(([d, n]) => html`<i style="height:${(n / max) * 100}%" title="${d}: ${n}"></i>`)}</div><div class="row between tiny muted" style="margin-top:4px"><span>${days[0][0]}</span><span>${days[13][0]}</span></div>`;
}
