"""Quick visual check: python3 vshot.py <WxH> <theme> <out-prefix> route1 route2 ... (routes may be '!js' or 'click:sel')
Uses a demo profile (/tmp/vprof-v04) seeded with docbuild/seed.json and the imported book from /tmp/vprof-ai."""
import sys, json, os, shutil
exec(open('/home/claude/tools/usability.py').read().split("with sync_playwright() as p:")[0])
from playwright.sync_api import sync_playwright
size, theme, pre, routes = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4:]
w, h = map(int, size.split('x')); mob = w < 700
PROF = '/tmp/vprof-v04'
fresh = not os.path.exists(PROF)
if fresh: shutil.copytree('/tmp/vprof-ai', PROF); [os.remove(os.path.join(PROF, f)) for f in os.listdir(PROF) if f.startswith('Singleton')]
for f in os.listdir(PROF):
    if f.startswith('Singleton'): os.remove(os.path.join(PROF, f))
SEED = json.load(open('/home/claude/docbuild/seed.json'))
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(PROF, viewport={'width': w, 'height': h}, device_scale_factor=1.5 if mob else 1, is_mobile=mob, has_touch=mob, executable_path='/usr/bin/google-chrome', args=['--no-sandbox']); wire(ctx)
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL); pg.wait_for_timeout(1200)
    if fresh:
        pg.evaluate("""(seed) => new Promise((res) => { const r = indexedDB.open('verbum'); r.onsuccess = () => { const d = r.result; const t = d.transaction(['cards','revlog','notes','sessions'], 'readwrite');
          t.objectStore('sessions').getAll().onsuccess = (e) => e.target.result.filter(s => s.kind === 'mentor' || s.kind === 'panel').forEach(s => t.objectStore('sessions').delete(s.id));
          t.objectStore('cards').clear(); t.objectStore('revlog').clear(); t.objectStore('notes').clear();
          for (const k of ['cards','revlog','notes','sessions']) for (const x of seed[k]) t.objectStore(k).put(x); t.oncomplete = () => res(true); }; })""", SEED)
    pg.evaluate("""(theme) => new Promise((res) => { const r = indexedDB.open('verbum'); r.onsuccess = () => { const t = r.result.transaction('kv', 'readwrite'); const st = t.objectStore('kv'); st.get('settings').onsuccess = (e) => { const v = e.target.result.v; v.theme = theme; v.lang = 'tr'; v.aiPanel = { ...(v.aiPanel || {}), open: false }; st.put({ k: 'settings', v }); }; t.oncomplete = () => res(true); }; })""", theme)
    pg.reload(); pg.wait_for_timeout(1300)
    i = 0
    for r in routes:
        if r.startswith('!'): pg.evaluate(r[1:]); pg.wait_for_timeout(500); continue
        if r.startswith('click:'): pg.click(r[6:]); pg.wait_for_timeout(600); pg.screenshot(path=f'{pre}_{i}.png'); i += 1; continue
        if r.startswith('key:'): pg.keyboard.press(r[4:]); pg.wait_for_timeout(500); continue
        full = r.endswith('@full'); r = r.replace('@full', '')
        go(pg, '#/' + r, 1300)
        ov = pg.evaluate("document.documentElement.scrollWidth - innerWidth")
        pg.screenshot(path=f'{pre}_{i}.png', full_page=full); print(i, r, 'OVERFLOW ' + str(ov) if ov > 1 else 'ok'); i += 1
    print('errors', errs[:4]); ctx.close()
