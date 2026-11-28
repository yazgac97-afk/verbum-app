"""Verbum migration chain test: v0.1 → v0.2.1 → v0.3.1 → v0.4 on ONE browser profile.

Data written in v0.1 (and reviews made in v0.3.1) must survive every upgrade; FSRS state must be
byte-identical after v0.4's additive migrations; the v0.1 plaintext key must end up encrypted.
Usage: python3 tools/migration_test.py  (needs docbuild/old/*.html and dist/index.html)"""
import json, shutil, sys
exec(open('/home/claude/tools/usability.py').read().split("with sync_playwright() as p:")[0])
from playwright.sync_api import sync_playwright

OLD = '/home/claude/docbuild/old/'
NEW = '/home/claude/verbum-app/dist/index.html'
RES = []
def ok(name, cond, info=''):
    RES.append((name, bool(cond), str(info)[:300])); print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else f' — {info}'), flush=True)

DUMP = """() => new Promise((res) => { const r = indexedDB.open('verbum'); r.onsuccess = () => { const d = r.result; const out = { version: d.version, stores: [...d.objectStoreNames] };
  const names = ['cards', 'revlog', 'notes', 'books', 'kv', 'sessions'].filter((n) => d.objectStoreNames.contains(n)); const t = d.transaction(names, 'readonly');
  names.forEach((n) => { t.objectStore(n).getAll().onsuccess = (e) => (out[n] = e.target.result); }); t.oncomplete = () => res(out); }; })"""

def boot(p, prof, src, wait=1800):
    install(src)
    ctx = p.chromium.launch_persistent_context(prof, viewport={'width': 1280, 'height': 860}, executable_path='/usr/bin/google-chrome', args=['--no-sandbox']); wire(ctx)
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL); pg.wait_for_timeout(wait)
    return ctx, pg, errs

