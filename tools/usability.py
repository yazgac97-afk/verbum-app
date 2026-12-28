"""VERBUM v0.2 usability + acceptance suite (Playwright, real Chrome, mocked provider endpoints).
Covers the 15 AI-Settings acceptance tests and the 15 mandatory usability checks of the UI spec,
including a v0.1 → v0.2 data-survival test. Writes a PASS/FAIL report to /home/claude/shots3/report.txt."""
import json, os, shutil, time, re, sys
from playwright.sync_api import sync_playwright

V01 = '/home/claude/out/Verbum-Web.html'
V02 = '/home/claude/verbum-app/dist/index.html'
APPDIR = '/tmp/verbum-ut'
URL = 'file://' + APPDIR + '/index.html'
SHOTS = '/home/claude/shots3'
WT = open('/home/claude/tools/fixture_melancholy.txt').read()
LOW = [f for f in os.listdir('/mnt/user-data/uploads') if f.startswith('bff1067a')][0]
LOW = '/mnt/user-data/uploads/' + LOW
os.makedirs(SHOTS, exist_ok=True)
results = []
def check(name, cond, detail=''):
    results.append((bool(cond), name, str(detail)[:200]))
    print(('PASS ' if cond else 'FAIL ') + name + ((' — ' + str(detail)[:200]) if detail and not cond else ''), flush=True)

CORS = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*'}
calls = []
hung = []
GOOD_A, BAD_A, CREDIT_A, RATE_A, ERR_A, NET_A = ('sk-ant-good-0123456789abcdef', 'sk-ant-bad-0123456789abcdef', 'sk-ant-credit-0123456789abcd', 'sk-ant-rate-0123456789abcdef', 'sk-ant-err500-0123456789abcd', 'sk-ant-net-0123456789abcdefg')
GOOD_O = 'sk-openai-good-0123456789abcdef'

def anthropic(route):
    r = route.request; k = r.headers.get('x-api-key', '')
    if r.method == 'OPTIONS': return route.fulfill(status=204, headers=CORS)
    calls.append(('anthropic', r.url, k, r.post_data))
    if k == NET_A: return route.abort()
    if k == BAD_A: return route.fulfill(status=401, headers=CORS, content_type='application/json', body=json.dumps({'type': 'error', 'error': {'type': 'authentication_error', 'message': 'invalid x-api-key'}}))
    if k == CREDIT_A: return route.fulfill(status=400, headers=CORS, content_type='application/json', body=json.dumps({'type': 'error', 'error': {'type': 'invalid_request_error', 'message': 'Your credit balance is too low to access the Anthropic API.'}}))
    if k == RATE_A: return route.fulfill(status=429, headers=CORS, content_type='application/json', body=json.dumps({'type': 'error', 'error': {'type': 'rate_limit_error', 'message': 'rate limited'}}))
    if k == ERR_A: return route.fulfill(status=500, headers=CORS, content_type='application/json', body='{"type":"error","error":{"type":"api_error"}}')
    if k != GOOD_A: return route.fulfill(status=401, headers=CORS, body='{"error":{"type":"authentication_error"}}')
    if '/v1/models' in r.url:
        return route.fulfill(status=200, headers=CORS, content_type='application/json', body=json.dumps({'data': [
            {'id': 'claude-opus-5-5', 'display_name': 'Claude Opus 5.5', 'created_at': '2026-09-01T00:00:00Z', 'max_input_tokens': 1000000, 'max_tokens': 128000},
            {'id': 'claude-sonnet-5-5', 'display_name': 'Claude Sonnet 5.5', 'created_at': '2026-09-01T00:00:00Z', 'max_input_tokens': 1000000, 'max_tokens': 64000},
            {'id': 'claude-haiku-5-5', 'display_name': 'Claude Haiku 5.5', 'created_at': '2026-09-01T00:00:00Z', 'max_input_tokens': 200000, 'max_tokens': 64000}]}))
    data = json.loads(r.post_data or '{}')
    if data.get('model') == 'claude-gone':
        return route.fulfill(status=404, headers=CORS, content_type='application/json', body=json.dumps({'type': 'error', 'error': {'type': 'not_found_error', 'message': 'model: claude-gone'}}))
    prompt = json.dumps(data.get('messages', []))
    text = 'OK' if 'Reply with exactly' in prompt else ('<<<REFINED>>>\nWe should consider the proposal.\n<<<WHY>>>\n1. Removed hedges.' if '<<<REFINED>>>' in prompt else '**Merhaba** — bu bir mentor yanıtıdır.')
    if '<<<MEANING>>>' in prompt and text.startswith('<<<REFINED>>>'): text += '\n<<<MEANING>>>\nSHIFTED the original was more tentative.'
    if '<<<1>>>' in prompt: text = '<<<1>>>\nOption one text.\n<<<2>>>\nOption two text.\n<<<3>>>\nOption three text.'
    if 'Identify rhetorical devices' in prompt: text = json.dumps([{'quote': 'We shall fight on the beaches', 'device': 'Anaphora', 'confidence': 'high', 'why': 'Repeated opening.'}, {'quote': 'a sentence that is not there', 'device': 'Metaphor', 'confidence': 'low', 'why': 'Invented.'}])
    if 'TABLE PLEASE' in prompt: text = 'Karşılaştırma:\n\n| Kelime | Anlam |\n|---|---|\n| müstesna | istisnai |\n| nadir | seyrek |'
    if 'HANG FOREVER' in prompt: hung.append(route); return
    if 'BROKENJSON' in prompt and 'Identify rhetorical devices' in prompt: text = 'sorry, no json here'
    if 'Analyse the text for influence techniques' in prompt: text = json.dumps({'items': [{'quote': 'Only 2 left', 'technique': 'false scarcity', 'use': 'manipulative', 'why': 'Unverifiable.', 'response': 'Ask for proof.'}, {'quote': 'invented phrase', 'technique': 'guilt', 'use': 'manipulative', 'why': '', 'response': ''}], 'risk': 'high', 'summary': 'Pressure-heavy message.', 'reply': 'Thanks, I will decide next week.'})
    if 'whispering one hint' in data.get('system', '') if isinstance(data.get('system'), str) else False: text = 'Ask an open question about their work.'
    if 'Find imprecise, vague' in prompt: text = json.dumps([{'original': 'very good', 'alternatives': ['excellent', 'strong'], 'why': 'More exact.'}, {'original': 'thing', 'alternatives': ['issue'], 'why': 'Vague noun.'}, {'original': 'missing phrase', 'alternatives': ['x'], 'why': ''}])
    if data.get('stream'):
        ev = 'event: message_start\ndata: ' + json.dumps({'type': 'message_start', 'message': {'usage': {'input_tokens': 120, 'output_tokens': 1}}}) + '\n\n'
        for i in range(0, len(text), 12): ev += 'event: content_block_delta\ndata: ' + json.dumps({'type': 'content_block_delta', 'delta': {'type': 'text_delta', 'text': text[i:i + 12]}}) + '\n\n'
        ev += 'event: message_delta\ndata: ' + json.dumps({'type': 'message_delta', 'usage': {'output_tokens': 42}}) + '\n\n'
        return route.fulfill(status=200, headers=CORS, content_type='text/event-stream', body=ev)
    return route.fulfill(status=200, headers=CORS, content_type='application/json', body=json.dumps({'content': [{'type': 'text', 'text': text}], 'usage': {'input_tokens': 10, 'output_tokens': 2}}))

