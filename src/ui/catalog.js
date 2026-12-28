// v0.7 — Trader Math-style catalogue: every learning area as a card (hubs) with a module page
// ("Başlamadan önce", your statistics, "Nasıl çalışır", Start). Statistics come only from data on this
// device; nothing here is invented — an area without data says so.
import { db, kvGet, kvSet } from '../core/db.js';
import { L } from '../core/state.js';
import { dueCards } from '../srs/srs.js';

const n = async (store, index, value) => (index ? (await db.byIndex(store, index, value)).length : db.count(store));
const sess = async (kind) => db.byIndex('sessions', 'kind', kind);
async function drillStats(mod) {
  const all = (await sess('drill')).filter((s) => !mod || s.module === mod);
  if (!all.length) return [];
  const avg = Math.round(all.reduce((a, s) => a + (s.score || 0), 0) / all.length);
  return [[L('AI egzersiz seti', 'AI drill sets'), all.length], [L('Ortalama başarı', 'Average score'), avg + '%']];
}
async function lessonStats(track) {
  const done = (await kvGet('lessons:done', {})) || {};
  const ids = Object.keys(done).filter((k) => !track || k.startsWith(track + '.'));
  return ids.length ? [[L('Tamamlanan ders', 'Lessons completed'), ids.length]] : [];
}

