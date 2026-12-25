"""v0.5.5 desk features: dense density, terminal accent, keyboard shortcuts, status bar goal/streak, weekly
AI report, mistake-based AI test, voice tutor (web + Android bridge protocol), foldable split, backup
reminder. Real Chromium against dist/index.html; AI, speech synthesis and speech recognition are mocked."""
import json, re
exec(open('/home/claude/verbum-app/tools/polyglot_tests.py').read().split("SECTIONS = [")[0])
LOG = []
QUIZ = {'questions': [{'q': f'Il faut que tu ___ ({i}).', 'options': ['viennes', 'viens', 'venir', 'venu'], 'a': 'viennes', 'why': 'Il faut que → subjonctif.', 'cat': 'mood'} for i in range(9)]
        + [{'q': 'BAD', 'options': ['a', 'a'], 'a': 'a'}, {'q': 'Je vais ___ Paris.', 'options': ['à', 'en', 'dans'], 'a': 'à', 'why': 'Şehir: à.', 'cat': 'prep'}]}
def anth5(route):
    r = route.request
    if r.method == 'OPTIONS': return route.fulfill(status=204, headers=CORS)
    if '/v1/models' in r.url: return anthropic(route)
    data = json.loads(r.post_data or '{}'); sysm = data.get('system') if isinstance(data.get('system'), str) else json.dumps(data.get('system'))
    LOG.append({'system': sysm, 'messages': data.get('messages')})
    if 'Write NEW practice questions' in sysm: text = json.dumps(QUIZ)
    elif 'VOICE DRILL' in sysm: text = 'Doğru.\n🗣 Qu\'est-ce que tu veux boire ?'
    elif 'study coach' in sysm: text = '**Hafta özeti** — iyi gidiyorsun.\n\n1. Pzt: kart tekrarı'
    else: text = 'Mentor yanıtı.'
    ev = 'event: message_start\ndata: ' + json.dumps({'type': 'message_start', 'message': {'usage': {'input_tokens': 5, 'output_tokens': 1}}}) + '\n\nevent: content_block_delta\ndata: ' + json.dumps({'type': 'content_block_delta', 'delta': {'type': 'text_delta', 'text': text}}) + '\n\n'
    if data.get('stream'): return route.fulfill(status=200, headers=CORS, content_type='text/event-stream', body=ev)
    return route.fulfill(status=200, headers=CORS, content_type='application/json', body=json.dumps({'content': [{'type': 'text', 'text': text}], 'usage': {'input_tokens': 10, 'output_tokens': 5}}))
SR_MOCK = """(() => { window.__srLang = null; window.__srText = 'je voudrais un café';
  class SR { start() { window.__srLang = this.lang; setTimeout(() => { if (window.__srText) this.onresult && this.onresult({ results: [[{ transcript: window.__srText }]] }); else this.onerror && this.onerror({ error: 'no-speech' }); this.onend && this.onend(); }, 150); } stop() {} abort() { this.onerror && this.onerror({ error: 'aborted' }); } }
  for (const k of ['SpeechRecognition', 'webkitSpeechRecognition']) Object.defineProperty(window, k, { value: SR, configurable: true, writable: true }); })();"""
ANDROID_MOCK = """(() => { window.__heard = undefined; window.__said = [];
  window.VerbumAndroid = { speak: (t, l) => { window.__said.push({ text: t, lang: l }); return 0; }, stopSpeak() {}, share() {},
    listen: (tag) => { window.__listenTag = tag; window.__heard = null; setTimeout(() => { window.__heard = window.__nextHeard ?? 'bonjour'; }, 300); return 0; },
    heard: () => (window.__heard === undefined ? null : window.__heard) }; })();"""
