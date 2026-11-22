import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';
import JSZip from 'jszip';

// Provide DOMParser for the import pipeline under Node.
const { window } = new JSDOM('');
globalThis.DOMParser = window.DOMParser;
const { readEpub, readText, importFile } = await import('../src/books/import.js');
const { verifyQuotes } = await import('../src/books/library.js');

async function makeEpub() {
  const z = new JSZip();
  z.file('mimetype', 'application/epub+zip');
  z.file('META-INF/container.xml', '<?xml version="1.0"?><container><rootfiles><rootfile full-path="OEBPS/content.opf"/></rootfiles></container>');
  z.file('OEBPS/content.opf', `<?xml version="1.0"?><package xmlns:dc="http://purl.org/dc/elements/1.1/"><metadata><dc:title>Söz Sanatı</dc:title><dc:creator>Test Yazar</dc:creator></metadata><manifest><item id="c1" href="c1.xhtml"/><item id="c2" href="text/c2.xhtml"/></manifest><spine><itemref idref="c1"/><itemref idref="c2"/></spine></package>`);
  z.file('OEBPS/c1.xhtml', '<html><body><h1>Birinci Bölüm</h1><p>Çağdaş Türkçede ığdır, şükür, öğüt ve İstanbul gibi kelimeler doğru okunmalı.</p><p>İkinci paragraf burada.</p></body></html>');
  z.file('OEBPS/text/c2.xhtml', '<html><body><h2>Second Chapter</h2><p>The art of persuasion begins with listening carefully to others.</p></body></html>');
  const buf = await z.generateAsync({ type: 'uint8array' });
  return new window.File([buf], 'test.epub');
}

test('EPUB import: metadata, chapters, Turkish characters, relative paths', async () => {
  const f = await makeEpub();
  const { meta, chunks } = await importFile(f);
  assert.equal(meta.title, 'Söz Sanatı');
  assert.equal(meta.author, 'Test Yazar');
  assert.deepEqual(meta.chapters.map((c) => c.title), ['Birinci Bölüm', 'Second Chapter']);
  assert.ok(chunks.some((c) => c.text.includes('ığdır, şükür, öğüt ve İstanbul')));
  assert.ok(chunks.every((c) => c.chapter));
});

test('Printed page markers in PDF-derived EPUBs become page numbers', async (t) => {
  const p = '/mnt/user-data/uploads/bff1067a-How_to_Talk_to_Anyone___92_Little_Tricks_for_Big_Success_in_--_Leil_Lowndes_LEILA_--_Chicago_Ill_Illinois_March_1_1999_--_Contemporary_Books_--_isbn13_9780071418584_--_89e2436a10e3526b1bd5bb8d29e.epub';
  if (!fs.existsSync(p)) return t.skip('book not present');
  const buf = fs.readFileSync(p);
  const file = new window.File([buf], 'lowndes.epub');
  const { meta, chunks } = await importFile(file);
  assert.ok(meta.hasPages);
  const c = chunks.find((x) => /Technique #1\b/.test(x.text));
  assert.ok(c, 'technique #1 chunk');
  assert.ok([8, 9].includes(c.page), 'page of technique #1 = ' + c.page);
  assert.ok(chunks.filter((x) => /T(?:e)?echnique #\s*\d+/.test(x.text)).length >= 90);
});

test('TXT/Markdown import keeps headings as chapters', () => {
  const d = readText('# Giriş\nMetin bir.\n## Ölçülü konuşma\nMetin iki.', 'notlar.md');
  assert.deepEqual(d.sections.map((s) => s.title), ['Giriş', 'Ölçülü konuşma']);
});

test('Citation verifier flags quotes not present in sources', () => {
  const hits = [{ chunk: { text: 'Listen to the speaker’s arbitrary choice of nouns and echo them back.' } }, { chunk: { text: 'Başka bir pasaj.' } }];
  const ok = verifyQuotes('The author advises to “echo them back” [1].', hits);
  assert.equal(ok.unverified.length, 0); assert.deepEqual(ok.cited, [1]);
  const bad = verifyQuotes('She says “always interrupt the speaker loudly” [3].', hits);
  assert.equal(bad.unverified.length, 1); assert.deepEqual(bad.badCites, [3]);
});
