"""v0.8 tests (master brief gaps): sepia reading theme, Today additions (programme, refined sentence, quote of
the day), adaptive daily programme, Practice Gym new game types and modes (daily, progressive, book), Communication
Lab (19 scenarios, interlocutor styles), conversational agility drill (timed, auto-submit), semantic
constellation, knowledge connections, mastery by area, new courses with runtime origin check, phone/Fold/cover
widths. Real Chromium against dist/index.html with mocked Wiktionary/AI — browser tests, not device tests."""
import json, sys, os, re, datetime
exec(open('/home/claude/verbum-app/tools/desk_tests.py').read().split("install('/home/claude/verbum-app/dist/index.html')")[0])

# ── Mock dictionary: a small English cluster with synonyms, antonyms and examples ──
EN = {
  'happy': (['glad', 'cheerful'], ['sad', 'unhappy'], 'She was happy to see him.', ['happiness']),
  'glad': (['happy', 'pleased'], ['sad'], 'I am glad you came.', []),
  'cheerful': (['happy', 'jolly'], ['gloomy'], 'A cheerful voice answered.', []),
  'sad': (['unhappy', 'gloomy'], ['happy', 'glad'], 'The film was sad at the end.', ['sadness']),
  'gloomy': (['sad', 'dismal'], ['cheerful'], 'It was a gloomy morning.', []),
  'unhappy': (['sad'], ['happy'], 'He seemed unhappy with the result.', []),
}
TR = {'asansör': 'From {{bor|tr|fr|ascenseur}}.', 'şoför': 'From {{bor|tr|en|chauffeur}}.'}
def wt_en(w):
    syn, ant, ex, rel = EN[w]
    return f"""==English==
===Etymology===
From {{{{inh|en|enm|{w}}}}}.
===Adjective===
{{{{en-adj}}}}
# [[{w}]], a test sense for {w}.
#: {{{{ux|en|{ex}}}}}
#: {{{{syn|en|{'|'.join(syn)}}}}}
#: {{{{ant|en|{'|'.join(ant)}}}}}
""" + (f"====Related terms====\n" + ''.join(f"* {{{{l|en|{r}}}}}\n" for r in rel) if rel else '')
def wt_tr(w):
    return f"==Turkish==\n===Etymology===\n{TR[w]}\n===Noun===\n{{{{tr-noun}}}}\n# a test sense for {w}\n"
from urllib.parse import unquote
def wikt8(route):
    u = unquote(route.request.url)
    m = re.search(r'page=([^&]+)', u)
    if 'action=parse' in u and m:
        t = m.group(1).replace('_', ' ')
        if t in EN: return route.fulfill(status=200, headers=CORS, content_type='application/json', body=json.dumps({'parse': {'title': t, 'wikitext': wt_en(t)}}))
        if t in TR: return route.fulfill(status=200, headers=CORS, content_type='application/json', body=json.dumps({'parse': {'title': t, 'wikitext': wt_tr(t)}}))
        return route.fulfill(status=200, headers=CORS, content_type='application/json', body=json.dumps({'error': {'code': 'missingtitle'}}))
    return route.fulfill(status=404, headers=CORS, body='')