def fresh5(p, name, w, h, mob=False, ai=True, android=False):
    import shutil
    prof = f'/tmp/vprof-desk-{name}'; shutil.rmtree(prof, ignore_errors=True)
    if ai: shutil.copytree('/tmp/vprof-ai', prof, ignore=shutil.ignore_patterns('Singleton*', '*.lock'))
    ctx = p.chromium.launch_persistent_context(prof, viewport={'width': w, 'height': h}, is_mobile=mob, has_touch=mob, accept_downloads=True, executable_path='/usr/bin/google-chrome', args=['--no-sandbox']); wire(ctx)
    ctx.route('https://en.wiktionary.org/**', wikt2); ctx.route('https://api.anthropic.com/**', anth5)
    ctx.add_init_script(ANDROID_MOCK if android else SPEECH); ctx.add_init_script(SR_MOCK)
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    print('· profile', name, flush=True)
    pg.goto(URL); pg.wait_for_timeout(1200)
    print('· loaded', flush=True)
    pg.evaluate("""() => new Promise((res) => { const r = indexedDB.open('verbum'); r.onsuccess = () => { const t = r.result.transaction('kv', 'readwrite'); const st = t.objectStore('kv'); st.get('settings').onsuccess = (e) => { const v = Object.assign((e.target.result && e.target.result.v) || {}, { onboarded: true, lang: 'tr' }); v.aiPanel = Object.assign(v.aiPanel || {}, { open: false }); st.put({ k: 'settings', v }); }; st.put({ k: 'meta:lastBackup', v: new Date().toISOString() }); t.oncomplete = () => res(true); }; })""")
    pg.reload(); pg.wait_for_timeout(1200)
    return ctx, pg, errs
def seed(pg):
    # 3 study days ending today (cards created today, reviews yesterday and the day before), forgotten card, mistakes.
    pg.evaluate("""() => new Promise((res) => { const r = indexedDB.open('verbum'); r.onsuccess = () => {
      const D = (n) => new Date(Date.now() - n * 864e5).toISOString(), f = { due: D(-3), stability: 2, difficulty: 5, elapsed_days: 0, scheduled_days: 3, reps: 3, lapses: 1, state: 2, last_review: D(1), learning_steps: 0 };
      const t = r.result.transaction(['cards', 'revlog', 'sessions'], 'readwrite');
      t.objectStore('cards').put({ id: 'card_d1', kind: 'word', front: 'serendipity', back: 'tesadüf', lang: 'en', deck: 'English', extra: {}, created: D(0), fsrs: f });
      t.objectStore('cards').put({ id: 'card_d2', kind: 'word', front: 'maison', back: 'ev', lang: 'fr', deck: 'Français', extra: {}, created: D(20), fsrs: f });
      [[1, 1], [1, 1], [1, 3], [2, 1], [2, 4]].forEach(([d, rt], i) => t.objectStore('revlog').put({ id: 'rev_d' + i, card: i < 3 ? 'card_d2' : 'card_d1', kind: 'word', rating: rt, at: D(d) }));
      [['mood', 'Il faut que tu viens', 'viens → viennes'], ['mood', 'Je veux que tu es là', 'es → sois'], ['prep', 'en Paris', 'en → à'], ['article', 'le maison', 'le → la']].forEach(([c, it, dt], i) => t.objectStore('sessions').put({ id: 'mis_d' + i, kind: 'mistake', lang: 'fr', cat: c, item: it, detail: dt, at: D(i % 2) }));
      t.oncomplete = () => res(true); }; })""")
import datetime as _dt
def expect_streak(pg):
    days = {str(r['at'])[:10] for r in idb(pg, 'revlog')} | {str(c.get('created', ''))[:10] for c in idb(pg, 'cards')}
    d, n = _dt.datetime.utcnow().date(), 0
    if d.isoformat() not in days: d -= _dt.timedelta(days=1)
    while d.isoformat() in days: n += 1; d -= _dt.timedelta(days=1)
    return n
def week_reviews(pg):
    now = _dt.datetime.utcnow().timestamp()
    return sum(1 for r in idb(pg, 'revlog') if now - _dt.datetime.fromisoformat(str(r['at']).replace('Z', '+00:00')).timestamp() <= 7 * 86400)
def css(pg, v): return pg.evaluate(f"getComputedStyle(document.documentElement).getPropertyValue('{v}').trim()")
def strip_click(pg, label):
    if pg.locator('#aiStrip .ais-act', has_text=label).count() == 0 and pg.locator('#aisMore').count(): pg.click('#aisMore'); pg.wait_for_timeout(200)
    n0 = len(LOG); pg.locator('#aiStrip .ais-act', has_text=label).first.click(); pg.wait_for_timeout(1200)
    return LOG[-1] if len(LOG) > n0 else None

