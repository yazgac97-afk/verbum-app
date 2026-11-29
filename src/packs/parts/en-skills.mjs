// English skills content (writing-first) — Verbum editorial. Literary quotations are public domain and cite their work.
export const pron = [
  { id: 'th', t: 'TH: /θ/ and /ð/', tt: 'th sesleri', body: 'Türkçede yoktur. Dil ucu ön dişlerin arasına hafifçe değer ve hava geçer: ötümsüz /θ/ *think, three*, ötümlü /ð/ *this, the, mother*. Sık görülen kaymalar: *think → tink/sink*, *this → dis/zis*. Anlam ayrımı: *thin / tin, three / tree, they / day*.', items: [['think', 'θɪŋk', 'düşünmek'], ['three', 'θriː', 'üç'], ['this', 'ðɪs', 'bu'], ['weather', 'ˈweð.ər', 'hava']], pairs: [['thin', 'tin'], ['three', 'tree'], ['they', 'day'], ['thank', 'sank']] },
  { id: 'w-v', t: 'W and V', tt: 'w ve v', body: 'Türkçedeki *v* iki dudak arasında da üretilebildiği için İngilizce /w/ ve /v/ karışır. **/w/**: dudaklar yuvarlanır, dişler değmez — *we, west, quick*. **/v/**: üst dişler alt dudağa değer — *very, vote*.', items: [['west', 'west', 'batı'], ['vest', 'vest', 'yelek'], ['wine', 'waɪn', 'şarap'], ['vine', 'vaɪn', 'asma']], pairs: [['west', 'vest'], ['wine', 'vine'], ['wet', 'vet']] },
  { id: 'vowels', t: 'Short and long vowels', tt: 'Kısa ve uzun ünlüler', body: 'İngilizcede ünlü uzunluğu ve niteliği anlam değiştirir: /ɪ/ *ship* – /iː/ *sheep*, /ʊ/ *full* – /uː/ *fool*, /æ/ *bad* – /e/ *bed* – /ʌ/ *bud*. Türkçedeki tek bir *i* ve *a* sesi bunları karşılamaz; minimal çiftlerle kulak eğitimi şarttır.', items: [['ship', 'ʃɪp', 'gemi'], ['sheep', 'ʃiːp', 'koyun'], ['bad', 'bæd', 'kötü'], ['bed', 'bed', 'yatak']], pairs: [['ship', 'sheep'], ['live', 'leave'], ['full', 'fool'], ['bad', 'bed'], ['cat', 'cut']] },
  { id: 'schwa', t: 'Schwa /ə/ and weak forms', tt: 'Zayıf ünlü ve zayıf biçimler', body: 'Vurgusuz heceler /ə/ olur: *about* /əˈbaʊt/, *banana* /bəˈnɑː.nə/. İşlev kelimeleri cümlede zayıflar: *to* /tə/, *for* /fə/, *and* /ən/, *can* /kən/. Her heceyi tam okumak (Türkçe gibi) aksanın en belirgin işaretidir; ritmi vurgulu hecelere göre kurun.', items: [['about', 'əˈbaʊt', 'hakkında'], ['photograph', 'ˈfəʊ.tə.ɡrɑːf', 'fotoğraf'], ['photographer', 'fəˈtɒɡ.rə.fər', 'fotoğrafçı']], pairs: [['I can go', 'I can\'t go']] },
  { id: 'stress', t: 'Word stress', tt: 'Kelime vurgusu', body: 'Vurgu yeri sabit değildir ve anlam değiştirebilir: isim *REcord* / fiil *reCORD*, *PREsent* / *preSENT*, *OBject* / *obJECT*. Ekler vurguyu kaydırır: *PHOtograph – phoTOgrapher – photoGRAphic*, *ECOnomy* değil *eCONomy*, *ecoNOMic*. Finans terimleri: *deRIVative, liQUIdity, VOLatile*.', items: [['economy', 'ɪˈkɒn.ə.mi', 'ekonomi'], ['economic', 'ˌiː.kəˈnɒm.ɪk', 'ekonomik'], ['derivative', 'dɪˈrɪv.ə.tɪv', 'türev'], ['volatile', 'ˈvɒl.ə.taɪl', 'oynak']], pairs: [['REcord', 'reCORD'], ['PREsent', 'preSENT']] },
  { id: 'clusters', t: 'Consonant clusters', tt: 'Ünsüz kümeleri', body: 'Türkçe kelime başında iki ünsüze izin vermediği için *school → ıskul, spring → sipring* gibi ünlü eklenir. İngilizcede küme doğrudan başlar: *street* /striːt/, *splash*, *sport*. Kelime sonu kümeleri de korunmalı: *asked* /ɑːskt/, *months* /mʌnθs/.', items: [['street', 'striːt', 'cadde'], ['school', 'skuːl', 'okul'], ['asked', 'ɑːskt', 'sordu'], ['strengths', 'streŋθs', 'güçlü yanlar']], pairs: [['sport', 'support']] },
];

