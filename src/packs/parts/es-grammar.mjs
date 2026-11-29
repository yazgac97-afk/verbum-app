// Spanish grammar curriculum for Turkish speakers — Verbum editorial.
export default [
  { id: 'art', lvl: 'A1', t: 'Artículos', tt: 'Tanımlıklar', body: `Belirli: **el** (eril), **la** (dişil), **los / las** (çoğul). Belirsiz: **un, una, unos, unas**. Birleşmeler: *a + el = **al***, *de + el = **del*** (*voy al cine, vengo del trabajo*). *el* kişi zamiri *él* (o) ile karışmasın: aksan anlam ayırır.

Özel durum: **vurgulu a- ile başlayan dişil isimler** tekilde *el* alır ama dişil kalır: *el agua fría, el aula, el hacha* → çoğulda *las aguas*. Türkçede tanımlık olmadığı için Verbum isimleri tanımlığıyla öğretir.`, ex: [['el libro → los libros', 'kitap → kitaplar'], ['Voy al mercado.', 'Pazara gidiyorum.'], ['el agua está fría', 'su soğuk (agua dişildir!)']], q: [
    { q: 'Vengo ___ trabajo.', o: ['de el', 'del', 'de la'], a: 'del', w: 'de + el = del.' },
    { q: '___ agua (dişil, vurgulu a-)', o: ['La', 'El', 'Lo'], a: 'El', w: 'Vurgulu a- ile başlayan dişil isimler tekilde el alır: el agua fría.' } ] },
  { id: 'gender-plural', lvl: 'A1', t: 'Género y plural', tt: 'Cinsiyet ve çoğul', body: `**-o** genelde eril, **-a** dişil. Dişil olanlar: *-ción, -sión, -dad, -tad, -tud* (*la canción, la ciudad, la libertad*). Eril istisnalar: Yunanca kökenli **-ma** (*el problema, el tema, el idioma, el sistema*), *el día, el mapa*. Dişil istisnalar: *la mano, la foto, la moto, la radio*.

Çoğul: ünlüden sonra **-s** (*casa → casas*), ünsüzden sonra **-es** (*ciudad → ciudades*), **-z → -ces** (*luz → luces, vez → veces*). Vurgu korunur: *joven → jóvenes, canción → canciones* (aksan düşer).`, ex: [['el problema → los problemas', 'sorun → sorunlar'], ['la luz → las luces', 'ışık → ışıklar'], ['la canción → las canciones', 'şarkı → şarkılar']], q: [
    { q: '___ problema', o: ['el', 'la'], a: 'el', w: '-ma ile biten Yunanca kökenli kelimeler eril.' },
    { q: 'la vez → las ___', o: ['vezes', 'veces', 'vezs'], a: 'veces', w: '-z → -ces.' },
    { q: '___ mano', o: ['el', 'la'], a: 'la', w: 'mano dişil (istisna).' } ] },
  { id: 'ser-estar', lvl: 'A1', t: 'Ser y estar', tt: 'ser ve estar (iki "olmak")', body: `Türkçedeki "-dır/-dir" İspanyolcada iki fiile ayrılır:
- **ser**: kimlik, meslek, milliyet, kalıcı özellik, saat/tarih, olayın yeri, malzeme — *Soy ingeniero. Es alta. Son las tres. La fiesta es en mi casa.*
- **estar**: geçici durum, ruh hâli, **kişi/nesnenin yeri**, sonuç durumu, *estar + gerundio* — *Estoy cansado. Madrid está en España. La puerta está abierta. Estoy leyendo.*

Anlam değiştiren sıfatlar: *ser listo* (zeki) / *estar listo* (hazır); *ser aburrido* (sıkıcı) / *estar aburrido* (sıkılmış); *ser rico* (zengin) / *estar rico* (lezzetli); *ser malo* (kötü) / *estar malo* (hasta).`, ex: [['Soy de Estambul, pero estoy en Madrid.', "İstanbulluyum ama Madrid'deyim."], ['La sopa está rica.', 'Çorba lezzetli.'], ['El concierto es en el parque.', 'Konser parkta (olay yeri → ser).']], q: [
    { q: 'Mi hermano ___ médico.', o: ['es', 'está'], a: 'es', w: 'Meslek → ser.' },
    { q: 'Hoy ___ muy cansada.', o: ['soy', 'estoy'], a: 'estoy', w: 'Geçici durum → estar.' },
    { q: 'La boda ___ en Sevilla.', o: ['es', 'está'], a: 'es', w: 'Olayın gerçekleştiği yer → ser.' },
    { q: 'Ya ___ listos, podemos salir.', o: ['somos', 'estamos'], a: 'estamos', w: 'estar listo = hazır olmak.' } ] },
  { id: 'pron', lvl: 'A1', t: 'Pronombres y tratamiento', tt: 'Zamirler ve hitap (tú, usted, vos, vosotros)', body: `**yo, tú, él/ella/usted, nosotros/-as, vosotros/-as, ellos/ellas/ustedes**. Türkçe gibi özne çoğu zaman düşer: *Hablo español.*

**Bölgesel hitap — Verbum'da tercihinizi ayarlardan seçebilirsiniz:**
- **İspanya**: *tú* (samimi), *usted* (resmî), çoğulda **vosotros** (samimi) / **ustedes** (resmî).
- **Latin Amerika**: çoğulda yalnız **ustedes** (samimi ve resmî); *vosotros* kullanılmaz.
- **Voseo**: Arjantin, Uruguay, Paraguay ve Orta Amerika'nın büyük kısmında *tú* yerine **vos**: *vos hablás, vos tenés, vos sos* (vurgu son hecede). Şili ve diğer bölgelerde farklı voseo biçimleri vardır.
*usted/ustedes* 3. kişi fiil alır: *¿Usted habla inglés?*`, ex: [['¿Vosotros sois de aquí? (İspanya)', 'Siz buralı mısınız?'], ['¿Ustedes son de aquí? (Lat. Amerika)', 'Siz buralı mısınız?'], ['Vos sos muy amable. (Rioplatense)', 'Çok naziksin.']], q: [
    { q: 'Meksika\'da arkadaş grubuna "siz": ___', o: ['vosotros', 'ustedes', 'vos'], a: 'ustedes', w: 'Latin Amerika\'da çoğul hitap ustedes.' },
    { q: '"vos tenés" hangi bölgeye özgü?', o: ['Madrid', 'Buenos Aires', 'Ciudad de México'], a: 'Buenos Aires', w: 'Rioplatense voseo.' } ] },
  { id: 'presente', lvl: 'A1', t: 'El presente', tt: 'Şimdiki/geniş zaman', body: `**-ar**: hablo, hablas, habla, hablamos, habláis, hablan · **-er**: como, comes, come, comemos, coméis, comen · **-ir**: vivo, vives, vive, vivimos, vivís, viven.

**Kök değişimi** (vurgulu hecede): e → **ie** (*querer → quiero*, ama *queremos*), o → **ue** (*poder → puedo*), e → **i** (*pedir → pido*). nosotros/vosotros değişmez — "bot kuralı". 1. tekil düzensizleri: *tengo, hago, pongo, salgo, digo, vengo, conozco, sé, doy, veo*.`, ex: [['¿Dónde vives?', 'Nerede oturuyorsun?'], ['Quiero un café, pero no puedo dormir después.', 'Kahve istiyorum ama sonra uyuyamıyorum.'], ['Salgo a las ocho.', 'Sekizde çıkıyorum.']], q: [
    { q: 'Yo ___ (poder) ir mañana.', o: ['podo', 'puedo', 'pudo'], a: 'puedo', w: 'o → ue.' },
    { q: 'Nosotros ___ (querer) viajar.', o: ['queremos', 'quieremos', 'quierimos'], a: 'queremos', w: 'nosotros\'ta kök değişmez.' },
    { q: 'Yo ___ (hacer) los deberes.', a: ['hago'], w: '1. tekil düzensiz: hago.' } ] },
  { id: 'gustar', lvl: 'A2', t: 'Gustar y verbos similares', tt: 'gustar türü fiiller', body: `*gustar* "hoşa gitmek" demektir: **beğenilen şey öznedir**, beğenen kişi dolaylı nesnedir — tıpkı Türkçedeki "**bana** hoş geliyor" gibi: *Me gusta el café* (kahve bana hoş gelir), *Me gustan los libros* (kitaplar → çoğul fiil). Vurgu: *A mí me gusta, ¿y a ti?*

Aynı yapı: *encantar* (bayılmak), *interesar, molestar, doler (me duele la cabeza), faltar, quedar (me quedan dos euros), parecer (me parece bien)*.`, ex: [['Nos encanta viajar.', 'Seyahat etmeye bayılıyoruz.'], ['Me duelen los pies.', 'Ayaklarım ağrıyor.'], ['¿Te parece bien a las seis?', 'Altı uygun mu?']], q: [
    { q: 'Me ___ las películas españolas.', o: ['gusta', 'gustan', 'gusto'], a: 'gustan', w: 'Özne çoğul (las películas) → gustan.' },
    { q: 'A Carlos ___ duele la espalda.', o: ['le', 'lo', 'se'], a: 'le', w: 'Dolaylı nesne: le.' } ] },
  { id: 'pron-obj', lvl: 'B1', t: 'Pronombres de objeto', tt: 'Nesne zamirleri', body: `Doğrudan: **me, te, lo/la, nos, os, los/las**. Dolaylı: **me, te, le, nos, os, les**. Sıra: dolaylı + doğrudan; **le/les + lo/la → se lo/se la**: *Le doy el libro → **Se lo** doy* (Ona onu veriyorum). Mastar, ulaç ve olumlu emirde sona eklenir: *Quiero verlo. Estoy haciéndolo. ¡Dímelo!* (aksan gerekirse eklenir).

**leísmo**: İspanya'nın bazı bölgelerinde erkek kişi için doğrudan nesnede *le* kullanılır (*le vi = onu gördüm*); RAE bunu erkek tekil kişi için kabul eder. Latin Amerika'da *lo vi* yaygındır.`, ex: [['¿Conoces a Ana? Sí, la conozco.', "Ana'yı tanıyor musun? Evet, tanıyorum."], ['¿Me prestas el coche? — Sí, te lo presto.', 'Arabanı ödünç verir misin? — Evet, veririm.'], ['Dáselo a tu padre.', 'Onu babana ver.']], q: [
    { q: 'Le doy las llaves. → ___ doy.', o: ['Le las', 'Se las', 'Las le'], a: 'Se las', w: 'le + las → se las.' },
    { q: 'Quiero comprar el libro. → Quiero ___.', o: ['comprarlo', 'lo comprar', 'comprarle'], a: 'comprarlo', w: 'Mastar + zamir bitişik (ya da "lo quiero comprar").' } ] },
  { id: 'reflexive', lvl: 'A2', t: 'Verbos reflexivos', tt: 'Dönüşlü fiiller', body: `*levantarse, ducharse, llamarse, acostarse, sentirse, irse*: zamir öznenin kendisini gösterir: *me levanto, te levantas, se levanta, nos levantamos, os levantáis, se levantan*. Bazı fiiller dönüşlüyken anlam değiştirir: *ir* (gitmek) / *irse* (ayrılmak), *dormir / dormirse* (uyuyakalmak), *llevar / llevarse bien* (iyi geçinmek).`, ex: [['Me llamo Elif.', 'Adım Elif.'], ['Nos vamos ya.', 'Artık gidiyoruz.'], ['Me llevo bien con mis compañeros.', 'İş arkadaşlarımla iyi geçinirim.']], q: [
    { q: 'Ellos ___ (acostarse) tarde.', o: ['se acuestan', 'se acostan', 'acuestan'], a: 'se acuestan', w: 'o → ue + se.' } ] },
  { id: 'por-para', lvl: 'B1', t: 'Por y para', tt: 'por ve para', body: `**para** → hedef, amaç, alıcı, son tarih, yön, görüş: *Estudio para aprobar. Este regalo es para ti. Lo necesito para el lunes. Salgo para Madrid. Para mí, es fácil.*
**por** → neden, araç, içinden/boyunca geçiş, süre, değiş-tokuş, edilgen yapıda eden: *Lo hice por ti* (senin yüzünden/senin için — neden). *Paseamos por el parque. Te llamo por teléfono. Lo compré por diez euros. Fue escrito por Cervantes.*

Kısayol: *para* = "-mek için / -e doğru" (ileriye bakar); *por* = "yüzünden / aracılığıyla / -den geçerek".`, ex: [['Gracias por todo.', 'Her şey için teşekkürler (neden).'], ['El informe es para mañana.', 'Rapor yarına (son tarih).'], ['Viajamos por toda Andalucía.', "Bütün Endülüs'ü dolaştık."]], q: [
    { q: 'Trabajo ___ ganar dinero.', o: ['por', 'para'], a: 'para', w: 'Amaç → para.' },
    { q: 'Gracias ___ tu ayuda.', o: ['por', 'para'], a: 'por', w: 'Neden → por.' },
    { q: 'El Quijote fue escrito ___ Cervantes.', o: ['por', 'para'], a: 'por', w: 'Edilgen yapıda eden → por.' } ] },
  { id: 'preterito', lvl: 'A2', t: 'Pretérito perfecto e indefinido', tt: 'İki geçmiş: he hablado / hablé', body: `**Pretérito perfecto** (*he hablado*): İspanya'da **bugün, bu hafta, bu yıl** gibi henüz bitmemiş zaman dilimleri ve deneyim için: *Hoy he comido paella. ¿Has estado en México?*
**Pretérito indefinido** (*hablé, comí, viví*): bitmiş zaman: *Ayer comí paella. En 2019 viajé a Perú.*

**Bölgesel fark**: Latin Amerika'nın çoğunda ve Kanarya Adaları'nda bugün için de genellikle indefinido kullanılır: *Hoy comí paella.* Her ikisi de doğrudur; Verbum bölge tercihinize göre örnek gösterir.

Düzensiz indefinido: *ser/ir → fui, fue, fueron; tener → tuve; estar → estuve; hacer → hice, hizo; poder → pude; poner → puse; decir → dije, dijeron; venir → vine; querer → quise*.`, ex: [['Esta mañana he ido al médico. (İsp.)', 'Bu sabah doktora gittim.'], ['Esta mañana fui al médico. (Lat. Am.)', 'Bu sabah doktora gittim.'], ['Cervantes murió en 1616.', "Cervantes 1616'da öldü."]], q: [
    { q: 'Ayer ___ (yo, ir) al cine.', o: ['he ido', 'fui', 'iba'], a: 'fui', w: '"ayer" bitmiş zaman → indefinido.' },
    { q: 'Ella ___ (hacer) la tarta.', o: ['hizo', 'hació', 'hice'], a: 'hizo', w: 'hacer → hice, hiciste, hizo.' } ] },
  { id: 'imperfecto', lvl: 'A2', t: 'El pretérito imperfecto', tt: 'Hikâye geçmişi', body: `Geçmişte **alışkanlık, betimleme, arka plan, süreklilik**: *-aba* (*hablaba*), *-ía* (*comía, vivía*). Yalnız üç düzensiz: *ser → era, ir → iba, ver → veía*.

İndefinido ile birlikte: *Llovía y hacía frío. De repente, sonó el teléfono.* (Yağmur yağıyordu ve hava soğuktu. Birden telefon çaldı.) İlk iki fiil sahneyi kurar; *sonó* olayı ilerletir.`, ex: [['De niño, jugaba al fútbol todos los días.', 'Çocukken her gün futbol oynardım.'], ['Eran las diez cuando llegó.', 'O geldiğinde saat ondu.']], q: [
    { q: 'Cuando era joven, ___ (vivir) en Bilbao.', o: ['viví', 'vivía', 'he vivido'], a: 'vivía', w: 'Geçmişte süren durum → imperfecto.' },
    { q: 'Leía cuando ___ (llamar) mi madre.', o: ['llamaba', 'llamó', 'ha llamado'], a: 'llamó', w: 'Arka plandaki tek seferlik olay → indefinido.' } ] },
  { id: 'futuro', lvl: 'A2', t: 'Futuro y condicional', tt: 'Gelecek ve şart', body: `**ir a + mastar** konuşmada en yaygın gelecek: *Voy a estudiar.* **Futuro simple**: mastar + *-é, -ás, -á, -emos, -éis, -án* (*hablaré*). Düzensiz kökler: *tendr-, pondr-, saldr-, vendr-, podr-, sabr-, querr-, har-, dir-, habr-*. Ayrıca tahmin: *Serán las ocho* (saat sekiz olmalı).

**Condicional**: aynı kök + *-ía*: *hablaría, tendría, haría*. Kibar istek (*¿Podría ayudarme?*), tavsiye (*Yo que tú, lo haría*), geçmiş tahmin (*Serían las diez* — saat on olmalıydı).`, ex: [['Mañana va a llover.', 'Yarın yağmur yağacak.'], ['¿Qué hora será?', 'Saat kaç acaba?'], ['Me gustaría reservar una mesa.', 'Bir masa ayırtmak isterim.']], q: [
    { q: 'El año que viene ___ (tener) más tiempo.', o: ['teneré', 'tendré', 'tenré'], a: 'tendré', w: 'tener → tendr-.' },
    { q: 'Kibar: ¿___ (poder) usted repetirlo?', o: ['Puede', 'Podría', 'Pudo'], a: 'Podría', w: 'Condicional = kibar istek.' } ] },
  { id: 'subj-pres', lvl: 'B1', t: 'Presente de subjuntivo', tt: 'Dilek kipi (subjuntivo)', body: `Kural: istek, duygu, şüphe, değer yargısı + **que** + farklı özne: *Quiero que vengas. Me alegra que estés aquí. Es importante que lo sepas. Dudo que llegue a tiempo.* Ayrıca *cuando* + gelecek: *Cuando llegues, llámame* (geldiğinde ara — **cuando llegarás** ✗).

**creer/pensar que**: olumluda indicativo (*Creo que tiene razón*), olumsuzda subjuntivo (*No creo que tenga razón*) — İtalyancadan farklı!

Yapılış: 1. tekil şimdiki zamandan -o atılır, karşı ünlü eklenir: *hablar → hable, comer → coma, tener (tengo) → tenga, hacer → haga*. Düzensiz: *ser → sea, ir → vaya, estar → esté, saber → sepa, haber → haya, dar → dé*.`, ex: [['Espero que te guste.', 'Umarım hoşuna gider.'], ['Ojalá haga buen tiempo.', 'Keşke hava güzel olsa.'], ['No creo que sea verdad.', 'Doğru olduğunu sanmıyorum.']], q: [
    { q: 'Quiero que tú ___ (venir) a la fiesta.', o: ['vienes', 'vengas', 'vendrás'], a: 'vengas', w: 'querer que + farklı özne → subjuntivo.' },
    { q: 'Creo que ___ (ser) una buena idea.', o: ['es', 'sea'], a: 'es', w: 'Olumlu creer que → indicativo.' },
    { q: 'Cuando ___ (terminar), te llamo.', o: ['termino', 'termine', 'terminaré'], a: 'termine', w: 'cuando + gelecek anlam → subjuntivo.' } ] },
  { id: 'subj-imp', lvl: 'B2', t: 'Imperfecto de subjuntivo y condicionales', tt: 'Geçmiş dilek kipi ve şart cümleleri', body: `Yapılış: indefinido 3. çoğuldan *-ron* atılır + **-ra** ya da **-se** (ikisi de doğru; *-ra* daha yaygın): *hablaron → hablara/hablase, tuvieron → tuviera, fueron → fuera*.

**Şart cümleleri:**
1. *Si tengo tiempo, iré.* (gerçek)
2. *Si tuviera tiempo, iría.* (şimdi gerçekdışı)
3. *Si hubiera tenido tiempo, habría ido.* (geçmişte gerçekleşmemiş)

**si**'den sonra futuro ya da condicional gelmez: *si tendría* ✗. Ayrıca: *Me pidió que lo ayudara. Ojalá pudiera.*`, ex: [['Si fuera rico, viajaría por el mundo.', 'Zengin olsam dünyayı gezerdim.'], ['Si me lo hubieras dicho, te habría ayudado.', 'Bana söyleseydin sana yardım ederdim.'], ['Me dijo que esperara.', 'Beklememi söyledi.']], q: [
    { q: 'Si ___ (tener) dinero, compraría una casa.', o: ['tendría', 'tuviera', 'tengo'], a: 'tuviera', w: 'si + imperfecto de subjuntivo.' },
    { q: 'Si hubiéramos salido antes, ___ (llegar) a tiempo.', o: ['llegaríamos', 'habríamos llegado', 'llegábamos'], a: 'habríamos llegado', w: 'Geçmiş gerçekdışı: condicional compuesto.' } ] },
  { id: 'imperativo', lvl: 'A2', t: 'El imperativo', tt: 'Emir kipi', body: `**tú** olumlu: 3. tekil şimdiki zaman (*habla, come, escribe*); düzensiz: *ven, ten, pon, sal, haz, di, ve, sé*. **vosotros**: mastarın -r'si → -d (*hablad, comed*). **usted/ustedes**: subjuntivo (*hable, coman*). **Olumsuz emir** her kişide subjuntivo: *¡No hables! ¡No comáis!*

Zamirler olumlu emre bitişir (aksan korunur): *¡Dímelo! ¡Siéntese!* Olumsuzda önce gelir: *¡No me lo digas!* **Voseo** emri: *hablá, comé, vení, decí*.`, ex: [['Pasa, pasa, siéntate.', 'Gir, gir, otur.'], ['No te preocupes.', 'Endişelenme.'], ['Vení acá. (Rioplatense)', 'Buraya gel.']], q: [
    { q: 'tú, olumsuz: "hablar" → ¡No ___!', o: ['habla', 'hables', 'hablar'], a: 'hables', w: 'Olumsuz emir = subjuntivo.' },
    { q: 'tú: "venir" → ¡___ aquí!', o: ['Viene', 'Ven', 'Venga'], a: 'Ven', w: 'Düzensiz tú emri: ven.' } ] },
  { id: 'perifrasis', lvl: 'B1', t: 'Perífrasis verbales', tt: 'Fiil kalıpları', body: `*estar + gerundio* (sürmekte olan): *Estoy trabajando.* · *llevar + süre + gerundio* (-dır yapıyor): *Llevo dos años estudiando español.* · *acabar de + mastar* (az önce): *Acabo de llegar.* · *volver a + mastar* (yeniden): *Volvió a llamar.* · *dejar de* (bırakmak): *Dejé de fumar.* · *tener que / hay que* (zorunluluk) · *seguir + gerundio* (devam etmek).`, ex: [['Acabo de comer.', 'Az önce yemek yedim.'], ['Llevo tres horas esperando.', 'Üç saattir bekliyorum.'], ['Hay que tener paciencia.', 'Sabırlı olmak gerekir.']], q: [
    { q: '"Az önce geldim" → ___ llegar.', o: ['Acabo de', 'Dejo de', 'Vuelvo a'], a: 'Acabo de', w: 'acabar de = az önce.' } ] },
  { id: 'relativos', lvl: 'B2', t: 'Oraciones de relativo', tt: 'İlgi cümleleri', body: `**que** en yaygın: *El libro que leí.* Edattan sonra: **el/la que, los/las que, el cual, quien**: *La persona con quien hablé. El motivo por el cual vine.* **lo que** = "-diği şey": *Lo que dices es interesante.* **cuyo/-a** (-in … sı): *El autor cuya obra estudiamos.* Belirsiz önce gelen isimde subjuntivo: *Busco un piso que tenga terraza* (öyle bir daire var mı bilmiyorum).`, ex: [['Lo que más me gusta es el mar.', 'En çok sevdiğim şey deniz.'], ['Necesito a alguien que hable chino.', 'Çince konuşan birine ihtiyacım var.']], q: [
    { q: '___ importa es la intención.', o: ['Que', 'Lo que', 'El que'], a: 'Lo que', w: '"-diği şey" → lo que.' },
    { q: 'Busco un hotel que ___ (tener) piscina.', o: ['tiene', 'tenga'], a: 'tenga', w: 'Varlığı belirsiz önce gelen → subjuntivo.' } ] },
  { id: 'pasiva', lvl: 'B2', t: 'Pasiva y se impersonal', tt: 'Edilgen ve se', body: `**ser + ortaç (+ por)**: yazı dilinde, özellikle haberde: *El puente fue construido en 1890.* Günlük dilde **se** tercih edilir: *Se venden pisos. Aquí se habla inglés. Se dice que…* (Denir ki…). Sonuç durumu: **estar + ortaç**: *La tienda está cerrada.*`, ex: [['Se busca camarero.', 'Garson aranıyor.'], ['La ley fue aprobada por el Congreso.', 'Yasa Kongre tarafından onaylandı.']], q: [
    { q: 'Aquí ___ (vender) entradas.', o: ['se vende', 'se venden', 'venden se'], a: 'se venden', w: 'Edilgen se: fiil özneyle (entradas) uyuşur.' } ] },
  { id: 'estilo', lvl: 'B2', t: 'Estilo indirecto', tt: 'Dolaylı anlatım', body: `Geçmişte aktarırken zaman kayar: *"Estoy cansado" → Dijo que estaba cansado. "Iré" → Dijo que iría. "He terminado" → Dijo que había terminado.* Emir/istek subjuntivo olur: *"Ven" → Me dijo que fuera.* Sorular: *Me preguntó si venía. Me preguntó dónde vivía.*`, ex: [['Me dijo que me llamaría.', 'Beni arayacağını söyledi.'], ['Le pregunté si quería venir.', 'Gelmek isteyip istemediğini sordum.']], q: [
    { q: '"Vuelve pronto" → Me pidió que ___ pronto.', o: ['vuelvo', 'volviera', 'volverá'], a: 'volviera', w: 'Geçmişte aktarılan istek → imperfecto de subjuntivo.' } ] },
  { id: 'conectores', lvl: 'B2', t: 'Conectores del discurso', tt: 'Söylem bağlaçları', body: `Ekleme: *además, asimismo, incluso*. Karşıtlık: *sin embargo, no obstante, en cambio, mientras que*. Taviz: *aunque, a pesar de que, si bien*. Neden: *porque, ya que, puesto que, como* (cümle başında). Sonuç: *por lo tanto, por consiguiente, así que*. Toparlama: *en resumen, en definitiva, en conclusión*.

**aunque**: olgu → indicativo (*Aunque llueve, salgo* — yağıyor ama çıkıyorum); varsayım → subjuntivo (*Aunque llueva, saldré* — yağsa bile).`, ex: [['Como no venías, me fui.', 'Gelmediğin için gittim.'], ['Si bien es caro, merece la pena.', 'Pahalı olsa da değer.']], q: [
    { q: '___ no tenía dinero, no compró nada. (cümle başı neden)', o: ['Porque', 'Como', 'Aunque'], a: 'Como', w: 'Cümle başında neden: como.' } ] },
  { id: 'acentos', lvl: 'A2', t: 'La acentuación', tt: 'Vurgu ve aksan işareti', body: `Kural: ünlü, **-n** veya **-s** ile biten kelimeler sondan ikinci heceden vurgulanır (*casa, hablan*); diğer ünsüzlerle bitenler son heceden (*ciudad, hablar*). Kurala uymayanlar **tilde** (´) alır: *café, canción, árbol, médico*.

Tilde anlam da ayırır (**tilde diacrítica**): *tú* (sen) / *tu* (senin), *él* (o) / *el* (tanımlık), *sí* (evet) / *si* (eğer), *más* (daha) / *mas* (ama, eski), *sé* (biliyorum) / *se*. Soru kelimeleri: *¿Qué? ¿Dónde? ¿Cómo?* Verbum dikte alıştırmalarında eksik aksanı ayrı bir hata türü olarak gösterir.`, ex: [['Tú y tu hermano.', 'Sen ve kardeşin.'], ['Sí, si quieres.', 'Evet, istersen.']], q: [
    { q: '"Sen" hangisi?', o: ['tu', 'tú'], a: 'tú', w: 'Kişi zamiri tú aksanlı; iyelik tu aksansız.' },
    { q: 'Hangisi aksan ister?', o: ['arbol', 'casa', 'hablan'], a: 'arbol', w: '-l ile biten ve sondan ikinci heceden vurgulanan: árbol.' } ] },
];
