// Wiktionary wikitext parsing — pure functions (unit-tested in test/lexicon.test.mjs).
// Wiktionary content is CC BY-SA 4.0; Verbum always shows attribution + a link to the entry.

// Find top-level {{templates}} in a string, returning {start, end, name, pos[], named{}}.
export function parseTemplates(s) {
  const out = [];
  let i = 0;
  while (i < s.length) {
    const st = s.indexOf('{{', i);
    if (st < 0) break;
    let depth = 0, j = st;
    for (; j < s.length - 1; j++) {
      if (s[j] === '{' && s[j + 1] === '{') { depth++; j++; continue; }
      if (s[j] === '}' && s[j + 1] === '}') { depth--; j++; if (depth === 0) break; }
    }
    if (depth !== 0) break;
    const inner = s.slice(st + 2, j - 1);
    out.push({ start: st, end: j + 1, ...splitParams(inner) });
    i = j + 1;
  }
  return out;
}

function splitParams(inner) {
  const parts = [];
  let depthT = 0, depthL = 0, cur = '';
  for (let k = 0; k < inner.length; k++) {
    const c = inner[k], n = inner[k + 1];
    if (c === '{' && n === '{') { depthT++; cur += '{{'; k++; continue; }
    if (c === '}' && n === '}') { depthT--; cur += '}}'; k++; continue; }
    if (c === '[' && n === '[') { depthL++; cur += '[['; k++; continue; }
    if (c === ']' && n === ']') { depthL--; cur += ']]'; k++; continue; }
    if (c === '|' && depthT === 0 && depthL === 0) { parts.push(cur); cur = ''; continue; }
    cur += c;
  }
  parts.push(cur);
  const name = (parts.shift() || '').trim();
  const pos = [], named = {};
  for (const p of parts) {
    const m = p.match(/^\s*([a-zA-Z0-9_-]+)\s*=([\s\S]*)$/);
    if (m && !/^\d+$/.test(m[1])) named[m[1]] = m[2].trim();
    else if (m && /^\d+$/.test(m[1])) pos[Number(m[1]) - 1] = m[2].trim();
    else pos.push(p.trim());
  }
  return { name, pos, named };
}

