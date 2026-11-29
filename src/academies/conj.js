// Conjugation engine for French, Italian and Spanish — written for Verbum (rules + explicit
// irregular models). Verbs in VERBS are validated in tests against an independent conjugator;
// any other verb is conjugated by rule and clearly labelled "rule-based, unverified".
// Forms are returned without subject pronouns; index 0–5 = 1sg 2sg 3sg 1pl 2pl 3pl.

const A6 = (s) => s.split(' ');
const join = (stem, ends) => ends.map((e) => (e === '' || e == null ? null : stem + e));
const VOW = /^[aeiouhàâäéèêëîïôöùûüyœæ]/i;

// Auxiliary tables are conjugated once with compound tenses switched off (avoids recursion).
let SIMPLE = false;
const AUX_CACHE = {};
function auxTenses(lang, aux) {
  const k = lang + ':' + aux;
  if (!AUX_CACHE[k]) { SIMPLE = true; try { AUX_CACHE[k] = (lang === 'fr' ? frConjugate : itConjugate)(aux).tenses; } finally { SIMPLE = false; } }
  return AUX_CACHE[k];
}

// ───────────────────────────── FRENCH ─────────────────────────────
const FR_ETRE_VERBS = new Set(['aller', 'venir', 'devenir', 'revenir', 'parvenir', 'survenir', 'intervenir', 'arriver', 'partir', 'repartir', 'sortir', 'entrer', 'rentrer', 'monter', 'descendre', 'naître', 'mourir', 'rester', 'tomber', 'retourner', 'décéder', 'apparaître']);
const FR_IR2 = new Set(['finir', 'choisir', 'réussir', 'réfléchir', 'agir', 'grandir', 'obéir', 'remplir', 'saisir', 'établir', 'investir', 'garantir', 'unir', 'punir', 'bâtir', 'nourrir', 'rougir', 'vieillir', 'définir', 'fournir', 'franchir', 'accomplir', 'aboutir', 'avertir', 'convertir', 'élargir', 'enrichir', 'ralentir', 'applaudir', 'guérir', 'jaillir', 'maigrir', 'grossir', 'rajeunir', 'subir']);
// Irregular models: p = présent (6), ps = passé simple base (stem + 'i'|'u'|'in' series),
// fs = futur stem, sj = [subjonctif stem sing/3pl, stem nous/vous] (or 6 forms), im = imparfait stem,
// ipf = impératif (3: tu, nous, vous), pp, ppr.
const FR_IRR = {
  être: { p: A6('suis es est sommes êtes sont'), im: 'ét', ps: ['f', 'u'], fs: 'ser', sj: A6('sois sois soit soyons soyez soient'), ipf: A6('sois soyons soyez'), pp: 'été', ppr: 'étant', aux: 'avoir' },
  avoir: { p: A6('ai as a avons avez ont'), im: 'av', ps: ['e', 'u'], fs: 'aur', sj: A6('aie aies ait ayons ayez aient'), ipf: A6('aie ayons ayez'), pp: 'eu', ppr: 'ayant' },
  aller: { p: A6('vais vas va allons allez vont'), im: 'all', ps: ['all', 'a'], fs: 'ir', sj: ['aill', 'all'], ipf: A6('va allons allez'), pp: 'allé', ppr: 'allant' },
  faire: { p: A6('fais fais fait faisons faites font'), im: 'fais', ps: ['f', 'i'], fs: 'fer', sj: ['fass', 'fass'], ipf: A6('fais faisons faites'), pp: 'fait', ppr: 'faisant' },
  dire: { p: A6('dis dis dit disons dites disent'), im: 'dis', ps: ['d', 'i'], fs: 'dir', sj: ['dis', 'dis'], ipf: A6('dis disons dites'), pp: 'dit', ppr: 'disant' },
  pouvoir: { p: A6('peux peux peut pouvons pouvez peuvent'), im: 'pouv', ps: ['p', 'u'], fs: 'pourr', sj: ['puiss', 'puiss'], ipf: null, pp: 'pu', ppr: 'pouvant' },
  vouloir: { p: A6('veux veux veut voulons voulez veulent'), im: 'voul', ps: ['voul', 'u'], fs: 'voudr', sj: ['veuill', 'voul'], ipf: A6('veuille veuillons veuillez'), pp: 'voulu', ppr: 'voulant' },
  savoir: { p: A6('sais sais sait savons savez savent'), im: 'sav', ps: ['s', 'u'], fs: 'saur', sj: ['sach', 'sach'], ipf: A6('sache sachons sachez'), pp: 'su', ppr: 'sachant' },
  devoir: { p: A6('dois dois doit devons devez doivent'), im: 'dev', ps: ['d', 'u'], fs: 'devr', sj: ['doiv', 'dev'], ipf: A6('dois devons devez'), pp: 'dû', ppr: 'devant' },
  venir: { p: A6('viens viens vient venons venez viennent'), im: 'ven', ps: ['v', 'in'], fs: 'viendr', sj: ['vienn', 'ven'], ipf: A6('viens venons venez'), pp: 'venu', ppr: 'venant' },
  tenir: { p: A6('tiens tiens tient tenons tenez tiennent'), im: 'ten', ps: ['t', 'in'], fs: 'tiendr', sj: ['tienn', 'ten'], ipf: A6('tiens tenons tenez'), pp: 'tenu', ppr: 'tenant' },
  prendre: { p: A6('prends prends prend prenons prenez prennent'), im: 'pren', ps: ['pr', 'i'], fs: 'prendr', sj: ['prenn', 'pren'], ipf: A6('prends prenons prenez'), pp: 'pris', ppr: 'prenant' },
  mettre: { p: A6('mets mets met mettons mettez mettent'), im: 'mett', ps: ['m', 'i'], fs: 'mettr', sj: ['mett', 'mett'], ipf: A6('mets mettons mettez'), pp: 'mis', ppr: 'mettant' },
  voir: { p: A6('vois vois voit voyons voyez voient'), im: 'voy', ps: ['v', 'i'], fs: 'verr', sj: ['voi', 'voy'], ipf: A6('vois voyons voyez'), pp: 'vu', ppr: 'voyant' },
  connaître: { p: A6('connais connais connaît connaissons connaissez connaissent'), im: 'connaiss', ps: ['conn', 'u'], fs: 'connaîtr', sj: ['connaiss', 'connaiss'], ipf: A6('connais connaissons connaissez'), pp: 'connu', ppr: 'connaissant' },
  partir: { p: A6('pars pars part partons partez partent'), im: 'part', ps: ['part', 'i'], fs: 'partir', sj: ['part', 'part'], ipf: A6('pars partons partez'), pp: 'parti', ppr: 'partant' },
  sortir: { p: A6('sors sors sort sortons sortez sortent'), im: 'sort', ps: ['sort', 'i'], fs: 'sortir', sj: ['sort', 'sort'], ipf: A6('sors sortons sortez'), pp: 'sorti', ppr: 'sortant' },
  dormir: { p: A6('dors dors dort dormons dormez dorment'), im: 'dorm', ps: ['dorm', 'i'], fs: 'dormir', sj: ['dorm', 'dorm'], ipf: A6('dors dormons dormez'), pp: 'dormi', ppr: 'dormant' },
  sentir: { p: A6('sens sens sent sentons sentez sentent'), im: 'sent', ps: ['sent', 'i'], fs: 'sentir', sj: ['sent', 'sent'], ipf: A6('sens sentons sentez'), pp: 'senti', ppr: 'sentant' },
  servir: { p: A6('sers sers sert servons servez servent'), im: 'serv', ps: ['serv', 'i'], fs: 'servir', sj: ['serv', 'serv'], ipf: A6('sers servons servez'), pp: 'servi', ppr: 'servant' },
  ouvrir: { p: A6('ouvre ouvres ouvre ouvrons ouvrez ouvrent'), im: 'ouvr', ps: ['ouvr', 'i'], fs: 'ouvrir', sj: ['ouvr', 'ouvr'], ipf: A6('ouvre ouvrons ouvrez'), pp: 'ouvert', ppr: 'ouvrant' },
  offrir: { p: A6('offre offres offre offrons offrez offrent'), im: 'offr', ps: ['offr', 'i'], fs: 'offrir', sj: ['offr', 'offr'], ipf: A6('offre offrons offrez'), pp: 'offert', ppr: 'offrant' },
  écrire: { p: A6('écris écris écrit écrivons écrivez écrivent'), im: 'écriv', ps: ['écriv', 'i'], fs: 'écrir', sj: ['écriv', 'écriv'], ipf: A6('écris écrivons écrivez'), pp: 'écrit', ppr: 'écrivant' },
  lire: { p: A6('lis lis lit lisons lisez lisent'), im: 'lis', ps: ['l', 'u'], fs: 'lir', sj: ['lis', 'lis'], ipf: A6('lis lisons lisez'), pp: 'lu', ppr: 'lisant' },
  boire: { p: A6('bois bois boit buvons buvez boivent'), im: 'buv', ps: ['b', 'u'], fs: 'boir', sj: ['boiv', 'buv'], ipf: A6('bois buvons buvez'), pp: 'bu', ppr: 'buvant' },
  croire: { p: A6('crois crois croit croyons croyez croient'), im: 'croy', ps: ['cr', 'u'], fs: 'croir', sj: ['croi', 'croy'], ipf: A6('crois croyons croyez'), pp: 'cru', ppr: 'croyant' },
  recevoir: { p: A6('reçois reçois reçoit recevons recevez reçoivent'), im: 'recev', ps: ['reç', 'u'], fs: 'recevr', sj: ['reçoiv', 'recev'], ipf: A6('reçois recevons recevez'), pp: 'reçu', ppr: 'recevant' },
  vivre: { p: A6('vis vis vit vivons vivez vivent'), im: 'viv', ps: ['véc', 'u'], fs: 'vivr', sj: ['viv', 'viv'], ipf: A6('vis vivons vivez'), pp: 'vécu', ppr: 'vivant' },
  suivre: { p: A6('suis suis suit suivons suivez suivent'), im: 'suiv', ps: ['suiv', 'i'], fs: 'suivr', sj: ['suiv', 'suiv'], ipf: A6('suis suivons suivez'), pp: 'suivi', ppr: 'suivant' },
  courir: { p: A6('cours cours court courons courez courent'), im: 'cour', ps: ['cour', 'u'], fs: 'courr', sj: ['cour', 'cour'], ipf: A6('cours courons courez'), pp: 'couru', ppr: 'courant' },
  mourir: { p: A6('meurs meurs meurt mourons mourez meurent'), im: 'mour', ps: ['mour', 'u'], fs: 'mourr', sj: ['meur', 'mour'], ipf: A6('meurs mourons mourez'), pp: 'mort', ppr: 'mourant' },
  naître: { p: A6('nais nais naît naissons naissez naissent'), im: 'naiss', ps: ['naqu', 'i'], fs: 'naîtr', sj: ['naiss', 'naiss'], ipf: A6('nais naissons naissez'), pp: 'né', ppr: 'naissant' },
  conduire: { p: A6('conduis conduis conduit conduisons conduisez conduisent'), im: 'conduis', ps: ['conduis', 'i'], fs: 'conduir', sj: ['conduis', 'conduis'], ipf: A6('conduis conduisons conduisez'), pp: 'conduit', ppr: 'conduisant' },
  craindre: { p: A6('crains crains craint craignons craignez craignent'), im: 'craign', ps: ['craign', 'i'], fs: 'craindr', sj: ['craign', 'craign'], ipf: A6('crains craignons craignez'), pp: 'craint', ppr: 'craignant' },
  plaire: { p: A6('plais plais plaît plaisons plaisez plaisent'), im: 'plais', ps: ['pl', 'u'], fs: 'plair', sj: ['plais', 'plais'], ipf: A6('plais plaisons plaisez'), pp: 'plu', ppr: 'plaisant' },
  rire: { p: A6('ris ris rit rions riez rient'), im: 'ri', ps: ['r', 'i'], fs: 'rir', sj: ['ri', 'ri'], ipf: A6('ris rions riez'), pp: 'ri', ppr: 'riant' },
  envoyer: { p: A6('envoie envoies envoie envoyons envoyez envoient'), im: 'envoy', ps: ['envoy', 'a'], fs: 'enverr', sj: ['envoi', 'envoy'], ipf: A6('envoie envoyons envoyez'), pp: 'envoyé', ppr: 'envoyant' },
  valoir: { p: A6('vaux vaux vaut valons valez valent'), im: 'val', ps: ['val', 'u'], fs: 'vaudr', sj: ['vaill', 'val'], ipf: A6('vaux valons valez'), pp: 'valu', ppr: 'valant' },
  battre: { p: A6('bats bats bat battons battez battent'), im: 'batt', ps: ['batt', 'i'], fs: 'battr', sj: ['batt', 'batt'], ipf: A6('bats battons battez'), pp: 'battu', ppr: 'battant' },
  falloir: { impersonal: true, p: [null, null, 'faut', null, null, null], im: 'fall', ps: ['fall', 'u'], fs: 'faudr', sj: [null, null, 'faille', null, null, null], ipf: null, pp: 'fallu', ppr: null },
  pleuvoir: { impersonal: true, p: [null, null, 'pleut', null, null, null], im: 'pleuv', ps: ['pl', 'u'], fs: 'pleuvr', sj: [null, null, 'pleuve', null, null, null], ipf: null, pp: 'plu', ppr: 'pleuvant' },
};
// Prefix families share their model (devenir ← venir, comprendre ← prendre, …).
const FR_FAMILY = { venir: ['devenir', 'revenir', 'parvenir', 'prévenir', 'convenir', 'intervenir', 'survenir', 'souvenir'], tenir: ['obtenir', 'maintenir', 'retenir', 'soutenir', 'appartenir', 'contenir', 'entretenir', 'détenir'], prendre: ['apprendre', 'comprendre', 'reprendre', 'surprendre', 'entreprendre'], mettre: ['permettre', 'promettre', 'admettre', 'commettre', 'soumettre', 'transmettre', 'remettre'], connaître: ['reconnaître', 'paraître', 'apparaître', 'disparaître'], partir: ['repartir'], sortir: ['ressortir'], ouvrir: ['découvrir', 'couvrir', 'rouvrir', 'souffrir'], écrire: ['décrire', 'inscrire', 'prescrire'], conduire: ['produire', 'traduire', 'construire', 'réduire', 'introduire', 'détruire', 'séduire', 'cuire'], craindre: ['plaindre', 'peindre', 'éteindre', 'atteindre', 'joindre', 'rejoindre', 'contraindre', 'teindre'], recevoir: ['apercevoir', 'décevoir', 'concevoir'], suivre: ['poursuivre'], dire: ['redire'], faire: ['refaire', 'défaire', 'satisfaire'], voir: ['revoir', 'prévoir'], battre: ['combattre', 'débattre'], vivre: ['survivre', 'revivre'], courir: ['parcourir', 'secourir', 'recourir'], sentir: ['ressentir', 'consentir', 'mentir'], servir: [], dormir: ['endormir'], plaire: ['déplaire'], rire: ['sourire'], croire: [], lire: ['relire', 'élire'] };
function frModel(inf) {
  if (FR_IRR[inf]) return { base: inf, prefix: '', m: FR_IRR[inf] };
  for (const [base, kids] of Object.entries(FR_FAMILY)) for (const k of kids) if (k === inf) {
    // map the model's base onto the child: prendre → comprendre (prefix "com"), peindre ← craindre (different root)
    const pre = inf.endsWith(base) ? inf.slice(0, -base.length) : null;
    return { base, prefix: pre, m: FR_IRR[base], child: inf };
  }
  return null;
}
// Re-root a model form onto a family member whose root differs (craindre → peindre, conduire → produire).
function reroot(form, base, child) {
  if (form == null) return null;
  const bRoot = { craindre: 'cr', conduire: 'cond', ouvrir: 'ouvr', recevoir: 're', connaître: 'conn', sentir: 's', écrire: 'écri', plaire: 'pl', rire: 'r', lire: 'l', vivre: 'v', courir: 'cour', faire: 'f', voir: 'v', dire: 'd', battre: 'batt' }[base];
  const kids = { craindre: { peindre: 'pe', éteindre: 'éte', atteindre: 'atte', joindre: 'jo', rejoindre: 'rejo', plaindre: 'pl', contraindre: 'contr', teindre: 'te' }, conduire: { produire: 'prod', traduire: 'trad', construire: 'constr', réduire: 'réd', introduire: 'introd', détruire: 'détr', séduire: 'séd', cuire: 'c' }, ouvrir: { découvrir: 'découvr', couvrir: 'couvr', rouvrir: 'rouvr', souffrir: 'souffr' }, recevoir: { apercevoir: 'aperce', décevoir: 'déce', concevoir: 'conce' }, connaître: { paraître: 'par', apparaître: 'appar', disparaître: 'dispar' }, sentir: { mentir: 'm' } }[base];
  const cr = kids && kids[child];
  if (!cr || !bRoot) return null;
  // craindre: the root "crai/craign" → "pei/peign"; generic: replace leading base root with child root
  if (base === 'craindre') return form.replace(/^crai/, cr + 'i').replace(/^cr(?=a)/, cr);
  if (base === 'recevoir') return form.replace(/^re/, cr);
  if (base === 'connaître') return form.replace(/^conn/, cr);
  if (base === 'sentir') return form.replace(/^s(?=e)/, cr);
  return form.startsWith(bRoot) ? cr + form.slice(bRoot.length) : null;
}