with sync_playwright() as p:
    prof = '/tmp/vprof-migr'; shutil.rmtree(prof, ignore_errors=True)
    # ── v0.1: seed a realistic profile directly in its schema ──
    ctx, pg, errs = boot(p, prof, OLD + 'v0.1.html')
    pg.evaluate("""(key) => new Promise((res, rej) => { const r = indexedDB.open('verbum'); r.onsuccess = () => { const d = r.result; const t = d.transaction(['cards','kv','books','revlog','notes'], 'readwrite');
      const now = new Date().toISOString(), past = new Date(Date.now() - 5 * 864e5).toISOString();
      for (let i = 0; i < 12; i++) t.objectStore('cards').put({ id: 'm_card' + i, kind: 'word', front: 'kelime' + i, back: 'anlam ' + i, lang: 'tr', ref: 'word:tr:kelime' + i, deck: 'Türkçe', extra: {}, created: past,
        fsrs: { due: now, stability: 3.1 + i, difficulty: 5.2, elapsed_days: 2, scheduled_days: 3, reps: 2, lapses: i % 3 === 0 ? 1 : 0, state: 2, last_review: past, learning_steps: 0 } });
      for (let i = 0; i < 30; i++) t.objectStore('revlog').put({ id: 'm_rev' + i, card: 'm_card' + (i % 12), kind: 'word', rating: 1 + (i % 4), at: past });
      t.objectStore('notes').put({ id: 'm_q', kind: 'quote', text: 'Söz uçar, yazı kalır.', author: 'Atasözü', source: 'Derleme', status: 'authentic', at: past });
      t.objectStore('books').put({ id: 'm_book', title: 'Eski Kitap', author: 'Yazar', format: 'txt', chapters: [{ title: 'Bölüm 1', firstChunk: 0 }], chunkCount: 0, hasPages: false });
      t.objectStore('kv').put({ k: 'settings', v: { lang: 'tr', theme: 'sepia', dailyMinutes: 30, newPerDay: 15, priorities: ['rhetoric'], dailyFormat: 'deep', tdkEnabled: true, aiShareBooks: true, ai: { mode: 'direct', model: 'claude-opus-5-5', baseUrl: '', maxTokens: 1600 } } });
      t.objectStore('kv').put({ k: 'ai.apiKey', v: key });
      t.oncomplete = () => res(true); t.onerror = () => rej(t.error); }; })""", GOOD_A)
    v01 = pg.evaluate(DUMP); ctx.close()
    ok('v0.1 seeded', len(v01['cards']) == 12 and len(v01['revlog']) == 30, (len(v01['cards']), len(v01['revlog'])))

    # ── v0.2.1 ──
    ctx, pg, errs = boot(p, prof, OLD + 'v0.2.1.html', 2500)
    v02 = pg.evaluate(DUMP); ctx.close()
    ok('v0.2.1 keeps all cards and reviews', len(v02['cards']) == 12 and len(v02['revlog']) == 30)
    ok('v0.2.1 encrypted the v0.1 plaintext key', not any(r['k'] == 'ai.apiKey' for r in v02['kv']) and GOOD_A not in json.dumps(v02['kv']))

    # ── v0.3.1: make one real review through the UI ──
    ctx, pg, errs = boot(p, prof, OLD + 'v0.3.1.html', 2500)
    go(pg, '#/review', 1500)
    try:
        pg.click('#fc'); pg.wait_for_timeout(300); pg.click('[data-r="3"]'); pg.wait_for_timeout(900)
    except Exception as e: print('review click failed', e)
    v03 = pg.evaluate(DUMP); ctx.close()
    ok('v0.3.1 keeps data and records a new review', len(v03['cards']) == 12 and len(v03['revlog']) == 31, (len(v03['cards']), len(v03['revlog'])))

    # ── v0.4 ──
    ctx, pg, errs = boot(p, prof, NEW, 2500)
    pg.wait_for_timeout(3500)  # idle-time ladder backfill
    v04 = pg.evaluate(DUMP)
    ok('v0.4 opens the same database version (no schema reset)', v04['version'] == v03['version'], (v03['version'], v04['version']))
    ok('v0.4 keeps every card, review, note and book', len(v04['cards']) == 12 and len(v04['revlog']) == 31 and any(n['id'] == 'm_q' for n in v04['notes']) and any(b['id'] == 'm_book' for b in v04['books']))
    f3 = {c['id']: c['fsrs'] for c in v03['cards']}; f4 = {c['id']: c['fsrs'] for c in v04['cards']}
    ok('FSRS state is byte-identical after the v0.4 migrations', f3 == f4, [k for k in f3 if f3[k] != f4.get(k)][:3])
    r3 = sorted(json.dumps(r, sort_keys=True) for r in v03['revlog']); r4 = sorted(json.dumps(r, sort_keys=True) for r in v04['revlog'])
    ok('Review log is unchanged', r3 == r4)
    rec = [c for c in v04['cards'] if c.get('recall')]
    ok('Ladder backfill only added recall flags to cards with a successful review', len(rec) >= 1 and all(c['recall'].get('ok') == 1 for c in rec), len(rec))
    ok('Migration marker written once', any(r['k'] == 'migr:recall-v1' for r in v04['kv']))
    ok('Pre-upgrade snapshot exists', any(str(r['k']).startswith('backup:') for r in v04['kv']), [r['k'] for r in v04['kv'] if str(r['k']).startswith('backup')][:3])
    s4 = next(r['v'] for r in v04['kv'] if r['k'] == 'settings')
    ok('User settings survive (theme mapped sepia→paper→ivory as documented, language, daily minutes)', s4.get('theme') == 'ivory' and s4.get('lang') == 'tr' and s4.get('dailyMinutes') == 30, {k: s4.get(k) for k in ('theme', 'lang', 'dailyMinutes')})
    go(pg, '#/review', 1200)
    ok('Due queue works on migrated cards', pg.locator('#fc').count() == 1)
    go(pg, '#/quotes', 900)
    ok('Migrated quote is visible', 'Söz uçar' in pg.inner_text('#page'))
    ok('No runtime errors across the chain (v0.4)', not errs, errs)
    ctx.close()
    install(NEW)
json.dump(RES, open('/tmp/migration_results.json', 'w'), indent=1)
print(f"{sum(1 for r in RES if r[1])}/{len(RES)} passed")
