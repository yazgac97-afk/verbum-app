// Italian grammar curriculum for Turkish speakers — Verbum editorial.
export default [
  { id: 'art-def', lvl: 'A1', t: 'Articoli determinativi', tt: 'Belirli tanımlıklar', body: `İtalyancada belirli tanımlık ismin cinsine, sayısına ve **ilk sesine** göre değişir:
- Eril tekil: **il** (çoğu ünsüz: *il libro*), **lo** (s+ünsüz, z, gn, ps, x, y: *lo studente, lo zaino*), **l'** (ünlü: *l'amico*)
- Eril çoğul: **i** (*i libri*), **gli** (lo/l' alanların çoğulu: *gli studenti, gli amici*)
- Dişil: **la** / **l'** (*la casa, l'amica*), çoğul **le** (*le case, le amiche*)

Türkçede tanımlık yoktur; İtalyancada isim neredeyse her zaman tanımlıkla kullanılır. Verbum isimleri bu yüzden tanımlığıyla öğretir: *il pensiero, lo sviluppo, l'opportunità*.`, ex: [['il ragazzo → i ragazzi', 'oğlan → oğlanlar'], ['lo specchio → gli specchi', 'ayna → aynalar'], ["l'idea → le idee", 'fikir → fikirler']], q: [
    { q: '___ zaino (eril)', o: ['il', 'lo', "l'"], a: 'lo', w: 'z ile başlayan eril isim: lo.' },
    { q: '___ studenti (eril çoğul)', o: ['i', 'gli', 'le'], a: 'gli', w: 'lo studente → gli studenti.' },
    { q: '___ amiche (dişil çoğul)', o: ['le', 'gli', 'la'], a: 'le', w: 'Dişil çoğul her zaman le.' } ] },
  { id: 'art-indef', lvl: 'A1', t: 'Articoli indeterminativi', tt: 'Belirsiz tanımlıklar', body: `Eril: **un** (*un libro, un amico*), **uno** (lo alan durumlar: *uno studente, uno zaino*). Dişil: **una** (*una casa*), ünlüden önce **un'** (*un'amica* — kesme işaretiyle!). Eril *un amico*da kesme işareti **yoktur**; bu yaygın bir yazım hatasıdır.

Çoğul belirsizlik için *dei, degli, delle* (bazı) kullanılır: *dei libri, degli amici, delle idee*.`, ex: [['un caffè e una brioche', 'bir kahve ve bir brioş'], ["un'ora", 'bir saat'], ['uno sbaglio', 'bir hata']], q: [
    { q: '___ amica (dişil)', o: ['un', "un'", 'una'], a: "un'", w: 'Ünlüyle başlayan dişil: un\' (kesmeli).' },
    { q: '___ amico (eril)', o: ['un', "un'", 'uno'], a: 'un', w: 'Eril: kesme işareti yok.' },
    { q: '___ psicologo', o: ['un', 'uno', 'una'], a: 'uno', w: 'ps ile başlayan eril: uno.' } ] },
  { id: 'gender-plural', lvl: 'A1', t: 'Genere e plurale', tt: 'Cinsiyet ve çoğul', body: `Genel kalıp: **-o** eril (*il libro → i libri*), **-a** dişil (*la casa → le case*), **-e** iki cins de olabilir (*il fiore → i fiori, la notte → le notti*).

- Vurgulu son heceli ve kısaltma kelimeler değişmez: *la città → le città, il caffè → i caffè, la foto → le foto*
- **-co/-go**: çoğu *-chi/-ghi* (*il gioco → i giochi*), ama sondan üçüncü hecesi vurgulu olanlar *-ci/-gi* (*il medico → i medici*)
- **-ca/-ga** → *-che/-ghe* (*l'amica → le amiche*)
- Düzensiz: *l'uomo → gli uomini, il braccio → le braccia, l'uovo → le uova*.`, ex: [['la città → le città', 'şehir → şehirler'], ['il medico → i medici', 'doktor → doktorlar'], ["l'uovo → le uova", 'yumurta → yumurtalar']], q: [
    { q: 'il caffè → i ___', o: ['caffè', 'caffi', 'caffè-s'], a: 'caffè', w: 'Vurgulu son ünlülü kelimeler değişmez.' },
    { q: "l'amica → le ___", o: ['amice', 'amiche', 'amici'], a: 'amiche', w: '-ca → -che (sert k korunur).' },
    { q: "l'uomo → gli ___", o: ['uomi', 'uomini', 'uomo'], a: 'uomini', w: 'Düzensiz çoğul.' } ] },
  { id: 'adj', lvl: 'A2', t: "Accordo dell'aggettivo", tt: 'Sıfat uyumu', body: `Sıfat isme cins ve sayıca uyar ve genelde isimden **sonra** gelir: *una casa grande, dei ragazzi simpatici*. -o sıfatlar dört biçim alır (*rosso, rossa, rossi, rosse*), -e sıfatlar iki (*grande, grandi*).

*bello* ve *buono* isimden önce tanımlık gibi değişir: *un bel libro, un bello studente, un buon caffè, un buono studente*. Bazı sıfatlar yere göre anlam değiştirir: *un grande uomo* (büyük bir insan) / *un uomo grande* (iri bir adam).`, ex: [['le scarpe nere', 'siyah ayakkabılar'], ['un bel quadro', 'güzel bir tablo'], ['un grande scrittore', 'büyük bir yazar']], q: [
    { q: 'delle idee ___ (nuovo)', a: ['nuove'], w: 'Dişil çoğul: nuove.' },
    { q: 'un ___ ragazzo (bello)', o: ['bello', 'bel', 'bell\''], a: 'bel', w: 'bello isimden önce il gibi davranır: bel ragazzo.' } ] },
  { id: 'pron', lvl: 'A1', t: 'Pronomi personali', tt: 'Kişi zamirleri', body: `**io, tu, lui/lei, noi, voi, loro**. İtalyanca da Türkçe gibi **özneyi düşürür**: *Parlo italiano* (İtalyanca konuşuyorum) — fiil eki kişiyi gösterir. Zamir vurgu ya da karşıtlık için kullanılır: *Io lavoro, tu dormi.*

Saygı biçimi: **Lei** (büyük harfle yazılabilir) + **3. tekil** fiil: *Lei parla inglese?* (İngilizce konuşuyor musunuz?). Çoğul resmî için günümüzde çoğunlukla *voi*.`, ex: [['Come si chiama Lei?', 'Adınız nedir? (resmî)'], ['Noi andiamo, voi restate.', 'Biz gidiyoruz, siz kalıyorsunuz.']], q: [
    { q: 'Resmî "siz" için hangi fiil kişisi?', o: ['2. tekil', '3. tekil', '2. çoğul'], a: '3. tekil', w: 'Lei + 3. tekil: Lei è…, Lei parla…' },
    { q: '"Parliamo turco" — özne kim?', o: ['io', 'noi', 'loro'], a: 'noi', w: '-iamo eki noi\'yi gösterir; zamir düşmüştür.' } ] },
  { id: 'pron-obj', lvl: 'B1', t: 'Pronomi diretti e indiretti', tt: 'Nesne zamirleri', body: `Doğrudan: **mi, ti, lo, la, ci, vi, li, le** (beni, seni, onu…). Dolaylı (a + kişi): **mi, ti, gli** (ona — eril), **le** (ona — dişil; resmî *Le*), **ci, vi, gli** (onlara). Zamir çekimli fiilden önce, mastara ise bitişik gelir: *La vedo. Voglio vederla.*

Türkçeden farklılık: *telefonare a qualcuno* → *gli telefono* (ona telefon ediyorum) ama *aiutare qualcuno* → *lo aiuto* (doğrudan). Passato prossimo'da doğrudan nesne zamiri ortaçla uyuşur: *Le lettere? Le ho scritte.*`, ex: [['Conosci Luca? Sì, lo conosco.', "Luca'yı tanıyor musun? Evet, tanırım."], ['Scrivo a Maria. → Le scrivo.', "Maria'ya yazıyorum. → Ona yazıyorum."], ['Le chiavi? Le ho prese.', 'Anahtarlar mı? Aldım.']], q: [
    { q: 'Telefono a Paolo. → ___ telefono.', o: ['Lo', 'Gli', 'Le'], a: 'Gli', w: 'telefonare a + eril kişi → gli.' },
    { q: 'Aiuto mia madre. → ___ aiuto.', o: ['La', 'Le', 'Gli'], a: 'La', w: 'aiutare doğrudan nesne alır → la (ünlü önünde l\').' },
    { q: 'La pizza? ___ ho mangiata.', o: ['La', "L'", 'Le'], a: "L'", w: 'la + ho → l\'ho; ortaç uyumu: mangiata.' } ] },
  { id: 'pron-comb', lvl: 'B2', t: 'Pronomi combinati', tt: 'Birleşik zamirler', body: `Dolaylı + doğrudan zamir birleşir; dolaylı olan önce gelir ve **i → e** olur: *me lo, te la, ce li, ve le*. **gli/le + lo/la/li/le/ne → glielo, gliela, glieli, gliele, gliene** (tek kelime): *Il libro? Glielo do.* (Kitabı ona veriyorum.) Mastar ve emirde sona eklenir: *Devo dirglielo. Dammelo!*`, ex: [['Me lo spieghi?', 'Bunu bana açıklar mısın?'], ['Gliel\'ho detto ieri.', 'Ona dün söyledim.'], ['Puoi prestarmela?', 'Onu bana ödünç verebilir misin?']], q: [
    { q: 'Do il libro a Marco. → ___ do.', o: ['Gli lo', 'Glielo', 'Lo gli'], a: 'Glielo', w: 'gli + lo → glielo (tek kelime).' },
    { q: 'Mi dai la penna? → ___ dai?', o: ['Mi la', 'Me la', 'La mi'], a: 'Me la', w: 'mi + la → me la.' } ] },
  { id: 'ci-ne', lvl: 'B1', t: 'Ci e ne', tt: 'ci ve ne', body: `**ci** = "oraya/orada" ya da *a + şey*: *Vai a Roma? Sì, ci vado.* / *Ci penso io* (Ben hallederim; a quello). Ayrıca *c'è / ci sono* (var).

**ne** = "ondan, ondan biraz" — miktar ya da *di + şey*: *Quanti figli hai? Ne ho due.* / *Che ne pensi?* (Bu konuda ne düşünüyorsun?) / *Ne parliamo domani.*`, ex: [["C'è un problema.", 'Bir sorun var.'], ['Vuoi del caffè? Sì, ne voglio un po\'.', 'Kahve ister misin? Evet, biraz isterim.'], ['Ci sei stato? Sì, ci sono stato due volte.', 'Oraya gittin mi? Evet, iki kez gittim.']], q: [
    { q: 'Quanti libri hai letto? ___ ho letti tre.', o: ['Ci', 'Ne', 'Li'], a: 'Ne', w: 'Miktar → ne.' },
    { q: 'Pensi al viaggio? Sì, ___ penso spesso.', o: ['ci', 'ne', 'lo'], a: 'ci', w: 'pensare a + şey → ci.' } ] },
  { id: 'prep-art', lvl: 'A2', t: 'Preposizioni articolate', tt: 'Tanımlıklı edatlar', body: `**di, a, da, in, su** belirli tanımlıkla birleşir: *a + il = al, di + la = della, in + lo = nello, su + i = sui, da + gli = dagli*.
- Şehir: **a** (*a Roma*), ülke/bölge: **in** (*in Italia, in Toscana*)
- **da**: -den (*vengo da Milano*), birinin yanına (*vado dal medico*), -den beri (*studio italiano da due anni* — iki yıldır)
- *da* ile süre Türkçedeki "-dır"a karşılık gelir ve **presente** ile kullanılır.`, ex: [['Vado al mercato.', 'Pazara gidiyorum.'], ['Il libro è sul tavolo.', 'Kitap masanın üstünde.'], ['Abito a Istanbul da dieci anni.', "On yıldır İstanbul'da oturuyorum."]], q: [
    { q: 'Vado ___ medico. (da + il)', o: ['da il', 'dal', 'dallo'], a: 'dal', w: 'da + il = dal.' },
    { q: 'Le chiavi sono ___ borsa. (in + la)', o: ['nella', 'in la', 'sulla'], a: 'nella', w: 'in + la = nella.' },
    { q: 'Studio italiano ___ un anno.', o: ['per', 'da', 'fa'], a: 'da', w: '-den beri süren eylem: da + presente.' } ] },
  { id: 'presente', lvl: 'A1', t: 'Il presente', tt: 'Şimdiki/geniş zaman', body: `Üç çekim grubu: **-are** (parlo, parli, parla, parliamo, parlate, parlano), **-ere** (credo, credi, crede, crediamo, credete, credono), **-ire** (dormo, dormi, dorme…). Bazı -ire fiiller **-isc-** alır: *capisco, capisci, capisce, capiamo, capite, capiscono*.

Presente hem şimdiki hem geniş zamanı karşılar; süreçte olmak için *stare + gerundio*: *Sto leggendo* (Şu anda okuyorum). Yakın gelecekte de kullanılır: *Domani parto.*`, ex: [['Lavoro in banca.', 'Bankada çalışıyorum.'], ['Capisci?', 'Anlıyor musun?'], ['Sto mangiando.', 'Şu an yemek yiyorum.']], q: [
    { q: 'Noi ___ (parlare) italiano.', a: ['parliamo'], w: 'noi → -iamo.' },
    { q: 'Loro ___ (capire) tutto.', o: ['capono', 'capiscono', 'capiano'], a: 'capiscono', w: 'capire -isc- alır.' } ] },
  { id: 'passato-prossimo', lvl: 'A2', t: 'Il passato prossimo', tt: 'Bileşik geçmiş', body: `**avere/essere (presente) + participio passato**: *Ho mangiato. Sono andato/a.*

**essere** alanlar: hareket ve durum değişikliği fiilleri (andare, venire, partire, arrivare, uscire, entrare, tornare, nascere, morire, diventare, restare, rimanere, piacere…) ve **tüm dönüşlü fiiller** (*mi sono alzato*). Bu durumda ortaç özneye uyar: *Maria è partita. Siamo arrivati.*

Düzensiz ortaçlar: *fare → fatto, dire → detto, prendere → preso, mettere → messo, leggere → letto, scrivere → scritto, vedere → visto, aprire → aperto, essere → stato*.`, ex: [['Ieri ho visto un bel film.', 'Dün güzel bir film izledim.'], ['Giulia è nata a Napoli.', "Giulia Napoli'de doğdu."], ['Ci siamo divertiti molto.', 'Çok eğlendik.']], q: [
    { q: 'Anna ___ (partire) ieri.', o: ['ha partito', 'è partito', 'è partita'], a: 'è partita', w: 'partire → essere; özne dişil.' },
    { q: 'Ho ___ (fare) i compiti.', o: ['fatto', 'fato', 'faciuto'], a: 'fatto', w: 'fare düzensiz: fatto.' },
    { q: 'Mi ___ (piacere) il film.', o: ['ha piaciuto', 'è piaciuto', 'sono piaciuto'], a: 'è piaciuto', w: 'piacere essere alır ve öznesi "il film"dir.' } ] },
  { id: 'imperfetto', lvl: 'A2', t: "L'imperfetto", tt: 'Hikâye geçmişi', body: `Geçmişte **alışkanlık, süreklilik, betimleme ve arka plan**: *Da bambino giocavo sempre a calcio.* (Çocukken hep futbol oynardım.) Yapılış çok düzenlidir: *-avo, -evo, -ivo*: *parlavo, credevo, dormivo*. Düzensiz: *essere → ero, fare → facevo, dire → dicevo, bere → bevevo*.

**passato prossimo ↔ imperfetto** — gerçek bir anlatıyla: *Era una sera d'inverno. Pioveva e la città era silenziosa. All'improvviso qualcuno ha bussato alla porta.* (Bir kış akşamıydı. Yağmur yağıyordu ve şehir sessizdi. Birden biri kapıyı çaldı.) İlk üç cümle sahneyi kurar (imperfetto), son cümle olayı ilerletir (passato prossimo).`, ex: [['Mentre leggevo, è suonato il telefono.', 'Okurken telefon çaldı.'], ['Quando ero piccolo, vivevo a Smirne.', "Küçükken İzmir'de yaşıyordum."], ['Faceva freddo.', 'Hava soğuktu.']], q: [
    { q: 'Da giovane ___ (correre) ogni mattina.', o: ['correvo', 'ho corso', 'corsi'], a: 'correvo', w: 'Geçmiş alışkanlık → imperfetto.' },
    { q: 'Dormivo quando ___ (arrivare) Luca.', o: ['arrivava', 'è arrivato', 'arriva'], a: 'è arrivato', w: 'Arka plan (dormivo) içinde tek seferlik olay → passato prossimo.' } ] },
  { id: 'trapassato', lvl: 'B1', t: 'Il trapassato prossimo', tt: '-mişti (trapassato prossimo)', body: `Geçmişteki bir andan **önce** tamamlanmış eylem — Türkçedeki "-mişti": *Quando sono arrivato, il treno era già partito.* (Vardığımda tren çoktan kalkmıştı.)

Yapılış: **avere/essere (imperfetto) + ortaç**: *avevo finito, avevi visto, era uscito/a, eravamo partiti/e*. Yardımcı fiil seçimi ve ortaç uyumu passato prossimo ile aynıdır: hareket/durum değişikliği fiilleri ve dönüşlüler **essere** alır.

Sık kullanım: dolaylı anlatımda geçmişten önceki olay (*Mi ha detto che aveva già pagato*), *già, mai, appena* ile (*Non avevo mai visto il mare*). Edebî dilde passato remoto ile birlikte **trapassato remoto** (*ebbi finito*) da görülür; yalnız *dopo che, appena, quando* sonrasında ve yazıda.`, ex: [['Non avevo mai visto Venezia prima.', "Daha önce Venedik'i hiç görmemiştim."], ['Mi ha detto che aveva già mangiato.', 'Zaten yemiş olduğunu söyledi.']], q: [
    { q: 'Quando siamo arrivati, il film ___ (cominciare) già.', o: ['ha cominciato', 'aveva cominciato', 'cominciava'], a: 'aveva cominciato', w: 'Varıştan önce tamamlanmış → trapassato.' } ] },
  { id: 'remoto', lvl: 'B2', t: 'Il passato remoto', tt: 'Uzak geçmiş (passato remoto)', body: `Edebiyatta, tarih anlatısında ve Güney İtalya'nın günlük konuşmasında kullanılır; kuzeyde konuşmada büyük ölçüde passato prossimo tercih edilir. Düzenli: *parlai, parlasti, parlò, parlammo, parlaste, parlarono*. Çok sayıda düzensiz fiil "1-3-3" kalıbını izler: güçlü kök io/lui/loro'da görünür — *presi, prendesti, prese, prendemmo, prendeste, presero*.

Örnekler: *essere → fui, fu, furono; avere → ebbi, ebbe, ebbero; fare → feci, fece, fecero; vedere → vidi, vide, videro; nascere → nacqui, nacque*.`, ex: [['Dante nacque a Firenze nel 1265.', "Dante 1265'te Floransa'da doğdu."], ['Colombo partì nel 1492.', "Kolomb 1492'de yola çıktı."], ['Lo vidi una sola volta.', 'Onu yalnızca bir kez gördüm.']], q: [
    { q: '"ebbe" hangi fiil?', o: ['essere', 'avere', 'bere'], a: 'avere', w: 'avere → ebbi, ebbe (passato remoto).' },
    { q: 'Manzoni ___ (scrivere) I promessi sposi.', o: ['scrisse', 'scrivé', 'scriveva'], a: 'scrisse', w: 'scrivere → scrissi, scrisse.' } ] },
  { id: 'futuro', lvl: 'A2', t: 'Il futuro semplice e anteriore', tt: 'Gelecek zaman', body: `Futuro semplice: *parlerò, crederò, dormirò* (-are fiillerinde a → e). Düzensiz kökler: *essere → sarò, avere → avrò, andare → andrò, fare → farò, potere → potrò, volere → vorrò, venire → verrò, vedere → vedrò, sapere → saprò, dovere → dovrò*.

Ayrıca **tahmin** bildirir: *Saranno le otto.* (Saat sekiz olmalı.) **Futuro anteriore** gelecekte tamamlanmış eylem ya da geçmişe dair tahmin: *Quando avrai finito, chiamami. — Sarà già partito.* (Çoktan gitmiş olmalı.)`, ex: [['Domani pioverà.', 'Yarın yağmur yağacak.'], ['Che ore sono? Saranno le tre.', 'Saat kaç? Üç falan olmalı.'], ['Appena avrò tempo, ti scriverò.', 'Vaktim olur olmaz sana yazacağım.']], q: [
    { q: "L'anno prossimo ___ (andare) in Giappone.", o: ['andrò', 'anderò', 'vado-rò'], a: 'andrò', w: 'andare → andr-.' },
    { q: '"Sarà stanco" ne anlatır?', o: ['Yorgun olacak', 'Yorgun olmalı (tahmin)', 'İkisi de olabilir'], a: 'İkisi de olabilir', w: 'Futuro hem geleceği hem şimdiki zamanla ilgili tahmini anlatabilir; bağlam belirler.' } ] },
  { id: 'condizionale', lvl: 'B1', t: 'Il condizionale', tt: 'Şart kipi', body: `Presente: *parlerei, crederei, dormirei* (futuro kökü + -ei, -esti, -ebbe, -emmo, -este, -ebbero). Kullanım: **kibar istek** (*Vorrei un caffè. Potrebbe aiutarmi?*), **tavsiye** (*Dovresti riposare*), **varsayımın sonucu** (*Se avessi tempo, viaggerei*), basında **doğrulanmamış bilgi** (*Il ministro sarebbe malato*).

Passato: *avrei voluto, sarei venuto* — gerçekleşmemiş geçmiş ve **geçmişten bakılan gelecek**: *Ha detto che sarebbe venuto.* (Geleceğini söyledi — İtalyancada burada condizionale passato kullanılır!)`, ex: [['Vorrei prenotare un tavolo.', 'Bir masa ayırtmak istiyorum.'], ['Al tuo posto, accetterei.', 'Senin yerinde olsam kabul ederdim.'], ['Mi aveva promesso che mi avrebbe chiamato.', 'Beni arayacağına söz vermişti.']], q: [
    { q: '___ un bicchiere d\'acqua, per favore. (volere, kibar)', a: ['Vorrei'], w: 'Kibar istek: vorrei.' },
    { q: 'Ha detto che ___ (venire) domani.', o: ['verrebbe', 'sarebbe venuto', 'verrà'], a: 'sarebbe venuto', w: 'Geçmişten bakılan gelecek: condizionale passato (standart İtalyanca).' } ] },
  { id: 'congiuntivo', lvl: 'B1', t: 'Il congiuntivo presente e passato', tt: 'Dilek kipi', body: `Fikir, inanç, istek, şüphe, duygu bildiren yapılardan sonra *che* ile: *Penso che sia vero. Voglio che tu venga. Spero che abbia capito.* Ayrıca *benché, sebbene, affinché, prima che, a meno che*'den sonra.

Yapılış: -are → **-i** (*che io parli*), -ere/-ire → **-a** (*che io creda, dorma*); ilk üç kişi aynıdır, bu yüzden zamir çoğu zaman yazılır: *che io/tu/lui parli*. Düzensiz: *essere → sia, avere → abbia, andare → vada, fare → faccia, potere → possa, volere → voglia, venire → venga, sapere → sappia*.

Fransızcadan farklı olarak İtalyancada **pensare/credere che** olumlu cümlede de congiuntivo alır: *Credo che abbia ragione.*`, ex: [['Penso che sia una buona idea.', 'Bence iyi bir fikir.'], ['Benché piova, esco.', 'Yağmur yağmasına rağmen çıkıyorum.'], ['Sono contento che tu sia venuto.', 'Gelmene sevindim.']], q: [
    { q: 'Credo che lui ___ (avere) ragione.', o: ['ha', 'abbia', 'avrà'], a: 'abbia', w: 'credere che → congiuntivo (İtalyancada olumluda da).' },
    { q: 'È importante che voi ___ (essere) puntuali.', o: ['siete', 'siate', 'sarete'], a: 'siate', w: 'è importante che → congiuntivo.' } ] },
  { id: 'cong-imp', lvl: 'B2', t: 'Congiuntivo imperfetto e periodo ipotetico', tt: 'Geçmiş dilek ve şart cümleleri', body: `**Congiuntivo imperfetto**: *parlassi, credessi, dormissi* — düzensiz: *essere → fossi, avere → avessi, fare → facessi, dare → dessi, stare → stessi, dire → dicessi*.

**Şart cümleleri (periodo ipotetico)**:
1. Gerçek: *Se piove, resto a casa.* (presente + presente/futuro)
2. Olası/gerçekdışı (şimdi): *Se avessi tempo, viaggerei.* (cong. imperfetto + condizionale)
3. Gerçekleşmemiş (geçmiş): *Se avessi saputo, sarei venuto.* (cong. trapassato + cond. passato)

**se**'den sonra asla condizionale gelmez: *se avrei* ✗.`, ex: [['Se fossi ricco, comprerei una villa.', 'Zengin olsam bir villa alırdım.'], ['Se me l\'avessi detto, ti avrei aiutato.', 'Bana söyleseydin sana yardım ederdim.'], ['Vorrei che tu restassi.', 'Kalmanı isterdim.']], q: [
    { q: 'Se ___ (avere) più tempo, leggerei di più.', o: ['avrei', 'avessi', 'ho'], a: 'avessi', w: 'Gerçekdışı şart: se + congiuntivo imperfetto.' },
    { q: 'Se avessi studiato, ___ (passare) l\'esame.', o: ['passerei', 'avrei passato', 'passavo'], a: 'avrei passato', w: 'Geçmişte gerçekleşmemiş: condizionale passato.' } ] },
  { id: 'imperativo', lvl: 'A2', t: "L'imperativo", tt: 'Emir kipi', body: `tu: -are fiillerde **-a** (*parla!*), -ere/-ire'de **-i** (*prendi! dormi!*); noi: *-iamo*; voi: *-ate/-ete/-ite*. Resmî **Lei** için congiuntivo kullanılır: *Parli più piano, per favore.* Olumsuz tu emri = **non + mastar**: *Non parlare!*

Zamirler tu/noi/voi emrine bitişir: *Dimmi! Fallo! Andiamoci!* Kısa emirlerde ünsüz ikizleşir: *dimmi, fammi, dacci*.`, ex: [['Scusi, mi dica.', 'Buyurun, söyleyin (resmî).'], ['Non preoccuparti!', 'Endişelenme!'], ['Dammi una mano.', 'Bana yardım et.']], q: [
    { q: 'Olumsuz tu emri: "parlare" → ___ !', o: ['Non parla', 'Non parlare', 'Non parli'], a: 'Non parlare', w: 'tu olumsuz emri: non + mastar.' },
    { q: 'Resmî: "aspettare" → ___ un momento.', o: ['Aspetta', 'Aspetti', 'Aspettate'], a: 'Aspetti', w: 'Lei emri congiuntivo biçimini kullanır.' } ] },
  { id: 'gerundio', lvl: 'B1', t: 'Il gerundio', tt: 'Ulaç (gerundio)', body: `*parlando, credendo, dormendo*. Kullanım: **stare + gerundio** (süreç): *Sto lavorando.* Ayrıca zaman/neden/tarz: *Camminando, ho incontrato Paolo.* (Yürürken Paolo'ya rastladım.) *Studiando, imparerai.* (Çalışarak öğreneceksin.) Türkçedeki "-erek, -ırken" eklerine çok yakındır.`, ex: [['Che cosa stai facendo?', 'Ne yapıyorsun?'], ['Sbagliando si impara.', 'Yanılarak öğrenilir.']], q: [
    { q: 'Sto ___ (leggere) un romanzo.', o: ['leggendo', 'leggando', 'letto'], a: 'leggendo', w: '-ere → -endo.' } ] },
  { id: 'passive', lvl: 'B2', t: 'La forma passiva e il si', tt: 'Edilgen yapı ve si', body: `**essere + ortaç (uyumlu)**: *Il contratto è stato firmato.* Süreç vurgusu için **venire** (yalnız basit zamanlarda): *Il museo viene chiuso alle sette.* Zorunluluk için **andare**: *Il modulo va compilato.* (Form doldurulmalı.)

**si passivante / impersonale**: *Qui si parla italiano. In Italia si mangia bene.* (İtalya'da iyi yenir.) Türkçedeki "-ilir/-ınır" edilgenine çok yakındır.`, ex: [['La Cappella Sistina fu dipinta da Michelangelo.', "Sistina Şapeli Michelangelo tarafından boyandı."], ['Questo vino si beve fresco.', 'Bu şarap soğuk içilir.']], q: [
    { q: 'Il documento ___ firmato da tutti. (andare = zorunluluk)', o: ['va', 'viene', 'è'], a: 'va', w: 'andare + ortaç = yapılmalı.' } ] },
  { id: 'connettivi', lvl: 'B2', t: 'Connettivi', tt: 'Bağlaçlar', body: `Neden: *perché, poiché, siccome* (cümle başında), *dato che*. Sonuç: *quindi, perciò, dunque, di conseguenza*. Karşıtlık: *ma, però, tuttavia, invece, mentre*. Taviz: *benché / sebbene (+congiuntivo), anche se (+indicativo)*. Amaç: *affinché / perché (+congiuntivo), per (+mastar)*.

Dikkat: **perché** hem "çünkü" hem "neden" hem de (congiuntivo ile) "-sin diye" anlamına gelir.`, ex: [['Siccome era tardi, abbiamo preso un taxi.', 'Geç olduğu için taksi tuttuk.'], ['Te lo dico perché tu lo sappia.', 'Bilesin diye söylüyorum.']], q: [
    { q: '___ fosse stanco, ha continuato. (+cong.)', o: ['Anche se', 'Benché', 'Perciò'], a: 'Benché', w: 'benché congiuntivo alır.' } ] },
];
