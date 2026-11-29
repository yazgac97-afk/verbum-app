# İçerik, kaynaklar ve lisanslar

## Gerçek sayılar (kaynak kodundan sayıldı)

| Paket | Kelime | Ders | Telaffuz | Diyalog | Cümle | Çeviri | Okuma | Deyim | Profesyonel | Kültür | Seviye sorusu | Retorik |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| fr | 135 | 30 | 8 | 6 | 26 | 10 | 5 | 15 | 20 | 10 | 20 | 4 |
| it | 110 | 22 | 7 | 6 | 28 | 10 | 5 | 15 | 20 | 10 | 20 | 4 |
| es | 111 | 21 | 7 | 6 | 28 | 10 | 5 | 15 | 20 | 10 | 20 | 4 |
| en | 70 | 16 | 6 | 4 | 16 | 8 | 3 | 12 | 18 | 8 | 15 | 4 |

Polyglot paketi: 40 kavram satırı (5 dil), 27 yalancı eş, 8 karşılaştırma tablosu, 10 Latince kök ailesi.

Seviye sınavı soru bankası, paket sorularına ek olarak seçenekli ders sorularını da kullanır.

## Kaynak ayrımı (her ekranda etiketli)

| Etiket | Anlamı |
|---|---|
| Verbum editoryal | Bu sürüm için yazılmış Türkçe açıklamalar, anlamlar, örnekler. Her kelime Wiktionary'ye bağlanır. |
| Doğrulanmış kaynak | Canlı Wiktionary girişi (CC BY-SA 4.0), kaynak bağlantısıyla. |
| Kayıtlı (önbellek) | Daha önce getirilmiş ve cihazda saklanan Wiktionary girişi. |
| Sıklık listesi (wordfreq) | Yalnız kelime biçimi; anlam istenince Wiktionary'den canlı gelir. |
| AI üretimi | Kullanıcının kendi sağlayıcısından gelen metin; hiçbir zaman sözlük kaydı gibi sunulmaz. |

## "Sınırsız kelime" nasıl sağlanıyor (sahte sayı yok)

1. Seçilmiş kelimeler (yukarıdaki tablo).
2. Her dil için 12 000 kelimelik sıklık listesi — **wordfreq 3.1** (veri CC BY-SA 4.0, kod Apache-2.0); 100'lük bantlar hâlinde.
3. Wiktionary kategorileri (`French nouns`, `fr:Finance`…) — MediaWiki API `categorymembers` ile sayfa sayfa, `continue` belirteciyle sınırsız ilerler. Yalnız gerçek Wiktionary girişleri listelenir.
4. Herhangi bir kelime için canlı Wiktionary araması; Fransızca/İtalyanca/İspanyolca isim başlık şablonlarından (`{{fr-noun|f}}` vb.) cinsiyet ve açık çoğul çıkarılır.

Uygulama hiçbir yerde "X bin kelime" gibi doğrulanmamış bir toplam göstermez.

## Çekim motoru

- Kendi kurallarımız + düzensiz fiil modelleri (`src/academies/conj.js`). Düzensiz fiiller basit düzenli kurallarla üretilmez.
- Test sırasında bağımsız bir çekim veritabanıyla karşılaştırıldı: **verbecc 2.1.0** (LGPL; yalnız test kâhini, uygulamaya dahil edilmedi). Sonuç: fr 6236/6236, it 5646/5646, es 5577/5577 biçim aynı. Belgelenmiş istisnalar `tools/conj_check.py` içinde (ör. *piacere, salire, tornare* yardımcı fiili: Verbum doğru olan *essere*'yi kullanır).
- Listede olmayan bir mastar düzenli kurallarla çekilir ve ekranda "düzenli kurallarla üretildi, Wiktionary'den kontrol et" diye işaretlenir.

## Alıntılar

Kültür bölümlerindeki alıntıların hepsi telif süresi dolmuş eserlerden, eser/bölüm belirtilerek verildi (ör. Dante, *Inferno* I,1; Machiavelli, *Il Principe* XVII — web'den doğrulandı; Cervantes, *Don Quijote* I,1; Calderón, *La vida es sueño*; Austen, *Pride and Prejudice*; Lincoln, Gettysburg). Galileo'ya atfedilen "Eppur si muove" açıkça **belgelenmemiş** olarak işaretlendi. Telifli yazarlar (Lorca, García Márquez, Orwell vb.) için yalnız bilgi verilir. "Örnek (Verbum)" işaretli cümleler Verbum'un kendi örnekleridir.

## Lisans durumu

| Kaynak | Kullanım | Lisans |
|---|---|---|
| wordfreq 3.1 sıklık verisi | Uygulamaya gömülü (yalnız kelime listesi) | CC BY-SA 4.0 — atıf Paket Merkezi'nde ve kelime ekranlarında |
| Wiktionary | Canlı arama, cihazda önbellek; gömülü değil | CC BY-SA 4.0 — her girişte atıf ve bağlantı |
| verbecc / Verbiste | Yalnız test kâhini, dağıtılmıyor | LGPL |
| Editoryal içerik | Verbum için yazıldı | — |

Hiçbir sözlük veritabanı izinsiz gömülmedi.
