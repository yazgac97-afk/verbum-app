// Turkish-aware case folding and search normalisation.
// JavaScript's default toLowerCase maps "I" → "i" and "İ" → "i̇" (with a combining dot),
// which is wrong for Turkish. These helpers handle the dotted/dotless i pairs explicitly.

export function trLower(s) {
  return String(s ?? '')
    .replace(/İ/g, 'i')
    .replace(/I/g, 'ı')
    .toLowerCase()
    .normalize('NFC');
}

export function trUpper(s) {
  return String(s ?? '')
    .replace(/i/g, 'İ')
    .replace(/ı/g, 'I')
    .toUpperCase()
    .normalize('NFC');
}

// Language-aware lower-casing: Turkish rules for 'tr', standard rules otherwise.
export function lower(s, lang) {
  return lang === 'tr' ? trLower(s) : String(s ?? '').toLowerCase().normalize('NFC');
}

// Accent-insensitive key used for fuzzy matching ("ozguven" finds "özgüven").
// Keeps the original word for display; only the key is folded.
const FOLD = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u', é: 'e', è: 'e', ê: 'e', à: 'a', ô: 'o', œ: 'oe', æ: 'ae' };
export function foldKey(s) {
  return trLower(s)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, (m) => '')
    .replace(/[çğıöşüâîûéèêàôœæ]/g, (c) => FOLD[c] || c)
    .replace(/[^\p{L}\p{N}\s'-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Tokeniser for BM25 search over uploaded books (Turkish + English + French text).
const STOP = new Set(('the a an and or of to in on for with is are was were be been it that this as at by from but not you your they them he she his her we our i me my ' +
  've ile bir bu şu o da de ki mi mı mu mü için gibi daha çok en ama fakat ya veya ne her olan olarak sonra kadar diye').split(' '));
export function tokenize(s) {
  return foldKey(s).split(/[\s'-]+/).filter((w) => w.length > 1 && !STOP.has(w));
}

export function sameWord(a, b, lang) {
  return lower(a, lang).trim() === lower(b, lang).trim();
}
