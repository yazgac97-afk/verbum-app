"""Route render-time / DOM-size baseline. Usage: python3 perf.py <app.html> <out.json> [--large]
Measures, per route, the time from a hash change until #page stops mutating for 200 ms (render + async
loads), the DOM element count and JS heap. Network sources are mocked like the usability suite."""
import sys, json, os, shutil, time
exec(open('/home/claude/tools/usability.py').read().split("with sync_playwright() as p:")[0])
from playwright.sync_api import sync_playwright
app, out = sys.argv[1], sys.argv[2]; large = '--large' in sys.argv
ROUTES = ['today', 'lexicon', 'lexicon/melancholy/en', 'academy', 'academy/course/en-precision', 'atlas/melancholy/en', 'rhetoric', 'eloquence', 'gym',
          'commlab', 'persuasion', 'masterclass', 'masterclass/lowndes', 'masterclass/library', 'masterclass/lowndes/1', 'library', 'quotes', 'collections',
          'mentor', 'review', 'review/browse', 'progress', 'settings', 'appearance', 'aisettings',
          'la/fr/home', 'la/fr/words', 'la/fr/discover/freq/0', 'la/es/conj/table/tener', 'la/it/grammar', 'la/fr/listen/cafe', 'la/fr/practice', 'la/fr/progress', 'poly', 'poly/compare', 'pro']
os.makedirs('/tmp/perfapp', exist_ok=True); shutil.copy(app, '/tmp/perfapp/index.html')
SEED = json.load(open('/home/claude/docbuild/seed.json'))
if large:  # 2,000 cards and ~20,000 review logs to expose list/query costs
    import copy, random
    random.seed(3); base = SEED['cards']; cards, rev = [], []
    for i in range(2000):
        c = copy.deepcopy(base[i % len(base)]); c['id'] = f'card_big{i}'; c['front'] = c['front'] + f' #{i}'; c['ref'] = c['ref'] + f'#{i}'; cards.append(c)
        for j in range(10): rev.append({'id': f'rev_big{i}_{j}', 'card': c['id'], 'kind': c['kind'], 'rating': random.choice([1, 3, 3, 3, 4]), 'at': f'2026-{random.randint(8,11):02d}-{random.randint(1,27):02d}T10:00:00.000Z', 'ms': 3000, 'state': 2, 'stability': 10})
    SEED = {**SEED, 'cards': cards, 'revlog': rev}
res = {'app': app, 'bytes': os.path.getsize(app), 'large': large, 'viewports': {}}
with sync_playwright() as p:
    for vw, (w, h, mob) in {'desktop': (1440, 900, False), 'cover': (412, 915, True)}.items():
        prof = f'/tmp/vprof-perf-{vw}'; shutil.rmtree(prof, ignore_errors=True)
        ctx = p.chromium.launch_persistent_context(prof, viewport={'width': w, 'height': h}, is_mobile=mob, has_touch=mob, executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--enable-precise-memory-info']); wire(ctx)
        pg = ctx.new_page(); pg.goto('file:///tmp/perfapp/index.html'); pg.wait_for_timeout(1500)
        pg.evaluate("""(seed) => new Promise((res) => { const r = indexedDB.open('verbum'); r.onsuccess = () => { const d = r.result; const names = ['cards','revlog','notes','sessions'].filter(n => d.objectStoreNames.contains(n)); const t = d.transaction(names, 'readwrite');
          for (const k of names) for (const x of seed[k]) t.objectStore(k).put(x); t.oncomplete = () => res(true); }; })""", SEED)
        pg.evaluate("""() => new Promise((res) => { const r = indexedDB.open('verbum'); r.onsuccess = () => { const t = r.result.transaction('kv', 'readwrite'); const st = t.objectStore('kv'); st.get('settings').onsuccess = (e) => { const v = (e.target.result && e.target.result.v) || {}; v.onboarded = true; v.aiPanel = { ...(v.aiPanel || {}), open: false }; st.put({ k: 'settings', v }); }; t.oncomplete = () => res(true); }; })""")
        t0 = time.time(); pg.reload(); pg.wait_for_selector('#page > *'); boot = round((time.time() - t0) * 1000)
        pg.wait_for_timeout(800)
        rows = []
        for r in ROUTES:
            ms = pg.evaluate("""(route) => new Promise((res) => { const page = document.getElementById('page'); let last = performance.now(); const t0 = performance.now();
              const mo = new MutationObserver(() => { last = performance.now(); }); mo.observe(page, { childList: true, subtree: true, characterData: true, attributes: true });
              location.hash = '#/' + route; const tick = () => { if (performance.now() - last > 200) { mo.disconnect(); res(Math.round(last - t0)); } else setTimeout(tick, 25); }; setTimeout(tick, 60); })""", r)
            nodes = pg.evaluate("document.getElementById('page').getElementsByTagName('*').length")
            heap = pg.evaluate("performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null")
            rows.append({'route': r, 'ms': ms, 'nodes': nodes, 'heapMB': heap})
        res['viewports'][vw] = {'bootMs': boot, 'routes': rows}
        ctx.close()
json.dump(res, open(out, 'w'), indent=1)
for vw, d in res['viewports'].items():
    print(vw, 'boot', d['bootMs'], 'ms'); print('  ' + ' | '.join(f"{r['route']}:{r['ms']}ms/{r['nodes']}n" for r in d['routes']))
