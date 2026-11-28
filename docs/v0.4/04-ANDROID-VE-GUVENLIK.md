# Verbum v0.4 — Android ve güvenlik raporu

## APK doğrulaması (androguard, test anahtarıyla imzalı derleme)

| Kontrol | Sonuç |
|---|---|
| Paket kimliği | `com.verbum.app` (değişmedi) |
| versionCode / versionName | 400 / 0.4.0 (v0.3.1 = 301 → güncelleme olarak kurulur) |
| minSdk / targetSdk | 24 / 29 (değişmedi) |
| İzinler | yalnızca `INTERNET` |
| İmza | v1 geçerli. Test APK'sı **atılabilir** bir anahtarla imzalandı. Yayın APK'sı CI'da, yalnızca `VERBUM_SIGNING_KEY` Actions sırrındaki mevcut anahtarla imzalanır; anahtar depoda yok ve günlüğe yazılmaz. |
| DEX sınıfları | MainActivity, Chrome, Bridge (share, speak, stopSpeak, vaultEncrypt, vaultDecrypt), Vault, Speech (say, stop) |
| configChanges / softInput | 0x1FB0 (katlama/döndürmede yeniden başlatma yok) / adjustResize |

**Fiziksel cihazda (Galaxy Z Fold dahil) test yapılmadı.** Android davranışları kod incelemesi, DEX ayrıştırması ve tarayıcı simülasyonuyla doğrulandı. Yerel sesli okuma (TextToSpeech) köprüsü cihazda denenmedi.

## Güvenlik kontrolleri

- **API anahtarları:**
  - Şifreli kasada (web: WebCrypto AES-GCM; Android: Keystore). Günlüklere, dışa aktarmaya ve yedeklere girmez (test AT6).
  - Hata mesajlarında anahtar maskelenir (`scrub`); pakette sabit anahtar yok (test).
- **Dış AI'ye gönderilen veri:**
  - Prova bilgileri yalnızca açık onayla gönderilir.
  - Kitaplara Sor yalnızca seçilen pasajları gönderir ve bunlar önce gösterilir.
  - AI paneli gönderilecek her bağlam parçasını çip olarak gösterir; kullanıcı istediğini çıkarabilir.
- **Uydurma koruması:**
  - Retorik çözümleyici, manipülasyon dedektörü ve kelime değiştirmede AI'nin alıntıladığı her parça metinde birebir aranır, bulunamayanlar atılır.
  - Kitap cevaplarında alıntı doğrulaması sürüyor.
  - Osmanlıca üretimleri "yeniden kurgu" etiketli.
  - "Doğrulanmış" alıntı kaynak olmadan kaydedilemez.
- **WebView:**
  - Yerel köprü yalnızca uygulamanın kendi paketlenmiş içeriğine açık.
  - Dış bağlantılar sistem tarayıcısında açılır; ayrıcalıklı WebView'e dış sayfa yüklenmez.
  - Kitap metni `textContent` ile işlenir, AI markdown'ı kaçışlanır.
  - Yeni eklenen satır içi `onclick` CSP riskine karşı kaldırıldı.
- **Veri bütünlüğü:**
  - Not verme, kitap içe aktarma, toplu kart işlemleri ve göç tek işlemde yazılır.
  - Geri yüklemeden önce otomatik anlık yedek alınır; yükseltmeden önce anlık yedek alınır.
- **Mikrofon:** Konuşma ekranından çıkınca veya uygulama arka plana geçince tanıma durdurulur. Android uygulamasında mikrofon izni istenmez (tanıma kullanılmıyor).
