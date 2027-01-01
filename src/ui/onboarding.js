import { state, setSetting, L, toast } from '../core/state.js';
import { html, $, esc } from '../core/util.js';
import { kvSet } from '../core/db.js';
import { setSecret } from '../core/secure.js';
import { icon } from './components.js';
import { PROVIDERS, listModels, testConnection, errorText, modelTier, emitStatus } from '../ai/client.js';

// First-run onboarding (spec B): provider → paste key → model → test → start. Skippable at every step;
// existing v0.1 users are marked onboarded by the settings migration and never see it automatically.
export function maybeOnboard() { if (!state.settings.onboarded) startOnboarding(); }

export function startOnboarding() {
  if (document.querySelector('.onboard')) return;
  const back = document.createElement('div');
  back.className = 'modal-back';
  back.innerHTML = '<div class="modal onboard" role="dialog" aria-modal="true" style="max-width:600px"></div>';
  document.body.appendChild(back);
  const box = back.firstElementChild;
  let step = 0, provider = state.settings.ai.provider || 'anthropic', models = [], result = null;
  const finish = async (msg) => { await setSetting('onboarded', true, { silent: true }); back.remove(); if (msg) toast(msg, 'ok'); emitStatus(); };
  const TIER = { fast: L('HIZLI', 'FAST'), balanced: L('DENGELİ', 'BALANCED'), advanced: L('GELİŞMİŞ', 'ADVANCED') };

  const draw = () => {
    const head = html`<div class="steps">${[0, 1, 2, 3, 4].map((i) => html`<i class="${i <= step ? 'on' : ''}"></i>`)}</div>`;
    const skip = html`<button class="btn ghost" data-skip>${L('Şimdilik atla', 'Skip for now')}</button>`;
    let body;
    // A first-time learner can start a lesson at once; connecting AI is optional and can wait.
    if (step === 0) body = html`<div class="eyebrow">${L('Hoş geldin', 'Welcome')}</div><h2 style="margin:6px 0 8px">VERBUM</h2>
      <div class="ob-start"><div class="field-label">${L('Hemen başla: hangi dili çalışacaksın?', 'Start now: which language will you study?')}</div>
        <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px">${[['fr', 'Fransızca', 'French'], ['it', 'İtalyanca', 'Italian'], ['es', 'İspanyolca', 'Spanish'], ['en', 'İngilizce', 'English'], ['tr', 'Türkçe', 'Turkish']].map(([id, tr, en]) => html`<button class="btn" data-start="${id}">${L(tr, en)}</button>`)}</div>
        <p class="tiny muted" style="margin-top:6px">${L('Dersler, kartlar, sözlük ve testler yapay zekâ olmadan çalışır. Yapay zekâyı sonra da bağlayabilirsin.', 'Lessons, cards, the dictionary and tests work without AI. You can connect AI later.')}</p></div>
      <hr style="margin:14px 0;border:0;border-top:1px solid var(--line)"><div class="field-label">${L('Ya da yapay zekâyı şimdi bağla (isteğe bağlı)', 'Or connect AI now (optional)')}</div>
      <p class="ink2">${L('Verbum’un amacı daha düzgün, akıcı ve ikna edici Türkçe konuşman: konuş, ölç, koçtan geri bildirim al, daha iyisini söyle. Kelime, köken, retorik ve iletişim akademin de hazır. Yapay zekâ özellikleri (Mentor, stüdyo, senaryolar) için kendi API anahtarını bağlayabilirsin — sözlük, kartlar, kitaplar ve testler yapay zekâ olmadan da çalışır.', 'Your vocabulary, etymology, rhetoric and communication academy is ready. For AI features (Mentor, studio, scenarios) connect your own API key — the dictionary, cards, books and tests work without AI too.')}</p>
      <div class="field-label" style="margin-top:16px">${L('Sağlayıcı', 'Provider')}</div>
      <div class="stack">${Object.entries(PROVIDERS).filter(([id]) => id !== 'compatible').map(([id, v]) => html`<label class="model-opt ${id === provider ? 'on' : ''}"><input type="radio" name="op" value="${id}" ${id === provider ? 'checked' : ''}><strong>${v.name}</strong><span class="tiny muted">${id === 'anthropic' ? L('önerilen', 'recommended') : ''}</span></label>`)}</div>
      <p class="tiny muted" style="margin-top:8px">${L('OpenAI uyumlu özel sağlayıcıları sonra Yapay Zekâ Ayarları’ndan ekleyebilirsin.', 'Custom OpenAI-compatible providers can be added later in AI Settings.')}</p>
      <div class="row between" style="margin-top:18px">${skip}<button class="btn primary" data-next>${L('Devam', 'Continue')}</button></div>`;
    if (step === 1) body = html`<div class="eyebrow">${PROVIDERS[provider].name}</div><h2 style="margin:6px 0 8px">${L('API anahtarını yapıştır', 'Paste your API key')}</h2>
      <div class="notice warn">${L('Tüketici aboneliği (Claude Pro, ChatGPT Plus, Gemini Advanced) API erişimi içermez. Anahtarı geliştirici konsolundan al.', 'A consumer subscription (Claude Pro, ChatGPT Plus, Gemini Advanced) does not include API access. Get a key from the developer console.')} <a href="${PROVIDERS[provider].console}" target="_blank" rel="noopener">${L('Konsolu aç', 'Open console')} ↗</a></div>
      <div class="key-field" style="margin-top:14px"><input class="input" id="obKey" type="password" autocomplete="off" spellcheck="false" placeholder="${PROVIDERS[provider].keyHint}" aria-label="API key"><button class="btn" id="obPaste">${icon('clipboard')}${L('Yapıştır', 'Paste')}</button></div>
      <p class="tiny muted" style="margin-top:8px">${L('Anahtar bu cihazda şifrelenerek saklanır, dışa aktarımlara ve loglara girmez.', 'The key is stored encrypted on this device and never enters exports or logs.')}</p>
      <div class="row between" style="margin-top:18px"><button class="btn ghost" data-prev>${L('Geri', 'Back')}</button><div class="row">${skip}<button class="btn primary" id="obSave">${L('Kaydet ve devam', 'Save & continue')}</button></div></div>`;
    if (step === 2) body = html`<div class="eyebrow">${PROVIDERS[provider].name}</div><h2 style="margin:6px 0 8px">${L('Model seç', 'Choose a model')}</h2>
      <p class="small muted">${L('Liste sağlayıcıdan canlı alındı. Hız sınıfı Verbum’un tahminidir.', 'The list was fetched live from the provider. Speed tier is Verbum’s estimate.')}</p>
      <div class="stack" style="max-height:44vh;overflow:auto;margin-top:10px">${models.length ? models.map((m) => html`<label class="model-opt ${m.id === state.settings.ai.providers[provider].model ? 'on' : ''}"><input type="radio" name="om" value="${m.id}" ${m.id === state.settings.ai.providers[provider].model ? 'checked' : ''}><div style="min-width:0"><strong>${m.name}</strong><div class="tiny muted mono">${m.id}</div></div><span class="badge plain">${TIER[modelTier(m.id)]}</span></label>`) : html`<div class="notice bad">${result ? errorText(result)[1] : ''}</div>`}</div>
      <div class="row between" style="margin-top:18px"><button class="btn ghost" data-prev>${L('Geri', 'Back')}</button><div class="row">${skip}<button class="btn primary" data-next ${models.length ? '' : 'disabled'}>${L('Devam', 'Continue')}</button></div></div>`;
    if (step === 3) body = html`<h2 style="margin:0 0 8px">${L('Bağlantı testi', 'Connection test')}</h2><p class="small muted">${L('Sağlayıcıya gerçek, çok küçük bir istek gönderilir.', 'A real, tiny request is sent to the provider.')}</p>
      <div id="obTest" style="margin-top:14px">${result ? html`<div class="notice ${result.code === 'CONNECTED' ? 'ok' : 'bad'}"><div><strong>${errorText(result.code)[0]}</strong><div class="small">${errorText(result.code)[1]}</div></div></div>` : html`<div class="row small muted"><span class="spinner"></span>${L('Test ediliyor…', 'Testing…')}</div>`}</div>
      <div class="row between" style="margin-top:18px"><button class="btn ghost" data-prev>${L('Geri', 'Back')}</button><div class="row">${skip}${result && result.code !== 'CONNECTED' ? html`<button class="btn" id="obRetry">${L('Tekrar dene', 'Retry')}</button>` : ''}<button class="btn primary" data-next ${result?.code === 'CONNECTED' ? '' : 'disabled'}>${L('Devam', 'Continue')}</button></div></div>`;
    if (step === 4) body = html`<div class="eyebrow">${L('Hazır', 'Ready')}</div><h2 style="margin:6px 0 8px">${L('Yapay zekâ bağlandı', 'AI is connected')}</h2>
      <p class="ink2">${L('Sağ üstteki ✦ düğmesi (Ctrl+J) her ekranda bağlamı bilen Mentor panelini açar. Ctrl+K ile her şeye ulaşabilirsin.', 'The ✦ button at the top right (Ctrl+J) opens the context-aware Mentor on every screen. Ctrl+K reaches everything.')}</p>
      <div class="row" style="justify-content:flex-end;margin-top:18px"><button class="btn primary" data-done>${L('Başla', 'Start')}</button></div>`;
    box.innerHTML = String(html`${head}${body}`);

    box.querySelectorAll('[data-start]').forEach((b) => (b.onclick = async () => {
      const id = b.dataset.start;
      await setSetting('academy', id, { silent: true });
      document.dispatchEvent(new CustomEvent('verbum:academy', { detail: { id } }));
      await finish('');
      location.hash = id === 'tr' ? '#/academy' : `#/la/${id}/home`;
    }));
    box.querySelectorAll('[data-skip]').forEach((b) => (b.onclick = () => finish(L('Yapay zekâyı istediğin zaman Yapay Zekâ Ayarları’ndan bağlayabilirsin.', 'You can connect AI any time in AI Settings.'))));
    box.querySelector('[data-prev]') && (box.querySelector('[data-prev]').onclick = () => { step--; result = null; draw(); });
    box.querySelectorAll('[name="op"]').forEach((r) => (r.onchange = () => { provider = r.value; draw(); }));
    box.querySelectorAll('[name="om"]').forEach((r) => (r.onchange = async () => { await setSetting(`ai.providers.${provider}.model`, r.value, { silent: true }); draw(); }));
    const next = box.querySelector('[data-next]');
    if (next) next.onclick = async () => {
      if (step === 0) { await setSetting('ai.provider', provider, { silent: true }); step = 1; draw(); setTimeout(() => $('#obKey', box)?.focus(), 30); return; }
      if (step === 2) { if (!state.settings.ai.providers[provider].model) { toast(L('Bir model seç.', 'Pick a model.'), 'warn'); return; } step = 3; result = null; draw(); runTest(); return; }
      if (step === 3) { step = 4; draw(); }
    };
    if (step === 1) {
      $('#obPaste', box).onclick = async () => { try { $('#obKey', box).value = (await navigator.clipboard.readText()).trim(); } catch { toast(L('Pano okunamadı — alana uzun basıp yapıştır.', 'Could not read clipboard — long-press the field and paste.'), 'warn'); } };
      const save = async () => {
        const v = $('#obKey', box).value.trim();
        if (!v || /\s/.test(v) || v.length < 16) { toast(L('Geçerli bir anahtar yapıştır.', 'Paste a valid key.'), 'warn'); return; }
        const b = $('#obSave', box); b.classList.add('is-loading'); b.disabled = true;
        await setSecret(provider, v);
        try { models = await listModels(provider); await kvSet('models:' + provider, { at: new Date().toISOString(), list: models }); result = null; }
        catch (e) { models = []; result = e.code || 'PROVIDER_ERROR'; }
        step = 2; draw();
      };
      $('#obSave', box).onclick = save;
      $('#obKey', box).addEventListener('keydown', (e) => { if (e.key === 'Enter') save(); });
    }
    $('#obRetry', box) && ($('#obRetry', box).onclick = () => { result = null; draw(); runTest(); });
    box.querySelector('[data-done]') && (box.querySelector('[data-done]').onclick = () => finish(''));
  };
  const runTest = async () => { const r = await testConnection(provider); result = r; await kvSet('aitest:' + provider, { ...r, at: new Date().toISOString(), model: state.settings.ai.providers[provider].model }); if (step === 3) draw(); };
  draw();
}
