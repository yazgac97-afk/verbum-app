# Verbum v0.4 — Faz 1 Denetimi (v0.3.1 tabanı)

Tarih: 28 Kasım 2026 · Taban: `2d2b3d2` (v0.3.1) · Yöntem: kaynak kod incelemesi, çalıştırılan testler ve otomatik tarayıcı ölçümleri. Fiziksel bir Android cihazda test **yapılmadı**; bu ortamda emülatör de yok.

## 1. Mimari özeti (doğrulandı)

| Katman | Dosya(lar) | Durum |
|---|---|---|
| Kabuk, yönlendirme | `src/main.js` (hash yönlendirme, `parseHash`, `renderPage`) | Çalışıyor. Kusurlar: bozuk `%` dizisi `decodeURIComponent` hatası fırlatıyordu; bilinmeyen rota sessizce Bugün'e düşüyordu. |
| Veri | `src/core/db.js` — IndexedDB `verbum` v2, 9 tablo | Çalışıyor. `grade()` kartı ve revlog'u **iki ayrı işlemde** yazıyor; atomik değil. |
| FSRS | `src/srs/srs.js` (ts-fsrs, %90 hedef hatırlama, 3650 gün üst sınır, fuzz açık) | Çalışıyor. |
| AI | `src/ai/client.js`, `src/core/secure.js` | Çalışıyor (birim testleri ve sahte sağlayıcılarla kullanılabilirlik testleri). |
| Kitaplar | `src/books/import.js`, `library.js` (BM25) | İçe aktarım `textContent` kullanıyor ve metin kaçışlı basılıyor, yani kitaptan script enjeksiyonu yolu yok. |
| AI çıktısı | `md()` önce kaçış yapıyor, sonra sınırlı biçimlendirme uyguluyor | Güvenli. Tablo desteği yok. |
| Android | `packaging/android/build_apk.py` (SDK'sız, elle DEX) | Aşağıdaki §4'e bak. |

## 2. Taban ölçümleri

- Web dosyası: **2.983.998 bayt** (v0.3.1 yayınıyla birebir aynı).
- Rota çizim süreleri ve DOM boyutu: `perf-baseline-v0.3.1-large.json`. 2.000 kart ve 20.000 tekrar kaydıyla; masaüstü 1440×900 ve kapak 412×915.
  - Açılış: masaüstünde 417 ms, kapakta 526 ms.
  - **Kart tarayıcı: 26.024 DOM öğesi** (2.000 kartın tamamını tek seferde basıyor). En büyük performans sorunu bu.
  - Analiz: 187–273 ms. Bugün: 176–193 ms. Diğer ekranlar 50 ms'nin altında.
- Testler: birim testleri (core, v02, lexicon) geçiyor; Playwright kullanılabilirlik testi 117/117.

## 3. Doğrulanmış hatalar ve riskler

| # | Bulgu | Kanıt | Önem |
|---|---|---|---|
| B1 | Bilinmeyen alıntı durumu Alıntılar ekranını çökertiyor (`STATUS[q.status]` tanımsız) | Belgeleme çekiminde yeniden üretildi | Orta (içe aktarılan veriyle tetiklenebilir) |
| B2 | Tekrar ekranında aynı nota hızlı çift tıklama, aynı karta **iki revlog ve iki zamanlama** yazıyor (`doGrade` için meşgul kilidi yok) | Kod incelemesi; Faz 9'da test edildi | Yüksek (FSRS verisini bozar) |
| B3 | `grade()` kart ve revlog yazımı atomik değil | Kod | Orta |
| B4 | Bozuk URL kodlaması ekranı çökertiyor; bilinmeyen rota sessizce Bugün'e gidiyor | Kod | Düşük |
| B5 | Kart tarayıcı tüm kartları tek seferde DOM'a basıyor | Ölçüm (26 bin öğe) | Yüksek (büyük destelerde) |
| B6 | Android dışa aktarımı tüm JSON'u bir `ACTION_SEND` metin ekstrası olarak gönderiyor. Binder işlem sınırı (yaklaşık 1 MB) aşılırsa paylaşım başarısız olabilir | Kod (`settings.js`, `Bridge.share`) | Yüksek (büyük kullanıcı verisinde) |
| B7 | Android WebView'de `SpeechRecognition` yok ve manifestte `RECORD_AUDIO` izni yok. Konuşma görevindeki kayıt düğmesi Android'de işe yaramıyor | Manifest ve kod; §4 | Orta |
| B8 | Android Geri tuşu yalnızca WebView geçmişinde geri gidiyor; açık diyalog veya alt sayfayı önce kapatmıyor | `ma_back` incelemesi | Orta |
| B9 | AI Mentor'da mod başına tek sohbet var; yeni sohbet ya da geçmiş yok | Kod | İyileştirme |
| B10 | `md()` tablo biçimini desteklemiyor | Kod | İyileştirme |

## 4. Android paketleme denetimi

- Paket kimliği `com.verbum.app`; sürüm kodu `major*10000+minor*100+patch` (v0.3.1 → 301, v0.4.0 → 400). Kod artıyor.
- `minSdk 24`, `targetSdk 29`. Yalnızca **v1 (JAR) imzası** var. targetSdk < 30 olduğu için v2 imzası zorunlu değil, kurulum çalışıyor.
  - Gelecekteki Android sürümlerinin en düşük hedef SDK eşiğini yükseltme riski var. SDK tabanlı bir derleme hattına geçiş ayrıca önerilip doğrulanmalı (şartname §46).
- WebView ayarları: JavaScript, DOM storage, `allowFileAccess`, `allowFileAccessFromFileURLs` ve `allowUniversalAccessFromFileURLs` **açık**.
  - Evrensel erişim TDK gibi CORS başlığı vermeyen kaynaklar için gerekli.
  - Risk ancak uygulama içinde güvenilmeyen script çalışırsa doğar. İnceleme bunun bir yolunu bulmadı: kitaplar düz metin olarak işleniyor, AI çıktısı kaçışlı.
  - `WebViewClient` tanımlı değil. Bağlantıya tıklayınca Android dış tarayıcıyı açar; yani dış sayfalar ayrıcalıklı WebView'e yüklenmiyor.
- `Vault` sınıfı:
  - AndroidKeyStore'da `verbum_vault` adlı AES-256-GCM anahtarı, ENCRYPT|DECRYPT amaçlı.
  - Şifreleme IV vermeden başlatılıyor; Keystore rastgele ve benzersiz IV üretiyor (randomized encryption varsayılan). 128 bit etiketli kimlik doğrulamalı şifreleme kullanılıyor.
  - Çözme hatası boş dize döndürüyor. Anahtar silme yöntemi yok: uygulama kaldırılınca anahtar da gider.
- Dosya seçici: `GET_CONTENT` + `OPENABLE` + `*/*`, `content://` URI'leri WebView üzerinden işleniyor; depolama izni istenmiyor.
- Klavye: `windowSoftInputMode=adjustResize (0x10)`. `configChanges=0x1FB0` (yön, ekran boyutu, en küçük ekran boyutu, ekran düzeni, yoğunluk…), bu yüzden katlama/açma etkinliği yeniden başlatmıyor.

## 5. Modül envanteri

(R = rota, D = veri bağımlılıkları; zayıflıklar ve planlanan iyileştirmeler fazlara göre)

| Modül | R | Dosya | D | Gözlenen zayıflıklar | Plan (faz) | Regresyon testi |
|---|---|---|---|---|---|---|
| Bugün | `today`, `today/customise` | today.js | cards, revlog, kv, lex, wordlists, curriculum | Mod süreleri gösterilmiyor; varsayılan düzene dönüş yok | Süre tahmini, düzeni sıfırla (F4) | US today, customise |
| Keşfet / Pratik | `explore`, `practice` | hub.js | — | — | Korunur | US hubs |
| Sözlük | `lexicon/...` | lexicon.js, shared.js, lookup.js | lex, Wiktionary, TDK | Eski yanıt yeni sorgunun yerine geçebilir; bölüm gezgini yok; karşılaştırma aracı yok; sesli okumada hız ve ses seçimi yok | F4 | lexicon suite + yeni |
| Kelime Akademisi | `academy/...` | academy.js | wordlists, cards, lex | Kurs sayfası düz liste; kelimede "aşama" yok | Kurs istatistikleri, aktif kelime basamakları (F4) | US academy |
| Osmanlıca Akademisi | `academy/historical` | academy.js | AI | Alıştırma yok | Paralel görünüm, alıştırmalar (F4) | yeni |
| Etimoloji Atlası | `atlas/...` | atlas.js | lex | Görünüme sığdırma ve tam ekran yok; mobilde soy listesi için ayrı mod yok | F4 | US atlas |
| Retorik | `rhetoric/...` | rhetoric.js, studio.js | curriculum | Müfredat grupları yok; metin analizi yok | F5 | US rhetoric |
| Argüman Mimarı | `rhetoric/argument` | rhetoric.js | AI | Gelişmiş alanlar yok | F5 | yeni |
| Belagat | `eloquence/...` | eloquence.js, studio.js | AI, sessions | Deterministik yazı tanılaması yok; konuşma süresi sabit 60 sn; mikrofon yoksa açıklama yok | F5 | US eloquence |
| Pratik Salonu | `gym/...` | gym.js | cards, lex, curriculum, kitap verileri | İpucu, duraklatma, yanlışları tekrar etme yok | F6 | US gym |
| İletişim Lab. | `commlab/...` | commlab.js, roleplay.js | AI | Bağlam kategorileri ve ipucu yok | F6 | US commlab |
| İkna / Manipülasyon | `persuasion/...` | persuasion.js | curriculum, yes | Yapılandırılmış çıktı yok | F6 | US persuasion |
| Masterclass | `masterclass/...` | masterclass.js | lowndes, yes, books | Yollar 92 maddeyi tek listede basıyor; kütüphanede filtre, sıralama ve yer imi sınırlı; ilişki grafiğinin liste modu yok | F6 | US masterclass |
| Kütüphane / Okuyucu | `library/...` | library.js, books/* | books, chunks | Okuma yazı tipi seçimi ve paragraf aralığı yok; okuma konumu kaydırma pikseline dayalı | F7 | US library, reader |
| Alıntılar / Defter | `quotes`, `collections` | notes.js | notes | B1; filtre, etiket ve düzenleme sınırlı | F7 | US quotes |
| AI Mentor / Panel | `mentor/...` | mentor.js, aipanel.js | sessions, AI | B9, B10; iptal ve yeniden dene yok | F8 | US mentor, panel |
| Tekrar / Kartlar | `review/...` | review.js, srs.js | cards, revlog | B2, B3, B5; askıya alma ve toplu işlem yok | F9 | yeni |
| Analiz | `progress` | progress.js | cards, revlog, sessions | Tarih aralığı ve metrik açıklaması yok | F9 | US progress |
| Ayarlar / Görünüm / AI Ayarları | `settings`, `appearance`, `aisettings` | settings.js, appearance.js, aisettings.js | kv | Ayarlarda arama yok; yedek önizlemesi yok | F10 | US settings |
| Komut paleti / Kısayollar | (katman) | palette.js, shortcuts.js | hepsi | Kartları ve notları aramıyor | F10 | US palette |

## 6. Bu denetimin sınırları

- Fiziksel cihaz testi yapılmadı; Android davranışları kaynak kodu ve tarayıcı görüntü alanı benzetimiyle değerlendirildi.
- Ekran görüntülerindeki tanıtım verisi ve çevrimdışı sözlük kutuları gerçek kullanıcı ilerlemesi ya da üretim hatası olarak yorumlanmadı (şartname §3).
