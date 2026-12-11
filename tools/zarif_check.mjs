import { ZARIF, ZARIF_CATS, ZARIF_REG, ZARIF_TRAPS, tdkUrl } from '../src/data/zarif.js';
const errs = [];
const ids = new Set();
for (const z of ZARIF) {
  if (ids.has(z.id)) errs.push('dup id ' + z.id); ids.add(z.id);
  if (!ZARIF_CATS.some((c) => c.id === z.cat)) errs.push('cat ' + z.id);
  if (!z.alts.length) errs.push('no alts ' + z.id);
  for (const a of z.alts) { if (!ZARIF_REG[a.reg]) errs.push('reg ' + z.id + ' ' + a.w); if (!a.note) errs.push('note ' + a.w); }
  if (!z.before || !z.after || z.before === z.after) errs.push('example ' + z.id);
  if (!z.fn) errs.push('fn ' + z.id);
}
for (const t of ZARIF_TRAPS) { if (t.o.includes(t.a) || new Set(t.o).size !== 3 || !t.why) errs.push('trap ' + t.q); }
const counts = Object.fromEntries(ZARIF_CATS.map((c) => [c.id, ZARIF.filter((z) => z.cat === c.id).length]));
console.log(JSON.stringify({ items: ZARIF.length, alts: ZARIF.reduce((n, z) => n + z.alts.length, 0), traps: ZARIF_TRAPS.length, counts, errs, url: tdkUrl('-dığı takdirde'), url2: tdkUrl('meğer / meğerse') }));
