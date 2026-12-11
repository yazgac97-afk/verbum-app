# v0.5.6 — Zarif Türkçe

Türkçe Akademisi → Öğren → **Zarif Türkçe** (`#/zarif`). Telefonda Keşfet sekmesinde bulunur.

## İçerik
41 madde ve 86 karşılık var. Bölümlerin sırası:

1. **Bağlaçlar ve bağlayıcılar (20 madde).** Karşıtlık, beklenti ile gerçek arasındaki çelişki, sebep, bilinen gerekçe, sonuç, ekleme, özet, seçenek, koşul, taviz, zaman, sıralama, asıl durum, öne çıkarma, tersine çevirme, sonradan fark etme, kuşkulu aktarım, yaklaşıklık, kesinlik ve olasılık.
2. **Fiiller (16 madde).** Örnekler: yapmak, söylemek, göstermek, anlamak, incelemek, sağlamak, oluşturmak, olmak, sahip olmak, değiştirmek, başlamak, kurmak, istemek, bitirmek…
3. **Zamirler ve gönderme sözleri (5 madde).** Alçakgönüllü "ben", saygılı "siz" ve "o", resmî "bu" (işbu) ve "adı geçen" türü göndermeler.

Her madde şunları içerir:
- karşılıklar
- her karşılığın üslubu: Günlük, Yazı dili, Resmî, Edebî tını ya da TDK: eskimiş
- nüans açıklaması
- önce → sonra örneği
- gerektiğinde bir tuzak ya da ipucu notu

## Kaynak ve doğrulama
- Her karşılığın sözcük türü, anlamı ve etiketleri 11 Aralık 2026'da **TDK Güncel Türkçe Sözlük** (sozluk.gov.tr) ile kontrol edildi.
- Açıklamalar Verbum'un kendi ifadesidir. TDK tanım metni kopyalanmadı.
- Kelimeye dokununca uygulamanın Sözlük ekranında canlı TDK maddesi açılır. Ayrıca doğrudan TDK bağlantısı da var.

Kontrolde çıkan önemli noktalar:
- **nitekim:** TDK'ya göre "gerçekten, hakikaten" ve "sonuç olarak". "Çünkü" anlamı yok, bu yüzden tuzak olarak işlendi.
- **katiyen:** TDK iki anlam veriyor: "asla" ve "kesinlikle".
- **dolayısıyla:** TDK'ya göre zarf olarak "dolaylı olarak", edat olarak "sebebiyle". "Bu yüzden" anlamı ayrıca verilmemiş.
- **mezkûr** ve **addetmek:** TDK'da "eskimiş" olarak işaretli.
- **temin etmek:** TDK'ya göre "sağlamak" ve "güven vermek" ("Sizi temin ederim").
- **yahut:** TDK'ya göre "veya" ve düzeltme anlamında "daha doğrusu".

## Ekranlar
- **Konular:** üslup açıklaması ve kategori kartları.
- **Madde sayfası:** karşılıklar, örnek, tuzak, "Karta ekle", AI düğmeleri ("Bu karşılıklarla 3 cümle", "Aralarındaki fark").
- **Test:** 10 soru, seçenekler 1–4, sonraki soru N tuşuyla. Soru türleri:
  - İşlev eşleştirme: yanlış seçenekler başka işlevdeki maddelerden gelir, böylece tek doğru cevap olur.
  - Elle yazılmış 12 tuzak sorusu.
  - İstenirse sadece bir bölümden test yapılabilir.
- **Cümleni incelt:** yazdığın metindeki günlük bağlaçlar yerelde, AI kullanmadan işaretlenir. Hedef üslup seçilip (yazı, resmî, edebî) AI'dan inceltilmiş bir sürüm istenebilir. Taslak saklanır.

## Testler
- `tools/zarif_tests.py`: 32/32.
- `tools/zarif_check.mjs`: veri bütünlüğü kontrolü.
