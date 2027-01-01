// v1.0 — Measurements of a spoken (transcribed) Turkish answer. Everything here is counted from the
// text; nothing is inferred about voice, tone or personality. Speech-recogniser transcripts often lack
// punctuation, so sentence measures are reported only when the text has sentence punctuation.
const LOC = 'tr-TR';
export const FILLERS_TR = ['şey', 'yani', 'hani', 'işte', 'ee', 'eee', 'eh', 'ıı', 'ııı', 'ımm', 'hmm', 'aslında', 'falan', 'filan', 'mesela', 'açıkçası', 'resmen', 'bir nevi', 'bayağı', 'baya', 'bi şekilde', 'ne diyim', 'nasıl diyeyim', 'nasıl desem'];
export const HEDGES_TR = ['galiba', 'sanırım', 'herhalde', 'belki', 'bir şekilde', 'gibi geliyor', 'emin değilim', 'aşağı yukarı', 'bir bakıma', 'bence', 'diye düşünüyorum', 'olabilir', 'bilmiyorum'];
const WEAK_VERB = /(?<![\p{L}])(yap|yapı?yor|yaptı|yapacağ|yapacak|yapmak|yapıl|et|edi?yor|etti|edecek|etmek|edil)\p{L}*/giu;
const INTENS = ['çok', 'gerçekten', 'kesinlikle', 'inanılmaz', 'süper', 'acayip', 'müthiş', 'bayağı'];
const YOU = ['siz', 'sizin', 'size', 'sizi', 'sizce', 'sizinle'];
const WE = ['biz', 'bizim', 'bize', 'bizi', 'birlikte', 'beraber'];
const NUMWORD = /(?<![\p{L}])(bir|iki|üç|dört|beş|altı|yedi|sekiz|dokuz|on|yirmi|otuz|kırk|elli|yüz|bin|milyon|milyar|yüzde)(?![\p{L}])/giu;
const STARTERS = ['ve', 'ama', 'sonra', 'yani', 'işte', 'şimdi', 'zaten'];

const low = (s) => ` ${String(s).toLocaleLowerCase(LOC)} `;
const countPhrase = (text, p) => (text.match(new RegExp(`(?<![\\p{L}])${p.replace(/ /g, '\\s+')}(?![\\p{L}])`, 'giu')) || []).length;
const tally = (text, list) => { const o = {}; for (const p of list) { const n = countPhrase(text, p); if (n) o[p] = n; } return o; };
const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);

export function talkStats(raw, seconds = 0) {
  const text = String(raw || '').trim();
  const t = low(text);
  const words = text ? text.split(/\s+/).filter((w) => /\p{L}|\d/u.test(w)) : [];
  const n = words.length;
  const fillers = tally(t, FILLERS_TR), hedges = tally(t, HEDGES_TR), intens = tally(t, INTENS);
  const weak = (t.match(WEAK_VERB) || []).length;
  const freq = {};
  words.map((w) => w.toLocaleLowerCase(LOC).replace(/[^\p{L}\d]/gu, '')).filter((w) => w.length > 3).forEach((w) => (freq[w] = (freq[w] || 0) + 1));
  const repeated = Object.entries(freq).filter(([, c]) => c >= 3).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const punct = /[.!?…]/.test(text);
  const sentences = punct ? text.split(/(?<=[.!?…])\s+/).map((s) => s.trim()).filter(Boolean) : [];
  const sLens = sentences.map((s) => s.split(/\s+/).filter(Boolean).length);
  const longS = sLens.filter((x) => x > 25).length;
  const starters = {};
  sentences.forEach((s) => { const w = s.toLocaleLowerCase(LOC).split(/\s+/)[0]?.replace(/[^\p{L}]/gu, ''); if (STARTERS.includes(w)) starters[w] = (starters[w] || 0) + 1; });
  const digits = (text.match(/\d+([.,]\d+)?/g) || []).length;
  const numWords = (t.match(NUMWORD) || []).length;
  const you = sum(tally(t, YOU)), we = sum(tally(t, WE)), ben = countPhrase(t, 'ben') + countPhrase(t, 'benim');
  const per100 = (x) => (n ? Math.round((x / n) * 1000) / 10 : 0);
  return {
    words: n, seconds: Math.round(seconds || 0), wpm: seconds >= 10 ? Math.round(n / (seconds / 60)) : null,
    fillers, fillerTotal: sum(fillers), fillerRate: per100(sum(fillers)),
    hedges, hedgeTotal: sum(hedges), intens, intensTotal: sum(intens), weakVerbs: weak, weakRate: per100(weak),
    repeated, punct, sentences: sentences.length, avgSentence: sLens.length ? Math.round(sLens.reduce((a, b) => a + b, 0) / sLens.length) : null, longSentences: longS,
    starters, questions: (text.match(/\?/g) || []).length, numbers: digits + numWords, you, we, ben,
  };
}

