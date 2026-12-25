// Critical-change detection (rule-based, on device, no AI). A rewrite may change style freely but must not
// quietly change: numbers, names, dates/time, negation, the subject (who does it), conditions, or how certain
// / committed the statement is. facets() extracts those markers; compareFacets() lists what was lost or
// added. Heuristic by design: it flags for a human to check, it never auto-corrects.
import { L } from './state.js';

// Locale-neutral lower case (so English “I”/“Will” stay i/will), with Turkish dotted İ folded to i.
const lc = (s) => String(s || '').toLowerCase().replace(/i\u0307/g, 'i');
const words = (s) => [...String(s || '').matchAll(/[\p{L}\p{N}’'.,-]+/gu)].map((m) => Object.assign(new String(m[0]), { at: m.index }));
const startOfSentence = (text, at) => /(^|[.!?:;\n]|["“«(])\s*$/.test(String(text).slice(Math.max(0, at - 4), at)) || at === 0;

const TIME = new Set(['bugün', 'yarın', 'dün', 'şimdi', 'hemen', 'bu', 'akşam', 'sabah', 'öğlen', 'haftaya', 'hafta', 'gün', 'saat', 'ay', 'yıl', 'today', 'tomorrow', 'yesterday', 'now', 'tonight', 'immediately', 'asap', 'week', 'eod', 'aujourd’hui', "aujourd'hui", 'demain', 'hier', 'oggi', 'domani', 'ieri', 'hoy', 'mañana', 'ayer',
  'ocak', 'şubat', 'mart', 'nisan', 'mayıs', 'haziran', 'temmuz', 'ağustos', 'eylül', 'ekim', 'kasım', 'aralık', 'pazartesi', 'salı', 'çarşamba', 'perşembe', 'cuma', 'cumartesi', 'pazar',
  'january', 'february', 'march', 'april', 'may?', 'june', 'july', 'august', 'september', 'october', 'november', 'december', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']);
const TIME_RE = /^(bugün|yarın|dün|şimdi|today|tomorrow|yesterday|tonight|now)/;
const NEG_WORDS = new Set(['değil', 'yok', 'hiç', 'hiçbir', 'asla', 'hayır', 'not', "n't", 'never', 'no', 'none', 'nobody', 'nothing', 'cannot', "can't", 'unable', 'neither', 'nor', 'pas', 'jamais', 'rien', 'aucun', 'aucune', 'non', 'mai', 'nessun', 'nessuno', 'niente', 'nunca', 'nada', 'ningún', 'ninguna', 'tampoco']);
const NEG_TR = /(m[ıiuü]yor|m[ae]z(?!a)|m[ae]d[ıiuü]|m[ae]m[ıiuü]ş|m[ae]y[ae]c[ae][kğ]|m[ae]s[ıi]n|m[ae]y[ıiuü]z|m[ae]m)/;
const COND_WORDS = new Set(['eğer', 'şayet', 'ise', 'takdirde', 'durumunda', 'koşuluyla', 'şartıyla', 'sürece', 'if', 'unless', 'provided', 'providing', 'otherwise', 'si', "s'il", 'se', 'qualora', 'purché', 'siempre']);
const COND_TR = /([ıiuü]rs[ae]|[ae]rs[ae]|ys[ae]|ds[ae]|cs[ae]|ks[ae]m?)$/;
const MOD_EN = { can: 'potential', could: 'potential', may: 'potential', might: 'potential', possibly: 'potential', perhaps: 'potential', maybe: 'potential', will: 'commit', 'we’ll': 'commit', "we'll": 'commit', shall: 'commit', must: 'obligation', should: 'obligation', definitely: 'certain', certainly: 'certain', guarantee: 'certain', guaranteed: 'certain', firm: 'certain', confirmed: 'certain', indicative: 'potential', probably: 'potential', likely: 'potential', kesin: 'certain', kesinlikle: 'certain', mutlaka: 'certain', belki: 'potential', muhtemelen: 'potential', olası: 'potential', gerek: 'obligation', lazım: 'obligation', garanti: 'certain' };
const PRON = { ben: '1sg', sen: '2sg', biz: '1pl', siz: '2pl', onlar: '3pl', i: '1sg', we: '1pl', you: '2', they: '3pl', he: '3sg', she: '3sg', je: '1sg', nous: '1pl', vous: '2pl', ils: '3pl', elles: '3pl', io: '1sg', noi: '1pl', voi: '2pl', loro: '3pl', yo: '1sg', nosotros: '1pl', vosotros: '2pl', ustedes: '2pl', ellos: '3pl' };
const PERS_TR = /(?:yor|[ıiuü]r|[ae]r|d[ıiuü]|t[ıiuü]|m[ıiuü]ş|[ae]c[ae][kğ]|[ae]bil[ıi]r|m[ae]l[ıi]|m[ae]z)(um|ım|im|üm|uz|ız|iz|üz|sun|sın|sin|sün|sunuz|sınız|siniz|sünüz)$/;
const PERS_TAG = { um: '1sg', ım: '1sg', im: '1sg', üm: '1sg', uz: '1pl', ız: '1pl', iz: '1pl', üz: '1pl', sun: '2sg', sın: '2sg', sin: '2sg', sün: '2sg', sunuz: '2pl', sınız: '2pl', siniz: '2pl', sünüz: '2pl' };

/** Markers in a text, by class. Each value is a sorted list (multiset as repeated entries). */
export function facets(text) {
  const out = { num: [], time: [], neg: [], mod: [], cond: [], subj: [], name: [] };
  const ws = words(text);
  // Numbers: separators ignored (5,000 = 5.000 = 5000); percentages and currencies stay with the number.
  for (const m of String(text || '').matchAll(/\d[\d.,\s]*\d|\d/g)) out.num.push(m[0].replace(/[.,\s]/g, ''));
  ws.forEach((w0, i) => {
    w0 = String(w0); const at = ws[i].at;
    const w = lc(w0).replace(/[.,]+$/, '').replace(/^[’']|[’']$/g, '');
    if (!w) return;
    const stem = w.replace(/[’'](?:[a-zçğıöşü]+)$/, ''); // Turkish apostrophe suffix: "Cuma'ya" → "cuma"
    if ((TIME.has(stem) && !['bu', 'gün', 'ay', 'yıl', 'hafta', 'saat'].includes(stem)) || TIME_RE.test(w)) out.time.push(stem.replace(/(da|de|ta|te|ya|ye|a|e|ki|den|dan)$/, '') || stem);
    if (w === 'şu' && lc(String(ws[i + 1] || '')) === 'an') out.time.push('şu an');
    if (NEG_WORDS.has(w) || /n['’]t$/.test(w)) out.neg.push(w);
    else if (/^[a-zçğıöşü]{4,}$/.test(w) && NEG_TR.test(w.slice(2))) out.neg.push('-me-');
    if (COND_WORDS.has(w) || (/^[a-zçğıöşü]{4,}$/.test(w) && COND_TR.test(w))) out.cond.push(COND_WORDS.has(w) ? w : '-se');
    if (MOD_EN[w]) out.mod.push(MOD_EN[w]);
    else if (/^[a-zçğıöşü]{5,}$/.test(w)) {
      if (/[ae]bil/.test(w.slice(2))) out.mod.push('potential');
      else if (/[ae]m[ae]/.test(w.slice(2)) && /m[ıiuü]yor|m[ae]z/.test(w)) out.mod.push('potential');
      if (/[ae]c[ae][kğ]/.test(w.slice(2))) out.mod.push('commit');
      if (/m[ae]l[ıi]/.test(w.slice(2))) out.mod.push('obligation');
    }
    if (PRON[w]) out.subj.push(PRON[w]);
    else { const m = /^[a-zçğıöşü]{5,}$/.test(w) && w.match(PERS_TR); if (m) out.subj.push(PERS_TAG[m[1]]); }
    // Names: a capitalised word that is not the first word of a sentence.
    if (!startOfSentence(text, at) && /^\p{Lu}\p{Ll}+/u.test(w0) && !/^(I|İ)$/.test(w0)) out.name.push(w0.replace(/[’'].*$/, '').replace(/[.,]+$/, ''));
  });
  for (const k in out) out[k].sort();
  return out;
}
export const FACET_LABEL = () => ({ num: L('Sayı', 'Number'), time: L('Tarih / zaman', 'Date / time'), neg: L('Olumsuzluk', 'Negation'), mod: L('Kesinlik / kip', 'Certainty / modality'), cond: L('Koşul', 'Condition'), subj: L('Özne / kişi', 'Subject / person'), name: L('Ad', 'Name') });
const MOD_NAME = () => ({ potential: L('olasılık (‑ebilir, can)', 'possibility (can, may)'), commit: L('taahhüt (‑ecek, will)', 'commitment (will)'), obligation: L('zorunluluk (‑meli, must)', 'obligation (must)'), certain: L('kesinlik', 'certainty') });
const minus = (a, b) => { const r = [...a]; for (const x of b) { const i = r.indexOf(x); if (i >= 0) r.splice(i, 1); } return r; };

/** What changed between two texts in the critical classes: [{cls, label, lost:[], added:[], note}] */
export function compareFacets(a, b) {
  const A = facets(a), B = facets(b), lab = FACET_LABEL(), mn = MOD_NAME(), out = [];
  for (const k of Object.keys(A)) {
    const lost = minus(A[k], B[k]), added = minus(B[k], A[k]);
    if (!lost.length && !added.length) continue;
    const show = (xs) => (k === 'mod' ? xs.map((x) => mn[x] || x) : xs);
    let note = '';
    if (k === 'mod' && lost.includes('potential') && (added.includes('commit') || added.includes('certain'))) note = L('Olasılık bir taahhüde dönüşmüş.', 'A possibility became a commitment.');
    else if (k === 'time' && lost.length && !added.length) note = L('Zaman sınırı kalkmış; ifade süresiz hâle gelebilir.', 'The time limit is gone; the statement may now read as indefinite.');
    else if (k === 'neg') note = lost.length > added.length ? L('Bir olumsuzluk kaybolmuş olabilir.', 'A negation may have been lost.') : L('Yeni bir olumsuzluk eklenmiş olabilir.', 'A negation may have been added.');
    else if (k === 'num') note = L('Rakamlar birebir korunmalı.', 'Figures must be kept exactly.');
    out.push({ cls: k, label: lab[k], lost: show(lost), added: show(added), note });
  }
  return out;
}
