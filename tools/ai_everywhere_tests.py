"""AI-everywhere tests: inline AI strip on every screen, context-aware ready actions, free chat,
selection bubble, privacy of hidden answers. Real Chromium; AI mocked (requests are logged)."""
import json, sys, re
exec(open('/home/claude/verbum-app/tools/polyglot_tests.py').read().split("SECTIONS = [")[0])
LOG = []
def anth4(route):
    r = route.request
    if r.method == 'OPTIONS': return route.fulfill(status=204, headers=CORS)
    if '/v1/models' in r.url: return anthropic(route)
    data = json.loads(r.post_data or '{}'); sysm = data.get('system') if isinstance(data.get('system'), str) else json.dumps(data.get('system'))
    LOG.append({'system': sysm, 'messages': data.get('messages')})
    text = 'Mentor yanıtı: tamam.'
    ev = 'event: message_start\ndata: ' + json.dumps({'type': 'message_start', 'message': {'usage': {'input_tokens': 5, 'output_tokens': 1}}}) + '\n\nevent: content_block_delta\ndata: ' + json.dumps({'type': 'content_block_delta', 'delta': {'type': 'text_delta', 'text': text}}) + '\n\n'
    if data.get('stream'): return route.fulfill(status=200, headers=CORS, content_type='text/event-stream', body=ev)
    return route.fulfill(status=200, headers=CORS, content_type='application/json', body=json.dumps({'content': [{'type': 'text', 'text': text}], 'usage': {'input_tokens': 10, 'output_tokens': 5}}))
def fresh3(p, name, w, h, mob=False, ai=True):
    ctx, pg, errs = fresh(p, name, w, h, mob, ai=ai)
    ctx.route('https://api.anthropic.com/**', anth4)
    return ctx, pg, errs
def acts(pg): return pg.evaluate("[...document.querySelectorAll('#aiStrip .ais-act')].map((b) => b.textContent.trim())")
def click_act(pg, label):
    if pg.locator('#aiStrip .ais-act', has_text=label).count() == 0 and pg.locator('#aisMore').count(): pg.click('#aisMore'); pg.wait_for_timeout(200)
    n0 = len(LOG); pg.locator('#aiStrip .ais-act', has_text=label).first.click(); pg.wait_for_timeout(1300)
    return LOG[-1] if len(LOG) > n0 else None
def last_user(req): return req['messages'][-1]['content'] if req else ''

ROUTES = ['today', 'academy', 'academy/daily', 'atlas', 'rhetoric', 'eloquence', 'gym', 'commlab', 'persuasion', 'masterclass', 'lexicon', 'lexicon/serendipity/en', 'library', 'quotes', 'collections', 'review', 'review/chain', 'progress',
          'la/fr/home', 'la/fr/discover', 'la/fr/dict/maison', 'la/fr/words', 'la/fr/grammar', 'la/fr/grammar/subj-present', 'la/es/conj/table/tener', 'la/it/conj/drill', 'la/fr/sentences', 'la/fr/listen', 'la/fr/listen/cafe', 'la/fr/listen/dictation',
          'la/fr/pron/nasal', 'la/fr/translate', 'la/it/reading/r-b1', 'la/es/idioms', 'la/fr/etym', 'la/fr/culture', 'la/fr/pro', 'la/fr/rhetoric', 'la/fr/practice', 'la/fr/placement', 'la/fr/review', 'la/fr/notebook', 'la/fr/progress',
          'poly', 'poly/compare', 'poly/romance', 'poly/romance/sound', 'poly/falsefriends', 'poly/etym', 'pro', 'pro/compare']
