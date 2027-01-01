// v1.0 — Doğru Türkçe: spoken-Turkish correctness (original teaching content).
// Spelling/pronunciation forms follow the TDK Yazım Kılavuzu (sozluk.gov.tr). Expression faults
// (anlatım bozuklukları) are the standard categories taught in Turkish grammar.

export const BOZUK = [
  { kat: 'Gereksiz sözcük', yanlis: 'Ürünü geri iade ettik.', dogru: 'Ürünü iade ettik.', neden: '“İade” zaten geri vermek demek; “geri” fazladan.' },
  { kat: 'Gereksiz sözcük', yanlis: 'En optimum çözümü bulmalıyız.', dogru: 'En uygun çözümü bulmalıyız.', neden: '“Optimum” en uygun demek; “en” ile birlikte kullanılmaz.' },
  { kat: 'Gereksiz sözcük', yanlis: 'Karşılıklı istişare ettik.', dogru: 'İstişare ettik.', neden: '“İstişare” danışma, fikir alışverişi demek; karşılıklılık anlamın içinde.' },
  { kat: 'Gereksiz sözcük', yanlis: 'Kısaca özetlemek gerekirse…', dogru: 'Özetlemek gerekirse…', neden: 'Özet zaten kısadır.' },
  { kat: 'Gereksiz sözcük', yanlis: 'Bu konuyu yeniden tekrar konuşalım.', dogru: 'Bu konuyu yeniden konuşalım.', neden: '“Yeniden” ve “tekrar” aynı anlamı taşır.' },
  { kat: 'Gereksiz sözcük', yanlis: 'Toplantıya yaklaşık elli kişi kadar katıldı.', dogru: 'Toplantıya yaklaşık elli kişi katıldı.', neden: '“Yaklaşık” ile “kadar” aynı işi görür; biri yeter.' },
  { kat: 'Gereksiz sözcük', yanlis: 'Tüm herkes bu karara katıldı.', dogru: 'Herkes bu karara katıldı.', neden: '“Herkes” zaten bütün kişileri kapsar.' },
  { kat: 'Gereksiz sözcük', yanlis: 'Gecikmenin sebebi trafiğin yoğun olmasından dolayıdır.', dogru: 'Gecikmenin sebebi trafiğin yoğun olmasıdır.', neden: '“Sebebi” dedikten sonra “-den dolayı” sebebi ikinci kez söyler.' },
  { kat: 'Gereksiz sözcük', yanlis: 'Hâlâ daha cevap vermediler.', dogru: 'Hâlâ cevap vermediler.', neden: '“Hâlâ” tek başına yeter; “daha” fazladan.' },
  { kat: 'Gereksiz sözcük', yanlis: 'Yüzde yüz kesinlikle eminim.', dogru: 'Kesinlikle eminim.', neden: 'Kesinlik üç kez söylenmiş; bir kez yeter ve daha güçlü durur.' },
  { kat: 'Sayı ve çokluk uyumu', yanlis: 'Her çalışanlar bu eğitimi aldı.', dogru: 'Her çalışan bu eğitimi aldı.', neden: '“Her” tekil adla kullanılır.' },
  { kat: 'Sayı ve çokluk uyumu', yanlis: 'Birçok insanlar bunu bilmiyor.', dogru: 'Birçok insan bunu bilmiyor.', neden: '“Birçok” çokluk anlamı taşır; adı ayrıca çoğul yapmaya gerek yok.' },
  { kat: 'Sayı ve çokluk uyumu', yanlis: 'Üç müşteriler bugün aradı.', dogru: 'Üç müşteri bugün aradı.', neden: 'Sayı sıfatından sonra ad tekil kalır.' },
  { kat: 'Bağlaç hatası', yanlis: 'Ne aradı ne de mesaj atmadı.', dogru: 'Ne aradı ne mesaj attı.', neden: '“Ne… ne…” bağlacı olumsuzluğu kendisi verir; yüklem olumlu olmalı.' },
  { kat: 'Bağlaç hatası', yanlis: 'Hem zamanında teslim ettik, hem de kaliteli değildi.', dogru: 'Zamanında teslim ettik ama kaliteli değildi.', neden: '“Hem… hem de” aynı yönde iki şeyi birleştirir; zıtlık için “ama, fakat” kullanılır.' },
  { kat: 'Anlam belirsizliği', yanlis: 'Dün eski müdürün arabasını gördüm.', dogru: 'Dün müdürün eski arabasını gördüm. / Dün eski müdürümüzün arabasını gördüm.', neden: '“Eski” müdürü mü arabayı mı niteliyor belli değil; sözcüğü nitelediği şeyin yanına koy.' },
  { kat: 'Anlam belirsizliği', yanlis: 'Ahmet Bey’e dosyayı o gönderecek.', dogru: 'Dosyayı Ahmet Bey’e Selin gönderecek.', neden: '“O” kimi gösteriyor belli değil; konuşmada zamir yerine adı söylemek daha nettir.' },
  { kat: 'Yanlış yerde sözcük', yanlis: 'Sadece ben raporu okudum, sunumu değil.', dogru: 'Ben sadece raporu okudum, sunumu değil.', neden: '“Sadece” vurgulanan sözcüğün hemen önüne gelir.' },
  { kat: 'Yanlış anlamda sözcük', yanlis: 'Tabi ki geleceğim.', dogru: 'Tabii ki geleceğim.', neden: '“Tabii” elbette demektir; “tabi” ise bağlı, bağımlı demek (kurallara tabi).' },
  { kat: 'Yanlış anlamda sözcük', yanlis: 'Hala bekliyoruz.', dogru: 'Hâlâ bekliyoruz.', neden: '“Hâlâ” henüz, şimdiye kadar demektir; “hala” babanın kız kardeşi.' },
  { kat: 'Özne-yüklem uyumu', yanlis: 'Biz ve ekip toplantıya katılacaklar.', dogru: 'Ekiple birlikte toplantıya katılacağız.', neden: 'Öznede “biz” varsa yüklem birinci çoğul kişiyle çekimlenir.' },
  { kat: 'Tamlama hatası', yanlis: 'Şirket ve çalışanların hakları korunmalı.', dogru: 'Şirketin ve çalışanların hakları korunmalı.', neden: 'Ortak tamlanan olduğunda iki tamlayan da ek almalı.' },
  { kat: 'Mantık hatası', yanlis: 'Kesinlikle belki gelirim.', dogru: 'Belki gelirim. / Kesinlikle gelirim.', neden: 'Kesinlik ile olasılık aynı cümlede çelişir.' },
  { kat: 'Mantık hatası', yanlis: 'Fiyatlar düştükçe satışlar azaldı, çünkü herkes ucuz ürün istiyor.', dogru: 'Fiyatlar düşmesine rağmen satışlar azaldı.', neden: 'Gerekçe sonuçla çelişiyor; ucuzlık talebi artırırdı.' },
];

