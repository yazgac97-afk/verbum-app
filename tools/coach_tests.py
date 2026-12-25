"""v0.6.1 AI Koç tests: interactive quiz/card blocks, follow-up chips, ask-inside-an-answer, quote replies,
chat about a selection, "Sohbet et" under AI results, shared history between the panel and the Koç page,
legacy panel-history migration, coach rules in the prompt, phone layout. Real Chromium against
dist/index.html; the AI provider is mocked (no network), so these are browser tests, not device tests."""
import json, sys
exec(open('/home/claude/verbum-app/tools/desk_tests.py').read().split("install('/home/claude/verbum-app/dist/index.html')")[0])

CLOG = []
QUIZ_REPLY = ('**Subjonctif** — *il faut que* ister.\n\nİkinci paragraf: istek ve gereklilik fiillerinden sonra subjonctif gelir.\n\n'
              '```quiz\n{"q":"Il faut que tu ___ demain.","options":["viens","viennes","venir"],"answer":"viennes","why":"Il faut que → subjonctif.","lang":"fr"}\n```\n\n'
              '```card\n{"front":"il faut que","back":"-meli/-malı (gereklilik)","lang":"fr","example":"Il faut que je parte."}\n```\n\n'
              '```quiz\n{"q":"BROKEN","options":["a"],"answer":"z"}\n```\n'
              'Şimdi sıra sende: bir cümle kur.\n<<<NEXT>>> Bir örnek daha | Beni sına | Kuralı özetle')
def coach_mock(route):
    r = route.request
    if r.method == 'OPTIONS': return route.fulfill(status=204, headers=CORS)
    if '/v1/models' in r.url: return anthropic(route)
    data = json.loads(r.post_data or '{}'); sysm = data.get('system') if isinstance(data.get('system'), str) else json.dumps(data.get('system'))
    msgs = data.get('messages') or []; last = json.dumps(msgs[-1]) if msgs else ''
    CLOG.append({'system': sysm, 'messages': msgs})
    if 'About this part of it' in last: text = 'Kısaca: **gereklilik** bildiren yapılardan sonra subjonctif kullanılır.'
    elif 'QUIZME' in last or 'quiz block' in last.lower(): text = QUIZ_REPLY
    else: text = 'Koç yanıtı: doğrudan cevap.\n<<<NEXT>>> Devam et | Örnek ver'
    ev = 'event: message_start\ndata: ' + json.dumps({'type': 'message_start', 'message': {'usage': {'input_tokens': 5, 'output_tokens': 1}}}) + '\n\n'
    for i in range(0, len(text), 40): ev += 'event: content_block_delta\ndata: ' + json.dumps({'type': 'content_block_delta', 'delta': {'type': 'text_delta', 'text': text[i:i + 40]}}) + '\n\n'
    ev += 'event: message_delta\ndata: ' + json.dumps({'type': 'message_delta', 'usage': {'output_tokens': 42}}) + '\n\n'
    if data.get('stream'): return route.fulfill(status=200, headers=CORS, content_type='text/event-stream', body=ev)
    return route.fulfill(status=200, headers=CORS, content_type='application/json', body=json.dumps({'content': [{'type': 'text', 'text': text}], 'usage': {'input_tokens': 10, 'output_tokens': 5}}))

SELECT = """([sel, needle]) => { const el = [...document.querySelectorAll(sel)].filter((e) => !needle || e.textContent.includes(needle)).pop();
  el.scrollIntoView({ block: 'center' }); const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let tn; while ((tn = w.nextNode()) && tn.textContent.trim().length < 9);
  const r = document.createRange(); r.setStart(tn, 0); r.setEnd(tn, Math.min(tn.textContent.length, 30)); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
  el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true })); return s.toString(); }"""
SHOTS = '/tmp/qa/shots'; import os; os.makedirs(SHOTS, exist_ok=True)
def convs(pg): return idb(pg, 'sessions', 'mentor-conv')
def user_texts(): return [json.dumps(c['messages'][-1], ensure_ascii=False) for c in CLOG]

