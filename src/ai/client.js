import { state, L, toast } from '../core/state.js';
import { db } from '../core/db.js';
import { getSecret } from '../core/secure.js';
import { uid } from '../core/util.js';

// ── Shared AI service layer ────────────────────────────────────────────────────────────
// Every AI feature in Verbum calls ai()/aiJSON() from here, so one configuration (provider, key,
// model) drives the whole app. Providers: Anthropic Claude (default), OpenAI, Google Gemini and any
// OpenAI-compatible endpoint. Each provider has its own key (stored encrypted, see core/secure.js)
// and its own model choice. Requests are logged (tokens, status — never prompts or keys) for the
// usage dashboard.

export const PROVIDERS = {
  anthropic: { name: 'Anthropic Claude', keyHint: 'sk-ant-…', console: 'https://console.anthropic.com/settings/keys', proxy: true },
  openai: { name: 'OpenAI', keyHint: 'sk-…', console: 'https://platform.openai.com/api-keys' },
  gemini: { name: 'Google Gemini', keyHint: 'AIza…', console: 'https://aistudio.google.com/apikey' },
  compatible: { name: L('OpenAI uyumlu (özel)', 'OpenAI-compatible (custom)'), keyHint: '…', console: '' },
};

// Anthropic list prices, USD per million tokens — verified on platform.claude.com/docs/en/about-claude/pricing
// on 2026-11-21. Used only for ESTIMATES; users can override any price in AI Settings.
export const VERIFIED_PRICES = {
  'claude-opus-5-5': { in: 4, out: 20 },
  'claude-sonnet-5-5': { in: 2, out: 10 },
  'claude-haiku-5-5': { in: 0.10, out: 0.50, longIn: 0.50, longOut: 2.50, longOver: 100000 },
  'claude-fable-5-2': { in: 8, out: 40 },
};
export const PRICES_VERIFIED_ON = '2026-11-21';

export class AIError extends Error { constructor(code, message, detail) { super(message); this.code = code; this.detail = detail; } }

// ── Status (shown in the top bar) ──
let inflight = 0, lastError = null, lastOkAt = null;
const statusListeners = new Set();
export const onAiStatus = (fn) => { statusListeners.add(fn); return () => statusListeners.delete(fn); };
async function emitStatus() { const s = await aiStatus(); statusListeners.forEach((fn) => fn(s)); }
export async function aiStatus() {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'offline';
  if (!(await aiReady())) return 'unconfigured';
  if (inflight > 0) return 'connecting';
  if (lastError && (!lastOkAt || lastError.at > lastOkAt)) return 'error';
  const lastOk = state.settings.ai.lastOk;
  if (lastOkAt || (lastOk && lastOk.provider === state.settings.ai.provider && lastOk.model === currentModel())) return 'connected';
  return 'unverified';
}
if (typeof window !== 'undefined') { window.addEventListener('online', emitStatus); window.addEventListener('offline', emitStatus); }

export const currentProvider = () => state.settings.ai.provider || 'anthropic';
export const providerCfg = (p = currentProvider()) => state.settings.ai.providers[p] || {};
export const currentModel = (p = currentProvider()) => providerCfg(p).model || '';

export async function aiReady(p = currentProvider()) {
  const cfg = providerCfg(p);
  if (!cfg.model && p !== 'anthropic') return false;
  if (p === 'anthropic' && cfg.mode === 'proxy') return !!cfg.baseUrl;
  if (p === 'compatible' && !cfg.baseUrl) return false;
  return !!(await getSecret(p));
}

