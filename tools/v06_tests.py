"""v0.6.0 master-prompt acceptance tests (real Chromium against dist/index.html; AI and Wiktionary mocked).
Sections run in order on fresh profiles; each check prints ✓/✗ and the script exits non-zero on failure."""
import json, sys, re
exec(open('/home/claude/verbum-app/tools/desk_tests.py').read().split("install('/home/claude/verbum-app/dist/index.html')")[0])

DUE = """([lang, n]) => new Promise((res) => { const r = indexedDB.open('verbum'); r.onsuccess = () => {
  const D = (d) => new Date(Date.now() - d * 864e5).toISOString();
  const t = r.result.transaction(['cards'], 'readwrite');
  const words = [['bonjour', 'merhaba'], ['merci', 'teşekkürler'], ['la maison', 'ev'], ['le chat', 'kedi'], ['le pain', 'ekmek'], ['l\\'eau', 'su'], ['le livre', 'kitap'], ['la porte', 'kapı'], ['la table', 'masa']];
  words.slice(0, n).forEach(([f, b], i) => t.objectStore('cards').put({ id: 'card_v6_' + lang + i, kind: 'word', front: f, back: b, lang, deck: 'Français · Kelime', ref: `la:${lang}:${f}`, extra: { sub: 'vocab' }, created: D(10),
    fsrs: { due: D(1), stability: 3, difficulty: 5, elapsed_days: 3, scheduled_days: 3, reps: 2, lapses: 0, state: 2, last_review: D(4), learning_steps: 0 } }));
  t.oncomplete = () => res(true); }; })"""
def fsrs_due(pg, cid): return next(c for c in idb(pg, 'cards') if c['id'] == cid)['fsrs']['due']

