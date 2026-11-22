// Curriculum skeletons. Short definitions here are Verbum's own wording of standard
// rhetorical terminology (provenance C: general knowledge). Book-grounded lessons from the
// user's library (Forsyth, Heinrichs, Gallo, Fleming…) are added as separate modules and
// carry their own source references.

export const CLASSICAL = [
  { id: 'ethos', name: 'Ethos', tr: 'Konuşmacının karakterine ve güvenilirliğine dayanan ikna.', en: 'Persuasion through the speaker’s character and credibility.' },
  { id: 'pathos', name: 'Pathos', tr: 'Dinleyicinin duygularına seslenerek ikna.', en: 'Persuasion through the audience’s emotions.' },
  { id: 'logos', name: 'Logos', tr: 'Akıl yürütme, kanıt ve tutarlılıkla ikna.', en: 'Persuasion through reasoning, evidence and consistency.' },
  { id: 'kairos', name: 'Kairos', tr: 'Doğru anı ve uygun bağlamı seçme sanatı.', en: 'The art of the right moment and fitting context.' },
  { id: 'inventio', name: 'Inventio', tr: 'Buluş: ne söyleneceğini, hangi argümanların kullanılacağını bulmak.', en: 'Invention: finding what to say and which arguments to use.' },
  { id: 'dispositio', name: 'Dispositio', tr: 'Düzenleme: argümanları etkili bir sıraya koymak.', en: 'Arrangement: ordering arguments for effect.' },
  { id: 'elocutio', name: 'Elocutio', tr: 'Üslup: kelime seçimi ve ifade biçimi.', en: 'Style: word choice and manner of expression.' },
  { id: 'memoria', name: 'Memoria', tr: 'Hafıza: konuşmayı akılda tutma teknikleri.', en: 'Memory: techniques for holding a speech in mind.' },
  { id: 'pronuntiatio', name: 'Pronuntiatio', tr: 'Sunuş: ses, tempo, beden dili.', en: 'Delivery: voice, pace and body language.' },
];

export const DEVICES = [
  { id: 'antithesis', name: 'Antithesis', trName: 'Tezat (karşıtlık)', tr: 'Zıt fikirleri dengeli, paralel yapıda yan yana koymak.', en: 'Placing contrasting ideas side by side in balanced, parallel form.' },
  { id: 'anaphora', name: 'Anaphora', trName: 'Baş tekrarı', tr: 'Ardışık cümle ya da bölümlerin başında aynı kelimeyi tekrarlamak.', en: 'Repeating the same word or phrase at the start of successive clauses.' },
  { id: 'epistrophe', name: 'Epistrophe', trName: 'Son tekrarı', tr: 'Ardışık cümlelerin sonunda aynı kelimeyi tekrarlamak.', en: 'Repeating the same word or phrase at the end of successive clauses.' },
  { id: 'chiasmus', name: 'Chiasmus', trName: 'Çapraz yapı', tr: 'İkinci yarıda öğelerin sırasını tersine çevirerek ayna etkisi kurmak.', en: 'Reversing the order of elements in the second half to create a mirror.' },
  { id: 'parallelism', name: 'Parallelism', trName: 'Koşut yapı', tr: 'Benzer fikirleri aynı dil yapısıyla ifade etmek.', en: 'Expressing related ideas in the same grammatical form.' },
  { id: 'tricolon', name: 'Tricolon', trName: 'Üçleme', tr: 'Üç paralel öğeden oluşan ritmik dizi.', en: 'A rhythmic series of three parallel elements.' },
  { id: 'asyndeton', name: 'Asyndeton', trName: 'Bağlaçsız sıralama', tr: 'Bağlaçları atarak hız ve vurgu kazanmak.', en: 'Omitting conjunctions for speed and punch.' },
  { id: 'polysyndeton', name: 'Polysyndeton', trName: 'Çok bağlaçlı sıralama', tr: 'Bağlaçları çoğaltarak birikim ve ağırlık hissi vermek.', en: 'Multiplying conjunctions to build accumulation and weight.' },
  { id: 'rhetorical-question', name: 'Rhetorical question', trName: 'Retorik soru', tr: 'Cevap beklemeden düşündürmek ya da vurgulamak için sorulan soru.', en: 'A question asked for effect rather than for an answer.' },
  { id: 'metaphor', name: 'Metaphor', trName: 'İstiare / eğretileme', tr: 'Bir şeyi başka bir şeymiş gibi anlatarak anlam aktarmak.', en: 'Describing one thing as if it were another to transfer meaning.' },
  { id: 'analogy', name: 'Analogy', trName: 'Analoji', tr: 'Bilinmeyeni bilinene benzeterek açıklamak.', en: 'Explaining the unfamiliar by likeness to the familiar.' },
  { id: 'understatement', name: 'Understatement', trName: 'Hafife alma', tr: 'Bilerek olduğundan küçük söyleyerek vurgu yaratmak.', en: 'Deliberately saying less to create emphasis.' },
  { id: 'litotes', name: 'Litotes', trName: 'Olumsuzla olumlama', tr: 'Bir şeyi zıddını olumsuzlayarak söylemek (“fena değil”).', en: 'Affirming by negating the opposite (“not bad”).' },
  { id: 'hyperbole', name: 'Hyperbole', trName: 'Mübalağa', tr: 'Bilinçli abartı.', en: 'Deliberate exaggeration.' },
  { id: 'irony', name: 'Irony', trName: 'İroni', tr: 'Söylenenle kastedilen arasındaki bilinçli fark.', en: 'A deliberate gap between what is said and what is meant.' },
  { id: 'concession', name: 'Concession', trName: 'Kabullenme (taviz)', tr: 'Karşı tarafın haklı bir noktasını kabul edip asıl iddiayı güçlendirmek.', en: 'Granting an opposing point to strengthen your main claim.' },
  { id: 'reframing', name: 'Reframing', trName: 'Yeniden çerçeveleme', tr: 'Aynı olguyu farklı bir bakış açısıyla sunmak.', en: 'Presenting the same fact through a different lens.' },
  { id: 'contrast', name: 'Contrast', trName: 'Kontrast', tr: 'İki durumu yan yana koyup farkı görünür kılmak.', en: 'Juxtaposing two states so the difference becomes visible.' },
  { id: 'repetition', name: 'Strategic repetition', trName: 'Stratejik tekrar', tr: 'Ana fikri bilinçli aralıklarla tekrar ederek akılda bırakmak.', en: 'Returning to the key idea at deliberate intervals.' },
  { id: 'narrative', name: 'Narrative framing', trName: 'Anlatı çerçevesi', tr: 'Mesajı bir hikâye yapısının içine yerleştirmek.', en: 'Placing the message inside a story structure.' },
];

