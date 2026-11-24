import sys
exec(open('/home/claude/tools/usability.py').read().split("with sync_playwright() as p:")[0])
from playwright.sync_api import sync_playwright
routes = sys.argv[1].split('|'); w, h = map(int, sys.argv[2].split('x')); pre = sys.argv[3]
mob = w < 700
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context('/tmp/vprof-ai', viewport={'width': w, 'height': h}, device_scale_factor=1, is_mobile=mob, has_touch=mob, executable_path='/usr/bin/google-chrome', args=['--no-sandbox']); wire(ctx)
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL); pg.wait_for_timeout(1000)
    for i, r in enumerate(routes):
        if r.startswith('!'): pg.evaluate(r[1:]); pg.wait_for_timeout(500); continue
        go(pg, '#/' + r, 1200)
        ov = pg.evaluate("document.documentElement.scrollWidth - innerWidth")
        pg.screenshot(path=f'{pre}_{i}.png')
        print(i, r, 'overflow', ov)
    print('errors', errs)
    ctx.close()
