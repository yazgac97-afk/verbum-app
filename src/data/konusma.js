// v1.0 — Speaking curriculum: task bank, categories and persuasion frameworks (original teaching content).
// Frameworks are widely taught public-speaking structures; descriptions are Verbum's own wording.

export const CATS = [
  { id: 'is', t: 'İş hayatı', d: 'Sunum, toplantı, müşteri, pazarlık' },
  { id: 'ikna', t: 'Fikir savunma', d: 'Bir görüşü gerekçesiyle savun' },
  { id: 'anlat', t: 'Açıkla, basitleştir', d: 'Karmaşık bir şeyi herkesin anlayacağı dille anlat' },
  { id: 'itiraz', t: 'İtiraz ve zor anlar', d: 'Hayır demek, kötü haber, eleştiriye cevap' },
  { id: 'hikaye', t: 'Hikâye anlat', d: 'Bir deneyimi akıcı ve merak uyandırarak anlat' },
  { id: 'sosyal', t: 'Sosyal', d: 'Tanışma, sohbet açma, teşekkür, kutlama' },
  { id: 'dogaclama', t: 'Doğaçlama', d: 'Hazırlıksız, hızlı düşün ve konuş' },
];

// sure: önerilen süre (sn) · cerceve: önerilen yapı (FRAMEWORKS id) · ipucu: tek cümlelik yönlendirme
export const TASKS = [
  // İş hayatı
  { id: 'komite', cat: 'is', t: 'Yatırım komitesine yeni bir strateji öner', brief: 'Stratejinin ne olduğunu, neden şimdi yapılması gerektiğini, riskini ve beklenen getirisini anlat.', sure: 120, cerceve: 'pcf', ipucu: 'İlk cümlede ne istediğini söyle: “Bugün sizden şu kararı istiyorum…”' },
  { id: 'asansor', cat: 'is', t: 'Şirketini 45 saniyede anlat (asansör konuşması)', brief: 'Ne yaptığınızı, kimin hangi sorununu çözdüğünüzü ve sizi farklı kılan tek şeyi söyle.', sure: 45, cerceve: 'pcf', ipucu: 'Sektör jargonunu bırak; karşındaki ilk kez duyuyormuş gibi anlat.' },
  { id: 'tanit', cat: 'is', t: 'Bir toplantıda kendini 30 saniyede tanıt', brief: 'Kim olduğunu, ne iş yaptığını ve bu masada neden bulunduğunu söyle.', sure: 30, cerceve: 'gsg', ipucu: 'Unvan sıralamak yerine ne değer kattığını söyle.' },
  { id: 'toplanti-ac', cat: 'is', t: 'Bir toplantıyı aç ve gündemi ver', brief: 'Toplantının amacını, süresini, gündem maddelerini ve sonunda ne kararı almak istediğinizi söyle.', sure: 60, cerceve: 'nnn', ipucu: '“Toplantının sonunda şu konuda karar vermiş olalım” cümlesiyle başla.' },
  { id: 'urun', cat: 'is', t: 'Bir müşteriye yeni bir ürünü anlat', brief: 'Ürünün müşterinin hangi ihtiyacını karşıladığını, nasıl çalıştığını ve bir sonraki adımı anlat.', sure: 90, cerceve: 'pcf', ipucu: 'Özellik değil fayda anlat: “şu özellik var” yerine “bu sayede siz…”.' },
  { id: 'fiyat', cat: 'is', t: 'Fiyat artışı isteyen tedarikçiyle pazarlık et', brief: 'İlişkiyi koruyarak artışı sınırla; karşılığında ne isteyebileceğini söyle.', sure: 90, cerceve: 'itiraz', ipucu: 'Önce karşı tarafın gerekçesini özetle, sonra kendi sınırını net bir sayıyla söyle.' },
  { id: 'rapor', cat: 'is', t: 'Yönetime üç aylık sonuçları özetle', brief: 'En önemli üç sonucu, bir sorunu ve bir sonraki çeyrek için önerini söyle.', sure: 90, cerceve: 'nnn', ipucu: 'Önce sonucu ver, detayı sonra: “Kısaca: hedefin üstündeyiz, bir riskimiz var.”' },
  { id: 'gorev-ver', cat: 'is', t: 'Bir ekip arkadaşına yeni bir görev ver', brief: 'Görevin ne olduğunu, neden önemli olduğunu, teslim tarihini ve başarının ölçüsünü söyle.', sure: 60, cerceve: 'gsg', ipucu: 'Sonunda karşındakine anladığını kendi cümleleriyle söyletecek bir soru sor.' },
  { id: 'yatirimci', cat: 'is', t: 'Bir yatırımcıdan fon iste', brief: 'Fırsatı, neden sizin ekibin yapabileceğini, ne kadar para istediğini ve ne için kullanacağını söyle.', sure: 120, cerceve: 'monroe', ipucu: 'Rakamı net söyle ve ardından sus; açıklamaya boğma.' },
  // Fikir savunma
  { id: 'uzaktan', cat: 'ikna', t: 'Uzaktan çalışmanın (ya da ofisin) daha verimli olduğunu savun', brief: 'Bir taraf seç, iki gerekçe ve bir örnekle savun.', sure: 90, cerceve: 'prep', ipucu: 'Karşı tarafın en güçlü argümanını sen söyle ve cevapla.' },
  { id: 'kitap', cat: 'ikna', t: 'Herkesin okuması gereken bir kitabı öner', brief: 'Kitabı, sana ne kazandırdığını ve karşındakine ne kazandıracağını anlat.', sure: 60, cerceve: 'prep', ipucu: 'Kitaptan tek bir çarpıcı fikri örnek olarak ver.' },
  { id: 'karar', cat: 'ikna', t: 'İki seçeneği karşılaştır ve birini öner', brief: 'Örneğin kiralamak mı satın almak mı; iki seçeneği adil anlat, sonra tercihini gerekçesiyle söyle.', sure: 90, cerceve: 'prep', ipucu: 'Karşılaştırmayı iki ölçütle sınırla: maliyet ve risk gibi.' },
  { id: 'aliskanlik', cat: 'ikna', t: 'Bir arkadaşını yeni bir alışkanlık edinmeye ikna et', brief: 'Örneğin düzenli spor ya da okuma; neden, nasıl başlayacağı ve ilk adımı söyle.', sure: 60, cerceve: 'monroe', ipucu: 'Küçük ve somut bir ilk adım öner: “Yarın sabah sadece 10 dakika…”' },
  { id: 'degisiklik', cat: 'ikna', t: 'Şirkette bir süreci değiştirmeyi öner', brief: 'Bugünkü sorunu, önerdiğin değişikliği ve kazancı anlat; itirazlara bir cümleyle değin.', sure: 90, cerceve: 'pcf', ipucu: 'Sorunu bir örnek olayla anlat; soyut “verimsizlik” kelimesi yetmez.' },
  // Açıkla, basitleştir
  { id: 'enflasyon', cat: 'anlat', t: 'Enflasyonu 12 yaşındaki birine anlat', brief: 'Ne olduğunu, neden olduğunu ve günlük hayata etkisini basit bir örnekle anlat.', sure: 60, cerceve: 'gsg', ipucu: 'Bir benzetme kullan: harçlık, market sepeti gibi.' },
  { id: 'vadeli', cat: 'anlat', t: 'Vadeli işlem sözleşmesini finansçı olmayan birine anlat', brief: 'Ne olduğunu, neden kullanıldığını ve riskini gündelik bir örnekle anlat.', sure: 90, cerceve: 'gsg', ipucu: 'Terimi söylemeden önce örneği ver; terimi sonra adlandır.' },
  { id: 'kaldirac', cat: 'anlat', t: 'Kaldıracı bir örnekle anlat', brief: 'Kaldıracın kazancı da kaybı da nasıl büyüttüğünü sayılarla göster.', sure: 60, cerceve: 'gsg', ipucu: 'Tek bir sayısal örnek seç ve onu sonuna kadar götür.' },
  { id: 'isim', cat: 'anlat', t: 'Yaptığın işi annene anlatır gibi anlat', brief: 'Her gün ne yaptığını, neden önemli olduğunu ve zor kısmını anlat.', sure: 60, cerceve: 'gsg', ipucu: 'Bir günlük akışı sırayla anlat: sabah… öğlen… akşam…' },
  { id: 'kavram', cat: 'anlat', t: 'Son öğrendiğin bir kavramı anlat', brief: 'Kavramı tanımla, bir örnek ver ve neden işine yaradığını söyle.', sure: 60, cerceve: 'prep', ipucu: 'Tanımı tek cümlede ver; sonra örnek.' },
  // İtiraz ve zor anlar
  { id: 'riskli', cat: 'itiraz', t: '“Bu çok riskli” itirazını karşıla', brief: 'Karşındakinin kaygısını kabul et, riski ölç, nasıl yöneteceğini söyle ve teyit iste.', sure: 60, cerceve: 'itiraz', ipucu: 'Önce “Haklı bir soru” de; savunmaya geçme.' },
  { id: 'pahali', cat: 'itiraz', t: '“Çok pahalı” diyen müşteriye cevap ver', brief: 'Fiyatı savunmadan önce değeri anlat; gerekirse seçenek sun.', sure: 60, cerceve: 'itiraz', ipucu: 'Fiyatı neye göre pahalı bulduğunu sor; cevaba göre konuş.' },
  { id: 'kotuhaber', cat: 'itiraz', t: 'Bir müşteriye kötü bir haber ver', brief: 'Haberi dolandırmadan söyle, nedenini açıkla, ne yapacağınızı ve ne zaman döneceğinizi söyle.', sure: 60, cerceve: 'nnn', ipucu: 'Haberi ilk iki cümlede ver; uzun girişi karşı taraf kötü bir şeyin geldiğini hissedip kaygılanarak dinler.' },
  { id: 'hayir', cat: 'itiraz', t: 'Bir öneriyi reddet ama ilişkiyi koru', brief: 'Teşekkür et, net bir “hayır” söyle, kısa gerekçeni ver ve mümkünse bir alternatif sun.', sure: 45, cerceve: 'itiraz', ipucu: '“Şu an için hayır” belirsiz kalır; kararını net söyle.' },
  { id: 'hata', cat: 'itiraz', t: 'Yaptığın bir hatayı kabul et ve çözüm öner', brief: 'Hatayı sahiplen, etkisini söyle, düzeltmek için ne yaptığını ve tekrarlanmaması için ne yapacağını anlat.', sure: 60, cerceve: 'nnn', ipucu: '“Ama” ile başlayan mazeret cümlesi kurma.' },
  { id: 'elestiri', cat: 'itiraz', t: 'Haksız bulduğun bir eleştiriye sakin cevap ver', brief: 'Eleştirideki haklı kısmı kabul et, katılmadığın kısmı kanıtla anlat.', sure: 60, cerceve: 'itiraz', ipucu: 'Ses yükseltmeden, “Şu noktada haklısınız; şurada farklı düşünüyorum, çünkü…”' },
  { id: 'ucret', cat: 'itiraz', t: 'Ücret artışı iste', brief: 'Katkını somut sonuçlarla anlat, istediğin rakamı söyle ve gerekçelendir.', sure: 90, cerceve: 'prep', ipucu: 'Rakamı söyledikten sonra sus ve cevabı bekle.' },
  // Hikâye
  { id: 'donum', cat: 'hikaye', t: 'Hayatında bir dönüm noktasını anlat', brief: 'Öncesi, olay, sonrası: ne değişti ve ne öğrendin?', sure: 90, cerceve: 'star', ipucu: 'Bir sahneyle başla: “2019’un bir kış sabahı…”' },
  { id: 'basari', cat: 'hikaye', t: 'Gurur duyduğun bir başarını anlat', brief: 'Durum, görevin, yaptığın ve sonuç — sayılarla.', sure: 90, cerceve: 'star', ipucu: 'Sonucu bir rakamla ver.' },
  { id: 'zor', cat: 'hikaye', t: 'Zor bir müşteriyle yaşadığın bir olayı anlat', brief: 'Ne oldu, nasıl çözdün, ne öğrendin?', sure: 90, cerceve: 'star', ipucu: 'Diyalogdan bir cümleyi aynen aktar; hikâye canlanır.' },
  { id: 'seyahat', cat: 'hikaye', t: 'Unutamadığın bir seyahati anlat', brief: 'Bir anı merkeze al; gördüğün, duyduğun ve hissettiğin ayrıntılarla anlat.', sure: 60, cerceve: 'gsg', ipucu: 'Beş duyudan en az ikisini kullan.' },
  // Sosyal
  { id: 'tanisma', cat: 'sosyal', t: 'Bir davette tanımadığın biriyle sohbet aç', brief: 'Ortamdan bir gözlemle başla, bir soru sor, kendinden kısaca bahset.', sure: 45, cerceve: 'gsg', ipucu: 'Evet/hayır ile cevaplanmayan bir soru sor.' },
  { id: 'kadeh', cat: 'sosyal', t: 'Bir arkadaşın için kısa bir kutlama konuşması yap', brief: 'Onu anlatan bir anı, bir özelliği ve iyi dileğin.', sure: 60, cerceve: 'gsg', ipucu: 'Tek bir anı seç; liste yapma.' },
  { id: 'tesekkur', cat: 'sosyal', t: 'Ekibine bir proje sonunda teşekkür et', brief: 'Kime, neden teşekkür ettiğini somut katkılarla söyle.', sure: 45, cerceve: 'gsg', ipucu: '“Herkese teşekkürler” yerine iki kişinin somut katkısını say.' },
  { id: 'ozur', cat: 'sosyal', t: 'Geç kaldığın bir buluşma için özür dile', brief: 'Kısa, samimi, mazeretsiz bir özür ve telafi önerisi.', sure: 30, cerceve: 'nnn', ipucu: 'Özür cümlesini “ama” ile bitirme.' },
  // Doğaçlama
  { id: 'kalem', cat: 'dogaclama', t: 'Masandaki bir nesneyi bana sat', brief: 'Bir nesne seç ve 60 saniyede satın almam için beni ikna et.', sure: 60, cerceve: 'monroe', ipucu: 'Önce benim bir ihtiyacımı bul, sonra nesneyi çözüm olarak sun.' },
  { id: 'sehir', cat: 'dogaclama', t: 'Yaşadığın şehri bir turiste anlat', brief: 'Üç yer, bir yemek, bir uyarı.', sure: 60, cerceve: 'gsg', ipucu: 'Üçlü kuralı: üç öneri akılda kalır.' },
  { id: 'gelecek', cat: 'dogaclama', t: 'On yıl sonra işin nasıl değişecek?', brief: 'Bir tahmin yap, iki gerekçe ver, nasıl hazırlandığını söyle.', sure: 60, cerceve: 'prep', ipucu: 'Tahminini ilk cümlede söyle.' },
  { id: 'tek-kelime', cat: 'dogaclama', t: '“Sabır” kelimesi üzerine konuş', brief: 'Kelimenin sana ne ifade ettiğini bir örnekle anlat.', sure: 60, cerceve: 'prep', ipucu: 'Bir tanım, bir anı, bir sonuç.' },
  { id: 'soru', cat: 'dogaclama', t: '“Neden seni seçelim?” sorusuna cevap ver', brief: 'Üç güçlü yanını birer kanıtla söyle.', sure: 60, cerceve: 'prep', ipucu: 'Her güçlü yanın arkasına tek cümlelik bir kanıt koy.' },
];

