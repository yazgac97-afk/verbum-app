// French grammar curriculum for Turkish speakers — Verbum editorial (explanations written for Verbum).
// q: o = options (multiple choice) · a = correct answer(s) · w = why (Turkish explanation)
export default [
  { id: 'art-def', lvl: 'A1', t: 'Articles définis', tt: 'Belirli tanımlıklar: le, la, l\', les', body: `Türkçede tanımlık yoktur; Fransızcada ise isim neredeyse hiç tek başına kullanılmaz. **le** eril tekil, **la** dişil tekil, **les** çoğul (iki cins için) içindir. Ünlüyle ya da sessiz h ile başlayan kelimede **le/la → l'** olur: *l'ami, l'école, l'homme*.

Belirli tanımlık bilinen, belirli bir şeyi ya da genel bir kavramı gösterir: *J'aime le café* (kahveyi severim — genel olarak kahve). Türkçedeki "-i" belirtme ekine kısmen karşılık gelir ama genellemelerde de kullanılır; bu, Türk konuşucuların en sık atladığı noktadır.`, ex: [['Le livre est sur la table.', 'Kitap masanın üstünde.'], ["L'école ferme à 17 heures.", 'Okul saat 17\'de kapanıyor.'], ['Les enfants aiment le chocolat.', 'Çocuklar çikolatayı sever.']], q: [
    { q: '___ maison est grande. (maison: dişil)', o: ['Le', 'La', "L'", 'Les'], a: 'La', w: 'maison dişil ve ünsüzle başlıyor: la.' },
    { q: '___ hôpital est fermé. (hôpital: eril, sessiz h)', o: ['Le', 'La', "L'", 'Les'], a: "L'", w: 'Sessiz h ünlü gibi davranır: le → l\'.' },
    { q: 'J\'aime ___ musique classique.', o: ['la', 'une', 'de la', '—'], a: 'la', w: 'Genel bir beğeni (aimer, adorer, détester) belirli tanımlıkla kurulur.' } ] },
  { id: 'art-indef', lvl: 'A1', t: 'Articles indéfinis', tt: 'Belirsiz tanımlıklar: un, une, des', body: `**un** (eril), **une** (dişil), **des** (çoğul). Türkçedeki "bir" ve "birkaç/bazı" anlamına yakındır. Türkçede çoğul belirsiz isim çoğu zaman eksiz söylenir (*elma aldım*), Fransızcada ise **des** zorunludur: *J'ai acheté des pommes.*

Olumsuzlukta **un/une/des → de (d')** olur: *Je n'ai pas de voiture.* (Ama *ce n'est pas un problème* — être fiilinde değişmez.)`, ex: [['Il y a un café au coin.', 'Köşede bir kafe var.'], ['Elle a des idées originales.', 'Özgün fikirleri var.'], ["Je n'ai pas de frère.", 'Erkek kardeşim yok.']], q: [
    { q: 'J\'ai acheté ___ pommes.', o: ['un', 'une', 'des', 'de'], a: 'des', w: 'Çoğul belirsiz isim: des. Türkçede "elma aldım" desek de Fransızcada tanımlık şart.' },
    { q: 'Je n\'ai pas ___ voiture.', o: ['une', 'de', 'la', 'des'], a: 'de', w: 'Olumsuzlukta un/une/des → de.' },
    { q: 'C\'est ___ bonne idée.', o: ['un', 'une', 'de', 'des'], a: 'une', w: 'idée dişil; être fiilinde olumsuzluk olmasa bile normal tanımlık kullanılır.' } ] },
  { id: 'art-part', lvl: 'A2', t: 'Articles partitifs', tt: 'Parça tanımlıkları: du, de la, de l\'', body: `Sayılamayan bir şeyin **belirsiz miktarını** anlatır: *du pain* (biraz ekmek), *de la confiture*, *de l'eau*. Türkçede "ekmek aldım" deriz; Fransızca **Je prends du pain** der.

- Genel beğeni: *J'aime le pain* (belirli)
- Tüketilen miktar: *Je mange du pain* (parça)
- Olumsuz: *Je ne mange pas de pain*
- Miktar sözcüğünden sonra yalnızca **de**: *beaucoup de pain, un kilo de tomates*.`, ex: [['Je bois du café le matin.', 'Sabahları kahve içerim.'], ['Tu veux de la soupe ?', 'Çorba ister misin?'], ['Il y a beaucoup de monde.', 'Çok kalabalık.']], q: [
    { q: 'Le matin, je bois ___ thé.', o: ['le', 'du', 'de', 'un'], a: 'du', w: 'İçilen belirsiz miktar: du (de + le).' },
    { q: 'Je ne bois pas ___ alcool.', o: ["de l'", "d'", 'du', "l'"], a: "d'", w: 'Olumsuzlukta parça tanımlığı de/d\' olur.' },
    { q: 'Un kilo ___ tomates, s\'il vous plaît.', o: ['des', 'de', 'du', 'les'], a: 'de', w: 'Miktar ifadesinden sonra yalnızca de.' } ] },
  { id: 'gender', lvl: 'A1', t: 'Masculin et féminin', tt: 'İsimlerde cinsiyet', body: `Fransızcada her isim eril ya da dişildir; cinsiyet çoğu zaman anlamdan çıkarılamaz (*la table, le bureau*). Bu yüzden Verbum her ismi **tanımlığıyla** öğretir: "masa" değil, **la table**.

İpuçları (istisnaları vardır):
- Genellikle dişil: **-tion, -sion, -té, -ure, -ence/-ance, -ette**: *la nation, la liberté, la culture*
- Genellikle eril: **-ment, -age, -isme, -eau, -oir**: *le moment, le voyage, le réalisme* (istisna: *la plage, l'eau f.*)
- Bazı kelimeler cinse göre anlam değiştirir: *le livre* (kitap) / *la livre* (yarım kilo, sterlin); *le tour* (tur) / *la tour* (kule).`, ex: [['la nation, la beauté, la culture', 'ulus, güzellik, kültür (dişil)'], ['le gouvernement, le fromage, le château', 'hükümet, peynir, şato (eril)'], ['le poste / la poste', 'görev, makam / postane']], q: [
    { q: 'Hangisi dişildir?', o: ['le moment', 'la solution', 'le voyage', 'le chapeau'], a: 'la solution', w: '-tion ile biten isimler genellikle dişildir.' },
    { q: '___ fromage (peynir)', o: ['le', 'la'], a: 'le', w: '-age genellikle eril (istisnalar: la plage, la page, l\'image f.).' },
    { q: 'la tour Eiffel / le tour du monde: "la tour" ne demek?', o: ['tur', 'kule', 'sıra'], a: 'kule', w: 'Cinsiyet anlam değiştirir: la tour = kule, le tour = tur/dönüş.' } ] },
  { id: 'plural', lvl: 'A1', t: 'Le pluriel', tt: 'Çoğul', body: `Çoğu isim ve sıfat **-s** alır ama bu -s genelde **okunmaz**: *livre / livres* aynı okunur. Çoğulu kulakla anlamak için tanımlığa bakılır (*le / les*).

- **-eau, -eu → -x**: *bateau → bateaux, jeu → jeux*
- **-al → -aux**: *journal → journaux* (istisna: *festivals, bals*)
- **-s, -x, -z** değişmez: *le prix → les prix*
- Düzensiz: *un œil → des yeux*.`, ex: [['un journal → des journaux', 'bir gazete → gazeteler'], ['un cheveu → des cheveux', 'bir saç teli → saçlar'], ['un œil → des yeux', 'bir göz → gözler']], q: [
    { q: 'un château → des ___', o: ['châteaus', 'châteaux', 'château'], a: 'châteaux', w: '-eau ile bitenler -x alır.' },
    { q: 'un animal → des ___', o: ['animals', 'animaux', 'animales'], a: 'animaux', w: '-al → -aux.' },
    { q: 'un prix → des ___', o: ['prix', 'prixs', 'prix-s'], a: 'prix', w: '-x ile bitenler değişmez.' } ] },
  { id: 'adj-agree', lvl: 'A2', t: "L'accord de l'adjectif", tt: 'Sıfat uyumu', body: `Sıfat nitelediği isme **cins ve sayıca** uyar; Türkçede böyle bir uyum yoktur. Kural olarak dişil için **-e**, çoğul için **-s** eklenir: *un homme grand, une femme grande, des femmes grandes*.

Özel durumlar: *-eux → -euse* (heureux/heureuse), *-if → -ive* (actif/active), *-er → -ère* (cher/chère), ünsüz ikizleşmesi (bon/bonne, gentil/gentille). Birkaç sık sıfat **isimden önce** gelir (BANGS: beauté, âge, nombre, goodness, size): *un beau livre, une petite ville*. Ünlüden önce *beau → bel, nouveau → nouvel, vieux → vieil*.`, ex: [['une décision importante', 'önemli bir karar'], ['des idées nouvelles', 'yeni fikirler'], ['un bel appartement', 'güzel bir daire']], q: [
    { q: 'Elle est très ___ (heureux).', a: ['heureuse'], w: '-eux → -euse (dişil).' },
    { q: 'des voitures ___ (blanc)', o: ['blancs', 'blanches', 'blanche'], a: 'blanches', w: 'blanc → blanche (dişil), çoğulda blanches.' },
    { q: 'un ___ homme (vieux)', o: ['vieux', 'vieil', 'vieille'], a: 'vieil', w: 'Ünlüyle başlayan eril isimden önce vieux → vieil.' } ] },
  { id: 'pron-pers', lvl: 'A1', t: 'Pronoms personnels sujets', tt: 'Kişi zamirleri', body: `**je, tu, il/elle/on, nous, vous, ils/elles**. Türkçede zamir çoğu zaman düşer (*geliyorum*); Fransızcada özne zamiri **zorunludur**: *je viens*.

- **vous**: hem "siz" (çoğul) hem saygı biçimi. Tanımadığınız yetişkine *vous* deyin.
- **on**: konuşma dilinde çoğunlukla "biz" (*on y va* = gidelim), ayrıca genel özne (*on dit que…* = denir ki).
- **ils**: en az bir eril varsa karma grup için kullanılır.`, ex: [['Nous parlons turc.', 'Türkçe konuşuyoruz.'], ['On mange ensemble ce soir ?', 'Bu akşam birlikte yiyelim mi?'], ['Vous êtes Madame Dupont ?', 'Siz Madam Dupont musunuz?']], q: [
    { q: 'Marie et Paul → ___ sont arrivés.', o: ['Ils', 'Elles', 'On'], a: 'Ils', w: 'Karma grupta (bir eril bile olsa) ils.' },
    { q: 'Bir müdürle ilk görüşmede hangi zamir?', o: ['tu', 'vous'], a: 'vous', w: 'Resmî ilişkide vous (vouvoiement).' },
    { q: '"On y va ?" konuşma dilinde ne demek?', o: ['Gidiyorlar mı?', 'Gidelim mi?', 'Gidildi mi?'], a: 'Gidelim mi?', w: 'Konuşma dilinde on = nous.' } ] },
  { id: 'pron-cod', lvl: 'B1', t: 'Pronoms COD et COI', tt: 'Nesne zamirleri (le, la, les / lui, leur)', body: `**Doğrudan nesne (COD)**: *le, la, l', les* — "onu, onları". **Dolaylı nesne (COI, à + kişi)**: *lui* (ona), *leur* (onlara). Zamir **çekimli fiilden önce** gelir: *Je le vois. Je lui parle.*

Türk konuşucular için tuzak: fiilin hangi yapıyı aldığı Türkçeyle örtüşmeyebilir. *téléphoner à qqn* → *je lui téléphone* (ona telefon ediyorum ✓), *aider qqn* → *je l'aide* (ona yardım ediyorum ama Fransızcada doğrudan nesne!).

Passé composé'de COD fiilden önceyse ortaç uyum yapar: *Ces lettres, je les ai écrites.*`, ex: [['Tu connais Marc ? — Oui, je le connais.', 'Marc\'ı tanıyor musun? — Evet, onu tanıyorum.'], ['J\'écris à mes parents. → Je leur écris.', 'Aileme yazıyorum. → Onlara yazıyorum.'], ['La lettre ? Je l\'ai envoyée.', 'Mektup mu? Onu gönderdim.']], q: [
    { q: 'J\'aide ma sœur. → Je ___ aide.', o: ['lui', "l'", 'la', 'leur'], a: "l'", w: 'aider doğrudan nesne alır (aider qqn): la → ünlü önünde l\'.' },
    { q: 'Je téléphone à mes amis. → Je ___ téléphone.', o: ['les', 'leur', 'lui'], a: 'leur', w: 'téléphoner à + kişi (çoğul) → leur.' },
    { q: 'Les clés ? Je les ai ___ . (prendre)', o: ['pris', 'prises', 'prise'], a: 'prises', w: 'COD (les = les clés, dişil çoğul) fiilden önce: ortaç uyar → prises.' } ] },
  { id: 'pron-y-en', lvl: 'B1', t: 'Les pronoms y et en', tt: 'y ve en zamirleri', body: `**y** = *à + şey/yer* yerine: *Tu vas à Paris ? — Oui, j'y vais.* / *Je pense à mon projet → j'y pense.*

**en** = *de + şey* ya da miktar yerine: *Tu veux du café ? — Oui, j'en veux.* / *Il a trois enfants → il en a trois.* / *Je parle de ce livre → j'en parle.*

Kişiler için genelde *à lui/elle* ve *de lui/elle* kullanılır: *Je pense à elle.*`, ex: [["Tu es allé au musée ? — Oui, j'y suis allé hier.", 'Müzeye gittin mi? — Evet, dün gittim.'], ["Des questions ? J'en ai deux.", 'Soru mu? İki tane var.'], ["Il revient de Rome ? — Oui, il en revient.", "Roma'dan mı dönüyor? — Evet, oradan dönüyor."]], q: [
    { q: 'Tu penses à ton examen ? — Oui, j\'___ pense.', o: ['y', 'en', 'le', 'lui'], a: 'y', w: 'penser à + şey → y.' },
    { q: 'Vous avez des enfants ? — Oui, nous ___ avons deux.', o: ['y', 'en', 'les'], a: 'en', w: 'Miktar (deux) → en zorunlu.' },
    { q: 'Elle parle de son voyage. → Elle ___ parle.', o: ['y', 'en', 'lui'], a: 'en', w: 'parler de + şey → en.' } ] },
  { id: 'pron-rel', lvl: 'B1', t: 'Pronoms relatifs', tt: 'İlgi zamirleri: qui, que, où, dont', body: `Türkçede ortaçla kurduğumuz yapıları (*okuduğum kitap*) Fransızca ilgi zamiriyle kurar:
- **qui** = özne: *l'homme qui parle* (konuşan adam)
- **que (qu')** = nesne: *le livre que je lis* (okuduğum kitap)
- **où** = yer/zaman: *la ville où je suis né, le jour où…*
- **dont** = *de* ile kurulan yapılar: *le livre dont je parle* (bahsettiğim kitap — parler de)
- Edat + **lequel/laquelle**: *la raison pour laquelle…* (… sebep)`, ex: [['Le film que nous avons vu était excellent.', 'Gördüğümüz film mükemmeldi.'], ["C'est la femme dont je t'ai parlé.", 'Sana bahsettiğim kadın bu.'], ['Je me souviens du jour où nous nous sommes rencontrés.', 'Tanıştığımız günü hatırlıyorum.']], q: [
    { q: 'Le collègue ___ travaille avec moi est italien.', o: ['qui', 'que', 'dont', 'où'], a: 'qui', w: 'Fiilin öznesi → qui.' },
    { q: 'La maison ___ j\'ai achetée est ancienne.', o: ['qui', 'que', 'dont'], a: 'que', w: 'acheter\'in nesnesi → que (ve ortaç uyumu: achetée).' },
    { q: 'Voici le projet ___ je suis fier.', o: ['que', 'dont', 'où'], a: 'dont', w: 'être fier de → dont.' } ] },
  { id: 'possessive', lvl: 'A1', t: 'Adjectifs possessifs', tt: 'İyelik sıfatları', body: `Türkçede iyelik eki sahibe göre değişir (*kitabım, kitabın*); Fransızcada iyelik sıfatı **sahibe ve sahip olunan şeyin cinsine/sayısına** göre değişir: **mon livre, ma maison, mes livres**.

- je: mon / ma / mes · tu: ton / ta / tes · il/elle: **son / sa / ses** · nous: notre / nos · vous: votre / vos · ils: leur / leurs
- Tuzak: *son/sa* sahibin cinsini değil **nesnenin** cinsini gösterir: *sa voiture* hem "onun (erkeğin) arabası" hem "onun (kadının) arabası".
- Ünlüyle başlayan dişil isimde *ma → mon*: **mon amie, mon école**.`, ex: [['Mon frère et ma sœur', 'Erkek kardeşim ve kız kardeşim'], ['Elle aime son travail.', 'İşini seviyor.'], ['Mon université est loin.', 'Üniversitem uzak.']], q: [
    { q: 'Paul aime ___ voiture.', o: ['son', 'sa', 'ses'], a: 'sa', w: 'voiture dişil → sa (sahibin erkek olması önemli değil).' },
    { q: '___ amie s\'appelle Claire.', o: ['Ma', 'Mon', 'Mes'], a: 'Mon', w: 'Ünlüyle başlayan dişil isimden önce ma → mon.' },
    { q: 'Ils vendent ___ maison.', o: ['leur', 'leurs', 'ses'], a: 'leur', w: 'Tek bir ev, sahipler çoğul → leur.' } ] },
  { id: 'demonstr', lvl: 'A2', t: 'Les démonstratifs', tt: 'İşaret sıfatları ve zamirleri', body: `İşaret sıfatı: **ce** (eril), **cet** (ünlüyle başlayan eril), **cette** (dişil), **ces** (çoğul): *ce livre, cet homme, cette idée, ces gens.* Yakın/uzak ayrımı için *-ci / -là*: *ce livre-ci* (bu kitap), *ce livre-là* (şu kitap).

İşaret zamirleri: **celui, celle, ceux, celles** (+ -ci/-là, qui/que, de): *Quelle voiture ? — Celle de mon père.*`, ex: [['Cet hôtel est très calme.', 'Bu otel çok sakin.'], ['Je préfère celle-ci.', 'Bunu tercih ederim (dişil).'], ['Ceux qui travaillent réussissent.', 'Çalışanlar başarır.']], q: [
    { q: '___ arbre est centenaire.', o: ['Ce', 'Cet', 'Cette'], a: 'Cet', w: 'Ünlüyle başlayan eril isim: cet.' },
    { q: 'Quel livre ? — ___ que tu m\'as prêté.', o: ['Celui', 'Celle', 'Ceux'], a: 'Celui', w: 'livre eril tekil → celui.' },
    { q: '___ questions sont difficiles.', o: ['Ce', 'Cette', 'Ces'], a: 'Ces', w: 'Çoğul → ces.' } ] },
  { id: 'negation', lvl: 'A1', t: 'La négation', tt: 'Olumsuzluk', body: `Olumsuzluk iki parçalıdır: **ne … pas**, çekimli fiili sarar: *Je ne parle pas.* Birleşik zamanlarda yardımcı fiili sarar: *Je n'ai pas compris.*

Diğerleri: **ne … jamais** (asla), **ne … plus** (artık), **ne … rien** (hiçbir şey), **ne … personne** (hiç kimse), **ne … que** (yalnızca — aslında olumsuz değil!).

Konuşma dilinde *ne* sık düşer (*je sais pas*), yazıda ve resmî konuşmada kullanın.`, ex: [["Je ne fume plus.", 'Artık sigara içmiyorum.'], ["Il n'a rien dit.", 'Hiçbir şey söylemedi.'], ["Je n'ai que dix euros.", 'Sadece on avrom var.']], q: [
    { q: 'Olumsuz yapın: "J\'ai mangé."', a: ["Je n'ai pas mangé.", "Je n'ai pas mangé"], w: 'Birleşik zamanda ne…pas yardımcı fiili sarar.' },
    { q: '"Il ne boit que de l\'eau" ne demek?', o: ['Hiç su içmez.', 'Sadece su içer.', 'Artık su içmez.'], a: 'Sadece su içer.', w: 'ne…que = yalnızca.' },
    { q: 'Je ___ vois personne.', o: ['ne', 'pas', 'n\'ai'], a: 'ne', w: 'ne … personne (hiç kimse).' } ] },
  { id: 'questions', lvl: 'A1', t: 'Poser une question', tt: 'Soru sormak', body: `Üç yol, üç üslup:
1. **Tonlama** (günlük): *Tu viens ?*
2. **Est-ce que** (nötr): *Est-ce que tu viens ?*
3. **Devrik yapı** (resmî/yazılı): *Viens-tu ? / Vient-il ?* (ünlü çakışırsa araya **-t-**: *Parle-t-elle français ?*)

Soru sözcükleri: *où* (nerede), *quand* (ne zaman), *comment* (nasıl), *pourquoi* (neden), *combien* (ne kadar), *qui* (kim), *que / qu'est-ce que* (ne), *quel/quelle/quels/quelles* (hangi — isme uyar).`, ex: [['Où habitez-vous ?', 'Nerede oturuyorsunuz?'], ["Qu'est-ce que tu fais ?", 'Ne yapıyorsun?'], ['Quelle heure est-il ?', 'Saat kaç?']], q: [
    { q: 'Devrik soru: "Elle parle anglais ?" → ___', a: ['Parle-t-elle anglais ?', 'Parle-t-elle anglais?'], w: 'parle ve elle iki ünlüyle buluşur: araya -t-.' },
    { q: '___ heure est-il ?', o: ['Quel', 'Quelle', 'Quels'], a: 'Quelle', w: 'heure dişil → quelle.' },
    { q: 'En resmî soru hangisi?', o: ['Vous venez ?', 'Est-ce que vous venez ?', 'Venez-vous ?'], a: 'Venez-vous ?', w: 'Devrik yapı en resmî üsluptur.' } ] },
  { id: 'prepositions', lvl: 'A2', t: 'Les prépositions de lieu', tt: 'Yer edatları ve ülke adları', body: `Şehirlerle **à**: *à Paris, à Istanbul*. Ülkelerle cinse göre: dişil ülke (çoğu -e ile biter) **en**: *en France, en Turquie*; eril ülke **au**: *au Japon, au Canada*; çoğul ülke **aux**: *aux États-Unis*.

**à + le = au, à + les = aux; de + le = du, de + les = des**: *Je vais au cinéma, je reviens du bureau.*

Diğerleri: *chez* (birinin evinde/yerinde: *chez le médecin*), *dans* (içinde), *sur/sous* (üstünde/altında), *devant/derrière*, *entre*, *près de / loin de*.`, ex: [['Je vis en Turquie, à Istanbul.', "Türkiye'de, İstanbul'da yaşıyorum."], ['Il travaille au Portugal.', "Portekiz'de çalışıyor."], ['Je vais chez le dentiste.', 'Dişçiye gidiyorum.']], q: [
    { q: 'Elle habite ___ Japon.', o: ['en', 'au', 'à', 'aux'], a: 'au', w: 'Japon eril ülke → au.' },
    { q: 'Nous allons ___ Italie.', o: ['en', 'au', 'à'], a: 'en', w: 'Italie dişil (ve ünlüyle başlar) → en.' },
    { q: 'Je reviens ___ marché. (de + le)', o: ['de le', 'du', 'des'], a: 'du', w: 'de + le birleşir: du.' } ] },
  { id: 'present', lvl: 'A1', t: 'Le présent', tt: 'Şimdiki/geniş zaman (présent)', body: `Fransızca **présent**, Türkçedeki hem şimdiki zamanı (*çalışıyorum*) hem geniş zamanı (*çalışırım*) karşılar: *Je travaille.* Süreci vurgulamak için *être en train de*: *Je suis en train de travailler.*

Fiiller üç gruba ayrılır: **-er** (parler: parle, parles, parle, parlons, parlez, parlent — çoğunlukla düzenli), **-ir/-issons** (finir: finis, finis, finit, finissons, finissez, finissent), ve **düzensizler** (être, avoir, aller, faire…). Çekim tablolarını Fiil Çekimleri bölümünde inceleyin.`, ex: [['Je parle trois langues.', 'Üç dil konuşurum.'], ['Nous finissons à 18 heures.', "18'de bitiriyoruz."], ['Il est en train de lire.', 'Şu anda okuyor.']], q: [
    { q: 'Nous ___ (parler) français.', a: ['parlons'], w: '-er fiillerinde nous → -ons.' },
    { q: 'Ils ___ (finir) le projet.', o: ['finent', 'finissent', 'finisent'], a: 'finissent', w: '2. grup: -iss- kökü çoğulda görünür.' },
    { q: 'Vous ___ (être) prêts ?', o: ['êtes', 'étez', 'sont'], a: 'êtes', w: 'être düzensiz: vous êtes.' } ] },
  { id: 'passe-compose', lvl: 'A2', t: 'Le passé composé', tt: 'Bileşik geçmiş zaman', body: `Tamamlanmış geçmiş olaylar: **avoir/être (présent) + geçmiş ortaç**: *J'ai mangé. Je suis allé(e).*

**être** ile çekimlenenler: hareket/durum değişimi fiilleri (aller, venir, arriver, partir, entrer, sortir, monter, descendre, naître, mourir, rester, tomber, retourner, devenir…) ve **tüm dönüşlü fiiller** (*je me suis levé*). Bu fiillerde ortaç özneye uyar: *Elle est partie. Ils sont arrivés.*

Türkçe "-di" ile çoğu zaman örtüşür; ama sürmekte olan geçmiş durumlar için imparfait gerekir (bir sonraki ders).`, ex: [["J'ai vu un bon film hier.", 'Dün güzel bir film izledim.'], ['Elle est née en 1990.', '1990\'da doğdu.'], ['Nous nous sommes promenés.', 'Gezintiye çıktık.']], q: [
    { q: 'Marie ___ (partir) à 8 heures.', o: ['a parti', 'est parti', 'est partie'], a: 'est partie', w: 'partir être ile çekimlenir ve ortaç özneye uyar (dişil).' },
    { q: "Hier, j'___ (finir) mon rapport.", o: ['ai fini', 'suis fini', 'ai finis'], a: 'ai fini', w: 'finir avoir ile; ortaç fini.' },
    { q: 'Ils se ___ (lever) tôt.', o: ['ont levés', 'sont levés', 'sont levé'], a: 'sont levés', w: 'Dönüşlü fiiller être alır; özne eril çoğul → levés.' } ] },
  { id: 'imparfait', lvl: 'A2', t: "L'imparfait", tt: 'Hikâye geçmişi (imparfait)', body: `Geçmişte **süren durumlar, alışkanlıklar ve arka plan** için: *Quand j'étais enfant, je jouais au football.* (Çocukken futbol oynardım.) Türkçede "-yordu / -ırdı" ile karşılanır.

Yapılış: présent'taki **nous** kökü + **-ais, -ais, -ait, -ions, -iez, -aient** (*nous parlons → je parlais*). Tek istisna: *être → j'étais*.

**passé composé ↔ imparfait**: arka plan imparfait, o arka planda gerçekleşen olay passé composé: *Il pleuvait quand je suis sorti.* (Ben çıktığımda yağmur yağıyordu.)`, ex: [["Avant, je travaillais à Lyon.", "Eskiden Lyon'da çalışıyordum."], ['Il faisait beau ce jour-là.', 'O gün hava güzeldi.'], ['Je lisais quand le téléphone a sonné.', 'Telefon çaldığında okuyordum.']], q: [
    { q: 'Quand j\'___ (être) petit, j\'habitais à Izmir.', o: ['étais', 'ai été', 'suis'], a: 'étais', w: 'Geçmişteki süregelen durum → imparfait (être → étais).' },
    { q: 'Je dormais quand tu ___ (appeler).', o: ['appelais', 'as appelé', 'appelles'], a: 'as appelé', w: 'Arka plandaki (dormais) tek seferlik olay → passé composé.' },
    { q: 'nous finissons → je ___ (imparfait)', a: ['finissais'], w: 'nous kökü (finiss-) + -ais.' } ] },
  { id: 'pqp', lvl: 'B1', t: 'Le plus-que-parfait', tt: 'Miş’li geçmişin hikâyesi (plus-que-parfait)', body: `Geçmişteki bir olaydan **daha önce** olmuş olayı anlatır: *Quand je suis arrivé, le train était déjà parti.* (Vardığımda tren çoktan kalkmıştı.) Türkçedeki "-mişti".

Yapılış: **avoir/être (imparfait) + ortaç**: *j'avais fini, elle était partie.* Ortaç uyumu passé composé ile aynıdır. Dolaylı anlatımda passé composé → plus-que-parfait olur.`, ex: [["Il m'a dit qu'il avait lu ce livre.", 'Bana o kitabı okumuş olduğunu söyledi.'], ['Nous étions déjà partis.', 'Çoktan ayrılmıştık.'], ["Si j'avais su…", 'Bilseydim… (bilmiş olsaydım)']], q: [
    { q: 'Quand nous sommes arrivés, le film ___ (commencer) déjà.', o: ['a commencé', 'avait commencé', 'commençait'], a: 'avait commencé', w: 'Varıştan önce tamamlanmış → plus-que-parfait.' },
    { q: 'Elle ___ (partir) avant moi.', o: ['avait parti', 'était partie', 'était parti'], a: 'était partie', w: 'partir → être; özne dişil.' },
    { q: '"j\'avais oublié" ne demek?', o: ['unutuyordum', 'unutmuştum', 'unuttum'], a: 'unutmuştum', w: 'plus-que-parfait = -mişti.' } ] },
  { id: 'futur', lvl: 'A2', t: 'Futur proche et futur simple', tt: 'Gelecek zaman', body: `**Futur proche**: *aller (présent) + mastar* — yakın, planlı gelecek, konuşmada çok sık: *Je vais partir.* (Gideceğim / gitmek üzereyim.)

**Futur simple**: mastar + **-ai, -as, -a, -ons, -ez, -ont** (*parler → je parlerai*; -re fiillerde e düşer: *prendre → je prendrai*). Düzensiz kökler: *être → ser-, avoir → aur-, aller → ir-, faire → fer-, pouvoir → pourr-, vouloir → voudr-, venir → viendr-, voir → verr-, savoir → saur-, devoir → devr-*.

*Quand* ile gelecekten söz ederken Fransızca futur kullanır: *Quand je serai à Paris, je t'appellerai.* (Türkçede "Paris'e gidince" geniş zaman gibi.)`, ex: [['On va manger au restaurant.', 'Restoranda yiyeceğiz.'], ['Demain, il fera beau.', 'Yarın hava güzel olacak.'], ['Quand tu auras le temps, appelle-moi.', 'Vaktin olunca beni ara.']], q: [
    { q: 'Demain, je ___ (être) à Lyon.', o: ['serai', 'étrai', 'vais'], a: 'serai', w: 'être → ser- (futur simple).' },
    { q: 'Quand il ___ (arriver), nous partirons.', o: ['arrive', 'arrivera', 'arriverait'], a: 'arrivera', w: 'quand + gelecek → futur (Türkçedeki gibi geniş zaman değil).' },
    { q: 'Nous ___ (faire) une pause.', o: ['ferons', 'fairons', 'faisons'], a: 'ferons', w: 'faire → fer-.' } ] },
  { id: 'conditionnel', lvl: 'B1', t: 'Le conditionnel présent', tt: 'Şart kipi (conditionnel)', body: `Yapılış: **futur kökü + imparfait ekleri**: *je voudrais, tu pourrais, il serait*.

Kullanım:
1. **Kibar istek**: *Je voudrais un café. Pourriez-vous m'aider ?* — profesyonel Fransızcanın anahtarı.
2. **Varsayım** (si + imparfait → conditionnel): *Si j'avais le temps, je voyagerais.* (Vaktim olsa seyahat ederdim.)
3. **Doğrulanmamış bilgi** (basında): *Le ministre serait malade.* (Bakanın hasta olduğu söyleniyor.)
4. Tavsiye: *Tu devrais te reposer.*

Dikkat: **si**'den sonra asla conditionnel gelmez (*si j'aurais* ✗).`, ex: [["J'aimerais réserver une table.", 'Bir masa ayırtmak istiyorum (kibar).'], ['Si je gagnais au loto, j\'achèterais une maison.', 'Loto kazansam bir ev alırdım.'], ['Vous devriez lire ce rapport.', 'Bu raporu okumalısınız.']], q: [
    { q: 'Si j\'avais de l\'argent, je ___ (acheter) une voiture.', o: ['achète', 'achèterais', 'achetais'], a: 'achèterais', w: 'si + imparfait → ana cümlede conditionnel.' },
    { q: 'Hangisi yanlış?', o: ['Si j\'étais riche…', 'Si j\'aurais le temps…', 'Je voudrais…'], a: 'Si j\'aurais le temps…', w: 'si\'den sonra conditionnel kullanılmaz.' },
    { q: '___-vous m\'indiquer la gare ? (pouvoir, kibar)', a: ['Pourriez'], w: 'Kibar soru: conditionnel → pourriez.' } ] },
  { id: 'cond-passe', lvl: 'B2', t: 'Le conditionnel passé', tt: 'Geçmişte şart (pişmanlık, sitem)', body: `Yapılış: **avoir/être (conditionnel) + ortaç**: *j'aurais aimé, elle serait venue.*

Kullanım: gerçekleşmemiş geçmiş varsayım — **si + plus-que-parfait → conditionnel passé**: *Si j'avais su, je ne serais pas venu.* (Bilseydim gelmezdim.) Pişmanlık/sitem: *Tu aurais dû me prévenir!* (Beni uyarmalıydın!) ve doğrulanmamış geçmiş bilgi: *L'accident aurait fait trois victimes.*`, ex: [["J'aurais voulu être musicien.", 'Müzisyen olmak isterdim.'], ['Si tu étais venu, tu te serais amusé.', 'Gelseydin eğlenirdin.'], ['Vous auriez pu appeler.', 'Arayabilirdiniz (sitem).']], q: [
    { q: 'Si j\'avais su, je ___ (venir) plus tôt.', o: ['serais venu', 'aurais venu', 'viendrais'], a: 'serais venu', w: 'venir être ile; si + PQP → conditionnel passé.' },
    { q: '"Tu aurais dû" ne demek?', o: ['yapmalısın', 'yapmalıydın', 'yapacaksın'], a: 'yapmalıydın', w: 'devoir conditionnel passé → sitem/pişmanlık.' },
    { q: 'Elle ___ (aimer) te voir.', o: ['aurait aimé', 'serait aimée', 'aimerait eu'], a: 'aurait aimé', w: 'aimer avoir ile.' } ] },
  { id: 'subj-present', lvl: 'B1', t: 'Le subjonctif présent', tt: 'Dilek kipi (subjonctif)', body: `Türkçede ayrı bir kip olarak hissedilmez ama Fransızcada **zorunluluk, istek, duygu, şüphe** bildiren yapılardan sonra *que* ile gelir: *Il faut que tu viennes.* (Gelmen gerek.) *Je veux que vous soyez là.* (Orada olmanızı istiyorum.)

Yapılış: présent **ils** kökü + **-e, -es, -e, -ions, -iez, -ent** (*ils parlent → que je parle; ils finissent → que je finisse*). Düzensizler: *être → que je sois, avoir → que j'aie, aller → que j'aille, faire → que je fasse, pouvoir → que je puisse, savoir → que je sache, vouloir → que je veuille*.

Tetikleyiciler: *il faut que, vouloir que, bien que, pour que, avant que, à condition que, je suis content que, je doute que*. **penser/croire que** olumluda indicatif alır (*je pense qu'il vient*), olumsuzda çoğunlukla subjonctif (*je ne pense pas qu'il vienne*).`, ex: [['Il faut que je parte.', 'Gitmem gerek.'], ['Bien qu\'il soit tard, je continue.', 'Geç olmasına rağmen devam ediyorum.'], ['Je suis heureux que tu sois là.', 'Burada olmana sevindim.']], q: [
    { q: 'Il faut que nous ___ (être) à l\'heure.', o: ['sommes', 'soyons', 'serons'], a: 'soyons', w: 'il faut que → subjonctif; être → que nous soyons.', wn: { sommes: '“sommes” indicatif’tir: “Nous sommes à l\'heure.” = Vaktindeyiz (bir durumu bildirir; zorunluluk değil).', serons: '“serons” futur’dür: “Nous serons à l\'heure.” = Vaktinde olacağız (bir tahmin/söz).' },
      retry: { q: 'Il faut que vous ___ (être) prêts.', o: ['êtes', 'soyez', 'serez'], a: 'soyez', w: 'Aynı kural, başka kişi: être → que vous soyez.' } },
    { q: 'Il faut que nous ___ (faire) attention.', o: ['faisons', 'fassions', 'ferons'], a: 'fassions', w: 'il faut que → subjonctif; faire → fass-.' },
    { q: 'Je pense qu\'il ___ (avoir) raison.', o: ['a', 'ait'], a: 'a', w: 'penser que olumluda indicatif.' },
    { q: 'Bien qu\'elle ___ (être) fatiguée, elle travaille.', o: ['est', 'soit', 'serait'], a: 'soit', w: 'bien que daima subjonctif.' } ] },
  { id: 'subj-passe', lvl: 'B2', t: 'Le subjonctif passé', tt: 'Geçmiş dilek kipi', body: `Yapılış: **avoir/être (subjonctif) + ortaç**: *que j'aie fini, qu'elle soit partie.* Subjonctif gerektiren yapıda eylem ana eylemden **önce** tamamlanmışsa kullanılır: *Je suis content que tu aies réussi.* (Başarmış olmana seviniyorum.) *Il est parti avant que nous soyons arrivés.*`, ex: [['Je regrette que tu ne sois pas venu.', 'Gelmemiş olmana üzülüyorum.'], ['Bien qu\'il ait beaucoup travaillé, il a échoué.', 'Çok çalışmış olmasına rağmen başarısız oldu.']], q: [
    { q: 'Je suis désolé que vous ___ (attendre).', o: ['ayez attendu', 'avez attendu', 'attendiez'], a: 'ayez attendu', w: 'Duygu + tamamlanmış eylem → subjonctif passé.' },
    { q: 'Il faut que tu ___ (finir) avant midi.', o: ['aies fini', 'as fini', 'finiras'], a: 'aies fini', w: 'Belli bir andan önce tamamlanmış olma → subjonctif passé.' } ] },
  { id: 'imperatif', lvl: 'A2', t: "L'impératif", tt: 'Emir kipi', body: `Üç kişi: **tu, nous, vous** — özne zamiri yazılmaz: *Parle ! Parlons ! Parlez !* -er fiillerinde tu biçimi **-s almaz**: *Mange !* (ama *y/en* önünde geri gelir: *Vas-y !*).

Düzensiz: *être → sois, soyons, soyez; avoir → aie, ayons, ayez; savoir → sache…*. Zamirler olumluda fiilden sonra tireyle gelir (*Dis-moi !*), olumsuzda önce (*Ne me dis pas !*). Kibarlık için emir yerine sık sık conditionnel tercih edilir.`, ex: [['Écoutez attentivement.', 'Dikkatle dinleyin.'], ['Allons-y !', 'Hadi gidelim!'], ['Ne t\'inquiète pas.', 'Endişelenme.']], q: [
    { q: 'tu → emir: "manger" → ___ !', o: ['Manges', 'Mange', 'Mangez'], a: 'Mange', w: '-er fiillerinde tu emri -s almaz.' },
    { q: 'vous → emir: "être" → ___ patients.', o: ['Êtes', 'Soyez', 'Sois'], a: 'Soyez', w: 'être emri düzensiz: soyez.' },
    { q: 'Olumlu emir: "Tu me dis la vérité." → ___ la vérité !', a: ['Dis-moi'], w: 'Olumlu emirde zamir fiilden sonra, me → moi.' } ] },
  { id: 'passive', lvl: 'B1', t: 'La voix passive', tt: 'Edilgen yapı', body: `**être (istenen zamanda) + ortaç (özneye uyar) + par**: *La lettre est écrite par Marie. Le contrat a été signé hier.*

Fransızca konuşmada edilgen Türkçedeki kadar sık değildir; çoğu zaman **on** ile kurulur: *On a signé le contrat* (Sözleşme imzalandı) veya dönüşlü edilgen: *Ce vin se boit frais* (Bu şarap soğuk içilir).`, ex: [['Le pont a été construit en 1900.', 'Köprü 1900\'de inşa edildi.'], ['La décision sera prise demain.', 'Karar yarın alınacak.'], ['Ici, on parle français.', 'Burada Fransızca konuşulur.']], q: [
    { q: 'Les résultats ___ publiés demain.', o: ['seront', 'auront', 'sont été'], a: 'seront', w: 'Edilgen gelecek: être (futur) + ortaç.' },
    { q: 'La maison a été ___ (vendre).', o: ['vendu', 'vendue', 'vendus'], a: 'vendue', w: 'Edilgende ortaç özneye uyar: maison dişil.' } ] },
  { id: 'reported', lvl: 'B2', t: 'Le discours indirect', tt: 'Dolaylı anlatım', body: `Ana fiil geçmişteyse zamanlar kayar:
- présent → **imparfait**: *Il dit : « Je suis prêt » → Il a dit qu'il était prêt.*
- passé composé → **plus-que-parfait**
- futur → **conditionnel présent**: *« Je viendrai » → Il a dit qu'il viendrait.*
- *demain → le lendemain, hier → la veille, ici → là*.
Sorularda: *est-ce que → si*, *qu'est-ce que → ce que*: *Il m'a demandé ce que je voulais.*`, ex: [['Elle a dit qu\'elle était fatiguée.', 'Yorgun olduğunu söyledi.'], ["Il m'a demandé si je venais.", 'Gelip gelmediğimi sordu.'], ['Ils ont promis qu\'ils appelleraient le lendemain.', 'Ertesi gün arayacaklarını söz verdiler.']], q: [
    { q: '« Je partirai demain. » → Il a dit qu\'il ___ le lendemain.', o: ['partira', 'partirait', 'partait'], a: 'partirait', w: 'futur → conditionnel (ana fiil geçmişte).' },
    { q: '« Qu\'est-ce que tu veux ? » → Il m\'a demandé ___ je voulais.', o: ['qu\'est-ce que', 'ce que', 'que'], a: 'ce que', w: 'Dolaylı soruda qu\'est-ce que → ce que.' } ] },
  { id: 'connectors', lvl: 'B2', t: 'Les connecteurs logiques', tt: 'Mantıksal bağlaçlar', body: `İyi bir Fransızca metin bağlaçlarla akar:
- Neden: *parce que, puisque* (madem), *car* (yazılı), *étant donné que*
- Sonuç: *donc, c'est pourquoi, par conséquent, si bien que*
- Karşıtlık: *mais, cependant, pourtant, néanmoins, en revanche, alors que, tandis que*
- Taviz: *bien que (+subj.), même si (+ind.), certes… mais*
- Ekleme: *de plus, en outre, par ailleurs*
- Amaç: *pour que, afin que (+subj.), afin de (+mastar)*

**puisque** dinleyicinin zaten bildiği sebebi verir; **parce que** yeni bilgiyi.`, ex: [['Puisque tu es là, aide-moi.', 'Madem buradasın, bana yardım et.'], ['Certes, le projet est risqué, mais il est prometteur.', 'Proje riskli, doğru; ama umut verici.'], ['Il travaille afin de payer ses études.', 'Okul masrafını ödemek için çalışıyor.']], q: [
    { q: '___ il pleuve, nous sortirons. (+subj.)', o: ['Même si', 'Bien qu\'', 'Parce qu\''], a: 'Bien qu\'', w: 'bien que subjonctif alır; même si indicatif.' },
    { q: 'Le chiffre baisse ; ___, la marge augmente.', o: ['donc', 'en revanche', 'puisque'], a: 'en revanche', w: 'Karşıtlık: en revanche.' } ] },
  { id: 'relative-adv', lvl: 'C1', t: 'Relatifs composés et mise en relief', tt: 'Bileşik ilgi zamirleri ve vurgu yapıları', body: `Edatla kurulan ilgi yapıları: **auquel, à laquelle, auxquels** (à +), **duquel, de laquelle** (de + uzun edat: *près duquel*), **pour lequel, sans laquelle**: *La raison pour laquelle je suis venu… / Le projet auquel je travaille…*

Vurgu (mise en relief): **C'est … qui / C'est … que**: *C'est Marie qui a raison.* *C'est demain que tout se décide.* **Ce qui / ce que … c'est**: *Ce qui m'inquiète, c'est le calendrier.* Bu yapılar konuşmayı ve argümanı belirgin kılar.`, ex: [['Voilà la question à laquelle je n\'ai pas de réponse.', 'İşte cevabını bilmediğim soru.'], ["Ce que je retiens, c'est votre rigueur.", 'Aklımda kalan, titizliğiniz.'], ["C'est en forgeant qu'on devient forgeron.", 'Demirci, demir döverek olunur.']], q: [
    { q: 'Le dossier ___ je travaille est urgent.', o: ['auquel', 'duquel', 'lequel'], a: 'auquel', w: 'travailler à → à + lequel = auquel.' },
    { q: '___ me plaît, c\'est sa franchise.', o: ['Ce que', 'Ce qui', 'Qui'], a: 'Ce qui', w: 'plaire\'nin öznesi → ce qui.' } ] },
  { id: 'literary-tenses', lvl: 'C1', t: 'Le passé simple (reconnaissance)', tt: 'Edebî geçmiş: passé simple', body: `Konuşmada kullanılmaz ama romanlarda, tarih kitaplarında ve gazete anlatılarında her yerdedir; **tanımak** yeterlidir. Passé composé'nin edebî karşılığıdır: *Il entra, regarda autour de lui et sourit.*

Kalıplar: -er fiillerde **-ai, -as, -a, -âmes, -âtes, -èrent** (*il parla, ils parlèrent*); -ir/-re'de **-is, -it, -irent** (*il finit, ils prirent*); bazıları **-us, -ut, -urent** (*il fut, il eut, il put, il voulut*). *venir → il vint, faire → il fit, voir → il vit, naître → il naquit*.

Edebî metinde imparfait arka planı, passé simple ise olayları taşır.`, ex: [['Il fut un temps où…', '… bir zaman vardı.'], ['Elle ouvrit la fenêtre et regarda la mer.', 'Pencereyi açtı ve denize baktı.'], ['Victor Hugo naquit en 1802.', "Victor Hugo 1802'de doğdu."]], q: [
    { q: '"ils firent" hangi fiil?', o: ['finir', 'faire', 'fuir'], a: 'faire', w: 'faire → il fit, ils firent.' },
    { q: '"il fut" hangi fiil?', o: ['être', 'avoir', 'falloir'], a: 'être', w: 'être → il fut (passé simple).' } ] },
];