// Plain-language observations from the counts — each states the number it is based on.
export function observations(s, L) {
  const out = [];
  if (!s.words) return out;
  if (s.fillerTotal) out.push({ k: s.fillerRate >= 4 ? 'bad' : 'warn', t: L(`${s.fillerTotal} dolgu kelimesi (100 kelimede ${s.fillerRate}). En çok: ${top(s.fillers)}. Yerine kısa bir sessizlik bırak.`, `${s.fillerTotal} fillers (${s.fillerRate} per 100 words). Most: ${top(s.fillers)}. Use a short pause instead.`) });
  else out.push({ k: 'ok', t: L('Dolgu kelimesi yok.', 'No filler words.') });
  if (s.hedgeTotal >= 2) out.push({ k: 'warn', t: L(`${s.hedgeTotal} çekingen ifade (${top(s.hedges)}). İkna ederken kararlı söyle: “sanırım işe yarar” yerine “işe yarar, çünkü…”.`, `${s.hedgeTotal} hedges (${top(s.hedges)}). When persuading, commit: “it works, because…”.`) });
  if (s.intensTotal >= 3) out.push({ k: 'warn', t: L(`${s.intensTotal} abartı/pekiştirme (${top(s.intens)}). “Çok iyi” yerine somut bir sayı ya da örnek daha ikna edicidir.`, `${s.intensTotal} intensifiers (${top(s.intens)}). A number or example persuades more than “very good”.`) });
  if (s.weakRate >= 8) out.push({ k: 'warn', t: L(`“yapmak/etmek” fiilleri sık (100 kelimede ${s.weakRate}). “analiz yaptık” → “inceledik”, “karar verdik” gibi daha dolu fiiller dene.`, `Many “do/make” verbs (${s.weakRate} per 100). Prefer fuller verbs.`) });
  if (s.repeated.length) out.push({ k: 'warn', t: L(`Tekrar eden kelimeler: ${s.repeated.map(([w, c]) => `${w} ×${c}`).join(', ')}.`, `Repeated words: ${s.repeated.map(([w, c]) => `${w} ×${c}`).join(', ')}.`) });
  if (s.longSentences) out.push({ k: 'warn', t: L(`${s.longSentences} cümle 25 kelimeden uzun. Konuşurken kısa cümle dinleyeni yormaz.`, `${s.longSentences} sentences over 25 words.`) });
  if (Object.keys(s.starters).length && sum(s.starters) >= 3) out.push({ k: 'warn', t: L(`Cümleler sık aynı kelimeyle başlıyor: ${top(s.starters)}.`, `Sentences often start the same way: ${top(s.starters)}.`) });
  if (s.wpm != null) out.push({ k: s.wpm > 170 ? 'warn' : s.wpm < 90 ? 'warn' : 'ok', t: s.wpm > 170 ? L(`Hız ${s.wpm} kelime/dk — hızlı. Önemli cümleden önce dur.`, `Pace ${s.wpm} wpm — fast.`) : s.wpm < 90 ? L(`Hız ${s.wpm} kelime/dk — yavaş ya da sık duraksama var.`, `Pace ${s.wpm} wpm — slow.`) : L(`Hız ${s.wpm} kelime/dk — rahat dinlenir.`, `Pace ${s.wpm} wpm — comfortable.`) });
  if (s.words >= 60 && !s.numbers) out.push({ k: 'warn', t: L('Hiç sayı ya da somut ölçü yok. Bir rakam, tarih ya da örnek söz konusunu elle tutulur yapar.', 'No numbers or concrete measures.') });
  if (s.words >= 60 && s.ben > 4 && !s.you) out.push({ k: 'warn', t: L(`“ben” ${s.ben} kez, “siz” hiç yok. Dinleyenin kazancından da söz et.`, `“I” ${s.ben} times, “you” never.`) });
  return out;
}
const top = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([w, c]) => `${w} ×${c}`).join(', ');

export function compareStats(a, b) {
  const d = (k) => ({ k, a: a[k], b: b[k] });
  return [d('fillerTotal'), d('hedgeTotal'), d('intensTotal'), d('weakVerbs'), d('words'), d('wpm')];
}