// ── Error classification (shared by Test Connection and every request) ──
const scrub = (s) => String(s || '').replace(/(sk-[A-Za-z0-9_-]{6})[A-Za-z0-9_-]+/g, '$1…').replace(/(AIza[0-9A-Za-z_-]{4})[0-9A-Za-z_-]+/g, '$1…').slice(0, 400);
export function classifyError({ status, body = '', network = false, offline = false }) {
  const b = String(body).toLowerCase();
  if (offline) return 'OFFLINE';
  if (network) return 'NETWORK_ERROR';
  if (status === 402 || /credit balance|insufficient[_ ]quota|billing|exceeded your current quota|payment/.test(b)) return 'INSUFFICIENT_CREDITS';
  if (status === 401 || /invalid[_ ]api[_ ]key|invalid x-api-key|api key not valid|authentication|unauthorized/.test(b)) return 'INVALID_API_KEY';
  if (status === 403) return /permission|not allowed|forbidden/.test(b) && /model/.test(b) ? 'MODEL_UNAVAILABLE' : 'INVALID_API_KEY';
  if (status === 429) return 'RATE_LIMITED';
  if (status === 405 || (status === 404 && !/model/.test(b) && !/not_found_error/.test(b))) return 'UNSUPPORTED_ENDPOINT';
  if (status === 404 || /model.{0,40}(not found|does not exist|not_found|is not supported|unsupported|unknown)/.test(b) || /not_found_error/.test(b)) return 'MODEL_UNAVAILABLE';
  if (status >= 500 || status === 529 || /overloaded/.test(b)) return 'PROVIDER_ERROR';
  return 'PROVIDER_ERROR';
}
export function errorText(code) {
  const T = {
    CONNECTED: [L('Bağlandı', 'Connected'), L('Sağlayıcı gerçek bir yanıt döndürdü.', 'The provider returned a real response.')],
    INVALID_API_KEY: [L('Geçersiz API anahtarı', 'Invalid API key'), L('Anahtar reddedildi. Doğru sağlayıcıyı seçtiğinden ve anahtarı eksiksiz yapıştırdığından emin ol; gerekirse sağlayıcı konsolunda yeni anahtar oluştur.', 'The key was rejected. Check you chose the right provider and pasted the whole key; create a new key in the provider console if needed.')],
    INSUFFICIENT_CREDITS: [L('Yetersiz kredi', 'Insufficient credits'), L('Hesapta API kredisi/ödeme yöntemi yok ya da kota doldu. Tüketici aboneliği (ör. Claude Pro, ChatGPT Plus) API erişimi sağlamaz; sağlayıcı konsolunda faturalandırmayı kontrol et.', 'The account has no API credit/payment method or the quota is exhausted. Consumer subscriptions (e.g. Claude Pro, ChatGPT Plus) do not include API access; check billing in the provider console.')],
    RATE_LIMITED: [L('Hız sınırı', 'Rate limited'), L('Çok sık istek gönderildi. Biraz bekleyip tekrar dene.', 'Too many requests. Wait a little and try again.')],
    NETWORK_ERROR: [L('Ağ hatası', 'Network error'), L('Sağlayıcıya ulaşılamadı. İnternet bağlantısını, VPN/kurumsal ağ engellerini ya da proxy adresini kontrol et.', 'The provider could not be reached. Check your connection, VPN/corporate firewall or proxy URL.')],
    OFFLINE: [L('Çevrimdışı', 'Offline'), L('Cihaz çevrimdışı görünüyor.', 'The device appears to be offline.')],
    MODEL_UNAVAILABLE: [L('Model kullanılamıyor', 'Model unavailable'), L('Seçili model bu anahtarla erişilebilir değil ya da artık yok. Model listesini yenileyip başka bir model seç.', 'The selected model is not available for this key or no longer exists. Refresh the model list and pick another.')],
    PROVIDER_ERROR: [L('Sağlayıcı hatası', 'Provider error'), L('Sağlayıcı tarafında bir hata oluştu ya da sunucu yoğun. Bir süre sonra tekrar dene.', 'The provider returned an error or is overloaded. Try again shortly.')],
    NOT_CONFIGURED: [L('Yapılandırılmadı', 'Not configured'), L('Bu sağlayıcı için anahtar ya da model ayarlı değil.', 'No key or model is set for this provider.')],
    TIMEOUT: [L('Zaman aşımı', 'Timed out'), L('Sağlayıcı zamanında yanıt vermedi. Bağlantını kontrol edip tekrar dene; uzun cevaplarda daha kısa bir istek deneyebilirsin.', 'The provider did not respond in time. Check your connection and retry; for long answers try a shorter request.')],
    CANCELLED: [L('İptal edildi', 'Cancelled'), L('İstek durduruldu.', 'The request was stopped.')],
    INVALID_RESPONSE: [L('Geçersiz yanıt', 'Invalid response'), L('Sağlayıcıdan beklenmeyen biçimde bir yanıt geldi. Tekrar dene; sürerse başka bir model seç.', 'The provider returned a response in an unexpected format. Retry; if it persists, choose another model.')],
    UNSUPPORTED_ENDPOINT: [L('Desteklenmeyen uç nokta', 'Unsupported endpoint'), L('Bu adres sohbet isteğini desteklemiyor. Özel sağlayıcıda temel URL’nin OpenAI uyumlu bir /v1 adresi olduğundan emin ol.', 'This address does not support chat requests. For a custom provider make sure the base URL is an OpenAI-compatible /v1 endpoint.')],
    LIMIT_REACHED: [L('Uygulama içi limit', 'App-side limit reached'), L('AI Ayarları’nda belirlediğin günlük istek limitine ulaşıldı (bu limit yalnızca Verbum içindir, sağlayıcı faturalamasını sınırlamaz).', 'You reached the daily request limit set in AI Settings (an in-app limit only; it does not cap provider billing).')],
  };
  return T[code] || T.PROVIDER_ERROR;
}

