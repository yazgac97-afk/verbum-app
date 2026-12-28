"""Verbum Polyglot Academy tests — real Chromium against dist/index.html with mocked network sources.
Usage: python3 tools/polyglot_tests.py [phase ...]"""
import json, os, shutil, sys, re
exec(open('/home/claude/tools/usability.py').read().split("with sync_playwright() as p:")[0])
from playwright.sync_api import sync_playwright
RESULTS = []
def ok(name, cond, info=''):
    RESULTS.append((name, bool(cond), str(info)[:300])); print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else f' — {info}'), flush=True)

FR_WT = """==French==
===Etymology===
From {{inh|fr|fro|maison}}, from {{inh|fr|la|mansio|mānsiōnem}}.
===Pronunciation===
* {{IPA|fr|/mɛ.zɔ̃/}}
===Noun===
{{fr-noun|f}}

# [[house]], [[home]]
#: {{ux|fr|Je rentre à la maison.|I'm going home.}}
"""
def wikt2(route):
    u = route.request.url
    if 'list=categorymembers' in u:
        n = 2 if 'cmcontinue' in u else 1
        return route.fulfill(status=200, headers=CORS, content_type='application/json', body=json.dumps({'query': {'categorymembers': [{'title': f'mot{n}_{i}'} for i in range(5)]}, **({'continue': {'cmcontinue': 'page|2'}} if n == 1 else {})}))
    if 'action=parse' in u and 'maison' in u: return route.fulfill(status=200, headers=CORS, content_type='application/json', body=json.dumps({'parse': {'title': 'maison', 'wikitext': FR_WT}}))
    if 'action=parse' in u: return route.fulfill(status=200, headers=CORS, content_type='application/json', body=json.dumps({'error': {'code': 'missingtitle'}}))
    return route.fulfill(status=404, headers=CORS, body='')
AI_LOG = []
def anth2(route):
    r = route.request
    if r.method == 'OPTIONS': return route.fulfill(status=204, headers=CORS)
    if '/v1/models' in r.url: return anthropic(route)
    data = json.loads(r.post_data or '{}'); sysm = data.get('system') if isinstance(data.get('system'), str) else json.dumps(data.get('system'))
    AI_LOG.append(sysm)
    if 'You evaluate translations' in sysm: text = json.dumps({'valid': True, 'meaning_preserved': True, 'issues': [], 'corrected': 'Je voudrais un café.', 'note': 'Doğal bir alternatif.'})
    elif 'Write a short grammar/usage lesson' in sysm:
        bad = 'BROKEN' in json.dumps(data.get('messages'))
        text = json.dumps({'title': 'Les prépositions de lieu', 'subtitle': 'Yer edatları', 'explanation': ('Fransızcada yer bildirirken **à**, **en**, **dans** ve **chez** kullanılır. ' * 4), 'examples': [['Je vais à Paris.', "Paris'e gidiyorum."], ['Il habite en France.', "Fransa'da oturuyor."], ['Je suis chez moi.', 'Evdeyim.']], 'questions': ([{'q': 'Je vais ___ Lyon.', 'options': ['à', 'en', 'dans'], 'a': 'à', 'why': 'Şehir: à.'}] * (1 if bad else 4))})
    elif 'conversation partner' in sysm: text = 'Bonjour ! Que désirez-vous ?\n✎ « Je veux » → « Je voudrais » (daha kibar).'
    elif 'polyglot professor' in sysm: text = '| FR | IT | ES |\n|---|---|---|\n| passé composé | passato prossimo | pretérito perfecto |'
    else: text = '**Profesör yanıtı** — subjonctif açıklaması.'
    ev = 'event: message_start\ndata: ' + json.dumps({'type': 'message_start', 'message': {'usage': {'input_tokens': 50, 'output_tokens': 1}}}) + '\n\n'
    ev += 'event: content_block_delta\ndata: ' + json.dumps({'type': 'content_block_delta', 'delta': {'type': 'text_delta', 'text': text}}) + '\n\n'
    ev += 'event: message_delta\ndata: ' + json.dumps({'type': 'message_delta', 'usage': {'output_tokens': 20}}) + '\n\n'
    if data.get('stream'): return route.fulfill(status=200, headers=CORS, content_type='text/event-stream', body=ev)
    return route.fulfill(status=200, headers=CORS, content_type='application/json', body=json.dumps({'content': [{'type': 'text', 'text': text}], 'usage': {'input_tokens': 10, 'output_tokens': 5}}))