export const TRANSFORMS = [
  ['concise', 'Daha kısa', 'More concise'], ['elegant', 'Daha zarif', 'More elegant'], ['persuasive', 'Daha ikna edici', 'More persuasive'],
  ['diplomatic', 'Daha diplomatik', 'More diplomatic'], ['intellectual', 'Daha entelektüel', 'More intellectual'], ['conversational', 'Daha sohbet havasında', 'More conversational'],
  ['authoritative', 'Daha otoriter', 'More authoritative'], ['literary', 'Daha edebî', 'More literary'], ['restrained', 'Daha ölçülü', 'More restrained'], ['assertive', 'Daha kararlı', 'More assertive'],
];

export const ELOQUENCE_DRILLS = [
  { id: 'explain30', tr: 'Bu kavramı 30 saniyede anlat.', en: 'Explain this concept in 30 seconds.', needs: 'topic', timed: 30 },
  { id: 'fewer', tr: 'Aynı fikri daha az kelimeyle ifade et.', en: 'Express the same idea using fewer words.', needs: 'text' },
  { id: 'diplomatic', tr: 'Bu cümleyi daha diplomatik hâle getir.', en: 'Make this sentence more diplomatic.', needs: 'text' },
  { id: 'nonspecialist', tr: 'Bu fikri zeki ama uzman olmayan birine anlat.', en: 'Explain this idea to an intelligent non-specialist.', needs: 'topic' },
  { id: 'memorable', tr: 'Sıradan bir gözlemi akılda kalıcı bir cümleye dönüştür.', en: 'Turn an ordinary observation into a memorable sentence.', needs: 'text' },
  { id: 'defend', tr: 'Kanıtı abartmadan bir pozisyonu savun.', en: 'Defend a position without overstating the evidence.', needs: 'topic' },
  { id: 'bothsides', tr: 'Bir anlaşmazlığın iki tarafını da adil biçimde sun.', en: 'Present both sides of a disagreement fairly.', needs: 'topic' },
  { id: 'precise', tr: 'Muğlak ifadeleri kesin terimlerle değiştir.', en: 'Replace vague language with precise terminology.', needs: 'text' },
  { id: 'analogy', tr: 'Bu fikri bir analojiyle açıkla.', en: 'Explain this idea through an analogy.', needs: 'topic' },
  { id: 'story', tr: 'Bu fikri 1 dakikalık bir hikâyeyle anlat.', en: 'Tell this idea as a one-minute story.', needs: 'topic', timed: 60 },
];

