# Architecture

## Why a web-technology core instead of Flutter

The product brief prefers Flutter. In the environment where Verbum v0.1 was built, the Flutter SDK,
pub.dev and Google’s Maven/Android SDK servers were unreachable, so a Flutter codebase could not be
compiled or tested. Rather than ship untested Dart, Verbum v0.1 is a modular JavaScript application
bundled into one self-contained HTML file. The same file runs on the web, inside a Windows app window
and inside an Android WebView. The module boundaries below map one-to-one onto a future Flutter port.

## Layout

```
src/
  main.js                 shell: grouped sidebar (favourites, recents), breadcrumbs, AI status, mobile tabs, router
  ui/
    nav.js                information architecture (Learn / Practise / Knowledge / Personal, hubs, mobile tabs)
    palette.js            command palette (Ctrl+K): screens, words, lessons, books, exercises, saved content, commands
    shortcuts.js          global shortcuts + per-screen actions (save, submit, next, repeat, toggle, pick, hint, back)
    aipanel.js            context-aware AI Koç panel (dock / float / resize / focus / bottom sheet); new chat, history, full screen
    studio.js             three-pane refinement studio with word diff, undo, versions
    onboarding.js         first-run AI onboarding (provider → key → model → test → start)
    components.js         icons, badges, modal, confirm, progress
  core/
    db.js                 IndexedDB stores: kv, cards, revlog, lex, books, chunks, notes, sessions; export/import
    state.js              settings (schema 2 + migration), bilingual L(tr, en), appearance, screen context, toasts
    secure.js             encrypted secret storage (Android Keystore bridge / non-extractable WebCrypto key)
    notebook.js           personal notebook (notes saved from anywhere)
    turkish.js            Turkish case folding (İ/i, I/ı), accent-insensitive keys, tokenizer
    util.js               escaped html`` templates, markdown renderer (escapes first), PRNG, downloads
  lexicon/
    lookup.js             Wiktionary + TDK adapters, on-device cache with source + fetch date
    wikitext.js           Wiktionary wikitext parser: etymology templates → structured chain, IPA, audio, senses, relations
    langcodes.js          language/etymology codes → names + historical era
  srs/srs.js              FSRS scheduling (ts-fsrs), Verbum learning states, due queue
  ui/catalog.js           v0.7 area catalogue: hub cards, module pages (before you start, stats, how it works)
  data/lessons.js         v0.7 in-depth lessons: 7 tracks, 27 lessons, self-check questions
  modules/lessons.js      #/lessons — lesson reader with self-check and progress
  modules/drills.js       #/drills — AI drill modules (validated sets, AI grading, local sets, history)
  modules/hub.js          #/learn #/practice #/knowledge #/growth (#/explore) card hubs; modules/about.js #/about/<id>
  core/recorder.js        v1.0 one speaking recorder: Web Speech (continuous) or Android RecognizerIntent loop via VerbumAndroid.listen
  core/talkstats.js       v1.0 Turkish spoken-text measurements (fillers, hedges, intensifiers, weak verbs, repetition, pace)
  modules/speak.js        v1.0 #/speak — Konuşma Stüdyosu: speak → measure → coach (verified fixes, improved version) → retry → compare
  modules/ikna.js         v1.0 #/ikna — structures (builder), principles, objection drill, committed sentences
  modules/akici.js        v1.0 #/akici — fluency drills (no AI): no-fillers, one sentence, taboo, rapid Q&A, shadowing, reading pace, tongue twisters, words
  modules/dogru.js        v1.0 #/dogru — expression faults, TDK forms, phrase bank, quiz / say-it-right / use-the-phrases
  modules/hazirlik.js     v1.0 #/hazirlik — real-talk preparation + objection rehearsal
  modules/speakstats.js   v1.0 speaking progress + personal recommendations (used by Progress, Today, Studio)
  data/konusma.js, data/dogru.js  v1.0 task bank, frameworks, objections, drills content, faults, phrase bank
  modules/plan.js         v0.8 #/plan — adaptive daily programme (5/15/30/60 min, morning/afternoon/evening; kv plan:<day>)
  modules/connections.js  v0.8 #/connections/<term> — text-match links across cards, notes, quotes, highlights, books, lessons, techniques
                          (v0.8 also: gym game types/modes + per-type accuracy, commlab interlocutor STYLES, agility drill,
                          lexicon semantic constellation, progress mastery-by-area, wordlists fransiz/academic + origin check)
  ai/coach.js             AI Koç engine shared by the panel and #/mentor: 12 modes, coach rules, on-device learner
                          snapshot, next-step suggestions, quiz/card/NEXT blocks, ask-inside-an-answer, "Sohbet et"
  ai/client.js            shared AI layer: Anthropic / OpenAI / Gemini / compatible, streaming, usage log, error classes, limits
  books/
    import.js             EPUB / PDF (text layer) / DOCX / TXT / MD → sections → chunks with chapter + page
    library.js            storage, BM25 retrieval, grounded Q&A, quotation verification, Masterclass passage finder
  data/                   word lists (words only), curricula, Lowndes (92) and Yes! (50) extractions
  modules/                one file per area; shared.js holds entry/etymology views and the AI runner
  styles/app.css          design system v2: tokens, Midnight / Paper / Light themes, density, motion, components, screens
build.mjs                 bundles JS + CSS + fonts + pdf.js worker into dist/index.html
packaging/windows         per-user installer (PowerShell) using Edge/Chrome app mode
packaging/android         SDK-free APK builder (DEX, binary manifest, resources.arsc, v1 signature)
test/                     node:test suites
```

## Data flow

* **Lexicon** — `lookup(word, lang)` queries sources in parallel, parses, caches only successful results,
  and returns raw source data; `summarize()` produces the normalised view used by screens and the Gym.
* **Etymology** — chains come only from Wiktionary etymology templates (`inh`, `der`, `bor`, `lbor`, `cal` …).
  The borrowing map is computed from each cached word’s own record.
* **Books** — chunks (~900 chars) keep `chapter` and printed `page` (recovered from running headers in
  PDF-derived EPUBs). Retrieval is BM25 with Turkish-aware tokenisation. Answers must cite `[n]`.
* **Masterclass** — technique/principle data is shipped as Verbum’s own summaries with references; when the
  user imports their own EPUB, the exact passage is located in the local copy and shown.
* **Spaced repetition** — every card stores its FSRS state; every review is logged for analytics.

## Security & privacy

* No API key in the code. Direct mode keeps the key in local IndexedDB (excluded from exports);
  proxy mode keeps it on your server (see AI-PROXY.md).
* Model output is escaped before rendering (no HTML injection).
* Books never leave the device except short retrieved passages sent with a question (can be disabled).
