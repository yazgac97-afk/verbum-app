# Verbum v0.4 — Entelektüel çalışma alanı

| Belge | İçerik |
|---|---|
| [01-DENETIM.md](01-DENETIM.md) | Faz 1 denetimi: mimari, temel ölçümler, hata tablosu B1–B10, modül envanteri |
| [02-UYGULAMA.md](02-UYGULAMA.md) | Faz faz yapılanlar, hata düzeltmeleri, özellik koruma matrisi |
| [03-TESTLER.md](03-TESTLER.md) | Regresyon, göç zinciri, FSRS koruma, performans, kontrast, erişilebilirlik, yerleşim |
| [04-ANDROID-VE-GUVENLIK.md](04-ANDROID-VE-GUVENLIK.md) | APK doğrulaması, güvenlik ve gizlilik kontrolleri |
| [05-KISITLAR.md](05-KISITLAR.md) | Kalan kısıtlar |

Ham veri: `perf-baseline-v0.3.1-large.json`, `perf-v0.4.0-large.json`, `contrast.json`, `test-v04-results.json`, `test-migration-results.json`.

Test komutları:

```
node build.mjs && cp dist/index.html /tmp/verbum-ut/index.html
python3 tools/usability.py          # 118 adım
python3 tools/v04_tests.py          # 107 kontrol (9 aşama)
python3 tools/migration_test.py     # v0.1 → v0.4 zinciri
npm test                            # birim testleri
python3 tools/perf.py /tmp/verbum-ut/index.html out.json --large
python3 tools/contrast.py /tmp/verbum-ut/index.html out.json
```