export const SPEAKING_TOPICS = {
  tr: ['Neden bazı fikirler yayılır da bazıları unutulur?', 'İyi bir soru sormanın önemi', 'Para ile zaman arasındaki ilişki', 'Bir şehri sevmeye değer kılan şey', 'Risk almak ile kumar arasındaki fark', 'Dürüstlük ile nezaket çatıştığında', 'Bir dili bilmek ile bir dili konuşmak', 'Sabrın stratejik değeri', 'Merakın öğrenmedeki rolü', 'Başarısızlıktan öğrenmek mümkün mü?'],
  en: ['Why some ideas spread and others vanish', 'The value of asking a good question', 'The relationship between money and time', 'What makes a city worth loving', 'The difference between taking a risk and gambling', 'When honesty and kindness collide', 'Knowing a language versus speaking it', 'The strategic value of patience', 'The role of curiosity in learning', 'Can we really learn from failure?'],
};

export const SCENARIOS = [
  { id: 'first-meeting', tr: 'İlk tanışma', en: 'First meeting', bgTr: 'Bir arkadaşınızın davetinde ilk kez karşılaştığınız biriyle sohbet başlatıyorsunuz.', bgEn: 'At a friend’s dinner you start talking with someone you have never met.', goalTr: 'Doğal bir sohbet kurmak ve ortak bir ilgi alanı bulmak.', goalEn: 'Build a natural conversation and find a shared interest.', who: { tr: 'Mimar, 38 yaşında, biraz çekingen ama meraklı.', en: 'Architect, 38, a little reserved but curious.' }, level: 1 },
  { id: 'networking', tr: 'Profesyonel ağ kurma', en: 'Professional networking', bgTr: 'Bir finans konferansında, tanışmak istediğiniz kıdemli bir yöneticiyle kahve arasında karşılaşıyorsunuz.', bgEn: 'At a finance conference you meet a senior executive you want to know during the coffee break.', goalTr: 'Akılda kalmak ve takip görüşmesi için zemin hazırlamak.', goalEn: 'Be memorable and set up a follow-up meeting.', who: { tr: 'Bir bankanın strateji direktörü; meşgul, nazik ama mesafeli.', en: 'A bank’s strategy director; busy, polite but guarded.' }, level: 2 },
  { id: 'small-talk', tr: 'Küçük sohbet', en: 'Small talk', bgTr: 'Asansörde ve ardından lobide bir iş komşunuzla birkaç dakikanız var.', bgEn: 'You have a few minutes with a business neighbour in the lift and lobby.', goalTr: 'Sıcak, kısa ve doğal bir sohbet.', goalEn: 'A warm, brief, natural exchange.', who: { tr: 'Hukuk bürosunda çalışan, esprili biri.', en: 'A witty lawyer from the office upstairs.' }, level: 1 },
  { id: 'intellectual', tr: 'Entelektüel sohbet', en: 'Intellectual conversation', bgTr: 'Bir akşam yemeğinde biri yapay zekânın dili değiştirip değiştirmeyeceğini soruyor.', bgEn: 'Over dinner someone asks whether AI will change language itself.', goalTr: 'Fikrini net ve dengeli savunmak, karşı görüşü dinlemek.', goalEn: 'Defend a clear, balanced view and listen to the other side.', who: { tr: 'Dilbilim profesörü; nazik ama keskin sorular soran biri.', en: 'A linguistics professor; courteous but asks sharp questions.' }, level: 3 },
  { id: 'difficult', tr: 'Zor konuşma', en: 'Difficult conversation', bgTr: 'Bir iş ortağına, söz verdiği teslimatı üçüncü kez geciktirdiğini söylemeniz gerekiyor.', bgEn: 'You must tell a partner they have missed a promised delivery for the third time.', goalTr: 'İlişkiyi bozmadan net bir taahhüt almak.', goalEn: 'Get a firm commitment without damaging the relationship.', who: { tr: 'Savunmaya geçmeye meyilli, gururlu bir girişimci.', en: 'A proud founder who tends to get defensive.' }, level: 3 },
  { id: 'disagreement', tr: 'Anlaşmazlık', en: 'Disagreement', bgTr: 'Toplantıda bir meslektaşınız sizin önerinizi herkesin önünde eleştiriyor.', bgEn: 'In a meeting a colleague criticises your proposal in front of everyone.', goalTr: 'Sakin kalmak, haklı noktayı kabul etmek, önerini savunmak.', goalEn: 'Stay calm, concede what is fair, defend your proposal.', who: { tr: 'Kıdemli, alaycı ama zeki bir meslektaş.', en: 'A senior, sardonic but intelligent colleague.' }, level: 3 },
  { id: 'negotiation', tr: 'Pazarlık', en: 'Negotiation', bgTr: 'Bir hizmet sağlayıcıyla yıllık sözleşmenin fiyatını yeniden konuşuyorsunuz.', bgEn: 'You are renegotiating the price of an annual contract with a supplier.', goalTr: 'Güveni koruyarak daha iyi koşullar elde etmek.', goalEn: 'Win better terms while preserving trust.', who: { tr: 'Deneyimli bir satış müdürü; sıcak ama rakamlarda sert.', en: 'An experienced sales director; warm but hard on numbers.' }, level: 4 },
  { id: 'group', tr: 'Grup sohbeti', en: 'Group conversation', bgTr: 'Kalabalık bir masada sohbet tek kişinin tekelinde; siz de katılmak istiyorsunuz.', bgEn: 'At a busy table one person dominates the talk; you want to join in.', goalTr: 'Kabalık etmeden sohbete girmek ve herkesi dahil etmek.', goalEn: 'Join without rudeness and widen the circle.', who: { tr: 'Hikâye anlatmayı seven, enerjik bir ev sahibi.', en: 'An energetic host who loves telling stories.' }, level: 2 },
  { id: 'interview', tr: 'Mülakat', en: 'Interview', bgTr: 'Önemli bir pozisyon için yönetim kurulu üyeleriyle görüşüyorsunuz.', bgEn: 'You are interviewing with board members for an important role.', goalTr: 'Yetkinliği kibir olmadan göstermek.', goalEn: 'Show competence without arrogance.', who: { tr: 'Analitik, az konuşan bir yönetim kurulu üyesi.', en: 'An analytical, taciturn board member.' }, level: 4 },
  { id: 'refusal', tr: 'Diplomatik ret', en: 'Diplomatic refusal', bgTr: 'Değer verdiğiniz biri sizden zamanınızın olmadığı bir iş istiyor.', bgEn: 'Someone you value asks you for a favour you have no time for.', goalTr: 'Net ama sıcak bir “hayır” demek.', goalEn: 'Say a clear but warm “no”.', who: { tr: 'Israrcı ama iyi niyetli eski bir dost.', en: 'A persistent but well-meaning old friend.' }, level: 2 },
  { id: 'hard-question', tr: 'Zor soru', en: 'Difficult question', bgTr: 'Bir sunumdan sonra biri verilerinizin güvenilirliğini sorguluyor.', bgEn: 'After a presentation someone questions the reliability of your data.', goalTr: 'Savunmaya geçmeden, dürüst ve güven veren bir cevap.', goalEn: 'An honest, reassuring answer without defensiveness.', who: { tr: 'Şüpheci bir yatırımcı.', en: 'A sceptical investor.' }, level: 4 },
  { id: 'humour', tr: 'Mizah ve zamanlama', en: 'Humour & timing', bgTr: 'Gergin bir toplantının başında ortamı yumuşatmak istiyorsunuz.', bgEn: 'You want to ease the tension at the start of a strained meeting.', goalTr: 'Kimseyi kırmadan, doğru zamanda hafif bir mizah.', goalEn: 'Light, well-timed humour that offends no one.', who: { tr: 'Resmî, yorgun bir ekip.', en: 'A formal, tired team.' }, level: 3 },
];

