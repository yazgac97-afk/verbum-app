# Her modülde yapay zekâ (v0.5.4)

## Ne eklendi

**1. Satır içi AI şeridi.** Her içerik ekranında başlığın hemen altında bir şerit var:
- **Hazır düğmeler** o ekrana göre değişir. Örnekler:
  - Dil bilgisi dersi: "Türkçeyle karşılaştır", "Daha basit anlat", "Daha fazla örnek", "Beni sına", "İpucu".
  - Okuma: "Özetle", "Zor cümleleri açıkla", "Kelime listesi çıkar", "Bana soru sor".
  - Fiil tablosu: "Düzensizlikleri açıkla", "Hangi zaman ne zaman?", "5 soruyla sına".
  - Çeviri: "Farklı çeviriler", "Tuzaklar".
  - Sözlük / kelime: "Kullanım ve kayıt", "3 doğal örnek", "Eş anlamlılar ve nüans", "Köken", "Hafıza ipucu".
  - Liste ekranlarında: "Bu ekranı açıkla", "Sıradaki adım", "Bugün ne çalışayım?".
- **Soru kutusu:** ekran hakkında ya da tamamen başka bir konuda serbest soru.
- **Bağlam etiketi** (göz simgesi): AI'ya hangi bağlamın gideceğini gösterir.
- **"AI" düğmesi** şeridi küçültür. Bu tercih ekranlar arasında ve yeniden açılışta korunur.

**2. Seçim balonu.** Sayfada bir metni seçince (telefonda basılı tutarak) "Açıkla · Çevir · Kelimeler · Sor…" balonu çıkar.
- Seçilen pasaj bağlam olarak gider.
- Telefonda balon, sistemin kopyala/yapıştır menüsüyle çakışmasın diye seçimin altında açılır.

**3. AI Mentor paneli.**
- İki yeni mod: **Genel sohbet** (her konu) ve **Dil öğretmeni**.
- Hazır düğmeler kendi uygun modunu seçer. Örneğin "İpucu" düğmesi Sokratik modu açar, cevabı söylemez.
- Panelin hızlı düğmeleri şeritteki düğmelerle aynıdır.
- **Durdur düğmesi:** yanıt akarken durdurulabilir. Yarım yanıt saklanır.
- Sohbette uzun istem yerine düğmenin adı görünür (✦ Kullanım ve kayıt).
- "Bağlamı kullan" kapatılınca ekran bilgisi gönderilmez. Böylece tamamen genel sohbet yapılabilir.
- Yanıt dili arayüz dilidir (TR/EN). Kullanıcı başka dilde yazarsa o dilde yanıt verir.

## AI'ya ne gider (gizlilik)

Yalnızca kullanıcı bir düğmeye bastığında ya da soru sorduğunda istek gönderilir. Giden bağlam şunlardır:
- Ekran adı.
- Çalışılan dil ve seviye.
- Açıklama dili.
- O ekranın içeriği: kelime, ders metni, okuma parçası, alıştırma, fiil tablosu veya liste.

Özel bir bağlamı olmayan ekranlarda görünen metin gönderilir. Bu metin en fazla 3000 karakterdir ve form alanları ile düğmeler hariçtir.

Gizlenen cevaplar AI'ya gitmez:
- Test ve alıştırmalarda doğru cevap, kullanıcı cevaplayana kadar bağlama eklenmez.
- Dikte cümlesi kontrol edilene kadar gizli kalır.
- Çeviride örnek çeviriler, kullanıcı kendi çevirisini kontrol ettikten sonra eklenir.

Şerit şu ekranlarda **yoktur**: AI Mentor, Profesör/Konuşma sohbetleri, Ayarlar, Seviye testi sırası ve Paket yöneticisi. Bunların bir kısmı zaten AI sohbetidir. Seviye testinde ise AI yardımı sonucu bozar.

API anahtarı yoksa düğmeler paneli "Yapay zekâ yapılandırılmadı" yönlendirmesiyle açar ve hiçbir istek göndermez.

## Testler

`tools/ai_everywhere_tests.py` dosyası gerçek Chromium üzerinde, AI sahte (mock) sunucuya bağlı olarak çalışır:
- 51 içerik ekranında şerit ve en az 2 hazır düğme var. Bu 1366 px masaüstü ve 412 px telefon görünümünde denenir.
- Taşma yok.
- Hariç ekranlarda şerit yok.
- Her ekran türünde gönderilen bağlamın doğru olduğu kontrol edilir: kelime, ders, okuma, fiil, çeviri, dikte, retorik, ilerleme ve yalancı eşler.
- Cevap sızmadığı kontrol edilir.
- Serbest soru ve bağlamsız sohbet denenir.
- Seçim balonu fare ve dokunma ile denenir.
- Küçültme kalıcılığı ve AI'sız durum denenir.

Testler fiziksel cihazda değil, tarayıcı görünümünde yapılmıştır.
