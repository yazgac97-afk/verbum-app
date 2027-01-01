"""v0.7 tests: Trader Math-style navigation (sidebar areas, phone/Fold drawer, optional bottom tabs), card hubs
(search, filters, bookmarks), module pages, in-depth lessons (self-check, progress), AI drill modules (AI set
validation, mc/cloze/rewrite with AI grading, local sets, results, retry, history). Real Chromium against
dist/index.html; the AI provider is mocked — browser tests, not device tests."""
import json, sys, os
exec(open('/home/claude/verbum-app/tools/desk_tests.py').read().split("install('/home/claude/verbum-app/dist/index.html')")[0])

CLOG = []
SET = {"items": [
  {"type": "mc", "prompt": "Herkes düşüş bekliyordu; ___ endeks yükseldi.", "options": ["oysa", "dolayısıyla", "üstelik", "hatta"], "answer": 0, "hint": "Beklentiye aykırılık", "explain": "Beklenenle gerçek arasındaki karşıtlık: oysa."},
  {"type": "cloze", "prompt": "Raporu zamanında teslim etti, ___ hiç hata yoktu.", "answer": "hatta", "accept": [], "hint": "tırmanma", "explain": "Bir adım ileri: hatta."},
  {"type": "rewrite", "prompt": "Yalınlaştır: “Toplantının gerçekleştirilmesi sağlandı.”", "criteria": ["fiil kullan", "kısa"], "model": "Toplantı yapıldı.", "explain": "Şişirilmiş isim yapısı yerine yalın fiil."},
  {"type": "mc", "prompt": "BROKEN", "options": ["a", "a"], "answer": 5},
  {"type": "cloze", "prompt": "no blank here", "answer": "x"},
  {"type": "mc", "prompt": "Hangisi anlam tekrarıdır?", "options": ["geri iade", "iade", "geri dönmek"], "answer": 0, "explain": "İade zaten geri vermektir."},
]}
GRADE = {"score": 8, "good": ["Yalın fiil"], "improve": ["Özne eklenebilir"], "better": "Toplantıyı yaptık."}
def mock(route):
    r = route.request
    if r.method == 'OPTIONS': return route.fulfill(status=204, headers=CORS)
    if '/v1/models' in r.url: return anthropic(route)
    data = json.loads(r.post_data or '{}'); sysm = data.get('system') if isinstance(data.get('system'), str) else json.dumps(data.get('system'))
    CLOG.append({'system': sysm, 'messages': data.get('messages')})
    if 'You grade one exercise answer' in (sysm or ''): text = json.dumps(GRADE)
    elif 'You write practice exercises' in (sysm or ''): text = json.dumps(SET, ensure_ascii=False)
    elif 'weak points' in (sysm or ''): text = '## Zayıf nokta\n- Bağlaç seçimi. Cevap: oysa'
    else: text = 'Tamam.'
    if data.get('stream'):
        ev = 'event: content_block_delta\ndata: ' + json.dumps({'type': 'content_block_delta', 'delta': {'type': 'text_delta', 'text': text}}) + '\n\n'
        return route.fulfill(status=200, headers=CORS, content_type='text/event-stream', body=ev)
    return route.fulfill(status=200, headers=CORS, content_type='application/json', body=json.dumps({'content': [{'type': 'text', 'text': text}], 'usage': {'input_tokens': 10, 'output_tokens': 5}}))