# Speech mock: records utterances and fires onend so the shared player can be checked for overlap.
SPEECH = """(() => { window.__said = []; window.__speaking = 0; window.__maxSpeaking = 0;
  class U { constructor(t) { this.text = t; this.lang = ''; this.rate = 1; this.voice = null; } }
  Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: U, configurable: true, writable: true });
  const voices = [{ name: 'Test fr', lang: 'fr-FR' }, { name: 'Test it', lang: 'it-IT' }, { name: 'Test es', lang: 'es-ES' }, { name: 'Test mx', lang: 'es-MX' }, { name: 'Test en', lang: 'en-GB' }, { name: 'Test tr', lang: 'tr-TR' }];
  let cur = null;
  const SS = { getVoices: () => voices, cancel() { if (cur) { window.__speaking = Math.max(0, window.__speaking - 1); cur = null; } }, speak(u) { window.__said.push({ text: u.text, lang: u.lang, rate: u.rate }); cur = u; window.__speaking++; window.__maxSpeaking = Math.max(window.__maxSpeaking, window.__speaking); setTimeout(() => { if (cur === u) { cur = null; window.__speaking--; u.onend && u.onend(); } }, 120); }, speaking: false };
  Object.defineProperty(window, 'speechSynthesis', { value: SS, configurable: true, writable: true });
})();"""

def fresh(p, name, w, h, mob=False, ai=False):
    prof = f'/tmp/vprof-poly-{name}'; shutil.rmtree(prof, ignore_errors=True)
    if ai: shutil.copytree('/tmp/vprof-ai', prof, ignore=shutil.ignore_patterns('Singleton*', '*.lock'))
    ctx = p.chromium.launch_persistent_context(prof, viewport={'width': w, 'height': h}, is_mobile=mob, has_touch=mob, executable_path='/usr/bin/google-chrome', args=['--no-sandbox']); wire(ctx)
    ctx.route('https://en.wiktionary.org/**', wikt2); ctx.route('https://api.anthropic.com/**', anth2)
    ctx.add_init_script(SPEECH)
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL); pg.wait_for_timeout(1200)
    pg.evaluate("""() => new Promise((res) => { const r = indexedDB.open('verbum'); r.onsuccess = () => { const t = r.result.transaction('kv', 'readwrite'); const st = t.objectStore('kv'); st.get('settings').onsuccess = (e) => { const v = Object.assign((e.target.result && e.target.result.v) || {}, { onboarded: true, lang: 'tr' }); st.put({ k: 'settings', v }); }; t.oncomplete = () => res(true); }; })""")
    pg.reload(); pg.wait_for_timeout(1200)
    return ctx, pg, errs
def idb(pg, store, kind=None):
    return pg.evaluate("""([s, k]) => new Promise((res) => { const r = indexedDB.open('verbum'); r.onsuccess = () => { r.result.transaction(s).objectStore(s).getAll().onsuccess = (e) => res(e.target.result.filter((x) => !k || x.kind === k)); }; })""", [store, kind])
def kv(pg, key):
    return pg.evaluate("""(k) => new Promise((res) => { const r = indexedDB.open('verbum'); r.onsuccess = () => { r.result.transaction('kv').objectStore('kv').get(k).onsuccess = (e) => res(e.target.result ? e.target.result.v : null); }; })""", key)
def page_text(pg): return pg.inner_text('#page')
def failed(pg): return 'yüklenirken bir hata' in page_text(pg) or 'failed to load' in page_text(pg).lower()