NO_STRIP = ['mentor', 'settings', 'appearance', 'aisettings', 'la/fr/professor', 'la/fr/speak/cafe', 'la/fr/placement/run', 'la/fr/settings', 'poly/professor', 'poly/packs', 'pro/studio']
install('/home/claude/verbum-app/dist/index.html')
with sync_playwright() as p:
    for (w, h, mob) in [(1366, 860, False), (412, 915, True)]:
        ctx, pg, errs = fresh3(p, f'aie{w}', w, h, mob)
        miss, few, over = [], [], []
        for r in ROUTES:
            go(pg, '#/' + r, 700)
            a = acts(pg)
            if not pg.locator('#aiStrip').count(): miss.append(r)
            elif (len(a) if not pg.locator('#aisMore').count() else int(re.findall(r'\d+', pg.inner_text('#aisMore'))[-1])) < 2: few.append((r, a))
            if overflow(pg): over.append(r)
        ok(f'[{w}] every content screen ({len(ROUTES)}) has the inline AI strip', not miss, miss)
        ok(f'[{w}] every strip offers at least 2 ready actions (compact: 1–2 shown, the rest one tap away under “Tümü”)', not few, few)
        ok(f'[{w}] no horizontal overflow with the strip', not over, over)
        bad = []
        for r in NO_STRIP:
            go(pg, '#/' + r, 600)
            if pg.locator('#aiStrip').count(): bad.append(r)
        ok(f'[{w}] no strip where it would duplicate an AI chat or distort a test', not bad, bad)
        ok(f'[{w}] no runtime errors', not ui_errors(errs), errs[:3])
        ctx.close()

    ctx, pg, errs = fresh3(p, 'aie-ctx', 1366, 860)
    go(pg, '#/lexicon/serendipity/en', 1500)
    req = click_act(pg, 'Üslup ve kullanım')
    ok('Word action sends the word as context and opens the panel', req and 'Current word: serendipity' in req['system'] and pg.is_visible('#aiPanel'), req and req['system'][-300:])
    ok('The chat shows the action label, not the raw prompt', '✦ Üslup ve kullanım' in pg.inner_text('#apBody') and 'Explain the usage' not in pg.inner_text('#apBody'))
    ok('Mentor replies in the interface language by instruction', req and 'Reply in Turkish' in req['system'])
    go(pg, '#/la/fr/grammar/subj-present', 1000)
    req = click_act(pg, 'Türkçeyle karşılaştır')
    ok('Lesson action carries lesson text, study language and level', req and 'Current lesson: Le subjonctif présent' in req['system'] and 'Study language: French, learner level A1' in req['system'] and 'Lesson content:' in req['system'])
    ok('Lesson actions switch the panel to the language-tutor mode', req and 'LANGUAGE TUTOR MODE' in req['system'])
    # quiz on the lesson: before answering, the context must not contain the answer
    req = click_act(pg, 'İpucu')
    ok('Before answering, the hint request does not leak the answer', req and 'Current exercise:' in req['system'] and 'correct answer' not in req['system'], req and req['system'][-400:])
    pg.locator('#quiz .option').first.click(); pg.wait_for_timeout(300)
    ok('After answering, “why is this right?” becomes available (and leads the compact strip)', acts(pg)[:1] == ['Neden böyle?'], acts(pg))
    go(pg, '#/la/it/reading/r-b1', 1000)
    req = click_act(pg, 'Özetle')
    ok('Reading actions send the text being read', req and 'Il rito del caffè' in req['system'] and 'caffè sospeso' in req['system'])
    go(pg, '#/la/es/conj/table/tener', 900)
    req = click_act(pg, 'Düzensizlikleri açıkla')
    ok('Conjugation actions know the verb and its forms', req and 'tener' in last_user(req) and 'tengo' in req['system'])
    go(pg, '#/la/fr/translate', 900)
    req = click_act(pg, 'Farklı çeviriler')
    ok('Translation actions get the sentence to translate (no reference answers before trying)', req and 'Translate into French:' in req['system'] and 'correct answer' not in req['system'])
    go(pg, '#/la/fr/listen/dictation', 900)
    req = click_act(pg, 'İpucu')
    ok('Dictation keeps the hidden sentence out of the AI context', req and 'stays hidden' in req['system'] and 'correct answer' not in req['system'])
    go(pg, '#/rhetoric', 800); pg.locator('a[href^="#/rhetoric/device/"]').first.click(); pg.wait_for_timeout(900)
    req = click_act(pg, 'Bu figürü açıkla')
    ok('Rhetoric device actions carry the device', req and 'Current lesson:' in req['system'])
    go(pg, '#/progress', 1000)
    req = click_act(pg, 'İlerlememi yorumla')
    ok('Screens without explicit context send the visible screen text', req and 'Visible screen text' in req['system'])
    go(pg, '#/poly/falsefriends', 900)
    req = click_act(pg, 'Daha fazla yalancı eş')
    ok('Polyglot actions see the list on screen', req and 'embarazada' in req['system'])
    # free chat from the strip and general questions without context
    go(pg, '#/la/fr/words', 900)
    if pg.locator('#aisMore').count(): pg.click('#aisMore'); pg.wait_for_timeout(200)
    box = '#aisIn'
    if not pg.locator('#aisIn').is_visible():
        # The panel is already open (no second question box) or the strip is compact: ask from the panel.
        if pg.locator('#aisAskBtn').count(): pg.click('#aisAskBtn'); pg.wait_for_timeout(300)
        box = '#apIn'
    n0 = len(LOG); pg.fill(box, 'Fransızca öğrenirken en iyi podcast türü nedir?'); pg.press(box, 'Enter'); pg.wait_for_timeout(1300)
    ok('The strip’s “Sor” sends a free question with the context', len(LOG) > n0 and 'podcast' in last_user(LOG[-1]) and 'Current word:' in LOG[-1]['system'])
    pg.click('#apCtxT'); pg.wait_for_timeout(100)
    n0 = len(LOG); pg.fill('#apIn', 'Bana bir fıkra anlat'); pg.press('#apIn', 'Enter'); pg.wait_for_timeout(1200)
    ok('Context can be switched off for general chat', len(LOG) > n0 and 'SCREEN CONTEXT' not in LOG[-1]['system'])
    pg.click('#apCtxT')
    ok('Panel quick actions match the screen', 'Üslup ve kullanım' in pg.inner_text('#apQuick'))
    # selection bubble
    go(pg, '#/la/it/reading/r-b1', 1000)
    pg.evaluate("""() => { const p = document.querySelector('.la-para p'); const r = document.createRange(); r.selectNodeContents(p); const s = getSelection(); s.removeAllRanges(); s.addRange(r); p.dispatchEvent(new MouseEvent('mouseup', { bubbles: true })); }""")
    pg.wait_for_timeout(300)
    ok('Selecting text shows the AI selection bubble', pg.is_visible('.ai-sel'))
    n0 = len(LOG); pg.click('.ai-sel [data-sel="translate"]'); pg.wait_for_timeout(900)
    ok('“Translate” in the reader first shows the editorial translation in context, with no request', len(LOG) == n0 and pg.locator('.rd-panel:not([hidden])').count() == 1)
    pg.locator('.rd-panel [data-p="ai"]').click(); pg.wait_for_timeout(1300)
    ok('…and “AI ile çevir” sends the selected passage with its sentence', len(LOG) > n0 and 'Selected passage:' in LOG[-1]['system'] and 'into Turkish' in last_user(LOG[-1]))
    # collapse persists
    pg.click('#aisToggle'); pg.wait_for_timeout(200)
    go(pg, '#/today', 900)
    ok('Collapsing the strip persists across screens', pg.evaluate("document.getElementById('aiStrip').classList.contains('collapsed')"))
    pg.reload(); pg.wait_for_timeout(1500)
    ok('…and across reloads', pg.evaluate("document.getElementById('aiStrip')?.classList.contains('collapsed')"))
    pg.click('#aisToggle'); pg.wait_for_timeout(200)
    ok('Context: no runtime errors', not ui_errors(errs), errs[:3])
    ctx.close()

    ctx, pg, errs = fresh3(p, 'aie-noai', 1366, 860, ai=False)
    go(pg, '#/lexicon/serendipity/en', 1500)
    n0 = len(LOG); pg.locator('#aiStrip .ais-act').first.click(); pg.wait_for_timeout(800)
    ok('Without AI, an action opens the panel with setup guidance and sends nothing', pg.is_visible('#aiPanel') and 'Yapay zekâ yapılandırılmadı' in pg.inner_text('#aiPanel') and len(LOG) == n0)
    ok('No-AI: no runtime errors', not ui_errors(errs), errs[:3])
    ctx.close()
    ctx, pg, errs = fresh3(p, 'aie-touch', 412, 915, True)
    go(pg, '#/la/it/reading/r-b1', 1500)
    pg.evaluate("""() => { const w = document.createTreeWalker(document.querySelector('#page'), NodeFilter.SHOW_TEXT); let t; while ((t = w.nextNode())) if (/caffè sospeso/.test(t.data)) break; const r = document.createRange(); r.selectNodeContents(document.querySelector('.la-para p')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }""")
    pg.wait_for_timeout(900)
    box = pg.locator('.ai-sel').bounding_box() if pg.is_visible('.ai-sel') else None
    ok('Touch: a long-press style selection (no mouseup) shows the bubble inside the screen', box and box['x'] >= 0 and box['x'] + box['width'] <= 412 and box['y'] + box['height'] <= 915, box)
    ctx.close()
passed = sum(1 for _, c, _ in RESULTS if c)
print(f'\n{passed}/{len(RESULTS)} passed')