CLOG = []
AGI = {"items": [{"type": "rewrite", "prompt": f"[Toplantıda, {i}. durum] “Kısaca, neden sizi seçelim?”", "criteria": ["kısa", "yerinde"], "model": "Çünkü işi zamanında ve ölçülebilir sonuçla teslim ederiz.", "explain": "Kısa ve somut."} for i in range(10)]}
def mock8(route):
    r = route.request
    if r.method == 'OPTIONS': return route.fulfill(status=204, headers=CORS)
    if '/v1/models' in r.url: return anthropic(route)
    data = json.loads(r.post_data or '{}'); sysm = data.get('system') if isinstance(data.get('system'), str) else json.dumps(data.get('system'))
    CLOG.append({'system': sysm or '', 'messages': data.get('messages')})
    if 'You grade one exercise answer' in (sysm or ''): text = json.dumps({"score": 8, "good": ["Kısa"], "improve": ["Somut örnek"], "better": "Sonuç odaklıyız."})
    elif 'You write practice exercises' in (sysm or ''): text = json.dumps(AGI, ensure_ascii=False)
    elif 'role-playing a character' in (sysm or ''): text = 'Rakamlarla konuşalım, lütfen.'
    else: text = '**Değerlendirme** — iyi.'
    if data.get('stream'):
        ev = 'event: content_block_delta\ndata: ' + json.dumps({'type': 'content_block_delta', 'delta': {'type': 'text_delta', 'text': text}}) + '\n\n'
        return route.fulfill(status=200, headers=CORS, content_type='text/event-stream', body=ev)
    return route.fulfill(status=200, headers=CORS, content_type='application/json', body=json.dumps({'content': [{'type': 'text', 'text': text}], 'usage': {'input_tokens': 10, 'output_tokens': 5}}))

def put(pg, store, objs):
    pg.evaluate("""([s, xs]) => new Promise((res) => { const r = indexedDB.open('verbum'); r.onsuccess = () => { const t = r.result.transaction(s, 'readwrite'); xs.forEach((x) => t.objectStore(s).put(x)); t.oncomplete = () => res(true); }; })""", [store, objs])
def first_q(pg): return pg.inner_text('.player .q')

