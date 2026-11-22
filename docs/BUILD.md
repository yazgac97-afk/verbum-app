# Build & release

## Web

```bash
npm install && npm run build      # dist/index.html (~2.9 MB, fully offline-capable UI)
```

## Windows

```
packaging/windows/
  app/index.html  app/verbum.ico      ← copy dist/index.html + icon here
  Verbum-Kur.bat → install.ps1        ← per-user install, shortcuts, launches app window
  Verbum-Kaldir.bat → uninstall.ps1   ← removes shortcuts/app; keeps data unless -DeleteData
```
Data lives in `%LOCALAPPDATA%\Verbum\Profile` (a dedicated Edge/Chrome profile), so updates keep progress.

## Android

```bash
python3 packaging/android/build_apk.py dist/index.html <icon.png> Verbum.apk [verbum-release-key.pem]
```
* No Android SDK needed: the script assembles `classes.dex` (MainActivity + WebChromeClient file chooser +
  `VerbumAndroid.share()` bridge), the binary manifest, `resources.arsc`, aligns stored entries and signs (v1).
* **Keep `verbum-release-key.pem` private and safe.** Android only installs an update over an existing app if
  it is signed with the same key; a new key means uninstall → data loss (export first).
* Target SDK 29, min SDK 24. Validate with `androguard` if desired.

## Tests

```bash
npm test
```
Covers Turkish case folding (ç ğ ı İ ö ş ü), accent-insensitive search keys, Wiktionary parsing (chains,
Ottoman spellings, IPA, audio, senses, relations), speech statistics, Masterclass data integrity (92/50,
page order, names vs. the book index), a 15-word verbatim guard, FSRS behaviour, EPUB import with
Turkish text and page recovery, and quotation verification. Screen-level smoke tests were run in headless
Chrome at desktop and phone sizes.