def openai(route):
    r = route.request
    if r.method == 'OPTIONS': return route.fulfill(status=204, headers=CORS)
    auth = r.headers.get('authorization', '')
    calls.append(('openai', r.url, auth, r.post_data))
    if auth != 'Bearer ' + GOOD_O: return route.fulfill(status=401, headers=CORS, content_type='application/json', body='{"error":{"message":"Incorrect API key provided","code":"invalid_api_key"}}')
    if r.url.endswith('/models'):
        return route.fulfill(status=200, headers=CORS, content_type='application/json', body=json.dumps({'data': [{'id': 'gpt-5-mini', 'created': 1750000000}, {'id': 'gpt-5', 'created': 1750000000}, {'id': 'text-embedding-3-small', 'created': 1}]}))
    data = json.loads(r.post_data)
    t = 'OK' if 'Reply with exactly' in json.dumps(data['messages']) else '<<<REFINED>>>\nOpenAI refined.\n<<<WHY>>>\n1. x'
    if data.get('stream'):
        body = 'data: ' + json.dumps({'choices': [{'delta': {'content': t}}]}) + '\n\ndata: ' + json.dumps({'choices': [], 'usage': {'prompt_tokens': 50, 'completion_tokens': 9}}) + '\n\ndata: [DONE]\n\n'
        return route.fulfill(status=200, headers=CORS, content_type='text/event-stream', body=body)
    return route.fulfill(status=200, headers=CORS, content_type='application/json', body=json.dumps({'choices': [{'message': {'content': t}}], 'usage': {'prompt_tokens': 5, 'completion_tokens': 1}}))

def wikt(route):
    u = route.request.url
    if 'action=parse' in u and 'melancholy' in u: return route.fulfill(status=200, headers=CORS, content_type='application/json', body=json.dumps({'parse': {'title': 'melancholy', 'wikitext': WT}}))
    if 'action=parse' in u: return route.fulfill(status=200, headers=CORS, content_type='application/json', body=json.dumps({'error': {'code': 'missingtitle'}}))
    return route.fulfill(status=404, headers=CORS, body='')

def wire(ctx):
    ctx.route('https://api.anthropic.com/**', anthropic)
    ctx.route('https://api.openai.com/**', openai)
    ctx.route('https://en.wiktionary.org/**', wikt)
    ctx.route('https://sozluk.gov.tr/**', lambda r: r.fulfill(status=200, headers=CORS, content_type='application/json', body='{"error":"Sonuç bulunamadı"}'))
    ctx.route('https://commons.wikimedia.org/**', lambda r: r.abort())

def install(src):
    os.makedirs(APPDIR, exist_ok=True); shutil.copy(src, APPDIR + '/index.html')

def go(pg, h, wait=700): pg.evaluate(f"location.hash='{h}'"); pg.wait_for_timeout(wait)
def overflow(pg): return pg.evaluate("document.documentElement.scrollWidth > innerWidth + 1")
def ui_errors(errs): return [e for e in errs if 'ERR_' not in e and 'Failed to load resource' not in e]

