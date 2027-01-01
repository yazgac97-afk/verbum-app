import json, sys
exec(open('/home/claude/tools/usability.py').read().split("with sync_playwright() as p:")[0])
from playwright.sync_api import sync_playwright
ROUTES = ['today','today/customise','speak','speak/t/komite','konus','ikna','ikna/fw/prep','ikna/itiraz','ikna/guclu','ikna/ilke/somut','akici','akici/tabu','akici/golge','akici/oku','dogru','dogru/bozuk','dogru/soyleyis','dogru/ifade','dogru/quiz','dogru/soyle','dogru/kullan','hazirlik','plan','connections','connections/empati/tr','drills/agility','commlab/listening','academy/course/tr-fransiz','academy/course/en-academic','gym/play/daily/all','explore','practice','learn','knowledge','growth','about/rhetoric','about/review','lessons','lessons/vocab','lessons/rhetoric/toulmin','lessons/zarif/connectors','drills','drills/zarif','drills/translate','drills/history','lexicon','lexicon/melancholy/en','atlas','atlas/melancholy/en','atlas/tools','academy','academy/daily','rhetoric','rhetoric/device/anaphora','rhetoric/engine','rhetoric/argument','eloquence','eloquence/challenge','eloquence/replace','eloquence/drill/1','commlab','persuasion','library','masterclass','masterclass/lowndes','masterclass/yes','masterclass/library','masterclass/lowndes/45','masterclass/yes/35','masterclass/lab','masterclass/lab/contact','mentor','gym','gym/play/mixed/all','review','review/browse','quotes','collections','collections/phrases','progress','settings','appearance','aisettings'] + ['la/fr/home', 'la/fr/words', 'la/fr/discover/freq/0', 'la/fr/discover/curated', 'la/fr/dict/maison', 'la/fr/grammar', 'la/fr/grammar/subj-present', 'la/es/conj/table/tener', 'la/it/conj/compare', 'la/it/conj/drill', 'la/fr/sentences', 'la/fr/sentences/order', 'la/fr/listen/cafe', 'la/fr/listen/dictation', 'la/fr/pron/nasal', 'la/fr/speak', 'la/fr/translate', 'la/it/reading/r-b1', 'la/es/idioms', 'la/fr/etym', 'la/fr/culture', 'la/fr/pro', 'la/fr/practice', 'la/fr/placement', 'la/en/professor', 'la/fr/review', 'la/fr/notebook', 'la/fr/progress', 'la/fr/settings', 'poly', 'poly/compare', 'poly/romance', 'poly/romance/sound', 'poly/falsefriends', 'poly/etym', 'poly/packs', 'pro', 'pro/compare', 'pro/studio']
SIZES = [(int(x.split('x')[0]), int(x.split('x')[1])) for x in (sys.argv[1] if len(sys.argv) > 1 else '360x780,412x915,915x412,690x840,884x1000').split(',')]
JS = r"""() => {
  const W = document.documentElement.clientWidth, H = innerHeight, out = [];
  const scroller = (e) => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) { const cs = getComputedStyle(p); if (/(auto|scroll)/.test(cs.overflowX) && p.scrollWidth > p.clientWidth + 1) return p; } return null; };
  const clipped = (e) => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) { const cs = getComputedStyle(p); if (/(hidden|clip)/.test(cs.overflowX)) return p; } return null; };
  const name = (e) => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '');
  const vis = (e) => { const cs = getComputedStyle(e); return cs.visibility !== 'hidden' && cs.display !== 'none' && e.getClientRects().length; };
  const root = document.querySelector('#page');
  if (document.documentElement.scrollWidth > W + 1) out.push(['DOC-OVERFLOW', document.documentElement.scrollWidth - W]);
  for (const e of root.querySelectorAll('*')) {
    if (!vis(e)) continue;
    const r = e.getBoundingClientRect(); if (r.width === 0 || r.height === 0) continue;
    if ((r.right > W + 1 || r.left < -1) && !scroller(e) && !e.closest('.graph-wrap,svg,.flash')) {
      const c = clipped(e);
      out.push([c ? 'CLIPPED-OFFSCREEN' : 'OFFSCREEN', name(e), Math.round(r.left), Math.round(r.right), (e.textContent || '').trim().slice(0, 30)]);
    }
    // text cut inside its own box (no ellipsis)
    const cs = getComputedStyle(e);
    if (/(hidden|clip)/.test(cs.overflowX) && e.scrollWidth > e.clientWidth + 2 && cs.textOverflow !== 'ellipsis' && !e.matches('.progress, .bars, .graph-wrap, .flash-wrap, .chip, .seg, .sr-only, img, svg *') && e.children.length < 40)
      out.push(['TEXT-CUT', name(e), e.scrollWidth - e.clientWidth, (e.textContent || '').trim().slice(0, 30)]);
    // element wider than its parent box (overlaps siblings) — leaf-ish elements only
    const p = e.parentElement;
    if (p && p !== root && e.children.length < 6) { const pr = p.getBoundingClientRect(); const pcs = getComputedStyle(p);
      if (r.right > pr.right + 4 && !/(auto|scroll)/.test(pcs.overflowX) && !scroller(e) && getComputedStyle(e).position !== 'absolute' && getComputedStyle(e).position !== 'fixed' && !e.closest('svg,.graph-wrap,.tabs,.seg,.flash'))
        out.push(['SPILL', name(e), 'past ' + name(p), Math.round(r.right - pr.right), (e.textContent || '').trim().slice(0, 30)]); }
  }
  // content hidden behind the mobile tab bar at the end of the page
  const tabs = document.querySelector('.mobile-tabs');
  if (tabs && vis(tabs)) { window.scrollTo(0, 1e9); const t = tabs.getBoundingClientRect().top; const last = [...root.querySelectorAll('button, a, input, textarea, p, h1, h2, h3, li')].filter(vis).map(x => x.getBoundingClientRect().bottom); const mb = Math.max(0, ...last); if (mb > t + 2) out.push(['UNDER-TABS', Math.round(mb - t)]); window.scrollTo(0, 0); }
  // tap targets
  const small = [...root.querySelectorAll('button, a, input, select')].filter(vis).filter(b => { const lab = b.matches('input[type=checkbox],input[type=radio]') && b.closest('label'); const r = (lab || b).getBoundingClientRect(); return r.width > 0 && (r.height < 28 || r.width < 28) && !b.closest('p,li,.srcline,.prose,.ai-out'); }).length;
  if (small > 6) out.push(['SMALL-TAPS', small]);
  return out;
}"""
summary = {}
with sync_playwright() as p:
    install('/home/claude/verbum-app/dist/index.html')
    ctx = p.chromium.launch_persistent_context('/tmp/vprof-ai', viewport={'width': 412, 'height': 915}, device_scale_factor=2, is_mobile=True, has_touch=True, executable_path='/usr/bin/google-chrome', args=['--no-sandbox']); wire(ctx)
    pg = ctx.new_page(); pg.goto(URL); pg.wait_for_timeout(1200)
    for (w, h) in SIZES:
        pg.set_viewport_size({'width': w, 'height': h})
        for r in ROUTES:
            go(pg, '#/' + r, 650)
            iss = pg.evaluate(JS)
            if iss:
                summary.setdefault(r, {})[f'{w}x{h}'] = iss
                pg.screenshot(path=f"/home/claude/fitshots/{r.replace('/', '_')}-{w}x{h}.png")
    ctx.close()
json.dump(summary, open('/home/claude/fitshots/audit.json', 'w'), ensure_ascii=False, indent=1)
for r, d in summary.items():
    for s, iss in d.items():
        kinds = {}
        for i in iss: kinds.setdefault(i[0], []).append(i[1:])
        print(r, s, {k: (len(v), v[:2]) for k, v in kinds.items()})
