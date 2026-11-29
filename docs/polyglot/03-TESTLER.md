# Testler (v0.5.0)

Hepsi bu oturumda gerçek Chromium (Playwright) ile `dist/index.html` üzerinde çalıştırıldı; ağ kaynakları (Wiktionary, Anthropic API) sahte sunucularla taklit edildi. Fiziksel cihaz testi yapılmadı.

| Paket | Sonuç | Kapsam |
|---|---|---|
| `tools/polyglot_tests.py` (yeni) | **110/110** | 7 aşama: smoke, drawer, vocab, lessons, skills, ai, system |
| `tools/usability.py` | **118/118** | v0.1→v0.5 veri korunumu, tüm mevcut modüller |
| `tools/v04_tests.py` | **107/107** | v0.4 regresyonu (9 aşama) |
| `tools/migration_test.py` | **15/15** | v0.1 → güncel zincir, veri ve şifreli anahtar |
| `npm test` (birim) | **35/35** | 24 mevcut + 11 yeni (`test/polyglot.test.mjs`) |
| `tools/conj_check.py` (verbecc kâhini) | fr 6236/6236 · it 5646/5646 · es 5577/5577 | tüm listelenen fiiller × tüm zamanlar |
| `tools/fitaudit.py` | 0 sorun | 81 rota × 5 boyut (360×780, 412×915, 915×412, 690×840, 884×1000) |
| `tools/contrast.py` | 154 kontrol, 0 hedef altı | tema renkleri |
| Erişilebilirlik taraması | 88 ekran, 0 etiketsiz kontrol | akademi, polyglot, pro ekranları + akademi menüsü |
| `tools/perf.py` | açılış ~300–325 ms; akademi ekranları 5–32 ms | 36 rota, masaüstü + kapak ekranı |

## Polyglot testlerinin denetledikleri (seçme)

- 4 dil × 24 bölüm = 96 akademi ekranı + 13 polyglot/pro ekranı, iki boyutta: hata yok, taşma yok, boş ekran yok.
- Akademi seçici logonun hemen altında; 8 akademi; Esc ile kapanır; geçiş arayüz dilini değiştirmez; her akademi kendi son ekranına döner; menü araması ve boş sonuç mesajı; katlanan grup durumu yeniden yüklemede korunur; mobil sekmeler akademiye göre değişir.
- "Sonraki kelime" kart oluşturmaz ve hedefe sayılmaz; "Öğreniyorum" `lang=fr`, `sub=vocab` kartı oluşturur ve sayılır; durumlar anlam düzeyinde (`ws:fr:<lemma>#0`); favori hedefi etkilemez; hedef dolunca devam edilebilir.
- Wiktionary başlık şablonundan cinsiyet; sıklık bandı 301–400'te 100 gerçek kelime ve lisans; Wiktionary kategorisinde `continue` ile sayfalama.
- Çekim: *tener, aller, finire* doğru; Latin Amerika tercihiyle voseo (*vos tenés*); bilinmeyen düzenli fiil "doğrulanmadı" etiketiyle; alıştırma doğru biçimi gösterir; fr/it/es karşılaştırma.
- Oynatıcı: sentetik ses etiketi, 0.5×–2× hız, cümle cümle Fransızca ses, **aynı anda en fazla bir ses**, cümleye atlama + hız, sayfa değişince durma.
- Dikte aksan hatasını ayrı tür olarak işaretler; çeviri referanstan farklıysa "yanlış" demez; telaffuzda IPA ve minimal çift var, puan yok; İspanyolca seseo IPA; iki dilli / tam dalış okuyucu ve kelime açılır penceresi.
- Uyarlanabilir sınav "geçici" seviyeyi profile yazar.
- AI: farklı ama geçerli çeviri "geçerli" sayılır ve AI etiketlidir; konuşma Fransızca + seviye + sahne istemiyle çalışır; İspanyolca ve İtalyanca profesörler farklı kişilikler kullanır; polyglot profesörü; yazı stüdyosu; ders üretici geçersiz yapıyı reddeder ve hiçbir şey kaydetmez, geçerli dersi kaydedip açar.
- Dil filtresiyle FSRS tekrarı; paket kapatma içeriği gizler ama kart ve kelime durumlarını korur; birleşik panel 5 dili listeler; açıklama dili değişince arayüz dili değişmez; mevcut Türkçe modüller çalışır.

## APK (yerel kontrol)

`packaging/android/build_apk.py` ile **atılabilir bir test anahtarıyla** yerelde üretilen APK androguard ile okundu: paket `com.verbum.app`, `versionCode 500` (v0.4.0'ın 400'ünden büyük), `versionName 0.5.0`, v1 imzalı. Yayın APK'sı CI'da gerçek imza anahtarıyla (Actions secret) üretilir; paket adı ve imza kimliği değişmedi. Cihaza kurulum burada doğrulanamaz.