export const FRAMEWORKS = [
  { id: 'prep', t: 'PREP: Görüş · Gerekçe · Örnek · Görüş', k: 'Fikir savunmak, kısa cevap vermek',
    steps: [['Görüş', 'Ne düşündüğünü tek cümlede söyle.', 'Bence bu yıl stoklarımızı azaltmalıyız.'], ['Gerekçe', 'Neden böyle düşündüğünü söyle.', 'Çünkü talep üç aydır düşüyor ve depo maliyeti artıyor.'], ['Örnek', 'Gerekçeni somut bir örnek ya da sayıyla destekle.', 'Geçen çeyrek elimizde kalan mal bize depo kirası olarak geri döndü.'], ['Görüş (tekrar)', 'Görüşünü bir kez daha, daha güçlü söyle.', 'Bu yüzden stokları yüzde yirmi azaltmayı öneriyorum.']] },
  { id: 'pcf', t: 'Sorun · Çözüm · Fayda', k: 'Öneri sunmak, ürün anlatmak',
    steps: [['Sorun', 'Dinleyenin yaşadığı sorunu, ona tanıdık gelecek şekilde anlat.', 'Müşteri talepleri ortalama üç gün cevapsız kalıyor.'], ['Çözüm', 'Önerdiğin çözümü sade bir dille söyle.', 'Talepleri tek bir ekranda toplayan bir sistem kuralım.'], ['Fayda', 'Çözümün karşındakine ne kazandıracağını söyle; mümkünse ölç.', 'Cevap süresi bir güne iner, şikâyetler azalır.'], ['Sonraki adım', 'Ne istediğini net söyle.', 'Önümüzdeki ay bir ekipte deneyelim mi?']] },
  { id: 'nnn', t: 'Ne oldu? · Ne anlama geliyor? · Şimdi ne yapıyoruz?', k: 'Durum bildirmek, kötü haber, rapor',
    steps: [['Ne oldu?', 'Olguyu kısa ve dolandırmadan söyle.', 'Teslimat bir hafta gecikecek.'], ['Ne anlama geliyor?', 'Karşındaki için sonucu söyle.', 'Kampanya tarihini bir hafta ileri almamız gerekiyor.'], ['Şimdi ne yapıyoruz?', 'Aldığınız önlemi ve sonraki adımı söyle.', 'Ek bir tedarikçiyle konuştuk; cuma günü kesin tarihi bildireceğim.']] },
  { id: 'star', t: 'Durum · Görev · Eylem · Sonuç', k: 'Deneyim anlatmak, mülakat, hikâye',
    steps: [['Durum', 'Olayın geçtiği yeri ve zamanı kısaca çiz.', 'Geçen yıl en büyük müşterimiz sözleşmeyi bitirmek üzereydi.'], ['Görev', 'Senin sorumluluğun neydi?', 'Müşteriyi korumak bana verildi.'], ['Eylem', 'Senin yaptıklarını anlat (“biz” değil “ben”).', 'Üç hafta içinde her birimleriyle tek tek görüştüm ve şikâyetleri listeledim.'], ['Sonuç', 'Ölçülebilir bir sonuçla bitir.', 'Sözleşme iki yıl uzadı, ciro yüzde on beş arttı.']] },
  { id: 'monroe', t: 'Dikkat · İhtiyaç · Çözüm · Canlandırma · Eylem (Monroe dizisi)', k: 'Harekete geçirmek, satış, motivasyon',
    steps: [['Dikkat', 'Çarpıcı bir soru, sayı ya da kısa bir olayla başla.', 'Her ay gelirimizin yüzde beşini fark etmeden kaybediyoruz.'], ['İhtiyaç', 'Sorunun dinleyeni nasıl etkilediğini göster.', 'Bu, yılda iki kişinin maaşına denk.'], ['Çözüm', 'Önerini anlat.', 'Faturalamayı otomatiğe bağlarsak bu kayıp kapanır.'], ['Canlandırma', 'Çözüm uygulanınca hayatın nasıl olacağını canlandır.', 'Altı ay sonra ay sonu kapanışı üç günde değil bir günde biter.'], ['Eylem', 'Dinleyenden somut bir adım iste.', 'Bugün bütçeyi onaylarsanız ay başında başlarız.']] },
  { id: 'itiraz', t: 'İtiraz: Kabul et · Netleştir · Cevapla · Teyit et', k: 'İtiraz karşılamak, pazarlık, eleştiri',
    steps: [['Kabul et', 'Kaygıyı küçümsemeden kabul et.', 'Haklı bir soru; riski ben de ciddiye alıyorum.'], ['Netleştir', 'Asıl kaygıyı bir soruyla netleştir.', 'Sizi en çok kaygılandıran kur riski mi, yoksa vade mi?'], ['Cevapla', 'Kanıt ya da çözümle cevap ver.', 'Kur riskini vadeli işlemle sabitliyoruz; kayıp en fazla yüzde iki.'], ['Teyit et', 'Cevabın yeterli olup olmadığını sor.', 'Bu sizin kaygınızı karşılıyor mu?']] },
  { id: 'gsg', t: 'Giriş · Gelişme · Sonuç (üçlü kural)', k: 'Kısa konuşma, anlatma, tanıtma',
    steps: [['Giriş', 'Ne anlatacağını tek cümlede söyle.', 'Size işimi üç cümlede anlatayım.'], ['Gelişme', 'En fazla üç nokta; her biri tek fikir.', 'Birincisi… İkincisi… Üçüncüsü…'], ['Sonuç', 'Ana mesajı bir kez daha, akılda kalacak şekilde söyle.', 'Kısacası: riski ölçüp paraya çeviriyoruz.']] },
];