// cat: the filter chip on the hub. mins: a typical session length (a guide, not a measurement).
export const CATALOG = {
  lessons: { hub: 'learn', cat: 'core', mins: 12, lessons: '', drill: 'lesson',
    method: ['Kısa anlatım → çözümlü örnek → sık hata → kendini dene', 'Short explanation → worked example → common mistake → self-check'],
    how: [['Bir parkur ve ders seç; dersler sırayla ama kilitsiz.', 'Pick a track and a lesson; lessons are ordered but never locked.'], ['Sezgi, kavram, çözümlü örnekler, sık hatalar ve hafıza ipucunu oku.', 'Read the intuition, concept, worked examples, common mistakes and memory hook.'], ['“Kendini dene” sorularını çöz; her cevabın gerekçesi gösterilir.', 'Answer the self-check questions; every answer is explained.'], ['İstersen AI ile derinleş ya da o dersten AI egzersizi başlat.', 'Optionally go deeper with the AI or start an AI drill from that lesson.']],
    stats: async () => lessonStats('') },
  academy: { hub: 'learn', cat: 'words', mins: 10, lessons: 'vocab', drill: 'meaning',
    method: ['Seviyeli kelime listeleri, kartlar ve geri çağırma', 'Levelled word lists, cards and recall'],
    how: [['Bir kurs ya da liste seç.', 'Pick a course or a list.'], ['Kelimeyi, anlamını ve örneğini incele; bilmediklerini karta ekle.', 'Study the word, meaning and example; add unknown ones to cards.'], ['Kartlar Tekrar’da aralıklı tekrar ile geri gelir.', 'Cards return in Review with spaced repetition.']],
    stats: async () => [[L('Kart', 'Cards'), await n('cards')]] },
  atlas: { hub: 'learn', cat: 'words', mins: 8, lessons: 'etym', drill: 'etym',
    method: ['Köken ağacı ve ilişki grafiği', 'Origin tree and relationship graph'],
    how: [['Bir kelime yaz ya da grafikte bir düğüme dokun.', 'Type a word or tap a node in the graph.'], ['Kökeni kaynağıyla (Wiktionary/TDK) gör; emin olunmayan kökenler öyle işaretlenir.', 'See the origin with its source (Wiktionary/TDK); uncertain origins are marked.'], ['Akraba kelimeleri izle ve karta ekle.', 'Follow related words and add them to cards.']],
    stats: async () => [[L('Kayıtlı sözlük girişi', 'Saved dictionary entries'), await n('lex')]] },
  rhetoric: { hub: 'learn', cat: 'write', mins: 10, lessons: 'rhetoric', drill: 'rhetoric',
    method: ['Klasik retorik ve söz sanatları, örnekle', 'Classical rhetoric and figures, by example'],
    how: [['Bir söz sanatı ya da ilke seç.', 'Pick a figure or principle.'], ['Tanımı ve örneği incele, kendi cümleni kur.', 'Study the definition and example, then write your own.'], ['Pratik Salonu ya da AI egzersiziyle tanıma alıştırması yap.', 'Practise recognising it in the Gym or an AI drill.']],
    stats: async () => [] },
  eloquence: { hub: 'learn', cat: 'write', mins: 10, lessons: 'eloquence', drill: 'eloquence',
    method: ['Cümle inceltme: önce/sonra karşılaştırması', 'Sentence refinement: before/after comparison'],
    how: [['Bir cümle yaz ya da hazır bir alıştırma seç.', 'Write a sentence or pick a ready exercise.'], ['Önerilen değişiklikleri tek tek kabul et ya da reddet.', 'Accept or reject the suggested changes one by one.'], ['Son hâli deftere kaydet.', 'Save the final version to your notebook.']],
    stats: async () => [] },
  zarif: { hub: 'learn', cat: 'words', mins: 7, lessons: 'zarif', drill: 'zarif',
    method: ['Günlük sözlerin TDK’de denetlenmiş şık karşılıkları', 'TDK-checked refined alternatives to everyday words'],
    how: [['Bağlaç, fiil ya da zamir kategorisinden bir söz seç.', 'Pick an item from connectors, verbs or pronouns.'], ['Karşılıkları üslup etiketiyle (günlük, yazı, resmî, edebî) incele.', 'Study the alternatives with their register label.'], ['Testte doğru karşılığı seç; stüdyoda kendi cümlende dene.', 'Choose the right one in the test; try it in your own sentence in the studio.']],
    stats: async () => [] },
  drills: { hub: 'practice', cat: 'core', mins: 8, lessons: '', drill: '',
    method: ['AI’ın senin için ürettiği, puanlanan egzersiz setleri', 'Scored exercise sets the AI builds for you'],
    how: [['Bir egzersiz modülü seç.', 'Pick a drill module.'], ['Soru sayısını, zorluğu ve soru türünü ayarla, “Başla”ya bas.', 'Set the number of questions, difficulty and question type, then press Start.'], ['Her cevaptan sonra gerekçeyi oku; “Neden?” ile koça sor.', 'Read the explanation after every answer; ask the coach with “Why?”.'], ['Sonunda yanlışlarını tekrar çöz ya da benzer yeni set iste.', 'At the end retry your mistakes or ask for a similar new set.']],
    stats: async () => drillStats('') },
  gym: { hub: 'practice', cat: 'core', mins: 6, drill: 'cards',
    method: ['Kendi verinden üretilen, kaynaklı sorular', 'Sourced questions built from your own data'],
    how: [['Bir oyun ve mod seç (karışık, zamanlı, zayıf nokta, ustalık).', 'Pick a game and a mode (mixed, timed, weakness, mastery).'], ['Soruları cevapla; her cevabın kaynağı gösterilir.', 'Answer; every answer shows its source.'], ['Yanlışlar zayıf nokta antrenmanına girer.', 'Misses feed the weakness training.']],
    stats: async () => [] },
  review: { hub: 'practice', cat: 'words', mins: 5, lessons: 'vocab', drill: 'cards',
    method: ['FSRS aralıklı tekrar', 'FSRS spaced repetition'],
    how: [['Vakti gelen kartlar sırayla gelir.', 'Due cards come one by one.'], ['Cevabı düşün, kartı çevir, dürüstçe notla.', 'Recall, flip, grade honestly.'], ['Algoritma bir sonraki tekrar gününü hesaplar.', 'The algorithm schedules the next review.']],
    stats: async () => [[L('Bugün tekrar', 'Due today'), (await dueCards({ limit: 9999 })).length], [L('Toplam kart', 'Total cards'), await n('cards')]] },
  commlab: { hub: 'practice', cat: 'speak', mins: 10, lessons: 'speak', drill: 'argument',
    method: ['Senaryolarla konuşma pratiği', 'Scenario-based speaking practice'],
    how: [['Bir senaryo seç.', 'Pick a scenario.'], ['Rolünü oyna; konuşarak ya da yazarak cevap ver.', 'Play your role; answer by speaking or typing.'], ['Geri bildirimi oku ve tekrar dene.', 'Read the feedback and try again.']],
    stats: async () => [] },
  persuasion: { hub: 'practice', cat: 'speak', mins: 10, lessons: 'speak', drill: 'argument',
    method: ['Etik ikna ve sosyal zekâ', 'Ethical persuasion and social intelligence'],
    how: [['Bir konu ya da durum seç.', 'Pick a topic or situation.'], ['Argümanını kur; ilkeleri etik sınırlar içinde uygula.', 'Build your case; apply principles within ethical limits.'], ['Değerlendirmeyi oku, zayıf yeri güçlendir.', 'Read the evaluation and strengthen the weak spot.']],
    stats: async () => [] },
  masterclass: { hub: 'practice', cat: 'speak', mins: 12, lessons: 'speak',
    method: ['Lowndes × Yes! öğrenme yolları', 'Lowndes × Yes! learning paths'],
    how: [['Bir yol ve teknik seç.', 'Pick a path and a technique.'], ['Tekniğin özünü ve uygulamasını incele.', 'Study the gist and application.'], ['Gerçek hayatta denemek için küçük bir görev al.', 'Take a small real-life task.']],
    stats: async () => [] },
  lexicon: { hub: 'knowledge', cat: 'words', mins: 3, lessons: 'etym', drill: 'meaning',
    method: ['TR/EN sözlük ve etimoloji, kaynaklı', 'TR/EN dictionary and etymology, sourced'],
    how: [['Bir kelime ara.', 'Search a word.'], ['Tanımı, örneği ve kökeni kaynağıyla oku.', 'Read the definition, example and origin with its source.'], ['Karta ekle ya da AI’a sor.', 'Add it to cards or ask the AI.']],
    stats: async () => [[L('Kayıtlı sözlük girişi', 'Saved dictionary entries'), await n('lex')]] },
  library: { hub: 'knowledge', cat: 'read', mins: 15,
    method: ['Kendi kitapların, okuyucu ve kaynaklı arama', 'Your own books, reader and cited search'],
    how: [['Bir kitap içe aktar (cihazında kalır).', 'Import a book (it stays on your device).'], ['Oku, seç, kaydet; kitaplarına soru sor.', 'Read, select, save; ask your books.'], ['Cevaplar sayfa kaynağıyla gelir.', 'Answers come with page references.']],
    stats: async () => [[L('Kitap', 'Books'), await n('books')]] },
  quotes: { hub: 'knowledge', cat: 'read', mins: 3,
    method: ['Alıntılar ve vecizeler', 'Quotations and aphorisms'],
    how: [['Okurken ya da elle alıntı kaydet.', 'Save quotations while reading or by hand.'], ['Etiketle ve ara.', 'Tag and search.']],
    stats: async () => [[L('Not ve alıntı', 'Notes and quotes'), await n('notes')]] },
  collections: { hub: 'knowledge', cat: 'read', mins: 3,
    method: ['Defter, ifadeler, kayıtlar', 'Notebook, phrases, saved items'],
    how: [['Her ekrandan “Deftere kaydet” ile buraya gelir.', 'Everything saved with “Save to notebook” lands here.'], ['Düzenle, etiketle, dışa aktar.', 'Edit, tag, export.']],
    stats: async () => [[L('Not ve alıntı', 'Notes and quotes'), await n('notes')]] },
  progress: { hub: 'growth', cat: 'me', mins: 2,
    method: ['İlerleme ve istatistikler (yalnızca cihazdaki veriden)', 'Progress and statistics (from on-device data only)'],
    how: [['Seriyi, tekrar sayılarını ve kart dağılımını gör.', 'See your streak, review counts and card distribution.']],
    stats: async () => [[L('Tekrar kaydı', 'Review log entries'), await n('revlog')]] },
  report: { hub: 'growth', cat: 'me', href: '#/progress/report', icon: 'chart', tr: 'Haftalık rapor', en: 'Weekly report', d: ['Haftanın özeti ve AI yorumu', 'The week in summary with an AI review'], mins: 3,
    method: ['Haftalık özet ve isteğe bağlı AI raporu', 'Weekly summary and optional AI report'],
    how: [['Haftanın sayıları otomatik hesaplanır.', 'The week’s numbers are computed automatically.'], ['İstersen AI raporu üret ve kaydet.', 'Optionally generate and save an AI report.']],
    stats: async () => [] },
  browse: { hub: 'growth', cat: 'me', href: '#/review/browse', icon: 'grid', tr: 'Kart tarayıcı', en: 'Card browser', d: ['Bütün kartların: ara, düzenle, sil', 'All your cards: search, edit, delete'], mins: 3,
    method: ['Kart listesi ve düzenleyici', 'Card list and editor'],
    how: [['Kartlarını ara ve süz.', 'Search and filter your cards.'], ['Düzenle ya da sil.', 'Edit or delete.']],
    stats: async () => [[L('Toplam kart', 'Total cards'), await n('cards')]] },
  drillhist: { hub: 'growth', cat: 'me', href: '#/drills/history', icon: 'history', tr: 'Egzersiz geçmişi', en: 'Drill history', d: ['AI egzersiz sonuçların ve yanlışların', 'Your AI drill results and mistakes'], mins: 2,
    method: ['Sonuçlar, gidişat ve yanlışları tekrar çözme', 'Results, trend and retrying mistakes'],
    how: [['Her setin puanını ve tarihini gör.', 'See each set’s score and date.'], ['Bir setin yanlışlarını yeniden çöz.', 'Retry a set’s mistakes.']],
    stats: async () => drillStats('') },
  mentor: { hub: '', cat: 'core', mins: 5,
    method: ['Etkileşimli koç: sohbet, alıştırma, öneri', 'Interactive coach: chat, drills, suggestions'],
    how: [['Bir mod seç ve istediğini sor.', 'Pick a mode and ask anything.'], ['Cevaptaki alıştırmaları çöz, kartları ekle.', 'Solve the drills in answers, add the cards.'], ['Cevabın bir kısmını seçip orada sor.', 'Select part of an answer and ask right there.']],
    stats: async () => [[L('Sohbet', 'Chats'), (await sess('mentor-conv')).length]] },
};

export const CATS = {
  all: ['Tümü', 'All'], core: ['Temel', 'Core'], words: ['Kelime', 'Words'], write: ['Yazma', 'Writing'],
  speak: ['Konuşma ve ikna', 'Speaking & persuasion'], read: ['Okuma ve kayıt', 'Reading & saving'], me: ['Kişisel', 'Personal'],
};

// Light usage memory for module pages: how often and when an area was opened (on this device).
let visitsCache = null;
export async function trackVisit(id) {
  if (!CATALOG[id]) return;
  visitsCache = visitsCache || (await kvGet('nav:visits', {})) || {};
  const v = visitsCache[id] || { n: 0 };
  visitsCache[id] = { n: v.n + 1, last: new Date().toISOString() };
  kvSet('nav:visits', visitsCache).catch(() => {});
}
export async function visitsOf(id) { visitsCache = visitsCache || (await kvGet('nav:visits', {})) || {}; return visitsCache[id] || null; }