export const dialogues = [
  { id: 'intro-call', lvl: 'B1', t: 'An introductory call', tt: 'Tanışma görüşmesi', lines: [['Anna', 'Hi, thanks for making the time. Shall we start with a quick round of introductions?', 'Merhaba, zaman ayırdığınız için teşekkürler. Kısa bir tanışmayla başlayalım mı?'], ['Mehmet', 'Sure. I run the execution desk; we focus on equities and derivatives.', 'Tabii. İşlem masasını yönetiyorum; hisse ve türevlere odaklanıyoruz.'], ['Anna', 'Great. What would you like to get out of this call?', 'Harika. Bu görüşmeden ne bekliyorsunuz?'], ['Mehmet', 'Mainly to understand your onboarding timeline and what documents you need from us.', 'Esas olarak hesap açılış takviminizi ve bizden hangi belgelere ihtiyacınız olduğunu anlamak.'], ['Anna', 'Makes sense. I\'ll send a checklist after the call, and we can take it from there.', 'Mantıklı. Görüşmeden sonra bir kontrol listesi gönderirim, oradan devam ederiz.']], qs: [{ q: 'Mehmet görüşmeden ne bekliyor?', o: ['Fiyat teklifi', 'Hesap açılış takvimi ve gerekli belgeler', 'Yeni bir ürün'], a: 'Hesap açılış takvimi ve gerekli belgeler' }, { q: '"take it from there" ne demek?', o: ['Oradan devam etmek', 'Bir şeyi almak', 'Toplantıyı bitirmek'], a: 'Oradan devam etmek' }] },
  { id: 'pushback', lvl: 'B2', t: 'Pushing back politely', tt: 'Kibarca itiraz etmek', lines: [['Client', 'We need the full report by tomorrow morning.', 'Raporun tamamına yarın sabaha kadar ihtiyacımız var.'], ['Analyst', 'I understand the urgency. Realistically, a full report by tomorrow would mean cutting corners on the data checks.', 'Aciliyeti anlıyorum. Gerçekçi olmak gerekirse, yarına tam rapor veri kontrollerinden ödün vermek demek olur.'], ['Client', 'What can you do, then?', 'O zaman ne yapabilirsiniz?'], ['Analyst', 'I can send you the key findings by 9 a.m. and the full report by Thursday. Would that work?', 'Ana bulguları sabah 9\'a kadar, tam raporu da perşembeye kadar gönderebilirim. Uygun olur mu?'], ['Client', 'That works, as long as the key numbers are final.', 'Ana rakamlar kesinleşmiş olduğu sürece olur.']], qs: [{ q: 'Analist nasıl bir çözüm öneriyor?', o: ['Reddediyor', 'Aşamalı teslim', 'Ücret artışı'], a: 'Aşamalı teslim' }, { q: '"cutting corners" ne demek?', o: ['Köşeleri kesmek', 'Özensiz kestirme yollara başvurmak', 'Maliyeti düşürmek'], a: 'Özensiz kestirme yollara başvurmak' }] },
  { id: 'negotiation', lvl: 'C1', t: 'Negotiating terms', tt: 'Şart müzakeresi', lines: [['Buyer', 'We\'re broadly comfortable with the pricing, but the minimum volume is a sticking point.', 'Fiyatlamadan genel olarak memnunuz ama asgari hacim takıldığımız nokta.'], ['Seller', 'I hear you. If we lowered the minimum, we\'d need a longer commitment to make the economics work.', 'Anlıyorum. Asgariyi düşürürsek, ekonomik olarak tutması için daha uzun bir taahhüde ihtiyacımız olur.'], ['Buyer', 'How long are we talking?', 'Ne kadar süreden bahsediyoruz?'], ['Seller', 'Twenty-four months instead of twelve, with a review after the first year.', 'On iki yerine yirmi dört ay, ilk yılın sonunda bir gözden geçirmeyle.'], ['Buyer', 'We could live with that, provided there\'s an exit clause if service levels slip.', 'Hizmet seviyeleri düşerse çıkış maddesi olması şartıyla buna razı olabiliriz.']], qs: [{ q: '"sticking point" nedir?', o: ['Anlaşılan nokta', 'Anlaşmazlık noktası', 'Son tarih'], a: 'Anlaşmazlık noktası' }, { q: 'Alıcı neyi şart koşuyor?', o: ['Daha düşük fiyat', 'Hizmet düşerse çıkış maddesi', 'Daha kısa süre'], a: 'Hizmet düşerse çıkış maddesi' }] },
  { id: 'smalltalk', lvl: 'B1', t: 'Small talk before a meeting', tt: 'Toplantı öncesi sohbet', lines: [['Tom', 'How was your flight?', 'Uçuşun nasıldı?'], ['Selin', 'Not bad, a bit delayed, but I managed to get some work done.', 'Fena değil, biraz rötarlıydı ama biraz iş halletmeyi başardım.'], ['Tom', 'Is this your first time in London?', "İlk kez mi Londra'dasın?"], ['Selin', 'No, I\'ve been a few times, but never in November. It\'s colder than I expected!', 'Hayır, birkaç kez geldim ama hiç kasımda değil. Beklediğimden soğuk!'], ['Tom', 'You get used to it. Coffee before we start?', 'Alışırsın. Başlamadan önce kahve?']], qs: [{ q: '"I\'ve been a few times" neden present perfect?', o: ['Zamanı belirtilmemiş deneyim', 'Dün olan olay', 'Gelecek plan'], a: 'Zamanı belirtilmemiş deneyim' }] },
];