const FR_END = {
  pres1: A6('e es e ons ez ent'), pres2: A6('is is it issons issez issent'), pres3: A6('s s  ons ez ent'),
  imp: A6('ais ais ait ions iez aient'), fut: A6('ai as a ons ez ont'), cond: A6('ais ais ait ions iez aient'),
  sj: A6('e es e ions iez ent'), psA: A6('ai as a âmes âtes èrent'), psI: A6('is is it îmes îtes irent'), psU: A6('us us ut ûmes ûtes urent'), psIN: A6('ins ins int înmes întes inrent'),
};
function frSoft(stem, ending) {
  // commencer → commençons, manger → mangeons (before a/o)
  if (/[aoâ]/.test(ending[0] || '')) { if (stem.endsWith('c')) return stem.slice(0, -1) + 'ç'; if (stem.endsWith('g')) return stem + 'e'; }
  return stem;
}
function frStemChange(stem, inf, mute) {
  if (!mute) return stem;
  if (/(app|j|ép|ren|r)el$|(j|proj|rej|feuill)et$/.test(stem) && /^(appeler|rappeler|jeter|projeter|rejeter|épeler|renouveler|feuilleter)$/.test(inf)) return stem + stem.slice(-1);
  if (/[aou]y$/.test(stem)) return stem.slice(0, -1) + 'i';  // payer → paie, envoyer handled as irregular
  const m = stem.match(/^(.*)é([^aeiouéèê]+)$/); if (m) return m[1] + 'è' + m[2];  // préférer → préfère
  const n = stem.match(/^(.*)e([^aeiouéèêy][lr]?)$/); if (n && !/^(appeler|jeter)$/.test(inf)) return n[1] + 'è' + n[2]; // acheter → achète, sevrer → sèvre (not penser)
  return stem;
}
function frConjugate(inf) {
  const refl = /^s['e]/.test(inf) && (inf.startsWith("s'") || inf.startsWith('se '));
  const v = refl ? inf.replace(/^s'|^se /, '') : inf;
  const t = {};
  let pp, ppr, aux = FR_ETRE_VERBS.has(v) || refl ? 'être' : 'avoir', group, impersonal = false, ipf;
  const mod = frModel(v);
  if (mod) {
    const { m, base, prefix, child } = mod;
    const conv = (f) => (f == null ? null : !child ? f : prefix != null ? prefix + f : reroot(f, base, child));
    impersonal = !!m.impersonal; group = '3';
    t.present = m.p.map(conv);
    const imStem = conv(m.im);
    t.imparfait = impersonal ? [null, null, imStem + 'ait', null, null, null] : join(imStem, FR_END.imp);
    const [psStem, psType] = m.ps; const psS = conv(psStem);
    const psEnds = psType === 'u' ? FR_END.psU : psType === 'in' ? FR_END.psIN : psType === 'a' ? FR_END.psA : FR_END.psI;
    t.passe_simple = impersonal ? [null, null, psS + psEnds[2], null, null, null] : join(psS, psEnds);
    const fs = conv(m.fs);
    t.futur = impersonal ? [null, null, fs + 'a', null, null, null] : join(fs, FR_END.fut);
    t.conditionnel = impersonal ? [null, null, fs + 'ait', null, null, null] : join(fs, FR_END.cond);
    if (m.sj.length === 6) t.subjonctif = m.sj.map(conv);
    else { const [s1, s2] = m.sj.map(conv); t.subjonctif = [s1 + 'e', s1 + 'es', s1 + 'e', s2 + 'ions', s2 + 'iez', s1 + 'ent']; }
    ipf = m.ipf ? m.ipf.map(conv) : null;
    pp = conv(m.pp); ppr = conv(m.ppr);
    if (m.aux) aux = m.aux;
  } else if (v.endsWith('er')) {
    group = '1';
    const st = v.slice(0, -2);
    const muteEnd = [true, true, true, false, false, true];
    t.present = FR_END.pres1.map((e, i) => frStemChange(frSoft(st, e), v, muteEnd[i]) + e);
    const nousStem = frSoft(st, 'o');
    t.imparfait = FR_END.imp.map((e, i) => (i === 3 || i === 4 ? st : nousStem) + e);
    t.passe_simple = FR_END.psA.map((e, i) => (i === 5 ? st : frSoft(st, e)) + e);
    const fStem = (/[aou]y$/.test(st) ? st.slice(0, -1) + 'i' : /^(appeler|rappeler|jeter|projeter|rejeter|épeler|renouveler|feuilleter)$/.test(v) ? st + st.slice(-1) : (st.match(/^(.*)e([^aeiouéèêy][lr]?)$/) ? frStemChange(st, v, true) : st)) + 'er';
    t.futur = join(fStem, FR_END.fut); t.conditionnel = join(fStem, FR_END.cond);
    t.subjonctif = FR_END.sj.map((e, i) => (i === 3 || i === 4 ? st : frStemChange(st, v, true)) + e);
    ipf = [t.present[0], t.present[3], t.present[4]];
    pp = st + 'é'; ppr = nousStem + 'ant';
  } else if (v.endsWith('ir')) {
    group = '2';
    const st = v.slice(0, -2);
    t.present = join(st, FR_END.pres2);
    t.imparfait = join(st + 'iss', FR_END.imp);
    t.passe_simple = join(st, FR_END.psI);
    t.futur = join(v, FR_END.fut); t.conditionnel = join(v, FR_END.cond);
    t.subjonctif = join(st + 'iss', FR_END.sj);
    ipf = [st + 'is', st + 'issons', st + 'issez'];
    pp = st + 'i'; ppr = st + 'issant';
  } else if (v.endsWith('re')) {
    group = '3';
    const st = v.slice(0, -2);
    t.present = FR_END.pres3.map((e) => st + e);
    t.imparfait = join(st, FR_END.imp);
    t.passe_simple = join(st, FR_END.psI);
    t.futur = join(st + 'r', FR_END.fut); t.conditionnel = join(st + 'r', FR_END.cond);
    t.subjonctif = join(st, FR_END.sj);
    ipf = [st + 's', st + 'ons', st + 'ez'];
    pp = st + 'u'; ppr = st + 'ant';
  } else return null;
  t.imperatif = ipf ? [null, ipf[0], null, ipf[1], ipf[2], null] : [null, null, null, null, null, null];
  // compound tenses
  const A = SIMPLE ? null : auxTenses('fr', aux);
  if (A) {
    const ppForm = aux === 'être' ? pp + '(e)' : pp, ppPl = aux === 'être' ? pp + '(e)s' : pp;
    const comp = (k) => A[k].map((x, i) => (x == null || t.present[i] == null ? null : `${x} ${i >= 3 ? ppPl : ppForm}`));
    t.passe_compose = comp('present'); t.plus_que_parfait = comp('imparfait'); t.futur_anterieur = comp('futur');
    t.conditionnel_passe = comp('conditionnel'); t.subjonctif_passe = comp('subjonctif');
  }
  if (refl) {
    const P = ['me', 'te', 'se', 'nous', 'vous', 'se'];
    for (const k of Object.keys(t)) if (k !== 'imperatif') t[k] = t[k].map((f, i) => (f == null ? null : (P[i].length === 2 && VOW.test(f) ? P[i][0] + "'" : P[i] + ' ') + f));
    t.imperatif = t.imperatif.map((f, i) => (f == null ? null : f + '-' + ({ 1: 'toi', 3: 'nous', 4: 'vous' }[i])));
  }
  return { lang: 'fr', inf, group, aux, pp, ppr, impersonal, reflexive: refl, tenses: t };
}

// ───────────────────────────── ITALIAN ─────────────────────────────
const IT_ESSERE = new Set(['essere', 'andare', 'venire', 'stare', 'uscire', 'partire', 'arrivare', 'tornare', 'entrare', 'rimanere', 'restare', 'nascere', 'morire', 'diventare', 'cadere', 'piacere', 'riuscire', 'succedere', 'sembrare', 'salire', 'scendere', 'ritornare', 'apparire', 'costare', 'durare']);
const IT_ISC = new Set(['finire', 'capire', 'preferire', 'pulire', 'costruire', 'spedire', 'unire', 'suggerire', 'restituire', 'sparire', 'impedire', 'garantire', 'gestire', 'definire', 'colpire', 'contribuire', 'distribuire', 'favorire', 'fornire', 'chiarire', 'inserire', 'obbedire', 'reagire', 'stabilire', 'tradire', 'trasferire', 'agire']);
// Irregular models: p (presente 6), rs = remoto strong stem (io/lui/loro) or full 6, f = futuro stem,
// c = congiuntivo presente (6) or stem, ci = congiuntivo imperfetto stem, imv = imperativo [tu, voi], pp, ger, im = imperfetto stem
const IT_IRR = {
  essere: { p: A6('sono sei è siamo siete sono'), im: 'er', rs6: A6('fui fosti fu fummo foste furono'), f: 'sar', c: A6('sia sia sia siamo siate siano'), ci: 'foss', imv: ['sii', 'siate'], pp: 'stato', ger: 'essendo', imp6: A6('ero eri era eravamo eravate erano') },
  avere: { p: A6('ho hai ha abbiamo avete hanno'), im: 'av', rs6: A6('ebbi avesti ebbe avemmo aveste ebbero'), f: 'avr', c: A6('abbia abbia abbia abbiamo abbiate abbiano'), ci: 'avess', imv: ['abbi', 'abbiate'], pp: 'avuto', ger: 'avendo' },
  andare: { p: A6('vado vai va andiamo andate vanno'), im: 'and', rs6: A6('andai andasti andò andammo andaste andarono'), f: 'andr', c: A6('vada vada vada andiamo andiate vadano'), ci: 'andass', imv: ['va\'', 'andate'], pp: 'andato', ger: 'andando', imA: true },
  fare: { p: A6('faccio fai fa facciamo fate fanno'), im: 'fac', rs: 'fec', rw: 'fac', f: 'far', c: A6('faccia faccia faccia facciamo facciate facciano'), ci: 'facess', imv: ['fa\'', 'fate'], pp: 'fatto', ger: 'facendo', vow: 'e' },
  dire: { p: A6('dico dici dice diciamo dite dicono'), im: 'dic', rs: 'diss', rw: 'dic', f: 'dir', c: A6('dica dica dica diciamo diciate dicano'), ci: 'dicess', imv: ['di\'', 'dite'], pp: 'detto', ger: 'dicendo', vow: 'e' },
  potere: { p: A6('posso puoi può possiamo potete possono'), im: 'pot', rs6: A6('potei potesti poté potemmo poteste poterono'), f: 'potr', c: A6('possa possa possa possiamo possiate possano'), ci: 'potess', imv: null, pp: 'potuto', ger: 'potendo' },
  volere: { p: A6('voglio vuoi vuole vogliamo volete vogliono'), im: 'vol', rs: 'voll', rw: 'vol', f: 'vorr', c: A6('voglia voglia voglia vogliamo vogliate vogliano'), ci: 'voless', imv: null, pp: 'voluto', ger: 'volendo', vow: 'e' },
  dovere: { p: A6('devo devi deve dobbiamo dovete devono'), im: 'dov', rs6: A6('dovetti dovesti dovette dovemmo doveste dovettero'), f: 'dovr', c: A6('debba debba debba dobbiamo dobbiate debbano'), ci: 'dovess', imv: null, pp: 'dovuto', ger: 'dovendo' },
  sapere: { p: A6('so sai sa sappiamo sapete sanno'), im: 'sap', rs: 'sepp', rw: 'sap', f: 'sapr', c: A6('sappia sappia sappia sappiamo sappiate sappiano'), ci: 'sapess', imv: ['sappi', 'sappiate'], pp: 'saputo', ger: 'sapendo', vow: 'e' },
  venire: { p: A6('vengo vieni viene veniamo venite vengono'), im: 'ven', rs: 'venn', rw: 'ven', f: 'verr', c: A6('venga venga venga veniamo veniate vengano'), ci: 'veniss', imv: ['vieni', 'venite'], pp: 'venuto', ger: 'venendo', vow: 'i', imI: true },
  tenere: { p: A6('tengo tieni tiene teniamo tenete tengono'), im: 'ten', rs: 'tenn', rw: 'ten', f: 'terr', c: A6('tenga tenga tenga teniamo teniate tengano'), ci: 'teness', imv: ['tieni', 'tenete'], pp: 'tenuto', ger: 'tenendo', vow: 'e' },
  stare: { p: A6('sto stai sta stiamo state stanno'), im: 'st', rs6: A6('stetti stesti stette stemmo steste stettero'), f: 'star', c: A6('stia stia stia stiamo stiate stiano'), ci: 'stess', imv: ['sta\'', 'state'], pp: 'stato', ger: 'stando', imA: true },
  dare: { p: A6('do dai dà diamo date danno'), im: 'd', rs6: A6('diedi desti diede demmo deste diedero'), f: 'dar', c: A6('dia dia dia diamo diate diano'), ci: 'dess', imv: ['da\'', 'date'], pp: 'dato', ger: 'dando', imA: true },
  uscire: { p: A6('esco esci esce usciamo uscite escono'), im: 'usc', rs6: A6('uscii uscisti uscì uscimmo usciste uscirono'), f: 'uscir', c: A6('esca esca esca usciamo usciate escano'), ci: 'usciss', imv: ['esci', 'uscite'], pp: 'uscito', ger: 'uscendo', imI: true },
  bere: { p: A6('bevo bevi beve beviamo bevete bevono'), im: 'bev', rs: 'bevv', rw: 'bev', f: 'berr', c: A6('beva beva beva beviamo beviate bevano'), ci: 'bevess', imv: ['bevi', 'bevete'], pp: 'bevuto', ger: 'bevendo', vow: 'e' },
  rimanere: { p: A6('rimango rimani rimane rimaniamo rimanete rimangono'), im: 'riman', rs: 'rimas', rw: 'riman', f: 'rimarr', c: A6('rimanga rimanga rimanga rimaniamo rimaniate rimangano'), ci: 'rimaness', imv: ['rimani', 'rimanete'], pp: 'rimasto', ger: 'rimanendo', vow: 'e' },
  piacere: { p: A6('piaccio piaci piace piacciamo piacete piacciono'), im: 'piac', rs: 'piacqu', rw: 'piac', f: 'piacer', c: A6('piaccia piaccia piaccia piacciamo piacciate piacciano'), ci: 'piacess', imv: ['piaci', 'piacete'], pp: 'piaciuto', ger: 'piacendo', vow: 'e' },
  morire: { p: A6('muoio muori muore moriamo morite muoiono'), im: 'mor', rs6: A6('morii moristi morì morimmo moriste morirono'), f: 'morir', c: A6('muoia muoia muoia moriamo moriate muoiano'), ci: 'moriss', imv: ['muori', 'morite'], pp: 'morto', ger: 'morendo', imI: true },
  salire: { p: A6('salgo sali sale saliamo salite salgono'), im: 'sal', rs6: A6('salii salisti salì salimmo saliste salirono'), f: 'salir', c: A6('salga salga salga saliamo saliate salgano'), ci: 'saliss', imv: ['sali', 'salite'], pp: 'salito', ger: 'salendo', imI: true },
  scegliere: { p: A6('scelgo scegli sceglie scegliamo scegliete scelgono'), im: 'sceglie', rs: 'scels', rw: 'scegli', f: 'sceglier', c: A6('scelga scelga scelga scegliamo scegliate scelgano'), ci: 'scegliess', imv: ['scegli', 'scegliete'], pp: 'scelto', ger: 'scegliendo', vow: 'e', imRaw: true },
  porre: { p: A6('pongo poni pone poniamo ponete pongono'), im: 'pon', rs: 'pos', rw: 'pon', f: 'porr', c: A6('ponga ponga ponga poniamo poniate pongano'), ci: 'poness', imv: ['poni', 'ponete'], pp: 'posto', ger: 'ponendo', vow: 'e' },
  durre: { p: A6('duco duci duce duciamo ducete ducono'), im: 'duc', rs: 'duss', rw: 'duc', f: 'durr', c: A6('duca duca duca duciamo duciate ducano'), ci: 'ducess', imv: ['duci', 'ducete'], pp: 'dotto', ger: 'ducendo', vow: 'e' },
};
// Regular verbs with an irregular passato remoto / participle (strong stem → io/lui/loro).
const IT_STRONG = { prendere: ['pres', 'preso'], mettere: ['mis', 'messo'], leggere: ['less', 'letto'], scrivere: ['scriss', 'scritto'], chiudere: ['chius', 'chiuso'], vivere: ['viss', 'vissuto', 'vivr'], nascere: ['nacqu', 'nato'], conoscere: ['conobb', 'conosciuto'], rispondere: ['ripos', 'risposto'], decidere: ['decis', 'deciso'], chiedere: ['chies', 'chiesto'], vedere: ['vid', 'visto', 'vedr'], correre: ['cors', 'corso'], perdere: ['pers', 'perso'], ridere: ['ris', 'riso'], scendere: ['sces', 'sceso'], spendere: ['spes', 'speso'], rompere: ['rupp', 'rotto'], cadere: ['cadd', 'caduto', 'cadr'], muovere: ['moss', 'mosso'], vincere: ['vins', 'vinto'], spegnere: ['spens', 'spento'], accendere: ['aces', 'acceso'], difendere: ['difes', 'difeso'], offendere: ['offes', 'offeso'], dividere: ['divis', 'diviso'], discutere: ['discuss', 'discusso'], succedere: ['success', 'successo'], esprimere: ['espress', 'espresso'], giungere: ['giuns', 'giunto'], piangere: ['pians', 'pianto'], aprire: [null, 'aperto'], offrire: [null, 'offerto'], scoprire: [null, 'scoperto'], soffrire: [null, 'sofferto'], coprire: [null, 'coperto'] };
IT_STRONG.rispondere[0] = 'rispos'; IT_STRONG.accendere[0] = 'acces';
const IT_PRE_FAM = { fare: ['rifare', 'soddisfare', 'disfare'], dire: ['contraddire', 'predire', 'disdire'], venire: ['divenire', 'avvenire', 'convenire', 'intervenire', 'prevenire', 'svenire', 'rinvenire'], tenere: ['ottenere', 'mantenere', 'sostenere', 'ritenere', 'contenere', 'appartenere', 'trattenere', 'detenere'], porre: ['proporre', 'comporre', 'disporre', 'esporre', 'imporre', 'opporre', 'supporre', 'deporre', 'riporre'], prendere: ['comprendere', 'riprendere', 'sorprendere', 'apprendere', 'intraprendere'], mettere: ['permettere', 'promettere', 'ammettere', 'commettere', 'smettere', 'trasmettere', 'rimettere', 'scommettere', 'sottomettere'], scrivere: ['descrivere', 'iscrivere', 'prescrivere', 'trascrivere', 'sottoscrivere'], vedere: ['rivedere', 'prevedere', 'provvedere'], tenere_: [] };
function itModel(inf) {
  if (IT_IRR[inf]) return { m: IT_IRR[inf], pre: '' };
  if (/durre$/.test(inf)) return { m: IT_IRR.durre, pre: inf.slice(0, -5) }; // tradurre, produrre, condurre…
  for (const [b, kids] of Object.entries(IT_PRE_FAM)) for (const k of kids) if (k === inf) { if (IT_IRR[b]) return { m: IT_IRR[b], pre: inf.slice(0, -b.length) }; return { strong: IT_STRONG[b], base: b, pre: inf.slice(0, -b.length) }; }
  return null;
}
function itHard(st, end) { // -care/-gare: keep hard c/g before i/e
  if (/[cg]$/.test(st) && /^[ie]/.test(end)) return st + 'h';
  return st;
}
function itConjugate(inf) {
  const refl = /(arsi|ersi|irsi)$/.test(inf);
  let v = refl ? inf.slice(0, -2) + 'e' : inf;
  const t = {}; let pp, ger, aux = IT_ESSERE.has(v) || refl ? 'essere' : 'avere', imv, verified = true;
  const mod = itModel(v);
  const cls = v.endsWith('are') ? 'are' : v.endsWith('ere') ? 'ere' : v.endsWith('ire') ? 'ire' : (/(urre|orre)$/.test(v) ? 'ere' : null);
  if (!cls && !mod) return null;
  const st = v.slice(0, -3);
  const E = {
    are: { p: A6('o i a iamo ate ano'), im: A6('avo avi ava avamo avate avano'), rs: A6('ai asti ò ammo aste arono'), f: A6('erò erai erà eremo erete eranno'), co: A6('erei eresti erebbe eremmo ereste erebbero'), c: A6('i i i iamo iate ino'), ci: A6('assi assi asse assimo aste assero'), imv: ['a', 'ate'], pp: 'ato', ger: 'ando' },
    ere: { p: A6('o i e iamo ete ono'), im: A6('evo evi eva evamo evate evano'), rs: A6('ei esti é emmo este erono'), f: A6('erò erai erà eremo erete eranno'), co: A6('erei eresti erebbe eremmo ereste erebbero'), c: A6('a a a iamo iate ano'), ci: A6('essi essi esse essimo este essero'), imv: ['i', 'ete'], pp: 'uto', ger: 'endo' },
    ire: { p: A6('o i e iamo ite ono'), im: A6('ivo ivi iva ivamo ivate ivano'), rs: A6('ii isti ì immo iste irono'), f: A6('irò irai irà iremo irete iranno'), co: A6('irei iresti irebbe iremmo ireste irebbero'), c: A6('a a a iamo iate ano'), ci: A6('issi issi isse issimo iste issero'), imv: ['i', 'ite'], pp: 'ito', ger: 'endo' },
  };
  const FUT = A6('ò ai à emo ete anno'), COND = A6('ei esti ebbe emmo este ebbero'), IMP = A6('o i a amo ate ano');
  if (mod && mod.m) {
    const { m, pre } = mod, P = (f) => (f == null ? null : pre + f);
    t.presente = m.p.map(P);
    const imVow = m.imA ? 'a' : m.imI ? 'i' : 'e';
    t.imperfetto = m.imp6 ? m.imp6.map(P) : m.imRaw ? IMP.map((e) => P(m.im + 'v' + e)) : IMP.map((e) => P(m.im + imVow + 'v' + e));
    if (m.rs6) t.passato_remoto = m.rs6.map(P);
    else { const wv = m.vow === 'i' ? 'i' : 'e'; t.passato_remoto = [P(m.rs + 'i'), P(m.rw + wv + 'sti'), P(m.rs + 'e'), P(m.rw + wv + 'mmo'), P(m.rw + wv + 'ste'), P(m.rs + 'ero')]; }
    t.futuro = FUT.map((e) => P(m.f + e)); t.condizionale = COND.map((e) => P(m.f + e));
    t.congiuntivo = m.c.map(P);
    t.congiuntivo_imperfetto = A6('i i e imo e ero').map((e, i) => P(m.ci + (i === 4 ? 'te' : e)).replace(/sste$/, 'ste'));
    t.congiuntivo_imperfetto[4] = P(m.ci.replace(/ss$/, '') + 'ste');
    imv = m.imv ? m.imv.map(P) : null; pp = P(m.pp); ger = P(m.ger);
  } else {
    const e = E[cls];
    const isc = cls === 'ire' && IT_ISC.has(v);
    const softI = cls === 'are' && /[cg]i$/.test(st); // mangiare, cominciare: drop i before i/e
    const iEnd = cls === 'are' && /i$/.test(st) && !softI; // studiare: studi + i → studi
    const stem = (end) => {
      let s = st;
      if (softI && /^[ie]/.test(end)) return st.slice(0, -1); // mangiare → mangi, mangerò (soft c/g, no h)
      else if (iEnd && /^i/.test(end)) s = st.slice(0, -1);
      return cls === 'are' ? itHard(s, end) : s;
    };
    t.presente = e.p.map((x, i) => (isc && [0, 1, 2, 5].includes(i) ? st + 'isc' + x : stem(x) + x));
    t.imperfetto = e.im.map((x) => st + x);
    const strong = mod?.strong || IT_STRONG[v];
    const sPre = mod?.pre || '';
    const sStem = strong && strong[0] ? sPre + strong[0] : null;
    t.passato_remoto = e.rs.map((x, i) => (sStem && [0, 2, 5].includes(i) ? sStem + ['i', null, 'e', null, null, 'ero'][i] : st + x));
    const fstem = strong && strong[2] ? sPre + strong[2] : null;
    t.futuro = fstem ? FUT.map((x) => fstem + x) : e.f.map((x) => (cls === 'are' ? stem('e') : st) + x);
    t.condizionale = fstem ? COND.map((x) => fstem + x) : e.co.map((x) => (cls === 'are' ? stem('e') : st) + x);
    t.congiuntivo = e.c.map((x, i) => (isc && [0, 1, 2, 5].includes(i) ? st + 'isc' + x : stem(x) + x));
    t.congiuntivo_imperfetto = e.ci.map((x) => st + x);
    imv = [isc ? st + 'isc' + e.imv[0] : stem(e.imv[0]) + e.imv[0], st + e.imv[1]];
    pp = strong && strong[1] ? sPre + strong[1] : st + e.pp; ger = st + e.ger;
  }
  t.imperativo = imv ? [null, imv[0], t.congiuntivo[2], t.congiuntivo[3], imv[1], t.congiuntivo[5]] : [null, null, null, null, null, null];
  const A = SIMPLE ? null : auxTenses('it', aux);
  if (A) {
    const ppS = aux === 'essere' ? pp.replace(/o$/, 'o/a') : pp, ppP = aux === 'essere' ? pp.replace(/o$/, 'i/e') : pp;
    const comp = (k) => A[k].map((x, i) => `${x} ${i >= 3 ? ppP : ppS}`);
    t.passato_prossimo = comp('presente'); t.trapassato_prossimo = comp('imperfetto'); t.futuro_anteriore = comp('futuro');
    t.condizionale_passato = comp('condizionale'); t.congiuntivo_passato = comp('congiuntivo'); t.congiuntivo_trapassato = comp('congiuntivo_imperfetto');
  }
  if (refl) {
    const P = ['mi', 'ti', 'si', 'ci', 'vi', 'si'];
    for (const k of Object.keys(t)) if (k !== 'imperativo') t[k] = t[k].map((f, i) => (f == null ? null : P[i] + ' ' + f));
    const im = t.imperativo; // enclitic for tu/noi/voi, proclitic for Lei/Loro: alzati, si alzi, alziamoci, alzatevi, si alzino
    t.imperativo = [null, im[1] && im[1] + 'ti', im[2] && 'si ' + im[2], im[3] && im[3] + 'ci', im[4] && im[4] + 'vi', im[5] && 'si ' + im[5]];
  }
  return { lang: 'it', inf, group: cls ? '-' + cls + (IT_ISC.has(v) ? ' (-isc-)' : '') : 'irr', aux, pp, ger, reflexive: refl, tenses: t };
}

// ───────────────────────────── SPANISH ─────────────────────────────
const ES_IRR = {
  ser: { p: A6('soy eres es somos sois son'), vos: 'sos', pr: A6('fui fuiste fue fuimos fuisteis fueron'), im: A6('era eras era éramos erais eran'), sj: A6('sea seas sea seamos seáis sean'), imv: ['sé', 'sed'], pp: 'sido', ger: 'siendo' },
  estar: { p: A6('estoy estás está estamos estáis están'), vos: 'estás', prS: 'estuv', sj: A6('esté estés esté estemos estéis estén'), imv: ['está', 'estad'], pp: 'estado', ger: 'estando' },
  ir: { p: A6('voy vas va vamos vais van'), vos: 'vas', pr: A6('fui fuiste fue fuimos fuisteis fueron'), im: A6('iba ibas iba íbamos ibais iban'), sj: A6('vaya vayas vaya vayamos vayáis vayan'), imv: ['ve', 'id'], pp: 'ido', ger: 'yendo' },
  haber: { p: A6('he has ha hemos habéis han'), vos: 'has', prS: 'hub', f: 'habr', sj: A6('haya hayas haya hayamos hayáis hayan'), imv: ['he', 'habed'], pp: 'habido', ger: 'habiendo' },
  tener: { p: A6('tengo tienes tiene tenemos tenéis tienen'), vos: 'tenés', prS: 'tuv', f: 'tendr', sjS: 'teng', imv: ['ten', 'tened'], pp: 'tenido', ger: 'teniendo' },
  hacer: { p: A6('hago haces hace hacemos hacéis hacen'), vos: 'hacés', prS: 'hic', pr3: 'hizo', f: 'har', sjS: 'hag', imv: ['haz', 'haced'], pp: 'hecho', ger: 'haciendo' },
  poder: { p: A6('puedo puedes puede podemos podéis pueden'), vos: 'podés', prS: 'pud', f: 'podr', sj: A6('pueda puedas pueda podamos podáis puedan'), imv: ['puede', 'poded'], pp: 'podido', ger: 'pudiendo' },
  querer: { p: A6('quiero quieres quiere queremos queréis quieren'), vos: 'querés', prS: 'quis', f: 'querr', sj: A6('quiera quieras quiera queramos queráis quieran'), imv: ['quiere', 'quered'], pp: 'querido', ger: 'queriendo' },
  decir: { p: A6('digo dices dice decimos decís dicen'), vos: 'decís', prS: 'dij', j: true, f: 'dir', sjS: 'dig', imv: ['di', 'decid'], pp: 'dicho', ger: 'diciendo' },
  venir: { p: A6('vengo vienes viene venimos venís vienen'), vos: 'venís', prS: 'vin', f: 'vendr', sjS: 'veng', imv: ['ven', 'venid'], pp: 'venido', ger: 'viniendo' },
  saber: { p: A6('sé sabes sabe sabemos sabéis saben'), vos: 'sabés', prS: 'sup', f: 'sabr', sjS: 'sep', imv: ['sabe', 'sabed'], pp: 'sabido', ger: 'sabiendo' },
  poner: { p: A6('pongo pones pone ponemos ponéis ponen'), vos: 'ponés', prS: 'pus', f: 'pondr', sjS: 'pong', imv: ['pon', 'poned'], pp: 'puesto', ger: 'poniendo' },
  salir: { p: A6('salgo sales sale salimos salís salen'), vos: 'salís', f: 'saldr', sjS: 'salg', imv: ['sal', 'salid'], pp: 'salido', ger: 'saliendo' },
  dar: { p: A6('doy das da damos dais dan'), vos: 'das', pr: A6('di diste dio dimos disteis dieron'), sj: A6('dé des dé demos deis den'), imv: ['da', 'dad'], pp: 'dado', ger: 'dando' },
  ver: { p: A6('veo ves ve vemos veis ven'), vos: 'ves', pr: A6('vi viste vio vimos visteis vieron'), im: A6('veía veías veía veíamos veíais veían'), sjS: 've', imv: ['ve', 'ved'], pp: 'visto', ger: 'viendo' },
  traer: { p: A6('traigo traes trae traemos traéis traen'), vos: 'traés', prS: 'traj', j: true, sjS: 'traig', imv: ['trae', 'traed'], pp: 'traído', ger: 'trayendo' },
  oír: { p: A6('oigo oyes oye oímos oís oyen'), vos: 'oís', pr: A6('oí oíste oyó oímos oísteis oyeron'), sjS: 'oig', imv: ['oye', 'oíd'], pp: 'oído', ger: 'oyendo', fInf: 'oir' },
  andar: { prS: 'anduv' },
  ducir: { prS: 'duj', j: true },  // conducir, producir, traducir… (prefix + ducir)
  caber: { p: A6('quepo cabes cabe cabemos cabéis caben'), vos: 'cabés', prS: 'cup', f: 'cabr', sjS: 'quep', pp: 'cabido', ger: 'cabiendo' },
};
const ES_FAM = { tener: ['mantener', 'obtener', 'contener', 'sostener', 'retener', 'detener', 'entretener'], hacer: ['deshacer', 'rehacer', 'satisfacer'], poner: ['componer', 'proponer', 'suponer', 'disponer', 'exponer', 'imponer', 'oponer'], venir: ['convenir', 'intervenir', 'prevenir'], decir: ['predecir', 'contradecir'], traer: ['atraer', 'distraer', 'contraer'] };
// stem-change classes
const ES_IE = new Set(['pensar', 'empezar', 'comenzar', 'cerrar', 'despertar', 'sentar', 'entender', 'perder', 'encender', 'defender', 'preferir', 'sentir', 'mentir', 'divertir', 'convertir', 'sugerir', 'herir', 'advertir', 'atender', 'recomendar', 'negar', 'nevar', 'calentar', 'gobernar', 'querer']);
const ES_UE = new Set(['poder', 'volver', 'dormir', 'morir', 'encontrar', 'contar', 'recordar', 'costar', 'mostrar', 'probar', 'soñar', 'volar', 'mover', 'devolver', 'resolver', 'llover', 'almorzar', 'colgar', 'demostrar', 'aprobar', 'jugar', 'doler', 'oler']);
const ES_I = new Set(['pedir', 'servir', 'repetir', 'seguir', 'vestir', 'medir', 'competir', 'conseguir', 'elegir', 'corregir', 'despedir', 'impedir', 'reír', 'sonreír', 'freír']);
const ES_PP = { volver: 'vuelto', devolver: 'devuelto', resolver: 'resuelto', morir: 'muerto', escribir: 'escrito', abrir: 'abierto', romper: 'roto', cubrir: 'cubierto', descubrir: 'descubierto', ver: 'visto', poner: 'puesto', hacer: 'hecho', decir: 'dicho', freír: 'frito', imprimir: 'impreso' };
function esStemChange(st, kind, which) {
  // which: 'ie' | 'ue' | 'i' | 'u'(o→u, e→i weak) — change the LAST e/o (u for jugar) of the stem
  const idx = Math.max(st.lastIndexOf(kind === 'ue' ? (st.includes('o') ? 'o' : 'u') : 'e'), -1);
  if (idx < 0) return st;
  const rep = { ie: 'ie', ue: 'ue', i: 'i', u: 'u' }[which];
  return st.slice(0, idx) + rep + st.slice(idx + 1);
}
function esConjugate(inf) {
  const refl = /(arse|erse|irse|írse)$/.test(inf);
  const v = refl ? inf.slice(0, -2) : inf;
  const cls = v.endsWith('ar') ? 'ar' : v.endsWith('er') ? 'er' : (v.endsWith('ir') || v.endsWith('ír')) ? 'ir' : null;
  if (!cls) return null;
  const st = v.slice(0, -2);
  let m = ES_IRR[v], pre = '';
  if (!m && /ducir$/.test(v)) { m = ES_IRR.ducir; pre = v.slice(0, -5); }
  if (!m) for (const [b, kids] of Object.entries(ES_FAM)) if (kids.includes(v)) { m = ES_IRR[b]; pre = v.slice(0, -b.length); break; }
  const P = (f) => (f == null ? null : pre + f);
  const t = {};
  const kind = ES_IE.has(v) ? 'ie' : ES_UE.has(v) ? 'ue' : ES_I.has(v) ? 'i' : null;
  const strongIdx = [0, 1, 2, 5];
  const E = {
    ar: { p: A6('o as a amos áis an'), vos: 'ás', pr: A6('é aste ó amos asteis aron'), im: A6('aba abas aba ábamos abais aban'), sj: A6('e es e emos éis en'), si: A6('ara aras ara áramos arais aran'), imv: ['a', 'ad'], vosI: 'á', pp: 'ado', ger: 'ando' },
    er: { p: A6('o es e emos éis en'), vos: 'és', pr: A6('í iste ió imos isteis ieron'), im: A6('ía ías ía íamos íais ían'), sj: A6('a as a amos áis an'), si: A6('iera ieras iera iéramos ierais ieran'), imv: ['e', 'ed'], vosI: 'é', pp: 'ido', ger: 'iendo' },
    ir: { p: A6('o es e imos ís en'), vos: 'ís', pr: A6('í iste ió imos isteis ieron'), im: A6('ía ías ía íamos íais ían'), sj: A6('a as a amos áis an'), si: A6('iera ieras iera iéramos ierais ieran'), imv: ['e', 'id'], vosI: 'í', pp: 'ido', ger: 'iendo' },
  }[cls];
  // orthography helpers
  const orthoPret1 = (s) => (cls === 'ar' ? (s.endsWith('c') ? s.slice(0, -1) + 'qu' : s.endsWith('g') ? s + 'u' : s.endsWith('z') ? s.slice(0, -1) + 'c' : s) : s);
  const orthoSubj = (s) => {
    if (cls === 'ar') return orthoPret1(s);
    if (/[^aeiou]c$/.test(s) && /(cer|cir)$/.test(v)) return s.slice(0, -1) + 'z'; // vencer → venza
    if (/[aeiou]c$/.test(s) && /(cer|cir)$/.test(v) && !/^(hacer|decir|mecer|cocer)$/.test(v)) return s + 'zc'.slice(0, 0) + s.slice(0, 0) && s.slice(0, -1) + 'zc'; // conocer → conozca
    if (/g$/.test(s) && /(ger|gir)$/.test(v)) return s.slice(0, -1) + 'j';
    if (/gu$/.test(s) && /guir$/.test(v)) return s.slice(0, -1);
    return s;
  };
  const yStem = /[^gq]u$/.test(st) && cls === 'ir'; // construir → construyo
  const vowelStem = /[aeo]$/.test(st) && cls !== 'ar'; // leer, creer, caer → leyó
  // presente
  const chg = (i, s) => (kind && strongIdx.includes(i) ? esStemChange(s, kind, kind === 'i' ? 'i' : kind) : s);
  let pres;
  if (m && m.p) pres = m.p.map(P);
  else pres = E.p.map((e, i) => {
    let s = chg(i, st);
    if (i === 0) {
      if (/[aeiou]c$/.test(st) && /(cer|cir)$/.test(v)) s = s.slice(0, -1) + 'zc';
      else if (/[^aeiou]c$/.test(st) && /(cer|cir)$/.test(v)) s = s.slice(0, -1) + 'z';
      else if (/g$/.test(st) && /(ger|gir)$/.test(v)) s = s.slice(0, -1) + 'j';
      else if (/gu$/.test(st) && /guir$/.test(v)) s = s.slice(0, -1);
    }
    if (yStem && i !== 3 && i !== 4) s = s + 'y';
    if (v === 'jugar' && strongIdx.includes(i)) s = 'jueg';
    if (/(reír|freír)$/.test(v)) { const r = v.slice(0, -3); return [r + 'río', r + 'ríes', r + 'ríe', r + 'reímos', r + 'reís', r + 'ríen'][i]; }
    return s + e;
  });
  t.presente = pres;
  t.vos = m && m.vos ? P(m.vos) : (/(reír|freír)$/.test(v) ? v.slice(0, -3) + 'reís' : st + E.vos);
  // pretérito indefinido
  if (m && m.pr) t.preterito = m.pr.map(P);
  else if (m && m.prS) {
    const s = P(m.prS), j = m.j;
    t.preterito = [s + 'e', s + 'iste', m.pr3 ? P(m.pr3) : s + 'o', s + 'imos', s + 'isteis', s + (j ? 'eron' : 'ieron')];
  } else {
    const weak = cls === 'ir' && kind ? (kind === 'ue' ? esStemChange(st, 'ue', 'u') : esStemChange(st, 'e', 'i')) : st;
    t.preterito = E.pr.map((e, i) => {
      if (i === 0) return orthoPret1(st) + e;
      if (/(reír|freír)$/.test(v)) { const r = v.slice(0, -3); return [null, r + 'reíste', r + 'rio', r + 'reímos', r + 'reísteis', r + 'rieron'][i]; }
      if ((yStem || vowelStem) && (i === 2 || i === 5)) return st + (i === 2 ? 'yó' : 'yeron');
      if (vowelStem && cls !== 'ar' && [1, 3, 4].includes(i)) return st + e.replace(/^i/, 'í');
      if (cls === 'ir' && kind && (i === 2 || i === 5)) return weak + e;
      return st + e;
    });
  }
  if (vowelStem && !m) t.preterito[0] = st + 'í';
  t.imperfecto = m && m.im ? m.im.map(P) : E.im.map((e) => st + e);
  const fStem = m && m.f ? P(m.f) : (m && m.fInf ? m.fInf : v.replace(/ír$/, 'ir'));
  t.futuro = A6('é ás á emos éis án').map((e) => fStem + e);
  t.condicional = A6('ía ías ía íamos íais ían').map((e) => fStem + e);
  // subjuntivo presente
  if (m && m.sj) t.subjuntivo = m.sj.map(P);
  else if (m && m.sjS) t.subjuntivo = E.sj.map((e) => P(m.sjS) + (cls === 'ar' ? e : e));
  else {
    const yo = t.presente[0];
    const base = /o$/.test(yo) ? yo.slice(0, -1) : st;
    t.subjuntivo = E.sj.map((e, i) => {
      if (/(reír|freír)$/.test(v)) { const r = v.slice(0, -3); return [r + 'ría', r + 'rías', r + 'ría', r + 'riamos', r + 'riáis', r + 'rían'][i]; }
      if (i === 3 || i === 4) {
        let s = /(zc|z|j|g)$/.test(base) && base !== st ? base.replace(/^(.*)$/, (x) => x) : orthoSubj(st);
        if (base !== st && !kind) s = base; // conozcamos, hagamos (non-stem-changers keep yo stem)
        if (kind && base !== st) s = base.replace(/ie|ue/, (x) => (x === 'ie' ? 'e' : 'o')); // pensar → pensemos
        if (v === 'jugar') s = 'jugu';
        if (cls === 'ir' && kind) s = kind === 'ue' ? esStemChange(st, 'ue', 'u') : esStemChange(orthoSubj(st), 'e', 'i');
        return (cls === 'ar' ? orthoPret1(s.replace(/u$/, '') === s ? s : s) : s) + e;
      }
      let s = cls === 'ar' ? orthoPret1(base) : base;
      if (v === 'jugar') s = 'juegu';
      return s + e;
    });
  }
  // subjuntivo imperfecto (-ra) from 3pl preterite
  const p3 = t.preterito[5];
  const siStem = p3.replace(/ron$/, '');
  t.subjuntivo_imperfecto = ['', 's', '', 'mos', 'is', 'n'].map((e, i) => (i === 3 ? siStem.replace(/([aeiou])$/, (x) => ({ a: 'á', e: 'é', i: 'í', o: 'ó', u: 'ú' }[x])) + 'ramos' : siStem + 'ra' + e));
  // imperativo: tú, usted, nosotros, vosotros, ustedes (+ vos)
  let tu = m && m.imv ? P(m.imv[0]) : t.presente[2];
  if (pre && m && m.imv && /n$/.test(m.imv[0])) tu = tu.replace(/([aeiou])n$/, (x, a) => ({ a: 'á', e: 'é', i: 'í', o: 'ó', u: 'ú' }[a] + 'n')); // propón, mantén
  const vosotros = m && m.imv ? P(m.imv[1]) : v.replace(/r$/, 'd').replace(/íd$/, 'íd');
  t.imperativo = [null, tu, t.subjuntivo[2], t.subjuntivo[3], vosotros, t.subjuntivo[5]];
  t.vos_imperativo = st + E.vosI;
  const pp = ES_PP[v] || (m && m.pp ? P(m.pp) : (vowelStem ? st + 'ído' : st + E.pp));
  const ger = m && m.ger ? P(m.ger) : (yStem || vowelStem) ? st + 'yendo' : (cls === 'ir' && kind ? (kind === 'ue' ? esStemChange(st, 'ue', 'u') : esStemChange(st, 'e', 'i')) : st) + E.ger;
  const H = { presente: A6('he has ha hemos habéis han'), imperfecto: A6('había habías había habíamos habíais habían'), futuro: A6('habré habrás habrá habremos habréis habrán'), condicional: A6('habría habrías habría habríamos habríais habrían'), subjuntivo: A6('haya hayas haya hayamos hayáis hayan'), subjuntivo_imperfecto: A6('hubiera hubieras hubiera hubiéramos hubierais hubieran') };
  const comp = (k) => H[k].map((x) => x + ' ' + pp);
  t.perfecto = comp('presente'); t.pluscuamperfecto = comp('imperfecto'); t.futuro_compuesto = comp('futuro'); t.condicional_compuesto = comp('condicional');
  t.subjuntivo_perfecto = comp('subjuntivo'); t.subjuntivo_pluscuamperfecto = comp('subjuntivo_imperfecto');
  if (refl) {
    const R = ['me', 'te', 'se', 'nos', 'os', 'se'];
    for (const k of Object.keys(t)) if (Array.isArray(t[k]) && k !== 'imperativo') t[k] = t[k].map((f, i) => (f == null ? null : R[i] + ' ' + f));
    t.vos = 'te ' + t.vos;
  }
  return { lang: 'es', inf, group: '-' + cls + (kind ? ` (${{ ie: 'e→ie', ue: 'o→ue', i: 'e→i' }[kind]})` : ''), aux: 'haber', pp, ger, reflexive: refl, tenses: t };
}

// ───────────────────────────── PUBLIC API ─────────────────────────────
export const TENSES = {
  fr: [['present', 'indicatif', 'Présent', 'Şimdiki/geniş'], ['passe_compose', 'indicatif', 'Passé composé', 'Bileşik geçmiş'], ['imparfait', 'indicatif', 'Imparfait', 'Hikâye geçmişi'], ['plus_que_parfait', 'indicatif', 'Plus-que-parfait', '-mişti'], ['passe_simple', 'indicatif', 'Passé simple', 'Edebî geçmiş'], ['futur', 'indicatif', 'Futur simple', 'Gelecek'], ['futur_anterieur', 'indicatif', 'Futur antérieur', 'Gelecekte tamamlanmış'], ['conditionnel', 'conditionnel', 'Conditionnel présent', 'Şart'], ['conditionnel_passe', 'conditionnel', 'Conditionnel passé', 'Geçmişte şart'], ['subjonctif', 'subjonctif', 'Subjonctif présent', 'Dilek'], ['subjonctif_passe', 'subjonctif', 'Subjonctif passé', 'Geçmiş dilek'], ['imperatif', 'impératif', 'Impératif', 'Emir']],
  it: [['presente', 'indicativo', 'Presente', 'Şimdiki/geniş'], ['passato_prossimo', 'indicativo', 'Passato prossimo', 'Bileşik geçmiş'], ['imperfetto', 'indicativo', 'Imperfetto', 'Hikâye geçmişi'], ['trapassato_prossimo', 'indicativo', 'Trapassato prossimo', '-mişti'], ['passato_remoto', 'indicativo', 'Passato remoto', 'Uzak/edebî geçmiş'], ['futuro', 'indicativo', 'Futuro semplice', 'Gelecek'], ['futuro_anteriore', 'indicativo', 'Futuro anteriore', 'Gelecekte tamamlanmış'], ['condizionale', 'condizionale', 'Condizionale presente', 'Şart'], ['condizionale_passato', 'condizionale', 'Condizionale passato', 'Geçmişte şart'], ['congiuntivo', 'congiuntivo', 'Congiuntivo presente', 'Dilek'], ['congiuntivo_passato', 'congiuntivo', 'Congiuntivo passato', 'Geçmiş dilek'], ['congiuntivo_imperfetto', 'congiuntivo', 'Congiuntivo imperfetto', 'Dilek (geçmiş)'], ['congiuntivo_trapassato', 'congiuntivo', 'Congiuntivo trapassato', 'Dilek (-mış olsa)'], ['imperativo', 'imperativo', 'Imperativo', 'Emir']],
  es: [['presente', 'indicativo', 'Presente', 'Şimdiki/geniş'], ['perfecto', 'indicativo', 'Pretérito perfecto compuesto', 'Bileşik geçmiş'], ['preterito', 'indicativo', 'Pretérito indefinido', 'Belirli geçmiş'], ['imperfecto', 'indicativo', 'Pretérito imperfecto', 'Hikâye geçmişi'], ['pluscuamperfecto', 'indicativo', 'Pluscuamperfecto', '-mişti'], ['futuro', 'indicativo', 'Futuro simple', 'Gelecek'], ['futuro_compuesto', 'indicativo', 'Futuro compuesto', 'Gelecekte tamamlanmış'], ['condicional', 'condicional', 'Condicional simple', 'Şart'], ['condicional_compuesto', 'condicional', 'Condicional compuesto', 'Geçmişte şart'], ['subjuntivo', 'subjuntivo', 'Subjuntivo presente', 'Dilek'], ['subjuntivo_perfecto', 'subjuntivo', 'Subjuntivo perfecto', 'Geçmiş dilek'], ['subjuntivo_imperfecto', 'subjuntivo', 'Subjuntivo imperfecto (-ra)', 'Dilek (geçmiş)'], ['subjuntivo_pluscuamperfecto', 'subjuntivo', 'Subjuntivo pluscuamperfecto', 'Dilek (-mış olsa)'], ['imperativo', 'imperativo', 'Imperativo', 'Emir']],
};
export const PERSONS = {
  fr: ['je', 'tu', 'il/elle', 'nous', 'vous', 'ils/elles'],
  it: ['io', 'tu', 'lui/lei', 'noi', 'voi', 'loro'],
  es: ['yo', 'tú', 'él/ella/usted', 'nosotros', 'vosotros', 'ellos/ustedes'],
};
const RAW = { fr: frConjugate, it: itConjugate, es: esConjugate };
export function conjugate(lang, inf) {
  const v = String(inf || '').trim().toLowerCase().normalize('NFC');
  const r = RAW[lang] && RAW[lang](v);
  if (!r) return null;
  const known = VERBS[lang].find((x) => x[0] === v);
  r.verified = !!known; r.tr = known ? known[1] : '';
  r.irregular = lang === 'fr' ? !!frModel(v.replace(/^s'|^se /, '')) : lang === 'it' ? !!(itModel(v) || IT_STRONG[v]) : !!(ES_IRR[v] || Object.values(ES_FAM).some((k) => k.includes(v)) || ES_PP[v]);
  return r;
}
// French elision for display: je + ai → j'ai
export function withPronoun(lang, i, form, tense) {
  if (form == null) return '—';
  if (/imperati/.test(tense)) return form;
  if (lang === 'fr') { const p = PERSONS.fr[i].split('/')[0]; const pre = /subjonctif/.test(tense) ? (i === 2 || i === 5 ? 'qu\'' : 'que ') : ''; return pre + (i === 0 && VOW.test(form) ? "j'" + form : p + ' ' + form); }
  if (/(congiuntivo)/.test(tense)) return 'che ' + PERSONS.it[i].split('/')[0] + ' ' + form;
  if (/subjuntivo/.test(tense)) return 'que ' + PERSONS.es[i].split('/')[0] + ' ' + form;
  return PERSONS[lang][i].split('/')[0] + ' ' + form;
}

// Verb lists with Turkish meanings (validated in tests). Flags are informational.
export const VERBS = {
  fr: [['être', 'olmak'], ['avoir', 'sahip olmak'], ['aller', 'gitmek'], ['faire', 'yapmak'], ['dire', 'söylemek'], ['pouvoir', '-ebilmek'], ['vouloir', 'istemek'], ['savoir', 'bilmek'], ['devoir', 'zorunda olmak; borçlu olmak'], ['venir', 'gelmek'], ['devenir', 'olmak (dönüşmek)'], ['revenir', 'geri gelmek'], ['tenir', 'tutmak'], ['obtenir', 'elde etmek'], ['prendre', 'almak'], ['apprendre', 'öğrenmek'], ['comprendre', 'anlamak'], ['mettre', 'koymak; giymek'], ['permettre', 'izin vermek'], ['voir', 'görmek'], ['connaître', 'tanımak'], ['paraître', 'görünmek'], ['partir', 'ayrılmak, gitmek'], ['sortir', 'çıkmak'], ['dormir', 'uyumak'], ['sentir', 'hissetmek; koklamak'], ['servir', 'hizmet etmek'], ['ouvrir', 'açmak'], ['offrir', 'hediye etmek; sunmak'], ['découvrir', 'keşfetmek'], ['écrire', 'yazmak'], ['décrire', 'betimlemek'], ['lire', 'okumak'], ['boire', 'içmek'], ['croire', 'inanmak'], ['recevoir', 'almak (gelen bir şeyi)'], ['vivre', 'yaşamak'], ['suivre', 'izlemek, takip etmek'], ['courir', 'koşmak'], ['mourir', 'ölmek'], ['naître', 'doğmak'], ['conduire', 'sürmek (araba)'], ['produire', 'üretmek'], ['traduire', 'çevirmek'], ['construire', 'inşa etmek'], ['craindre', 'korkmak'], ['peindre', 'boyamak, resim yapmak'], ['plaire', 'hoşa gitmek'], ['rire', 'gülmek'], ['envoyer', 'göndermek'], ['valoir', 'değmek, değerinde olmak'], ['battre', 'dövmek, yenmek'], ['falloir', 'gerekmek (il faut)'], ['pleuvoir', 'yağmur yağmak'],
    ['parler', 'konuşmak'], ['aimer', 'sevmek'], ['travailler', 'çalışmak'], ['manger', 'yemek'], ['commencer', 'başlamak'], ['acheter', 'satın almak'], ['appeler', 'çağırmak, aramak'], ['jeter', 'atmak'], ['préférer', 'tercih etmek'], ['espérer', 'ummak'], ['payer', 'ödemek'], ['essayer', 'denemek'], ['employer', 'kullanmak; istihdam etmek'], ['lever', 'kaldırmak'], ['penser', 'düşünmek'], ['donner', 'vermek'], ['trouver', 'bulmak'], ['demander', 'sormak, istemek'], ['arriver', 'varmak'], ['rester', 'kalmak'], ['entrer', 'girmek'], ['tomber', 'düşmek'], ['finir', 'bitirmek'], ['choisir', 'seçmek'], ['réussir', 'başarmak'], ['réfléchir', 'düşünüp taşınmak'], ['agir', 'harekete geçmek'], ['vendre', 'satmak'], ['attendre', 'beklemek'], ['répondre', 'cevap vermek'], ['entendre', 'duymak'], ['perdre', 'kaybetmek'], ['descendre', 'inmek'], ['rendre', 'geri vermek'], ['se lever', 'kalkmak (yataktan)'], ['s\'appeler', 'adı … olmak'], ['se promener', 'gezinmek']],
  it: [['essere', 'olmak'], ['avere', 'sahip olmak'], ['andare', 'gitmek'], ['fare', 'yapmak'], ['dire', 'söylemek'], ['potere', '-ebilmek'], ['volere', 'istemek'], ['dovere', 'zorunda olmak'], ['sapere', 'bilmek'], ['venire', 'gelmek'], ['tenere', 'tutmak'], ['ottenere', 'elde etmek'], ['stare', 'durmak; bulunmak'], ['dare', 'vermek'], ['uscire', 'çıkmak'], ['bere', 'içmek'], ['rimanere', 'kalmak'], ['piacere', 'hoşa gitmek'], ['morire', 'ölmek'], ['salire', 'çıkmak (yukarı)'], ['scegliere', 'seçmek'], ['proporre', 'önermek'], ['tradurre', 'çevirmek'], ['produrre', 'üretmek'],
    ['parlare', 'konuşmak'], ['lavorare', 'çalışmak'], ['mangiare', 'yemek'], ['cominciare', 'başlamak'], ['cercare', 'aramak'], ['pagare', 'ödemek'], ['studiare', 'çalışmak (ders)'], ['arrivare', 'varmak'], ['tornare', 'dönmek'], ['entrare', 'girmek'], ['comprare', 'satın almak'], ['pensare', 'düşünmek'], ['aspettare', 'beklemek'], ['credere', 'inanmak'], ['vendere', 'satmak'], ['ricevere', 'almak (gelen)'], ['ripetere', 'tekrarlamak'], ['prendere', 'almak'], ['mettere', 'koymak'], ['leggere', 'okumak'], ['scrivere', 'yazmak'], ['chiudere', 'kapatmak'], ['vivere', 'yaşamak'], ['nascere', 'doğmak'], ['conoscere', 'tanımak'], ['rispondere', 'cevap vermek'], ['decidere', 'karar vermek'], ['chiedere', 'sormak, istemek'], ['vedere', 'görmek'], ['correre', 'koşmak'], ['perdere', 'kaybetmek'], ['dormire', 'uyumak'], ['partire', 'ayrılmak, yola çıkmak'], ['sentire', 'duymak; hissetmek'], ['aprire', 'açmak'], ['offrire', 'sunmak, ikram etmek'], ['finire', 'bitirmek'], ['capire', 'anlamak'], ['preferire', 'tercih etmek'], ['pulire', 'temizlemek'], ['costruire', 'inşa etmek'], ['alzarsi', 'kalkmak'], ['chiamarsi', 'adı … olmak'], ['vestirsi', 'giyinmek']],
  es: [['ser', 'olmak (kalıcı nitelik)'], ['estar', 'olmak (durum, yer)'], ['ir', 'gitmek'], ['haber', 'yardımcı fiil; var olmak (hay)'], ['tener', 'sahip olmak'], ['hacer', 'yapmak'], ['poder', '-ebilmek'], ['querer', 'istemek; sevmek'], ['decir', 'söylemek'], ['venir', 'gelmek'], ['saber', 'bilmek'], ['poner', 'koymak'], ['salir', 'çıkmak'], ['dar', 'vermek'], ['ver', 'görmek'], ['traer', 'getirmek'], ['oír', 'duymak'], ['andar', 'yürümek'], ['conducir', 'sürmek (araba)'], ['producir', 'üretmek'], ['traducir', 'çevirmek'], ['obtener', 'elde etmek'], ['mantener', 'sürdürmek'], ['proponer', 'önermek'], ['suponer', 'varsaymak'],
    ['hablar', 'konuşmak'], ['trabajar', 'çalışmak'], ['estudiar', 'ders çalışmak'], ['comprar', 'satın almak'], ['llegar', 'varmak'], ['buscar', 'aramak'], ['pagar', 'ödemek'], ['empezar', 'başlamak'], ['pensar', 'düşünmek'], ['cerrar', 'kapatmak'], ['contar', 'saymak; anlatmak'], ['encontrar', 'bulmak'], ['recordar', 'hatırlamak'], ['jugar', 'oynamak'], ['comer', 'yemek'], ['beber', 'içmek'], ['aprender', 'öğrenmek'], ['comprender', 'anlamak'], ['creer', 'inanmak'], ['leer', 'okumak'], ['entender', 'anlamak'], ['perder', 'kaybetmek'], ['volver', 'dönmek'], ['conocer', 'tanımak'], ['vivir', 'yaşamak'], ['escribir', 'yazmak'], ['abrir', 'açmak'], ['recibir', 'almak (gelen)'], ['decidir', 'karar vermek'], ['dormir', 'uyumak'], ['morir', 'ölmek'], ['pedir', 'istemek, sipariş etmek'], ['servir', 'hizmet etmek'], ['repetir', 'tekrarlamak'], ['seguir', 'izlemek, devam etmek'], ['sentir', 'hissetmek'], ['preferir', 'tercih etmek'], ['construir', 'inşa etmek'], ['elegir', 'seçmek'], ['levantarse', 'kalkmak'], ['llamarse', 'adı … olmak'], ['vestirse', 'giyinmek']],
};
// Comparison concepts for the Conjugation Studio (independent tense systems — forms are shown side by side, not equated).
export const VERB_COMPARE = [['konuşmak', 'parler', 'parlare', 'hablar'], ['olmak', 'être', 'essere', 'ser / estar'], ['sahip olmak', 'avoir', 'avere', 'tener'], ['gitmek', 'aller', 'andare', 'ir'], ['yapmak', 'faire', 'fare', 'hacer'], ['istemek', 'vouloir', 'volere', 'querer'], ['-ebilmek', 'pouvoir', 'potere', 'poder'], ['bilmek', 'savoir', 'sapere', 'saber'], ['gelmek', 'venir', 'venire', 'venir'], ['söylemek', 'dire', 'dire', 'decir'], ['görmek', 'voir', 'vedere', 'ver'], ['almak', 'prendre', 'prendere', 'tomar / coger'], ['yazmak', 'écrire', 'scrivere', 'escribir'], ['bitirmek', 'finir', 'finire', 'terminar'], ['yaşamak', 'vivre', 'vivere', 'vivir']];
