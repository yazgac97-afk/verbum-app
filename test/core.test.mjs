import test from 'node:test';
import assert from 'node:assert/strict';
import { trLower, trUpper, foldKey, tokenize, lower } from '../src/core/turkish.js';
import { parseTemplates, toPlain, languageSection, parseEntry, parseEtymology } from '../src/lexicon/wikitext.js';
import { speechStats } from '../src/modules/eloquence.js';

test('Turkish case folding: dotted/dotless i', () => {
  assert.equal(trLower('İSTANBUL'), 'istanbul');
  assert.equal(trLower('IŞIK'), 'ışık');
  assert.equal(trUpper('istanbul'), 'İSTANBUL');
  assert.equal(trUpper('ışık'), 'IŞIK');
  assert.equal(lower('INDEX', 'en'), 'index');
  assert.equal(lower('INDEX', 'tr'), 'ındex');
  for (const ch of ['ç', 'ğ', 'ı', 'ö', 'ş', 'ü']) assert.equal(trLower(trUpper(ch)), ch);
});

test('Accent-insensitive search keys', () => {
  assert.equal(foldKey('Özgüven'), 'ozguven');
  assert.equal(foldKey('IŞIK'), 'isik');
  assert.equal(foldKey('İtidal'), 'itidal');
  assert.equal(foldKey('abat-jour'), 'abat-jour');
  assert.deepEqual(tokenize('Şefkat ve merhamet, the art of persuasion'), ['sefkat', 'merhamet', 'art', 'persuasion']);
});

const WT = `==English==
{{wp}}
===Etymology===
From {{inh|en|enm|malencolie}}, from {{der|en|fro|melancolie}}, from {{der|en|LL.|melancholia}}, from {{der|en|grc|μελαγχολία||sadness}}, from {{m|grc|μέλας||black}} + {{m|grc|χολή||bile}}. {{etydate|c|1300}} Compare {{cog|fr|mélancolie}}.

===Pronunciation===
* {{IPA|en|/ˈmɛlənkɒli/|a=UK}}
* {{audio|en|En-us-melancholy.ogg|a=US}}

===Noun===
{{en-noun|~}}
# {{lb|en|archaic}} [[black bile|Black bile]].
# Great sadness or depression.
#: {{ux|en|A deep '''melancholy''' settled over him.}}
#: {{syn|en|gloom|sadness}}

====Derived terms====
* {{l|en|melancholic}}

==French==
===Noun===
# irrelevant`;

test('Wikitext: templates, sections, entry', () => {
  const t = parseTemplates('a {{m|grc|μέλας||black}} b {{l|en|x|[[y|z]]}}');
  assert.equal(t.length, 2);
  assert.equal(t[0].name, 'm'); assert.equal(t[0].pos[1], 'μέλας'); assert.equal(t[0].pos[3], 'black');
  assert.equal(toPlain('{{lb|en|archaic}} [[black bile|Black bile]].'), '(archaic) Black bile.');
  const sec = languageSection(WT, 'English');
  assert.ok(sec && !sec.includes('irrelevant'));
  const e = parseEntry(sec);
  assert.equal(e.etymologies.length, 1);
  const steps = e.etymologies[0].steps;
  assert.deepEqual(steps.map((s) => s.lang), ['enm', 'fro', 'LL.', 'grc']);
  assert.equal(steps[0].rel, 'inherited'); assert.equal(steps[1].rel, 'derived');
  assert.equal(steps[3].gloss, 'sadness');
  assert.deepEqual(e.etymologies[0].parts.map((p) => p.form), ['μέλας', 'χολή']);
  assert.deepEqual(e.etymologies[0].dates, ['c 1300']);
  assert.equal(e.etymologies[0].cognates[0].lang, 'fr');
  assert.equal(e.pronunciation.ipa[0].ipa, '/ˈmɛlənkɒli/');
  assert.equal(e.pronunciation.audio[0].file, 'En-us-melancholy.ogg');
  assert.equal(e.senses[0].pos, 'Noun');
  assert.equal(e.senses[0].senses.length, 2);
  assert.equal(e.senses[0].senses[1].examples[0].text, 'A deep melancholy settled over him.');
  assert.deepEqual(e.senses[0].senses[1].syn, ['gloom', 'sadness']);
  assert.deepEqual(e.rel.derived, ['melancholic']);
});

test('Wikitext: Turkish borrowing with Ottoman spelling', () => {
  const tr = `==Turkish==\n===Etymology===\nFrom {{inh|tr|ota|كتاب||book|tr=kitab}}, from {{der|tr|ar|كِتَاب}}.\n\n===Noun===\n{{tr-noun}}\n# [[book]]`;
  const e = parseEntry(languageSection(tr, 'Turkish'));
  assert.equal(e.etymologies[0].steps[0].lang, 'ota');
  assert.equal(e.etymologies[0].steps[0].translit, 'kitab');
  assert.deepEqual(e.ota, ['كتاب']);
  const b = parseEtymology('{{bor+|tr|fr|abat-jour}}.');
  assert.equal(b.steps[0].rel, 'borrowed'); assert.equal(b.steps[0].lang, 'fr'); assert.equal(b.steps[0].form, 'abat-jour');
});

test('Speech statistics are computed from the transcript', () => {
  const s = speechStats('Yani şey, aslında bu konu yani çok önemli. Önemli çünkü önemli bir karar.', 30, 'tr');
  assert.equal(s.fillers['yani'], 2); assert.equal(s.fillers['şey'], 1); assert.equal(s.fillers['aslında'], 1);
  assert.equal(s.words, 13); assert.equal(s.wpm, 26);
  assert.ok(s.repeated.find(([w]) => w === 'onemli'));
  const e = speechStats('Um, I mean, it is like basically fine.', 10, 'en');
  assert.ok(e.fillers['um'] && e.fillers['i mean'] && e.fillers['like'] && e.fillers['basically']);
});
