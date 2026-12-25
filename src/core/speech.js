// Speech output/input capability layer.
// • Web/Windows: the browser's speechSynthesis.
// • Android APK: Android WebView has no speechSynthesis (MDN browser-compat-data: SpeechSynthesis,
//   webview_android = false), so the APK exposes the platform TextToSpeech engine through the
//   VerbumAndroid bridge (speak/stopSpeak, v0.4+). The first call starts the engine (-2 = initialising).
// • Recognition: available only where the Web Speech API exists AND we are not inside the APK (the APK
//   has no RECORD_AUDIO permission or WebView permission handler), otherwise callers use manual transcripts.
const bridge = () => (globalThis.VerbumAndroid && typeof globalThis.VerbumAndroid.speak === 'function' ? globalThis.VerbumAndroid : null);
export const isAndroidApp = () => !!globalThis.VerbumAndroid;
const LANG = { tr: 'tr-TR', en: 'en-GB', fr: 'fr-FR', it: 'it-IT', es: 'es-ES', la: 'la', grc: 'el-GR' };

export function ttsEngine() {
  if (typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined') return 'web';
  if (bridge()) return 'android';
  return 'none';
}
export const canSpeak = () => ttsEngine() !== 'none';

export function voicesFor(lang) {
  if (ttsEngine() !== 'web') return [];
  const pre = (LANG[lang] || lang).slice(0, 2).toLowerCase();
  return speechSynthesis.getVoices().filter((v) => (v.lang || '').toLowerCase().startsWith(pre));
}

/** Speak text. Returns a promise of { ok, engine, reason? }. Never throws. */
// onEnd fires when the utterance finishes (web), or after an estimate of its length (Android bridge has no end event).
export async function speakText(text, lang = 'tr', { rate = 1, voice = '', onEnd } = {}) {
  const engine = ttsEngine();
  const tag = LANG[lang] || lang || 'tr-TR';
  if (!text) return { ok: false, engine, reason: 'empty' };
  if (engine === 'web') {
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = tag; u.rate = rate;
      const vs = voicesFor(lang);
      u.voice = vs.find((v) => v.name === voice) || vs[0] || null;
      if (onEnd) { u.onend = () => onEnd(); u.onerror = () => onEnd(); }
      speechSynthesis.cancel(); speechSynthesis.speak(u);
      return { ok: true, engine, voice: u.voice?.name || '' };
    } catch (e) { return { ok: false, engine, reason: String(e.message || e) }; }
  }
  if (engine === 'android') {
    const b = bridge();
    let r;
    try { r = b.speak(String(text), tag, String(rate)); } catch { r = -9; }
    if (r === -2) { await new Promise((res) => setTimeout(res, 900)); try { r = b.speak(String(text), tag, String(rate)); } catch { r = -9; } }
    // TextToSpeech.speak returns SUCCESS (0) or ERROR (-1).
    if (r === 0 && onEnd) setTimeout(onEnd, Math.max(1200, (String(text).length * 75) / rate + 400));
    return r === 0 ? { ok: true, engine } : { ok: false, engine, reason: r === -2 ? 'initialising' : r === -9 ? 'bridge' : 'engine' };
  }
  return { ok: false, engine, reason: 'unsupported' };
}
export function stopSpeaking() {
  try { if (ttsEngine() === 'web') speechSynthesis.cancel(); else bridge()?.stopSpeak(); } catch { /* ignore */ }
}

export function recognitionSupport() {
  const SR = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
  if (isAndroidApp()) return { ok: false, reason: 'android' };
  if (!SR) return { ok: false, reason: 'api' };
  return { ok: true, SR };
}

// ── Speech input for the AI panel / voice tutor (v0.5.5) ──
// • Android APK: the system speech recogniser (RecognizerIntent via VerbumAndroid.listen); the app has no
//   microphone permission itself. Older APKs without the bridge method report 'android-old'.
// • Browser / Windows app: the Web Speech API where the browser provides it.
// The transcript is what the recogniser heard — not a pronunciation score.
export function voiceInputSupport() {
  const b = globalThis.VerbumAndroid;
  if (b) return typeof b.listen === 'function' && typeof b.heard === 'function' ? { ok: true, engine: 'android' } : { ok: false, reason: 'android-old' };
  const SR = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
  return SR ? { ok: true, engine: 'web', SR } : { ok: false, reason: 'api' };
}
let activeRec = null;
export function stopListening() { try { activeRec?.abort(); } catch { /* ignore */ } activeRec = null; }
/** Listen once. Resolves { ok, text } or { ok:false, reason } ('cancel', 'no-speech', 'denied', 'unsupported', 'timeout', …). */
export function listenOnce(lang = 'tr', { timeoutMs = 90000 } = {}) {
  const sup = voiceInputSupport();
  const tag = LANG[lang] || lang || 'tr-TR';
  if (!sup.ok) return Promise.resolve({ ok: false, reason: sup.reason || 'unsupported' });
  if (sup.engine === 'android') {
    const b = globalThis.VerbumAndroid;
    let r; try { r = b.listen(tag); } catch { r = -9; }
    if (r !== 0) return Promise.resolve({ ok: false, reason: 'no-recogniser' });
    return new Promise((res) => {
      const t0 = Date.now();
      const tick = () => {
        let h; try { h = b.heard(); } catch { h = ''; }
        if (h === null || h === undefined) { if (Date.now() - t0 > timeoutMs) return res({ ok: false, reason: 'timeout' }); return setTimeout(tick, 300); }
        res(h ? { ok: true, text: String(h) } : { ok: false, reason: 'cancel' });
      };
      setTimeout(tick, 400);
    });
  }
  return new Promise((res) => {
    let done = false, rec;
    const finish = (v) => { if (done) return; done = true; activeRec = null; res(v); };
    try { rec = new sup.SR(); } catch { return finish({ ok: false, reason: 'unsupported' }); }
    activeRec = rec;
    rec.lang = tag; rec.interimResults = false; rec.maxAlternatives = 1; rec.continuous = false;
    rec.onresult = (e) => { const t = e.results?.[0]?.[0]?.transcript || ''; finish(t ? { ok: true, text: t } : { ok: false, reason: 'no-speech' }); };
    rec.onerror = (e) => finish({ ok: false, reason: e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'denied' : e.error === 'no-speech' ? 'no-speech' : e.error === 'aborted' ? 'cancel' : 'error' });
    rec.onend = () => finish({ ok: false, reason: 'no-speech' });
    setTimeout(() => { try { rec.stop(); } catch { /* ignore */ } }, Math.min(timeoutMs, 20000));
    try { rec.start(); } catch { finish({ ok: false, reason: 'error' }); }
  });
}