// Openers and closers — short patterns to start and end with intent.
export const OPENERS = [
  'Bugün sizden tek bir karar istiyorum: …', 'Kısaca söyleyeyim: …', 'Size bir soru sorarak başlamak istiyorum: …', 'Bir rakamla başlayayım: …',
  'Geçen hafta yaşadığım bir olayla başlamak istiyorum.', 'Üç dakikada üç şey anlatacağım.', 'Açık konuşacağım: …',
];
export const CLOSERS = [
  'Özetle: …', 'Bu yüzden önerim şu: …', 'Sizden istediğim tek şey: …', 'Bir sonraki adım olarak …', 'Sorularınızı almadan önce tek cümleyle: …', 'Kararı sizinle birlikte şimdi verebiliriz.',
];

// İtiraz antrenmanı — sık duyulan itirazlar (bağlam: iş ve finans görüşmeleri).
export const OBJECTIONS = [
  { id: 'risk', t: 'Bu çok riskli.', ctx: 'Bir yatırım stratejisi öneriyorsun.' },
  { id: 'pahali', t: 'Bu fiyat bize göre çok yüksek.', ctx: 'Bir hizmet teklifini sunuyorsun.' },
  { id: 'zaman', t: 'Şu an bunun zamanı değil.', ctx: 'Yeni bir projeye başlanmasını öneriyorsun.' },
  { id: 'rakip', t: 'Rakibiniz aynı işi daha ucuza yapıyor.', ctx: 'Müşteriyle fiyat görüşmesindesin.' },
  { id: 'denedik', t: 'Bunu daha önce denedik, olmadı.', ctx: 'Bir süreç değişikliği öneriyorsun.' },
  { id: 'karar', t: 'Karar verici ben değilim.', ctx: 'Bir orta kademe yöneticiyle görüşüyorsun.' },
  { id: 'dusun', t: 'Bir düşüneyim, size dönerim.', ctx: 'Teklifini anlattın, toplantı bitiyor.' },
  { id: 'gerek', t: 'Buna gerçekten ihtiyacımız var mı?', ctx: 'Yeni bir yazılım alımını öneriyorsun.' },
  { id: 'kanit', t: 'Bunun işe yarayacağını nereden biliyorsunuz?', ctx: 'Komiteye bir tahmin sunuyorsun.' },
  { id: 'karmasik', t: 'Bu çok karmaşık, ekibimiz bunu kullanamaz.', ctx: 'Yeni bir araç tanıtıyorsun.' },
  { id: 'mevcut', t: 'Şu anki düzenimizden memnunuz.', ctx: 'Müşteriye daha iyi bir çözüm öneriyorsun.' },
  { id: 'butce', t: 'Bu yıl bütçemiz yok.', ctx: 'Yıllık bir hizmet sözleşmesi öneriyorsun.' },
  { id: 'tecrube', t: 'Siz bu işte yenisiniz, neden size güvenelim?', ctx: 'Yeni kurulan şirketini tanıtıyorsun.' },
  { id: 'vade', t: 'Vade çok uzun, paramız bağlanır.', ctx: 'Uzun vadeli bir yatırım öneriyorsun.' },
  { id: 'indirim', t: 'Yüzde yirmi indirim yaparsanız imzalarız.', ctx: 'Pazarlığın son aşamasındasın.' },
];

