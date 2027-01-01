"""v1.0 tests — Turkish speaking core. Real Chromium against dist/index.html. Speech recognition is simulated
with a fake Web Speech API (browser path) and a fake VerbumAndroid bridge (APK path); the AI is mocked.
These are browser tests, not device tests."""
import json, sys, os, re, datetime
exec(open('/home/claude/verbum-app/tools/desk_tests.py').read().split("install('/home/claude/verbum-app/dist/index.html')")[0])

SAID = 'Bence bu yıl stoklarımızı azaltmalıyız yani şey talep düşüyor galiba ve çok çok önemli bir konu bu yani'
BETTER = 'Bu yıl stoklarımızı yüzde yirmi azaltmalıyız. Çünkü talep üç aydır düşüyor.'
FAKE_SR = """
window.__srStarts = 0;
class FakeSR { constructor(){ this.lang=''; } start(){ window.__srStarts++; const self=this; setTimeout(()=>{ const r=[[{transcript: window.__say || 'merhaba'}]]; r[0].isFinal=true; self.onresult && self.onresult({resultIndex:0, results:r}); }, 150); }
  stop(){ setTimeout(()=>this.onend && this.onend(), 10); } abort(){ this.stop(); } }
window.webkitSpeechRecognition = FakeSR; window.SpeechRecognition = FakeSR;
"""
FAKE_ANDROID = """
window.__heardQueue = []; window.__listens = 0;
window.VerbumAndroid = { listen(tag){ window.__listens++; window.__lastTag = tag; window.__pending = window.__heardQueue.length ? window.__heardQueue.shift() : ''; window.__ready = Date.now() + 200; return 0; },
  heard(){ if (Date.now() < window.__ready) return null; return window.__pending; }, speak(){ return 0; }, stopSpeak(){} };
"""
CLOG = []
def mock10(route):
    r = route.request
    if r.method == 'OPTIONS': return route.fulfill(status=204, headers=CORS)
    if '/v1/models' in r.url: return anthropic(route)
    data = json.loads(r.post_data or '{}'); sysm = data.get('system') if isinstance(data.get('system'), str) else json.dumps(data.get('system'))
    CLOG.append({'system': sysm or '', 'messages': data.get('messages')})
    msg = json.dumps(data.get('messages'), ensure_ascii=False)
    if 'speech-preparation coach' in (sysm or ''): text = json.dumps({"ana_mesaj": "Limit artışı riskimizi azaltır.", "acilis": ["Bugün sizden tek bir karar istiyorum.", "Bir rakamla başlayayım: [rakam].", "Kısaca söyleyeyim."], "akis": [{"baslik": "Sorun", "soyle": "Mevcut limit yetmiyor."}, {"baslik": "Çözüm", "soyle": "Limiti artıralım."}], "gerekceler": [{"gerekce": "Talep arttı", "kanit": "[rakam]"}], "itirazlar": [{"itiraz": "Bu çok riskli.", "cevap": "Riski iki önlemle sınırlıyoruz."}, {"itiraz": "Neden şimdi?", "cevap": "Fırsat bu çeyrekte."}], "kapanis": "Cuma gününe kadar onay verirseniz başlarız.", "kacin": ["Sanırım demek"], "kartlar": ["Ana mesaj", "İki önlem"]}, ensure_ascii=False)
    elif 'Score a spoken reply to an objection' in (sysm or ''): text = json.dumps({"puan": 8, "yorum": "İyi.", "daha_iyi": "Riski sınırlıyoruz."}, ensure_ascii=False)
    elif 'role-playing a character' in (sysm or ''): text = 'Rakamlarla konuşalım.'
    elif 'negotiation coach' in (sysm or ''): text = json.dumps({"puan": 7, "adimlar": {"kabul": True, "netlestir": False, "cevapla": True, "teyit": False}, "iyi": "Kaygıyı kabul ettin.", "gelistir": "Sonunda teyit iste.", "ornek": "Haklı bir soru."}, ensure_ascii=False)
    elif 'built a short talk step by step' in (sysm or ''): text = json.dumps({"adimlar": [{"adim": "Görüş", "yorum": "Net."}], "metin": "Stokları azaltalım, çünkü talep düşüyor.", "genel": "İyi bir iskelet.", "puan": 8}, ensure_ascii=False)
    elif 'Judge whether a rewrite keeps the meaning' in (sysm or ''): text = json.dumps({"puan": 9, "yorum": "Net ve kısa.", "daha_iyi": "Bu proje işe yarar."}, ensure_ascii=False)
    elif 'Compare two spoken attempts' in (sysm or ''): text = json.dumps({"gelisme": ["Ana fikri başta verdin"], "kalan": ["Bir örnek ekle"], "odak_tutuldu": True, "puan2": {"netlik": 8, "akicilik": 8, "ikna": 7, "dil": 8}}, ensure_ascii=False)
    elif 'Turkish speaking coach' in (sysm or ''): text = json.dumps({"ozet": "Stokların azaltılmasını önerdi.", "puan": {"netlik": 6, "akicilik": 5, "ikna": 5, "dil": 7}, "guclu": ["Görüşünü açık söyledin"],
        "duzeltmeler": [{"once": "çok çok önemli", "sonra": "kritik", "neden": "tekrar"}, {"once": "uydurma ifade yok", "sonra": "x", "neden": "y"}],
        "yapi": {"ana_fikir_basta": True, "gerekce": True, "ornek": False, "net_kapanis": False, "yorum": "Örnek yok."}, "daha_iyi": BETTER, "tek_odak": "Dolgu kelimesi kullanma", "tekrar_gorevi": "Bir sayı ekle"}, ensure_ascii=False)
    else: text = 'Tamam.'
    if data.get('stream'):
        ev = 'event: content_block_delta\ndata: ' + json.dumps({'type': 'content_block_delta', 'delta': {'type': 'text_delta', 'text': text}}) + '\n\n'
        return route.fulfill(status=200, headers=CORS, content_type='text/event-stream', body=ev)
    return route.fulfill(status=200, headers=CORS, content_type='application/json', body=json.dumps({'content': [{'type': 'text', 'text': text}], 'usage': {'input_tokens': 10, 'output_tokens': 5}}))