export const sentences = [
  { s: 'Thank you for {your|article|a;an;the} feedback.', tr: 'Geri bildiriminiz için teşekkürler.', lvl: 'B1' },
  { s: 'I {sent|tense|have sent;send;was sent} the file yesterday.', tr: 'Dosyayı dün gönderdim.', lvl: 'B1' },
  { s: 'We {have worked|tense|work;worked;are working} together since 2020.', tr: "2020'den beri birlikte çalışıyoruz.", lvl: 'B1' },
  { s: 'The list of open issues {is|agree|are;were;be} getting longer.', tr: 'Açık konular listesi uzuyor.', lvl: 'B1' },
  { s: 'If the client {agrees|cond|will agree;agreed;agree}, we will sign on Monday.', tr: 'Müşteri kabul ederse pazartesi imzalarız.', lvl: 'B1' },
  { s: 'We need to {discuss|prep|discuss about;discuss on;talk} the budget.', tr: 'Bütçeyi görüşmemiz gerekiyor.', lvl: 'B1' },
  { s: 'Could you tell me where {the office is|order|is the office;the office;office is}?', tr: 'Ofisin nerede olduğunu söyler misiniz?', lvl: 'B1' },
  { s: 'Rates rose{; however,|punct|, however;, however,;however} demand held up.', tr: 'Faizler yükseldi; ancak talep dayandı.', lvl: 'B2' },
  { s: 'Our CEO, {who|relative|which;that;whom} joined in 2020, will speak first.', tr: "2020'de katılan CEO'muz önce konuşacak.", lvl: 'B2' },
  { s: 'If we {had hedged|cond|hedged;would hedge;have hedged}, we would not have lost money.', tr: 'Korunma yapsaydık para kaybetmezdik.', lvl: 'B2' },
  { s: 'The delay resulted {in|prep|from;to;with} a penalty.', tr: 'Gecikme bir cezayla sonuçlandı.', lvl: 'B2' },
  { s: 'She suggested {postponing|reported|us to postpone;to postpone;postpone} the launch.', tr: 'Lansmanı ertelemeyi önerdi.', lvl: 'B2' },
  { s: '{Should|cond|If;Would;Had} you have any questions, please let me know.', tr: 'Sorunuz olursa lütfen bildirin.', lvl: 'C1' },
  { s: 'Never {have we seen|inversion|we have seen;we saw;saw we} such volumes.', tr: 'Hiç böyle hacimler görmedik.', lvl: 'C1' },
  { s: 'The results {suggest|hedging|prove;guarantee;show definitely} that liquidity improved.', tr: 'Sonuçlar likiditenin iyileştiğine işaret ediyor.', lvl: 'C1' },
  { s: 'The plan worked, {albeit|connector|despite;although of;whereas} slowly.', tr: 'Plan işe yaradı, gerçi yavaş.', lvl: 'C1' },
];

