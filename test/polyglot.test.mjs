import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const { window } = new JSDOM('<!doctype html><html><body></body></html>');
globalThis.window = window; globalThis.document = window.document; globalThis.sessionStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const kit = await import('../src/academies/kit.js');
const { conjugate, VERBS, TENSES } = await import('../src/academies/conj.js');
const { recurring } = await import('../src/academies/profile.js');
const packs = {};
for (const n of ['fr', 'it', 'es', 'en', 'poly']) packs[n] = (await import(`../src/packs/${n}.mjs`)).default;

test('Answer checking: exact, accent-only and wrong are distinguished', () => {
  assert.equal(kit.check('Je suis allée', ['je suis allée'], 'fr').ok, true);
  const a = kit.check('je suis allee', ['je suis allée'], 'fr');
  assert.equal(a.ok, false); assert.equal(a.accentOnly, true);
  const b = kit.check('je vais', ['je suis allée'], 'fr');
  assert.equal(b.ok, false); assert.equal(b.accentOnly, false);
  assert.equal(kit.check('  ¿Qué  tal? ', ['qué tal'], 'es').ok, true, 'punctuation and spacing are ignored');
  assert.equal(kit.check("l’amico", ["l'amico"], 'it').ok, true, 'typographic apostrophes are normalised');
});

test('Dictation diff marks accents, wrong, missing and extra words', () => {
  const d = kit.diffWords('Je suis tres content aujourdhui', 'Je suis très content', 'fr');
  const kinds = d.tokens.map((t) => t.kind);
  assert.deepEqual(kinds, ['ok', 'ok', 'accent', 'ok', 'extra']);
  assert.equal(d.accents, 1);
  const m = kit.diffWords('Je content', 'Je suis content', 'fr');
  assert.ok(m.tokens.some((t) => t.kind === 'missing' && t.want === 'suis'));
});

test('Gap sentences parse to answer, category and distractors', () => {
  const g = kit.parseGap('Je vais {au|prep|à la;aux;en} marché.');
  assert.equal(g.answer, 'au'); assert.equal(g.cat, 'prep'); assert.deepEqual(g.distract, ['à la', 'aux', 'en']); assert.equal(g.full, 'Je vais au marché.');
});

test('Every gap sentence in every pack parses, and its answer is not among the distractors', () => {
  for (const [n, p] of Object.entries(packs)) for (const s of p.sentences || []) {
    const g = kit.parseGap(s.s); assert.ok(g, `${n}: ${s.s}`);
    assert.ok(!g.distract.includes(g.answer), `${n}: answer repeated in distractors: ${s.s}`);
    assert.ok(g.distract.length >= 2, `${n}: needs ≥2 distractors: ${s.s}`);
  }
});

test('Packs: schema, levels and non-empty sections (no placeholder academies)', () => {
  const LV = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
  for (const n of ['fr', 'it', 'es', 'en']) {
    const p = packs[n];
    for (const k of ['vocab', 'grammar', 'pron', 'dialogues', 'sentences', 'translate', 'reading', 'idioms', 'pro', 'culture', 'placement', 'rhetoric']) assert.ok(p[k].length > 0, `${n}.${k} empty`);
    for (const v of p.vocab) { assert.ok(v.f && v.tr && LV.includes(v.lvl), `${n} vocab ${v.f}`); if (v.pos === 'n' && n !== 'en') assert.ok(['m', 'f', 'mf'].includes(v.g), `${n} noun gender ${v.f}`); }
    for (const g of p.grammar) { assert.ok(g.body.length > 200 && g.ex.length && g.q.length, `${n} lesson ${g.id}`); for (const q of g.q) if (q.o) assert.ok(q.o.includes(q.a), `${n} ${g.id}: answer not in options: ${q.q}`); }
    for (const q of p.placement) assert.ok(q.o.includes(q.a) && LV.includes(q.lvl), `${n} placement ${q.q}`);
    for (const d of p.dialogues) for (const q of d.qs) assert.ok(q.o.includes(q.a), `${n} dialogue ${d.id}: ${q.q}`);
    for (const r of p.reading) for (const q of r.qs) assert.ok(q.o.includes(q.a), `${n} reading ${r.id}: ${q.q}`);
    for (const t of p.translate) assert.ok(t.ref.length >= 1, `${n} translate refs`);
    const ids = p.grammar.map((g) => g.id); assert.equal(new Set(ids).size, ids.length, `${n} duplicate lesson ids`);
    const lem = p.vocab.map((v) => v.f); assert.equal(new Set(lem).size, lem.length, `${n} duplicate vocab`);
  }
});