install('/home/claude/verbum-app/dist/index.html')
with sync_playwright() as p:
    ctx, pg, errs = fresh5(p, 'main', 1366, 860)
    seed(pg); pg.reload(); pg.wait_for_timeout(1300)
    # 1 · density + terminal accent
    go(pg, '#/appearance', 900)
    pg.locator('[data-seg="density"][data-v="dense"]').click(); pg.wait_for_timeout(200)
    ok('Dense density option applies (26 px controls)', pg.evaluate("document.documentElement.dataset.density") == 'dense' and css(pg, '--control-h') == '26px')
    ok('Terminal accent choice is hidden on other themes', pg.locator('#termAcc').count() == 0)
    pg.locator('[data-theme-id="terminal"]').click(); pg.wait_for_timeout(300)
    ok('Terminal accent choice appears on the terminal theme', pg.locator('#termAcc').count() == 1)
    pg.locator('[data-seg="termAccent"][data-v="amber"]').click(); pg.wait_for_timeout(200)
    ok('Amber terminal accent applies', css(pg, '--accent').lower() == '#ffb02e', css(pg, '--accent'))
    pg.locator('[data-theme-id="terminal-light"]').click(); pg.wait_for_timeout(300)
    ok('Light terminal uses its own darker amber', css(pg, '--accent').lower() == '#8a5300', css(pg, '--accent'))
    pg.locator('[data-seg="termAccent"][data-v="green"]').click(); pg.wait_for_timeout(200)
    ok('Green terminal accent applies', css(pg, '--accent').lower() == '#0f6b47')
    pg.reload(); pg.wait_for_timeout(1200)
    ok('Density and terminal accent persist after reload', pg.evaluate("[document.documentElement.dataset.density, document.documentElement.dataset.termAccent]") == ['dense', 'green'])
    over = []
    for r in ['today', 'review', 'la/fr/grammar', 'progress', 'progress/report', 'lexicon/serendipity/en']:
        go(pg, '#/' + r, 800)
        if overflow(pg): over.append(r)
    ok('Dense + terminal: no horizontal overflow', not over, over)
    # 3 · status bar goal + streak
    go(pg, '#/today', 1200)
    sb = pg.inner_text('#statusBar')
    ok('Status bar shows the daily goal', 'HEDEF' in sb and '%' in sb, sb)
    es = expect_streak(pg)
    ok(f'Status bar streak counts real study days ({es})', es >= 3 and f'SERİ {es}' in sb.replace('\n', ' '), sb)
    pg.locator('[data-seg]').count()
    # 2 · shortcuts
    go(pg, '#/la/fr/grammar/subj-present', 1200)
    pg.keyboard.press('/'); pg.wait_for_timeout(200)
    ok('“/” focuses an AI question box (strip when pinned, otherwise the panel)', pg.evaluate("document.activeElement && document.activeElement.id") in ('aisIn', 'apIn'))
    pg.keyboard.press('Escape'); pg.wait_for_timeout(150)
    n0 = len(LOG); pg.keyboard.press('Alt+1'); pg.wait_for_timeout(1200)
    ok('Alt+1 runs the first ready AI action', len(LOG) > n0 and 'Current lesson:' in LOG[-1]['system'])
    pg.click('#apClose'); pg.wait_for_timeout(200)
    qopt = pg.locator('#page .options .option')
    if qopt.count():
        qopt.first.scroll_into_view_if_needed(); pg.evaluate("document.activeElement && document.activeElement.blur()")
        pg.keyboard.press('2'); pg.wait_for_timeout(300)
        ok('Number keys pick answer options on academy quizzes', pg.locator('#page .options .option.right, #page .options .option.wrong').count() >= 1)
    else: ok('Number keys pick answer options on academy quizzes', False, 'no quiz on lesson page')
    pg.keyboard.press('g'); pg.keyboard.press('w'); pg.wait_for_timeout(900)
    ok('G then W opens the weekly report', pg.evaluate("location.hash") == '#/progress/report')
    pg.keyboard.press('g'); pg.keyboard.press('t'); pg.wait_for_timeout(900)
    ok('G then T opens Today', pg.evaluate("location.hash") == '#/today')
    pg.keyboard.press('g'); pg.keyboard.press('m'); pg.wait_for_timeout(900)
    ok('G then M opens the mistake test of the current academy', pg.evaluate("location.hash").endswith('/mistaketest'), pg.evaluate("location.hash"))
    pg.keyboard.press('?'); pg.wait_for_timeout(300)
    helpt = pg.inner_text('.modal') if pg.locator('.modal').count() else ''
    ok('Shortcut help lists the new keys', 'Haftalık rapor' in helpt and 'AI şeridindeki' in helpt, helpt[:200])
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    # 4 · weekly report
    go(pg, '#/progress', 900)
    ok('Progress links to the weekly report', pg.locator('a[href="#/progress/report"]').count() >= 1)
    go(pg, '#/progress/report', 1200)
    t = pg.inner_text('#page')
    wr = week_reviews(pg)
    ok(f'Report: reviews this week counted ({wr})', wr >= 5 and pg.locator('.stat .v').first.inner_text().strip() == str(wr), t[:300])
    ok('Report: most forgotten card listed', 'maison' in t and '×2' in t, t[:600])
    ok('Report: mistake categories listed', 'Kip' in t and 'Edat' in t)
    days = pg.locator('.stat .v').nth(2).inner_text().strip()
    ok('Report: study days never exceed 7 (calendar-day window)', days.endswith('/7') and int(days.split('/')[0]) <= 7, days)
    n0 = len(LOG); pg.click('#rpGen'); pg.wait_for_timeout(1500)
    req = LOG[-1] if len(LOG) > n0 else None
    ok('Report AI plan sends only the summary (numbers, forgotten fronts, categories)', req and 'maison' in json.dumps(req['messages'], ensure_ascii=False) and 'card review' in json.dumps(req['messages'], ensure_ascii=False).lower() and 'notes' not in req['system'].lower())
    go(pg, '#/progress', 600); go(pg, '#/progress/report', 1200)
    ok('Saved report renders as formatted text after reopening (no raw HTML)', 'Hafta özeti' in pg.inner_text('#rpOut') and '<p>' not in pg.inner_text('#rpOut') and pg.locator('#rpOut strong').count() >= 1, pg.inner_text('#rpOut')[:120])
    wk = re.search(r'\d{4}-W\d{2}', pg.inner_text('.hero')).group(0)
    ok('Report AI plan is shown and saved for the week', 'Hafta özeti' in pg.inner_text('#rpOut') and kv(pg, 'report:' + wk) is not None, wk)
    # 5 · mistake test
    go(pg, '#/la/fr/notebook', 1000)
    ok('Notebook offers the AI test from mistakes', pg.locator('a[href="#/la/fr/mistaketest"]').count() >= 1)
    go(pg, '#/la/fr/mistaketest', 1000)
    ok('Mistake test intro lists categories and privacy note', 'Kip' in pg.inner_text('#page') and 'yalnızca hata kayıtların' in pg.inner_text('#page'))
    n0 = len(LOG); pg.click('#mtGen'); pg.wait_for_timeout(1500)
    req = LOG[-1] if len(LOG) > n0 else None
    ok('Mistake test sends the mistake entries only', req and 'viens → viennes' in json.dumps(req['messages'], ensure_ascii=False) and 'Mistake notebook' not in req['system'])
    nq = len((kv(pg, 'la:fr:mtest') or {}).get('qs') or [])
    ok('Invalid AI questions are dropped; the test is sized by the evidence', 3 <= nq <= 10 and f'1/{nq}' in pg.inner_text('#mtQuiz') and 'BAD' not in json.dumps(kv(pg, 'la:fr:mtest')), pg.inner_text('#page')[:200])
    mis0 = len(idb(pg, 'sessions', 'mistake'))
    wrong = pg.locator('#mtQuiz [data-o]').filter(has_not_text='viennes').first
    wrong.click(); pg.wait_for_timeout(400)
    ok('Wrong answer shows the correct one and the explanation', 'viennes' in pg.inner_text('#mtFb') and 'subjonctif' in pg.inner_text('#mtFb'))
    ok('Wrong answer is recorded as a new mistake', len(idb(pg, 'sessions', 'mistake')) == mis0 + 1)
    for i in range(9):
        pg.keyboard.press('n'); pg.wait_for_timeout(250)
        if pg.locator('#mtQuiz').count(): pg.locator('#mtQuiz [data-o]').first.click(); pg.wait_for_timeout(250)
    pg.keyboard.press('n'); pg.wait_for_timeout(300)
    nq = len((kv(pg, 'la:fr:mtest') or {}).get('qs') or [])
    ok('Mistake test finishes with a score', f'/ {nq}' in pg.inner_text('#page'), pg.inner_text('#page')[:200])
    ok('The generated test is saved for retaking, sized by the evidence (short test with few mistakes)', 3 <= nq <= 10, nq)
    # 6 · voice tutor (web)
    go(pg, '#/la/fr/grammar/subj-present', 1200)
    if pg.locator('#aisMore').count(): pg.click('#aisMore'); pg.wait_for_timeout(200)
    ok('Academy screens offer the voice tutor (one tap away under “Tümü”)', pg.locator('#aiStrip .ais-act', has_text='Sesli öğretmen').count() == 1)
    pg.evaluate("window.__said = []")
    req = strip_click(pg, 'Sesli öğretmen')
    ok('Voice tutor starts a spoken drill in the study language', req and 'VOICE DRILL in French' in req['system'] and pg.is_visible('#apVoice'))
    said = pg.evaluate("window.__said")
    ok('Only the 🗣 question is spoken, in French', said and said[-1]['text'].startswith("Qu'est-ce que") and said[-1]['lang'] == 'fr-FR', said)
    n0 = len(LOG); pg.click('#apMic'); pg.wait_for_timeout(1500)
    ok('Mic answer is recognised in French and waits to be checked (no auto-send by default)', pg.evaluate("window.__srLang") == 'fr-FR' and len(LOG) == n0 and pg.input_value('#apIn') == 'je voudrais un café')
    pg.press('#apIn', 'Enter'); pg.wait_for_timeout(1300)
    ok('…then sent with Enter', len(LOG) > n0 and 'je voudrais un café' in json.dumps(LOG[-1]['messages'], ensure_ascii=False))
    pg.click('#apVoiceEnd'); pg.wait_for_timeout(200)
    ok('Ending the drill hides the voice banner', not pg.is_visible('#apVoice'))
    pg.evaluate("window.__srText = 'merhaba nasılsın'"); pg.wait_for_timeout(300); pg.click('#apMic'); pg.wait_for_timeout(900)
    ok('Outside a drill, the mic fills the question box in the interface language', pg.input_value('#apIn') == 'merhaba nasılsın' and pg.evaluate("window.__srLang") == 'tr-TR')
    pg.fill('#apIn', ''); pg.evaluate("window.__said = []"); pg.click('#apRead'); pg.fill('#apIn', 'test'); pg.press('#apIn', 'Enter'); pg.wait_for_timeout(1200)
    said = pg.evaluate("window.__said")
    ok('Read-aloud speaks ordinary replies in the interface language', said and said[-1]['lang'] == 'tr-TR' and 'Mentor yanıtı' in said[-1]['text'], said)
    pg.click('#apRead'); pg.click('#apClose')
    ok('Main run: no runtime errors', not ui_errors(errs), errs[:3])
    # 8 · backup reminder
    pg.evaluate("""() => new Promise((res) => { const r = indexedDB.open('verbum'); r.onsuccess = () => { const t = r.result.transaction('kv', 'readwrite'); t.objectStore('kv').put({ k: 'meta:lastBackup', v: new Date(Date.now() - 9 * 864e5).toISOString() }); t.oncomplete = () => res(true); }; })""")
    pg.reload(); pg.wait_for_timeout(6500)
    ok('Backup reminder appears after 7+ days without an export', pg.is_visible('#bkRemind') and '9 gün' in pg.inner_text('#bkRemind'))
    pg.click('#bkLater'); pg.wait_for_timeout(300)
    pg.reload(); pg.wait_for_timeout(6500)
    ok('“Later” snoozes the reminder for today', not pg.locator('#bkRemind').count())
    go(pg, '#/settings', 1000)
    ok('Settings show the last export and the reminder switch', pg.locator('#bkRem').count() == 1 and pg.locator('#lastBk').count() == 1)
    exp = pg.evaluate("""async () => { const r = await new Promise((res) => { const q = indexedDB.open('verbum'); q.onsuccess = () => q.result.transaction('kv').objectStore('kv').getAll().onsuccess = (e) => res(e.target.result); }); return r.map((x) => x.k); }""")
    pg.click('#exp'); pg.wait_for_timeout(600)
    body = pg.inner_text('.modal') if pg.locator('.modal').count() else ''
    ok('Backup still excludes API keys', 'API' in body)
    # Capture the exported blob in the page (real file downloads close this headless test profile).
    pg.evaluate("""() => { window.__exp = null; const o = URL.createObjectURL; URL.createObjectURL = (b) => { b.text().then((t) => { window.__exp = t; }); return o.call(URL, b); }; HTMLAnchorElement.prototype.click = function () {}; }""")
    pg.click('#doExp'); pg.wait_for_timeout(800)
    data = pg.evaluate("window.__exp") or ''
    ok('Exported file contains no API key or secret records', len(data) > 100 and 'secret:' not in data and 'vaultKey' not in data and 'sk-ant' not in data)
    ok('Export records the backup time', (kv(pg, 'meta:lastBackup') or '').startswith(__import__('datetime').date.today().isoformat()))
    ok('Backup reminder run: no runtime errors', not ui_errors(errs), errs[:3])
    ctx.close()

    # 7 · foldable split (unfolded width) and phone sheet
    ctx, pg, errs = fresh5(p, 'fold', 884, 1060, True)
    go(pg, '#/la/fr/grammar/subj-present', 1200)
    pg.click('#aiToggle'); pg.wait_for_timeout(600)
    box = pg.evaluate("[document.querySelector('#aiPanel').getBoundingClientRect().left, document.querySelector('#main').getBoundingClientRect().right, getComputedStyle(document.querySelector('#aiPanel')).position]")
    ok('Unfolded: AI panel sits beside the lesson, not over it', pg.evaluate("document.body.classList.contains('ai-split')") and abs(box[0] - box[1]) < 2 and box[2] == 'sticky', box)
    ok('Unfolded split: no horizontal overflow', not overflow(pg))
    pg.set_viewport_size({'width': 412, 'height': 915}); pg.wait_for_timeout(500)
    ok('Folded (cover screen): panel becomes the bottom sheet again', pg.evaluate("getComputedStyle(document.querySelector('#aiPanel')).position") == 'fixed' and not overflow(pg))
    pg.set_viewport_size({'width': 884, 'height': 1060}); pg.wait_for_timeout(300)
    go(pg, '#/appearance', 900); pg.locator('#aiSplit').evaluate("(e) => { e.checked = false; e.dispatchEvent(new Event('change', { bubbles: true })); }"); pg.wait_for_timeout(300)
    ok('Split can be switched off (panel overlays again)', not pg.evaluate("document.body.classList.contains('ai-split')"))
    pg.locator('#aiSplit').evaluate("(e) => { e.checked = true; e.dispatchEvent(new Event('change', { bubbles: true })); }")
    ok('Fold run: no runtime errors', not ui_errors(errs), errs[:3])
    ctx.close()

    # 6b · Android bridge protocol (system recogniser, no AI configured)
    ctx, pg, errs = fresh5(p, 'android', 412, 915, True, ai=False, android=True)
    go(pg, '#/today', 900)
    pg.evaluate("globalThis.verbumAsk(null)"); pg.wait_for_timeout(500)
    ok('Android: mic is offered when the bridge has speech input', pg.is_visible('#apMic'))
    pg.click('#apMic'); pg.wait_for_timeout(1200)
    ok('Android: transcript from the system recogniser fills the box', pg.input_value('#apIn') == 'bonjour' and pg.evaluate("window.__listenTag") == 'tr-TR')
    pg.fill('#apIn', ''); pg.evaluate("window.__nextHeard = ''"); pg.click('#apMic'); pg.wait_for_timeout(1200)
    ok('Android: cancelling the recogniser leaves the box empty, no error', pg.input_value('#apIn') == '' and not pg.locator('.toast.warn').count())
    pg.evaluate("delete window.VerbumAndroid.listen"); pg.evaluate("globalThis.verbumRefresh()")
    ok('Android run: no runtime errors', not ui_errors(errs), errs[:3])
    ctx.close()
passed = sum(1 for _, c, _ in RESULTS if c)
print(f'\n{passed}/{len(RESULTS)} passed')
