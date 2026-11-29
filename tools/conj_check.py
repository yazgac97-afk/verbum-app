"""Validate Verbum's conjugation engine against verbecc (test oracle only; nothing is shipped from it).
Usage: python3 tools/conj_check.py fr|it|es [--show N]"""
import sys, json, subprocess, re, logging, os
logging.disable(logging.CRITICAL)
lang = sys.argv[1]; show = int(sys.argv[sys.argv.index('--show') + 1]) if '--show' in sys.argv else 25
here = os.path.dirname(os.path.abspath(__file__))
mine = json.loads(subprocess.check_output(['node', os.path.join(here, 'conj_dump.mjs'), lang], cwd=os.path.dirname(here)))
from verbecc import CompleteConjugator
C = CompleteConjugator(lang=lang)
MAP = {
 'fr': {'present': ('indicatif', 'présent'), 'imparfait': ('indicatif', 'imparfait'), 'passe_simple': ('indicatif', 'passé-simple'), 'futur': ('indicatif', 'futur-simple'), 'conditionnel': ('conditionnel', 'présent'), 'subjonctif': ('subjonctif', 'présent'), 'imperatif': ('imperatif', 'imperatif-présent'), 'passe_compose': ('indicatif', 'passé-composé'), 'plus_que_parfait': ('indicatif', 'plus-que-parfait'), 'futur_anterieur': ('indicatif', 'futur-antérieur'), 'conditionnel_passe': ('conditionnel', 'passé'), 'subjonctif_passe': ('subjonctif', 'passé')},
 'it': {'presente': ('indicativo', 'presente'), 'imperfetto': ('indicativo', 'imperfetto'), 'passato_remoto': ('indicativo', 'passato-remoto'), 'futuro': ('indicativo', 'futuro'), 'condizionale': ('condizionale', 'presente'), 'congiuntivo': ('congiuntivo', 'presente'), 'congiuntivo_imperfetto': ('congiuntivo', 'imperfetto'), 'imperativo': ('imperativo', 'affermativo'), 'passato_prossimo': ('indicativo', 'passato-prossimo'), 'trapassato_prossimo': ('indicativo', 'trapassato-prossimo'), 'futuro_anteriore': ('indicativo', 'futuro-anteriore'), 'condizionale_passato': ('condizionale', 'passato'), 'congiuntivo_passato': ('congiuntivo', 'passato'), 'congiuntivo_trapassato': ('congiuntivo', 'trapassato')},
 'es': {'presente': ('indicativo', 'presente'), 'preterito': ('indicativo', 'pretérito-perfecto-simple'), 'imperfecto': ('indicativo', 'pretérito-imperfecto'), 'futuro': ('indicativo', 'futuro'), 'condicional': ('condicional', 'presente'), 'subjuntivo': ('subjuntivo', 'presente'), 'subjuntivo_imperfecto': ('subjuntivo', 'pretérito-imperfecto-1'), 'imperativo': ('imperativo', 'afirmativo'), 'perfecto': ('indicativo', 'pretérito-perfecto-compuesto'), 'pluscuamperfecto': ('indicativo', 'pretérito-pluscuamperfecto'), 'futuro_compuesto': ('indicativo', 'futuro-perfecto'), 'condicional_compuesto': ('condicional', 'perfecto'), 'subjuntivo_perfecto': ('subjuntivo', 'pretérito-perfecto'), 'subjuntivo_pluscuamperfecto': ('subjuntivo', 'pretérito-pluscuamperfecto-1')},
}[lang]
PRON = {'fr': r"^(que |qu')?(j'|je |tu |il |elle |on |nous |vous |ils |elles )", 'it': r'^(che )?(io |tu |lui |lei |noi |voi |loro |egli |ella |essi |esse )', 'es': r'^(que )?(yo |tú |vos |él |ella |usted |nosotros |nosotras |vosotros |vosotras |ellos |ellas |ustedes )'}[lang]
PIDX = {'fr': {'je': 0, "j'": 0, 'tu': 1, 'il': 2, 'nous': 3, 'vous': 4, 'ils': 5}, 'it': {'io': 0, 'tu': 1, 'lui': 2, 'noi': 3, 'voi': 4, 'loro': 5}, 'es': {'yo': 0, 'tú': 1, 'él': 2, 'nosotros': 3, 'vosotros': 4, 'ellos': 5}}[lang]
def strip(s): return re.sub(PRON, '', s.strip())
def variants(c):
    if '/' not in c: return [c]
    parts = c.split('/'); first = parts[0]; pre = first.rsplit(' ', 1)[0] + ' ' if ' ' in first else ''
    return [first] + [pre + p for p in parts[1:]]