// Söyleyişte sık karışan biçimler — doğru biçim TDK Yazım Kılavuzu’na göredir.
export const SOYLEYIS = [
  ['yalnız', 'yanlız'], ['yanlış', 'yalnış'], ['herkes', 'herkez'], ['eşofman', 'eşortman'], ['sandviç', 'sandoviç'], ['orijinal', 'orjinal'],
  ['şoför', 'şöför'], ['kolektif', 'kollektif'], ['entelektüel', 'entellektüel'], ['makine', 'makina'], ['tespit', 'tesbit'], ['hastane', 'hastahane'],
  ['antrenör', 'antröner'], ['egzoz', 'egzos'], ['psikoloji', 'pisikoloji'], ['aşçı', 'aşcı'], ['meyve', 'meyva'], ['tıraş', 'traş'],
  ['kuaför', 'kuvaför'], ['kibrit', 'kirbit'], ['mütevazı', 'mütevazi'], ['çikolata', 'çukulata'], ['sürpriz', 'süpriz'], ['laboratuvar', 'labaratuar'],
  ['ambulans', 'ambülans'],
];

// İfade bankası — konuşmada işe yarayan kalıplar. reg: g (günlük), r (resmî/iş), n (her yerde)
export const IFADE = [
  { id: 'baslama', t: 'Söze başlamak', items: [['Kısaca söyleyeyim: …', 'n'], ['Bugün size tek bir konuyu anlatmak istiyorum: …', 'r'], ['Önce sonucu söyleyeyim, sonra nedenini.', 'n'], ['Lafı dolandırmadan söyleyeyim: …', 'g'], ['Sözlerime bir soruyla başlamak istiyorum.', 'r']] },
  { id: 'gorus', t: 'Görüş bildirmek', items: [['Benim görüşüm şu: …', 'n'], ['Kanaatimce …', 'r'], ['Açık konuşmak gerekirse …', 'n'], ['Bu konuda net bir görüşüm var: …', 'n'], ['Bana kalırsa …', 'g']] },
  { id: 'gerekce', t: 'Gerekçe sunmak', items: [['Bunun iki nedeni var: birincisi …, ikincisi …', 'n'], ['Çünkü …', 'n'], ['Bunu söylememin sebebi şu: …', 'n'], ['Rakamlar da bunu gösteriyor: …', 'r'], ['Şu açıdan bakınca …', 'n']] },
  { id: 'ornek', t: 'Örnek vermek', items: [['Somut bir örnek vereyim: …', 'n'], ['Geçen ay yaşadığımız bir olay bunu iyi anlatıyor.', 'n'], ['Şöyle düşünün: …', 'n'], ['Rakamla söylersem …', 'r'], ['Sizin işinizden bir örnekle anlatayım.', 'r']] },
  { id: 'ekleme', t: 'Ekleme yapmak', items: [['Bunun yanında …', 'n'], ['Üstelik …', 'n'], ['Daha da önemlisi …', 'n'], ['Buna ek olarak …', 'r'], ['Bir de şu var: …', 'g']] },
  { id: 'zitlik', t: 'Zıtlık ve karşılaştırma', items: [['Öte yandan …', 'n'], ['Buna karşın …', 'r'], ['Ne var ki …', 'r'], ['İlk bakışta … gibi görünse de aslında …', 'n'], ['İki seçeneği yan yana koyalım: …', 'n']] },
  { id: 'sonuc', t: 'Sonuç bağlamak', items: [['Bu yüzden …', 'n'], ['Dolayısıyla …', 'r'], ['Sonuç olarak …', 'n'], ['Bütün bunlar bizi şu noktaya getiriyor: …', 'r'], ['Kısacası …', 'n']] },
  { id: 'itiraz', t: 'Nazikçe itiraz etmek', items: [['Haklı bir noktaya değindiniz; ben biraz farklı düşünüyorum.', 'n'], ['Bu konuda size katılmıyorum, çünkü …', 'n'], ['Şu kısmına katılıyorum; şu kısmında farklı düşünüyorum: …', 'n'], ['Başka bir açıdan bakmayı önerebilir miyim?', 'r'], ['Bunu bir de şöyle düşünelim: …', 'n']] },
  { id: 'soz', t: 'Söz almak, araya girmek', items: [['Bir şey eklemek istiyorum.', 'n'], ['Kısa bir not düşeyim: …', 'n'], ['Sözünüzü kesmek istemem ama …', 'r'], ['Tam bu noktada bir şey sormak istiyorum.', 'n']] },
  { id: 'zaman', t: 'Düşünmek için zaman kazanmak (dolgu yerine)', items: [['Güzel bir soru, bir saniye düşüneyim.', 'n'], ['Bunu iki açıdan cevaplayayım.', 'n'], ['Önce soruyu doğru anladığımdan emin olayım: …', 'r'], ['Cevap vermeden önce şunu netleştireyim: …', 'r']] },
  { id: 'soru', t: 'Soruya cevap vermek', items: [['Kısa cevap: evet. Uzun cevap: …', 'n'], ['Bu konuda kesin bilgim yok; öğrenip size döneceğim.', 'n'], ['Sorunuzun iki kısmı var; önce birincisi: …', 'r'], ['Haklı bir soru. Şöyle cevaplayayım: …', 'n']] },
  { id: 'kapanis', t: 'Kapanış ve istek', items: [['Özetle: …', 'n'], ['Sizden istediğim tek şey: …', 'n'], ['Bir sonraki adım olarak …', 'r'], ['Kararınızı cuma gününe kadar alabilirsek …', 'r'], ['Dinlediğiniz için teşekkür ederim; sorularınızı alayım.', 'r']] },
];
