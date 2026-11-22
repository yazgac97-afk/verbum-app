# VERBUM — Dil. Düşünce. Etki.

Kişisel TR/EN kelime, etimoloji, retorik ve iletişim akademisi (Android, Windows, web).
Özel repo: içindeki kitap özetleri kişisel çalışma içindir, paylaşılmaz.

## İndir / güncelle
Son sürüm: **Releases** sayfası → `Verbum.apk` (Android), `Verbum-Windows.zip` (Windows), `Verbum-Web.html`.
Android'de yeni APK eskisinin üzerine kurulur; kartlar, kitaplar ve ilerleme korunur.

## Yeni sürüm çıkarmak (otomatik)
`package.json` içindeki `version` değerini artırıp `main`e push etmek yeterli (ör. `0.2.0` → `0.2.1`).
GitHub Actions sürümün daha önce yayınlanmadığını görür; web, APK ve Windows paketini derler,
`v0.2.1` etiketini oluşturur ve Release'i dosyalarıyla yayınlar. Elle bir şey yapmak gerekmez.
Sürüm numarası değişmeyen push'larda derleme yapılmaz.

APK imzası için repo ayarlarında `VERBUM_SIGNING_KEY` adlı Actions secret'ı gerekir. Bu anahtar
repoya asla eklenmez; kaybolursa yeni APK'lar eski uygulamanın üzerine kurulamaz.

## Geliştirme
```
npm ci
node build.mjs          # dist/index.html
npm test                # bazı testler yerel kitap dosyalarını ister
```
Ayrıntılar: `docs/` (ARCHITECTURE, AI-SETTINGS, BUILD, TEST-REPORT, ROADMAP).