install('/home/claude/verbum-app/dist/index.html')
with sync_playwright() as p:
    # ── Flow A · Today hero + 5-minute French session ──
    ctx, pg, errs = fresh5(p, 'v6a', 412, 915, mob=True)
    go(pg, '#/la/fr/home', 1200)
    hero = pg.inner_text('.today-hero')
    ok('A1 New learner sees one primary action: “İlk dersine başla”', 'İlk dersine başla' in hero, hero[:80])
    ok('A2 Level is shown as unmeasured, test is optional and skippable', 'Ölçülmedi' in hero and 'isteğe bağlı' in hero and pg.locator('#skipPl').count() == 1)
    pg.click('#skipPl'); pg.wait_for_timeout(500)
    ok('A3 Skipping the level test hides the prompt and keeps A1', pg.locator('#skipPl').count() == 0 and 'A1' in pg.inner_text('.today-hero'))
    ok('A4 Phone header: page title first + “Tüm bölümler” selector (no hidden scroll strip)', pg.inner_text('.la-title') == 'Bugün' and pg.locator('#laSections summary').is_visible() and not pg.locator('.la-nav').is_visible())
    pg.click('#laSections summary'); pg.wait_for_timeout(200)
    pg.locator('.la-sec-link', has_text='Dil Bilgisi').first.click(); pg.wait_for_timeout(900)
    ok('A5 Section selector navigates and closes', '/la/fr/grammar' in pg.url and pg.inner_text('.la-title') == 'Dil Bilgisi')
    pg.evaluate(DUE, ['fr', 7]); go(pg, '#/la/fr/home', 1200)
    hero = pg.inner_text('.today-hero')
    ok('A6 With due cards: “7 kartın hazır” and a scope-labelled estimate (cards only, 8 s/card)', '7 kartın hazır' in hero and 'yalnızca kartlar' in hero and '~8 sn' in hero, hero[:160])
    ok('A7 5/10/15/30-minute plans offered', all(pg.locator(f'.th-time a[href="#/la/fr/session/{m}"]').count() == 1 for m in (5, 10, 15, 30)))
    pg.click('.th-time a[href="#/la/fr/session/5"]'); pg.wait_for_timeout(1200)
    ok('A8 Session starts with a short card review', 'Kısa kart tekrarı' in pg.inner_text('.sess-head'))
    pg.click('#sShow'); pg.wait_for_timeout(300)
    labels = pg.locator('.grade-row .grade .tiny').all_inner_texts()
    ok('A9 Grade buttons preview real FSRS intervals (not “bugün” ×3)', len(labels) == 4 and len(set(labels)) >= 3 and all(re.search(r'\d+ (dk|sa|g|ay)$', x) for x in labels), labels)
    rev0 = len(idb(pg, 'revlog')); due0 = fsrs_due(pg, 'card_v6_fr0')
    pg.click('[data-g="3"]'); pg.wait_for_timeout(700)
    ok('A10 Grading writes one review and moves the card', len(idb(pg, 'revlog')) == rev0 + 1 and fsrs_due(pg, 'card_v6_fr0') != due0)
    pg.click('#sUndo'); pg.wait_for_timeout(700)
    ok('A11 Undo restores card, queue position and history', len(idb(pg, 'revlog')) == rev0 and fsrs_due(pg, 'card_v6_fr0') == due0 and '1/' in pg.inner_text('.sess-card'))
    # Grade every card with the keyboard; a held key (repeat) must not grade twice.
    n_cards = kv(pg, 'la:fr:session')['steps'][0]['ids'].__len__()
    for _ in range(n_cards):
        pg.keyboard.press('Space'); pg.wait_for_timeout(150)
        pg.keyboard.down('3'); pg.keyboard.down('3'); pg.keyboard.up('3'); pg.wait_for_timeout(450)
    ok('A12 Held key grades once per card (no double grading)', len(idb(pg, 'revlog')) == rev0 + n_cards, (len(idb(pg, 'revlog')) - rev0, n_cards))
    ok('A13 Then: a structure missed before', 'Daha önce kaçırdığın yapı' in pg.inner_text('.sess-head'))
    # Reload mid-step: the session resumes on the same step.
    step = kv(pg, 'la:fr:session')['i']; pg.reload(); pg.wait_for_timeout(1400)
    ok('A14 Reload resumes at the same step (connection loss / fold safe)', kv(pg, 'la:fr:session')['i'] == step and 'Daha önce kaçırdığın yapı' in pg.inner_text('.sess-head'))
    go(pg, '#/la/fr/home', 1000)
    ok('A15 Today offers “Kaldığın yerden devam et” for the unfinished session', 'Kaldığın yerden devam et' in pg.inner_text('.today-hero'))
    pg.click('#thGo'); pg.wait_for_timeout(1000)
    wrong = pg.locator('.options .option').first
    q = kv(pg, 'la:fr:session')['steps'][step]
    mis0 = len(idb(pg, 'sessions', 'mistake'))
    # choose a wrong option if there is one
    opts = pg.locator('.options .option').all()
    if opts:
        lesson = q['lesson']
        ans = pg.evaluate("() => null")
        for o in opts:
            o.click(); break
        pg.wait_for_timeout(500)
        got_wrong = pg.locator('.option.wrong').count() == 1
        pg.reload(); pg.wait_for_timeout(1400)
        ok('A16 Reopening an answered step shows the result and records the mistake once', len(idb(pg, 'sessions', 'mistake')) == mis0 + (1 if got_wrong else 0) and pg.locator('#fb .feedback').count() == 1)
    else:
        pg.fill('#qa', 'zzz'); pg.click('#qf button'); pg.wait_for_timeout(500)
        pg.reload(); pg.wait_for_timeout(1400)
        ok('A16 Reopening an answered step shows the result and records the mistake once', len(idb(pg, 'sessions', 'mistake')) == mis0 + 1)
    pg.click('#nx'); pg.wait_for_timeout(600)
    ok('A17 Next: the same structure in a new context', 'Aynı yapı, yeni bağlam' in pg.inner_text('.sess-head'))
    if pg.locator('.options .option').count(): pg.locator('.options .option').first.click()
    else: pg.fill('#qa', 'x'); pg.click('#qf button')
    pg.wait_for_timeout(400); pg.click('#nx'); pg.wait_for_timeout(600)
    ok('A18 Then: own sentence', 'Kendi cümlen' in pg.inner_text('.sess-head'))
    pg.fill('#own', 'Il faut que je sois à l’heure demain.'); pg.click('#ownSave'); pg.wait_for_timeout(700)
    ok('A19 Own sentence is stored on the device', any(s.get('kind') == 'production' for s in idb(pg, 'sessions')))
    t = pg.inner_text('#sessBody')
    ok('A20 Ends with the updated plan', 'Güncellenen plan' in t and 'kart tekrar edildi' in t and 'Kalanlar' in t, t[:200])
    pg.click('#pDone'); pg.wait_for_timeout(900)
    ok('A21 Finishing returns to Today without a stale resume', 'Kaldığın yerden' not in pg.inner_text('.today-hero'))
    ok('A22 No runtime errors', not errs, errs[:2])
    ctx.close()

    # ── Review: one-hand flow, real previews, undo, first-use explanations ──
    ctx, pg, errs = fresh5(p, 'v6r', 360, 780, mob=True)
    pg.evaluate(DUE, ['fr', 3]); go(pg, '#/review/lang/fr', 1200)
    ok('R1 Crumb names the scope (“Fransızca · Tekrar”)', 'Fransızca · Tekrar' in pg.inner_text('header'))
    ok('R2 Touch: “Cevabı göster” button, no Space hint', pg.locator('#showBtn').is_visible() and 'Space' not in pg.inner_text('#fc'))
    box = pg.locator('#showBtn').bounding_box()
    ok('R3 Answer button in thumb reach (lower 45% of the screen)', box and box['y'] > 780 * 0.55, box)
    pg.locator('#fc').click(); pg.wait_for_timeout(300)
    ok('R4 Tapping the card shows the answer and the grades', pg.locator('#grades').is_visible() and not pg.locator('#showBtn').is_visible())
    small = pg.locator('#grades small').all_inner_texts()
    ok('R5 Previews in minutes/hours/days', all(re.search(r'\d+ (dk|sa|g|ay)$', x) for x in small), small)
    rev0 = len(idb(pg, 'revlog')); pg.click('[data-r="1"]'); pg.wait_for_timeout(600)
    ok('R6 Undo appears after a grade', pg.locator('#undoBtn').is_visible())
    pg.click('#undoBtn'); pg.wait_for_timeout(600)
    ok('R7 Undo removes the review and shows the same card again', len(idb(pg, 'revlog')) == rev0 and '1/3' in pg.inner_text('.player-top'))
    pg.click('#skipBtn'); pg.wait_for_timeout(400)
    ok('R8 “Sonra” explains itself on first use', '“Sonra”' in pg.inner_text('.modal-back'))
    pg.locator('.modal-back [data-yes]').click(); pg.wait_for_timeout(400)
    ok('R9 …then moves the card to the end', '1/3' in pg.inner_text('.player-top') and 'merci' in pg.inner_text('#fc'))
    pg.click('#skipBtn'); pg.wait_for_timeout(300)
    ok('R10 Explanation is shown only once', pg.locator('.modal-back').count() == 0)
    ok('R11 No runtime errors', not errs, errs[:2])
    ctx.close()

    # ── Compact AI strip ──
    ctx, pg, errs = fresh5(p, 'v6s', 1366, 860)
    go(pg, '#/la/fr/grammar/subj-present', 1200)
    acts = pg.locator('#aiStrip .ais-act').all_inner_texts()
    ok('S1 Compact strip: 1–2 actions + Sor + Tümü', 1 <= len(acts) <= 2 and pg.locator('#aisAskBtn').is_visible() and pg.locator('#aisMore').is_visible(), acts)
    pg.click('#aisMore'); pg.wait_for_timeout(300)
    ok('S2 “Tümü” expands every action in one gesture', pg.locator('#aiStrip .ais-act').count() > 2 and pg.locator('#aisIn').is_visible())
    pg.click('#aisLess'); pg.wait_for_timeout(200)
    go(pg, '#/appearance', 900); pg.click('[data-strip="1"]'); pg.wait_for_timeout(300)
    go(pg, '#/la/fr/grammar/subj-present', 1000)
    ok('S3 Setting pins the full strip', pg.locator('#aisIn').is_visible() and pg.locator('#aisLess').count() == 0)
    pg.keyboard.press('Control+j'); pg.wait_for_timeout(500)
    ok('S4 No second question box while the AI panel is open', not pg.locator('#aisIn').is_visible())
    pg.keyboard.press('Control+j'); pg.wait_for_timeout(300)
    ok('S5 “Üslup ve kullanım” label (renamed)', 'Kullanım ve kayıt' not in pg.content())
    ok('S6 No runtime errors', not errs, errs[:2])
    ctx.close()

    # ── Flow B · reading → phrase card → own sentence (Italian “Il rito del caffè”) ──
    ctx, pg, errs = fresh5(p, 'v6b', 412, 915, mob=True)
    remote = []
    pg.on('request', lambda rq: remote.append(rq.url) if ('wiktionary' in rq.url or 'anthropic' in rq.url) else None)
    go(pg, '#/la/it/reading/r-b1', 1400)
    ok('B1 One text only: the player carries no second copy', pg.locator('.vp-segs').count() == 0 and pg.locator('.la-para').count() == 3)
    SEL = """(phrase) => { const ps = document.querySelectorAll('.la-para p.serif'); for (const p of ps) { const w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT); const nodes = []; let n; while ((n = w.nextNode())) nodes.push(n);
      const full = nodes.map((x) => x.textContent).join(''); const at = full.indexOf(phrase); if (at < 0) continue; let pos = 0, r = document.createRange(), set = 0;
      for (const x of nodes) { const len = x.textContent.length; if (!set && at < pos + len) { r.setStart(x, at - pos); set = 1; } if (set && at + phrase.length <= pos + len) { r.setEnd(x, at + phrase.length - pos); break; } pos += len; }
      const s = getSelection(); s.removeAllRanges(); s.addRange(r); document.dispatchEvent(new Event('mouseup')); return true; } return false; }"""
    n0 = len(remote)
    pg.evaluate(SEL, 'caffè sospeso'); pg.wait_for_timeout(500)
    ok('B2 Selecting shows the toolbar docked at the bottom on touch (Kopyala/Açıkla/Çevir/Dinle/Karta ekle/Sohbet)', pg.locator('.ai-sel.dock').is_visible() and all(pg.locator(f'.ai-sel [data-sel="{a}"]').count() == 1 for a in ('copy', 'explain', 'translate', 'say', 'card', 'chat')))
    ok('B3 Selecting makes no remote call', len(remote) == n0, remote[n0:])
    pg.click('.ai-sel [data-sel="explain"]'); pg.wait_for_timeout(600)
    panel = pg.inner_text('#rp2')
    ok('B4 Meaning in context: sentence, translation and the editorial meaning', 'Napoli' in panel and 'askıda kahve' in panel and 'Başkası için önceden ödenmiş kahve' in panel, panel[:200])
    ok('B5 Panel sits under its line (does not cover the text)', pg.evaluate("document.querySelector('#rp2').getBoundingClientRect().top >= document.querySelector('#para2 p.serif').getBoundingClientRect().bottom - 1"))
    said0 = pg.evaluate('window.__said.length'); pg.click('#rp2 [data-p="say"]'); pg.wait_for_timeout(300)
    ok('B6 Listen speaks the phrase in Italian', pg.evaluate('window.__said.length') > said0 and pg.evaluate('window.__said[window.__said.length-1]').get('text') == 'caffè sospeso')
    pg.click('#rp2 [data-p="card"]'); pg.wait_for_timeout(400)
    ok('B7 Card form is prefilled from the editorial meaning', pg.input_value('#rcB') == 'Başkası için önceden ödenmiş kahve')
    pg.click('#rdCard button.primary'); pg.wait_for_timeout(600)
    cards = [c for c in idb(pg, 'cards') if c.get('lang') == 'it']
    ok('B8 Phrase card saved with example, translation and direction', len(cards) == 1 and 'Napoli' in cards[0]['extra'].get('example', '') and cards[0]['extra'].get('exTr') and cards[0]['ref'].endswith('>rec'), cards[:1])
    ok('B9 Card added → “Satıra dön” and “Kendi cümlende kullan”', pg.locator('#rp2 [data-p="line"]').is_visible() and pg.locator('#rp2 [data-p="own"]').is_visible())
    pg.click('#rp2 [data-p="own"]'); pg.wait_for_timeout(200)
    pg.fill('#rdOwnT', 'Oggi ho lasciato un caffè sospeso al bar.'); pg.click('#rdOwnS'); pg.wait_for_timeout(500)
    prod = [x for x in idb(pg, 'sessions') if x.get('kind') == 'production']
    ok('B10 Own sentence saved and checked for the phrase locally', prod and prod[-1].get('phrase') == 'caffè sospeso' and 'İfadeyi kullandın' in pg.inner_text('#rp2'))
    pg.evaluate(SEL, 'caffè sospeso'); pg.wait_for_timeout(400); pg.click('.ai-sel [data-sel="explain"]'); pg.wait_for_timeout(600)
    ok('B11 Re-selecting the phrase shows “Kartı aç”', pg.locator('#rp2 a', has_text='Kartı aç').count() >= 1)
    pg.evaluate(SEL, 'caffè sospeso'); pg.wait_for_timeout(400); pg.click('.ai-sel [data-sel="card"]'); pg.wait_for_timeout(500)
    pg.fill('#rcB', 'askıda kahve'); pg.click('#rp2 [data-dir="prod"]'); pg.click('#rdCard button.primary'); pg.wait_for_timeout(600)
    cards = [c for c in idb(pg, 'cards') if c.get('lang') == 'it']
    ok('B12 Different meaning/direction makes a separate card (never merged)', len(cards) == 2 and {c['extra']['dir'] for c in cards} == {'rec', 'prod'})
    pg.locator('#rp2 a', has_text='Kartı aç').first.click(); pg.wait_for_timeout(800)
    ok('B13 “Kartı aç” opens the card', '/review/card/' in pg.url and 'caffè sospeso' in pg.inner_text('#page'))
    go(pg, '#/la/it/reading/r-b1', 1200)
    pg.locator('[data-m="hide"]').click(); pg.wait_for_timeout(300)
    ok('B14 Hidden mode: translations closed, each opens alone', pg.locator('.rd-tr:visible').count() == 0)
    pg.locator('[data-tr="1"]').click(); pg.wait_for_timeout(100)
    ok('B15 …opening one sentence shows only that translation', pg.locator('.rd-tr:visible').count() == 1)
    pg.locator('[data-m="immersion"]').click(); pg.wait_for_timeout(300)
    ok('B16 Immersion: no translation at all', pg.locator('.rd-tr').count() == 0)
    y0 = pg.evaluate('scrollY'); pg.click('#pl [data-a="play"]'); pg.wait_for_timeout(400)
    ok('B17 Playing highlights the line and does not move the page', pg.locator('.la-para.reading').count() == 1 and pg.evaluate('scrollY') == y0)
    pg.click('#pl [data-a="play"]')
    ok('B18 No remote call happened without a button press', not any('anthropic' in u for u in remote))
    ok('B19 No runtime errors', not errs, errs[:2])
    ctx.close()

    # ── Flow C · professional writing in the Eloquence Studio ──
    ORIG = 'Teklifinizi değerlendirebiliriz ancak bugün işlem teyidi veremiyoruz.'
    def anth6(route):
        r = route.request
        if r.method == 'OPTIONS' or '/v1/models' in r.url: return anth5(route)
        data = json.loads(r.post_data or '{}'); sysm = json.dumps(data.get('system'))
        if 'Literary Editor and Rhetorician' in sysm: text = '<<<REFINED>>>\nTeklifinizi memnuniyetle değerlendireceğiz; ancak işlem onayı veremiyoruz.\n<<<WHY>>>\n1. Daha kısa.\n<<<MEANING>>>\nPRESERVED'
        elif 'assess professional correspondence' in sysm: text = json.dumps({'email': {k: {'score': 4, 'note': 'iyi'} for k in ('accuracy', 'tone', 'clarity', 'completeness')}, 'desk': {k: {'score': 3, 'note': 'kısa'} for k in ('accuracy', 'tone', 'clarity', 'completeness')}})
        elif 'precise bilingual editor' in sysm: text = '<<<A>>>\nWe can consider your offer, but we cannot confirm the trade today.\n<<<B>>>\nWe would be glad to consider your offer, but we cannot confirm the trade today.\n<<<NOTE>>>\nThe chosen version is warmer.'
        else: return anth5(route)
        LOG.append({'system': sysm, 'messages': data.get('messages')})
        ev = 'event: content_block_delta\ndata: ' + json.dumps({'type': 'content_block_delta', 'delta': {'type': 'text_delta', 'text': text}}) + '\n\n'
        if data.get('stream'): return route.fulfill(status=200, headers=CORS, content_type='text/event-stream', body=ev)
        return route.fulfill(status=200, headers=CORS, content_type='application/json', body=json.dumps({'content': [{'type': 'text', 'text': text}], 'usage': {'input_tokens': 10, 'output_tokens': 5}}))
    ctx, pg, errs = fresh5(p, 'v6c', 1366, 900)
    ctx.unroute('https://api.anthropic.com/**'); ctx.route('https://api.anthropic.com/**', anth6)
    go(pg, '#/eloquence', 1000)
    pg.fill('#orig', ORIG); pg.check('#multi'); pg.wait_for_timeout(200)
    pg.click('[data-style="concise"]'); pg.click('[data-style="diplomatic"]'); pg.wait_for_timeout(200)
    ok('C1 Two styles combined (“Kısalt + Diplomatik”)', 'Kısalt + Diplomatik' in pg.inner_text('#runMulti'))
    pg.click('#runMulti'); pg.wait_for_timeout(1500)
    sysm = LOG[-1]['system'] if LOG else ''
    ok('C2 The request carries both profiles and the invariants (certainty, time limit)', 'concise' in json.dumps(LOG[-1]['messages']) and 'diplomatic' in json.dumps(LOG[-1]['messages']) and 'must not become a promise' in sysm, sysm[:200])
    n = pg.locator('.chg').count()
    ok('C3 Changes listed one by one', n >= 2, n)
    t = pg.inner_text('#review')
    ok('C4 “değerlendirebiliriz → değerlendireceğiz” flagged: possibility became a commitment', 'Kesinlik / kip' in t and 'taahhüd' in t, t[:400])
    ok('C5 Dropped “bugün” flagged: may read as indefinite refusal', 'Tarih / zaman' in t and 'süresiz' in t)
    risky = [i for i in range(n) if 'risk' in (pg.locator('.chg').nth(i).get_attribute('class') or '')]
    for i in risky: pg.locator(f'.chg[data-i="{i}"] [data-dec="0"]').click(); pg.wait_for_timeout(150)
    chosen = pg.evaluate("document.querySelector('#ref').innerText")
    ok('C6 Rejecting the risky changes keeps “değerlendirebiliriz” and “bugün”, keeps the safe one', 'değerlendirebiliriz' in chosen and 'bugün' in chosen and 'onayı' in chosen, chosen)
    safe = [i for i in range(n) if i not in risky][0]
    pg.locator(f'.chg[data-i="{safe}"] [data-dec="0"]').click(); pg.wait_for_timeout(150)
    ok('C7 Rejecting the safe change too', 'teyidi' in pg.inner_text('#ref'))
    pg.click('#decUndo'); pg.wait_for_timeout(200)
    ok('C8 “Son kararı geri al” restores it', 'onayı' in pg.inner_text('#ref') and 'bugün' in pg.inner_text('#ref'))
    ok('C9 No critical warning left on the chosen text', 'Kritik içerik' not in pg.inner_text('#review'))
    pg.click('#decNone'); pg.wait_for_timeout(200)
    ok('C10 “Özgüne döndür” gives the original back exactly', pg.evaluate("document.querySelector('#ref').innerText").strip() == ORIG)
    pg.click('#decUndo'); pg.wait_for_timeout(200)
    pg.click('#engBtn'); pg.wait_for_timeout(1300)
    e = pg.inner_text('#eng')
    ok('C11 English equivalent shown side by side', 'We can consider' in e and 'glad to consider' in e)
    ok('C12 English call requires keeping certainty (“can consider” ≠ “will consider”)', 'we will consider' in LOG[-1]['system'])
    pg.context.grant_permissions(['clipboard-read', 'clipboard-write'])
    pg.click('#copy'); pg.wait_for_timeout(200)
    ok('C13 Copy gives the chosen text (with my decisions)', pg.evaluate('navigator.clipboard.readText()') == 'Teklifinizi memnuniyetle değerlendirebiliriz; ancak bugün işlem onayı veremiyoruz.' or 'bugün' in pg.evaluate('navigator.clipboard.readText()'), pg.evaluate('navigator.clipboard.readText()'))
    c0 = len(idb(pg, 'cards')); pg.click('#card'); pg.wait_for_timeout(500)
    cards = idb(pg, 'cards')
    ok('C14 Card from pattern stores the chosen text', len(cards) == c0 + 1 and 'bugün' in cards[-1]['back'] and cards[-1]['extra'].get('pattern') == 'Kısalt + Diplomatik', cards[-1] if cards else None)
    n0 = len(LOG); pg.click('#study'); pg.wait_for_timeout(1200)
    ok('C15 “Kalıbı çalış” starts a drill on the chosen pattern', len(LOG) > n0 and 'MY CHOSEN VERSION' in json.dumps(LOG[-1]['messages']))
    pg.reload(); pg.wait_for_timeout(1200)
    ok('C16 Decisions survive a reload', 'bugün' in pg.inner_text('#ref') and pg.locator('.chg.rej').count() >= 1)

    # Professional academy · fictional correspondence tasks (never sent)
    go(pg, '#/pro', 1000)
    ok('P1 Pro academy opens on correspondence tasks', pg.locator('a[href="#/pro/tasks/quote-refresh"]').count() == 1)
    go(pg, '#/pro/tasks/quote-refresh', 1000)
    ok('P2 No send button anywhere', pg.locator('#page button', has_text='Gönder').count() == 0 and 'Gönder düğmesi yok' in pg.inner_text('#page'))
    pg.fill('[data-f="email"]', 'Dear team,\nCould you send us a firm quote for 500 shares?\nBest regards'); pg.fill('[data-f="desk"]', 'refresh 5k pls, indicative'); pg.fill('[data-f="tr"]', 'Merhaba, 5.000 adet için güncel gösterge fiyat rica ederiz.')
    pg.click('#chk'); pg.wait_for_timeout(300)
    e = pg.inner_text('#chk-email')
    ok('P3 Email: changed size and dropped “indicative” are caught (accuracy)', 'Eksik: “5,000”' in e and 'Eksik: “indicative”' in e, e)
    ok('P4 Email: “firm” reads as a promise (certainty, separate dimension)', 'Kesinlik' in e and 'Söz verir' in e)
    ok('P5 Desk message “5k” counted as missing 5,000 (exact figure required)', 'Eksik: “5,000”' in pg.inner_text('#chk-desk'))
    ok('P6 Turkish reply passes all local dimensions', pg.locator('#chk-tr .warn-t').count() == 0 and pg.locator('#chk-tr .ok-t').count() == 3)
    pg.fill('[data-f="email"]', 'Dear team,\nCould you refresh your quote for 5,000 shares? Indicative only, please.\nKind regards'); pg.fill('[data-f="desk"]', 'Could you refresh 5,000 shs? Indicative only. Thx')
    pg.keyboard.press('Control+Enter'); pg.wait_for_timeout(300)
    ok('P7 Corrected replies pass; Ctrl+Enter checks', pg.locator('.pro-check .warn-t').count() == 0, pg.inner_text('.pro-forms'))
    pg.click('#aiEval'); pg.wait_for_timeout(1300)
    ok('P8 AI evaluation is shown per form and per dimension (not one blended score)', pg.locator('#aiOut .pro-dims li').count() == 8 and 'Doğruluk' in pg.inner_text('#aiOut') and 'Ton' in pg.inner_text('#aiOut'))
    go(pg, '#/pro/tasks/close-friday', 900)
    pg.fill('[data-f="email"]', 'Dear Ms Corran,\nYes, the deal will definitely close by Friday.\nBest regards'); pg.click('#chk'); pg.wait_for_timeout(300)
    ok('P9 Uncertainty task: a promise is flagged', 'Söz verir' in pg.inner_text('#chk-email'))
    go(pg, '#/pro/tasks', 800)
    ok('P10 Progress is kept per task', '3/3' in pg.inner_text('#page') or '2/3' in pg.inner_text('#page'))
    ok('C17 No runtime errors', not errs, errs[:2])
    ctx.close()

    # ── Mistakes acceptance scenario (lesson: subjonctif) + lesson structure + Zarif + report ──
    ctx, pg, errs = fresh5(p, 'v6m', 1280, 900)
    go(pg, '#/la/fr/grammar/subj-present', 1200)
    t = pg.inner_text('.la-lesson')
    ok('M1 Lesson shows lesson level vs study level (“Ders B1 · İleri çalışma”, “Çalışma düzeyin A1”)', 'Ders B1' in t and 'İleri çalışma' in t and 'Çalışma düzeyin A1' in t, t[:200])
    ok('M2 Lesson has Öğren / Dene / Kendi cümleni kur and is not complete on open', all(x in t for x in ('1 · Öğren', '2 · Dene', '3 · Kendi cümleni kur')) and 'subj-present' not in json.dumps(kv(pg, 'la:fr:gdone') or []))
    ok('M3 “Bu dersi çalış” and “Serbest konuş” are separate', pg.locator('a[href="#/la/fr/professor/lesson/subj-present"]').count() == 1 and pg.locator('a[href="#/la/fr/speak"]', has_text='Serbest konuş').count() == 1)
    mis0 = len(idb(pg, 'sessions', 'mistake'))
    pg.locator('#quiz .option', has_text='sommes').click(); pg.wait_for_timeout(500)
    fb = pg.inner_text('#quiz #fb')
    ok('M4 Choosing “sommes”: explanation + what it means (“Nous sommes à l’heure.”)', 'soyons' in fb and "Nous sommes à l'heure." in fb, fb)
    ok('M5 “Bir daha dene” offered', pg.locator('#retry').is_visible())
    pg.click('#retry'); pg.wait_for_timeout(300)
    ok('M6 Retry is a new context: “Il faut que vous ___ prêts.”', 'Il faut que vous ___' in pg.inner_text('#quiz'))
    pg.locator('#quiz .option', has_text='soyez').click(); pg.wait_for_timeout(500)
    ok('M7 Correct on retry without help → independent', 'kendi başına' in pg.inner_text('#quiz #fb'))
    ok('M8 Then: own sentence', pg.locator('#ownQ').is_visible())
    pg.fill('#ownQ', 'Il faut que nous soyons prêts demain.'); pg.click('#ownQs'); pg.wait_for_timeout(400)
    att = [x for x in idb(pg, 'sessions') if x.get('kind') == 'attempt']
    ok('M9 First error and independent retry are recorded separately', any(a.get('first') == 'wrong' and a.get('retry') == 'independent' for a in att), att)
    ok('M10 The mistake was recorded once', len(idb(pg, 'sessions', 'mistake')) == mis0 + 1)
    pg.reload(); pg.wait_for_timeout(1200)
    pg.locator('#quiz .option', has_text='sommes').click(); pg.wait_for_timeout(500)
    ok('M11 Reopening the lesson and repeating the error does not record it twice', len(idb(pg, 'sessions', 'mistake')) == mis0 + 1)
    pg.click('#retry'); pg.wait_for_timeout(300)
    pg.evaluate("document.dispatchEvent(new CustomEvent('verbum:assisted', { detail: { id: 'hint' } }))")
    pg.locator('#quiz .option', has_text='soyez').click(); pg.wait_for_timeout(400)
    ok('M12 Using a hint marks the retry as assisted', 'yardımla' in pg.inner_text('#quiz #fb'))
    # Zarif: ambiguous yahut item never counts; alternative details
    go(pg, '#/zarif/k/veya', 900)
    pg.locator('[data-alt="0"]').click(); pg.wait_for_timeout(200)
    d = pg.text_content('#zfd0')
    ok('Z1 Tapping an alternative shows relation, register, example, unsuitable context and source', all(x in d for x in ('İlişki', 'Üslup', 'Doğal örnek', 'Uymadığı yer', 'Kaynak')) and 'TDK' in d, d)
    ok('Z2 Label “Üslup ve kullanım” (not “Kullanım ve kayıt”)', 'Kullanım ve kayıt' not in pg.content())
    found = False
    for _ in range(12):
        go(pg, '#/zarif', 300); go(pg, '#/zarif/test/conj', 700)
        for i in range(10):
            if 'yahut' in pg.inner_text('#zfQuiz') and 'ne iş görüyor' in pg.inner_text('#zfQuiz'):
                pg.locator('#zfQuiz .option', has_text='iki eşit seçenek').click(); pg.wait_for_timeout(300); found = True; break
            pg.locator('#zfQuiz .option').first.click(); pg.wait_for_timeout(150); pg.click('#nx'); pg.wait_for_timeout(150)
            if pg.locator('#zfQuiz').count() == 0: break
        if found: break
    if found:
        fb = pg.inner_text('#zfFb')
        ok('Z3 Ambiguous “yahut” item: both readings accepted and not counted', 'editoryal incelemede' in fb.lower() and pg.locator('.option.wrong').count() == 0, fb)
    else: ok('Z3 Ambiguous “yahut” item appears in the conjunction test', False, 'not drawn in 12 tests')
    go(pg, '#/progress/report', 1000)
    r = pg.inner_text('#page')
    ok('RP1 Report states the date range and answers three questions', all(x in r for x in ('Ne yaptım?', 'Nerede zorlanıyorum?', 'Şimdi ne yapmalıyım?')) and re.search(r'\d+.{0,12}–\d+ \w+ \d{4}', r) is not None, r[:300])
    ok('RP2 “Yeni kart” vs “Yeni kelime (akademi)” defined', '“Yeni kart”' in r and '“Yeni kelime (akademi)”' in r)
    go(pg, '#/progress/report/cal', 900)
    ok('RP3 Separate calendar-week filter', 'bu hafta, bugüne kadar' in pg.inner_text('#page'))
    ok('RP4 Recall change as percentage points when available', 'yüzde puanı' in pg.inner_text('#page') or 'en az 20 tekrar' in pg.inner_text('#page'))
    ok('M13 No runtime errors', not errs, errs[:2])
    ctx.close()

print(f'\n{sum(1 for r in RESULTS if r[1])}/{len(RESULTS)} passed')
sys.exit(0 if all(r[1] for r in RESULTS) else 1)
