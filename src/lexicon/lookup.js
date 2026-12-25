import { db } from '../core/db.js';
import { state } from '../core/state.js';
import { trLower } from '../core/turkish.js';
import { languageSection, parseEntry } from './wikitext.js';
import { L2 } from './langcodes.js';

// Live dictionary lookups with attribution, cached on-device for offline study.
// Sources:
//  • Wiktionary (en.wiktionary.org) — CC BY-SA 4.0. Definitions, etymology templates, IPA, audio, relations.
//  • TDK Güncel Türkçe Sözlük (sozluk.gov.tr) — Turkish definitions, examples, origin language ("lisan").
// If a source cannot be reached (offline, blocked, CORS), the entry says so instead of guessing.

const CACHE_DAYS = 120;
const key = (word, lang) => `${lang}:${lang === 'tr' ? trLower(word) : word.toLowerCase()}`.trim();

async function fetchJSON(url, timeoutMs = 12000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { signal: ctl.signal, headers: { accept: 'application/json' } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}

export async function wiktionary(word) {
  const title = encodeURIComponent(word.trim().replace(/ /g, '_'));
  const url = `https://en.wiktionary.org/w/api.php?action=parse&page=${title}&prop=wikitext&format=json&formatversion=2&redirects=1&origin=*`;
  const j = await fetchJSON(url);
  if (j.error) return { missing: true };
  return { title: j.parse?.title || word, wikitext: j.parse?.wikitext || '' };
}

// Browse a Wiktionary category (e.g. "French nouns") page by page — the open-ended word source of
// the language academies. Only real Wiktionary entries are returned; nothing is generated.
export async function wiktCategory(category, cont = '', limit = 60) {
  const url = `https://en.wiktionary.org/w/api.php?action=query&list=categorymembers&cmtitle=${encodeURIComponent('Category:' + category)}&cmlimit=${limit}&cmnamespace=0&cmtype=page&format=json&formatversion=2&origin=*${cont ? '&cmcontinue=' + encodeURIComponent(cont) : ''}`;
  const j = await fetchJSON(url);
  return { words: (j.query?.categorymembers || []).map((m) => m.title), next: j.continue?.cmcontinue || '' };
}

export async function wiktionaryDefinitions(word) {
  // Clean HTML definitions from the Wikimedia REST API (keyed by language code).
  try {
    return await fetchJSON(`https://en.wiktionary.org/api/rest_v1/page/definition/${encodeURIComponent(word.trim().replace(/ /g, '_'))}`);
  } catch { return null; }
}

export async function tdk(word) {
  const j = await fetchJSON(`https://sozluk.gov.tr/gts?ara=${encodeURIComponent(word.trim())}`);
  if (!Array.isArray(j)) return { missing: true };
  return {
    entries: j.map((e) => ({
      madde: e.madde, lisan: e.lisan || '', telaffuz: e.telaffuz || '', cogul: e.cogul_mu === '1', ozel: e.ozel_mi === '1',
      birlesikler: (e.birlesikler || '').split(',').map((s) => s.trim()).filter(Boolean),
      anlamlar: (e.anlamlarListe || []).map((a) => ({
        anlam: a.anlam, fiil: a.fiil === '1',
        ozellik: (a.ozelliklerListe || []).map((o) => o.tam_adi).filter(Boolean),
        ornekler: (a.orneklerListe || []).map((o) => ({ ornek: o.ornek, yazar: (o.yazar && o.yazar[0] && o.yazar[0].tam_adi) || '' })),
      })),
      atasozu: (e.atasozu || []).map((a) => a.madde),
    })),
  };
}

const htmlToText = (h) => String(h || '').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();

export async function lookup(word, lang = 'en', { force = false } = {}) {
  word = (word || '').trim();
  if (!word) return null;
  const k = key(word, lang);
  const cached = await db.get('lex', k);
  if (!force && cached && (Date.now() - new Date(cached.fetchedAt).getTime()) / 86400000 < CACHE_DAYS) return { ...cached, fromCache: true };
  // Offline: an older cached copy is better than nothing; it is labelled with its date.
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return cached ? { ...cached, fromCache: true, stale: true } : { key: k, word, lang, found: false, offline: true, errors: [{ src: 'all', kind: 'network', msg: 'offline' }], sources: [] };
  const res = { key: k, word, lang, fetchedAt: new Date().toISOString(), sources: [], errors: [], wikt: null, tdk: null, restDefs: null };

  const jobs = [
    wiktionary(word).then((w) => {
      if (w.missing) { res.errors.push({ src: 'wiktionary', kind: 'missing' }); return; }
      const sec = languageSection(w.wikitext, L2[lang] || 'English');
      if (!sec) { res.errors.push({ src: 'wiktionary', kind: 'no-section' }); return; }
      res.wikt = { title: w.title, ...parseEntry(sec) };
      res.sources.push({ id: 'wiktionary', name: 'Wiktionary', url: `https://en.wiktionary.org/wiki/${encodeURIComponent(w.title.replace(/ /g, '_'))}#${L2[lang]}`, licence: 'CC BY-SA 4.0' });
    }).catch((e) => res.errors.push({ src: 'wiktionary', kind: 'network', msg: String(e.message || e) })),
    wiktionaryDefinitions(word).then((d) => {
      const arr = d && d[lang];
      if (arr && arr.length) res.restDefs = arr.map((p) => ({ pos: p.partOfSpeech, senses: (p.definitions || []).map((x) => ({ def: htmlToText(x.definition), examples: (x.examples || []).map((e) => ({ text: htmlToText(e) })) })).filter((x) => x.def) }));
    }).catch(() => {}),
  ];
  if (lang === 'tr' && state.settings.tdkEnabled) {
    jobs.push(tdk(word).then((t) => {
      if (t.missing) { res.errors.push({ src: 'tdk', kind: 'missing' }); return; }
      res.tdk = t;
      res.sources.push({ id: 'tdk', name: 'TDK Güncel Türkçe Sözlük', url: `https://sozluk.gov.tr/`, licence: '© Türk Dil Kurumu' });
    }).catch((e) => res.errors.push({ src: 'tdk', kind: 'network', msg: String(e.message || e) })));
  }
  await Promise.all(jobs);
  res.found = !!(res.wikt || res.tdk || res.restDefs);
  // “Not found” (the source answered: no such entry) and “could not reach the source” are different results.
  res.networkFail = !res.found && res.errors.length > 0 && res.errors.every((e) => e.kind === 'network');
  // Only cache successful lookups so a network failure can be retried.
  if (res.found) await db.put('lex', res);
  else if (res.networkFail && cached) return { ...cached, fromCache: true, stale: true };
  return res;
}

// Normalised view used by the UI and by exercise generators.
export function summarize(entry) {
  if (!entry) return null;
  const out = { word: entry.word, lang: entry.lang, defs: [], examples: [], ipa: [], audio: [], etymology: null, origins: [], synonyms: [], antonyms: [], related: [], derived: [], ota: [], tdkOrigin: '' };
  if (entry.tdk) {
    entry.tdk.entries.forEach((e) => {
      if (e.lisan) out.tdkOrigin = e.lisan;
      e.anlamlar.forEach((a) => {
        out.defs.push({ pos: a.ozellik.join(', '), def: a.anlam, src: 'tdk' });
        a.ornekler.forEach((o) => out.examples.push({ text: o.ornek, author: o.yazar, src: 'tdk' }));
      });
    });
  }
  const w = entry.wikt;
  const wikiSenses = entry.restDefs || (w ? w.senses : []);
  wikiSenses.forEach((p) => p.senses.forEach((s) => {
    out.defs.push({ pos: p.pos, def: s.def, src: 'wiktionary' });
    (s.examples || []).slice(0, 2).forEach((e) => out.examples.push({ text: e.text, translation: e.translation, src: 'wiktionary' }));
  }));
  if (w) {
    out.ipa = w.pronunciation.ipa; out.audio = w.pronunciation.audio;
    out.etymology = w.etymologies[0] || null;
    out.origins = (w.etymologies[0]?.steps || []).map((s) => s.lang).filter(Boolean);
    out.synonyms = [...new Set([...(w.rel.synonyms || []), ...w.senses.flatMap((p) => p.senses.flatMap((s) => s.syn || []))])];
    out.antonyms = [...new Set([...(w.rel.antonyms || []), ...w.senses.flatMap((p) => p.senses.flatMap((s) => s.ant || []))])];
    out.gender = w.gender || ''; out.plural = w.plural || '';
    out.related = w.rel.related || []; out.derived = w.rel.derived || []; out.ota = w.ota || [];
  }
  return out;
}

export const audioUrl = (file) => `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file.replace(/ /g, '_'))}`;
