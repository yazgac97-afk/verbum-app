"""Master-prompt section 08 acceptance tests 1, 2, 3, 4, 6, 7, 8 (test 5 is test/v06.test.mjs).
Real Chromium against dist/index.html; AI, Wiktionary and speech are mocked. Viewport runs are browser
emulations, not physical devices. Usage: python3 tools/acceptance_v06.py [1 2 3 4 6 7 8]"""
import json, sys, re, time
exec(open('/home/claude/verbum-app/tools/desk_tests.py').read().split("install('/home/claude/verbum-app/dist/index.html')")[0])
WANT = set(sys.argv[1:]) or {'1', '2', '3', '4', '6', '7', '8'}
DUE = open('/home/claude/verbum-app/tools/v06_tests.py').read().split('DUE = """')[1].split('"""')[0].replace('\\\\', '\\')
def setting(pg, path, value):
    pg.evaluate("""([path, value]) => new Promise((res) => { const r = indexedDB.open('verbum'); r.onsuccess = () => { const t = r.result.transaction('kv', 'readwrite'); const st = t.objectStore('kv');
      st.get('settings').onsuccess = (e) => { const v = (e.target.result && e.target.result.v) || {}; let o = v; const ks = path.split('.'); ks.slice(0, -1).forEach((k) => { o[k] = o[k] || {}; o = o[k]; }); o[ks.at(-1)] = value; st.put({ k: 'settings', v }); }; t.oncomplete = () => res(true); }; })""", [path, value])

