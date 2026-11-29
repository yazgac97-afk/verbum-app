// Dumps Verbum's conjugations for all listed verbs (used by tools/conj_check.py).
import { conjugate, VERBS } from '../src/academies/conj.js';
const lang = process.argv[2];
const out = {};
for (const [v] of VERBS[lang]) out[v] = conjugate(lang, v);
process.stdout.write(JSON.stringify(out));
