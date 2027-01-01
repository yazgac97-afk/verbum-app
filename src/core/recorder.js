// v1.0 — One speaking recorder for every surface.
// • Browser / Windows app: the Web Speech API in continuous mode with interim text (restarts after silence).
// • Android APK: the system speech recogniser (VerbumAndroid.listen → RecognizerIntent). It returns one
//   utterance per call, so the recorder re-opens it automatically after each phrase until the user stops,
//   the time runs out or the user cancels the system dialog.
// • Neither: the caller shows a textarea (typing / keyboard dictation) — the timer still works.
// The text is what the recogniser heard; it is not a pronunciation or tone measurement.
import { voiceInputSupport, listenOnce, stopListening } from './speech.js';

const TAG = { tr: 'tr-TR', en: 'en-GB' };

export function recorderSupport() {
  const s = voiceInputSupport();
  return s.ok ? { ok: true, engine: s.engine } : { ok: false, engine: 'none', reason: s.reason };
}

/**
 * createRecorder({ lang, onText(fullText), onState(state, info) })
 * states: 'idle' | 'listening' | 'paused' | 'error' ; info: { reason }
 * returns { start(prefix), stop(), get running(), get elapsed() (seconds), engine }
 */
export function createRecorder({ lang = 'tr', onText = () => {}, onState = () => {} } = {}) {
  const sup = recorderSupport();
  let running = false, started = 0, acc = 0, finalText = '', rec = null, gen = 0;
  const emit = (t) => onText(t.replace(/\s+/g, ' ').trim());
  const stopWeb = () => { if (rec) { rec.onend = null; rec.onresult = null; rec.onerror = null; try { rec.stop(); } catch { /* ignore */ } rec = null; } };
  const api = {
    engine: sup.engine,
    get running() { return running; },
    get elapsed() { return acc + (running ? (Date.now() - started) / 1000 : 0); },
    reset() { api.stop(); acc = 0; finalText = ''; },
    start(prefix = '') {
      if (running) return;
      finalText = prefix ? prefix.trim() + ' ' : '';
      running = true; started = Date.now(); const my = ++gen;
      if (sup.engine === 'web') {
        const SR = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
        const open = () => {
          try { rec = new SR(); } catch { running = false; onState('error', { reason: 'unsupported' }); return; }
          rec.lang = TAG[lang] || lang; rec.continuous = true; rec.interimResults = true;
          rec.onresult = (e) => { let interim = ''; for (let i = e.resultIndex; i < e.results.length; i++) { if (e.results[i].isFinal) finalText += e.results[i][0].transcript + ' '; else interim += e.results[i][0].transcript; } emit(finalText + interim); };
          rec.onerror = (e) => { if (e.error === 'aborted' || e.error === 'no-speech') return; const fatal = ['not-allowed', 'service-not-allowed', 'audio-capture'].includes(e.error); if (fatal) { stopWeb(); api.stop(); } onState('error', { reason: e.error }); };
          rec.onend = () => { if (running && my === gen) { try { rec.start(); } catch { open(); } } };
          try { rec.start(); onState('listening', {}); } catch { running = false; onState('error', { reason: 'start' }); }
        };
        open();
      } else if (sup.engine === 'android') {
        onState('listening', {});
        const loop = async () => {
          while (running && my === gen) {
            const r = await listenOnce(lang, { timeoutMs: 60000 });
            if (!running || my !== gen) break;
            if (r.ok) { finalText += r.text + ' '; emit(finalText); continue; }
            if (r.reason === 'cancel' || r.reason === 'no-recogniser' || r.reason === 'timeout') { api.stop(); onState(r.reason === 'cancel' ? 'paused' : 'error', { reason: r.reason }); break; }
          }
        };
        loop();
      } else onState('listening', { reason: 'timer-only' });
    },
    stop() {
      if (!running) return;
      running = false; gen++; acc += (Date.now() - started) / 1000;
      stopWeb(); stopListening();
      onState('idle', {});
    },
  };
  return api;
}

export const MIC_MSG = {
  'not-allowed': ['Mikrofon izni verilmedi. Tarayıcı/uygulama ayarlarından izin ver ya da yazarak devam et.', 'Microphone permission was denied. Allow it in settings or continue by typing.'],
  'service-not-allowed': ['Konuşma tanıma servisi burada kullanılamıyor. Yazarak ya da klavyenin dikte tuşuyla devam et.', 'Speech recognition is not available here. Type or use keyboard dictation.'],
  'audio-capture': ['Mikrofon bulunamadı.', 'No microphone found.'],
  network: ['Tanıma servisine ulaşılamadı (internet gerekir).', 'Could not reach the recognition service (needs internet).'],
  'no-recogniser': ['Telefonda konuşma tanıma servisi bulunamadı. Google uygulamasının/Ses Tanıma’nın açık olduğundan emin ol ya da klavyenin mikrofon tuşunu kullan.', 'No speech recogniser on this phone. Check that Google speech services are enabled, or use the keyboard microphone.'],
  timeout: ['Tanıma zaman aşımına uğradı.', 'Recognition timed out.'],
  cancel: ['Dinleme durduruldu. Devam etmek için tekrar “Konuş”a bas.', 'Listening stopped. Press “Speak” to continue.'],
  start: ['Mikrofon başlatılamadı.', 'Could not start the microphone.'],
};