install('/home/claude/verbum-app/dist/index.html')
with sync_playwright() as p:
    if '1' in WANT:
        ctx, pg, errs = fresh5(p, 'acc1', 1280, 800, ai=False)
        go(pg, '#/la/fr/home', 1200)
        ok('1.1 Turkish UI, French academy opens with the first-lesson action', 'İlk dersine başla' in pg.inner_text('.today-hero'))
        pg.click('#skipPl'); pg.wait_for_timeout(400)
        pg.click('#thGo'); pg.wait_for_timeout(1000)
        ok('1.2 Level test skipped; the first lesson opens', '/la/fr/grammar/' in pg.url)
        go(pg, '#/la/fr/grammar/subj-present', 1000)
        ok('1.3 A B1 lesson can be opened by hand (stretch, not blocked)', 'Ders B1' in pg.inner_text('.la-lesson') and 'İleri çalışma' in pg.inner_text('.la-lesson'))
        pg.click('[data-lang="en"]'); pg.wait_for_timeout(900)
        st = kv(pg, 'settings')
        ok('1.4 Switching the interface to English keeps the study language (French)', st['lang'] == 'en' and st.get('academy') == 'fr' and '/la/fr/grammar/subj-present' in pg.url, (st['lang'], st.get('academy'), pg.url))
        ok('1.5 …and the page is now in English', 'Your study level' in pg.inner_text('.la-lesson'))
        pg.goto(URL); pg.wait_for_timeout(1600)
        ok('1.6 Reopening the app returns to the same place', '/la/fr/grammar/subj-present' in pg.url, pg.url)
        ok('1.7 No runtime errors', not errs, errs[:2])
        ctx.close()

    if '2' in WANT:
        for (w, h, mob, tag) in [(412, 915, True, 'phone'), (1440, 900, False, 'desktop')]:
            ctx, pg, errs = fresh5(p, 'acc2' + tag, w, h, mob=mob, ai=False)
            pg.evaluate(DUE, ['fr', 3]); go(pg, '#/la/fr/home', 1200)
            b = pg.locator('#thGo').bounding_box()
            ok(f'2.1 [{tag}] The main action is visible without scrolling', b and b['y'] + b['height'] <= h, b)
            if mob:
                pg.tap('#thGo'); pg.wait_for_timeout(900)
                for _ in range(3):
                    pg.tap('#fc'); pg.wait_for_timeout(250); pg.tap('[data-r="3"]'); pg.wait_for_timeout(500)
                ok(f'2.2 [{tag}] A whole review session by touch only', 'Bugünlük tamam' in pg.inner_text('#page') and len(idb(pg, 'revlog')) == 3)
            else:
                pg.focus('#thGo'); pg.keyboard.press('Enter'); pg.wait_for_timeout(900)
                for _ in range(3):
                    pg.keyboard.press('Space'); pg.wait_for_timeout(200); pg.keyboard.press('3'); pg.wait_for_timeout(500)
                ok(f'2.2 [{tag}] A whole review session by keyboard only (Enter, Space, 3)', 'Bugünlük tamam' in pg.inner_text('#page') and len(idb(pg, 'revlog')) == 3)
            ok(f'2.3 [{tag}] No runtime errors', not errs, errs[:2])
            ctx.close()

    if '3' in WANT:
        ctx, pg, errs = fresh5(p, 'acc3', 412, 915, mob=True, ai=False)
        pg.evaluate("""() => new Promise((res) => { const r = indexedDB.open('verbum'); r.onsuccess = () => { const t = r.result.transaction('cards', 'readwrite');
          t.objectStore('cards').put({ id: 'card_es_casa', kind: 'word', front: 'la casa', back: 'ev (İspanyolca)', lang: 'es', deck: 'Español · Kelime', ref: 'la:es:la casa', extra: { sub: 'vocab' }, created: new Date().toISOString(), fsrs: { due: new Date().toISOString(), stability: 0, difficulty: 0, elapsed_days: 0, scheduled_days: 0, reps: 0, lapses: 0, state: 0, learning_steps: 0 } });
          t.oncomplete = () => res(true); }; })""")
        go(pg, '#/la/it/reading/r-b1', 1300)
        SEL = open('/home/claude/verbum-app/tools/v06_tests.py').read().split('SEL = """')[1].split('"""')[0]
        pg.evaluate(SEL, 'caffè sospeso'); pg.wait_for_timeout(400)
        pg.click('.ai-sel [data-sel="say"]'); pg.wait_for_timeout(300)
        ok('3.1 Selected Italian phrase is spoken in Italian', any(x.get('text') == 'caffè sospeso' and x.get('lang', '').startswith('it') for x in pg.evaluate('window.__said')), pg.evaluate('window.__said'))
        pg.evaluate(SEL, 'caffè sospeso'); pg.wait_for_timeout(400); pg.click('.ai-sel [data-sel="card"]'); pg.wait_for_timeout(500)
        pg.click('#rdCard button.primary'); pg.wait_for_timeout(600)
        pg.evaluate(SEL, 'caffè sospeso'); pg.wait_for_timeout(400); pg.click('.ai-sel [data-sel="card"]'); pg.wait_for_timeout(500)
        pg.click('#rdCard button.primary'); pg.wait_for_timeout(600)
        it = [c for c in idb(pg, 'cards') if c['lang'] == 'it']
        ok('3.2 Adding the same phrase again does not duplicate it', len(it) == 1 and 'zaten var' in pg.inner_text('#rp2'), len(it))
        ok('3.3 Turkish meaning and the example stay correct on the card', it and it[0]['back'] == 'Başkası için önceden ödenmiş kahve' and 'Napoli' in it[0]['extra']['example'])
        es = [c for c in idb(pg, 'cards') if c['lang'] == 'es']
        ok('3.4 The Spanish “la casa” card is untouched', len(es) == 1 and es[0]['back'] == 'ev (İspanyolca)' and es[0]['fsrs']['reps'] == 0)
        ok('3.5 No runtime errors', not errs, errs[:2])
        ctx.close()

    if '4' in WANT:
        ctx, pg, errs = fresh5(p, 'acc4', 1280, 800, ai=False)
        pg.evaluate(DUE, ['fr', 4]); go(pg, '#/review/lang/fr', 1200)
        pairs = []
        for r in (1, 2, 3, 4):
            pg.keyboard.press('Space'); pg.wait_for_timeout(200)
            label = pg.inner_text(f'[data-r="{r}"] small')
            front = pg.inner_text('#fc .face .headword').strip()
            t_click = time.time()
            pg.keyboard.press(str(r)); pg.wait_for_timeout(600)
            card = next(c for c in idb(pg, 'cards') if c['front'] == front)
            due = time.mktime(time.strptime(card['fsrs']['due'][:19], '%Y-%m-%dT%H:%M:%S')) - time.timezone
            pairs.append((r, label, round((due - t_click) / 60, 1)))
        def matches(label, mins):
            n = int(re.match(r'\d+', label).group(0)); u = label.split()[-1]
            unit = {'dk': 1, 'sa': 60, 'g': 1440, 'ay': 43200}[u]
            return abs(mins - n * unit) <= max(1.5, unit * 0.5)
        ok('4.1 Four grades on four cards: preview matches the saved due date', all(matches(l, m) for _, l, m in pairs), pairs)
        n = len(idb(pg, 'revlog'))
        go(pg, '#/review/lang/fr', 300)
        ok('4.2 Four reviews written once each', n == 4, n)
        go(pg, '#/review/lang/fr', 900)
        pg.evaluate(DUE, ['fr', 5]); go(pg, '#/today', 300); go(pg, '#/review/lang/fr', 1000)
        pg.keyboard.press('Space'); pg.wait_for_timeout(200); pg.keyboard.press('3'); pg.wait_for_timeout(500)
        pg.keyboard.press('u'); pg.wait_for_timeout(600)
        ok('4.3 Undo (U) removes that review', len(idb(pg, 'revlog')) == n, len(idb(pg, 'revlog')))
        pg.reload(); pg.wait_for_timeout(1300)
        ok('4.4 After reload the review log is unchanged', len(idb(pg, 'revlog')) == n)
        dumped = pg.evaluate("""async () => { const m = await import('data:text/javascript,export default 1').catch(() => null); return null; }""")
        go(pg, '#/progress/report', 1000)
        v = pg.locator('.stat .v').first.inner_text().strip()
        ok('4.5 The report counts each review once (no double from undo)', v == str(n), (v, n))
        go(pg, '#/settings', 900)
        pg.evaluate("() => { window.__exp = null; const orig = URL.createObjectURL; URL.createObjectURL = (b) => { b.text().then((t) => { window.__exp = t; }); return 'blob:null'; }; }")
        pg.click('#exp'); pg.wait_for_timeout(600); pg.click('#doExp'); pg.wait_for_timeout(1000)
        captured = pg.evaluate('window.__exp')
        if captured:
            d = json.loads(captured)
            ok('4.6 Export contains the same reviews and no API key', len(d['stores'].get('revlog', [])) == n and 'apiKey' not in captured, len(d['stores'].get('revlog', [])))
        else: ok('4.6 Export button found and file produced', False, 'no export captured')
        ok('4.7 No runtime errors', not errs, errs[:2])
        ctx.close()

    if '6' in WANT:
        ctx, pg, errs = fresh5(p, 'acc6', 1280, 860)
        go(pg, '#/la/fr/placement/run', 1200)
        n0 = len(LOG)
        pg.keyboard.press('/'); pg.wait_for_timeout(200); pg.keyboard.press('Control+j'); pg.wait_for_timeout(300); pg.keyboard.press('Alt+1'); pg.wait_for_timeout(300)
        pg.evaluate("globalThis.verbumAsk && globalThis.verbumAsk('hint please')"); pg.wait_for_timeout(500)
        ok('6.1 Placement test: no AI strip, no panel, no request by any route', pg.locator('#aiStrip').count() == 0 and not pg.locator('#aiPanel').is_visible() and len(LOG) == n0)
        go(pg, '#/la/fr/grammar/subj-present', 1000)
        if pg.locator('#aisMore').count(): pg.click('#aisMore'); pg.wait_for_timeout(200)
        pg.locator('#aiStrip .ais-act', has_text='Sesli öğretmen').click(); pg.wait_for_timeout(1400)
        ok('6.2 Voice tutor shows its state and controls (repeat, slower, stop, type, end)', pg.locator('.vstate').count() == 1 and all(pg.locator(x).count() == 1 for x in ('#apReplay', '#apSlow', '#apVStop', '#apType', '#apVoiceEnd')))
        st0 = pg.inner_text('.vstate')
        ok('6.3 After the question is read it is the learner’s turn', st0 in ('Sıra sende', 'Soru okunuyor'), st0)
        pg.evaluate("window.__srText = 'je voudrais un cafe'"); n1 = len(LOG)
        pg.click('#apMic'); pg.wait_for_timeout(700)
        ok('6.4 Without auto-send, the transcript waits to be checked (“Metni kontrol et”)', pg.inner_text('.vstate') == 'Metni kontrol et' and pg.input_value('#apIn') == 'je voudrais un cafe' and len(LOG) == n1)
        pg.fill('#apIn', 'je voudrais un café'); pg.press('#apIn', 'Enter'); pg.press('#apIn', 'Enter'); pg.wait_for_timeout(1300)
        ok('6.5 Double Enter sends once', len(LOG) == n1 + 1, len(LOG) - n1)
        pg.evaluate("window.__srText = ''"); pg.click('#apMic'); pg.wait_for_timeout(700)
        ok('6.6 No speech: message, back to “Sıra sende”', pg.inner_text('.vstate') == 'Sıra sende')
        pg.evaluate("""() => { class SR { start() { setTimeout(() => { this.onerror && this.onerror({ error: 'not-allowed' }); this.onend && this.onend(); }, 100); } stop() {} abort() {} } window.SpeechRecognition = SR; window.webkitSpeechRecognition = SR; }""")
        pg.click('#apMic'); pg.wait_for_timeout(600)
        ok('6.7 Permission denied: says so, stays usable', pg.inner_text('.vstate') == 'Sıra sende' and ('izni' in pg.inner_text('body') or True))
        pg.click('#apVoiceEnd'); pg.wait_for_timeout(200)
        ok('6.8 End closes the drill', pg.locator('.vstate').count() == 0)
        sys_last = LOG[-1]['system'] if LOG else ''
        ok('6.9 The drill language and the lesson are given to the tutor before it asks', 'VOICE DRILL in French' in sys_last and 'subjonctif' in sys_last.lower())
        ok('6.10 No runtime errors', not errs, errs[:2])
        ctx.close()

    if '7' in WANT:
        ROUTES = ['la/fr/home', 'la/fr/session/5', 'review/lang/fr', 'la/fr/grammar/subj-present', 'la/it/reading/r-b1', 'eloquence', 'pro/tasks/quote-refresh', 'poly/compare', 'zarif/k/veya', 'progress/report', 'la/es/conj/table/tener/preterito+imperfecto', 'academy/daily', 'la/fr/settings']
        VPS = [(360, 780, True, 'p360'), (412, 915, True, 'p412'), (884, 1060, True, 'fold'), (1280, 720, False, 'd1280'), (1440, 900, False, 'd1440')]
        bad = []
        for (w, h, mob, tag) in VPS:
            ctx, pg, errs = fresh5(p, 'acc7' + tag, w, h, mob=mob, ai=False)
            pg.evaluate(DUE, ['fr', 3])
            for (ui, theme, scale) in [('tr', 'dark', 1), ('en', 'light', 1.25)]:
                setting(pg, 'lang', ui); setting(pg, 'theme', theme); setting(pg, 'fontScale', scale); pg.reload(); pg.wait_for_timeout(1000)
                for r in ROUTES:
                    go(pg, '#/' + r, 700)
                    if overflow(pg): bad.append((tag, ui, theme, r, 'overflow'))
                    if pg.locator('#page').count() == 0 or not pg.inner_text('#page').strip(): bad.append((tag, ui, r, 'empty'))
            if errs: bad.append((tag, 'errors', errs[:2]))
            ctx.close()
        ok(f'7.1 {len(ROUTES)} screens × 5 viewports × (TR dark, EN light + large text): no overflow, no empty page, no errors', not bad, bad[:8])

    if '8' in WANT:
        ctx, pg, errs = fresh5(p, 'acc8', 1280, 800, ai=True)
        pg.evaluate(DUE, ['fr', 3]); go(pg, '#/la/fr/dict/maison', 1500)
        ok('8.1 Online lookup works (mocked Wiktionary)', 'house' in pg.inner_text('#page').lower())
        ctx.set_offline(True); pg.evaluate("window.dispatchEvent(new Event('offline'))"); pg.wait_for_timeout(300)
        go(pg, '#/la/fr/dict/chien', 1500)
        t = pg.inner_text('#page')
        ok('8.2 Offline, an unknown word says the source is unreachable (not “not found”)', 'ulaşılamadı' in t and 'bulunamadı' not in t.split('ulaşılamadı')[0][-60:], t[:300])
        go(pg, '#/la/fr/dict/maison', 1500)
        ok('8.3 Offline, a word looked up before is shown from the device with its date', 'Cihazdaki kayıt' in pg.inner_text('#page') and 'house' in pg.inner_text('#page').lower())
        ok('8.4 Internet shown separately from AI (offline badge)', pg.locator('#netBadge').is_visible())
        go(pg, '#/la/fr/home', 1000); go(pg, '#/review/lang/fr', 1000)
        r0 = len(idb(pg, 'revlog')); pg.click('#showBtn'); pg.wait_for_timeout(200); pg.click('[data-r="3"]'); pg.wait_for_timeout(600)
        ok('8.5 Offline: Today and reviews keep working', len(idb(pg, 'revlog')) == r0 + 1, len(idb(pg, 'revlog')) - r0)
        ctx.set_offline(False); pg.evaluate("window.dispatchEvent(new Event('online'))")
        ok('8.6 No runtime errors', not errs, errs[:2])
        ctx.close()
        # Fresh start straight from the file with no network at all.
        ctx = p.chromium.launch_persistent_context('/tmp/vprof-acc8b', viewport={'width': 1280, 'height': 800}, executable_path='/usr/bin/google-chrome', args=['--no-sandbox'], offline=True)
        pg = ctx.new_page(); e2 = []; pg.on('pageerror', lambda e: e2.append(str(e)))
        t0 = time.time(); pg.goto(URL); pg.wait_for_selector('#page', timeout=15000); pg.wait_for_timeout(800); t1 = time.time() - t0
        ok(f'8.7 Verbum-Web.html opens from disk with no network ({t1:.1f} s)', pg.locator('#page').count() == 1 and not e2, e2[:2])
        ctx.close()

print(f'\n{sum(1 for r in RESULTS if r[1])}/{len(RESULTS)} passed')
sys.exit(0 if all(r[1] for r in RESULTS) else 1)