export const translate = [
  { src: 'Ekte güncel teklifi bulabilirsiniz.', ref: ['Please find the updated proposal attached.', 'I have attached the updated proposal.', 'The updated proposal is attached.', 'Attached is the updated proposal.'], lvl: 'B1', note: 'Doğal e-posta kalıpları; "In attachment you can find" Türkçeden çeviri gibi durur.' },
  { src: 'Dönüşünüzü bekliyorum.', ref: ['I look forward to hearing from you.', 'I look forward to your reply.', 'Looking forward to hearing from you.'], lvl: 'B1', note: 'look forward to + -ing / isim ("to hear" ✗).' },
  { src: 'Beş yıldır bu sektördeyim.', ref: ['I have been in this industry for five years.', 'I have worked in this sector for five years.', "I've been in the industry for five years."], lvl: 'B1', note: 'Süren durum: present perfect + for.' },
  { src: 'Gecikme için özür dilerim; dosya yarın elinizde olacak.', ref: ['Apologies for the delay; you will have the file tomorrow.', 'I apologise for the delay. You will receive the file tomorrow.', 'Sorry for the delay — the file will be with you tomorrow.'], lvl: 'B2', note: 'Virgülle iki cümle bağlamayın (comma splice).' },
  { src: 'Bu konuyu yarınki toplantıda ele alalım.', ref: ["Let's address this at tomorrow's meeting.", "Let's discuss this in tomorrow's meeting.", "Let's take this up at tomorrow's meeting."], lvl: 'B2', note: 'discuss + doğrudan nesne.' },
  { src: 'Rakamları teyit eder misiniz?', ref: ['Could you confirm the figures?', 'Could you please confirm the numbers?', 'Would you mind confirming the figures?'], lvl: 'B1', note: 'Kibar istek.' },
  { src: 'Piyasa koşulları göz önüne alındığında ihracı ertelemeyi öneriyoruz.', ref: ['Given market conditions, we recommend postponing the issue.', 'In light of market conditions, we suggest delaying the issuance.', 'Given current market conditions, we recommend that the issue be postponed.'], lvl: 'C1', note: 'recommend + -ing / recommend that + (should) fiil.' },
  { src: 'Teklif yönetim kurulu onayına bağlıdır.', ref: ['The offer is subject to board approval.', 'The offer is contingent on board approval.', 'The offer is conditional on approval by the board.'], lvl: 'C1', note: 'subject to / contingent on / conditional on.' },
];

