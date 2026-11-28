// Deterministic writing diagnostics — no AI, runs on device, instant.
// Every finding is a counted, reproducible observation about the text; nothing is inferred
// about the writer. AI feedback is always shown separately and labelled as AI.

const FILLER = {
  tr: ['aslında', 'gerçekten', 'oldukça', 'sadece', 'tamamen', 'kesinlikle', 'bir şekilde', 'resmen', 'açıkçası', 'yani', 'işte', 'hani', 'falan', 'filan', 'bayağı', 'epey'],
  en: ['really', 'very', 'just', 'basically', 'actually', 'quite', 'literally', 'totally', 'in order to', 'kind of', 'sort of', 'definitely', 'simply', 'clearly', 'obviously'],
};
const VAGUE = {
  tr: ['şey', 'şeyler', 'bazı', 'birtakım', 'bir takım', 'çeşitli', 'vb', 'vs', 'bir nevi', 'değişik', 'önemli', 'iyi', 'kötü', 'güzel', 'birçok', 'bir sürü'],
  en: ['thing', 'things', 'stuff', 'some', 'various', 'several', 'good', 'bad', 'nice', 'important', 'a lot', 'lots of', 'etc', 'somehow', 'interesting', 'many'],
};
const ABSOLUTE = {
  tr: ['her zaman', 'asla', 'hiçbir zaman', 'herkes', 'hiç kimse', 'kimse', 'hepsi', 'tümü', 'kesinlikle', 'mutlaka', 'daima'],
  en: ['always', 'never', 'everyone', 'everybody', 'no one', 'nobody', 'all', 'none', 'certainly', 'undeniably', 'every'],
};
const STOP = {
  tr: new Set(['ve', 'ile', 'bir', 'bu', 'şu', 'o', 'da', 'de', 'ki', 'için', 'gibi', 'daha', 'çok', 'ama', 'fakat', 'ya', 'veya', 'ne', 'mi', 'mı', 'mu', 'mü', 'olan', 'olarak', 'kadar', 'sonra', 'önce', 'her', 'hem', 'ise', 'diye', 'bunu', 'buna', 'onun', 'ben', 'sen', 'biz', 'siz', 'onlar', 'değil', 'var', 'yok']),
  en: new Set(['the', 'and', 'that', 'this', 'with', 'from', 'have', 'has', 'had', 'were', 'was', 'are', 'for', 'not', 'but', 'they', 'their', 'there', 'which', 'what', 'when', 'will', 'would', 'could', 'should', 'into', 'than', 'then', 'them', 'these', 'those', 'been', 'being', 'about', 'your', 'you', 'our', 'its', 'also', 'more', 'most', 'such', 'only', 'other', 'some', 'very', 'just']),
};

export function detectLang(text) {
  const t = String(text).toLocaleLowerCase('tr-TR');
  const dia = (t.match(/[çğışöü]/g) || []).length;
  const tr = dia + (t.match(/(^|\s)(ve|bir|bu|için|ile|değil|olarak|çok|daha|ama)(?=\s|$)/g) || []).length * 2 + (t.match(/(yor|mak|mek|ler|lar|dır|dir|miş|mış)(?=[\s.,!?]|$)/g) || []).length;
  const en = (t.match(/(^|\s)(the|and|of|to|is|that|with|for|are|was|it|this|be|on|in|a|an|we|you|our)(?=\s|$)/g) || []).length * 2 + (t.match(/(ing|ed|ly|tion)(?=[\s.,!?]|$)/g) || []).length;
  if (tr === en) return dia ? 'tr' : 'en';
  return tr > en ? 'tr' : 'en';
}

const lower = (s, lang) => s.toLocaleLowerCase(lang === 'tr' ? 'tr-TR' : 'en-GB');
function countTerms(text, terms, lang) {
  const t = ` ${lower(text, lang)} `, out = [];
  for (const f of terms) {
    const re = new RegExp(`(?<![\\p{L}])${f.replace(/ /g, '\\s+')}(?![\\p{L}])`, 'giu');
    const n = (t.match(re) || []).length;
    if (n) out.push([f, n]);
  }
  return out.sort((a, b) => b[1] - a[1]);
}

export function splitSentences(text) {
  return (String(text).match(/[^.!?…]+(?:[.!?…]+|$)/g) || []).map((s) => s.trim()).filter(Boolean);
}

export function diagnose(text, lang = detectLang(text)) {
  const words = String(text).trim().split(/\s+/).filter(Boolean);
  const sentences = splitSentences(text);
  const limit = lang === 'tr' ? 25 : 30;
  const longSentences = sentences.map((s, i) => ({ i, n: s.split(/\s+/).filter(Boolean).length, text: s })).filter((s) => s.n > limit);
  const freq = {};
  (lower(text, lang).match(/[\p{L}’'-]+/gu) || []).filter((w) => w.length > 3 && !STOP[lang].has(w)).forEach((w) => (freq[w] = (freq[w] || 0) + 1));
  const minRep = words.length > 150 ? 4 : words.length > 60 ? 3 : 2;
  const repeated = Object.entries(freq).filter(([, n]) => n >= minRep).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const fillers = countTerms(text, FILLER[lang], lang);
  const vague = countTerms(text, VAGUE[lang], lang);
  const absolutes = countTerms(text, ABSOLUTE[lang], lang);
  return { lang, words: words.length, sentences: sentences.length, avg: sentences.length ? Math.round(words.length / sentences.length) : words.length, limit, longSentences, repeated, fillers, vague, absolutes };
}

// Short, human labels for the findings, used by every module that shows diagnostics.
export function findings(d, L) {
  const out = [];
  if (d.longSentences.length) out.push({ k: 'long', sev: 'warn', label: L(`${d.longSentences.length} uzun cümle (>${d.limit} kelime)`, `${d.longSentences.length} long sentence(s) (>${d.limit} words)`), detail: d.longSentences.map((s) => `${s.n}: ${s.text.slice(0, 80)}${s.text.length > 80 ? '…' : ''}`) });
  if (d.repeated.length) out.push({ k: 'rep', sev: 'info', label: L('Tekrar eden kelimeler', 'Repeated words'), detail: d.repeated.map(([w, n]) => `${w} ×${n}`) });
  if (d.fillers.length) out.push({ k: 'fill', sev: 'info', label: L('Dolgu / güçlendirici sözcükler', 'Filler / intensifier words'), detail: d.fillers.map(([w, n]) => `${w} ×${n}`) });
  if (d.vague.length) out.push({ k: 'vague', sev: 'info', label: L('Muğlak sözcükler', 'Vague words'), detail: d.vague.map(([w, n]) => `${w} ×${n}`) });
  if (d.absolutes.length) out.push({ k: 'abs', sev: 'warn', label: L('Mutlak ifadeler (kanıt yükünü artırır)', 'Absolute terms (raise the burden of proof)'), detail: d.absolutes.map(([w, n]) => `${w} ×${n}`) });
  return out;
}
