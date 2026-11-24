// Information architecture: four groups (spec §3) + hubs used by the mobile bottom tabs.
// IDs are the persistent route names used since v0.1 — never rename without a migration.
export const GROUPS = [
  { id: 'learn', tr: 'Öğren', en: 'Learn', items: ['academy', 'atlas', 'rhetoric', 'eloquence'] },
  { id: 'practise', tr: 'Uygula', en: 'Practise', items: ['gym', 'commlab', 'persuasion', 'masterclass'] },
  { id: 'knowledge', tr: 'Bilgi', en: 'Knowledge', items: ['lexicon', 'library', 'quotes', 'collections'] },
  { id: 'personal', tr: 'Kişisel', en: 'Personal', items: ['today', 'mentor', 'review', 'progress', 'settings', 'appearance', 'aisettings'] },
];

export const SCREENS = {
  today: { icon: 'sun', tr: 'Bugün', en: 'Today', d: ['Günün brifingi', 'Your daily briefing'] },
  academy: { icon: 'cap', tr: 'Kelime Akademisi', en: 'Vocabulary Academy', d: ['Kurslar, kelime listeleri, seviyeler', 'Courses, word lists, levels'] },
  atlas: { icon: 'tree', tr: 'Etimoloji Atlası', en: 'Etymology Atlas', d: ['Köken ağaçları ve ilişki grafiği', 'Origin trees and relationship graph'] },
  rhetoric: { icon: 'scale', tr: 'Retorik', en: 'Rhetoric', d: ['Klasik retorik ve söz sanatları', 'Classical rhetoric and figures'] },
  eloquence: { icon: 'quill', tr: 'Belagat Stüdyosu', en: 'Eloquence Studio', d: ['Cümle inceltme stüdyosu', 'Sentence refinement studio'] },
  gym: { icon: 'dumbbell', tr: 'Pratik Salonu', en: 'Practice Gym', d: ['Odaklı alıştırma oynatıcısı', 'Focused exercise player'] },
  commlab: { icon: 'chat', tr: 'İletişim Laboratuvarı', en: 'Communication Lab', d: ['Senaryolar ve konuşma pratiği', 'Scenarios and speaking practice'] },
  persuasion: { icon: 'users', tr: 'İkna Laboratuvarı', en: 'Persuasion Lab', d: ['Etik ikna ve sosyal zekâ', 'Ethical persuasion and social intelligence'] },
  masterclass: { icon: 'star', tr: 'Masterclass', en: 'Masterclass', d: ['Lowndes × Yes! öğrenme yolları', 'Lowndes × Yes! learning paths'] },
  lexicon: { icon: 'book', tr: 'Sözlük', en: 'Lexicon', d: ['TR/EN sözlük ve etimoloji', 'TR/EN dictionary and etymology'] },
  library: { icon: 'library', tr: 'Kütüphane', en: 'Library', d: ['Kitapların, okuyucu ve kaynaklı arama', 'Your books, reader and cited search'] },
  quotes: { icon: 'quote', tr: 'Alıntılar', en: 'Quotations', d: ['Alıntılar ve vecizeler', 'Quotations and aphorisms'] },
  collections: { icon: 'folder', tr: 'Koleksiyonlar', en: 'Collections', d: ['Defter, ifadeler, kayıtlar', 'Notebook, phrases, saved items'] },
  mentor: { icon: 'spark', tr: 'AI Mentor', en: 'AI Mentor', d: ['On modlu kişisel öğretmen', 'Personal tutor in ten modes'] },
  review: { icon: 'repeat', tr: 'Tekrar', en: 'Review', d: ['Aralıklı tekrar kartları', 'Spaced-repetition cards'] },
  progress: { icon: 'chart', tr: 'Analiz', en: 'Analytics', d: ['İlerleme ve istatistikler', 'Progress and statistics'] },
  settings: { icon: 'gear', tr: 'Ayarlar', en: 'Settings', d: ['Görünüm, öğrenme, veri', 'Appearance, learning, data'] },
  appearance: { icon: 'palette', tr: 'Görünüm', en: 'Appearance', d: ['Tema, vurgu rengi, yazı boyutu, yoğunluk', 'Theme, accent, text size, density'] },
  aisettings: { icon: 'key', tr: 'Yapay Zekâ Ayarları', en: 'AI Settings', d: ['Sağlayıcı, API anahtarı, model, kullanım', 'Provider, API key, model, usage'] },
  explore: { icon: 'compass', tr: 'Keşfet', en: 'Explore', d: ['Öğrenme alanları', 'Learning areas'], hub: true },
  practice: { icon: 'dumbbell', tr: 'Pratik', en: 'Practice', d: ['Uygulama alanları', 'Practice areas'], hub: true },
};

// Mobile bottom tabs (spec §3): Today / Explore / Practice / Library / AI.
export const MOBILE_TABS = [
  { id: 'today', icon: 'sun', tr: 'Bugün', en: 'Today', match: ['today', 'review', 'progress', 'settings', 'appearance', 'aisettings'] },
  { id: 'explore', icon: 'compass', tr: 'Keşfet', en: 'Explore', match: ['explore', 'academy', 'atlas', 'rhetoric', 'eloquence', 'lexicon'] },
  { id: 'practice', icon: 'dumbbell', tr: 'Pratik', en: 'Practice', match: ['practice', 'gym', 'commlab', 'persuasion', 'masterclass'] },
  { id: 'library', icon: 'library', tr: 'Kütüphane', en: 'Library', match: ['library', 'quotes', 'collections'] },
  { id: 'mentor', icon: 'spark', tr: 'AI', en: 'AI', match: ['mentor'] },
];

export const HUBS = {
  explore: ['lexicon', 'academy', 'atlas', 'rhetoric', 'eloquence'],
  practice: ['gym', 'review', 'commlab', 'persuasion', 'masterclass'],
};

export const groupOf = (id) => GROUPS.find((g) => g.items.includes(id));
