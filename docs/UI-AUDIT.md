# UI audit before the v0.2 redesign (v0.1 baseline)

## Components found in v0.1
* Shell: fixed 252 px sidebar with 17 numbered links in 6 groups; topbar with TR/EN and 3 theme buttons;
  mobile: off-canvas sidebar + 5-icon bottom bar.
* Building blocks: `.card` (used for almost everything), `.btn` (primary/ghost/small), `.chip`, `.badge`
  (provenance A/B/C/D), `.tabs`, `.seg`, `.notice`, `.empty`, `.progress`, `.list-row`, modal, confirm box, toast.
* Screen-specific: dictionary entry, etymology chain (vertical list), anatomy chips, era bar, flashcard,
  quiz options, chat bubbles + composer, heatmap, technique number.

## Problems identified
1. Card overuse — most screens are walls of equal cards; weak hierarchy.
2. Navigation: 17 flat links; no search, no favourites/recents, no breadcrumbs, no keyboard access.
3. No component states beyond hover (no loading/success/error on buttons, no focus rings).
4. Dictionary entry shows everything at once; headword not dominant enough on mobile.
5. Etymology is a static list — no zoom, pan, expansion or comparison.
6. Rhetoric engine shows output as plain text; no diff, versions, undo or side-by-side.
7. AI is page-local (no context awareness, no docked panel); AI configuration hidden inside Settings.
8. Gym player keeps the full shell around the exercise; no pause/hint/skip/timing feedback.
9. Book view is a raw text panel; no reading controls, highlights, notes or bookmarks.
10. No personalisation for density, font size, motion; themes not aligned with the new brief.

## Workflows that must keep working (regression list)
Lexicon lookup → save card · Atlas chain → open related word · Academy daily 10+10 → lesson → quiz ·
Review queue grading (FSRS) · Gym all game types/modes · Rhetoric device lesson / engine / argument ·
Eloquence drills + speaking metrics · Communication Lab roleplay → evaluation → schedule ·
Persuasion topics + manipulation detector · Library import (EPUB/PDF/DOCX/TXT/MD) → search → grounded Q&A →
chapter notes/cards/quiz · Masterclass Lowndes/Yes!/Lab + passages from imported copies ·
Mentor 10 modes + study plan · Quotes / Collections CRUD · Progress analytics · Export/Import ·
Android share bridge + file chooser.

## Data safety
* IndexedDB `verbum` v1 → v2 adds a `usage` store only; existing stores are untouched.
* On the first launch of a new version an automatic snapshot (all stores except book text and dictionary
  cache) is saved to `kv` (`backup:<version>`), and can be downloaded from Settings → Data.
* Settings migration: theme `dark → midnight`, `sepia → paper`; AI settings → per-provider structure;
  a plaintext API key from v0.1 is encrypted and the plaintext record deleted.

## Outcome (v0.2)
Each problem above is addressed in v0.2; the regression list is exercised by `tools/usability.py`
(114 checks, all passing on the delivered build) and `npm test` (24 unit tests). See docs/TEST-REPORT.md.