// Kararlı cümle antrenmanı — çekingen ya da zayıf cümleler; hedef: aynı anlamı net ve güçlü söylemek.
export const WEAK_LINES = [
  { w: 'Sanırım bu proje belki işe yarayabilir.', h: 'Bu proje işe yarar, çünkü …' },
  { w: 'Yani şey, bence fiyatımız aslında biraz yüksek olabilir ama kalitemiz iyi.', h: 'Fiyatımız kalitemizin karşılığıdır: …' },
  { w: 'Eğer uygun görürseniz, belki bir toplantı ayarlayabiliriz diye düşündüm.', h: 'Salı sabah 10’da 30 dakikalık bir toplantı öneriyorum.' },
  { w: 'Açıkçası emin değilim ama rakamlar galiba iyi gidiyor.', h: 'Rakamlar hedefin yüzde … üstünde.' },
  { w: 'Çok çok önemli bir konu bu, gerçekten çok önemli.', h: 'Bu konu önemli, çünkü …' },
  { w: 'Biraz gecikme olabilir gibi görünüyor, kusura bakmayın.', h: 'Teslimat iki gün gecikecek; cuma günü elinizde olacak.' },
  { w: 'Bir şekilde bu sorunu çözmeye çalışacağız.', h: 'Bu sorunu şu üç adımla çözüyoruz: …' },
  { w: 'Aslında bu konuda pek uzman değilim ama bence şöyle yapabiliriz.', h: 'Önerim şu: …' },
  { w: 'Rahatsız ediyorum ama acaba bir dakikanız var mı?', h: 'İki dakikanızı alacağım; size … hakkında bir önerim var.' },
  { w: 'Analiz yaptık ve karar verdik ki değişiklik yapmamız gerekiyor.', h: 'İnceledik ve değiştirmeye karar verdik.' },
  { w: 'Herhalde müşteriler bu yeniliği sever diye tahmin ediyoruz.', h: 'Müşterilerin yüzde …’i bu özelliği istedi.' },
  { w: 'Fiyatı düşürmemiz mümkün değil sanırım, yani zor.', h: 'Bu fiyatın altına inmiyoruz; size başka bir seçenek sunabilirim.' },
  { w: 'Bunu yapmak istemiyorum aslında, pek uygun olmaz gibi.', h: 'Bunu yapmayacağım, çünkü …' },
  { w: 'Belki de bu hatayı ben yapmış olabilirim.', h: 'Bu hatayı ben yaptım; düzeltmek için şunu yapıyorum: …' },
  { w: 'Sizce de öyle değil mi, yani bence mantıklı gibi.', h: 'Bu mantıklı, çünkü …' },
  { w: 'Ekibimiz bu işi elinden geldiğince yapmaya çalışacak.', h: 'Ekibimiz bu işi 15 Mart’ta teslim edecek.' },
];

