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
export async function speakText(text, lang = 'tr', { rate = 1, voice = '' } = {}) {
  const engine = ttsEngine();
  const tag = LANG[lang] || lang || 'tr-TR';
  if (!text) return { ok: false, engine, reason: 'empty' };
  if (engine === 'web') {
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = tag; u.rate = rate;
      const vs = voicesFor(lang);
      u.voice = vs.find((v) => v.name === voice) || vs[0] || null;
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