// ── HTTP helpers ──
async function http(url, init) {
  let res;
  try { res = await fetch(url, init); }
  catch (e) {
    if (e?.name === 'AbortError') throw new AIError('CANCELLED', errorText('CANCELLED')[1]);
    throw new AIError(navigator.onLine === false ? 'OFFLINE' : 'NETWORK_ERROR', errorText(navigator.onLine === false ? 'OFFLINE' : 'NETWORK_ERROR')[1], scrub(e.message));
  }
  if (!res.ok) {
    let body = '';
    try { body = await res.text(); } catch {}
    const code = classifyError({ status: res.status, body });
    throw new AIError(code, errorText(code)[1], `HTTP ${res.status} ${scrub(body)}`);
  }
  return res;
}
async function jsonOf(res) {
  const t = await res.text();
  try { return JSON.parse(t); } catch { throw new AIError('INVALID_RESPONSE', errorText('INVALID_RESPONSE')[1], scrub(t.slice(0, 200))); }
}
async function* sse(res) {
  const reader = res.body.getReader(); const dec = new TextDecoder(); let buf = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.search(/\r?\n\r?\n/)) >= 0) {
      const evt = buf.slice(0, i); buf = buf.slice(i).replace(/^\r?\n\r?\n/, '');
      const data = evt.split(/\r?\n/).filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim()).join('');
      if (data) yield data;
    }
  }
}

