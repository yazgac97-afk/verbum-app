"""Recreate the test environment after a fresh checkout: the shared usability helpers, the Wiktionary
fixture they load, and the AI-configured base profile (/tmp/vprof-ai) that the suites copy.
Usage: python3 tools/setup_env.py"""
import os, shutil
os.makedirs('/home/claude/tools', exist_ok=True)
shutil.copy('/home/claude/verbum-app/tools/usability.py', '/home/claude/tools/usability.py')
if not os.path.exists('/home/claude/tools/fixture_melancholy.txt'):
    open('/home/claude/tools/fixture_melancholy.txt', 'w').write("""==English==
===Etymology===
From {{inh|en|enm|malencolie}}, from {{der|en|fro|melancolie}}, from {{der|en|la|melancholia}}, from {{der|en|grc|μελαγχολία}}.

===Pronunciation===
* {{IPA|en|/ˈmɛl.ən.kɒl.i/}}

===Noun===
{{en-noun}}

# Great sadness or depression, especially of a thoughtful or introspective nature.
#: {{ux|en|A gentle melancholy settled over the house.}}

===Adjective===
{{en-adj}}

# Affected with great sadness or depression.
""")
exec(open('/home/claude/tools/usability.py').read().split("with sync_playwright() as p:")[0])
install('/home/claude/verbum-app/dist/index.html')
with sync_playwright() as p:
    prof = '/tmp/vprof-ai'; shutil.rmtree(prof, ignore_errors=True)
    ctx = p.chromium.launch_persistent_context(prof, viewport={'width': 1400, 'height': 900}, executable_path='/usr/bin/google-chrome', args=['--no-sandbox']); wire(ctx)
    pg = ctx.new_page(); pg.goto(URL); pg.wait_for_timeout(1500)
    pg.click('[data-next]'); pg.wait_for_timeout(300)
    pg.fill('#obKey', GOOD_A); pg.click('#obSave'); pg.wait_for_timeout(1200)
    pg.check('[name="om"][value="claude-sonnet-5-5"]'); pg.wait_for_timeout(200)
    pg.click('[data-next]'); pg.wait_for_timeout(1500)
    ok_conn = 'Bağlandı' in pg.inner_text('.onboard')
    pg.click('[data-next]'); pg.wait_for_timeout(200); pg.click('[data-done]'); pg.wait_for_timeout(600)
    print('AI base profile ready:', ok_conn, pg.get_attribute('#aiStatus', 'data-s'))
    ctx.close()
