// v0.6 acceptance test 5 (text handling) and helpers: special characters, several valid answers,
// accent-only feedback, AI question validation, critical-change detection, change hunks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const { window } = new JSDOM('<!doctype html><html><body></body></html>');
globalThis.window = window; globalThis.document = window.document; globalThis.sessionStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const kit = await import('../src/academies/kit.js');
const { validQuestions, testSize } = await import('../src/modules/la-ai.js');
const { compareFacets } = await import('../src/core/invariants.js');
const { hunks, compose } = await import('../src/ui/studio.js');
const { checkReply } = await import('../src/modules/pro.js');
const { PRO_TASKS } = await import('../src/data/pro-tasks.js');
const { recallDelta, windows } = await import('../src/modules/report.js');
const { md } = await import('../src/core/util.js');

test('Special characters: curly apostrophes, several valid answers, œ / ñ / ı as accent-only', () => {
  assert.equal(kit.check('Il faut que nous soyons à l’heure', "Il faut que nous soyons à l'heure", 'fr').ok, true);
  assert.equal(kit.check("I'm going", ['I am leaving', "I'm going"], 'en').ok, true);
  for (const [a, b, l] of [['a l\'heure', "à l'heure", 'fr'], ['coeur', 'cœur', 'fr'], ['manana', 'mañana', 'es'], ['kirmizi', 'kırmızı', 'tr']]) {
    const r = kit.check(a, b, l); assert.equal(r.ok, false, a); assert.equal(r.accentOnly, true, a);
  }
  assert.equal(kit.check('İSTANBUL', 'istanbul', 'tr').ok, true);
  const w = kit.check('sommes', 'soyons', 'fr'); assert.equal(w.ok || w.accentOnly, false);
});
test('AI questions: duplicates, missing answer, no gap, leaked answer and repeats are dropped; short tests', () => {
  const qs = validQuestions({ questions: [
    { q: 'Il faut que tu ___ .', options: ['viennes', 'viens', 'venir'], a: 'viennes', cat: 'mood' },
    { q: 'Doubled ___', options: ['a', 'a', 'b'], a: 'a' },
    { q: 'Missing answer ___', options: ['x', 'y'], a: 'z' },
    { q: 'No gap and no question', options: ['x', 'y'], a: 'x' },
    { q: 'Il faut que tu ___ .', options: ['viennes', 'viens'], a: 'viennes' },
    { q: 'Leaky: the answer is soyons ___ here', options: ['soyons', 'sommes'], a: 'soyons' },
  ] });
  assert.equal(qs.length, 1);
  assert.deepEqual([testSize(1), testSize(2), testSize(7)], [3, 4, 10]);
});
test('Critical changes: commitment, time limit, number, negation', () => {
  const O = 'Teklifinizi değerlendirebiliriz ancak bugün işlem teyidi veremiyoruz.';
  const r = compareFacets(O, 'Teklifinizi memnuniyetle değerlendireceğiz; ancak işlem teyidi veremiyoruz.');
  assert.ok(r.some((x) => x.cls === 'mod') && r.some((x) => x.cls === 'time'));
  assert.ok(compareFacets('5,000 shares, indicative', '500 shares, firm').some((x) => x.cls === 'num'));
  assert.ok(compareFacets('We cannot confirm today.', 'We can confirm today.').some((x) => x.cls === 'neg'));
});
test('Change hunks: all accepted = refined, all rejected = original, mixed keeps chosen parts', () => {
  const a = 'Teklifinizi değerlendirebiliriz ancak bugün işlem teyidi veremiyoruz.', b = 'Teklifinizi memnuniyetle değerlendireceğiz; ancak işlem onayı veremiyoruz.';
  const p = hunks(a, b), n = p.filter((x) => x.h).length;
  assert.equal(n, 3);
  assert.equal(compose(p, Array(n).fill(true)), b);
  assert.equal(compose(p, Array(n).fill(false)), a);
  assert.equal(compose(p, [false, false, true]), 'Teklifinizi değerlendirebiliriz ancak bugün işlem onayı veremiyoruz.');
});
test('Professional tasks: kept facts, promises and form are judged separately', () => {
  const t = PRO_TASKS.find((x) => x.id === 'quote-refresh');
  const bad = checkReply(t, 'email', 'Dear team,\nPlease send a firm quote for 500 shares.\nBest regards');
  assert.equal(bad.acc.ok, false); assert.equal(bad.cert.ok, false); assert.equal(bad.fmt.ok, true);
  const good = checkReply(t, 'desk', 'Could you refresh 5,000 shs? Indicative only.');
  assert.ok(good.acc.ok && good.cert.ok && good.fmt.ok);
});
test('Report: recall delta in percentage points; rolling and calendar windows are 7 calendar days', () => {
  assert.match(recallDelta(80, 74), /%74 → %80, \+6 yüzde puanı/);
  const now = new Date('2026-12-20T15:00:00').getTime();
  for (const m of ['rolling', 'calendar']) { const w = windows(m, now); assert.equal(Math.round((w.prev[1] - w.prev[0]) / 864e5), 6); }
});
test('Arabic-script runs are marked right-to-left in AI output', () => {
  assert.match(md('arz — عرض ایدرم.'), /<span class="arabic" dir="rtl" lang="ota-Arab">عرض ایدرم<\/span>/);
});