install('/home/claude/verbum-app/dist/index.html')
with sync_playwright() as p:
    # ── Panel: legacy history migration ──
    ctx, pg, errs = fresh5(p, 'coach1', 1280, 860)
    ctx.route('https://api.anthropic.com/**', coach_mock)
    pg.evaluate("""() => new Promise((res) => { const r = indexedDB.open('verbum'); r.onsuccess = () => { const t = r.result.transaction(['sessions'], 'readwrite');
      t.objectStore('sessions').put({ id: 'panel:history', kind: 'panel', at: new Date().toISOString(), history: [{ role: 'user', content: 'eski panel sorusu' }, { role: 'assistant', content: 'eski panel yanıtı' }] });
      t.oncomplete = () => res(true); }; })""")
    pg.reload(); pg.wait_for_timeout(1400)
    cs = convs(pg)
    ok('K1 Old panel history becomes a saved conversation (once, nothing lost)', any(c['history'][0]['content'] == 'eski panel sorusu' for c in cs) and kv(pg, 'panel:conv'), [c.get('title') for c in cs])
    pg.reload(); pg.wait_for_timeout(1200)
    ok('K2 Migration does not repeat on the next start', len([c for c in convs(pg) if c['history'][0]['content'] == 'eski panel sorusu']) == 1)
    go(pg, '#/la/fr/home', 1200)
    pg.evaluate("verbumAsk('QUIZME bana subjonctif öğret')"); pg.wait_for_timeout(2200)
    ok('K3 Panel continues the migrated chat (old messages still shown)', 'eski panel yanıtı' in pg.inner_text('#apBody'))
    sysm = CLOG[-1]['system']
    ok('K4 Prompt carries the coach rules: answer directly, never “off-topic / not in the book”', 'COACH RULES' in sysm and 'Never say a question is off-topic' in sysm and 'not in the book' in sysm)
    ok('K5 Prompt carries the interactive protocol and the on-device learner state', 'INTERACTIVE BLOCKS' in sysm and 'LEARNER STATE' in sysm, sysm[-400:])
    last = pg.locator('#apBody .msg.ai').last
    ok('K6 Quiz block renders as clickable options (malformed block dropped)', last.locator('.co-quiz').count() == 1 and last.locator('.co-quiz [data-oi]').count() == 3)
    ok('K7 Card block renders with “Karta ekle”', last.locator('.co-card [data-add]').count() == 1)
    nx = last.locator('.co-next .chip').all_inner_texts()
    ok('K8 Follow-up chips from <<<NEXT>>> (max 3), raw markers and JSON hidden', nx == ['Bir örnek daha', 'Beni sına', 'Kuralı özetle'] and '<<<NEXT' not in last.inner_text() and '"options"' not in last.inner_text() and '```' not in last.inner_text(), nx)
    pg.screenshot(path=f'{SHOTS}/coach_panel_quiz_1280.png')
    mis0 = len(idb(pg, 'sessions', 'mistake'))
    last.locator('.co-quiz [data-oi="0"]').click(); pg.wait_for_timeout(500)
    ok('K9 Wrong answer: marked wrong, right one shown, reason given', last.locator('.co-quiz .option.wrong').count() == 1 and last.locator('.co-quiz .option.right').count() == 1 and 'viennes' in last.locator('.co-fb').inner_text())
    ok('K10 Wrong answer is recorded in the French mistake notebook', len(idb(pg, 'sessions', 'mistake')) == mis0 + 1)
    ok('K11 “Bir daha dene” and “Neden yanlış?” offered', last.locator('[data-co="again"]').count() == 1 and last.locator('[data-co="why"]').count() == 1)
    c = [c for c in convs(pg) if c['id'] == kv(pg, 'panel:conv')][0]
    ok('K12 The answer is saved with the conversation', any((h.get('answers') or {}).get('Il faut que tu ___ demain.') == 'viens' for h in c['history']))
    n0 = len(CLOG)
    last.locator('[data-co="again"]').click(); pg.wait_for_timeout(2200)
    ok('K13 “Bir daha dene” asks for a new question on the same point', len(CLOG) == n0 + 1 and 'I got this wrong' in user_texts()[-1])
    cards0 = len(idb(pg, 'cards'))
    pg.locator('#apBody .co-card [data-add]').first.click(); pg.wait_for_timeout(600)
    ok('K14 “Karta ekle” adds one card to the AI Koç deck', len(idb(pg, 'cards')) == cards0 + 1 and any(x.get('deck') == 'AI Koç' and x['front'] == 'il faut que' for x in idb(pg, 'cards')))
    # Ask inside an answer
    first_ai = pg.locator('#apBody .msg.ai').nth(1)
    got = pg.evaluate(SELECT, ['#apBody .msg.ai .ai-out > p', 'İkinci paragraf']); pg.wait_for_timeout(300)
    ok('K15 Selecting part of an AI answer shows the inline toolbar', pg.locator('.co-pill:not([hidden])').count() == 1 and pg.locator('.co-pill [data-in]').count() == 4, got)
    ok('K16 The app-wide selection bubble stays out of chat answers', pg.locator('.sel-tools:visible, #selTools:visible').count() == 0)
    n0 = len(CLOG)
    pg.locator('.co-pill [data-in="explain"]').click(); pg.wait_for_timeout(1500)
    sub = pg.locator('#apBody .co-sub')
    ok('K17 “Açıkla” answers inside that same answer, under the paragraph', sub.count() == 1 and 'gereklilik' in sub.inner_text() and len(CLOG) == n0 + 1 and 'About this part of it' in user_texts()[-1])
    ok('K18 Inline question does not add a turn to the main chat', pg.locator('#apBody .msg').count() == 6)
    c = [c for c in convs(pg) if c['id'] == kv(pg, 'panel:conv')][0]
    ok('K19 Inline answer is saved with that message', any(h.get('subs') and h['subs'][0]['a'] for h in c['history']))
    pg.evaluate(SELECT, ['#apBody .msg.ai .ai-out > p', 'Şimdi sıra sende']); pg.wait_for_timeout(300)
    pg.locator('.co-pill [data-in="ask"]').click(); pg.wait_for_timeout(300)
    ok('K20 “Burada sor” opens an input inside the answer', pg.locator('#apBody .co-sub input').count() == 1)
    pg.locator('#apBody .co-sub input').fill('Bunu Türkçeyle karşılaştır'); pg.locator('#apBody .co-sub input').press('Enter'); pg.wait_for_timeout(1500)
    ok('K21 Own inline question is answered in place', pg.locator('#apBody .co-sub').count() == 2 and 'Bunu Türkçeyle karşılaştır' in user_texts()[-1], (pg.locator('#apBody .co-sub').count(), user_texts()[-1][:200]))
    pg.screenshot(path=f'{SHOTS}/coach_panel_inline_1280.png')
    # Quote reply via “Sohbet et”
    pg.locator('#apBody .msg.ai [data-a="chat"]').last.click(); pg.wait_for_timeout(200)
    ok('K22 “Sohbet et” under an answer quotes it in the composer', pg.locator('#apQuote:not([hidden])').count() == 1)
    pg.fill('#apIn', 'peki bunun istisnası var mı'); pg.press('#apIn', 'Enter'); pg.wait_for_timeout(1500)
    ok('K23 The next message is sent about the quoted answer', 'About this part of your earlier answer' in user_texts()[-1] and pg.locator('#apQuote[hidden]').count() == 1)
    # Reload: everything comes back
    pg.reload(); pg.wait_for_timeout(1400); go(pg, '#/la/fr/home', 900)
    pg.evaluate("verbumChat({})"); pg.wait_for_timeout(900)
    ok('K24 After reload the quiz keeps its answer and inline answers are back', pg.locator('#apBody .co-quiz .option.wrong').count() >= 1 and pg.locator('#apBody .co-sub').count() == 2)
    # Chat about a selection before any AI output
    n0 = len(CLOG)
    pg.evaluate("verbumChat({ quote: 'Je voudrais un café, s’il vous plaît.', label: 'Okuma' })"); pg.wait_for_timeout(500)
    ok('K25 Chat about a selection opens with it quoted and sends nothing yet', len(CLOG) == n0 and pg.locator('#apQuote [data-qp]').count() == 4)
    pg.locator('#apQuote [data-qp]').first.click(); pg.wait_for_timeout(1500)
    ok('K26 A quick prompt sends it with the selection', len(CLOG) == n0 + 1 and 'About this selected text' in user_texts()[-1] and 'Je voudrais un café' in user_texts()[-1], (len(CLOG) - n0, user_texts()[-1][:300]))
    # New chat + history list
    pg.click('#apNew'); pg.wait_for_timeout(500)
    ok('K27 New chat: empty state with the coach’s suggestions', pg.locator('#apBody .co-sugg').count() >= 1)
    pg.click('#apHist'); pg.wait_for_timeout(500)
    ok('K28 History list shows saved chats and reopens one', pg.locator('#apHistList [data-cid]').count() >= 1)
    pg.locator('#apHistList [data-cid]').first.click(); pg.wait_for_timeout(700)
    ok('K29 Reopened chat shows its messages', pg.locator('#apBody .msg').count() >= 2)
    # Selection toolbar in the page offers “Sohbet”
    go(pg, '#/la/fr/home', 900)
    pg.evaluate("() => { const d = document.createElement('p'); d.id = 'tsel'; d.textContent = 'La vie est belle quand on apprend chaque jour.'; document.querySelector('#page').prepend(d); }")
    pg.evaluate(SELECT, ['#tsel', '']); pg.wait_for_timeout(500)
    ok('K30 Page selection toolbar has “Sohbet” (chat about the selection)', pg.locator('[data-sel="chat"]').count() == 1)
    n0 = len(CLOG); pg.locator('[data-sel="chat"]').click(); pg.wait_for_timeout(500)
    ok('K31 “Sohbet” opens the coach with the selection quoted, nothing sent', len(CLOG) == n0 and 'La vie est belle' in pg.inner_text('#apQuote'))
    # “Sohbet et” under AI results elsewhere
    go(pg, '#/progress/report', 1200)
    if pg.locator('#rpGen').count():
        pg.click('#rpGen'); pg.wait_for_timeout(2200)
    ok('K32 AI results elsewhere (weekly report) get “Sohbet et”', pg.locator('#rpOut > .chat-about').count() == 1, (pg.locator('#rpGen').count(), pg.inner_text('#rpOut')[:200] if pg.locator('#rpOut').count() else 'no rpOut', pg.url))
    pg.locator('#rpOut > .chat-about').click(); pg.wait_for_timeout(500)
    ok('K33 …which opens the coach with that result quoted', pg.locator('#apQuote:not([hidden])').count() == 1)
    # Full-screen Koç page shares the history
    pid = kv(pg, 'panel:conv')
    go(pg, '#/mentor', 1300)
    ok('K34 Koç page: conversation sidebar on desktop lists the panel’s chats', pg.locator('.co-side').is_visible() and pg.locator(f'.co-conv[href$="{pid}"]').count() == 1)
    ok('K35 Twelve coach modes (general, tutor + the ten mentor modes)', pg.locator('#modeSel option').count() == 12)
    pg.locator(f'.co-conv[href$="{pid}"]').click(); pg.wait_for_timeout(1300)
    ok('K36 Opening it shows interactive blocks and inline answers', pg.locator('#chat .co-quiz').count() >= 1 and pg.locator('#chat .co-sub').count() == 2)
    pg.locator('#convFind').fill('zzzz-yok'); pg.wait_for_timeout(200)
    ok('K37 Sidebar search filters chats', pg.locator('.co-conv:visible').count() == 0)
    go(pg, '#/mentor/general/new', 1200)
    ok('K38 New chat shows dynamic suggestions + starters', pg.locator('#chatEmpty .co-sugg').count() >= 1 and pg.locator('#chatEmpty [data-starter]').count() >= 1)
    pg.fill('#msg', 'QUIZME page'); pg.press('#msg', 'Enter'); pg.wait_for_timeout(2200)
    ok('K39 Page replies are interactive too (quiz, card, next chips, regen)', pg.locator('#chat .co-quiz').count() == 1 and pg.locator('#chat .co-next .chip').count() == 3 and pg.locator('#chat [data-a="regen"]').count() == 1)
    ok('K40 Page prompt has coach rules + learner state (toggle on)', 'COACH RULES' in CLOG[-1]['system'] and 'LEARNER STATE' in CLOG[-1]['system'])
    pg.click('#useState'); pg.wait_for_timeout(200)
    pg.locator('#chat .co-next .chip').first.click(); pg.wait_for_timeout(2000)
    ok('K41 Follow-up chip sends; “Durumum” off leaves the learner state out', 'Bir örnek daha' in user_texts()[-1] and 'LEARNER STATE' not in CLOG[-1]['system'])
    pg.click('#useState'); pg.wait_for_timeout(200)
    pg.evaluate(SELECT, ['#chat .msg.ai .ai-out > p', 'İkinci paragraf']); pg.wait_for_timeout(300)
    pg.locator('.co-pill [data-in="example"]').click(); pg.wait_for_timeout(1500)
    ok('K42 Ask-inside works on the Koç page', pg.locator('#chat .co-sub').count() == 1)
    pg.screenshot(path=f'{SHOTS}/coach_page_1280.png', full_page=True)
    ok('K43 Nav shows “AI Koç”', pg.locator('nav >> text=AI Koç').count() >= 1)
    ok('K44 No page overflow and no runtime errors (desktop)', not overflow(pg) and not ui_errors(errs), (ui_errors(errs)[:3], pg.evaluate("() => [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > innerWidth + 1).slice(0, 6).map((e) => e.tagName + '.' + e.className + ' ' + Math.round(e.getBoundingClientRect().right))")))
    ctx.close()

    # ── Phone (coarse pointer) ──
    ctx, pg, errs = fresh5(p, 'coach2', 412, 915, mob=True)
    ctx.route('https://api.anthropic.com/**', coach_mock)
    go(pg, '#/mentor/tutor/new', 1300)
    ok('K45 Phone: sidebar hidden, conversation dropdown shown', not pg.locator('.co-side').is_visible() and pg.locator('#convSel').is_visible())
    pg.fill('#msg', 'QUIZME phone'); pg.press('#msg', 'Enter'); pg.wait_for_timeout(2200)
    ok('K46 Phone: quiz options are full-width touch targets (≥44 px)', all(b['height'] >= 44 for b in [pg.locator('#chat .co-quiz [data-oi]').nth(i).bounding_box() for i in range(3)]))
    pg.evaluate(SELECT, ['#chat .msg.ai .ai-out > p', 'İkinci paragraf']); pg.wait_for_timeout(300)
    ok('K47 Phone: inline toolbar docks at the bottom', pg.locator('.co-pill.dock:not([hidden])').count() == 1)
    pg.screenshot(path=f'{SHOTS}/coach_page_412.png')
    for w in (360, 884):
        pg.set_viewport_size({'width': w, 'height': 900}); pg.wait_for_timeout(400)
        ok(f'K48 No horizontal overflow at {w}px', not overflow(pg))
    pg.set_viewport_size({'width': 412, 'height': 915})
    # Placement test still locks AI
    go(pg, '#/la/fr/placement/run', 1200)
    n0 = len(CLOG); pg.evaluate("verbumChat({ quote: 'x' })"); pg.wait_for_timeout(500)
    ok('K49 During the level test the coach stays locked', len(CLOG) == n0 and pg.locator('#aiPanel:not([hidden]) #apQuote:not([hidden])').count() == 0)
    ok('K50 No runtime errors (phone)', not ui_errors(errs), ui_errors(errs)[:3])
    ctx.close()
print(f'\n{sum(1 for r in RESULTS if r[1])}/{len(RESULTS)} passed')
sys.exit(0 if all(r[1] for r in RESULTS) else 1)
