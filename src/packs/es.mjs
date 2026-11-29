// Academia Española content pack (Verbum editorial, v1). Assembled from parts/ at build time.
import vocab from './parts/es-vocab.mjs';
import grammar from './parts/es-grammar.mjs';
import * as s from './parts/es-skills.mjs';
const lemma = (f) => f.replace(/^(el |la |los |las )/, '');
export default {
  lang: 'es', version: '1.0.0', source: 'Verbum editoryal içerik (Türkçe açıklamalar Verbum için yazıldı; kelimeler Wiktionary ile doğrulanabilir)',
  vocab: vocab.map(([f, g, pl, pos, ipa, tr, ex, exTr, lvl, tags]) => ({ f, l: lemma(f), g, pl, pos, ipa, tr, ex, exTr, lvl, tags: tags.split(',') })),
  grammar, pron: s.pron, dialogues: s.dialogues, sentences: s.sentences, translate: s.translate, reading: s.reading,
  idioms: s.idioms.map(([x, tr, lit, ex, exTr, reg]) => ({ x, tr, lit, ex, exTr, reg })),
  pro: s.pro.map(([x, tr, cat, ex]) => ({ x, tr, cat, ex })), culture: s.culture, placement: s.placement, rhetoric: s.rhetoric,
};
