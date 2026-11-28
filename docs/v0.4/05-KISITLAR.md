# Verbum v0.4 — Kalan kısıtlar (dürüst liste)

1. **Cihaz testi yok.** Tüm sonuçlar Chromium'da ve viewport simülasyonunda alındı. Galaxy Z Fold'da kurulum, katlama sürekliliği, klavye ve Geri tuşu gerçek cihazda denenmeli.
2. **Android'de konuşma tanıma yok.** WebView'de Web Speech API'nin tanıma servisi çalışmıyor; yerel `SpeechRecognizer` + `RECORD_AUDIO` eklenmedi (izin ve cihazda test edilemeyen yerel kod riski). Android'de zamanlayıcı + elle döküm/klavye dikte kullanılır.
3. **Yerel sesli okuma (TTS) cihazda doğrulanmadı.** DEX düzeyinde doğrulandı. Cihazda TTS motoru yoksa uygulama net bir mesaj gösterir.
4. **Bugün ve Analiz ekranları büyük veride ~170–240 ms.** Neden: 20.000 tekrarın tamamı okunuyor. Normal veri boyutlarında fark edilmez; ileride tarih indeksi ya da özet tablosu önerilir.
5. **Açılış süresi ölçümde dalgalı** (masaüstü 577–611 ms, kapak 412–473 ms; v0.3.1: 417 / 526). Paket 2,98 → 3,31 MB büyüdü (Literata yazı tipi ve yeni modüller).
6. **AI "anlam kayması" bayrağı AI'nin kendi değerlendirmesidir** ve öyle etiketlidir. Kesin değildir; kullanıcı kontrolü gerekir.
7. **Kural tabanlı teşhisler sezgiseldir** (sözcük listeleri, cümle uzunluğu eşikleri). Yalnızca sayılır; hüküm vermez.
8. **Çevrimdışı modda** AI ve yeni sözlük aramaları çalışmaz (önbellekteki girişler çalışır).
9. **Windows paketi** (Verbum-Windows.zip) yayın iş akışında aynı `dist/index.html`'den otomatik üretilir; simgesi yeni markayla güncellendi (`packaging/windows/verbum.ico`). Windows'ta kurulum bu oturumda denenmedi.