SHOTS = '/tmp/qa/shots10'; os.makedirs(SHOTS, exist_ok=True)
install('/home/claude/verbum-app/dist/index.html')
with sync_playwright() as p:
    # ── Browser path ──
    ctx, pg, errs = fresh5(p, 'v10', 1440, 900)
    ctx.add_init_script(FAKE_SR); pg.reload(); pg.wait_for_timeout(1500)
    ctx.route('https://api.anthropic.com/**', mock10)
    go(pg, '#/speak', 1200)
    ok('S1 Speaking Studio home: today’s task, categories, free talk', pg.locator('#spGo').count() == 1 and pg.locator('.sp-task').count() >= 35 and pg.locator('#freeQ').count() == 1)
    pg.screenshot(path=f'{SHOTS}/speak_home.png', full_page=True)
    go(pg, '#/speak/t/komite', 1200)
    ok('S2 Task page: brief, structure, mic, durations', pg.locator('.sp-fw li').count() >= 3 and pg.locator('#rMic').count() == 1 and pg.locator('#spDur [data-dur]').count() == 6)
    pg.evaluate(f"window.__say = {json.dumps(SAID)}")
    pg.click('#rMic'); pg.wait_for_timeout(900)
    ok('S3 Web Speech: recognised text appears live', SAID[:20] in pg.input_value('#rTx'), pg.input_value('#rTx')[:80])
    ok('S4 Mic button shows recording state', 'on' in (pg.get_attribute('#rMic', 'class') or ''))
    pg.click('#rMic'); pg.wait_for_timeout(300)
    pg.screenshot(path=f'{SHOTS}/speak_task.png')
    pg.click('#rDone'); pg.wait_for_timeout(2500)
    txt = pg.inner_text('#out')
    ok('S5 Measurements: fillers, hedges counted from the text', 'dolgu' in txt.lower() and pg.locator('.sp-obs li').count() >= 2, txt[:200])
    ok('S6 Coach card: scores, structure chips, fixes', pg.locator('.sp-coach').count() == 1 and pg.locator('.sp-fix li').count() == 1, pg.locator('.sp-fix li').count())
    ok('S7 Fix not found verbatim in the transcript is dropped', 'uydurma ifade yok' not in txt)
    ok('S8 Improved version shown for the retry', BETTER[:30] in pg.inner_text('#retryBox'))
    sp = [c for c in CLOG if 'Turkish speaking coach' in c['system'] and 'Compare' not in c['system']]
    ok('S9 Coach prompt has transcript, measurements and structure', sp and SAID[:30] in json.dumps(sp[-1]['messages'], ensure_ascii=False) and 'Measurements' in json.dumps(sp[-1]['messages']))
    ses = idb(pg, 'sessions', 'speak')
    ok('S10 Session saved with stats and AI feedback', len(ses) == 1 and ses[0]['stats']['fillerTotal'] >= 3 and ses[0]['ai']['puan']['netlik'] == 6, ses[0]['stats'] if ses else None)
    pg.screenshot(path=f'{SHOTS}/speak_result.png', full_page=True)
    pg.evaluate(f"window.__say = {json.dumps(BETTER)}")
    pg.locator('#rec2 #rMic').click(); pg.wait_for_timeout(800); pg.locator('#rec2 #rMic').click(); pg.wait_for_timeout(200)
    pg.locator('#rec2 #rDone').click(); pg.wait_for_timeout(2000)
    ok('S11 Retry comparison table shows fewer fillers', pg.locator('.sp-cmp td.ok').count() >= 1, pg.inner_text('#cmpBox')[:200])
    ok('S12 Coach compares both tries', 'Ana fikri başta verdin' in pg.inner_text('#cmpBox'))
    ses = idb(pg, 'sessions', 'speak')
    ok('S13 Retry stored on the same session', ses[0].get('retry', {}).get('stats', {}).get('fillerTotal') == 0)
    ok('S14 Personal patterns updated (fillers, focus)', (kv(pg, 'speak:patterns') or {}).get('fillers', {}).get('yani') == 2 and (kv(pg, 'speak:focus') or [{}])[0].get('t') == 'Dolgu kelimesi kullanma', kv(pg, 'speak:patterns'))
    go(pg, '#/speak', 1000)
    ok('S15 Home lists the talk and today count', pg.locator('a[href^="#/speak/s/"]').count() == 1 and '1' in pg.inner_text('.sp-kpis'))
    pg.click('a[href^="#/speak/s/"]'); pg.wait_for_timeout(800)
    ok('S16 Saved talk can be reviewed', pg.locator('.sp-coach').count() == 1 and 'İkinci deneme' in pg.inner_text('#page'))
    go(pg, '#/speak', 600); pg.fill('#freeQ', 'Yarınki komite sunumum'); pg.press('#freeQ', 'Enter'); pg.wait_for_timeout(800)
    ok('S17 Free talk on own topic', 'Yarınki komite sunumum' in pg.inner_text('.hero'))
    # ── İkna Atölyesi ──
    go(pg, '#/ikna', 1000)
    ok('I1 Persuasion workshop: 3 drills, 7 structures, 10 principles', pg.locator('.ik-drill').count() == 3 and pg.locator('[data-fw]').count() == 7 and pg.locator('[data-ilke]').count() == 10)
    pg.screenshot(path=f'{SHOTS}/ikna_home.png', full_page=True)
    go(pg, '#/ikna/fw/prep', 1000)
    ok('I2 Structure page: 4 steps with examples and a builder', pg.locator('.ik-steps li').count() == 4 and pg.locator('[data-step]').count() == 4)
    pg.fill('[data-step="0"]', 'Stokları azaltmalıyız.'); pg.fill('[data-step="1"]', 'Çünkü talep düşüyor.')
    pg.click('#ikBuild'); pg.wait_for_timeout(1500)
    ok('I3 Builder assembles, flags missing steps, AI polishes', 'Eksik adım' in pg.inner_text('#ikOut') and 'Stokları azaltalım' in pg.inner_text('#ikOut'), pg.inner_text('#ikOut')[:200])
    ok('I4 “Say it all” opens the studio with this structure', pg.locator('#ikOut a[href*="/90/prep"]').count() == 1)
    pg.screenshot(path=f'{SHOTS}/ikna_fw.png', full_page=True)
    pg.locator('#ikOut a[href*="/90/prep"]').click(); pg.wait_for_timeout(900)
    ok('I5 Studio uses the chosen structure', 'PREP' in pg.inner_text('.sp-side'))
    go(pg, '#/ikna/itiraz', 1000)
    ok('I6 Objection drill shows objection, situation and 4 steps', pg.locator('.hero h1').inner_text().startswith('“') and pg.locator('.card .chip').count() >= 4)
    pg.evaluate("window.__say = 'Haklı bir soru riski ölçtük ve iki önlem aldık'")
    pg.click('#rMic'); pg.wait_for_timeout(700); pg.click('#rMic'); pg.click('#rDone'); pg.wait_for_timeout(1500)
    ok('I7 Reply scored with step chips and model answer', '7/10' in pg.inner_text('#oOut') and pg.locator('#oOut .chip.on').count() == 2)
    for k in range(4):
        pg.click('#oNext'); pg.wait_for_timeout(500); pg.click('#rMic'); pg.wait_for_timeout(600); pg.click('#rMic'); pg.click('#rDone'); pg.wait_for_timeout(1200)
    pg.click('#oNext'); pg.wait_for_timeout(800)
    ik = [x for x in idb(pg, 'sessions', 'ikna') if x.get('mode') == 'itiraz']
    ok('I8 Five objections saved with average score', ik and len(ik[0]['items']) == 5 and ik[0]['score'] == 7, ik[0] if ik else None)
    go(pg, '#/ikna/guclu', 1000)
    pg.fill('#cIn', 'Bu proje işe yarar çünkü maliyeti yüzde yirmi düşürür.'); pg.click('#cGo'); pg.wait_for_timeout(1200)
    ok('I9 Committed sentence: hedges and fillers checked locally, AI rating', pg.locator('#cOut .sp-obs li.ok').count() >= 2 and '9/10' in pg.inner_text('#cOut'), pg.inner_text('#cOut')[:200])
    pg.click('#cNext'); pg.wait_for_timeout(300); pg.fill('#cIn', 'Sanırım yani olabilir'); pg.click('#cGo'); pg.wait_for_timeout(800)
    ok('I10 A still-hedged answer is flagged', pg.locator('#cOut .sp-obs li.bad').count() >= 1)
    go(pg, '#/ikna/ilke/somut', 800)
    ok('I11 Principle page: weak vs strong and practice', 'Soyut değil somut' in pg.inner_text('.hero') and pg.locator('#pRec #rMic').count() == 1)
    go(pg, '#/konus', 900)
    ok('I12 Speak hub lists studio and workshop first', pg.locator('#hubGrid .hub-card').count() >= 5 and 'Konuşma Stüdyosu' in pg.locator('#hubGrid .hub-card').first.inner_text())
    # ── Doğru Türkçe ──
    src = open('/home/claude/verbum-app/src/data/dogru.js').read()
    PAIRS = dict(re.findall(r"yanlis: '([^']+)', dogru: '([^']+)'", src))
    go(pg, '#/dogru', 900)
    ok('D1 Correct Turkish: 3 drills and 3 reference sections', pg.locator('.ik-drill').count() == 3 and pg.locator('a[href="#/dogru/bozuk"]').count() == 1)
    go(pg, '#/dogru/bozuk', 800)
    ok('D2 Expression faults listed with correct form and reason', pg.locator('.dg-row').count() == len(PAIRS), (pg.locator('.dg-row').count(), len(PAIRS)))
    go(pg, '#/dogru/quiz', 800)
    for k in range(10):
        pg.locator('[data-k]').first.click(); pg.wait_for_timeout(120); pg.click('#qNext'); pg.wait_for_timeout(150)
    dq = [x for x in idb(pg, 'sessions', 'dogru') if x['max'] == 10]
    ok('D3 Spot-the-error quiz: 10 questions, result saved', len(dq) == 1 and 0 <= dq[0]['score'] <= 10, dq)
    go(pg, '#/dogru/soyle', 800)
    wrong = pg.inner_text('.hero h1').strip('“”')
    pg.fill('#sIn', wrong); pg.click('#sGo'); pg.wait_for_timeout(300)
    ok('D4 Repeating the faulty sentence is caught', 'aynen tekrarladın' in pg.inner_text('#sOut'))
    pg.click('#sNext'); pg.wait_for_timeout(300)
    wrong2 = pg.inner_text('.hero h1').strip('“”')
    pg.fill('#sIn', PAIRS.get(wrong2, 'x').split(' / ')[0]); pg.click('#sGo'); pg.wait_for_timeout(300)
    ok('D5 Saying the corrected sentence is accepted', 'Doğru.' in pg.inner_text('#sOut'), (wrong2, pg.inner_text('#sOut')[:120]))
    go(pg, '#/dogru/kullan', 800)
    picks = pg.eval_on_selector_all('[data-pick] p', 'els => els.map(e => e.innerText)')
    say = ' '.join(re.split(r'[…:]', x)[0] for x in picks) + ' ve bu yüzden böyle düşünüyorum'
    pg.evaluate(f"window.__say = {json.dumps(say)}")
    pg.click('#rMic'); pg.wait_for_timeout(700); pg.click('#rMic'); pg.click('#rDone'); pg.wait_for_timeout(600)
    ok('D6 Phrase use detected in the talk (3/3)', '3/3' in pg.inner_text('#uOut') and pg.locator('.dg-pick.used').count() == 3, (say, pg.inner_text('#uOut')))
    go(pg, '#/dogru/soyleyis', 700)
    ok('D7 Often mis-said words table (TDK forms)', pg.locator('.dg-t tbody tr').count() >= 20 and 'TDK' in pg.inner_text('#page'))
    # ── Akıcılık ──
    go(pg, '#/akici', 800)
    ok('F1 Fluency drills: 7 drills', pg.locator('[data-drill]').count() == 7)
    go(pg, '#/akici/dolgusuz/30', 800)
    pg.evaluate("window.__say = 'yani şey bugün işte çok yoğun bir gündü eee toplantılar vardı'")
    pg.click('#rMic'); pg.wait_for_timeout(700); pg.click('#rMic'); pg.click('#rDone'); pg.wait_for_timeout(500)
    ok('F2 No-fillers drill counts fillers', '4 dolgu' in pg.inner_text('#out') or '5 dolgu' in pg.inner_text('#out'), pg.inner_text('#out'))
    go(pg, '#/akici/tabu', 800)
    banned = pg.eval_on_selector_all('.dg-ban', 'els => els.map(e => e.innerText.trim())')
    pg.evaluate(f"window.__say = {json.dumps('Bu şey ' + banned[1].lower() + ' ile ilgili bir kavram ve herkes bilir')}")
    pg.click('#rMic'); pg.wait_for_timeout(700); pg.click('#rMic'); pg.click('#rDone'); pg.wait_for_timeout(500)
    ok('F3 Taboo drill flags a banned word', 'yasaklı kelime' in pg.inner_text('#out'), (banned, pg.inner_text('#out')))
    go(pg, '#/akici/golge', 800)
    sent = pg.inner_text('#shText')
    pg.evaluate(f"window.__say = {json.dumps(sent)}")
    pg.click('#say'); pg.wait_for_timeout(800)
    ok('F4 Shadowing: repeated sentence matched %100', '%100' in pg.inner_text('#out'), pg.inner_text('#out')[:100])
    go(pg, '#/akici/ozet', 800)
    pg.evaluate("window.__say = 'Sermaye piyasalarında riskleri ölçüp yöneten yazılımlar geliştiriyorum'")
    pg.click('#rMic'); pg.wait_for_timeout(700); pg.click('#rMic'); pg.click('#rDone'); pg.wait_for_timeout(500)
    ok('F5 One-sentence drill counts words against 25', 'sınırın içinde' in pg.inner_text('#out'))
    ak = idb(pg, 'sessions', 'akici')
    ok('F6 Fluency sessions saved', len(ak) >= 3, len(ak))
    pg.screenshot(path=f'{SHOTS}/akici_ozet.png')
    # ── Hazırlık ──
    go(pg, '#/hazirlik', 900)
    pg.fill('#pTopic', 'Perşembe komitesinde limit artışı'); pg.fill('#pWho', 'yatırım komitesi'); pg.fill('#pAsk', 'limit onayı')
    pg.click('#pf button.primary'); pg.wait_for_timeout(1800)
    ok('H1 Preparation: plan with openers, flow, reasons, objections, close, cue cards', pg.evaluate('location.hash').startswith('#/hazirlik/p/') and 'Bugün sizden tek bir karar' in pg.inner_text('#page') and pg.locator('.hz-card').count() == 2, pg.evaluate('location.hash'))
    ok('H2 Rehearse buttons: whole talk and objections', pg.locator('a[href*="#/speak/free/"]').count() >= 1 and pg.locator('a[href^="#/hazirlik/itiraz/"]').count() == 1)
    pg.screenshot(path=f'{SHOTS}/hazirlik.png', full_page=True)
    pg.click('a[href^="#/hazirlik/itiraz/"]'); pg.wait_for_timeout(800)
    pg.evaluate("window.__say = 'Haklı bir soru riski iki önlemle sınırlıyoruz'")
    for k in range(2):
        pg.click('#rMic'); pg.wait_for_timeout(600); pg.click('#rMic'); pg.click('#rDone'); pg.wait_for_timeout(1000); pg.click('#next'); pg.wait_for_timeout(700)
    pr = idb(pg, 'sessions', 'prep')
    ok('H3 Objection rehearsal saved on the preparation', pr and pr[0].get('rehearsals') and pr[0]['rehearsals'][0]['items'][0]['score'] == 8)
    # ── Canlı prova: voice in roleplay ──
    go(pg, '#/commlab/listening', 900); pg.click('#go'); pg.wait_for_timeout(500)
    pg.evaluate("window.__say = 'yani şey seni dinliyorum galiba'")
    pg.click('#rpMic'); pg.wait_for_timeout(1500)
    ok('R1 Roleplay: spoken line is sent and the character answers', 'seni dinliyorum' in pg.inner_text('#chat') and 'Rakamlarla konuşalım' in pg.inner_text('#chat'), pg.inner_text('#chat')[:200])
    ok('R2 Roleplay: fillers/hedges flagged on your line', pg.locator('.rp-flag').count() == 1 and 'dolgu' in pg.inner_text('.rp-flag'))
    go(pg, '#/progress', 1200)
    t = pg.inner_text('.ssp-card')
    ok('P1 Progress: speaking section with talks, filler rate, coach score, top fillers, focus', '1' in t and 'yani' in t and 'Dolgu kelimesi kullanma' in t and 'İkna çalışması' in t, t[:300])
    pg.locator('.ssp-card').screenshot(path=f'{SHOTS}/progress_speak.png')
    ok('S18 No runtime errors (desktop)', not ui_errors(errs), ui_errors(errs)[:3])
    ctx.close()
    # ── Android path (fake bridge) ──
    ctx, pg, errs = fresh5(p, 'v10and', 412, 915, mob=True)
    ctx.add_init_script(FAKE_ANDROID); pg.reload(); pg.wait_for_timeout(1500)
    ctx.route('https://api.anthropic.com/**', mock10)
    go(pg, '#/speak/t/tanit', 1200)
    pg.evaluate("window.__heardQueue = ['Merhaba ben Eray', 'sermaye piyasalarında çalışıyorum', '']")
    pg.click('#rMic'); pg.wait_for_timeout(2600)
    ok('A1 Android: system recogniser re-opened phrase by phrase, text accumulates', 'Merhaba ben Eray sermaye piyasalarında çalışıyorum' in pg.input_value('#rTx') and pg.evaluate('window.__listens') >= 3, (pg.input_value('#rTx'), pg.evaluate('window.__listens')))
    ok('A2 Android: Turkish locale requested', pg.evaluate('window.__lastTag') == 'tr-TR')
    ok('A3 Android: cancel (empty result) stops listening with a message', 'on' not in (pg.get_attribute('#rMic', 'class') or '') and ('durduruldu' in pg.inner_text('#rState')), pg.inner_text('#rState'))
    ok('A4 Phone: no horizontal overflow', not overflow(pg))
    pg.screenshot(path=f'{SHOTS}/speak_phone.png', full_page=True)
    ok('A5 No runtime errors (phone)', not ui_errors(errs), ui_errors(errs)[:3])
    ctx.close()
print(f'\n{sum(1 for r in RESULTS if r[1])}/{len(RESULTS)} passed')
sys.exit(0 if all(r[1] for r in RESULTS) else 1)
