"""Memory-aid tests (keyword hints + memory chains). Real Chromium, mocked AI."""
import json, re, sys
exec(open('/home/claude/verbum-app/tools/polyglot_tests.py').read().split("SECTIONS = [")[0])
MLOG = []
def anth3(route):
    r = route.request
    if r.method == 'OPTIONS': return route.fulfill(status=204, headers=CORS)
    if '/v1/models' in r.url: return anthropic(route)
    data = json.loads(r.post_data or '{}'); sysm = data.get('system') if isinstance(data.get('system'), str) else json.dumps(data.get('system'))
    msgs = json.dumps(data.get('messages'), ensure_ascii=False); MLOG.append((sysm[:80], msgs[:200]))
    if 'keyword method' in sysm:
        word = re.search(r'Word \([^)]*\): ([^\\\\]+)', msgs).group(1)
        text = json.dumps({'keyword': 'kara', 'sound': f'{word} ≈ ka-ra', 'image': 'Kara bir kedi elinde dev bir kahve fincanıyla seni selamlıyor.' if 'zzbad' not in word else 'Bir kedi kahve içiyor.', 'etym': ''}, ensure_ascii=False)
    elif 'memory chain (link method)' in sysm:
        words = re.findall(r'\\n\d+\. ([^=]+?) = ', msgs)
        text = json.dumps({'title': 'Kahve zinciri', 'steps': [f'Sahnede [[{w}]] belirir ve bir sonraki kapıyı açar.' for w in words]}, ensure_ascii=False)
    else: text = 'OK'
    if data.get('stream'):
        ev = 'event: message_start\ndata: ' + json.dumps({'type': 'message_start', 'message': {'usage': {'input_tokens': 5, 'output_tokens': 1}}}) + '\n\nevent: content_block_delta\ndata: ' + json.dumps({'type': 'content_block_delta', 'delta': {'type': 'text_delta', 'text': text}}) + '\n\n'
        return route.fulfill(status=200, headers=CORS, content_type='text/event-stream', body=ev)
    return route.fulfill(status=200, headers=CORS, content_type='application/json', body=json.dumps({'content': [{'type': 'text', 'text': text}], 'usage': {'input_tokens': 10, 'output_tokens': 5}}))
def fresh2(p, name, ai):
    ctx, pg, errs = fresh(p, name, 1280, 900, ai=ai)
    ctx.route('https://api.anthropic.com/**', anth3)
    return ctx, pg, errs
