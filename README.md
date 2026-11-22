# VERBUM — Dil. Düşünce. Etki.

Kişisel TR/EN kelime, etimoloji, retorik ve iletişim akademisi (Android, Windows, web).
Özel repo: içindeki kitap özetleri kişisel çalışma içindir, paylaşılmaz.

## İndir / güncelle
Son sürüm: **Releases** sayfası → `Verbum.apk` (Android), `Verbum-Windows.zip` (Windows), `Verbum-Web.html`.
Android'de yeni APK eskisinin üzerine kurulur; kartlar, kitaplar ve ilerleme korunur.

## Yeni sürüm çıkarmak
1. `package.json` içindeki `version` değerini artır (ör. `0.3.0`).
2. GitHub'da Releases → **Draft a new release** → etiket `v0.3.0` → **Publish release**
   (ya da `git tag v0.3.0 && git push origin v0.3.0`).
3. GitHub Actions web, APK ve Windows paketini derleyip birkaç dakika içinde Release'e ekler.

APK imzası için repo ayarlarında `VERBUM_SIGNING_KEY` adlı Actions secret'ı gerekir. Bu anahtar
repoya asla eklenmez; kaybolursa yeni APK'lar eski uygulamanın üzerine kurulamaz.

## Geliştirme
```
npm ci
node build.mjs          # dist/index.html
npm test                # bazı testler yerel kitap dosyalarını ister
```
Ayrıntılar: `docs/` (ARCHITECTURE, AI-SETTINGS, BUILD, TEST-REPORT, ROADMAP).