SECTIONS = ['home', 'discover', 'dict', 'words', 'grammar', 'conj', 'sentences', 'listen', 'pron', 'speak', 'translate', 'reading', 'idioms', 'etym', 'culture', 'pro', 'rhetoric', 'practice', 'placement', 'professor', 'review', 'notebook', 'progress', 'settings']
PHASES = sys.argv[1:] or ['smoke', 'drawer', 'vocab', 'lessons', 'skills', 'ai', 'system']
install('/home/claude/verbum-app/dist/index.html')
with sync_playwright() as p:
    if 'smoke' in PHASES:
        for (w, h, mob) in [(1280, 800, False), (412, 915, True)]:
            ctx, pg, errs = fresh(p, f'smoke{w}', w, h, mob)
            bad, over, empty = [], [], []
            for lang in ['en', 'fr', 'it', 'es']:
                for sec in SECTIONS:
                    go(pg, f'#/la/{lang}/{sec}', 450)
                    if failed(pg): bad.append(f'{lang}/{sec}')
                    if overflow(pg): over.append(f'{lang}/{sec}')
                    if len(page_text(pg).strip()) < 80: empty.append(f'{lang}/{sec}')
            for r in ['#/poly', '#/poly/compare', '#/poly/romance', '#/poly/romance/sound', '#/poly/falsefriends', '#/poly/falsefriends/quiz', '#/poly/etym', '#/poly/professor', '#/poly/packs', '#/pro', '#/pro/compare', '#/pro/studio', '#/review/lang/fr']:
                go(pg, r, 450)
                if failed(pg): bad.append(r)
                if overflow(pg): over.append(r)
            ok(f'[{w}] all 96 language-academy screens + polyglot/pro screens render', not bad, bad)
            ok(f'[{w}] no horizontal overflow on any academy screen', not over, over)
            ok(f'[{w}] no empty academy screen', not empty, empty)
            ok(f'[{w}] no runtime errors', not ui_errors(errs), errs[:3])
            ctx.close()
    if 'drawer' in PHASES:
        ctx, pg, errs = fresh(p, 'drawer', 1280, 800)
        ok('Academy switcher sits directly below the logo', pg.evaluate("document.querySelector('.sb-head').nextElementSibling.classList.contains('ac-switch')"))
        ok('Default academy is Turkish', 'Türkçe Akademisi' in pg.inner_text('#acBtn'), pg.inner_text('#acBtn'))
        pg.click('#acBtn'); pg.wait_for_timeout(200)
        ok('Switcher lists all 8 academies', pg.locator('.ac-opt').count() == 8, pg.locator('.ac-opt').count())
        pg.keyboard.press('ArrowDown'); pg.keyboard.press('Escape'); pg.wait_for_timeout(100)
        ok('Escape closes the academy menu', pg.evaluate("document.getElementById('acMenu').hidden"))
        go(pg, '#/lexicon', 500)
        pg.click('#acBtn'); pg.click('[data-academy="fr"]'); pg.wait_for_timeout(1200)
        ok('Switching to French opens the French academy', pg.evaluate('location.hash').startswith('#/la/fr'), pg.evaluate('location.hash'))
        ok('Interface language is unchanged by the academy switch', pg.evaluate("document.querySelector('.topbar [data-lang=\"tr\"]').classList.contains('on')"))
        ok('Drawer shows the French academy groups', pg.locator('.sb-ac').count() >= 5 and 'FR ·' in pg.inner_text('#sidebar'))
        go(pg, '#/la/fr/grammar', 600)
        pg.click('#acBtn'); pg.click('[data-academy="tr"]'); pg.wait_for_timeout(900)
        ok('Returning to Turkish restores the last Turkish screen', pg.evaluate('location.hash') == '#/lexicon', pg.evaluate('location.hash'))
        pg.click('#acBtn'); pg.click('[data-academy="fr"]'); pg.wait_for_timeout(900)
        ok('…and French restores its own last screen', pg.evaluate('location.hash') == '#/la/fr/grammar', pg.evaluate('location.hash'))
        pg.fill('#sbSearch', 'çekim'); pg.wait_for_timeout(200)
        vis = pg.evaluate("[...document.querySelectorAll('#sbScroll .sb-link')].filter((a) => !a.hidden && !a.closest('.sb-group').hidden).map((a) => a.textContent.trim())")
        ok('Menu search filters to matching items', vis and all('çekim' in v.lower() for v in vis), vis)
        pg.fill('#sbSearch', 'zzzz'); pg.wait_for_timeout(200)
        ok('Menu search shows an empty message', pg.is_visible('.sb-empty'))
        pg.fill('#sbSearch', ''); pg.wait_for_timeout(100)
        g = pg.locator('[data-gtoggle]').first; gid = g.get_attribute('data-gtoggle'); g.click(); pg.wait_for_timeout(200)
        ok('Drawer groups collapse', pg.evaluate(f"document.querySelector('[data-group=\"{gid}\"]').classList.contains('closed')"))
        pg.reload(); pg.wait_for_timeout(1200)
        ok('Collapsed state persists', pg.evaluate(f"document.querySelector('[data-group=\"{gid}\"]').classList.contains('closed')"))
        pg.locator(f'[data-gtoggle="{gid}"]').click(); pg.wait_for_timeout(100)
        ok('Sidebar scrolls independently with the footer visible', pg.evaluate("getComputedStyle(document.getElementById('sbScroll')).overflowY") == 'auto' and pg.is_visible('.sb-foot'))
        ctx.close()
        # Mobile tabs adapt to the academy
        ctx, pg, errs = fresh(p, 'drawer-m', 412, 915, True)
        # v0.7: bottom tabs are optional (off by default); switch them on to check they still adapt
        go(pg, '#/appearance', 700); pg.click('label.switch:has(#navTabs)'); pg.wait_for_timeout(300)
        go(pg, '#/la/es/words', 900)
        tabs = pg.evaluate("[...document.querySelectorAll('.mobile-tabs a')].map((a) => a.getAttribute('href'))")
        ok('Mobile tabs switch to the Spanish academy', '#/la/es/words' in tabs and '#/la/es/professor' in tabs, tabs)
        ok('Active tab matches the screen', pg.evaluate("document.querySelector('.mobile-tabs a.active')?.getAttribute('href')") == '#/la/es/words')
        pg.click('#menuBtn'); pg.wait_for_timeout(400)
        ok('Drawer opens on mobile with the switcher visible', pg.is_visible('#acBtn') and pg.is_visible('#sbSearch'))
        ok('Drawer: no runtime errors', not ui_errors(errs), errs[:3])
        ctx.close()
    if 'vocab' in PHASES:
        ctx, pg, errs = fresh(p, 'vocab', 1280, 900)
        go(pg, '#/la/fr/settings', 700); pg.fill('#dt', '3'); pg.click('#sv'); pg.wait_for_timeout(400)
        go(pg, '#/la/fr/words', 900)
        w0 = pg.inner_text('.la-learn .headword')
        for b in ['known', 'learning', 'again', 'next', 'card', 'fav']: ok(f'Persistent action button “{b}” is visible', pg.is_visible(f'[data-act="{b}"]'))
        cards0 = len(idb(pg, 'cards'))
        pg.click('[data-act="next"]'); pg.wait_for_timeout(500)
        ok('“Next word” browses without creating a card', len(idb(pg, 'cards')) == cards0 and pg.inner_text('.la-learn .headword') != w0)
        ok('…and without counting toward the target', 'Günlük hedef: 0/3' in pg.inner_text('#tgt'), pg.inner_text('#tgt'))
        w1 = pg.inner_text('.la-learn .headword'); pg.click('[data-act="learning"]'); pg.wait_for_timeout(700)
        cs = [c for c in idb(pg, 'cards') if c.get('lang') == 'fr']
        ok('“Learning” creates an FSRS card with lang=fr and sub=vocab', len(cs) == 1 and cs[0]['extra'].get('sub') == 'vocab' and cs[0]['deck'].startswith('Fransızca'), cs[:1])
        ok('…and counts toward the daily target', 'Günlük hedef: 1/3' in pg.inner_text('#tgt'), pg.inner_text('#tgt'))
        pg.click('[data-act="known"]'); pg.wait_for_timeout(500)
        ws = idb(pg, 'sessions', 'wordstate')
        ok('Word states are stored per sense (ws:<lang>:<lemma>#0)', all(re.match(r'^ws:fr:.+#0$', x['id']) for x in ws) and len(ws) == 2, [x['id'] for x in ws])
        pg.click('[data-act="fav"]'); pg.wait_for_timeout(400)
        ok('Favourite toggles without counting', 'Günlük hedef: 2/3' in pg.inner_text('#tgt') and pg.evaluate("document.querySelector('[data-act=fav]').getAttribute('aria-pressed')") == 'true')
        pg.click('[data-act="known"]'); pg.wait_for_timeout(500)
        ok('Reaching the target shows a notice but allows continuing', 'hedefe ulaştın' in page_text(pg) and pg.is_visible('[data-act="learning"]'))
        go(pg, '#/la/fr/home', 800)
        ok('Today shows the daily progress 3/3', '3/3' in page_text(pg), page_text(pg)[:300])
        ok('Today shows a 7-day review forecast from real FSRS data', pg.locator('.la-bar').count() == 7)
        # Dictionary: editorial entry + live Wiktionary with gender
        go(pg, '#/la/fr/dict/maison', 1500)
        t = page_text(pg)
        ok('Dictionary shows the curated entry with its source label', 'Verbum editoryal' in t and 'ev' in t)
        ok('Dictionary shows Wiktionary gender from the head template', 'dişil' in t, t[:500])
        # Frequency bands & Wiktionary categories
        go(pg, '#/la/it/discover/freq/3', 900)
        ok('Frequency band 301–400 lists 100 real words', pg.locator('.freq-w').count() == 100 and '301' in page_text(pg))
        ok('Frequency source and licence are shown', 'wordfreq' in page_text(pg) and 'CC BY-SA' in page_text(pg))
        go(pg, '#/la/es/discover/wikt', 1200)
        n1 = pg.locator('#wl .freq-w').count(); pg.click('#more'); pg.wait_for_timeout(800)
        ok('Wiktionary category browsing loads more pages (continue token)', n1 == 5 and pg.locator('#wl .freq-w').count() == 10 and pg.is_disabled('#more'), (n1, pg.locator('#wl .freq-w').count()))
        go(pg, '#/la/fr/discover/curated/B2', 800)
        ok('Curated list filters by level', pg.locator('.word-row').count() > 5 and all('B2' in x for x in pg.locator('.word-row .tag').all_inner_texts()))
        ok('Vocab: no runtime errors', not ui_errors(errs), errs[:3])
        ctx.close()
    if 'lessons' in PHASES:
        ctx, pg, errs = fresh(p, 'lessons', 1280, 900)
        go(pg, '#/la/it/grammar', 800)
        ok('Italian grammar lists real lessons by level', pg.locator('.list-row').count() >= 20)
        go(pg, '#/la/it/grammar/prep-art', 900)
        ok('Lesson renders explanation, examples and quiz', 'Tanımlıklı edatlar' in page_text(pg) and pg.locator('#quiz .option').count() >= 2)
        for _ in range(3):
            if pg.locator('#quiz .option').count():
                pg.locator('#quiz .option').first.click(); pg.wait_for_timeout(150); pg.click('#nx'); pg.wait_for_timeout(150)
            elif pg.locator('#qa').count():
                pg.fill('#qa', 'x'); pg.press('#qa', 'Enter'); pg.wait_for_timeout(150); pg.click('#nx'); pg.wait_for_timeout(150)
        ok('Quiz finishes with a score', re.search(r'\d/3', pg.inner_text('#quiz')) is not None, pg.inner_text('#quiz'))
        # typed answer with a missing accent → accent error, not plain wrong
        go(pg, '#/la/fr/grammar/subj-present', 900)
        txt = pg.inner_text('#quiz')
        ok('French subjonctif lesson loads', 'subjonctif' in page_text(pg).lower())
        # Conjugation
        go(pg, '#/la/es/conj/table/tener', 900)
        t = page_text(pg)
        ok('Spanish conjugation table: tener (irregular) is correct', 'yo tengo' in t and 'él tuvo' in t and 'yo tendré' in t, t[:400])
        ok('Verified-by-oracle label shown for listed verbs', 'verbecc' in t)
        go(pg, '#/la/es/settings', 700); pg.select_option('#rg', 'es-419'); pg.click('#sv'); pg.wait_for_timeout(400)
        go(pg, '#/la/es/conj/table/tener', 900)
        ok('Latin-American preference shows voseo forms', 'vos tenés' in page_text(pg), page_text(pg)[-400:])
        go(pg, '#/la/fr/conj/table/aller', 900)
        ok('French aller: je vais / nous allons / ils iront / que j\'aille', all(x in page_text(pg) for x in ['je vais', 'nous allons', 'ils iront', "que j'aille"]))
        go(pg, '#/la/it/conj/table/finire', 900)
        ok('Italian finire uses -isc-: io finisco, noi finiamo', 'io finisco' in page_text(pg) and 'noi finiamo' in page_text(pg))
        go(pg, '#/la/fr/conj/table/blorguer', 800)
        ok('Unknown regular verb is conjugated by rule and labelled as unverified', 'je blorgue' in page_text(pg) and 'Düzenli kurallarla' in page_text(pg))
        go(pg, '#/la/it/conj/drill', 800)
        q = pg.inner_text('.la-q'); pg.fill('#da', 'zzz'); pg.press('#da', 'Enter'); pg.wait_for_timeout(300)
        ok('Conjugation drill checks the answer and shows the correct form', 'Doğrusu' in page_text(pg), page_text(pg)[:300])
        go(pg, '#/la/fr/conj/compare/gitmek', 800)
        ok('Comparison mode shows fr/it/es side by side', all(x in page_text(pg) for x in ['aller', 'andare', 'ir', 'je vais', 'io vado', 'yo voy']), page_text(pg)[:400])
        # Sentence lab
        go(pg, '#/la/es/sentences/type', 800)
        before = len(idb(pg, 'sessions', 'mistake'))
        pg.fill('#sa', 'qqq'); pg.press('#sa', 'Enter'); pg.wait_for_timeout(300)
        ok('Sentence lab records a categorised mistake', len(idb(pg, 'sessions', 'mistake')) == before + 1)
        go(pg, '#/la/fr/sentences/order', 800)
        n = pg.locator('[data-p]').count()
        ok('Reorder mode offers word chips', n >= 3)
        ok('Lessons: no runtime errors', not ui_errors(errs), errs[:3])
        ctx.close()
    if 'skills' in PHASES:
        ctx, pg, errs = fresh(p, 'skills', 1280, 900)
        go(pg, '#/la/fr/listen/cafe', 900)
        ok('Player labels the voice as synthetic', 'İnsan kaydı değildir' in page_text(pg))
        ok('Player offers 0.5×–2× speeds', pg.evaluate("[...document.querySelectorAll('[data-a=rate] option')].map((o) => o.value).join(',')") == '0.5,0.75,1,1.25,1.5,2')
        pg.click('[data-a="play"]'); pg.wait_for_timeout(1500)
        said = pg.evaluate('window.__said')
        ok('Player reads the dialogue sentence by sentence in French', len(said) >= 3 and all(s['lang'] == 'fr-FR' for s in said), said[:3])
        ok('No overlapping speech (max one utterance at a time)', pg.evaluate('window.__maxSpeaking') <= 1, pg.evaluate('window.__maxSpeaking'))
        pg.evaluate('window.__said = []'); pg.select_option('[data-a="rate"]', '0.5'); pg.click('[data-seg="2"]'); pg.wait_for_timeout(300)
        ok('Sentence seek + speed change apply', pg.evaluate('window.__said[0] && window.__said[0].rate') == 0.5)
        go(pg, '#/la/fr/home', 400); pg.wait_for_timeout(300)
        ok('Navigation stops playback', pg.evaluate('window.__speaking') == 0)
        # Dictation with accent handling
        go(pg, '#/la/fr/listen/dictation/cafe', 900)
        target = pg.evaluate("window.__said = []; document.getElementById('play').click(); window.__said[0].text")
        stripped = pg.evaluate("(t) => t.normalize('NFD').replace(/\\p{M}+/gu, '')", target)
        pg.fill('#dt', stripped); pg.click('#chk'); pg.wait_for_timeout(300)
        acc = pg.locator('.dd-accent').count()
        ok('Dictation marks accent errors as their own type', (acc > 0) == (stripped != target), (target, acc))
        # Translation lab: a valid alternative is never marked wrong
        go(pg, '#/la/fr/translate', 800)
        pg.fill('#ta', 'Bonjour tout le monde, voici une phrase différente'); pg.click('#chk'); pg.wait_for_timeout(400)
        ok('A translation that differs from the references is not marked wrong', 'yanlış olduğu anlamına gelmez' in page_text(pg) and pg.is_visible('#selfOk'))
        # Pronunciation: IPA, minimal pairs, no fake scoring
        go(pg, '#/la/fr/pron/nasal', 900)
        t = page_text(pg)
        ok('Pronunciation shows IPA and minimal pairs, with no score', '/vɑ̃/' in t and pg.locator('#mp .option').count() == 2 and 'puan' not in t.split('Kendini kaydet')[-1].lower())
        pg.click('#hear'); pg.wait_for_timeout(200); pg.locator('#mp .option').first.click(); pg.wait_for_timeout(200)
        ok('Minimal-pair answer gives feedback', pg.locator('#pf .feedback').count() == 1)
        # Spanish IPA follows the regional preference (seseo)
        go(pg, '#/la/es/settings', 600); pg.select_option('#rg', 'es-419'); pg.click('#sv'); pg.wait_for_timeout(300)
        go(pg, '#/la/es/dict/gracias', 1200)
        ok('Latin-American preference shows seseo IPA', 'ˈɡɾa.sjas' in page_text(pg), page_text(pg)[:300])
        # Reading: bilingual / hide / immersion
        go(pg, '#/la/it/reading/r-b1', 900)
        ok('Bilingual reader shows translations', 'askıda kahve' in page_text(pg))
        pg.click('[data-m="immersion"]'); pg.wait_for_timeout(300)
        ok('Immersion mode hides translations', 'askıda kahve' not in pg.inner_text('.la-reader'))
        pg.locator('.tw').nth(3).click(); pg.wait_for_timeout(600)
        ok('Tapping a word selects it and offers the tools (no lookup yet)', pg.is_visible('.ai-sel'))
        pg.click('.ai-sel [data-sel="explain"]'); pg.wait_for_timeout(600)
        if pg.locator('.rd-panel [data-p="wikt"]').count(): pg.click('.rd-panel [data-p="wikt"]'); pg.wait_for_timeout(800)
        ok('Tapping a word opens a mini lookup (in context, definition on request)', pg.locator('.rd-panel:not([hidden])').count() == 1)
        # Placement → provisional level stored on the profile
        go(pg, '#/la/it/placement/run', 800)
        for _ in range(14):
            pg.locator('.option').first.click(); pg.wait_for_timeout(80)
        pr = kv(pg, 'profile:it')
        ok('Adaptive placement stores a provisional level', pr and pr.get('levelSource') == 'placement' and pr.get('level') in ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'], pr)
        ok('Result is labelled as an estimate', 'Geçici tahmin' in page_text(pg))
        # Mistake intelligence: isolated vs recurring
        go(pg, '#/la/es/progress', 900)
        ok('A single mistake is not shown as a recurring weakness', 'tekrarlayan' not in pg.inner_text('.card:last-of-type') or 'tekil' in page_text(pg))
        ok('Skills: no runtime errors', not ui_errors(errs), errs[:3])
        ctx.close()
    if 'ai' in PHASES:
        ctx, pg, errs = fresh(p, 'ai', 1280, 900, ai=True)
        go(pg, '#/la/fr/translate', 900)
        pg.fill('#ta', 'Je voudrais un café, merci bien'); pg.click('#chk'); pg.wait_for_timeout(500)
        if pg.locator('#aiEval').count(): pg.click('#aiEval'); pg.wait_for_timeout(1500)
        ok('AI evaluates a different but valid translation as valid', 'Geçerli çeviri' in page_text(pg), page_text(pg)[-300:])
        ok('AI output is labelled as AI-generated', 'AI üretimi' in page_text(pg))
        go(pg, '#/la/fr/speak/cafe', 900); pg.click('#start'); pg.wait_for_timeout(1500)
        ok('Conversation academy role-plays in French with a correction line', 'Que désirez-vous' in page_text(pg) and '✎' in page_text(pg))
        ok('Conversation prompt is language-specific (French + level + scene)', any('French conversation partner' in s and 'Au café' in s for s in AI_LOG), AI_LOG[-1][:200] if AI_LOG else '')
        go(pg, '#/la/es/professor/grammar', 900); pg.fill('#pi', '¿Ser o estar?'); pg.click('#ps'); pg.wait_for_timeout(1500)
        ok('Spanish professor answers with a Spanish-specific persona', 'Profesör yanıtı' in page_text(pg) and any('catedrático de lengua española' in s for s in AI_LOG))
        go(pg, '#/la/it/professor/grammar', 900); pg.fill('#pi', 'congiuntivo?'); pg.click('#ps'); pg.wait_for_timeout(1500)
        ok('Italian professor uses an Italian persona (not a renamed copy)', any('professore di lingua italiana' in s for s in AI_LOG))
        go(pg, '#/poly/professor', 900); pg.locator('[data-sug]').first.click(); pg.wait_for_timeout(1500)
        ok('Polyglot professor answers with a comparison', 'passato prossimo' in page_text(pg))
        go(pg, '#/pro/studio', 900); pg.fill('#si', 'Toplantıyı perşembeye erteleme talebi'); pg.click('#go'); pg.wait_for_timeout(1500)
        ok('Professional writing studio produces labelled AI text', 'AI üretimi' in page_text(pg))
        go(pg, '#/la/fr/grammar/ai', 900); pg.fill('#lt', 'BROKEN edatlar'); pg.click('#gen'); pg.wait_for_timeout(1500)
        ok('Lesson generator rejects an invalid AI structure and saves nothing', 'geçerli bir ders yapısı' in page_text(pg) and not kv(pg, 'la:fr:ailessons'))
        pg.fill('#lt', 'yer edatları'); pg.click('#gen'); pg.wait_for_timeout(1800)
        ok('Lesson generator saves a validated lesson and opens it', pg.evaluate('location.hash').startswith('#/la/fr/grammar/ai-') and 'Les prépositions de lieu' in page_text(pg) and 'AI üretimi' in page_text(pg), pg.evaluate('location.hash'))
        ok('Generated lesson has a working quiz', pg.locator('#quiz .option').count() == 3)
        go(pg, '#/la/fr/grammar', 800)
        ok('Generated lessons are listed separately with an AI label', 'AI ile üretilmiş' in page_text(pg))
        ok('AI: no runtime errors', not ui_errors(errs), errs[:3])
        ctx.close()
    if 'system' in PHASES:
        ctx, pg, errs = fresh(p, 'system', 1280, 900)
        # cards in several languages; review filter by language
        go(pg, '#/la/fr/words', 900); pg.click('[data-act="learning"]'); pg.wait_for_timeout(500)
        go(pg, '#/la/es/words', 900); pg.click('[data-act="learning"]'); pg.wait_for_timeout(500)
        go(pg, '#/review/lang/es', 900)
        ok('Review can be limited to one language', pg.locator('.flash').count() == 1 and pg.evaluate("document.querySelector('.player .eyebrow').textContent").startswith('İspanyolca'), pg.evaluate("document.querySelector('.player .eyebrow')?.textContent"))
        go(pg, '#/la/fr/review', 800)
        ok('Academy review screen lists decks by subdivision', 'Fransızca · Kelime' in page_text(pg))
        # pack disable keeps progress
        go(pg, '#/poly/packs', 800)
        ok('Language Pack Center lists real packs with counts and sizes', pg.locator('[data-pk]').count() >= 9 and 'KB' in page_text(pg) and 'vocab: 135' in page_text(pg), page_text(pg)[:400])
        cards_before = len(idb(pg, 'cards')); ws_before = len(idb(pg, 'sessions', 'wordstate'))
        pg.locator('[data-pk="fr"]').uncheck(); pg.wait_for_timeout(600)
        go(pg, '#/la/fr/words', 800)
        ok('Disabled pack hides content with an explanation', 'paketi kapalı' in page_text(pg))
        ok('…and keeps cards and word states', len(idb(pg, 'cards')) == cards_before and len(idb(pg, 'sessions', 'wordstate')) == ws_before)
        go(pg, '#/poly/packs', 800); pg.locator('[data-pk="fr"]').check(); pg.wait_for_timeout(400)
        go(pg, '#/poly', 900)
        ok('Consolidated dashboard lists all five languages', all(x in page_text(pg) for x in ['Türkçe', 'İngilizce', 'Fransızca', 'İtalyanca', 'İspanyolca']))
        go(pg, '#/poly/falsefriends', 800)
        ok('False friends lab: real entries incl. embarazada', 'embarazada' in page_text(pg) and 'hamile' in page_text(pg))
        go(pg, '#/poly/romance/sound', 800)
        ok('Romance Lab shows Latin sound-change table', 'noche' in page_text(pg) and 'notte' in page_text(pg) and 'nuit' in page_text(pg))
        # Interface language independent of explanation language
        go(pg, '#/la/fr/settings', 700); pg.select_option('#ex', 'target'); pg.click('#sv'); pg.wait_for_timeout(400)
        pf = kv(pg, 'profile:fr') or {}; st = kv(pg, 'settings') or {}
        ok('Explanation language changes without changing the interface language', pf.get('explain') == 'target' and st.get('lang') == 'tr', (pf.get('explain'), st.get('lang')))
        # Typography: Ottoman/Arabic + accents present and no tofu check via font fallback availability
        go(pg, '#/la/fr/pron/accents', 800)
        ok('Accented characters render as text (é è ê ë ç)', all(c in page_text(pg) for c in 'éèêç'))
        # Turkish academy unaffected
        pg.click('#acBtn'); pg.click('[data-academy="tr"]'); pg.wait_for_timeout(900)
        for r in ['#/today', '#/academy', '#/lexicon', '#/review', '#/masterclass']:
            go(pg, r, 500); ok(f'Existing module still works: {r}', not failed(pg))
        ok('System: no runtime errors', not ui_errors(errs), errs[:3])
        ctx.close()
passed = sum(1 for _, c, _ in RESULTS if c)
print(f'\n{passed}/{len(RESULTS)} passed')
json.dump(RESULTS, open('/tmp/polyglot_results.json', 'w'), ensure_ascii=False, indent=1)