export const reading = [
  { id: 'r-b1', lvl: 'B1', t: 'A clear email', paras: [['Good emails answer three questions quickly: why am I reading this, what do you need from me, and by when?', 'İyi e-postalar üç soruyu hızla yanıtlar: bunu neden okuyorum, benden ne istiyorsunuz ve ne zamana kadar?'], ['Put the request in the first two lines. Background can follow, but most readers will not get that far.', 'İsteği ilk iki satıra koyun. Arka plan sonra gelebilir ama çoğu okur o kadar ilerlemez.'], ['Finally, make the subject line specific: "Signed NDA needed by Friday" is more useful than "Documents".', 'Son olarak konu satırını belirgin yapın: "Cumaya kadar imzalı NDA gerekli", "Belgeler"den daha yararlıdır.']], qs: [{ q: 'Metne göre istek nereye yazılmalı?', o: ['Sona', 'İlk iki satıra', 'Ek dosyaya'], a: 'İlk iki satıra' }, { q: 'İyi konu satırı örneği hangisi?', o: ['Documents', 'Signed NDA needed by Friday', 'Hello'], a: 'Signed NDA needed by Friday' }] },
  { id: 'r-b2', lvl: 'B2', t: 'Why plain English wins', paras: [['Many professionals believe that long words and complex sentences signal expertise. Readers, however, tend to judge such writing as less clear and, sometimes, less credible.', 'Pek çok profesyonel uzun kelimelerin ve karmaşık cümlelerin uzmanlık işareti olduğuna inanır. Ancak okurlar böyle yazıları daha az açık ve bazen daha az güvenilir bulma eğilimindedir.'], ['Plain English does not mean simplistic English. It means choosing the most precise word, cutting what adds nothing and putting the main point first.', 'Sade İngilizce basit İngilizce demek değildir. En kesin kelimeyi seçmek, hiçbir şey katmayanı atmak ve ana fikri başa koymak demektir.'], ['In regulated fields such as finance and law, clarity is also a matter of risk: an ambiguous sentence can become a dispute.', 'Finans ve hukuk gibi düzenlenmiş alanlarda açıklık aynı zamanda bir risk meselesidir: belirsiz bir cümle bir uyuşmazlığa dönüşebilir.']], qs: [{ q: 'Yazara göre sade İngilizce nedir?', o: ['Basit kelimelerle yazmak', 'Kesin, öz ve ana fikri başta olan yazı', 'Teknik terimlerden kaçınmak'], a: 'Kesin, öz ve ana fikri başta olan yazı' }, { q: 'Finansta açıklık neden önemli?', o: ['Moda olduğu için', 'Belirsizlik uyuşmazlık yaratabileceği için', 'Daha kısa olduğu için'], a: 'Belirsizlik uyuşmazlık yaratabileceği için' }] },
  { id: 'r-c1', lvl: 'C1', t: 'The executive summary', paras: [['An executive summary is not an introduction. It is the whole document in miniature, written for a reader who may read nothing else.', 'Yönetici özeti bir giriş değildir. Başka hiçbir şey okumayabilecek bir okur için yazılmış, belgenin minyatür hâlidir.'], ['It should state the conclusion, the key evidence and the decision required — in that order. Methodology belongs in the body, not the summary.', 'Sonucu, ana kanıtı ve gereken kararı — bu sırayla — belirtmelidir. Yöntem gövdeye aittir, özete değil.'], ['A useful test: if the board read only this page, could they make the decision? If not, rewrite it.', 'Yararlı bir test: yönetim kurulu yalnız bu sayfayı okusa karar verebilir mi? Veremiyorsa yeniden yazın.']], qs: [{ q: 'Özette hangi sıra öneriliyor?', o: ['Yöntem, kanıt, sonuç', 'Sonuç, ana kanıt, gereken karar', 'Giriş, arka plan, sonuç'], a: 'Sonuç, ana kanıt, gereken karar' }] },
];

export const idioms = [
  ['the bottom line', 'işin özü; net sonuç', 'alt çizgi', 'The bottom line is that we need more capital.', 'İşin özü, daha fazla sermayeye ihtiyacımız var.', 'business'],
  ['on the same page', 'aynı fikirde, aynı bilgide', 'aynı sayfada', 'Let\'s make sure we\'re on the same page before the call.', 'Görüşmeden önce aynı noktada olduğumuzdan emin olalım.', 'business'],
  ['ballpark figure', 'kabaca tahmin', 'beyzbol sahası rakamı', 'Can you give me a ballpark figure?', 'Kabaca bir rakam verebilir misin?', 'business'],
  ['move the goalposts', 'kuralları ortada değiştirmek', 'kale direklerini oynatmak', 'They keep moving the goalposts on the deal.', 'Anlaşmada sürekli kuralları değiştiriyorlar.', 'business'],
  ['a level playing field', 'eşit koşullar', 'düz oyun alanı', 'The new rules create a level playing field.', 'Yeni kurallar eşit koşullar yaratıyor.', 'business'],
  ['cut corners', 'özensizce kestirmeden gitmek', 'köşeleri kesmek', 'Don\'t cut corners on compliance.', 'Uyum konusunda kestirmeden gitme.', 'neutral'],
  ['the elephant in the room', 'herkesin bildiği ama konuşulmayan sorun', 'odadaki fil', 'The elephant in the room is the funding gap.', 'Kimsenin konuşmadığı sorun, fonlama açığı.', 'neutral'],
  ['skin in the game', 'işin içinde kendi riski olmak', 'oyunda derisi olmak', 'Investors like founders with skin in the game.', 'Yatırımcılar kendi parasını riske atan kurucuları sever.', 'finance'],
  ['back to the drawing board', 'baştan başlamak', 'çizim masasına geri', 'The client rejected it, so it\'s back to the drawing board.', 'Müşteri reddetti, baştan başlıyoruz.', 'neutral'],
  ['touch and go', 'belirsiz, son ana kadar riskli', 'dokun ve git', 'It was touch and go, but the deal closed.', 'Son ana kadar belirsizdi ama anlaşma kapandı.', 'informal'],
  ['bite the bullet', 'zor bir şeyi göze almak', 'mermiyi ısırmak', 'We bit the bullet and closed the position at a loss.', 'Göze alıp pozisyonu zararla kapattık.', 'informal'],
  ['a blessing in disguise', 'görünüşte kötü ama sonunda iyi olan şey', 'kılık değiştirmiş nimet', 'Losing that client was a blessing in disguise.', 'O müşteriyi kaybetmek hayırlı oldu.', 'neutral'],
];