test('Quotations in culture sections name their work (no unattributed quotes)', () => {
  for (const n of ['fr', 'it', 'es', 'en']) for (const c of packs[n].culture) {
    if (/«[^»]+»/.test(c.body)) assert.match(c.body, /\((?:[^)]*[A-Z][^)]*)\)|Kaynaklı alıntı|ilk (?:dize|cümle)|açılışı/, `${n}/${c.id} quote without source`);
  }
});

test('Polyglot pack: comparison rows have all five languages; tables are rectangular', () => {
  const P = packs.poly;
  for (const c of P.concepts) assert.equal(c.length, 6, c[0]);
  for (const t of P.tables) for (const r of t.rows) assert.equal(r.length, t.cols.length, t.id);
  for (const f of P.falseFriends) assert.equal(f.length, 6, f[0]);
});

test('Spanish IPA follows the regional preference (seseo)', () => {
  assert.equal(kit.ipaFor('ˈθe.na', 'es', 'es-419'), 'ˈse.na');
  assert.equal(kit.ipaFor('ˈθe.na', 'es', 'es-ES'), 'ˈθe.na');
  assert.equal(kit.ipaFor('θ', 'fr', 'es-419'), 'θ');
});

test('Conjugation: every listed verb conjugates in every tense; irregulars are not regularised', () => {
  for (const lang of ['fr', 'it', 'es']) for (const [inf] of VERBS[lang]) {
    const c = conjugate(lang, inf); assert.ok(c, `${lang} ${inf}`);
    for (const [t] of TENSES[lang]) assert.ok(c.tenses[t], `${lang} ${inf} ${t}`);
  }
  assert.equal(conjugate('fr', 'aller').tenses.present[0], 'vais');
  assert.equal(conjugate('it', 'essere').tenses.passato_remoto[2], 'fu');
  assert.equal(conjugate('es', 'tener').tenses.preterito[0], 'tuve');
  assert.equal(conjugate('es', 'hablar').tenses.vos, 'hablás');
});

test('Mistake intelligence: one mistake is not a weakness; 3 on 2 days within 30 days is', () => {
  const d = (n) => new Date(Date.now() - n * 864e5).toISOString();
  assert.equal(recurring([{ cat: 'prep', at: d(0) }])[0].recurring, false);
  assert.equal(recurring([{ cat: 'prep', at: d(0) }, { cat: 'prep', at: d(0) }, { cat: 'prep', at: d(0) }])[0].recurring, false, 'same day only');
  assert.equal(recurring([{ cat: 'prep', at: d(0) }, { cat: 'prep', at: d(1) }, { cat: 'prep', at: d(3) }])[0].recurring, true);
  assert.equal(recurring([{ cat: 'prep', at: d(40) }, { cat: 'prep', at: d(41) }, { cat: 'prep', at: d(45) }]).length, 0, 'old mistakes age out');
});

test('Frequency packs: 12 000 words each with source and licence', () => {
  for (const l of ['fr', 'it', 'es', 'en']) {
    const j = JSON.parse(fs.readFileSync(new URL(`../src/packs/freq-${l}.json`, import.meta.url)));
    assert.equal(j.words.split('\n').length, 12000); assert.match(j.licence, /CC BY-SA/); assert.ok(j.source);
  }
});