// Plain text from a wikitext fragment (links → text, known templates → readable text).
export function toPlain(s) {
  if (!s) return '';
  let t = s;
  // Templates, processed innermost-first via repeated passes.
  for (let pass = 0; pass < 4 && t.includes('{{'); pass++) {
    const tpls = parseTemplates(t);
    if (!tpls.length) break;
    let res = '', last = 0;
    for (const tp of tpls) {
      res += t.slice(last, tp.start) + templateText(tp);
      last = tp.end;
    }
    t = res + t.slice(last);
  }
  t = t.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1');
  t = t.replace(/'''?/g, '').replace(/<ref[\s\S]*?(<\/ref>|\/>)/g, '').replace(/<[^>]+>/g, '');
  return t.replace(/\s+/g, ' ').trim();
}

const LABEL_SKIP = new Set(['_', 'and', 'or', 'with', 'of']);
function templateText(tp) {
  const { name, pos, named } = tp;
  const n = name.toLowerCase();
  if (['l', 'm', 'll', 'l-self', 'm-self', 'mention', 'link'].includes(n)) return named.alt || pos[2] || pos[1] || '';
  if (['lb', 'lbl', 'label', 'term-label', 'tlb'].includes(n)) return '(' + pos.slice(1).filter((x) => x && !LABEL_SKIP.has(x)).join(', ') + ')';
  if (['gloss', 'gl'].includes(n)) return '(' + (pos[0] || '') + ')';
  if (['w', 'pedia', 'vern', 'taxlink', 'q', 'qualifier', 'i', 'qual', 'sense', 's'].includes(n)) return ['q', 'qualifier', 'i', 'qual', 'sense', 's'].includes(n) ? '(' + pos.join(', ') + ')' : (pos[1] || pos[0] || '');
  if (['ux', 'uxi', 'usex', 'quote', 'ja-usex'].includes(n)) return pos[1] || '';
  if (['non-gloss definition', 'n-g', 'ngd', 'non-gloss'].includes(n)) return pos[0] || '';
  if (['inh', 'der', 'bor', 'lbor', 'slbor', 'cal', 'calque', 'sl', 'psm', 'inh+', 'der+', 'bor+', 'uder', 'ubor', 'inherited', 'derived', 'borrowed', 'learned borrowing', 'lbor+', 'obor', 'translit'].includes(n)) return named.alt || pos[3] || pos[2] || '';
  if (['cog', 'cognate', 'noncog', 'ncog'].includes(n)) return pos[1] || '';
  if (['affix', 'af', 'prefix', 'pre', 'suffix', 'suf', 'compound', 'com', 'confix', 'con', 'blend'].includes(n)) return pos.slice(1).filter(Boolean).join(' + ');
  if (n === 'etydate') return '';
  if (/^(en|tr|fr)-(noun|verb|adj|adv)$/.test(n)) return '';
  return '';
}

// Split page wikitext into language sections (L2 "==Lang==").
export function languageSection(wikitext, l2) {
  const re = new RegExp(`^==\\s*${l2.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*==\\s*$`, 'm');
  const m = re.exec(wikitext);
  if (!m) return null;
  const rest = wikitext.slice(m.index + m[0].length);
  const next = rest.search(/^==[^=].*==\s*$/m);
  return next >= 0 ? rest.slice(0, next) : rest;
}

// Split a language section into headed subsections at any level ≥3.
export function subsections(sec) {
  const out = [];
  const re = /^(={3,6})\s*([^=]+?)\s*\1\s*$/gm;
  let m, prev = null;
  while ((m = re.exec(sec))) {
    if (prev) prev.body = sec.slice(prev.bodyStart, m.index);
    prev = { level: m[1].length, title: m[2].trim(), bodyStart: m.index + m[0].length };
    out.push(prev);
  }
  if (prev) prev.body = sec.slice(prev.bodyStart);
  return out;
}

const POS = ['Noun', 'Verb', 'Adjective', 'Adverb', 'Pronoun', 'Preposition', 'Conjunction', 'Interjection', 'Phrase', 'Proverb', 'Idiom', 'Prepositional phrase', 'Particle', 'Determiner', 'Numeral', 'Postposition', 'Suffix', 'Prefix', 'Proper noun', 'Participle', 'Contraction'];
const REL = { 'Synonyms': 'synonyms', 'Antonyms': 'antonyms', 'Derived terms': 'derived', 'Related terms': 'related', 'Descendants': 'descendants', 'See also': 'seeAlso', 'Hypernyms': 'hypernyms', 'Hyponyms': 'hyponyms', 'Coordinate terms': 'coordinate' };

// Etymology link templates → structured chain steps.
const REL_KIND = {
  inh: 'inherited', 'inh+': 'inherited', inherited: 'inherited',
  der: 'derived', 'der+': 'derived', derived: 'derived', uder: 'derived',
  bor: 'borrowed', 'bor+': 'borrowed', borrowed: 'borrowed', ubor: 'borrowed', obor: 'borrowed',
  lbor: 'learned', 'lbor+': 'learned', 'learned borrowing': 'learned', slbor: 'semi-learned',
  cal: 'calque', calque: 'calque', sl: 'semantic loan', psm: 'phono-semantic',
};

export function parseEtymology(text) {
  const steps = [], cognates = [], parts = [], dates = [];
  for (const tp of parseTemplates(text)) {
    const n = tp.name.toLowerCase();
    if (REL_KIND[n]) {
      steps.push({ rel: REL_KIND[n], lang: tp.pos[1], form: tp.pos[2] || '', alt: tp.pos[3] || '', gloss: tp.named.t || tp.named.gloss || tp.pos[4] || '', translit: tp.named.tr || '' });
    } else if (['cog', 'cognate', 'noncog', 'ncog'].includes(n)) {
      cognates.push({ lang: tp.pos[0], form: tp.pos[1] || '', gloss: tp.named.t || tp.pos[3] || '' });
    } else if (['affix', 'af', 'prefix', 'pre', 'suffix', 'suf', 'compound', 'com', 'confix', 'con', 'surf', 'blend'].includes(n)) {
      const lang = tp.pos[0];
      const terms = tp.pos.slice(1).filter(Boolean);
      terms.forEach((t, k) => parts.push({ lang, form: t, gloss: tp.named['t' + (k + 1)] || tp.named['gloss' + (k + 1)] || '', type: n.startsWith('pre') && k === 0 ? 'prefix' : n.startsWith('suf') && k === terms.length - 1 ? 'suffix' : 'part' }));
    } else if (n === 'etydate') {
      dates.push(tp.pos.filter(Boolean).join(' '));
    }
  }
  // "{{m|...}} + {{m|...}}" pairs: also capture the first member that precedes a "+".
  const plusPairs = [...text.matchAll(/(\{\{m\|[^{}]+\}\})\s*\+\s*(\{\{m\|[^{}]+\}\})/g)];
  if (plusPairs.length) {
    for (const pm of plusPairs) for (const raw of [pm[1], pm[2]]) {
      const tp = parseTemplates(raw)[0];
      parts.push({ lang: tp.pos[0], form: tp.pos[1] || '', gloss: tp.named.t || tp.pos[3] || '', type: 'part' });
    }
  }
  return { text: toPlain(text), steps, cognates, parts: dedupeParts(parts), dates };
}
function dedupeParts(parts) {
  const seen = new Set();
  return parts.filter((p) => { const k = p.lang + '|' + p.form; if (seen.has(k)) return false; seen.add(k); return true; });
}

function listItems(body) {
  const items = [];
  for (const line of body.split('\n')) {
    if (!/^\*/.test(line)) continue;
    for (const tp of parseTemplates(line)) {
      const n = tp.name.toLowerCase();
      if (['l', 'll', 'link'].includes(n) && tp.pos[1]) items.push(tp.pos[1]);
      if (['col', 'col2', 'col3', 'col4', 'col5', 'der2', 'der3', 'der4', 'rel2', 'rel3', 'rel4', 'col-auto', 'der-top'].includes(n)) tp.pos.slice(1).forEach((x) => x && items.push(toPlain(x)));
    }
    if (!/\{\{/.test(line)) [...line.matchAll(/\[\[([^\]|#]+)/g)].forEach((m) => items.push(m[1]));
  }
  // Also handle {{col|en|a|b}} templates not starting with "*"
  for (const tp of parseTemplates(body)) {
    if (/^(col\d?|der\d|rel\d|col-auto)$/.test(tp.name) && !body.split('\n').some((l) => l.startsWith('*') && l.includes(tp.name))) tp.pos.slice(1).forEach((x) => x && items.push(toPlain(x)));
  }
  return [...new Set(items.map((x) => x.trim()).filter((x) => x && !/^Thesaurus:/.test(x)))].slice(0, 40);
}

function definitions(body) {
  const senses = [];
  for (const line of body.split('\n')) {
    if (/^#\s/.test(line) || /^#[^:*#]/.test(line)) {
      const tpls = parseTemplates(line);
      const syn = [], ant = [];
      tpls.forEach((tp) => {
        if (['syn', 'synonyms', 'syn-lite'].includes(tp.name)) syn.push(...tp.pos.slice(1).filter(Boolean).map(toPlain));
        if (['ant', 'antonyms'].includes(tp.name)) ant.push(...tp.pos.slice(1).filter(Boolean).map(toPlain));
      });
      const def = toPlain(line.replace(/^#+\s*/, ''));
      if (def) senses.push({ def, examples: [], syn, ant });
    } else if (/^#:/.test(line) && senses.length) {
      const tpls = parseTemplates(line);
      const s = senses.at(-1);
      let handled = false;
      tpls.forEach((tp) => {
        if (['syn', 'synonyms'].includes(tp.name)) { s.syn.push(...tp.pos.slice(1).filter(Boolean).map(toPlain)); handled = true; }
        else if (['ant', 'antonyms'].includes(tp.name)) { s.ant.push(...tp.pos.slice(1).filter(Boolean).map(toPlain)); handled = true; }
        else if (['ux', 'uxi', 'usex'].includes(tp.name)) { s.examples.push({ text: toPlain(tp.pos[1] || ''), translation: toPlain(tp.named.t || tp.named.translation || tp.pos[2] || '') }); handled = true; }
      });
      if (!handled) { const ex = toPlain(line.replace(/^#:+\s*/, '')); if (ex) s.examples.push({ text: ex }); }
    }
  }
  return senses;
}

// Parse a full language section into a structured entry.
export function parseEntry(sec) {
  const subs = subsections(sec);
  const entry = { etymologies: [], pronunciation: { ipa: [], audio: [], hyphenation: '' }, senses: [], rel: {}, ota: [] };
  let curEty = null;
  for (const s of subs) {
    const title = s.title.replace(/\s+\d+$/, '');
    if (title === 'Etymology') {
      curEty = { ...parseEtymology(s.body.split(/^={3,}/m)[0]), raw: s.body.trim().split('\n').filter((l) => !/^\{\{(wp|wikipedia|was wotd)/.test(l)).join('\n') };
      entry.etymologies.push(curEty);
    } else if (title === 'Pronunciation') {
      for (const tp of parseTemplates(s.body)) {
        if (tp.name === 'IPA') entry.pronunciation.ipa.push(...tp.pos.slice(1).filter((x) => x && /[\/\[]/.test(x)).map((x) => ({ ipa: x, accent: tp.named.a || '' })));
        if (tp.name === 'audio' && tp.pos[1]) entry.pronunciation.audio.push({ file: tp.pos[1], label: tp.named.a || tp.pos[2] || '' });
        if (['hyphenation', 'hyph'].includes(tp.name)) entry.pronunciation.hyphenation = tp.pos.slice(1).filter(Boolean).join('‧');
      }
    } else if (POS.includes(title)) {
      const head = parseTemplates(s.body.split('\n').find((l) => l.startsWith('{{')) || '')[0];
      if (head) Object.entries(head.named).forEach(([k, v]) => { if (/^ota\d*$/.test(k) && v) entry.ota.push(v); });
      // Romance noun heads ({{fr-noun|m}}, {{it-noun|f|e}}, {{es-noun|m|libros}}): gender + explicit plural.
      if (head && /^(fr|it|es)-(noun|proper noun)$/.test(head.name) && !entry.gender) {
        const g = head.pos.find((x) => /^(m|f|mf|m-p|f-p|mfbysense|m or f)$/.test(x || ''));
        if (g) entry.gender = g.replace('-p', '').replace('mfbysense', 'mf').replace('m or f', 'mf');
        const pl = head.named.pl || head.pos.slice(1).find((x) => x && /^[\p{L}' -]+$/u.test(x) && !/^(m|f|mf|s|e|i|\+|-|~|#)$/.test(x));
        if (pl) entry.plural = pl;
      }
      const senses = definitions(s.body);
      entry.senses.push({ pos: title, senses });
    } else if (REL[title]) {
      const arr = listItems(s.body);
      if (arr.length) entry.rel[REL[title]] = [...new Set([...(entry.rel[REL[title]] || []), ...arr])];
    }
  }
  // Ottoman Turkish spellings mentioned in etymology ({{inh|tr|ota|كتاب}}).
  entry.etymologies.forEach((e) => e.steps.forEach((st) => { if (st.lang === 'ota' && st.form) entry.ota.push(st.form); }));
  entry.ota = [...new Set(entry.ota)];
  return entry;
}
