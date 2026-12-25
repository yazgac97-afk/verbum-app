"""Zarif Türkçe module: data integrity (node), navigation, item pages, cards, quiz correctness and keys,
studio detection + AI rewrite request, AI strip actions, layouts. Real Chromium; AI mocked."""
import json, re, subprocess
src = open('/home/claude/verbum-app/tools/desk_tests.py').read()
exec(src.split("install('/home/claude/verbum-app/dist/index.html')")[0])
out = subprocess.run(['node', '/home/claude/verbum-app/tools/zarif_check.mjs'], capture_output=True, text=True).stdout
d = json.loads(out)
ok('Data: 41 items (20 connectors, 16 verbs, 5 pronoun/reference) and 12 traps', d['items'] == 41 and d['counts'] == {'conj': 20, 'verb': 16, 'pron': 5} and d['traps'] == 12, d)
ok('Data: every alternative has a register and a note; examples differ; traps well-formed', not d['errs'], d['errs'])

install('/home/claude/verbum-app/dist/index.html')
with sync_playwright() as p:
    ctx, pg, errs = fresh5(p, 'zarif', 1366, 860)
    go(pg, '#/today', 900)
    ok('Sidebar links to Zarif Türkçe', pg.locator('a[href="#/zarif"]').count() >= 1)
    go(pg, '#/zarif', 1000)
    t = pg.inner_text('#page')
    ok('Overview shows three sections, connectors first', t.index('Bağlaçlar') < t.index('Fiiller') < t.index('Zamirler'))
    ok('Overview lists all 41 items', pg.locator('.zf-card').count() == 41)
    ok('Register legend shown', all(x in t for x in ['Günlük', 'Yazı dili', 'Resmî', 'Edebî tını', 'TDK: eskimiş']))
    go(pg, '#/zarif/k/cunku', 1000)
    t = pg.inner_text('#page')
    ok('Item page: alternatives with register badges', 'zira' in t and '-dığı için' in t and 'Yazı dili' in t)
    ok('Item page: trap explains nitekim ≠ çünkü (TDK)', '“Nitekim” “çünkü” değildir' in t)
    ok('Item page: words open the TDK entry in Lexicon', pg.locator('a.zf-w[href="#/lexicon/zira/tr"]').count() == 1)
    ok('Item page: suffix forms are not linked as dictionary words', pg.locator('a.zf-w[href^="#/lexicon/-"]').count() == 0)
    ok('Item page: external TDK link', pg.locator('a[href="https://sozluk.gov.tr/?ara=zira"]').count() == 1)
    ok('Item page: before → after example', 'Erken çıktık; zira yol kalabalıktı.' in t)
    acts = pg.evaluate("[...document.querySelectorAll('#aiStrip .ais-act')].map((b) => b.textContent.trim())")
    ok('AI strip offers module-specific actions on the item', 'Bu karşılıklarla 3 cümle' in acts and 'Aralarındaki fark' in acts, acts)
    n0 = len(LOG); pg.locator('#aiStrip .ais-act', has_text='Aralarındaki fark').click(); pg.wait_for_timeout(1200)
    ok('AI action sends the item and its alternatives as context', len(LOG) > n0 and 'zira' in LOG[-1]['system'] and 'Current word: çünkü' in LOG[-1]['system'])
    pg.click('#apClose')
    c0 = len(idb(pg, 'cards'))
    pg.click('#zfCard'); pg.wait_for_timeout(500)
    cards = idb(pg, 'cards')
    ok('“Add as a card” creates a Turkish card for the item', len(cards) == c0 + 1 and any(c.get('ref') == 'zarif:cunku' and c.get('lang') == 'tr' for c in cards))
    go(pg, '#/zarif/k/kesinlikle', 900)
    ok('“katiyen” shows both TDK meanings', '“asla” ve “kesinlikle”' in pg.inner_text('#page'))
    go(pg, '#/zarif/k/adigecen', 900)
    ok('“mezkûr” is marked dated (TDK)', 'TDK: eskimiş' in pg.inner_text('#page'))
    # quiz
    bad = []
    for run in range(3):
        go(pg, '#/zarif', 400); go(pg, '#/zarif/test', 900)
        for k in range(10):
            opts = pg.evaluate("[...document.querySelectorAll('#zfQuiz [data-o]')].map((b) => b.dataset.o)")
            if len(opts) != 4 or len(set(opts)) != 4: bad.append(('opts', opts))
            pg.evaluate("document.activeElement && document.activeElement.blur()")
            pg.keyboard.press(str((k % 4) + 1)); pg.wait_for_timeout(150)
            amb = 'editoryal incelemede' in pg.inner_text('#zfQuiz').lower()
            if pg.locator('#zfQuiz .option.right').count() != (2 if amb else 1): bad.append(('right', pg.inner_text('#zfQuiz')[:120]))
            pg.keyboard.press('n'); pg.wait_for_timeout(150)
    ok('Quiz: 30 questions, 4 distinct options, exactly one correct each (two only on the item under editorial review), keys 1–4 and N work', not bad, bad[:3])
    ok('Quiz: finishes with a score and saves stats', re.search(r'\d+ / (9|10)', pg.inner_text('#page')) and (kv(pg, 'zarif:stats') or {}).get('tests') == 3)
    go(pg, '#/zarif/test/conj', 900)
    ok('Connector-only test', 'Bağlaçlar' in pg.inner_text('#zfQuiz'))
    # studio
    go(pg, '#/zarif/studio', 900)
    pg.fill('#zfText', 'Toplantı uzun sürdü ama karar çıkmadı. Çünkü bütçe belli değildi. Ayrıca ekip eksikti, fakat herkes istekliydi.')
    pg.wait_for_timeout(500)
    f = pg.inner_text('#zfFound')
    ok('Studio flags everyday connectors (ama, çünkü, ayrıca, fakat)', all(x in f for x in ['ama', 'çünkü', 'ayrıca', 'fakat']) and 'ne var ki' in f, f)
    pg.select_option('#zfReg', 'resmi')
    n0 = len(LOG); pg.click('#zfAI'); pg.wait_for_timeout(1300)
    req = LOG[-1] if len(LOG) > n0 else None
    body = json.dumps(req['messages'], ensure_ascii=False) if req else ''
    ok('AI refine sends the text, found alternatives and target register', req and 'formal Turkish correspondence' in req['system'] and 'çünkü → zira' in body and 'Toplantı uzun sürdü' in body)
    ok('AI refine shows the reply', 'Mentor yanıtı' in pg.inner_text('#zfOut'))
    go(pg, '#/zarif', 600); go(pg, '#/zarif/studio', 800)
    ok('Studio keeps the draft', 'Toplantı uzun sürdü' in pg.input_value('#zfText'))
    over = []
    for r in ['zarif', 'zarif/k/ama', 'zarif/test', 'zarif/studio']:
        go(pg, '#/' + r, 700)
        if overflow(pg): over.append(r)
    ok('Desktop: no overflow', not over, over)
    ok('Desktop run: no runtime errors', not ui_errors(errs), errs[:3])
    ctx.close()
    for (w, h, name) in [(412, 915, 'phone'), (884, 1060, 'fold')]:
        ctx, pg, errs = fresh5(p, 'zarif-' + name, w, h, True)
        over = []
        for r in ['zarif', 'zarif/k/ayrica', 'zarif/test', 'zarif/studio']:
            go(pg, '#/' + r, 800)
            if overflow(pg): over.append(r)
        ok(f'{name} ({w}px): no overflow on Zarif screens', not over, over)
        go(pg, '#/explore', 800)
        ok(f'{name}: Explore hub lists Zarif Türkçe', pg.locator('a[href="#/zarif"]').count() >= 1)
        ok(f'{name}: no runtime errors', not ui_errors(errs), errs[:3])
        ctx.close()
passed = sum(1 for _, c, _ in RESULTS if c)
print(f'\n{passed}/{len(RESULTS)} passed')