def cards(pg): return idb(pg, 'cards')
install('/home/claude/verbum-app/dist/index.html')
with sync_playwright() as p:
    ctx, pg, errs = fresh2(p, 'mn-ai', True)
    go(pg, '#/la/fr/words', 900); w1 = pg.inner_text('.la-learn .headword'); pg.click('[data-act="learning"]'); pg.wait_for_timeout(2000)
    c = [x for x in cards(pg) if x['front'] == w1]
    ok('A new word card gets a keyword hint automatically', c and c[0]['extra'].get('mnemo', {}).get('keyword') == 'kara' and c[0]['extra']['mnemo']['src'] == 'ai', c[:1])
    ok('The hint prompt is a keyword-method prompt for a Turkish speaker learning French', any('keyword method' in s and w1 in m for s, m in MLOG), MLOG[-1:])
    go(pg, '#/review/lang/fr', 1000)
    ok('Front of the card offers the sound bridge only', pg.is_visible('#mnCue') and not pg.is_visible('#mnCueOut'))
    pg.click('#mnCue'); pg.wait_for_timeout(200)
    ok('Sound bridge cue shows the keyword without flipping', pg.is_visible('#mnCueOut') and 'kara' in pg.inner_text('#mnCueOut') and not pg.evaluate("document.getElementById('fc').classList.contains('flipped')"))
    ok('Hint panel is hidden before flipping', pg.evaluate("document.getElementById('mn').hidden"))
    pg.keyboard.press('Space'); pg.wait_for_timeout(300)
    ok('After flipping the full hint is shown with an AI label', not pg.evaluate("document.getElementById('mn').hidden") and 'Kara bir kedi' in pg.inner_text('#mn') and 'AI ipucu' in pg.inner_text('#mn'))
    pg.click('[data-r="3"]'); pg.wait_for_timeout(500)
    c = [x for x in cards(pg) if x['front'] == w1][0]
    ok('Grading keeps the hint on the card', c['extra'].get('mnemo', {}).get('keyword') == 'kara' and c['fsrs']['reps'] >= 1)
    # invalid AI hint is rejected (image without keyword) — manual generation shows an error, nothing saved
    pg.evaluate("""() => new Promise((res) => { const r = indexedDB.open('verbum'); r.onsuccess = () => { const now = new Date().toISOString(), old = '2020-01-01T00:00:00.000Z'; const t = r.result.transaction('cards', 'readwrite'); t.objectStore('cards').put({ id: 'card_zz', kind: 'word', front: 'zzbad', back: 'test anlamı', lang: 'en', deck: 'English', extra: {}, created: now, fsrs: { due: old, stability: 0, difficulty: 0, elapsed_days: 0, scheduled_days: 0, reps: 0, lapses: 0, state: 0, last_review: null, learning_steps: 0 } }); t.oncomplete = () => res(true); }; })""")
    go(pg, '#/review/lang/en', 900); pg.keyboard.press('Space'); pg.wait_for_timeout(200)
    pg.click('#mn [data-mn="gen"]'); pg.wait_for_timeout(1500)
    zz = [x for x in cards(pg) if x['id'] == 'card_zz'][0]
    ok('An AI hint whose image lacks the sound bridge is rejected (after one retry) and not saved', 'kullanılabilir bir ipucu' in pg.inner_text('#mn') and not zz['extra'].get('mnemo'))
    # memory chain with AI
    for _ in range(2):
        go(pg, '#/la/fr/words', 800); pg.click('[data-act="learning"]'); pg.wait_for_timeout(1200)
    go(pg, '#/review/chain/new', 900)
    n = pg.locator('[data-c]:checked').count()
    ok('New chain preselects today’s word cards', n >= 3, n)
    pg.click('#gen'); pg.wait_for_timeout(1800)
    ok('AI chain opens with every word highlighted in order', pg.evaluate('location.hash').startswith('#/review/chain/chain_') and pg.locator('.mn-w').count() == n, (pg.evaluate('location.hash'), pg.locator('.mn-w').count()))
    cid = pg.evaluate('location.hash').split('/')[-1]
    ok('Chained cards link back to the chain', sum(1 for x in cards(pg) if x['extra'].get('chain') == cid) == n)
    go(pg, f'#/review/chain/{cid}/test', 800)
    ch = [x for x in idb(pg, 'sessions', 'mchain') if x['id'] == cid][0]
    pg.locator('.mn-t input').first.fill(ch['words'][0]); pg.locator('.mn-t button').first.click(); pg.wait_for_timeout(200)
    pg.locator('.mn-t input').nth(1).fill('yanlis'); pg.locator('.mn-t button').nth(1).click(); pg.wait_for_timeout(200)
    ok('Walking the chain checks each blank', '✓' in pg.inner_text('[data-fb="0"]') and 'Doğrusu' in pg.inner_text('[data-fb="1"]'))
    go(pg, '#/review/chain', 800)
    ok('Chain list shows the chain and the hint coverage', 'Kahve zinciri' in page_text(pg) and 'ipucu' in pg.inner_text('#bulk'))
    if pg.locator('#bGo').count(): pg.click('#bGo'); pg.wait_for_timeout(2500)
    zz = [x for x in cards(pg) if x['id'] == 'card_zz'][0]
    ok('Bulk creation fills missing hints and skips unusable ones', all(x['extra'].get('mnemo') for x in cards(pg) if x['kind'] == 'word' and x['id'] != 'card_zz') and not zz['extra'].get('mnemo'))
    ok('AI phase: no runtime errors', not ui_errors(errs), errs[:3])
    ctx.close()
    # Without AI: write your own hint and chain; auto-generation off
    ctx, pg, errs = fresh2(p, 'mn-noai', False)
    go(pg, '#/la/es/words', 900); w = pg.inner_text('.la-learn .headword'); pg.click('[data-act="learning"]'); pg.wait_for_timeout(800)
    ok('Without AI nothing is generated', not [x for x in cards(pg) if x['extra'].get('mnemo')])
    go(pg, '#/review/lang/es', 900)
    ok('Cards without a hint show no cue on the front', pg.locator('#mnCue').count() == 0)
    pg.keyboard.press('Space'); pg.wait_for_timeout(200)
    pg.click('#mn [data-mn="gen"]'); pg.wait_for_timeout(400)
    ok('Without AI, “create hint” explains how to proceed', 'AI yapılandırılmadı' in pg.inner_text('#mn'))
    pg.click('#mn [data-mn="edit"]'); pg.wait_for_timeout(300)
    pg.fill('#mnK', 'ola'); pg.fill('#mnI', 'Ola diye bağıran bir dalga beni selamlıyor.'); pg.click('#mnOk'); pg.wait_for_timeout(400)
    c = [x for x in cards(pg) if x['front'] == w][0]
    ok('Your own hint is saved and labelled as yours', c['extra']['mnemo']['src'] == 'user' and 'Senin ipucun' in pg.inner_text('#mn'))
    pg.click('#mn [data-mn="del"]'); pg.wait_for_timeout(300)
    ok('A hint can be removed', not [x for x in cards(pg) if x['front'] == w][0]['extra'].get('mnemo'))
    go(pg, '#/la/es/words', 800); pg.click('[data-act="learning"]'); pg.wait_for_timeout(600)
    go(pg, '#/review/chain/new', 800); pg.locator('[data-c]').nth(0).check(); pg.locator('[data-c]').nth(1).check(); pg.wait_for_timeout(100)
    pg.click('#own'); pg.wait_for_timeout(300)
    picked = pg.evaluate("[...document.querySelectorAll('[data-c]:checked')].map((x) => x.closest('label').querySelector('b').textContent)")
    for i, wd in enumerate(picked): pg.fill(f'[data-st="{i}"]', f'Önce {wd} geliyor, sonra kapı açılıyor.')
    pg.click('#sv'); pg.wait_for_timeout(600)
    ok('A hand-written chain is saved with every word marked', pg.locator('.mn-w').count() == len(picked) and 'Senin zincirin' in page_text(pg), picked)
    go(pg, '#/settings', 800)
    ok('Settings has the auto-hint switch', pg.locator('#mnemoAuto').count() == 1)
    ok('No-AI phase: no runtime errors', not ui_errors(errs), errs[:3])
    ctx.close()
passed = sum(1 for _, c, _ in RESULTS if c)
print(f'\n{passed}/{len(RESULTS)} passed')
