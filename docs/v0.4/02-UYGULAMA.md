# Verbum v0.4 — Uygulama raporu

Kapsam: "VERBUM V0.4 — THE INTELLECTUAL WORKSPACE" şartnamesi. Mimari korundu (vanilla ES modülleri → tek dosya `dist/index.html`; React/Flutter vb. yok). Hiçbir özellik kaldırılmadı, hiçbir çalışan özellik maketle değiştirilmedi. Veritabanı sıfırlanmadı.

## Hata düzeltmeleri (denetim tablosu B1–B10)

| # | Sorun | Durum |
|---|---|---|
| B1 | Bilinmeyen alıntı durumu Alıntılar ekranını çökertiyor | Düzeltildi (güvenli varsayılan durum) |
| B2 | Tekrar ekranında çift tıklama iki revlog yazıyor | Düzeltildi (kart başına uçuşta-kilit + düğmeler kaydedilirken devre dışı) — testli |
| B3 | Kart + revlog yazımı atomik değil | Düzeltildi (`db.putAtomic`, tek işlem) |
| B4 | Bozuk URL çökertiyor; bilinmeyen rota sessiz | Düzeltildi (güvenli çözümleme + uyarı) — testli |
| B5 | Kart tarayıcı tüm kartları DOM'a basıyor | Düzeltildi (60'lık kademeli çizim; 26.024 → 561 düğüm) — testli |
| B6 | Android dışa aktarımı Binder sınırını aşabilir | Düzeltildi (900 KB üstü geçerli JSON parçalarına bölünür) |
| B7 | Android'de konuşma tanıma yok, kayıt düğmesi işe yaramıyor | Düzeltildi: ortam algılanır; Android'de zamanlayıcı + elle döküm/klavye dikte yolu açıkça anlatılır (yerel tanıma eklenmedi, bkz. kısıtlar) |
| B8 | Geri tuşu açık diyalog/çekmece/paneli önce kapatmıyor | Düzeltildi (geçmiş tabanlı katman yığını; Android'de kökte çıkış uyarısı) — testli |
| B9 | Mentor'da mod başına tek sohbet | Düzeltildi (çoklu sohbet, yeni sohbet, silme, adresle açma) — testli |
| B10 | `md()` tablo desteklemiyor | Düzeltildi (tablolar, satır içi kod, numaralı liste) — testli |

Faz 4–11 sırasında bulunup düzeltilen ek hatalar:

- Yeni oluşturulan Mentor sohbeti seçicide görünmüyordu.
- Kart tarayıcıda "tümünü seç" kutusu gizli bir çubuğun içindeydi.
- Kısa İngilizce metin Türkçe sanılıyordu (dil algılama).
- `layers.js` Node birim testlerini kırıyordu.
- Stüdyo başlık rozeti 884 px'te taşıyordu.
- Atlas telefon görünümünde gereksiz bir düğme ve ipucu kalmıştı.

## Faz faz yapılanlar

**Faz 1 Denetim** — `01-DENETIM.md`; temel ölçümler ve ekran envanteri.

**Faz 2 Marka ve tasarım sistemi:**

- Yeni V işareti, kelime markası, simge setleri (koyu/açık/tek renk) ve Android başlatıcı simgesi (`brand/`).
- Merkezî token sistemi; isteğe bağlı **Verbum Obsidyen** teması (7 tema).
- Literata (madde başı ve okuma), Inter (arayüz), Amiri (Osmanlıca); okuma ve Osmanlıca boyutları ayrı ayarlanıyor.

**Faz 3 Kabuk ve Android davranışları:**

- Geri tuşu katman yığını; taslaklar dil değişimi ve yeniden çizimden sağ çıkıyor.
- Son ekrana devam (12 saat); klavye açıkken alt çubuğun gizlenmesi.
- Bilinmeyen rota uyarısı; doğrulamalı yedek içe/dışa aktarımı (önizleme, birleştir/değiştir, geri yükleme öncesi anlık yedek).
- Android'de yerel sesli okuma (TextToSpeech) köprüsü.

**Faz 4 Dil öğrenimi:**

- Sözlük: bölüm dizini, telaffuz grubu (insan sesi, dinle, yavaş, ses seçimi), 2–3 kelime karşılaştırma, bağlamsal örnekler, kelimeye bağlı not.
- Akademi: kurs sayfası (KPI'lar, ders boyu 4/8/12) ve şeffaf kurallı aktif kelime basamakları (karşılaşılan → tanınan → hatırlanan → kullanılan → çok bağlamlı).
- Osmanlıca alıştırmaları: eşleştirme ve kök/ek yalnızca kaynaktan; AI cümleleri "yeniden kurgu" etiketli.
- Atlas: telefonda soy çizgisi listesi, grafik tam ekranı (Geri ile çıkış), zaman çizelgesinde ilk kayıt / yeniden kurulmuş biçim ayrımı.

**Faz 5 İfade:**

- Kural tabanlı metin teşhisi (`core/textdiag.js`, AI değil): uzun cümle, tekrar, dolgu, muğlak ve mutlak ifade.
- Dönüşüm Motoru / Belagat: 10 profil (kısa, zarif, diplomatik, entelektüel, profesyonel, kararlı, edebî, doğal, resmî, ikna edici) + 3 ek; AI'nin "anlam kayması" öz-denetimi; 3 seçenek; ileri al; otomatik kayıt.
- Retorik: 5 basamaklı müfredat grupları ve **Metin Çözümleyici**. AI'nin her alıntısı metinde birebir aranır, bulunamayan gösterilmez. Güven düzeyleri verilir; kural tabanlı baş tekrarı tespiti de yapılır.
- Argüman Mimarı: gerekçe, bağ, varsayım alanları; güven 1–5; sıralama; kural tabanlı yapı kontrolü; AI'sız paragraf birleştirme; "yeni bilgi ekleme" kısıtlı AI paragrafı; otomatik taslak.
- Konuşma görevi: 30 sn–3 dk süre, mikrofon izni/hata mesajları, sessizlikte dinlemeyi sürdürme; ekrandan çıkınca veya uygulama arka plana geçince mikrofon kapanır.
- Kelime değiştirme: öneri başına kabul/ret, seçenek seçimi, yalnızca kabul edilenlerin uygulanması, fark görünümü.

**Faz 6 Uygulama:**

- İletişim Lab: bağlam kategorileri, senaryoya kendi ayrıntın, koç ipucu (karakter görmez), son sözü geri alma, dökümü Markdown olarak dışa aktarma.
- Prova: kırmızı çizgi ve korkulan itiraz alanları, mod seçimi. **Açık onay olmadan hiçbir şey AI'ye gönderilmez**; takma ad kullanma önerisi verilir.
- Manipülasyon dedektörü: doğrulanmış alıntılarla yapılandırılmış çıktı (meşru / manipülatif / belirsiz), risk düzeyi, sakin yanıt taslağı, kural tabanlı baskı sinyalleri.
- Masterclass: katlanır bölümler (açılınca çizilir, ilerleme çubuğu), kütüphanede sıralama, yer imi ve kademeli çizim, ilişkiler için gerekçeli liste görünümü.

**Faz 7 Bilgi:**

- Kütüphane: okuma durumu (okunmadı / okunuyor % / bitti, elle işaretleme), ızgara/liste, sıralama.
- İçe aktarma: dosya ve başlık için çift kayıt uyarısı; kitap + parçalar **tek işlemde** yazılır; kota hatası anlaşılır mesajla gösterilir; içe aktarma özeti.
- Kitaplara Sor: kapsam (kitap seçimi) ve **gönderilecek pasajların önizlemesi** (kaynak, karakter, sağlayıcı); onaydan önce hiçbir şey gönderilmez.
- Okuyucu: odak modu (Geri ile çıkış) ve paragrafa bağlı konum (yazı boyu/katlama değişse de aynı paragraf).
- Alıntılar: durum filtreleri, arama, sıralama, favori, düzenleme. Defter: düzenleme, etiket filtresi, sabitleme, sıralama.

**Faz 8 AI:**

- Mentor: çoklu sohbet, durdurma (kısmi cevap "durduruldu" etiketiyle saklanır), tekrar dene, yeniden yanıtla, derinlik (kısa / dengeli / derin).
- AI paneli: kaldırılabilir bağlam çipleri; "ekrandaki metin" artık görünür bir çip; modüle göre hazır eylemler.
- İstemci: iptal (AbortSignal), zaman aşımı (ilk bayt 60 sn, akışta 45 sn sessizlik); yeni hata sınıfları TIMEOUT, CANCELLED, INVALID_RESPONSE, UNSUPPORTED_ENDPOINT.

**Faz 9 Hafıza:**

- Kart tarayıcı: deste/tür/durum filtreleri, 4 sıralama, toplu askıya alma / askıdan çıkarma / desteye taşıma / silme, satır içi düzenleme (FSRS korunur), kademeli çizim. Tekrar ekranında "Askıya al".
- Kart oluşturma: şablonlar (soru-cevap, kelime, iki yönlü, boşluk doldurma), canlı önizleme, aynı ön yüz uyarısı.
- Analiz: dönem seçimi (7/30/90/365 gün/tümü), her metrik için "nasıl hesaplanır" açıklaması, 20 tekrardan azsa "yetersiz veri", aktif hatırlama oranı, ortalama yanıt süresi.

**Faz 10 Sistem:**

- Ayarlarda aksan duyarsız arama.
- Çevrimdışı çipi ve bağlantı bildirimleri.
- Erişilebilirlik: 36 ekranda adsız kontrol kalmadı; anahtar ve kaydırıcılar dokunmatikte büyütüldü (WCAG 2.5.8).
- Performans: Akademi basamakları önbelleğe alındı.

**Faz 11:** Regresyon, göç zinciri, performans karşılaştırması, raporlar, sürüm 0.4.0, test APK'sı ve androguard doğrulaması.

## Özellik koruma matrisi

| Modül | v0.3.1 özellikleri | v0.4'te |
|---|---|---|
| Bugün | Günlük set, düzen, bölüm gizleme | Korundu |
| Sözlük | TDK + Vikisözlük, akıllı arama, ters sözlük, kart, AI bölümleri | Korundu + karşılaştırma, dizin, telaffuz, not, bağlamsal örnek |
| Akademi | Kurslar, ders akışı, set sınavı, Osmanlıca araçları | Korundu + basamaklar, kurs sayfası, alıştırmalar |
| Atlas | Grafik, düğüm kartı, karşılaştırma, AI etimolog, araçlar | Korundu + liste modu, tam ekran, zaman çizelgesi anahtarı |
| Retorik / Belagat | Cihaz dersleri, motor, argüman, stüdyo, görevler, değiştirme | Korundu + çözümleyici, teşhis, profiller, kabul/ret |
| Pratik Salonu | Oyunlar, modlar, ipucu, duraklat, sonuç, hataları tekrar | Korundu (zaten tam) |
| İletişim / İkna / Masterclass | Senaryolar, prova, konular, dedektör, iki akademi, lab | Korundu + kategoriler, onay, ipucu, dışa aktarma, yapılandırılmış dedektör, yer imi |
| Kütüphane / Okuyucu | İçe aktarma, arama, kaynaklı cevap, vurgu, not, yer imi | Korundu + durum, kapsam, önizleme, odak, paragraf konumu, çift kayıt |
| Alıntılar / Defter | Doğrulama durumu, kaşif, kart, not | Korundu + filtre, düzenleme, favori/sabitleme, etiket |
| AI | 10 mod, panel, sağlayıcılar, şifreli anahtar, limitler | Korundu + çoklu sohbet, iptal, derinlik, bağlam kontrolü |
| Tekrar | FSRS, üretim yönü, tarayıcı, editör | Korundu + askıya alma, toplu işlem, şablon |
| Ayarlar / Görünüm / Yedek | Temalar, kısayollar, yedek | Korundu + Obsidyen, tipografi, arama, doğrulamalı yedek |