SHOTS = '/tmp/qa/shots8'; os.makedirs(SHOTS, exist_ok=True)
install('/home/claude/verbum-app/dist/index.html')
TODAY = datetime.date.today().isoformat()
with sync_playwright() as p:
    ctx, pg, errs = fresh5(p, 'v08', 1440, 900)
    ctx.route('https://en.wiktionary.org/**', wikt8); ctx.route('https://sozluk.gov.tr/**', lambda r: r.fulfill(status=404, headers=CORS, body=''))
    ctx.route('https://api.anthropic.com/**', mock8)
    # ── Sepia theme ──
    go(pg, '#/appearance', 900)
    ok('S1 Appearance lists 11 themes incl. Sepia reading', pg.locator('[data-theme-id]').count() == 11 and pg.locator('[data-theme-id="sepia"]').count() == 1)
    pg.click('[data-theme-id="sepia"]'); pg.wait_for_timeout(500)
    bg = pg.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()")
    ok('S2 Sepia applies warm paper background', bg.lower() == '#f3ead7', bg)
    pg.screenshot(path=f'{SHOTS}/sepia_lexicon_prep.png')
    # ── Seed: dictionary entries (through the real lookup path), quotes, a book with highlights ──
    for w in EN: go(pg, f'#/lexicon/{w}/en', 1100)
    ok('L1 Lexicon entries cached for the cluster', len(idb(pg, 'lex')) >= 6, len(idb(pg, 'lex')))
    go(pg, '#/lexicon/happy/en', 1200)
    ok('K1 Semantic constellation section on the entry', pg.locator('details[data-acc="constellation"]').count() == 1)
    pg.evaluate("document.querySelector('details[data-acc=\"constellation\"]').open = true"); pg.wait_for_timeout(200)
    nodes = pg.locator('.constel [data-cw]').count()
    ok('K2 Constellation draws one star per synonym/antonym/family word (2+2+1)', nodes == 5, nodes)
    ok('K3 Constellation is labelled as meaning, not etymology', 'köken haritası değil' in pg.inner_text('details[data-acc="constellation"]') or 'not of origin' in pg.inner_text('details[data-acc="constellation"]'))
    pg.click('[data-act="save"]'); pg.wait_for_timeout(600)
    go(pg, '#/lexicon/sad/en', 1200); pg.click('[data-act="save"]'); pg.wait_for_timeout(600)
    go(pg, '#/lexicon/happy/en', 1200); pg.evaluate("document.querySelector('details[data-acc=\"constellation\"]').open = true"); pg.wait_for_timeout(500)
    ok('K4 Stars already in your cards are marked ★', '★ sad' in pg.text_content('.constel'), pg.text_content('.constel')[:200])
    pg.locator('details[data-acc="constellation"]').screenshot(path=f'{SHOTS}/constellation.png')
    put(pg, 'notes', [{'id': f'q{i}', 'kind': 'quote', 'text': t, 'author': a, 'status': 'authentic', 'source': s, 'at': '2026-12-01T10:00:00Z'} for i, (t, a, s) in enumerate([
        ('Bildiğim tek şey, hiçbir şey bilmediğimdir.', 'Sokrates (Platon aktarımı)', 'Savunma'), ('Hayatta en hakiki mürşit ilimdir.', 'Mustafa Kemal Atatürk', '1924 nutku'),
        ('Ölçmek, bilmektir.', 'Lord Kelvin (atfedilen)', ''), ('Az olsun, öz olsun.', 'Atasözü', 'TDK'), ('Disputed one', 'Someone', '')])])
    put(pg, 'notes', [{'id': 'q9', 'kind': 'quote', 'text': 'Unverified line', 'author': 'X', 'status': 'unverified', 'at': '2026-12-01T10:00:00Z'}])
    put(pg, 'books', [{'id': 'bk1', 'title': 'Test Kitabı', 'author': 'Yazar Bir', 'added': '2026-12-01T10:00:00Z', 'chapters': 1}])
    put(pg, 'notes', [{'id': f'hl{i}', 'kind': 'highlight', 'book': 'bk1', 'ch': 0, 'page': 10 + i, 'note': '', 'at': '2026-12-01T10:00:00Z', 'text': t} for i, t in enumerate([
        'Dikkatli bir okur, metnin sessiz kalan yerlerine de kulak verir ve oradaki anlamı sabırla arar.',
        'Kelimeler, düşüncenin elbisesidir; elbise kötü dikilirse düşünce de kendini doğru gösteremez.',
        'İyi bir konuşmacı önce dinler, sonra kısa ve açık bir cümleyle karşısındakinin derdine dokunur.'])])
    # ── Today ──
    go(pg, '#/today', 1500)
    secs = pg.eval_on_selector_all('[data-s]', 'els => els.map(e => e.dataset.s)')
    ok('T1 Today shows Bugünün programı, Günün zarif cümlesi, Günün alıntısı', all(s in secs for s in ['plan', 'sentence', 'quote']), secs)
    qt = pg.inner_text('[data-s="quote"]')
    ok('T2 Quote of the day comes only from verified (authentic) quotes', 'Unverified line' not in qt and any(t[:20] in qt for t in ['Bildiğim tek şey', 'Hayatta en hakiki', 'Ölçmek, bilmektir', 'Az olsun, öz olsun', 'Disputed one']), qt[:200])
    ok('T3 Refined sentence links to its Zarif card', pg.locator('[data-s="sentence"] a[href^="#/zarif/k/"]').count() >= 1)
    pg.screenshot(path=f'{SHOTS}/today_sepia.png', full_page=False)
    # ── Plan ──
    go(pg, '#/plan', 1200)
    ok('P1 Daily programme shows three blocks', pg.locator('.pl-block').count() == 3, pg.locator('.pl-block').count())
    n30 = pg.locator('.pl-step').count()
    pg.click('#plMin [data-m="5"]'); pg.wait_for_timeout(800)
    n5 = pg.locator('.pl-step').count()
    ok('P2 5 minutes → shorter programme than 30', 0 < n5 < n30, (n5, n30))
    ok('P3 Minutes choice is saved to settings', (kv(pg, 'settings') or {}).get('dailyMinutes') == 5, (kv(pg, 'settings') or {}).get('dailyMinutes'))
    pg.click('#plMin [data-m="30"]'); pg.wait_for_timeout(800)
    sid = pg.locator('[data-chk]').first.get_attribute('data-chk')
    pg.locator('[data-chk]').first.check(); pg.wait_for_timeout(500)
    ok('P4 Ticking a step persists for today', (kv(pg, f'plan:{TODAY}') or {}).get(sid) is True, kv(pg, f'plan:{TODAY}'))
    pg.reload(); pg.wait_for_timeout(1500)
    ok('P5 Tick survives reload', pg.locator(f'[data-chk="{sid}"]').is_checked())
    pg.screenshot(path=f'{SHOTS}/plan.png')
    # ── Gym: new game types ──
    go(pg, '#/gym', 1200)
    ready = pg.eval_on_selector_all('a[href^="#/gym/play/mixed/"]', 'els => els.map(e => e.getAttribute("href").split("/").pop())')
    ok('G1 New game types ready from data: antonym, complete, register, root, quote, lesson, book', all(t in ready for t in ['antonym', 'complete', 'register', 'root', 'quote', 'lesson', 'book']), ready)
    ok('G2 Seven modes incl. daily, progressive, book', pg.locator('[data-mode]').count() == 7)
    ok('G3 Book-specific review lists the book', pg.locator('[data-book="bk1"]').count() == 1)
    pg.screenshot(path=f'{SHOTS}/gym.png', full_page=True)
    def play(route, n=1):
        go(pg, '#/gym', 400); go(pg, route, 900); pg.click('#start'); pg.wait_for_timeout(500)
    for t, check in [('antonym', lambda q: 'zıt' in q or 'antonym' in q), ('complete', lambda q: '_____' in q), ('register', lambda q: 'üslup' in q or 'register' in q),
                     ('root', lambda q: 'kök' in q or 'root' in q), ('quote', lambda q: q.startswith('“')), ('lesson', lambda q: len(q) > 8), ('book', lambda q: '_____' in q)]:
        play(f'#/gym/play/mixed/{t}')
        q = first_q(pg)
        ok(f'G4 {t}: question generated', check(q), q[:120])
        if t == 'quote': ok('G5 Quote recall never uses unverified quotes', 'Unverified line' not in q)
        if t == 'antonym':
            opts = pg.eval_on_selector_all('.option', 'els => els.map(e => e.innerText)')
            for _ in range(8):
                word = re.search(r'“([^”]+)”', q).group(1)
                if word in EN: break
                play('#/gym/play/mixed/antonym'); q = first_q(pg)
            ants = EN.get(word, ([], [], '', []))[1] if word in EN else []
            opts = [o.split('\n')[-1].strip() for o in pg.eval_on_selector_all('.option', 'els => els.map(e => e.innerText)')]
            ok('G6 Antonym question: exactly one option is a source antonym of the word', word in EN and sum(1 for o in opts if o in ants) == 1, (word, opts))
    # Daily: same seed → same first question
    play('#/gym/play/daily/all'); q1 = first_q(pg)
    play('#/gym/play/daily/all'); q2 = first_q(pg)
    ok('G7 Daily challenge is seeded by date (same first question twice)', q1 == q2, (q1[:60], q2[:60]))
    for _ in range(10):
        pg.locator('.option').first.click(); pg.wait_for_timeout(150)
        if pg.locator('#submit').count(): pg.click('#submit'); pg.wait_for_timeout(150)
        if pg.locator('#next').count(): pg.click('#next'); pg.wait_for_timeout(200)
        if pg.locator('#again').count(): break
    pg.wait_for_timeout(500)
    gs = [s for s in idb(pg, 'sessions', 'gym') if s.get('mode') == 'daily']
    ok('G8 Daily session saved with per-type accuracy', gs and gs[-1].get('n') == 10 and isinstance(gs[-1].get('perType'), dict) and gs[-1].get('day') == TODAY, gs[-1] if gs else None)
    go(pg, '#/gym', 900)
    ok('G9 Gym shows today’s daily result', 'Bugün' in pg.inner_text('[data-mode="daily"]') or 'Today' in pg.inner_text('[data-mode="daily"]'))
    play('#/gym/play/progressive/all')
    ok('G10 Progressive mode starts at tier 1', 'Kademe 1/4' in pg.inner_text('.player') or 'Tier 1/4' in pg.inner_text('.player'))
    play('#/gym/play/book/bk1')
    ok('G11 Book mode: gap-fill from that book, page cited', '_____' in first_q(pg) and 'Test Kitabı' in pg.inner_text('.player .eyebrow'), pg.inner_text('.player .eyebrow'))
    pg.screenshot(path=f'{SHOTS}/gym_book.png')
    # ── Communication Lab ──
    go(pg, '#/commlab', 900)
    ok('C1 Communication Lab has 19 scenarios', pg.locator('#scen .card').count() == 19, pg.locator('#scen .card').count())
    go(pg, '#/commlab/listening', 900)
    ok('C2 Interlocutor style selector with 7 styles', pg.locator('#style option').count() == 7)
    pg.select_option('#style', 'analytical'); pg.click('#go'); pg.wait_for_timeout(500)
    for line in ['Seni dinliyorum; en çok neyi düşünüyorsun?', 'Yani asıl mesele belirsizlik, öyle mi?']:
        pg.fill('#msg', line); pg.click('#send'); pg.wait_for_timeout(700)
    rp = [c for c in CLOG if 'role-playing a character' in c['system']]
    ok('C3 Character prompt carries the chosen style', rp and 'precise and data-minded' in rp[-1]['system'])
    pg.click('#end'); pg.wait_for_timeout(1200)
    ev = [c for c in CLOG if 'Conversation Coach. Evaluate' in c['system']]
    evp = json.dumps(ev[-1]['messages'], ensure_ascii=False) if ev else ''
    ok('C4 Evaluation asks for alternatives, reflection questions and style adaptation', 'alternative responses' in evp and 'reflection questions' in evp and 'adapted to the interlocutor' in evp, evp[:200])
    cs = idb(pg, 'sessions', 'conversation')
    ok('C5 Conversation saved with its style', cs and cs[-1].get('style') == 'analytical' and cs[-1].get('scenario') == 'listening')
    pg.screenshot(path=f'{SHOTS}/commlab_style.png')
    # ── Agility drill (timed, auto-submit at zero) ──
    go(pg, '#/drills', 900)
    ok('A1 Agility module listed in AI drills', pg.locator('a[href="#/drills/agility"]').count() >= 1)
    go(pg, '#/drills/agility', 900)
    pg.click('#drStart'); pg.wait_for_selector('.dr-item', timeout=10000); pg.wait_for_timeout(600)
    SKIP = "window.__o ||= Date.now; window.__skew = (window.__skew || 0) + 46000; Date.now = () => window.__o() + window.__skew;"
    ok('A2 Countdown shown on timed item', pg.locator('.dr-clock .timer').count() == 1, pg.inner_text('.dr-item')[:200])
    pg.fill('#drIn', 'Çünkü sonuç odaklıyız.')
    pg.evaluate(SKIP); pg.wait_for_timeout(1500)
    ok('A3 At zero the written answer is submitted and graded', pg.locator('.dr-score').count() == 1 and pg.locator('#drIn').is_disabled(), pg.inner_text('.dr-item')[-200:])
    gp = [c for c in CLOG if 'You grade one exercise answer' in c['system']]
    ok('A4 Grader told this was a timed conversational reply', gp and 'timed conversational reply' in gp[-1]['system'])
    pg.click('#drNext'); pg.wait_for_timeout(600)
    ok('A6 Next item starts empty (previous answer is not restored as a draft)', pg.input_value('#drIn') == '', pg.input_value('#drIn'))
    pg.evaluate(SKIP); pg.wait_for_timeout(1200)
    ok('A5 Empty answer at zero → marked wrong with model answer, no AI call', ('Süre doldu' in pg.inner_text('.dr-item') or 'Time ran out' in pg.inner_text('.dr-item')) and len([c for c in CLOG if 'You grade one exercise answer' in c['system']]) == len(gp))
    pg.screenshot(path=f'{SHOTS}/agility.png')
    ctx.close()

    # ── Second profile (real clock): connections, analytics, courses, widths ──
    ctx, pg, errs = fresh5(p, 'v08b', 1440, 900)
    ctx.route('https://en.wiktionary.org/**', wikt8); ctx.route('https://sozluk.gov.tr/**', lambda r: r.fulfill(status=404, headers=CORS, body=''))
    ctx.route('https://api.anthropic.com/**', mock8)
    go(pg, '#/lexicon/happy/en', 1300); pg.click('[data-act="save"]'); pg.wait_for_timeout(500)
    put(pg, 'notes', [{'id': 'n1', 'kind': 'note', 'title': 'happy', 'text': 'Use happy for contentment, glad for relief.', 'source': 'Sözlük', 'at': '2026-12-01T10:00:00Z'}])
    go(pg, '#/connections', 900)
    ok('X1 Connections in the Knowledge menu and hub', pg.locator('#sidebar a[data-nav="connections"]').count() == 1)
    pg.fill('#cxQ', 'happy'); pg.press('#cxQ', 'Enter'); pg.wait_for_timeout(1500)
    ok('X2 Search routes to #/connections/happy', pg.evaluate('location.hash').startswith('#/connections/happy'))
    groups = pg.eval_on_selector_all('.cx-group', 'els => els.map(e => e.id)')
    ok('X3 Finds lexicon entry, card and note', all(g in groups for g in ['cx-lex', 'cx-cards', 'cx-notes']), groups)
    ok('X4 Labelled as text match, not semantic/etymological claim', 'köken ilişkisi iddiası değildir' in pg.inner_text('#page') or 'not a claim of semantic' in pg.inner_text('#page'))
    pg.screenshot(path=f'{SHOTS}/connections.png', full_page=True)
    go(pg, '#/connections/geri%20%C3%A7a%C4%9F%C4%B1rma/tr', 1500)
    ok('X5 Lesson content is connected (geri çağırma → Kelime lesson)', pg.locator('#cx-lessons a[href="#/lessons/vocab/retrieval"]').count() == 1, pg.eval_on_selector_all('.cx-group', 'els => els.map(e => e.id)'))
    go(pg, '#/connections/zzqx/tr', 1200)
    ok('X6 No-match empty state', pg.locator('.empty').count() == 1)
    # Analytics
    put(pg, 'sessions', [{'id': f'dr{i}', 'kind': 'drill', 'module': 'zarif', 'title': 'Zarif', 'at': datetime.datetime.utcnow().isoformat() + 'Z', 'score': s, 'n': 10, 'correct': s // 10, 'items': []} for i, s in enumerate([70, 80, 90])]
        + [{'id': 'gy1', 'kind': 'gym', 'mode': 'mixed', 'game': 'all', 'at': datetime.datetime.utcnow().isoformat() + 'Z', 'score': 4, 'n': 5, 'perType': {'antonym': [3, 4], 'root': [1, 1]}}])
    pg.evaluate("""() => new Promise((res) => { const r = indexedDB.open('verbum'); r.onsuccess = () => { const t = r.result.transaction('kv', 'readwrite'); t.objectStore('kv').put({ k: 'lessons:done', v: { 'vocab.retrieval': { at: new Date().toISOString(), score: 3, of: 4 } } }); t.oncomplete = () => res(); }; })""")
    go(pg, '#/progress', 1400)
    mg = pg.inner_text('.mastery-grid')
    ok('M1 Mastery by area: lessons (8 tracks incl. v1.0 speaking), drills, gym', pg.locator('.mastery-grid .card').count() == 3 and pg.locator('.mastery-grid .card').first.locator('.mrow').count() == 8, mg[:300])
    ok('M2 Drill mean of last sets (80%) and gym accuracy (75%); 1 try → too few', '80%' in mg and '75%' in mg and ('veri az' in mg or 'too few' in mg), mg)
    ok('M3 Lesson track shows 1/x and 75%', re.search(r'1/\d', mg) and '75%' in mg)
    pg.locator('.mastery-grid').screenshot(path=f'{SHOTS}/mastery.png')
    # Courses
    go(pg, '#/academy', 1000)
    ok('V1 New courses: French-derived Turkish and Academic English', pg.locator('a[href="#/academy/course/tr-fransiz"]').count() == 1 and pg.locator('a[href="#/academy/course/en-academic"]').count() == 1)
    go(pg, '#/academy/course/tr-fransiz', 1000)
    ok('V2 Course states that origins live in the source', 'kaynaktadır' in pg.inner_text('#page') or 'lives in the source' in pg.inner_text('#page'))
    pg.click('#ocRun'); pg.wait_for_timeout(9000)
    oc = pg.inner_text('#ocOut')
    ok('V3 Origin check: asansör ✓ (fr), şoför ⚠ (source says English here), others — (no claim)', '✓ asansör' in oc and '⚠ şoför' in oc and '— ' in oc, oc[:400])
    ok('V4 Mismatch called out with the source’s language', 'Kaynak farklı köken veriyor' in oc or 'another origin' in oc)
    pg.screenshot(path=f'{SHOTS}/course_fr.png')
    ok('Z1 No runtime errors (desktop)', not ui_errors(errs), ui_errors(errs)[:3])
    ctx.close()

    for name, w, h in [('phone', 412, 915), ('fold', 884, 1104), ('cover', 360, 780)]:
        ctx, pg, errs = fresh5(p, 'v08' + name, w, h, mob=True)
        ctx.route('https://en.wiktionary.org/**', wikt8); ctx.route('https://api.anthropic.com/**', mock8)
        over = []
        for r in ['#/today', '#/plan', '#/gym', '#/gym/play/daily/all', '#/connections/happy/en', '#/progress', '#/commlab', '#/commlab/listening', '#/drills/agility', '#/academy/course/tr-fransiz', '#/lexicon/happy/en']:
            go(pg, r, 1100)
            if overflow(pg): over.append(r)
        ok(f'W1 {name}: no horizontal overflow on v0.8 screens', not over, over)
        go(pg, '#/lexicon/happy/en', 1200); pg.evaluate("document.querySelector('details[data-acc=\"constellation\"]') && (document.querySelector('details[data-acc=\"constellation\"]').open = true)"); pg.wait_for_timeout(300)
        bw = pg.evaluate("(() => { const s = document.querySelector('.constel'); return s ? s.getBoundingClientRect().width : 0 })()")
        ok(f'W2 {name}: constellation fits the screen', 0 < bw <= w, bw)
        go(pg, '#/plan', 1000); pg.screenshot(path=f'{SHOTS}/plan_{name}.png')
        ncards = len(idb(pg, 'cards'))
        ok(f'W4 {name}: review step shown only when there is something to review', (pg.locator('[data-step="review"]').count() == 1) == (ncards > 0), ncards)
        go(pg, '#/gym', 1000); pg.screenshot(path=f'{SHOTS}/gym_{name}.png')
        ok(f'W3 {name}: no runtime errors', not ui_errors(errs), ui_errors(errs)[:3])
        ctx.close()
    ctx, pg, errs = fresh5(p, 'v08empty', 412, 915, mob=True, ai=False)
    go(pg, '#/plan', 1200)
    ok('W5 Empty profile: no review steps marked done without any work', pg.locator('[data-step="review"]').count() == 0 and pg.locator('[data-step="review2"]').count() == 0 and pg.locator('.pl-step').count() > 0)
    ok('W6 Empty profile: no runtime errors', not ui_errors(errs), ui_errors(errs)[:3])
    ctx.close()
print(f'\n{sum(1 for r in RESULTS if r[1])}/{len(RESULTS)} passed')
sys.exit(0 if all(r[1] for r in RESULTS) else 1)