// ── Provider adapters: send({system, messages, maxTokens, temperature, stream, onText}) → {text, inTok, outTok} ──
const adapters = {
  anthropic: {
    async endpoint(path) {
      const cfg = providerCfg('anthropic');
      const headers = { 'content-type': 'application/json', 'anthropic-version': '2023-06-01' };
      if (cfg.mode === 'proxy') return { url: cfg.baseUrl.replace(/\/$/, '') + path, headers };
      const key = await getSecret('anthropic');
      if (!key) throw new AIError('NOT_CONFIGURED', errorText('NOT_CONFIGURED')[1]);
      return { url: 'https://api.anthropic.com' + path, headers: { ...headers, 'x-api-key': key, 'anthropic-dangerous-direct-browser-access': 'true' } };
    },
    async send({ system, messages, maxTokens, temperature, stream, onText, model, signal }) {
      const { url, headers } = await this.endpoint('/v1/messages');
      const body = { model, max_tokens: maxTokens, system, messages, stream: !!stream };
      if (temperature != null) body.temperature = temperature;
      const res = await http(url, { method: 'POST', headers, body: JSON.stringify(body), signal });
      if (!stream) { const j = await jsonOf(res); return { text: (j.content || []).filter((c) => c.type === 'text').map((c) => c.text).join(''), inTok: j.usage?.input_tokens || 0, outTok: j.usage?.output_tokens || 0 }; }
      let text = '', inTok = 0, outTok = 0;
      for await (const data of sse(res)) {
        let d; try { d = JSON.parse(data); } catch { continue; }
        if (d.type === 'message_start') inTok = d.message?.usage?.input_tokens || 0;
        if (d.type === 'content_block_delta' && d.delta?.text) { text += d.delta.text; onText && onText(text); }
        if (d.type === 'message_delta' && d.usage) outTok = d.usage.output_tokens || outTok;
        if (d.type === 'error') throw new AIError(classifyError({ body: JSON.stringify(d.error) }), errorText(classifyError({ body: JSON.stringify(d.error) }))[1], scrub(d.error?.message));
      }
      return { text, inTok, outTok };
    },
    async models() {
      const { url, headers } = await this.endpoint('/v1/models?limit=100');
      const j = await (await http(url, { headers })).json();
      return (j.data || []).map((m) => ({ id: m.id, name: m.display_name || m.id, created: m.created_at, context: m.max_input_tokens || null, maxOut: m.max_tokens || null }));
    },
  },
  openai: {
    base(p = 'openai') { return (providerCfg(p).baseUrl || 'https://api.openai.com').replace(/\/$/, ''); },
    async headers(p = 'openai') { const key = await getSecret(p); if (!key) throw new AIError('NOT_CONFIGURED', errorText('NOT_CONFIGURED')[1]); return { 'content-type': 'application/json', authorization: 'Bearer ' + key }; },
    async send({ system, messages, maxTokens, temperature, stream, onText, model, signal }, p = 'openai') {
      const msgs = [{ role: 'system', content: system }, ...messages];
      const body = { model, messages: msgs, stream: !!stream };
      if (p === 'openai') body.max_completion_tokens = maxTokens; else body.max_tokens = maxTokens;
      if (stream) body.stream_options = { include_usage: true };
      if (temperature != null) body.temperature = temperature;
      const path = /\/v1$/.test(this.base(p)) ? '/chat/completions' : '/v1/chat/completions';
      const res = await http(this.base(p) + path, { method: 'POST', headers: await this.headers(p), body: JSON.stringify(body), signal });
      if (!stream) { const j = await jsonOf(res); return { text: j.choices?.[0]?.message?.content || '', inTok: j.usage?.prompt_tokens || 0, outTok: j.usage?.completion_tokens || 0 }; }
      let text = '', inTok = 0, outTok = 0;
      for await (const data of sse(res)) {
        if (data === '[DONE]') break;
        let d; try { d = JSON.parse(data); } catch { continue; }
        const t = d.choices?.[0]?.delta?.content; if (t) { text += t; onText && onText(text); }
        if (d.usage) { inTok = d.usage.prompt_tokens || inTok; outTok = d.usage.completion_tokens || outTok; }
      }
      return { text, inTok, outTok };
    },
    async models(p = 'openai') {
      const path = /\/v1$/.test(this.base(p)) ? '/models' : '/v1/models';
      const j = await (await http(this.base(p) + path, { headers: await this.headers(p) })).json();
      let list = (j.data || []).map((m) => ({ id: m.id, name: m.id, created: m.created ? new Date(m.created * 1000).toISOString() : null }));
      if (p === 'openai') list = list.filter((m) => /^(gpt-|o\d|chatgpt)/.test(m.id) && !/(embed|whisper|tts|dall|image|audio|realtime|transcribe|moderation|search)/.test(m.id));
      return list.sort((a, b) => String(b.created).localeCompare(String(a.created)));
    },
  },
  gemini: {
    base: 'https://generativelanguage.googleapis.com/v1beta',
    async headers() { const key = await getSecret('gemini'); if (!key) throw new AIError('NOT_CONFIGURED', errorText('NOT_CONFIGURED')[1]); return { 'content-type': 'application/json', 'x-goog-api-key': key }; },
    async send({ system, messages, maxTokens, temperature, stream, onText, model, signal }) {
      const body = { systemInstruction: { parts: [{ text: system }] }, contents: messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: typeof m.content === 'string' ? m.content : JSON.stringify(m.content) }] })), generationConfig: { maxOutputTokens: maxTokens } };
      if (temperature != null) body.generationConfig.temperature = temperature;
      const name = model.startsWith('models/') ? model : 'models/' + model;
      const url = `${this.base}/${name}:${stream ? 'streamGenerateContent?alt=sse' : 'generateContent'}`;
      const res = await http(url, { method: 'POST', headers: await this.headers(), body: JSON.stringify(body), signal });
      const pick = (d) => (d.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
      if (!stream) { const j = await jsonOf(res); return { text: pick(j), inTok: j.usageMetadata?.promptTokenCount || 0, outTok: j.usageMetadata?.candidatesTokenCount || 0 }; }
      let text = '', inTok = 0, outTok = 0;
      for await (const data of sse(res)) {
        let d; try { d = JSON.parse(data); } catch { continue; }
        const t = pick(d); if (t) { text += t; onText && onText(text); }
        if (d.usageMetadata) { inTok = d.usageMetadata.promptTokenCount || inTok; outTok = d.usageMetadata.candidatesTokenCount || outTok; }
      }
      return { text, inTok, outTok };
    },
    async models() {
      const j = await (await http(this.base + '/models?pageSize=200', { headers: await this.headers() })).json();
      return (j.models || []).filter((m) => (m.supportedGenerationMethods || []).includes('generateContent'))
        .map((m) => ({ id: m.name.replace(/^models\//, ''), name: m.displayName || m.name, context: m.inputTokenLimit || null, maxOut: m.outputTokenLimit || null, description: m.description || '' }));
    },
  },
};
adapters.compatible = { send: (o) => adapters.openai.send(o, 'compatible'), models: () => adapters.openai.models('compatible') };

// Speed tier — Verbum's estimate from the model name (shown as such in the UI).
export function modelTier(id) {
  const s = String(id).toLowerCase();
  if (/(^|[-_./ ])(haiku|mini|nano|flash|flash-lite|lite|small|instant)([-_./ ]|$)/.test(s)) return 'fast';
  if (/opus|fable|mythos|(^|[-_./ ])o[1-9]([-_./ ]|$)|reason|thinking|(^|[-_./ ])(pro|ultra|large)([-_./ ]|$)/.test(s)) return 'advanced';
  return 'balanced';
}
export function priceFor(model) { return state.settings.ai.prices?.[model] || VERIFIED_PRICES[model] || null; }
export function estimateCost(model, inTok, outTok) {
  const p = priceFor(model);
  if (!p) return null;
  const long = p.longOver && inTok > p.longOver;
  return ((long ? p.longIn : p.in) * inTok + (long ? p.longOut : p.out) * outTok) / 1e6;
}

// ── Usage log + app-side limits ──
const dayKey = (d = new Date()) => d.toISOString().slice(0, 10);
export async function usageSummary() {
  const rows = (await db.all('usage')).sort((a, b) => a.at.localeCompare(b.at));
  const today = dayKey(), month = today.slice(0, 7);
  const sum = (rs) => rs.reduce((a, r) => ({ n: a.n + 1, inTok: a.inTok + (r.inTok || 0), outTok: a.outTok + (r.outTok || 0), cost: a.cost + (r.cost || 0), unknownCost: a.unknownCost || (r.ok && r.cost == null) }), { n: 0, inTok: 0, outTok: 0, cost: 0, unknownCost: false });
  const byDay = {};
  rows.forEach((r) => { const k = r.at.slice(0, 10); (byDay[k] = byDay[k] || []).push(r); });
  return { rows, all: sum(rows), today: sum(rows.filter((r) => r.at.startsWith(today))), month: sum(rows.filter((r) => r.at.startsWith(month))), byDay, errors: rows.filter((r) => !r.ok).slice(-12).reverse(), lastOk: rows.filter((r) => r.ok).at(-1) || null };
}
async function checkLimits() {
  const lim = state.settings.ai.limits || {};
  if (lim.dailyRequests > 0) {
    const today = dayKey();
    const n = (await db.all('usage')).filter((r) => r.at.startsWith(today) && r.kind !== 'test').length;
    if (n >= lim.dailyRequests) throw new AIError('LIMIT_REACHED', errorText('LIMIT_REACHED')[1]);
  }
}
async function warnSpend() {
  const lim = state.settings.ai.limits || {};
  if (!lim.dailyWarnUsd && !lim.monthlyWarnUsd) return;
  const u = await usageSummary();
  const flags = JSON.parse(sessionStorage.getItem('verbum.spendWarned') || '{}');
  if (lim.dailyWarnUsd && u.today.cost >= lim.dailyWarnUsd && flags.d !== dayKey()) { toast(L(`Uyarı: bugünkü tahmini AI maliyeti $${u.today.cost.toFixed(2)} (eşik $${lim.dailyWarnUsd}).`, `Warning: today’s estimated AI cost is $${u.today.cost.toFixed(2)} (threshold $${lim.dailyWarnUsd}).`), 'warn', 6000); flags.d = dayKey(); }
  if (lim.monthlyWarnUsd && u.month.cost >= lim.monthlyWarnUsd && flags.m !== dayKey().slice(0, 7)) { toast(L(`Uyarı: bu ayki tahmini AI maliyeti $${u.month.cost.toFixed(2)} (eşik $${lim.monthlyWarnUsd}).`, `Warning: this month’s estimated AI cost is $${u.month.cost.toFixed(2)} (threshold $${lim.monthlyWarnUsd}).`), 'warn', 6000); flags.m = dayKey().slice(0, 7); }
  try { sessionStorage.setItem('verbum.spendWarned', JSON.stringify(flags)); } catch {}
}
async function logUsage(rec) { try { await db.put('usage', { id: uid('u'), at: new Date().toISOString(), ...rec }); } catch {} }

// Shared honesty rules appended to every system prompt.
export const HONESTY = `
NON-NEGOTIABLE RULES
- Never invent an etymology, a quotation, a page reference, a statistic, a study or an author's position.
- If you are not sure, say so plainly ("emin değilim" / "I am not certain") and explain what would need checking.
- When origins are disputed, present competing hypotheses and label your confidence (high / medium / low).
- Clearly separate: (A) what a provided source explicitly says, (B) reasonable synthesis of it, (C) general knowledge, (D) examples you created. Label D examples as your own.
- Do not present rare words as automatically superior: say whether a word sounds natural, affected, old-fashioned, technical or out of place.
- Do not claim to infer personality, honesty or psychological traits from voice or text style.
- Use Markdown: short headings, bullet lists and tables where they genuinely help.
- Answer in the user's interface language unless asked otherwise (Turkish → natural, fluent Turkish; English → natural English).`;

// Main entry point used by every module.
export async function ai(opts) {
  const p = opts.provider || currentProvider();
  if (!(await aiReady(p))) throw new AIError('NOT_CONFIGURED', L('AI yapılandırılmadı. “Yapay Zekâyı Yapılandır” ile anahtarını ekle.', 'AI is not configured. Use “Configure AI” to add your key.'));
  if (opts.kind !== 'test') await checkLimits();
  const model = opts.model || currentModel(p);
  const system = (opts.system || '') + '\n' + HONESTY + `\nInterface language: ${state.settings.lang === 'tr' ? 'Turkish' : 'English'}.`;
  const messages = opts.messages || [{ role: 'user', content: opts.prompt }];
  const t0 = Date.now();
  // Cancellation + timeout: the caller may pass an AbortSignal; a timer aborts if the provider
  // does not answer (first byte within 60 s, then at most 45 s of silence while streaming).
  const ctrl = new AbortController(); let timedOut = false, timer = null;
  const arm = (ms) => { clearTimeout(timer); timer = setTimeout(() => { timedOut = true; ctrl.abort(); }, ms); };
  if (opts.signal) { if (opts.signal.aborted) ctrl.abort(); else opts.signal.addEventListener('abort', () => ctrl.abort(), { once: true }); }
  arm(opts.timeoutMs || 60000);
  const onText = opts.onText ? (t) => { arm(45000); opts.onText(t); } : null;
  inflight++; emitStatus();
  try {
    const r = await adapters[p].send({ system, messages, maxTokens: opts.maxTokens || state.settings.ai.maxTokens || 1600, temperature: opts.temperature, stream: !!onText, onText, model, signal: ctrl.signal });
    lastOkAt = Date.now();
    await logUsage({ provider: p, model, inTok: r.inTok, outTok: r.outTok, cost: estimateCost(model, r.inTok, r.outTok), ok: true, ms: Date.now() - t0, feature: opts.feature || state.route.name, kind: opts.kind || 'request' });
    warnSpend();
    return r.text;
  } catch (e) {
    let err = e instanceof AIError ? e : e?.name === 'AbortError' ? new AIError('CANCELLED', errorText('CANCELLED')[1]) : new AIError('PROVIDER_ERROR', errorText('PROVIDER_ERROR')[1], scrub(e.message));
    if (err.code === 'CANCELLED' && timedOut) err = new AIError('TIMEOUT', errorText('TIMEOUT')[1]);
    if (err.code !== 'CANCELLED') lastError = { at: Date.now(), code: err.code };
    await logUsage({ provider: p, model, ok: false, code: err.code, detail: err.detail ? scrub(err.detail) : '', ms: Date.now() - t0, feature: opts.feature || state.route.name, kind: opts.kind || 'request' });
    throw err;
  } finally { clearTimeout(timer); inflight--; emitStatus(); }
}

export async function aiJSON(opts) {
  const text = await ai({ ...opts, system: (opts.system || '') + '\nReturn ONLY valid JSON, no prose, no code fences.' });
  const m = text.match(/[\[{][\s\S]*[\]}]/);
  if (!m) throw new AIError('INVALID_RESPONSE', errorText('INVALID_RESPONSE')[1]);
  try { return JSON.parse(m[0]); } catch { throw new AIError('INVALID_RESPONSE', errorText('INVALID_RESPONSE')[1]); }
}

export async function listModels(p = currentProvider()) { return adapters[p].models(); }

// Real authenticated test: one tiny request to the provider with the configured key + model.
export async function testConnection(p = currentProvider()) {
  if (!(await aiReady(p))) return { code: 'NOT_CONFIGURED' };
  const t0 = Date.now();
  try {
    const text = await ai({ provider: p, prompt: 'Reply with exactly: OK', maxTokens: 16, kind: 'test', feature: 'ai-settings', system: 'Connection test.' });
    const ms = Date.now() - t0;
    const { setSetting } = await import('../core/state.js');
    await setSetting('ai.lastOk', { at: new Date().toISOString(), provider: p, model: currentModel(p), ms }, { silent: true });
    emitStatus();
    return { code: 'CONNECTED', ms, reply: text.trim().slice(0, 40) };
  } catch (e) { return { code: e.code || 'PROVIDER_ERROR', detail: e.detail || '' }; }
}
export { emitStatus };