export const PERSUASION_TOPICS = [
  ['social-proof', 'Sosyal kanıt', 'Social proof'], ['reciprocity', 'Karşılıklılık', 'Reciprocity'], ['commitment', 'Bağlılık ve tutarlılık', 'Commitment & consistency'],
  ['authority', 'Otorite ve güvenilirlik', 'Authority & credibility'], ['scarcity', 'Kıtlık ve aciliyet', 'Scarcity & urgency'], ['framing', 'Çerçeveleme', 'Framing'],
  ['anchoring', 'Çıpalama', 'Anchoring'], ['contrast', 'Kontrast etkisi', 'Contrast effects'], ['loss-aversion', 'Kayıptan kaçınma', 'Loss aversion'],
  ['choice', 'Seçim mimarisi', 'Choice architecture'], ['reactance', 'Psikolojik tepkisellik', 'Psychological reactance'], ['narrative', 'Anlatıyla ikna', 'Narrative persuasion'],
  ['trust', 'Güven oluşumu', 'Trust formation'], ['perspective', 'Bakış açısı alma', 'Perspective-taking'], ['objections', 'İtirazları karşılama', 'Objection handling'],
  ['negotiation', 'Pazarlıkta çerçeve', 'Negotiation framing'], ['rapport', 'Dinleme ve yakınlık', 'Listening & rapport'], ['norms', 'Sosyal normlar', 'Social norms'], ['ethics', 'Etik etki', 'Ethical influence'],
];
