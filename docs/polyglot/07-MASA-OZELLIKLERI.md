# v0.5.5 — Masa özellikleri, sesli öğretmen, haftalık rapor

## Görünüm
- **Arayüz yoğunluğu:** yeni seçenek **Çok sık**. Kontrol yüksekliği 26 px olur, satırlar ve tablolar sıklaşır. Tüm temalarda çalışır.
- **Terminal vurgusu:** İşlem Terminali temalarında üç seçenek var: camgöbeği, kehribar ve yeşil.
  - Açık terminal temasında aynı renklerin daha koyu tonları kullanılır.
  - Tüm varyantlar WCAG kontrast testinden geçer (`tools/contrast.py`, 286 kontrol).
  - Özel bir vurgu rengi seçiliyse o renk öncelikli olur.
- **AI paneli sayfanın yanında:** açık katlanabilir telefon ve tablet genişliğinde (680–1359 px) sabitlenmiş AI paneli dersin üstüne binmez. Ders solda, panel sağda durur. Görünüm sayfasından kapatılabilir.

## Klavye
| Tuş | İş |
|---|---|
| `/` | AI şeridindeki soru kutusuna odaklanır (şerit yoksa AI panelini açar) |
| `Alt 1–6` | AI şeridindeki hazır düğmeyi çalıştırır |
| `1–9` | Akademi testlerinde seçenek seçer |
| `N` | Ekranın "Sonraki" düğmesine basar |
| `Ctrl Enter` | Ekranın "Kontrol" düğmesine basar |
| `G` sonra `T` | Bugün |
| `G` sonra `R` | Kart tekrarı |
| `G` sonra `L` | Sözlük |
| `G` sonra `H` | Akademi ana sayfası |
| `G` sonra `P` | İlerleme |
| `G` sonra `W` | Haftalık rapor |
| `G` sonra `M` | Hatalarımdan test |
| `G` sonra `S` | Ayarlar |

`?` tuşu tüm kısayolları gösterir.

## Durum çubuğu
Terminal temalarında, geniş ekranda iki yeni hücre var:
- **HEDEF %:** akademinin günlük kelime hedefi. Akademi dışındaki ekranlarda Bugün ekranındaki yeni kelime hedefi kullanılır.
- **SERİ:** arka arkaya çalışılan gün sayısı. Bugün ekranıyla aynı kuralla hesaplanır.

## Haftalık rapor (`#/progress/report`)
Son 7 gün, önceki 7 günle karşılaştırılır:
- tekrar sayısı
- hatırlama oranı (en az 20 tekrar varsa gösterilir)
- çalışılan gün ve seri
- yeni kart sayısı
- en çok "Tekrar" verilen kartlar
- hata kategorileri
- akademi başına yeni kelimeler

**Planı oluştur** düğmesine basılınca AI'ya yalnızca bu özet gider. AI kısa bir yorum, 3 zayıf nokta ve 7 günlük bir plan yazar. Rapor o ISO haftası için kaydedilir.

## Hatalarımdan AI test (`#/la/<dil>/mistaketest`)
- Son 60 günün farklı hata kayıtlarından 10 yeni soru üretilir. Hata defterinde ve dil ilerleme sayfasında düğmesi var.
- Geçersiz sorular gösterilmez. Geçersiz soru şunlardır: tekrarlanan seçenekler ya da seçenekler arasında olmayan cevap.
- Yanlış cevaplar yeniden hata defterine yazılır. İstenirse karta dönüştürülür.
- Son test kaydedilir ve AI'sız da yeniden çözülebilir.

## Sesli öğretmen
- Akademi ekranlarındaki AI şeridinde **Sesli öğretmen** düğmesi bulunur.
  - AI, çalışılan dilde her seferinde tek bir soru sorar.
  - Soru 🗣 ile işaretlenir ve yalnızca o satır o dilde sesli okunur.
  - Cevap mikrofonla verilir ve doğrudan gönderilir.
  - Cevap yazarak da verilebilir.
- AI panelindeki **mikrofon** düğmesi, drill dışında konuşulanı soru kutusuna yazar. Kutudaki metin göndermeden önce düzeltilebilir.
- **Sesli oku** açıkken normal yanıtlar arayüz dilinde okunur.
- Konuşma tanıma bir telaffuz puanı değildir. AI'ya da telaffuzu puanlamaması söylenir.
- Konuşma tanıma platforma göre şöyle çalışır:
  - **Windows / tarayıcı:** tarayıcının Web Speech API'si kullanılır.
  - **Android APK:** cihazın sistem konuşma tanıyıcısı açılır (RecognizerIntent). Uygulamanın kendisi mikrofon izni istemez.
  - Cihazda tanıyıcı yoksa uyarı gösterilir. Klavyenin mikrofonu yine kullanılabilir.
- Android tarafında yeni `Voice` sınıfı ayrı tutuldu. MainActivity ve Bridge bu sınıfa yalnızca hata yakalayan bloklar içinden erişir. Bu sınıf bir cihazda çalışmazsa uygulamanın geri kalanı etkilenmez.

## Yedek hatırlatıcısı
- Son dışa aktarımdan 7 gün geçtiyse, uygulama açılışında bir kez alt tarafta küçük bir hatırlatma çıkar.
- **Sonra** düğmesi hatırlatmayı yarına erteler.
- Ayarlar → Veri ve yedek bölümünde son dışa aktarım tarihi ve bir aç/kapa düğmesi var.
- Yedek API anahtarlarını içermez.

## Testler
`tools/desk_tests.py`: 55/55. Gerçek Chromium kullanıldı. AI, konuşma sentezi ve konuşma tanıma taklit edildi (mock). Android köprü protokolü sahte bir `VerbumAndroid` nesnesiyle denendi.

Fiziksel bir Android cihazda ya da Windows'ta deneme yapılmadı. DEX dosyası androguard ile ayrıştırılıp bayt kodu elle incelendi. Bir Android cihazın kodu doğrulama adımı (ART doğrulayıcısı) burada çalıştırılamadı.