export const pro = [
  ['I am writing regarding…', '… ile ilgili yazıyorum', 'email', 'I am writing regarding the term sheet you sent on Monday.'],
  ['Please find attached…', 'Ekte … bulabilirsiniz', 'email', 'Please find attached the signed agreement.'],
  ['I look forward to hearing from you.', 'Dönüşünüzü bekliyorum.', 'email', 'I look forward to hearing from you.'],
  ['Kind regards / Best regards', 'Saygılarımla / Selamlar', 'email', 'Kind regards, Elif'],
  ['Just a gentle reminder that…', 'Nazik bir hatırlatma: …', 'email', 'Just a gentle reminder that the documents are due on Friday.'],
  ['To clarify, …', 'Netleştirmek gerekirse, …', 'clarify', 'To clarify, the fee applies only to new accounts.'],
  ['Could you elaborate on…?', '… konusunu açar mısınız?', 'clarify', 'Could you elaborate on the settlement process?'],
  ['Let\'s circle back to…', '… konusuna geri dönelim', 'meeting', 'Let\'s circle back to pricing at the end.'],
  ['I\'d like to build on that point.', 'O noktayı geliştirmek istiyorum.', 'meeting', 'I\'d like to build on Anna\'s point about liquidity.'],
  ['I see it slightly differently.', 'Ben biraz farklı görüyorum.', 'debate', 'I see it slightly differently: the risk is operational.'],
  ['With respect, I disagree.', 'Saygıyla, katılmıyorum.', 'debate', 'With respect, I disagree with that assessment.'],
  ['On balance, …', 'Her şey tartıldığında, …', 'argue', 'On balance, the benefits outweigh the costs.'],
  ['subject to', '… şartına bağlı', 'legal', 'The offer is subject to due diligence.'],
  ['term sheet', 'şartname (ön anlaşma özeti)', 'finance', 'We have agreed the term sheet in principle.'],
  ['due diligence', 'durum tespiti, ön inceleme', 'finance', 'Due diligence will take four weeks.'],
  ['notional', 'nominal (anapara) tutar', 'finance', 'The swap has a notional of 50 million euros.'],
  ['counterparty', 'karşı taraf', 'finance', 'Counterparty risk is limited by collateral.'],
  ['bid-ask spread', 'alış-satış makası', 'finance', 'The bid-ask spread widened after the announcement.'],
];

export const culture = [
  { id: 'shakespeare', t: 'William Shakespeare (1564–1616)', body: 'İngilizceye yüzlerce deyim ve kelime kazandırdığı kabul edilir. Kaynaklı alıntı: *« To be, or not to be, that is the question »* (Hamlet, III.1).' },
  { id: 'kjv', t: 'The King James Bible (1611)', body: 'İngilizce düzyazının ritmini yüzyıllarca etkiledi; bugün kullanılan pek çok kalıp ifade bu çeviriden gelir (ör. *the salt of the earth*, Matta 5:13).' },
  { id: 'johnson', t: 'Samuel Johnson (1709–1784)', body: '**A Dictionary of the English Language** (1755) İngilizcenin ilk büyük etkili sözlüklerinden biridir; tanımlarını edebî alıntılarla destekledi.' },
  { id: 'austen', t: 'Jane Austen (1775–1817)', body: 'İroni ve ölçülü üslubun ustası. Kaynaklı alıntı, *Pride and Prejudice* (1813) ilk cümlesi: *« It is a truth universally acknowledged, that a single man in possession of a good fortune, must be in want of a wife. »*' },
  { id: 'dickens', t: 'Charles Dickens (1812–1870)', body: 'Romanlarını tefrika olarak yayımladı. Kaynaklı alıntı, *A Tale of Two Cities* (1859) açılışı: *« It was the best of times, it was the worst of times »* — karşıtlığın (antitez) ünlü örneği.' },
  { id: 'lincoln', t: 'Abraham Lincoln — Gettysburg Address (1863)', body: 'İki dakikadan kısa süren ve İngilizce hitabetin en çok incelenen metinlerinden biri. Kaynaklı alıntı: *« government of the people, by the people, for the people »* — üçlü yapının (tricolon) klasik örneği.' },
  { id: 'strunk', t: 'The Elements of Style (1918)', body: 'William Strunk Jr.\'ın kısa yazım kılavuzu; en bilinen kuralı: *« Omit needless words. »* Sonraki genişletilmiş baskılar (E. B. White ile) telif kapsamındadır.' },
  { id: 'orwell', t: 'George Orwell — "Politics and the English Language" (1946)', body: 'Orwell bu denemede, yıpranmış metaforlardan, gereksiz uzun kelimelerden, edilgen yapının kötüye kullanılmasından ve jargondan kaçınmayı öğütleyen altı kural önerir; sonuncusu, kuralların saçma bir sonuç doğuracaksa çiğnenmesi gerektiğidir. (Verbum özeti.)' },
];