SHOTS = '/tmp/qa/shots7'; os.makedirs(SHOTS, exist_ok=True)
install('/home/claude/verbum-app/dist/index.html')
with sync_playwright() as p:
    ctx, pg, errs = fresh5(p, 'tm1', 1440, 900)
    ctx.route('https://api.anthropic.com/**', mock)
    go(pg, '#/today', 1000)
    # ── Navigation ──
    tops = pg.eval_on_selector_all('#sidebar .tm-top', 'els => els.map(e => e.getAttribute("href"))')
    ok('N1 Sidebar areas (v1.0): Konuş, Dil, Pratik, Bilgi, İlerleme, Ayarlar (each opens a hub)', tops == ['#/konus', '#/learn', '#/practice', '#/knowledge', '#/growth', '#/settings'], tops)
    ok('N2 Today and AI Koç are top-level links', pg.locator('#sidebar .tm-main a[data-nav="today"]').count() == 1 and pg.locator('#sidebar .tm-main a[data-nav="mentor"]').count() == 1)
    pg.click('#sidebar [data-gtoggle="learn"]'); pg.wait_for_timeout(200)
    ok('N3 Chevron collapses an area’s sub-items', pg.evaluate("document.querySelector('[data-group=\"learn\"]').classList.contains('closed')") and not pg.locator('#sidebar [data-group="learn"] a[data-nav="atlas"]').is_visible())
    pg.reload(); pg.wait_for_timeout(1200)
    ok('N4 Collapsed state persists', pg.evaluate("document.querySelector('[data-group=\"learn\"]').classList.contains('closed')"))
    pg.click('#sidebar [data-gtoggle="learn"]'); pg.wait_for_timeout(200)
    ok('N5 Every old screen is still in the menu', all(pg.locator(f'#sidebar .sb-group a[data-nav="{s}"]').count() >= 1 for s in ['today', 'academy', 'atlas', 'rhetoric', 'eloquence', 'zarif', 'gym', 'review', 'commlab', 'persuasion', 'masterclass', 'lexicon', 'library', 'quotes', 'collections', 'mentor', 'progress', 'settings', 'appearance', 'aisettings']))
    ok('N6 New areas in the menu: Dersler, AI Egzersizleri, rapor, kart tarayıcı, egzersiz geçmişi', pg.locator('#sidebar a[data-nav="lessons"]').count() == 1 and pg.locator('#sidebar a[data-nav="drills"]').count() == 1 and pg.locator('#sidebar a[data-xnav="report"]').count() == 1 and pg.locator('#sidebar a[data-xnav="drillhist"]').count() == 1)
    # ── Hubs ──
    go(pg, '#/learn', 1000)
    ok('H1 Language hub (v1.0): one card per area with time and status', pg.locator('#hubGrid .hub-card').count() == 5 and '≈' in pg.inner_text('#hubGrid'))
    pg.fill('#hubFind', 'retorik'); pg.wait_for_timeout(200)
    ok('H2 Hub search filters cards', pg.locator('#hubGrid .hub-card:visible').count() == 1)
    pg.fill('#hubFind', ''); pg.click('[data-cat-f="write"]'); pg.wait_for_timeout(200)
    ok('H3 Category filter', pg.locator('#hubGrid .hub-card:visible').count() == 2)
    pg.click('[data-cat-f="all"]')
    pg.click('#hubGrid [data-star="rhetoric"]'); pg.wait_for_timeout(500)
    ok('H4 Star bookmarks a card into the sidebar', pg.locator('#sidebar .tm-fav a[data-nav="rhetoric"]').count() == 1)
    pg.locator('#hubGrid .hub-card', has=pg.locator('[data-star="rhetoric"]')).locator('.hc-link').click(); pg.wait_for_timeout(900)
    ok('H5 A card opens the module page', pg.evaluate('location.hash') == '#/about/rhetoric')
    # ── Module page ──
    t = pg.inner_text('#page')
    ok('M1 Module page: before you start, statistics, how it works, in-depth lessons', all(x in t for x in ['Başlamadan önce', 'İstatistiklerin', 'Nasıl çalışır', 'Derinlemesine']))
    pg.screenshot(path=f'{SHOTS}/about_rhetoric_1440.png')
    pg.click('#modStart'); pg.wait_for_timeout(800)
    ok('M2 “Başla” opens the module itself', pg.evaluate('location.hash') == '#/rhetoric')
    for h in ['#/practice', '#/knowledge', '#/growth', '#/explore']:
        go(pg, h, 700)
    ok('M3 Practice, Knowledge, Progress and Explore hubs render cards', pg.locator('.hub-card').count() >= 6)
    # ── Lessons ──
    go(pg, '#/lessons', 900)
    ok('L1 Lessons home: 8 tracks (v1.0 speaking track first) and a next-lesson button', pg.locator('[data-track]').count() == 8 and pg.locator('#lsNext').count() == 1)
    go(pg, '#/lessons/zarif/connectors', 1000)
    t = pg.inner_text('#page')
    ok('L2 Lesson has intuition, concept, worked examples, mistakes, hook, self-check', all(x in t for x in ['Sezgi', 'Kavram', 'Çözümlü örnekler', 'Sık hatalar', 'Hafıza ipucu', 'Kendini dene']))
    ok('L3 Markdown renders (no raw tags)', '<p>' not in t and '<strong>' not in t)
    pg.click('.ls-q[data-q="0"] [data-oi="1"]'); pg.wait_for_timeout(200)
    ok('L4 Wrong answer: marked, right one shown, reason given', pg.locator('.ls-q[data-q="0"] .option.wrong').count() == 1 and pg.locator('.ls-q[data-q="0"] .option.right').count() == 1 and 'oysa' in pg.inner_text('.ls-q[data-q="0"] .ls-why'))
    pg.click('.ls-q[data-q="1"] [data-oi="0"]'); pg.click('.ls-q[data-q="2"] [data-oi="1"]'); pg.wait_for_timeout(600)
    ok('L5 Finishing the self-check saves the lesson with its score', pg.locator('#lsScore:not([hidden])').count() == 1 and (kv(pg, 'lessons:done') or {}).get('zarif.connectors', {}).get('score') == 2)
    pg.screenshot(path=f'{SHOTS}/lesson_1440.png', full_page=True)
    n0 = len(CLOG)
    pg.click('.ls-q[data-q="0"] .ls-ask'); pg.wait_for_timeout(500)
    ok('L6 “Neden? Koça sor” opens the coach with the question quoted, nothing sent', len(CLOG) == n0 and pg.locator('#apQuote:not([hidden])').count() == 1)
    go(pg, '#/lessons/zarif', 700)
    ok('L7 Track page shows the completed badge', pg.locator('[data-lesson="connectors"] .badge.ok').count() == 1)
    # ── Drills: AI set ──
    go(pg, '#/drills', 900)
    ok('D1 Drill modules listed (12 incl. v0.8 agility)', pg.locator('[data-drill]').count() == 12)
    go(pg, '#/drills/zarif', 900)
    pg.click('[data-seg="n"] [data-v="5"]'); pg.click('#drStart'); pg.wait_for_timeout(1500)
    sysm = CLOG[-1]['system']
    ok('D2 The AI is asked for a typed, explained set with the honesty rules', 'You write practice exercises' in sysm and '"type":"mc"' in sysm and 'NON-NEGOTIABLE' in sysm)
    ok('D3 Invalid items dropped (4 valid of 6)', pg.locator('.dr-top').count() == 1 and '1/4' in pg.inner_text('.dr-top'))
    pg.click('#drHint'); pg.wait_for_timeout(100)
    ok('D4 Hint shows', pg.locator('.dr-hint:not([hidden])').count() == 1)
    pg.keyboard.press('2'); pg.wait_for_timeout(300)
    ok('D5 Keyboard answer; wrong marked, explanation shown', pg.locator('.option.wrong').count() == 1 and 'oysa' in pg.inner_text('#drFb'))
    cards0 = len(idb(pg, 'cards'))
    pg.click('#drCard'); pg.wait_for_timeout(400)
    ok('D6 “Kart yap” adds the item to cards', len(idb(pg, 'cards')) == cards0 + 1)
    pg.keyboard.press('Enter'); pg.wait_for_timeout(300)
    pg.fill('#drIn', 'Hatta'); pg.keyboard.press('Enter'); pg.wait_for_timeout(300)
    ok('D7 Fill-in checked case-insensitively', pg.locator('.dr-verdict.ok').count() == 1)
    pg.keyboard.press('Enter'); pg.wait_for_timeout(300)
    pg.fill('#drIn', 'Toplantı yapıldı.'); pg.click('#drGrade'); pg.wait_for_timeout(900)
    ok('D8 Rewrite graded by the AI: score, what works, improvement, model', '8/10' in pg.inner_text('#drFb') and 'Toplantıyı yaptık' in pg.inner_text('#drFb') and 'LEARNER ANSWER' in json.dumps(CLOG[-1]['messages'], ensure_ascii=False))
    pg.click('#drNext'); pg.wait_for_timeout(300)
    pg.click('.option[data-k="1"]'); pg.wait_for_timeout(200); pg.click('#drNext'); pg.wait_for_timeout(900)
    ok('D9 Result: score, per-item review with explanations', '50%' in pg.inner_text('#page') and pg.locator('.dr-rev').count() == 4)
    ss = idb(pg, 'sessions', 'drill')
    ok('D10 Set saved with answers', len(ss) == 1 and ss[0]['correct'] == 2 and ss[0]['module'] == 'zarif')
    pg.screenshot(path=f'{SHOTS}/drill_result_1440.png', full_page=True)
    pg.click('#drSum'); pg.wait_for_timeout(900)
    ok('D11 AI weak-spot summary', 'Zayıf nokta' in pg.inner_text('#drSumOut'))
    pg.click('#drRetry'); pg.wait_for_timeout(500)
    ok('D12 Retry mistakes replays only the wrong items', '1/2' in pg.inner_text('.dr-top'))
    go(pg, '#/drills/history', 800)
    ok('D13 History lists the set', pg.locator('.dr-hrow').count() >= 1)
    # ── Drills: local set (no AI) ──
    go(pg, '#/drills/rhetoric', 800)
    pg.click('[data-seg="src"] [data-v="local"]'); pg.click('[data-seg="n"] [data-v="5"]'); pg.click('#drStart'); pg.wait_for_timeout(800)
    ok('D14 Local set from the app’s rhetoric devices', '1/5' in pg.inner_text('.dr-top') and 'yerel' in pg.inner_text('.dr-item').lower())
    go(pg, '#/drills/lesson/rhetoric.fallacies', 800)
    ok('D15 Drill from a lesson', 'Safsatalar' in pg.inner_text('#page'))
    ok('D16 No runtime errors, no overflow (desktop)', not ui_errors(errs) and not overflow(pg), ui_errors(errs)[:3])
    # ── Appearance: tabs switch + Trader Math theme ──
    go(pg, '#/appearance', 800)
    ok('A1 Navigation section with the bottom-tabs switch', pg.locator('#navTabs').count() == 1)
    ok('A2 Trader Math theme selectable', pg.locator('[data-theme-id="tradermath"]').count() == 1)
    pg.click('[data-theme-id="tradermath"]'); pg.wait_for_timeout(400); go(pg, '#/learn', 900)
    pg.screenshot(path=f'{SHOTS}/learn_tradermath_1440.png')
    ok('A3 Theme applies', pg.evaluate("document.documentElement.dataset.theme") == 'tradermath')
    ctx.close()

    for (w, h, name) in [(412, 915, 'phone'), (884, 1104, 'fold'), (360, 780, 'cover')]:
        ctx, pg, errs = fresh5(p, 'tm-' + name, w, h, True)
        ctx.route('https://api.anthropic.com/**', mock)
        go(pg, '#/learn', 1000)
        ok(f'P1 {name}: no bottom tabs by default; menu button visible', not pg.locator('.mobile-tabs').is_visible() and pg.locator('#menuBtn').is_visible())
        pg.click('#menuBtn'); pg.wait_for_timeout(500)
        ok(f'P2 {name}: menu opens as a drawer with the areas', pg.locator('#sidebar .tm-top[href="#/practice"]').is_visible())
        pg.screenshot(path=f'{SHOTS}/drawer_{name}.png')
        pg.click('#sidebar a[data-nav="drills"]'); pg.wait_for_timeout(800)
        ok(f'P3 {name}: picking an item navigates and closes the drawer', pg.evaluate('location.hash') == '#/drills' and not pg.evaluate("document.body.classList.contains('nav-open')"))
        over = []
        for r in ['#/learn', '#/about/zarif', '#/lessons/rhetoric/toulmin', '#/drills/eloquence', '#/drills/history', '#/growth']:
            go(pg, r, 700)
            if overflow(pg): over.append(r)
        ok(f'P4 {name}: no horizontal overflow on new screens', not over, over)
        go(pg, '#/lessons/rhetoric/toulmin', 700); pg.screenshot(path=f'{SHOTS}/lesson_{name}.png')
        if w < 600:  # bottom tabs were a phone-width feature (the Fold never had them)
            go(pg, '#/appearance', 700); pg.click('label.switch:has(#navTabs)'); pg.wait_for_timeout(400)
            ok(f'P5 {name}: bottom tabs come back when switched on', pg.locator('.mobile-tabs').is_visible())
        ok(f'P6 {name}: no runtime errors', not ui_errors(errs), ui_errors(errs)[:3])
        ctx.close()
print(f'\n{sum(1 for r in RESULTS if r[1])}/{len(RESULTS)} passed')
sys.exit(0 if all(r[1] for r in RESULTS) else 1)
