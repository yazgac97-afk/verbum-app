"""WCAG 2.2 contrast report for every theme (normal and high contrast), computed from the live CSS tokens."""
import json, sys
from playwright.sync_api import sync_playwright
APP = 'file:///home/claude/verbum-app/dist/index.html'
JS = """(theme) => { const root = document.documentElement; root.dataset.theme = theme;
  const probe = (v) => { const d = document.createElement('div'); d.style.color = `var(${v})`; document.body.appendChild(d); const c = getComputedStyle(d).color; d.remove(); return c; };
  const out = {}; for (const v of ['--bg','--surface','--surface-2','--sidebar','--ink','--ink-2','--ink-3','--ink-4','--accent','--accent-ink','--accent-text','--ok','--warn','--bad','--brand','--line-strong']) out[v] = probe(v); return out; }"""
def parse(c):
    import re
    if c.startswith('color(srgb'):
        r, g, b = [float(x) for x in re.findall(r'[0-9.]+', c)[:3]]; return (r, g, b)
    nums = [float(x) for x in re.findall(r'[0-9.]+', c)[:3]]; return tuple(n / 255 for n in nums)
def lum(rgb): return sum(w * (v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4) for w, v in zip((0.2126, 0.7152, 0.0722), rgb))
def cr(a, b): la, lb = sorted((lum(parse(a)), lum(parse(b))), reverse=True); return round((la + 0.05) / (lb + 0.05), 2)
PAIRS = [('--ink', '--bg', 4.5), ('--ink-2', '--bg', 4.5), ('--ink-3', '--bg', 4.5), ('--ink-3', '--surface', 4.5), ('--ink-4', '--surface', 3.0), ('--accent-text', '--surface', 4.5), ('--accent-ink', '--accent', 4.5), ('--ok', '--surface', 3.0), ('--bad', '--surface', 3.0), ('--warn', '--surface', 3.0), ('--line-strong', '--surface', 1.3)]
rows = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox']); pg = b.new_page(); pg.goto(APP); pg.wait_for_timeout(800)
    for contrast in ('normal', 'high'):
        pg.evaluate(f"document.documentElement.dataset.contrast='{contrast}'")
        for th in ('graphite', 'amoled', 'navy', 'forest', 'bronze', 'ivory', 'obsidian', 'terminal', 'terminal-light', 'terminal:amber', 'terminal:green', 'terminal-light:amber', 'terminal-light:green', 'tradermath', 'sepia'):
            base, _, acc = th.partition(':')
            pg.evaluate(f"document.documentElement.dataset.termAccent='{acc or 'cyan'}'")
            c = pg.evaluate(JS, base)
            for fg, bg, need in PAIRS:
                v = cr(c[fg], c[bg]); rows.append({'theme': th, 'contrast': contrast, 'pair': f'{fg} on {bg}', 'ratio': v, 'min': need, 'ok': v >= need})
    b.close()
json.dump(rows, open(sys.argv[1] if len(sys.argv) > 1 else '/tmp/contrast.json', 'w'), indent=1)
bad = [r for r in rows if not r['ok']]
print(len(rows), 'checks,', len(bad), 'below target')
for r in bad: print(' ', r['theme'], r['contrast'], r['pair'], r['ratio'], '<', r['min'])
