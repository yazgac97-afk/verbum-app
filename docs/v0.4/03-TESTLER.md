# Verbum v0.4 — Test sonuçları

Tüm testler gerçek Chromium'da (Playwright), `dist/index.html` üzerinde çalıştırıldı. AI sağlayıcıları, Vikisözlük, TDK ve Commons **taklit** (mock) edildi; hiçbir test gerçek bir API çağrısı yapmaz.
**Fiziksel cihaz testi yapılmadı.** "Kapak/iç ekran" sonuçları tarayıcı görüntü alanı (viewport) simülasyonudur.

## Özet

| Paket | Sonuç | Komut |
|---|---|---|
| Kullanılabilirlik ve kabul (v0.2'den beri) | **118 / 118** | `python3 tools/usability.py` |
| v0.4 regresyon (shell, review, lexicon, expression, applied, knowledge, ai, memory, system) | **107 / 107** | `python3 tools/v04_tests.py` |
| Göç zinciri v0.1 → v0.2.1 → v0.3.1 → v0.4 | **15 / 15** | `python3 tools/migration_test.py` |
| Birim testleri (Node) | **24 / 24** | `npm test` |
| Yerleşim denetimi (taşma, kırpılma, küçük dokunma hedefi, sekme çubuğu altı) — 320×700, 360×780, 412×915, 915×412, 884×1000, 1440×900, 3840×2160 | **0 bulgu** (42 ekran × 7 boyut) | `python3 tools/fitaudit.py <boyutlar>` |
| Kontrast (WCAG AA; 7 tema × normal/yüksek kontrast) | **154 kontrol, 0 hedef altı** | `python3 tools/contrast.py` |
| Erişilebilir ad denetimi (adsız buton/bağlantı/girdi) — 36 ekran | **0** | `/tmp/a11y.py` (rapordaki betik) |

Ham sonuçlar: `test-v04-results.json`, `test-migration-results.json`, `contrast.json`.

## FSRS koruma raporu

- v0.4 FSRS zamanlama kodunu (`ts-fsrs`, retention 0.9, max 3650 gün, fuzz açık) **değiştirmedi**.
- Göç zinciri testinde v0.3.1'de oluşan kart FSRS alanları v0.4 açıldıktan ve tüm göçler çalıştıktan sonra **bayt bayt aynı**; tekrar günlüğü (revlog) **değişmedi**.
- v0.4'ün tek veri göçü (`migr:recall-v1`) **eklemelidir**: başarılı tekrarı olan kelime kartlarına `recall: {ok, prod}` bayrağı yazar; FSRS ve revlog'a dokunmaz; tek işlemde (transaction) yazılır ve bir kez çalışır.
- Not verme tek işlemde (kart + revlog) yazılır; aynı karta art arda tıklama tek kayıt üretir (test: "Triple-click … exactly one review").
- Askıya alma yalnızca `suspended` bayrağı ekler; FSRS ve revlog korunur (test: "Bulk suspend … leaves the review log untouched").
- Kart düzenleme FSRS'yi korur (test: "Editing a card keeps its FSRS state").

## Göç raporu

| Adım | Doğrulanan |
|---|---|
| v0.1 | 12 kelime kartı, 30 tekrar, alıntı, kitap, ayarlar, **düz metin** API anahtarı tohumlandı |
| v0.1 → v0.2.1 | Tüm kart ve tekrarlar duruyor; düz metin anahtar silinip şifreli kasaya taşındı |
| v0.2.1 → v0.3.1 | Veri duruyor; arayüzden yeni bir tekrar kaydedildi (31) |
| v0.3.1 → v0.4 | Aynı IndexedDB sürümü (şema sıfırlama yok); tüm kart/tekrar/not/kitap duruyor; FSRS aynı; revlog aynı; yükseltme öncesi anlık yedek var; ayarlar korunuyor (tema belgelenen eşlemeyle sepia → paper → ivory); tekrar kuyruğu ve alıntılar çalışıyor; çalışma zamanı hatası yok |

## Performans (2.000 kart + 20.000 tekrarlık büyük veri, aynı makine)

`tools/perf.py --large`; süre = rota değişiminden DOM'un durulmasına kadar (MutationObserver). Tek ölçüm; ±%20 oynama normaldir.

| Ekran | v0.3.1 | v0.4.0 | DOM v0.3.1 | DOM v0.4.0 |
|---|---|---|---|---|
| **desktop** açılış | 417 ms | 611 ms | — | — |
| desktop · `today` | 176 ms | 211 ms | 249 | 249 |
| desktop · `lexicon` | 34 ms | 50 ms | 50 | 50 |
| desktop · `lexicon/melancholy/en` | 53 ms | 69 ms | 210 | 290 |
| desktop · `academy` | 23 ms | 95 ms | 143 | 176 |
| desktop · `academy/course/en-precision` | 25 ms | 40 ms | 42 | 82 |
| desktop · `atlas/melancholy/en` | 27 ms | 46 ms | 184 | 210 |
| desktop · `rhetoric` | 4 ms | 6 ms | 129 | 157 |
| desktop · `eloquence` | 13 ms | 15 ms | 171 | 185 |
| desktop · `gym` | 28 ms | 36 ms | 85 | 85 |
| desktop · `commlab` | 4 ms | 3 ms | 69 | 89 |
| desktop · `persuasion` | 2 ms | 3 ms | 66 | 66 |
| desktop · `masterclass` | 30 ms | 105 ms | 199 | 199 |
| desktop · `masterclass/lowndes` | 25 ms | 40 ms | 609 | 670 |
| desktop · `masterclass/library` | 27 ms | 40 ms | 733 | 355 |
| desktop · `masterclass/lowndes/1` | 37 ms | 37 ms | 178 | 212 |
| desktop · `library` | 7 ms | 18 ms | 15 | 15 |
| desktop · `quotes` | 3 ms | 22 ms | 70 | 114 |
| desktop · `collections` | 6 ms | 5 ms | 66 | 99 |
| desktop · `mentor` | 12 ms | 8 ms | 55 | 66 |
| desktop · `review` | 51 ms | 46 ms | 48 | 52 |
| desktop · `review/browse` | 68 ms | 55 ms | 26024 | 561 |
| desktop · `progress` | 187 ms | 194 ms | 360 | 409 |
| desktop · `settings` | 16 ms | 16 ms | 377 | 383 |
| desktop · `appearance` | 6 ms | 4 ms | 196 | 267 |
| desktop · `aisettings` | 16 ms | 12 ms | 215 | 215 |
| **cover** açılış | 526 ms | 473 ms | — | — |
| cover · `today` | 193 ms | 189 ms | 249 | 249 |
| cover · `lexicon` | 47 ms | 26 ms | 50 | 50 |
| cover · `lexicon/melancholy/en` | 48 ms | 49 ms | 210 | 290 |
| cover · `academy` | 24 ms | 69 ms | 143 | 176 |
| cover · `academy/course/en-precision` | 27 ms | 24 ms | 42 | 82 |
| cover · `atlas/melancholy/en` | 42 ms | 25 ms | 184 | 210 |
| cover · `rhetoric` | 4 ms | 4 ms | 129 | 157 |
| cover · `eloquence` | 13 ms | 13 ms | 171 | 185 |
| cover · `gym` | 33 ms | 24 ms | 85 | 85 |
| cover · `commlab` | 3 ms | 3 ms | 69 | 89 |
| cover · `persuasion` | 3 ms | 6 ms | 66 | 66 |
| cover · `masterclass` | 36 ms | 27 ms | 199 | 199 |
| cover · `masterclass/lowndes` | 45 ms | 23 ms | 609 | 172 |
| cover · `masterclass/library` | 38 ms | 22 ms | 733 | 355 |
| cover · `masterclass/lowndes/1` | 46 ms | 33 ms | 178 | 212 |
| cover · `library` | 5 ms | 7 ms | 15 | 15 |
| cover · `quotes` | 12 ms | 5 ms | 70 | 114 |
| cover · `collections` | 8 ms | 6 ms | 66 | 99 |
| cover · `mentor` | 13 ms | 9 ms | 55 | 66 |
| cover · `review` | 75 ms | 38 ms | 48 | 52 |
| cover · `review/browse` | 81 ms | 32 ms | 26024 | 561 |
| cover · `progress` | 273 ms | 176 ms | 360 | 409 |
| cover · `settings` | 36 ms | 16 ms | 377 | 383 |
| cover · `appearance` | 4 ms | 8 ms | 196 | 267 |
| cover · `aisettings` | 16 ms | 8 ms | 215 | 215 |

Öne çıkanlar: kart tarayıcısı **26.024 → 561 DOM düğümü** (kademeli çizim), Masterclass Lowndes yolu 609 → 172 düğüm (bölümler açılınca çizilir), kütüphane 733 → 355. Akademi, aktif kelime basamakları eklendiği için yavaşlamıştı (23 → 160 ms); basamak bilgisi kartta tutulup sonuç önbelleğe alınarak 70–95 ms'ye indirildi. Paket boyutu 2,98 MB → 3,31 MB (Literata yazı tipi ve yeni modüller).