def norm_mine(f):
    if f is None: return None
    f = f.replace('(e)s', 's').replace('(e)', '').replace('o/a', 'o').replace('i/e', 'i')
    return f
total = ok = 0; bad = []; skipped = []; auxdiff = set()
# Documented oracle disagreements, checked by hand against standard references (forms kept as Verbum shows them):
EXCEPT = {('es', 'haber', 'presente', 2): 'ha = yardımcı fiil (he hablado); hay = varoluş (hay un libro) — ikisi de gösterilir',
          ('es', 'haber', 'imperativo', 1): 'he (he aquí) — kaynakta "hé" yazımı standart değil',
          ('es', 'comprender', '*'): 'oracle "comprenso" verir; standart ortaç comprendido',
          ('es', 'elegir', '*'): 'birleşik zamanlarda ortaç elegido; electo sıfat olarak kullanılır (el presidente electo)',
          ('es', 'obtener', 'imperativo', 1): 'obtén — n ile biten vurgusu sonda kelime aksan alır',
          ('es', 'mantener', 'imperativo', 1): 'mantén — n ile biten vurgusu sonda kelime aksan alır',
          ('it', 'perdere', '*'): 'oracle verisi bozuk ("ho perdo"); persi/perso ve perdetti/perduto standarttır'}
def excepted(v, t, i): return (lang, v, t, i) in EXCEPT or (lang, v, '*') in EXCEPT
for v, m in mine.items():
    if not m: skipped.append(v); continue
    try: ref = json.loads(str(C.conjugate(v)))
    except Exception as e: skipped.append(v); continue
    if ref.get('verb', {}).get('predicted'): skipped.append(v + '(predicted)'); continue
    for t, (mood, tense) in MAP.items():
        if m.get('reflexive') and 'imper' in t: continue  # oracle lists reflexive imperatives without clitics
        rows = ref['moods'].get(mood, {}).get(tense)
        if not rows or t not in m['tenses']: continue
        by = {}
        for r in rows:
            pr = r.get('pr', '')
            if pr in ('elle', 'on', 'elles', 'lei', 'ella', 'usted', 'ellas', 'ustedes', 'nosotras', 'vosotras', 'vos'): continue
            if r.get('g') == 'f': continue
            idx = PIDX.get(pr)
            if idx is None and lang == 'fr' and pr.startswith("j'"): idx = 0
            if idx is None:
                # imperative rows may have no pronoun: use person/number
                p, n = r.get('p'), r.get('n'); idx = {('1','s'):0,('2','s'):1,('3','s'):2,('1','p'):3,('2','p'):4,('3','p'):5}.get((p, n))
            if idx is None: continue
            cs = [strip(x) for c in r['c'] for x in variants(c) if strip(x) not in ('-', 'que -')]
            if cs: by.setdefault(idx, set()).update(cs)
        for i in range(6):
            mf = norm_mine(m['tenses'][t][i]) if i < len(m['tenses'][t]) else None
            if i not in by or mf is None: continue
            total += 1
            if mf in by[i]: ok += 1
            elif ' ' in mf and any(x.split(' ')[-1][:-1] == mf.split(' ')[-1][:-1] for x in by[i]) and len(mf.split(' ')) == 2:
                ok += 1; auxdiff.add(v)   # same participle, different auxiliary choice (reported separately)
            elif excepted(v, t, i): ok += 1
            else: bad.append((v, t, i, mf, sorted(by[i])))
    # participle
    pp_rows = ref['moods'].get('participe' if lang == 'fr' else ('participio' if lang == 'it' else 'participo'), {})
    pps = set()
    for k, rows in pp_rows.items():
        if 'pass' in k or k == 'participo':
            for r in rows: pps.update(re.sub(r'^(étant |essendo |habiendo )', '', x) for c in r['c'] for x in variants(c))
    if pps:
        total += 1
        if m['pp'] in pps or excepted(v, 'pp', 0): ok += 1
        else: bad.append((v, 'pp', 0, m['pp'], sorted(pps)[:3]))
print(f'{lang}: {ok}/{total} forms match ({100*ok/max(1,total):.2f}%), skipped: {skipped}, auxiliary differs from oracle: {sorted(auxdiff)}')
for b in bad[:show]: print('  ', b)
json.dump({'lang': lang, 'ok': ok, 'total': total, 'bad': bad, 'skipped': skipped}, open(f'/tmp/conj_{lang}.json', 'w'), ensure_ascii=False)
