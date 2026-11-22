import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { LOWNDES, LOWNDES_PARTS } from '../src/data/masterclass-lowndes.js';
import { YES } from '../src/data/masterclass-yes.js';
import { yesTitles } from '../src/data/yes-titles.js';
import { fsrs, generatorParameters, createEmptyCard, Rating, State } from 'ts-fsrs';

test('Lowndes: 92 techniques, numbered 1–92, pages ascending, every part covered', () => {
  assert.equal(LOWNDES.length, 92);
  LOWNDES.forEach((t, i) => { assert.equal(t.n, i + 1); assert.ok(t.tr.length > 30 && t.en.length > 30, 'summary ' + t.n); });
  for (let i = 1; i < LOWNDES.length; i++) assert.ok(LOWNDES[i].page >= LOWNDES[i - 1].page, 'page order at ' + (i + 1));
  assert.equal(LOWNDES_PARTS.at(-1).to, 92);
  LOWNDES.forEach((t) => assert.ok(t.part >= 1 && t.part <= 9));
});

test('Lowndes: names and pages match the extracted book index (if available)', (t) => {
  const p = '/home/claude/books/lowndes_techniques.json';
  if (!fs.existsSync(p)) return t.skip('book index not present');
  const ex = JSON.parse(fs.readFileSync(p, 'utf8'));
  const norm = (s) => s.toLowerCase().replace(/[^a-z]/g, '');
  for (const e of ex) {
    const mine = LOWNDES[e.n - 1];
    assert.equal(mine.page, e.page, `page #${e.n}`);
    assert.ok(norm(mine.name).startsWith(norm(e.title).replace(/withoutit$/, '')), `name #${e.n}: ${mine.name} vs ${e.title}`);
  }
});

test('Yes!: 50 chapters with titles, findings and applications', () => {
  assert.equal(YES.length, 50); assert.equal(yesTitles.length, 50);
  YES.forEach((c, i) => { assert.equal(c.n, i + 1); assert.ok(c.title.endsWith('?') || c.title.length > 10); assert.ok(c.findingTr && c.findingEn && c.useTr && c.useEn); });
});

test('No long verbatim book passages in the shipped data (copyright guard)', (t) => {
  const books = ['/home/claude/books/lowndes.txt', '/home/claude/books/yes.txt'].filter(fs.existsSync);
  if (!books.length) return t.skip('book text not present');
  const corpus = books.map((b) => fs.readFileSync(b, 'utf8')).join(' ').replace(/\s+/g, ' ').toLowerCase();
  const fields = [...LOWNDES.map((x) => x.en), ...YES.flatMap((x) => [x.findingEn, x.useEn, x.caveatEn])].filter(Boolean);
  for (const f of fields) {
    const words = f.toLowerCase().replace(/\s+/g, ' ').split(' ');
    for (let i = 0; i + 15 <= words.length; i++) {
      const gram = words.slice(i, i + 15).join(' ');
      assert.ok(!corpus.includes(gram), 'verbatim 15-word run: ' + gram);
    }
  }
});

test('FSRS scheduling behaves sensibly', () => {
  const s = fsrs(generatorParameters({ enable_fuzz: false }));
  let c = createEmptyCard(new Date('2026-01-01T00:00:00Z'));
  let now = new Date('2026-01-01T00:00:00Z');
  const g = s.next(c, now, Rating.Good); c = g.card;
  assert.ok(c.due > now);
  // A few successful reviews should grow the interval.
  let last = 0;
  for (let k = 0; k < 4; k++) { now = new Date(c.due); const r = s.next(c, now, Rating.Good); c = r.card; const iv = (c.due - now) / 86400000; assert.ok(iv >= last); last = iv; }
  assert.equal(c.state, State.Review);
  const lapse = s.next(c, new Date(c.due), Rating.Again).card;
  assert.equal(lapse.state, State.Relearning);
  assert.equal(lapse.lapses, 1);
});