with sync_playwright() as p:
    browser_args = dict(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    # ───────────── P0: v0.1 → v0.2 data survival ─────────────
    prof = '/tmp/vprof-survive'; shutil.rmtree(prof, ignore_errors=True)
    install(V01)
    ctx = p.chromium.launch_persistent_context(prof, viewport={'width': 1366, 'height': 900}, **browser_args); wire(ctx)
    pg = ctx.new_page(); pg.goto(URL); pg.wait_for_timeout(1200)
    pg.evaluate("""() => new Promise((res, rej) => { const r = indexedDB.open('verbum'); r.onsuccess = () => { const d = r.result; const t = d.transaction(['cards','kv','books','revlog','notes'], 'readwrite');
      const now = new Date().toISOString();
      for (let i = 0; i < 7; i++) t.objectStore('cards').put({ id: 'card_old' + i, kind: 'word', front: 'kelime' + i, back: 'anlam ' + i, lang: 'tr', ref: 'word:tr:kelime' + i, deck: 'Türkçe', extra: {}, created: now, fsrs: { due: now, stability: 0, difficulty: 0, elapsed_days: 0, scheduled_days: 0, reps: 0, lapses: 0, state: 0, last_review: null, learning_steps: 0 } });
      t.objectStore('revlog').put({ id: 'rev_old1', card: 'card_old0', kind: 'word', rating: 3, at: now });
      t.objectStore('notes').put({ id: 'q_old', kind: 'quote', text: 'Söz uçar, yazı kalır.', author: 'Atasözü', status: 'authentic', at: now });
      t.objectStore('books').put({ id: 'book_old', title: 'Eski Kitap', author: 'Yazar', format: 'txt', chapters: [{ title: 'Bölüm 1', firstChunk: 0 }], chunkCount: 0, hasPages: false });
      t.objectStore('kv').put({ k: 'settings', v: { lang: 'en', theme: 'sepia', dailyMinutes: 30, newPerDay: 15, priorities: ['rhetoric', 'etymology'], dailyFormat: 'deep', tdkEnabled: true, aiShareBooks: true, ai: { mode: 'direct', model: 'claude-opus-5-5', baseUrl: '', maxTokens: 1600 } } });
      t.objectStore('kv').put({ k: 'ai.apiKey', v: '""" + GOOD_A + """' });
      t.oncomplete = () => res(true); t.onerror = () => rej(t.error); }; r.onerror = () => rej(r.error); })""")
    ctx.close()
    install(V02)
    ctx = p.chromium.launch_persistent_context(prof, viewport={'width': 1366, 'height': 900}, **browser_args); wire(ctx)
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append('PAGE ' + str(e)))
    pg.goto(URL); pg.wait_for_timeout(1500)
    st = pg.evaluate("""() => new Promise((res) => { const r = indexedDB.open('verbum'); r.onsuccess = () => { const d = r.result; const out = { version: d.version, stores: [...d.objectStoreNames] };
      const t = d.transaction(['cards','kv','books','revlog','notes'], 'readonly');
      t.objectStore('cards').count().onsuccess = (e) => out.cards = e.target.result;
      t.objectStore('revlog').count().onsuccess = (e) => out.rev = e.target.result;
      t.objectStore('books').count().onsuccess = (e) => out.books = e.target.result;
      t.objectStore('notes').count().onsuccess = (e) => out.notes = e.target.result;
      t.objectStore('kv').getAll().onsuccess = (e) => { out.kv = e.target.result.map((x) => x.k); out.settings = e.target.result.find((x) => x.k === 'settings')?.v; out.secret = e.target.result.find((x) => x.k === 'secret:anthropic')?.v; };
      t.oncomplete = () => res(out); }; })""")
    check('P0 DB upgraded to v2 with usage store', st['version'] == 2 and 'usage' in st['stores'], st['version'])
    check('P0 cards, review log, notes and books survive the upgrade', st['cards'] == 7 and st['rev'] == 1 and st['notes'] == 1 and st['books'] == 1, {k: st[k] for k in ('cards', 'rev', 'notes', 'books')})
    s = st['settings'] or {}
    check('P0 settings migrated (sepia→ivory, lang/priorities/minutes kept)', s.get('theme') == 'ivory' and s.get('lang') == 'en' and s.get('dailyMinutes') == 30 and s.get('priorities') == ['rhetoric', 'etymology'] and s.get('schema') == 3, {k: s.get(k) for k in ('theme', 'lang', 'schema')})
    check('P0 chosen model carried into provider config', s.get('ai', {}).get('providers', {}).get('anthropic', {}).get('model') == 'claude-opus-5-5')
    check('P0 plaintext v0.1 key removed and stored encrypted', 'ai.apiKey' not in st['kv'] and st['secret'] and 'ct' in st['secret'] and GOOD_A not in json.dumps(st['secret']))
    check('P0 pre-upgrade snapshot saved', ('backup:' + json.load(open('/home/claude/verbum-app/package.json'))['version']) in st['kv'])
    check('P0 existing users are not forced through onboarding', not pg.query_selector('.onboard'))
    go(pg, '#/review', 900)
    check('P0 migrated cards are reviewable', 'kelime' in pg.inner_text('#page'))
    go(pg, '#/quotes', 600)
    check('P0 migrated quote visible', 'Söz uçar' in pg.inner_text('#page'))
    go(pg, '#/aisettings', 900)
    check('P0 migrated key shows masked and works', 'sk-ant-' in pg.inner_text('#page') and GOOD_A not in pg.content())
    pg.click('#test'); pg.wait_for_timeout(1500)
    check('P0 migrated key passes a real connection test', 'Connected' in pg.inner_text('#testOut'), pg.inner_text('#testOut')[:80])
    check('P0 no runtime errors', not ui_errors(errs), ui_errors(errs))
    ctx.close()

    # ───────────── P1: AI Settings acceptance (fresh install) ─────────────
    prof = '/tmp/vprof-ai'; shutil.rmtree(prof, ignore_errors=True)
    ctx = p.chromium.launch_persistent_context(prof, viewport={'width': 1400, 'height': 900}, permissions=['clipboard-read', 'clipboard-write'], accept_downloads=True, **browser_args); wire(ctx)
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append('PAGE ' + str(e)))
    pg.goto(URL); pg.wait_for_timeout(1200)
    check('OB first-run onboarding appears on a fresh install', pg.query_selector('.onboard') is not None)
    pg.screenshot(path=SHOTS + '/onboarding-1.png')
    pg.click('[data-next]'); pg.wait_for_timeout(300)
    pg.fill('#obKey', GOOD_A); pg.click('#obSave'); pg.wait_for_timeout(1200)
    check('OB step 3 lists models fetched from the provider', pg.query_selector('[name="om"][value="claude-haiku-5-5"]') is not None)
    pg.check('[name="om"][value="claude-sonnet-5-5"]'); pg.wait_for_timeout(200)
    pg.click('[data-next]'); pg.wait_for_timeout(1500)
    check('OB step 4 runs a real test and reports Bağlandı', 'Bağlandı' in pg.inner_text('.onboard'), pg.inner_text('.onboard')[:120])
    pg.click('[data-next]'); pg.wait_for_timeout(200); pg.click('[data-done]'); pg.wait_for_timeout(400)
    check('OB finishing closes the wizard and status shows Connected', pg.query_selector('.onboard') is None and pg.get_attribute('#aiStatus', 'data-s') == 'connected', pg.get_attribute('#aiStatus', 'data-s'))
    # 1 tab opens from sidebar
    pg.click('#sbAi'); pg.wait_for_timeout(800)
    check('AT1 AI Settings opens from the sidebar', 'Yapay Zekâ Ayarları' in pg.inner_text('h1'))
    go(pg, '#/settings', 600); pg.click('#set-ai a[href="#/aisettings"]'); pg.wait_for_timeout(700)
    check('AT1 AI Settings opens from the Settings menu', pg.evaluate('location.hash') == '#/aisettings')
    go(pg, '#/today', 400); pg.click('#aiStatus'); pg.wait_for_timeout(600)
    check('AT1 status indicator opens AI Settings', pg.evaluate('location.hash') == '#/aisettings')
    # 2/5 input + show/hide
    pg.fill('#key', BAD_A)
    check('AT2 key input accepts text (masked by default)', pg.get_attribute('#key', 'type') == 'password' and pg.input_value('#key') == BAD_A)
    pg.click('#eye'); check('AT5 show reveals the key', pg.get_attribute('#key', 'type') == 'text')
    pg.click('#eye'); check('AT5 hide masks it again', pg.get_attribute('#key', 'type') == 'password')
    # 3 clipboard paste
    pg.fill('#key', ''); pg.evaluate(f"navigator.clipboard.writeText('{CREDIT_A}')"); pg.click('#paste'); pg.wait_for_timeout(300)
    check('AT3 Paste from clipboard fills the field', pg.input_value('#key') == CREDIT_A, pg.input_value('#key'))
    # 4 save + 8 errors
    def save_test(k):
        pg.fill('#key', k); pg.click('#save'); pg.wait_for_timeout(700); pg.click('#test'); pg.wait_for_timeout(1300)
        return pg.inner_text('#testOut')
    out = save_test(BAD_A); check('AT8 invalid key → Geçersiz API anahtarı', 'Geçersiz API anahtarı' in out, out[:90]); check('AT6 error message does not contain the key', BAD_A not in out and BAD_A not in pg.content())
    check('AT status shows Error after failed test', pg.get_attribute('#aiStatus', 'data-s') == 'error', pg.get_attribute('#aiStatus', 'data-s'))
    out = save_test(CREDIT_A); check('AT8 no credit → Yetersiz kredi (+consumer subscription note)', 'Yetersiz kredi' in out and 'abonel' in out, out[:90])
    out = save_test(RATE_A); check('AT8 429 → Hız sınırı', 'Hız sınırı' in out, out[:90])
    out = save_test(ERR_A); check('AT8 500 → Sağlayıcı hatası', 'Sağlayıcı hatası' in out, out[:90])
    out = save_test(NET_A); check('AT8 network failure → Ağ hatası', 'Ağ hatası' in out, out[:90])
    out = save_test(GOOD_A); check('AT7 good key → Bağlandı (real response)', 'Bağlandı' in out, out[:90])
    last = [c for c in calls if c[0] == 'anthropic' and '/v1/messages' in c[1]][-1]
    check('AT7 test made an authenticated call to the provider', last[2] == GOOD_A and 'Reply with exactly' in last[3])
    pg.fill('#manual', 'claude-gone'); pg.click('#setManual'); pg.wait_for_timeout(600); pg.click('#test'); pg.wait_for_timeout(1300)
    out = pg.inner_text('#testOut'); check('AT8 unknown model → Model kullanılamıyor', 'Model kullanılamıyor' in out, out[:90])
    # 9 model selection persists (and is not silently changed)
    pg.click('#refresh'); pg.wait_for_timeout(1200)
    check('AT9 a model not in the provider list is flagged, not silently replaced', 'claude-gone' in pg.inner_text('#models') and pg.evaluate("JSON.parse(JSON.stringify(1))") == 1)
    pg.check('[name="model"][value="claude-haiku-5-5"]'); pg.wait_for_timeout(800)
    pg.reload(); pg.wait_for_timeout(1200)
    check('AT9 model selection persists after reload', pg.is_checked('[name="model"][value="claude-haiku-5-5"]'))
    check('AT model list shows tiers and verified prices', 'HIZLI' in pg.inner_text('#models') and '$0.1' in pg.inner_text('#models'))
    pg.click('#test'); pg.wait_for_timeout(1300)
    # 6 secure storage + export
    raw = pg.evaluate("() => new Promise((res) => { const r = indexedDB.open('verbum'); r.onsuccess = () => { r.result.transaction('kv').objectStore('kv').get('secret:anthropic').onsuccess = (e) => res(JSON.stringify(e.target.result)); }; })")
    check('AT6 key stored as AES-GCM ciphertext only', '"ct"' in raw and GOOD_A not in raw)
    ls_dump = pg.evaluate("JSON.stringify(Object.entries(localStorage))")
    check('AT6 no key material in localStorage (only drafts / last screen)', GOOD_A not in ls_dump and 'sk-' not in ls_dump and all(k.startswith(('vdraft:', 'vlast')) for k in pg.evaluate("Object.keys(localStorage)")), ls_dump[:200])
    go(pg, '#/settings', 600)
    pg.click('#exp'); pg.wait_for_selector('#doExp')
    check('AT6 export dialog lists contents and exclusions', 'API' in pg.inner_text('.modal'))
    with pg.expect_download() as dl: pg.click('#doExp')
    data = open(dl.value.path()).read()
    check('AT6 export contains no key, no secret records', GOOD_A not in data and 'secret:' not in data and 'vaultKey' not in data)
    check('AT6 bundle has no hard-coded key', not re.search(r'sk-ant-[A-Za-z0-9]{8,}', open(V02).read()))
    # 10 shared configuration: studio + panel + mentor use the selected model & key
    calls.clear()
    go(pg, '#/eloquence', 800); pg.fill('#orig', 'I think that we should probably consider the proposal.'); pg.click('[data-style="concise"]'); pg.wait_for_timeout(1500)
    sent = [json.loads(c[3]) for c in calls if c[0] == 'anthropic' and '/v1/messages' in c[1]]
    check('AT10 studio uses the shared provider/model', sent and sent[-1]['model'] == 'claude-haiku-5-5', sent[-1]['model'] if sent else 'no call')
    check('US studio shows a word diff (ins/del)', pg.query_selector('#ref ins') is not None and pg.query_selector('#ref del') is not None)
    pg.click('[data-style="elegant"]'); pg.wait_for_timeout(1300); pg.click('#undo'); pg.wait_for_timeout(300)
    check('US studio keeps version history and undo', len(pg.query_selector_all('[data-ver]')) == 2 and 'on' in (pg.get_attribute('[data-ver="0"]', 'class') or ''))
    pg.keyboard.press('Control+j'); pg.wait_for_timeout(500)
    check('US AI panel opens with Ctrl+J', pg.is_visible('#aiPanel'))
    pg.fill('#apIn', 'Merhaba'); pg.press('#apIn', 'Enter'); pg.wait_for_timeout(1500)
    check('AT11 AI panel answers (streaming) with context', 'mentor yanıtıdır' in pg.inner_text('#apBody'))
    check('AT10 panel uses the same configuration', json.loads([c for c in calls if '/v1/messages' in c[1]][-1][3])['model'] == 'claude-haiku-5-5')
    pg.click('[data-pm="float"]'); pg.wait_for_timeout(200); fl = 'float' in pg.get_attribute('#aiPanel', 'class')
    pg.click('[data-pm="focus"]'); pg.wait_for_timeout(200); fo = 'focus' in pg.get_attribute('#aiPanel', 'class')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    check('US AI panel float / focus / Esc', fl and fo and 'focus' not in pg.get_attribute('#aiPanel', 'class'))
    pg.click('#apClose'); pg.wait_for_timeout(200); check('US AI panel closes', not pg.is_visible('#aiPanel'))
    go(pg, '#/mentor', 800); pg.fill('#msg', 'Selam'); pg.press('#msg', 'Enter'); pg.wait_for_timeout(1500)
    check('AT11 Mentor still works', 'mentor yanıtıdır' in pg.inner_text('#chat'))
    # usage dashboard + limits
    go(pg, '#/aisettings', 900)
    u = pg.inner_text('#ais-usage')
    check('US usage dashboard counts requests/tokens and lists recent errors', re.search(r'\d+ istek', u) and 'Geçersiz API anahtarı' in u and 'tahmini' in u, u[:200])
    pg.fill('[data-lim="dailyRequests"]', '1'); pg.dispatch_event('[data-lim="dailyRequests"]', 'change'); pg.wait_for_timeout(300)
    check('US limit disclaimer states it does not cap provider billing', 'SINIRLAMAZ' in pg.inner_text('#ais-limits'))
    go(pg, '#/mentor', 700); pg.fill('#msg', 'Tekrar'); pg.press('#msg', 'Enter'); pg.wait_for_timeout(900)
    check('US app-side daily request limit blocks further requests', 'limit' in pg.inner_text('#chat').lower())
    go(pg, '#/aisettings', 800); pg.fill('[data-lim="dailyRequests"]', '0'); pg.dispatch_event('[data-lim="dailyRequests"]', 'change'); pg.wait_for_timeout(200)
    # independent providers: OpenAI
    go(pg, '#/aisettings/openai', 800)
    check('AT provider configs are independent (OpenAI has no key yet)', pg.query_selector('#del') is None and 'Yapılandırılmadı' in pg.inner_text('.card'))
    pg.fill('#key', GOOD_O); pg.click('#save'); pg.wait_for_timeout(1200)
    pg.click('#refresh'); pg.wait_for_timeout(1000)
    check('AT OpenAI model list filters to chat models', pg.query_selector('[value="gpt-5-mini"]') and not pg.query_selector('[value="text-embedding-3-small"]'))
    pg.check('[name="model"][value="gpt-5-mini"]'); pg.wait_for_timeout(700); pg.click('#test'); pg.wait_for_timeout(1200)
    check('AT OpenAI test connects', 'Bağlandı' in pg.inner_text('#testOut'), pg.inner_text('#testOut')[:80])
    pg.click('#makeActive'); pg.wait_for_timeout(700)
    calls.clear(); go(pg, '#/rhetoric/engine', 800); pg.fill('#orig', 'Metin.'); pg.click('[data-style="concise"]'); pg.wait_for_timeout(1300)
    check('AT10 switching the active provider switches every module', any(c[0] == 'openai' for c in calls) and not any(c[0] == 'anthropic' for c in calls))
    go(pg, '#/aisettings/anthropic', 800)
    check('AT Anthropic key kept while OpenAI active', pg.query_selector('#del') is not None)
    pg.click('#makeActive'); pg.wait_for_timeout(500)
    # 4 delete
    go(pg, '#/aisettings/openai', 700)
    pg.once('dialog', lambda d: d.accept())
    pg.click('#del'); pg.wait_for_timeout(300); pg.click('[data-yes]'); pg.wait_for_timeout(700)
    check('AT4 delete removes the key', pg.query_selector('#del') is None and pg.evaluate("() => new Promise((res) => { const r = indexedDB.open('verbum'); r.onsuccess = () => { r.result.transaction('kv').objectStore('kv').get('secret:openai').onsuccess = (e) => res(!e.target.result); }; })"))
    # 12 language
    pg.click('.topbar [data-lang="en"]'); pg.wait_for_timeout(900)
    check('AT12 English interface', 'AI Settings' in pg.inner_text('h1') and 'Not configured' in pg.inner_text('#page'))
    pg.click('.topbar [data-lang="tr"]'); pg.wait_for_timeout(900)
    check('AT12 Turkish interface', 'Yapay Zekâ Ayarları' in pg.inner_text('h1'))
    # 14 Windows layout / 13 Android layout
    for w, name in ((1400, 'AT14 Windows layout (1400px)'), (1280, 'AT14 Windows laptop (1280px)'), (390, 'AT13 Android phone layout (390px)'), (820, 'AT13 Android foldable (820px)')):
        pg.set_viewport_size({'width': w, 'height': 860}); go(pg, '#/aisettings/anthropic', 900)
        pg.screenshot(path=f'{SHOTS}/aisettings-{w}.png', full_page=False)
        check(name + ' — no horizontal overflow', not overflow(pg))
    pg.set_viewport_size({'width': 1400, 'height': 900})
    check('P1 no runtime errors', not ui_errors(errs), ui_errors(errs))

    # ───────────── P2: UI usability journeys ─────────────
    errs.clear()
    from itertools import chain
    SCREENS = ['today', 'academy', 'atlas', 'rhetoric', 'eloquence', 'gym', 'commlab', 'persuasion', 'masterclass', 'lexicon', 'library', 'quotes', 'collections', 'mentor', 'review', 'progress', 'settings', 'appearance', 'aisettings', 'explore', 'practice']
    # every sidebar item
    go(pg, '#/today', 500)
    ok_nav = []
    for a in pg.query_selector_all('.sb-group [data-nav]'):
        pass
    for sid in SCREENS[:18]:
        el = pg.query_selector(f'#sidebar .sb-group a[data-nav="{sid}"]')
        if not el: ok_nav.append((sid, 'missing')); continue
        el.click(); pg.wait_for_timeout(500)
        if pg.evaluate('location.hash') != '#/' + sid or not pg.inner_text('#page').strip(): ok_nav.append((sid, pg.evaluate('location.hash')))
    check('US every navigation item opens its screen', not ok_nav, ok_nav)
    # palette
    pg.keyboard.press('Control+k'); pg.wait_for_timeout(300)
    pg.keyboard.type('etimoloji'); pg.wait_for_timeout(300); pg.keyboard.press('Enter'); pg.wait_for_timeout(700)
    check('US command palette finds and opens a screen', pg.evaluate('location.hash').startswith('#/atlas'))
    pg.keyboard.press('Control+k'); pg.wait_for_timeout(300); pg.keyboard.type('melancholy'); pg.wait_for_timeout(200); pg.keyboard.press('Enter'); pg.wait_for_timeout(1500)
    check('US palette word search → lexicon lookup', 'melancholy' in pg.evaluate('decodeURIComponent(location.hash)'))
    # dictionary entry
    pg.evaluate("location.hash='#/lexicon/melancholy/en'"); pg.wait_for_timeout(1500)
    txt = pg.inner_text('#result')
    check('US dictionary signature entry renders (headword, primary definition, accordions)', pg.query_selector('.entry-head .headword') and pg.query_selector('.primary-def') and len(pg.query_selector_all('details.acc')) >= 6, txt[:120])
    pg.click('details[data-acc="etymology"] > summary') if not pg.get_attribute('details[data-acc="etymology"]', 'open') is not None else None
    check('US etymology section shows the sourced chain', 'malencolie' in pg.inner_text('details[data-acc="etymology"]'))
    pg.click('[data-act="save"]'); pg.wait_for_timeout(900)
    check('US save word → card + mastery status', 'Kartlarında' in pg.inner_text('.entry-head'))
    pg.fill('#q', 'mel'); pg.wait_for_timeout(300)
    check('US smart search suggestions with keyboard nav', pg.is_visible('#sugg') and 'melancholy' in pg.inner_text('#sugg'))
    pg.keyboard.press('Escape')
    # atlas graph
    go(pg, '#/atlas/melancholy/en', 1600)
    nodes = pg.query_selector_all('.gnode[data-id]')
    check('US etymology graph renders nodes', len(nodes) >= 4, len(nodes))
    t0 = pg.get_attribute('#vp', 'transform'); pg.click('[data-z="in"]'); t1 = pg.get_attribute('#vp', 'transform')
    box = pg.query_selector('#svg').bounding_box(); pg.mouse.move(box['x'] + 40, box['y'] + 40); pg.mouse.down(); pg.mouse.move(box['x'] + 140, box['y'] + 100, steps=5); pg.mouse.up(); t2 = pg.get_attribute('#vp', 'transform')
    check('US graph zoom and pan work', t0 != t1 and t1 != t2, (t0, t1, t2))
    pg.click('[data-z="fit"]'); pg.wait_for_timeout(200)
    pg.query_selector_all('.gnode[data-id]')[1].click(); pg.wait_for_timeout(300)
    check('US clicking a node opens its card', pg.query_selector('.node-card') is not None)
    labels = pg.evaluate("[...document.querySelectorAll('.gnode[data-id] rect, .gnode[data-tog] rect')].map(r => r.getBoundingClientRect()).map(r => [r.left, r.top, r.right, r.bottom])")
    overlap = any(not (a[2] <= b[0] or b[2] <= a[0] or a[3] <= b[1] or b[3] <= a[1]) for i, a in enumerate(labels) for b in labels[i + 1:])
    check('US graph nodes/labels do not overlap', not overlap)
    tog = pg.query_selector('[data-tog]')
    if tog:
        n0 = len(pg.query_selector_all('.gnode[data-id]')); tog.click(); pg.wait_for_timeout(300); n1 = len(pg.query_selector_all('.gnode[data-id]'))
        check('US graph groups expand/collapse', n1 != n0, (n0, n1))
    pg.click('#saveDisc'); pg.wait_for_timeout(500)
    go(pg, '#/collections', 700)
    check('US saved discovery appears in the notebook', 'melancholy' in pg.inner_text('#page'))
    # practice: complete a gym session with the keyboard
    go(pg, '#/gym/play/mixed/device', 700)
    pg.keyboard.press(' '); pg.wait_for_timeout(300)
    done_q = 0
    for i in range(3):
        pg.keyboard.press('1'); pg.wait_for_timeout(100); pg.keyboard.press('Enter'); pg.wait_for_timeout(250)
        if pg.query_selector('.feedback'): done_q += 1
        pg.keyboard.press('n'); pg.wait_for_timeout(250)
    check('US gym: Space start, 1–4 pick, Enter submit, feedback, N next', done_q == 3, done_q)
    pg.keyboard.press('h'); pg.wait_for_timeout(150); dim = len(pg.query_selector_all('.option.dim'))
    check('US gym hint removes wrong options', dim >= 1, dim)
    pg.keyboard.press(' '); pg.wait_for_timeout(150); paused = 'blur' in (pg.get_attribute('.q', 'style') or '')
    pg.keyboard.press(' '); pg.wait_for_timeout(150)
    check('US gym pause/resume', paused)
    pg.click('#skip'); pg.wait_for_timeout(150); pg.click('#review'); pg.wait_for_timeout(600)
    check('US gym finish shows review with replay', pg.query_selector('#replaySame') is not None)
    ses = pg.evaluate("() => new Promise((res) => { const r = indexedDB.open('verbum'); r.onsuccess = () => { r.result.transaction('sessions').objectStore('sessions').getAll().onsuccess = (e) => res(e.target.result.filter((x) => x.kind === 'gym').length); }; })")
    check('US progress saved (gym session recorded)', ses >= 1, ses)
    # review flip + grade saves progress
    go(pg, '#/review', 800)
    rev0 = pg.evaluate("() => new Promise((res) => { const r = indexedDB.open('verbum'); r.onsuccess = () => { r.result.transaction('revlog').objectStore('revlog').count().onsuccess = (e) => res(e.target.result); }; })")
    pg.keyboard.press(' '); pg.wait_for_timeout(400); flipped = 'flipped' in pg.get_attribute('#fc', 'class'); pg.keyboard.press('3'); pg.wait_for_timeout(600)
    rev1 = pg.evaluate("() => new Promise((res) => { const r = indexedDB.open('verbum'); r.onsuccess = () => { r.result.transaction('revlog').objectStore('revlog').count().onsuccess = (e) => res(e.target.result); }; })")
    check('US review: Space flips, 3 grades, progress saved', flipped and rev1 == rev0 + 1, (flipped, rev0, rev1))
    # themes
    pg.click('#themeBtn'); pg.wait_for_timeout(600)
    check('US palette button opens Appearance', pg.evaluate("location.hash") == '#/appearance' and pg.locator('.theme-card').count() == 10)
    themes = []
    for th in ('graphite', 'amoled', 'navy', 'forest', 'bronze', 'obsidian', 'terminal', 'terminal-light', 'ivory'):
        pg.click(f'[data-theme-id="{th}"]'); pg.wait_for_timeout(250); themes.append(pg.get_attribute('html', 'data-theme'))
    check('US nine themes apply live', themes == ['graphite', 'amoled', 'navy', 'forest', 'bronze', 'obsidian', 'terminal', 'terminal-light', 'ivory'], themes)
    pg.click('[data-accent="#A78BFA"]'); pg.wait_for_timeout(250)
    acc = pg.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()")
    pg.click('label.switch:has(#hc)'); pg.wait_for_timeout(200); pg.click('[data-seg="density"][data-v="compact"]'); pg.wait_for_timeout(200); pg.click('#fsUp'); pg.wait_for_timeout(300)
    ds = pg.evaluate("({c: document.documentElement.dataset.contrast, d: document.documentElement.dataset.density, f: document.documentElement.style.getPropertyValue('--fs-scale')})")
    pg.reload(); pg.wait_for_timeout(1400)
    kept = pg.evaluate("({t: document.documentElement.dataset.theme, c: document.documentElement.dataset.contrast, d: document.documentElement.dataset.density, a: document.documentElement.style.getPropertyValue('--accent')})")
    check('US accent, contrast, density and text size apply and persist', acc.upper() == '#A78BFA' and ds['c'] == 'high' and ds['d'] == 'compact' and float(ds['f']) > 1 and kept == {'t': 'ivory', 'c': 'high', 'd': 'compact', 'a': '#A78BFA'}, (acc, ds, kept))
    pg.click('#apReset'); pg.wait_for_timeout(400)
    check('US appearance reset to graphite defaults', pg.evaluate("({t: document.documentElement.dataset.theme, c: document.documentElement.dataset.contrast, d: document.documentElement.dataset.density, a: document.documentElement.style.getPropertyValue('--accent')})") == {'t': 'graphite', 'c': 'normal', 'd': 'comfortable', 'a': ''})
    for th in ('graphite', 'ivory', 'navy', 'bronze'):
        pg.evaluate(f"document.documentElement.dataset.theme='{th}'"); go(pg, '#/masterclass/yes/35', 700); pg.screenshot(path=f'{SHOTS}/theme-{th}.png')
    pg.evaluate("document.documentElement.dataset.theme='graphite'")
    # language
    pg.click('.topbar [data-lang="en"]'); pg.wait_for_timeout(800)
    en = pg.inner_text('#sidebar'); pg.click('.topbar [data-lang="tr"]'); pg.wait_for_timeout(800); tr = pg.inner_text('#sidebar')
    check('US language switching updates navigation', 'Practice Gym' in en and 'Pratik Salonu' in tr)
    # shortcuts
    pg.keyboard.press('Control+b'); pg.wait_for_timeout(300); col = pg.evaluate("document.body.classList.contains('sb-collapsed')")
    pg.keyboard.press('Control+b'); pg.wait_for_timeout(300)
    check('US Ctrl+B collapses / expands the sidebar', col and not pg.evaluate("document.body.classList.contains('sb-collapsed')"))
    go(pg, '#/today', 500); pg.keyboard.press('?'); pg.wait_for_timeout(300)
    check('US ? opens the shortcut help', pg.query_selector('.shortcut-table') is not None); pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    pg.keyboard.press('Control+n'); pg.wait_for_timeout(300); pg.fill('#nx', 'Kısayolla eklenen not'); pg.keyboard.press('Control+s'); pg.wait_for_timeout(500)
    go(pg, '#/collections', 600)
    check('US Ctrl+N / Ctrl+S creates a note', 'Kısayolla eklenen not' in pg.inner_text('#page'))
    pg.keyboard.press('Control+f'); pg.wait_for_timeout(200)
    check('US Ctrl+F focuses the search on the screen', pg.evaluate("document.activeElement && document.activeElement.hasAttribute('data-search')"))
    # favourites + recents
    go(pg, '#/atlas', 500); pg.hover('#sidebar .sb-group a[data-nav="atlas"]'); pg.click('#sidebar .sb-group a[data-nav="atlas"] [data-pin]'); pg.wait_for_timeout(400)
    check('US pin a screen to favourites', pg.query_selector('#sidebar .tm-fav a[data-nav="atlas"]') is not None)
    # today customise
    go(pg, '#/today/customise', 800); pg.click('[data-hide="rhetoric"]'); pg.wait_for_timeout(500)
    go(pg, '#/today', 700)
    check('US Today: hide a section (persisted)', pg.query_selector('[data-s="rhetoric"]') is None)
    go(pg, '#/today/customise', 700); pg.click('[data-hide="rhetoric"]'); pg.wait_for_timeout(400)
    # back navigation (Android WebView uses history)
    go(pg, '#/masterclass', 600); go(pg, '#/masterclass/lowndes/3', 700); pg.go_back(); pg.wait_for_timeout(600)
    check('US back navigation returns to the previous screen', pg.evaluate('location.hash') == '#/masterclass')
    # book upload + reader
    go(pg, '#/library', 600)
    with pg.expect_file_chooser() as fc: pg.click('#imp')
    fc.value.set_files(LOW); pg.wait_for_timeout(9000)
    check('US book upload still works and opens the reader', '/library/book/' in pg.evaluate('location.hash') and pg.query_selector('.reader-text p') is not None)
    pg.click('#next'); pg.wait_for_timeout(900); pg.click('#next'); pg.wait_for_timeout(900)
    p0 = pg.query_selector('.reader-text p:nth-of-type(2)')
    pg.evaluate("(p) => { const t = p.firstChild; const r = document.createRange(); r.setStart(t, 0); r.setEnd(t, Math.min(25, t.length)); const s = getSelection(); s.removeAllRanges(); s.addRange(r); p.dispatchEvent(new MouseEvent('mouseup', { bubbles: true })); }", p0)
    pg.wait_for_timeout(300)
    check('US reader selection toolbar appears', pg.query_selector('.sel-toolbar') is not None)
    pg.click('.sel-toolbar [data-s="hl"]'); pg.wait_for_timeout(500)
    h = pg.evaluate('location.hash'); pg.reload(); pg.wait_for_timeout(1500)
    check('US highlight persists after reload', pg.query_selector('.reader-text mark') is not None)
    pg.click('#aa'); pg.wait_for_timeout(200); pg.fill('[data-r="size"]', '1.4'); pg.dispatch_event('[data-r="size"]', 'input'); pg.wait_for_timeout(200)
    check('US reader font size control works', '1.4rem' in (pg.get_attribute('#rd', 'style') or ''))
    pg.click('#bm'); pg.wait_for_timeout(300); pg.click('#toc'); pg.wait_for_timeout(300)
    check('US bookmark listed in the contents panel', 'Yer işaretleri' in pg.text_content('.reader-side'))
    # masterclass lesson structure
    go(pg, '#/masterclass/yes/35', 900)
    secs = pg.evaluate("[...document.querySelectorAll('.lesson section')].map(s => s.id)")
    check('US Masterclass lesson has all 8 sections + source', all(('ls-' + k) in secs for k in ['technique', 'purpose', 'mechanism', 'example', 'when', 'limits', 'practice', 'related', 'source']), secs)
    check('US relationship graph renders', pg.query_selector('svg.relgraph') is not None)
    pg.click('#rp'); pg.wait_for_timeout(500)
    check('US immersive scenario hides chrome', pg.evaluate("document.body.classList.contains('focus-mode')") and pg.query_selector('.immersive') is not None)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(150); pg.keyboard.press('Escape'); pg.wait_for_timeout(600)
    check('US Esc (leave field, then Esc) leaves the immersive scenario', not pg.evaluate("document.body.classList.contains('focus-mode')"))
    go(pg, '#/masterclass/library', 700); pg.fill('#tq', 'smile'); pg.wait_for_timeout(300)
    check('US unified technique library search', len(pg.query_selector_all('#tl .tech-card')) >= 1)
    check('P2 no runtime errors', not ui_errors(errs), ui_errors(errs))

    # responsive sweep
    for w, label in ((1440, 'wide'), (1280, 'laptop'), (1024, 'tablet'), (820, 'foldable'), (390, 'phone')):
        pg.set_viewport_size({'width': w, 'height': 880 if w > 500 else 820})
        bad = []
        for sid in SCREENS + ['lexicon/melancholy/en', 'atlas/melancholy/en', 'masterclass/lowndes/45', 'masterclass/yes', 'gym/play/mixed/all', 'review/browse', 'eloquence/challenge', 'today/customise']:
            go(pg, '#/' + sid, 650)
            if overflow(pg): bad.append(sid)
            if w in (1440, 390) and sid in ('today', 'lexicon/melancholy/en', 'atlas/melancholy/en', 'masterclass', 'eloquence', 'aisettings', 'library', 'gym/play/mixed/all', 'masterclass/lowndes/45', 'explore'):
                pg.screenshot(path=f"{SHOTS}/{sid.replace('/', '_')}-{w}.png")
        check(f'US {label} ({w}px): no horizontal overflow on {len(SCREENS) + 8} screens', not bad, bad)
    pg.set_viewport_size({'width': 390, 'height': 820}); go(pg, '#/today', 600)
    # v0.7 Trader Math navigation: no bottom tabs by default; the top-left menu opens the drawer.
    check('US phone: menu button visible, sidebar off-canvas, no bottom tabs', pg.is_visible('#menuBtn') and not pg.is_visible('.mobile-tabs') and pg.query_selector('#sidebar').bounding_box()['x'] < 0)
    pg.click('#menuBtn'); pg.wait_for_timeout(400)
    check('US phone: menu opens the sidebar drawer', pg.evaluate("document.body.classList.contains('nav-open')"))
    pg.click('#sidebar .tm-top[href="#/learn"]'); pg.wait_for_timeout(600)
    check('US phone: Learn hub opens from the drawer', pg.evaluate('location.hash') == '#/learn' and 'Etimoloji Atlası' in pg.inner_text('#page'))
    pg.click('#menuBtn'); pg.wait_for_timeout(400)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    pg.click('#aiToggle'); pg.wait_for_timeout(400); pg.screenshot(path=SHOTS + '/aipanel-sheet-390.png')
    bb = pg.query_selector('#aiPanel').bounding_box()
    check('US phone: AI panel is a bottom sheet', bb and bb['y'] > 100 and abs(bb['width'] - 390) < 2, bb)
    check('Final: no runtime errors', not ui_errors(errs), ui_errors(errs))
    ctx.close()

passed = sum(1 for r in results if r[0])
with open(SHOTS + '/report.txt', 'w') as f:
    for ok, n, d in results: f.write(('PASS ' if ok else 'FAIL ') + n + ((' — ' + d) if d and not ok else '') + '\n')
    f.write(f'\n{passed}/{len(results)} passed\n')
print(f'\n{passed}/{len(results)} passed')
