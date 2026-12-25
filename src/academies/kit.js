// Shared building blocks of the language academies: answer checking, diffs, one shared audio
// player (no overlapping speech), card helpers and small UI pieces.
import { html, esc } from '../core/util.js';
import { L, state, toast, setContext } from '../core/state.js';
import { icon } from '../ui/components.js';
import { ttsEngine, voicesFor, stopSpeaking } from '../core/speech.js';
import { addCard } from '../srs/srs.js';
import { VOICE, deckName } from './registry.js';

// ── Text normalisation ──
export const nfc = (s) => String(s ?? '').normalize('NFC');
// Used to tell “right except for accents/letters like œ, ñ, ı” (reported, not accepted) from a wrong answer.
export const stripAccents = (s) => nfc(s).replace(/œ/g, 'oe').replace(/Œ/g, 'OE').replace(/æ/g, 'ae').replace(/ı/g, 'i').replace(/İ/g, 'I').normalize('NFD').replace(/\p{M}+/gu, '').normalize('NFC');
export function norm(s, lang = 'en') {
  return nfc(s).replace(/[’‘`´]/g, "'").replace(/[“”«»„]/g, '"').replace(/ /g, ' ')
    .replace(/\s*'\s*/g, "'").replace(/[.!?¡¿;:,"]+/g, ' ').replace(/\s+/g, ' ').trim().toLocaleLowerCase(lang === 'tr' ? 'tr-TR' : lang);
}
/** Compare a typed answer with one or more accepted answers.
 *  → { ok, accentOnly, best } — accentOnly: right except for accents/diacritics (taught, not ignored). */
export function check(answer, accepted, lang) {
  const a = norm(answer, lang), list = [].concat(accepted).filter((x) => x != null && x !== '');
  if (!a) return { ok: false, accentOnly: false, best: list[0] || '' };
  for (const x of list) if (norm(x, lang) === a) return { ok: true, accentOnly: false, best: x };
  for (const x of list) if (stripAccents(norm(x, lang)) === stripAccents(a)) return { ok: false, accentOnly: true, best: x };
  // nearest accepted answer, for feedback
  let best = list[0] || '', bd = Infinity;
  for (const x of list) { const d = lev(norm(x, lang), a); if (d < bd) { bd = d; best = x; } }
  return { ok: false, accentOnly: false, best, dist: bd };
}
export function lev(a, b) {
  const m = a.length, n = b.length; if (!m) return n; if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}
/** Word-level diff for dictation. Each token: { t, kind: ok | accent | wrong | missing | extra, want? } */
export function diffWords(typed, target, lang) {
  const tw = nfc(typed).trim().split(/\s+/).filter(Boolean), gw = nfc(target).trim().split(/\s+/).filter(Boolean);
  const k = (w) => norm(w, lang), ka = (w) => stripAccents(k(w));
  // LCS on accent-insensitive keys, then classify
  const m = tw.length, n = gw.length, dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) dp[i][j] = ka(tw[i]) === ka(gw[j]) ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out = []; let i = 0, j = 0;
  while (i < m && j < n) {
    if (ka(tw[i]) === ka(gw[j])) { out.push({ t: tw[i], kind: k(tw[i]) === k(gw[j]) ? 'ok' : 'accent', want: gw[j] }); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) {
      // substitution when both sides advance equally
      if (dp[i + 1][j + 1] === dp[i][j] && j < n) { out.push({ t: tw[i], kind: 'wrong', want: gw[j] }); i++; j++; }
      else { out.push({ t: tw[i], kind: 'extra' }); i++; }
    } else { out.push({ t: '', kind: 'missing', want: gw[j] }); j++; }
  }
  while (i < m) out.push({ t: tw[i++], kind: 'extra' });
  while (j < n) out.push({ t: '', kind: 'missing', want: gw[j++] });
  const score = out.filter((x) => x.kind === 'ok').length / Math.max(1, n);
  return { tokens: out, score, accents: out.filter((x) => x.kind === 'accent').length, wrong: out.filter((x) => x.kind === 'wrong' || x.kind === 'missing').length };
}
export function diffHtml(d) {
  return html`<p class="dict-diff">${d.tokens.map((x) => x.kind === 'ok' ? html`<span class="dd-ok">${x.t}</span> `
    : x.kind === 'accent' ? html`<span class="dd-accent" title="${L('Aksan / harf işareti', 'Accent / diacritic')}">${x.t}<sup>${x.want}</sup></span> `
    : x.kind === 'wrong' ? html`<span class="dd-wrong"><s>${x.t}</s> <b>${x.want}</b></span> `
    : x.kind === 'missing' ? html`<span class="dd-miss" title="${L('Eksik', 'Missing')}">⟨${x.want}⟩</span> `
    : html`<span class="dd-extra" title="${L('Fazla', 'Extra')}"><s>${x.t}</s></span> `)}</p>`;
}

// ── Gap sentences: "Je vais {au|prep|à la;aux} marché." ──
export function parseGap(s) {
  const m = s.match(/\{([^|}]+)\|([^|}]*)\|([^}]*)\}/);
  if (!m) return null;
  return { before: s.slice(0, m.index), after: s.slice(m.index + m[0].length), answer: m[1], cat: m[2], distract: m[3].split(';').filter(Boolean), full: s.replace(m[0], m[1]) };
}

// ── Voices ──
export function voiceTag(lang, region) {
  if (lang === 'es') return region === 'es-419' ? VOICE['es-419'] : VOICE.es;
  return VOICE[lang] || lang;
}
export function voiceInfo(lang, region) {
  const eng = ttsEngine(), tag = voiceTag(lang, region);
  if (eng === 'none') return { ok: false, text: L('Bu cihazda sesli okuma motoru yok.', 'No text-to-speech engine on this device.') };
  if (eng === 'android') return { ok: true, text: L('Cihazın sentetik sesi (Android TTS)', 'Device synthetic voice (Android TTS)'), tag };
  const vs = voicesFor(tag);
  const exact = vs.filter((v) => v.lang.toLowerCase().replace('_', '-') === tag.toLowerCase());
  if (!vs.length) return { ok: false, text: L(`Bu tarayıcıda ${tag} sesi yüklü değil; sistem ayarlarından bir ses ekleyebilirsin.`, `No ${tag} voice installed in this browser; add one in your system settings.`), tag };
  return { ok: true, text: L('Sentetik ses: ', 'Synthetic voice: ') + (exact[0] || vs[0]).name, tag, voices: vs };
}

const pickVoice = (tag, lang) => { const vs = voicesFor(tag), want = (state.settings.voice?.byLang || {})[lang]; return vs.find((v) => v.name === want) || vs.find((v) => v.lang.toLowerCase().replace('_', '-') === tag.toLowerCase()) || vs[0] || null; };
// ── Shared audio player: one active at a time, stops on navigation ──
let active = null;
export function stopAll() { if (active) active.stop(); active = null; stopSpeaking(); }
if (typeof window !== 'undefined') window.addEventListener('hashchange', () => stopAll());

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];
/** Mounts a player into `host`. segs: [{text, tr?, who?}] */
// external: the page shows the text itself (reading) — the player then has no second copy of the text;
// onSeg(i, playing) lets the page highlight the line being read.
export function player(host, segs, lang, { region = '', title = '', showTr = false, showText = true, external = false, onSeg } = {}) {
  let i = 0, playing = false, loop = false, rate = Number(sessionStorage.getItem('vrate') || 1), timer = null, token = 0;
  let textOn = showText, trOn = showTr;
  const tag = voiceTag(lang, region), info = voiceInfo(lang, region);
  const draw = () => {
    host.innerHTML = String(html`<div class="vplayer" role="group" aria-label="${L('Ses oynatıcı', 'Audio player')}${title ? ': ' + title : ''}">
      <div class="vp-bar">
        <button class="icon-btn" data-a="prev" aria-label="${L('Önceki cümle', 'Previous sentence')}">${icon('chevleft')}</button>
        <button class="btn primary sm" data-a="play" aria-label="${playing ? L('Duraklat', 'Pause') : L('Oynat', 'Play')}">${icon(playing ? 'pause' : 'play')}${playing ? L('Duraklat', 'Pause') : L('Oynat', 'Play')}</button>
        <button class="icon-btn" data-a="next" aria-label="${L('Sonraki cümle', 'Next sentence')}">${icon('chevron')}</button>
        <button class="icon-btn ${loop ? 'on' : ''}" data-a="loop" aria-pressed="${loop}" aria-label="${L('Cümleyi döngüye al', 'Loop sentence')}" title="${L('Cümle döngüsü', 'Loop sentence')}">${icon('repeat')}</button>
        <label class="vp-speed"><select class="input sm" data-a="rate" aria-label="${L('Oynatma hızı', 'Playback speed')}">${SPEEDS.map((s) => html`<option value="${s}" ${s === rate ? 'selected' : ''}>${s}×</option>`)}</select></label>
        <span class="grow"></span>
        ${external ? '' : html`<button class="btn ghost sm ${textOn ? 'on' : ''}" data-a="text" aria-pressed="${textOn}">${L('Metin', 'Transcript')}</button>
        <button class="btn ghost sm ${trOn ? 'on' : ''}" data-a="tr" aria-pressed="${trOn}">${L('Çeviri', 'Translation')}</button>`}
      </div>
      <div class="vp-meta tiny muted">${icon(info.ok ? 'speaker' : 'warn')} ${info.text} · ${L('İnsan kaydı değildir.', 'Not a human recording.')} · ${i + 1}/${segs.length}</div>
      ${external ? '' : html`<ol class="vp-segs">${segs.map((s, k) => html`<li class="${k === i ? 'cur' : ''}"><button class="vp-seg" data-seg="${k}" aria-label="${L('Bu cümleden çal', 'Play from this sentence')} ${k + 1}">${s.who ? html`<b class="vp-who">${s.who}:</b> ` : ''}<span class="vp-t ${textOn ? '' : 'blur'}" lang="${lang}">${s.text}</span></button>${trOn && s.tr ? html`<div class="vp-tr small muted">${s.tr}</div>` : ''}</li>`)}</ol>`}
    </div>`);
  };
  const say = (k) => {
    const my = ++token, text = segs[k]?.text; if (!text) return;
    onSeg?.(k, true);
    const done = () => { if (my !== token || !playing) return; if (loop) return say(i); if (i < segs.length - 1) { i++; draw(); say(i); } else { playing = false; onSeg?.(i, false); draw(); } };
    clearTimeout(timer);
    const eng = ttsEngine();
    if (eng === 'web') {
      try {
        speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text); u.lang = tag; u.rate = rate;
        u.voice = pickVoice(tag, lang);
        u.onend = () => setTimeout(done, 250); u.onerror = () => { playing = false; draw(); };
        speechSynthesis.speak(u);
      } catch { playing = false; draw(); }
    } else if (eng === 'android') {
      try { globalThis.VerbumAndroid.speak(String(text), tag, String(rate)); } catch { /* reported below */ }
      // The bridge gives no end event: advance after an estimate of the utterance length.
      timer = setTimeout(done, Math.max(1200, (text.length * 75) / rate + 400));
    } else { playing = false; toast(info.text, 'warn'); draw(); }
  };
  const api = {
    stop() { playing = false; token++; clearTimeout(timer); stopSpeaking(); onSeg?.(i, false); if (host.isConnected) draw(); },
    playFrom(k) { i = Math.max(0, Math.min(segs.length - 1, k)); if (active && active !== api) active.stop(); active = api; playing = true; draw(); say(i); },
  };
  host.onclick = (e) => {
    const b = e.target.closest('[data-a],[data-seg]'); if (!b || b.tagName === 'SELECT') return;
    const a = b.dataset.a;
    if (b.dataset.seg != null) { i = Number(b.dataset.seg); if (active && active !== api) active.stop(); active = api; playing = true; draw(); say(i); return; }
    if (a === 'play') { if (playing) { api.stop(); return; } if (active && active !== api) active.stop(); active = api; playing = true; draw(); say(i); }
    if (a === 'prev') { i = Math.max(0, i - 1); draw(); if (playing) say(i); }
    if (a === 'next') { i = Math.min(segs.length - 1, i + 1); draw(); if (playing) say(i); }
    if (a === 'loop') { loop = !loop; draw(); }
    if (a === 'text') { textOn = !textOn; draw(); }
    if (a === 'tr') { trOn = !trOn; draw(); }
  };
  host.onchange = (e) => { if (e.target.dataset.a === 'rate') { rate = Number(e.target.value); try { sessionStorage.setItem('vrate', rate); } catch {} if (playing) say(i); } };
  draw();
  return api;
}
/** Speak one short item through the shared channel (stops any running player first). */
export function sayOnce(text, lang, { region = '', rate = 1 } = {}) {
  stopAll();
  const tag = voiceTag(lang, region), eng = ttsEngine();
  if (eng === 'web') { const u = new SpeechSynthesisUtterance(text); u.lang = tag; u.rate = rate; u.voice = pickVoice(tag, lang); speechSynthesis.speak(u); return true; }
  if (eng === 'android') { try { globalThis.VerbumAndroid.speak(String(text), tag, String(rate)); return true; } catch { /* fallthrough */ } }
  toast(voiceInfo(lang, region).text, 'warn'); return false;
}

// ── Cards ──
export async function toDeck({ lang, sub, front, back, ref, extra = {}, kind, quiet = false }) {
  const { duplicate, card } = await addCard({ kind: kind || (sub === 'vocab' ? 'word' : sub === 'grammar' || sub === 'conj' ? 'custom' : 'sentence'), lang, ref, deck: deckName(lang, sub), front, back, extra: { sub, ...extra } });
  if (!quiet) toast(duplicate ? L('Bu kart zaten destende.', 'This card is already in your deck.') : L('Karta dönüştürüldü: ', 'Card created: ') + deckName(lang, sub), duplicate ? 'info' : 'ok');
  document.dispatchEvent(new Event('verbum:cards-changed'));
  return card;
}

// ── Provenance label for academy content ──
export function provenance(kind, extra = '') {
  const t = { editorial: [L('Verbum editoryal', 'Verbum editorial'), 'c'], verified: [L('Doğrulanmış kaynak', 'Verified source'), 'a'], cached: [L('Kayıtlı (önbellek)', 'Saved (cache)'), 'b'], user: [L('Senin eklediğin', 'Added by you'), 'b'], ai: [L('AI üretimi', 'AI-generated'), 'd'], freq: [L('Sıklık listesi (wordfreq)', 'Frequency list (wordfreq)'), 'c'] }[kind] || [kind, 'c'];
  return html`<span class="badge ${t[1]}" title="${extra}">${t[0]}</span>`;
}
export const wiktLink = (word, lang) => `https://en.wiktionary.org/wiki/${encodeURIComponent(String(word).replace(/ /g, '_'))}#${{ en: 'English', fr: 'French', it: 'Italian', es: 'Spanish', tr: 'Turkish' }[lang] || ''}`;
export const ipaFor = (ipa, lang, region) => (lang === 'es' && region && region !== 'es-ES' ? String(ipa || '').replace(/θ/g, 's') : ipa || '');
export { esc };

// ── AI context for academy screens: a base (academy, level, explanation language) set once per
// render, plus whatever the section shows (word, lesson, exercise, text). Read by the AI strip/panel.
let ctxBase = {};
export function laBase(base) { ctxBase = base; setContext({ ...base }); }
export function laCtx(extra = {}) { setContext({ ...ctxBase, ...extra }); }