// ── Akıcılık egzersizleri ──
// Basitçe anlat (tabu): kavramı yasaklı kelimeleri kullanmadan anlat.
export const TABU = [
  { k: 'Enflasyon', yasak: ['fiyat', 'para', 'artış', 'pahalı'] },
  { k: 'Faiz', yasak: ['banka', 'kredi', 'yüzde', 'borç'] },
  { k: 'Hisse senedi', yasak: ['şirket', 'borsa', 'ortak', 'pay'] },
  { k: 'Sigorta', yasak: ['risk', 'kaza', 'poliçe', 'ödeme'] },
  { k: 'Döviz kuru', yasak: ['dolar', 'euro', 'para', 'değer'] },
  { k: 'Bütçe', yasak: ['gelir', 'gider', 'para', 'plan'] },
  { k: 'Vadeli işlem', yasak: ['gelecek', 'fiyat', 'sözleşme', 'tarih'] },
  { k: 'Çeşitlendirme', yasak: ['sepet', 'yumurta', 'risk', 'farklı'] },
  { k: 'Müzakere', yasak: ['pazarlık', 'anlaşma', 'taraf', 'teklif'] },
  { k: 'Güven', yasak: ['inanmak', 'dürüst', 'söz', 'şüphe'] },
  { k: 'Liderlik', yasak: ['ekip', 'yönetmek', 'lider', 'karar'] },
  { k: 'Verimlilik', yasak: ['zaman', 'hız', 'iş', 'sonuç'] },
  { k: 'Kaldıraç', yasak: ['borç', 'kat', 'risk', 'büyütmek'] },
  { k: 'Likidite', yasak: ['nakit', 'para', 'satmak', 'hızlı'] },
  { k: 'Empati', yasak: ['duygu', 'anlamak', 'karşı', 'yerine'] },
];
// Hızlı soru-cevap: 20 saniyede kısa ve net cevap.
export const QUICK_QS = [
  'Bugün en çok neye zaman ayırdın?', 'İşini tek cümleyle anlat.', 'Son okuduğun kitabı neden önerirsin ya da önermezsin?', 'Bir yöneticide en önemli özellik nedir?',
  'Paranı nereye yatırırdın, neden?', 'Bu hafta öğrendiğin bir şey ne?', 'En verimli olduğun saat hangisi, neden?', 'Hangi alışkanlığını değiştirmek isterdin?',
  'İyi bir toplantının tek kuralı ne olmalı?', 'Seni en çok ne motive eder?', 'Bir müşteriyi kaybetmemek için ilk ne yaparsın?', 'Başarısızlıktan ne öğrendin?',
  'İstanbul’da yaşamanın bir artısı ve bir eksisi?', 'Yapay zekâ işini nasıl değiştirecek?', 'Bir projeyi ne zaman bırakmak gerekir?', 'En iyi aldığın tavsiye neydi?',
  'Hangi konuda uzman olmak isterdin?', 'Risk almak mı güvende kalmak mı, neden?', 'Bir günlük tatilin olsa ne yapardın?', 'İyi bir dinleyici ne yapar?',
];
// Tekerlemeler (halk edebiyatı; anonim).
export const TEKERLEME = [
  'Şu köşe yaz köşesi, şu köşe kış köşesi, ortada su şişesi.',
  'Bir berber bir berbere gel beraber bir berber dükkânı açalım demiş.',
  'Kartal kalkar dal sarkar, dal sarkar kartal kalkar.',
  'Şemsi Paşa pasajında sesi büzüşesiceler.',
  'Bu yoğurdu sarımsaklasak da mı saklasak, sarımsaklamasak da mı saklasak?',
];
// Gölgeleme ve sesli okuma için kısa metinler (Verbum’un kendi metinleri).
export const SHADOW = [
  'Önerim şu: bu yıl yatırımları iki aşamada yapalım. İlk aşamada riski ölçer, ikinci aşamada hızlanırız.',
  'Rakamlar açık: müşteri sayımız arttı, ama müşteri başına gelir düştü. Bu yüzden önceliğimiz sadakat olmalı.',
  'Haklı bir soru. Riski iki önlemle sınırlıyoruz: pozisyon büyüklüğü ve zarar durdurma seviyesi.',
  'Kısaca söyleyeyim: proje takvimde, bütçenin altında ve kalite hedefinin üzerinde.',
  'Bu kararı bugün verirsek ay başında başlarız; ertelersek bir çeyrek kaybederiz.',
  'Size üç şey anlatacağım: neredeyiz, nereye gidiyoruz ve bunun için ne gerekiyor.',
  'Sözünüzü kesmek istemem ama bu noktada bir rakam vermem gerekiyor: maliyet yüzde on iki arttı.',
  'Teşekkür ederim. Sorunuzun iki kısmı var; önce zamanlamayı, sonra maliyeti cevaplayayım.',
];
export const READ_PASSAGES = [
  'Piyasalarda başarılı olmak için her zaman haklı olmak gerekmez. Önemli olan, haklı olduğunuzda ne kadar kazandığınız ve yanıldığınızda ne kadar kaybettiğinizdir. Bu yüzden iyi bir yatırımcı önce riskini belirler, sonra kazancını düşünür. Zarar durdurma seviyesi olmayan bir pozisyon, sonu belirsiz bir yolculuğa benzer.',
  'İyi bir konuşmacı dinleyenin zamanına saygı duyar. Ana fikrini ilk cümlede söyler, gerekçesini sade bir dille anlatır ve somut bir örnekle destekler. Konuşmanın sonunda da dinleyenden ne istediğini açıkça belirtir. Uzun girişler, gereksiz ayrıntılar ve dolgu kelimeleri dinleyenin dikkatini dağıtır.',
  'Bir toplantının değeri, sonunda alınan kararla ölçülür. Gündemi önceden paylaşmak, süreyi sınırlamak ve herkesin söz almasını sağlamak toplantıyı verimli kılar. Toplantı bittiğinde kimin neyi ne zamana kadar yapacağı belli değilse, aslında toplantı yapılmamış demektir.',
];
// Tek cümlede özetle.
export const SUMMARY_PROMPTS = [
  'Yaptığın işi', 'Bu haftaki en önemli gelişmeyi', 'Bir filmin konusunu', 'Son okuduğun kitabı', 'Şirketinin neden farklı olduğunu', 'Bir yatırım fikrini', 'Bugünkü planını', 'Bir müşterinin sorununu ve çözümünü',
];