export const placement = [
  { lvl: 'A2', q: 'She ___ in London.', o: ['live', 'lives', 'living'], a: 'lives' },
  { lvl: 'A2', q: 'I ___ him yesterday.', o: ['saw', 'have seen', 'see'], a: 'saw' },
  { lvl: 'B1', q: 'Thank you for ___ advice.', o: ['your', 'an', 'a'], a: 'your' },
  { lvl: 'B1', q: 'We ___ here since 2019.', o: ['have worked', 'work', 'worked'], a: 'have worked' },
  { lvl: 'B1', q: 'If it ___ tomorrow, we will stay in.', o: ['rains', 'will rain', 'rained'], a: 'rains' },
  { lvl: 'B1', q: 'Could you tell me where ___?', o: ['the station is', 'is the station', 'the station'], a: 'the station is' },
  { lvl: 'B2', q: 'Hangisi doğru noktalama?', o: ['It failed, we tried again.', 'It failed; we tried again.'], a: 'It failed; we tried again.' },
  { lvl: 'B2', q: 'The delay resulted ___ extra costs.', o: ['in', 'from', 'to'], a: 'in' },
  { lvl: 'B2', q: 'She suggested ___ earlier.', o: ['leaving', 'us to leave', 'to leave'], a: 'leaving' },
  { lvl: 'B2', q: 'If we had known, we ___ earlier.', o: ['would have acted', 'would act', 'acted'], a: 'would have acted' },
  { lvl: 'C1', q: '___ you need help, call me.', o: ['Should', 'Would', 'Had'], a: 'Should' },
  { lvl: 'C1', q: 'Not only ___ late, but he also forgot the file.', o: ['he was', 'was he', 'he is'], a: 'was he' },
  { lvl: 'C1', q: '"albeit" yerine hangisi?', o: ['although', 'because', 'therefore'], a: 'although' },
  { lvl: 'C2', q: '"commensurate with" ne demek?', o: ['ile orantılı', 'ile çelişen', 'ile birlikte'], a: 'ile orantılı' },
  { lvl: 'C2', q: 'Hangisi en özlü?', o: ['We made a decision to proceed.', 'We decided to proceed.', 'A decision was made to proceed.'], a: 'We decided to proceed.' },
];

export const rhetoric = [
  { id: 'tricolon', t: 'The rule of three', body: 'Üçlü yapı İngilizce hitabetin temelidir: *government of the people, by the people, for the people* (Lincoln, 1863). İş sunumunda: *faster, cheaper, safer*.' },
  { id: 'antithesis', t: 'Antithesis', body: 'Karşıtlıkları dengeli kurmak: *It was the best of times, it was the worst of times* (Dickens, 1859). Örnek (Verbum): *« We don\'t sell speed; we sell certainty. »*' },
  { id: 'plain', t: 'Plain style', body: 'İngiliz-Amerikan profesyonel yazısı kısa cümle, etken yapı ve somut kelimeyi ödüllendirir. Önce sonuç, sonra kanıt: *"We recommend X because Y."* Türkçedeki uzun, yan cümleli giriş alışkanlığını kırın.' },
  { id: 'understatement', t: 'Understatement', body: 'Özellikle İngiliz İngilizcesinde güçlü yargı yumuşatılarak verilir: *"not ideal"* (kötü), *"slightly concerned"* (çok endişeli), *"with respect"* (katılmıyorum). Yazıda bunu okumayı ve bilinçli kullanmayı öğrenin.' },
];
