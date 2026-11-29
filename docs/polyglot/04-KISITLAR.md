# Bilinen sınırlar ve doğrulanmamış konular

Dürüst durum raporu. Burada yazan hiçbir şey "tamamlandı" diye sunulmadı.

## Test kapsamı
- Tüm testler gerçek Chromium'da, tarayıcı görünüm alanı boyutlarında (Fold kapalı ve açık genişlikleri dahil) yapıldı. **Fiziksel Galaxy Z Fold 8 üzerinde test yapılmadı.**
- APK, Windows ve web paketleri CI'da üretilir; yerelde yalnız APK'nın paket adı, sürüm kodu ve imza sertifikası androguard ile kontrol edildi (sonuçlar 03-TESTLER.md'de). Cihaza kurulum burada doğrulanamaz.

## Ses ve konuşma
- Tüm sesler cihazın **sentetik** konuşma motorundandır; insan kaydı yoktur ve uygulama bunu her oynatıcıda yazar. Ses kalitesi ve hangi dillerin sesinin yüklü olduğu cihaza bağlıdır; ses yoksa ekran bunu söyler.
- Android uygulaması mikrofon izni istemediği için **kendini kaydetme** ve konuşma tanıma APK'da çalışmaz; masaüstü/tarayıcıda çalışır. Ekran bunu açıkça belirtir.
- Telaffuza **puan verilmez**. Tarayıcı konuşma tanıma bilimsel bir telaffuz ölçümü değildir; Verbum IPA, yavaş/normal dinleme, minimal çift kulak eğitimi ve kendini dinleme sunar.
- Android köprüsü konuşma bitiş olayı vermediği için APK'da oynatıcı bir sonraki cümleye metin uzunluğundan tahmin edilen süreyle geçer.

## İçerik
- Seçilmiş içerik sayıları gerçektir ama sınırlıdır (bkz. 02). Bunun ötesindeki kelime erişimi sıklık listeleri ve canlı Wiktionary iledir; Wiktionary internet gerektirir.
- Sıklık listesindeki kelimelerin Türkçe anlamı yoktur; Wiktionary'nin İngilizce tanımı gösterilir. Türkçe karşılık için AI'ya sorulabilir ve o yanıt AI etiketli kalır.
- Sıklık listesinde çekimli biçimler ve özel adlar bulunabilir; ekran bunu belirtir.
- İngilizce akademisi bilinçli olarak yazı odaklıdır (B1+); A1 düzeyi İngilizce içerik içermez.
- Osmanlı Türkçesi Akademisi v0.4'teki mevcut modüldür; bu sürümde yeni Osmanlıca içerik eklenmedi.
- AI ders üreticinin derslerinin yapısı doğrulanır, içeriği editoryal olarak denetlenmez; bu yüzden her zaman "AI üretimi" etiketiyle gösterilir.

## Seviye
- Seviye sınavı 14 soruluk uyarlanabilir kısa bir testtir; sonuç "geçici tahmin" olarak kaydedilir, resmî CEFR sonucu değildir, dinleme ve konuşmayı ölçmez.

## AI
- AI özellikleri (konuşma, profesör, çeviri değerlendirme, ders üretici, yazı stüdyosu) kullanıcının kendi API anahtarıyla çalışır; sınırsız erişim iddiası yoktur. Anahtar yoksa ekranlar "Yapay Zekâyı Yapılandır" der; AI olmadan çeviri laboratuvarı öz değerlendirme ile çalışır.
- Kitap, not ve kayıt içeriği AI'ya kullanıcı açıkça bir şey sormadan gönderilmez.
