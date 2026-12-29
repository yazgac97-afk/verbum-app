// Information architecture: four groups (spec §3) + hubs used by the mobile bottom tabs.
// IDs are the persistent route names used since v0.1 — never rename without a migration.
// v0.7 Trader Math-style navigation: a few top-level areas, each a hub page (cards) whose sub-items open
// under it in the sidebar. Group ids stay the same as before (saved collapsed state keeps working).
export const GROUPS = [
  { id: 'learn', hub: 'learn', icon: 'cap', tr: 'Öğren', en: 'Learn', items: ['lessons', 'academy', 'atlas', 'rhetoric', 'eloquence', 'zarif'] },
  { id: 'practise', hub: 'practice', icon: 'dumbbell', tr: 'Pratik', en: 'Practice', items: ['drills', 'gym', 'review', 'commlab', 'persuasion', 'masterclass'] },
  { id: 'knowledge', hub: 'knowledge', icon: 'library', tr: 'Bilgi', en: 'Knowledge', items: ['lexicon', 'library', 'quotes', 'collections', 'connections'] },
  { id: 'growth', hub: 'growth', icon: 'chart', tr: 'İlerleme', en: 'Progress', items: ['progress'], extra: ['report', 'browse', 'drillhist'] },
  { id: 'personal', hub: 'settings', icon: 'gear', tr: 'Ayarlar', en: 'Settings', items: ['settings', 'appearance', 'aisettings'] },
];
// Top-level single links above and below the areas.
export const TOP = ['today', 'plan'];
export const AFTER = ['mentor'];

export const SCREENS = {
  today: { icon: 'sun', tr: 'Bugün', en: 'Today', d: ['Günün brifingi', 'Your daily briefing'] },
  academy: { icon: 'cap', tr: 'Kelime Akademisi', en: 'Vocabulary Academy', d: ['Kurslar, kelime listeleri, seviyeler', 'Courses, word lists, levels'] },
  atlas: { icon: 'tree', tr: 'Etimoloji Atlası', en: 'Etymology Atlas', d: ['Köken ağaçları ve ilişki grafiği', 'Origin trees and relationship graph'] },
  rhetoric: { icon: 'scale', tr: 'Retorik', en: 'Rhetoric', d: ['Klasik retorik ve söz sanatları', 'Classical rhetoric and figures'] },
  eloquence: { icon: 'quill', tr: 'Belagat Stüdyosu', en: 'Eloquence Studio', d: ['Cümle inceltme stüdyosu', 'Sentence refinement studio'] },
  zarif: { icon: 'bolt', tr: 'Zarif Türkçe', en: 'Refined Turkish', d: ['Bağlaç, fiil ve zamirlerde şık karşılıklar', 'Refined connectors, verbs and pronouns'] },
  gym: { icon: 'dumbbell', tr: 'Pratik Salonu', en: 'Practice Gym', d: ['Odaklı alıştırma oynatıcısı', 'Focused exercise player'] },
  commlab: { icon: 'chat', tr: 'İletişim Laboratuvarı', en: 'Communication Lab', d: ['Senaryolar ve konuşma pratiği', 'Scenarios and speaking practice'] },
  persuasion: { icon: 'users', tr: 'İkna Laboratuvarı', en: 'Persuasion Lab', d: ['Etik ikna ve sosyal zekâ', 'Ethical persuasion and social intelligence'] },
  masterclass: { icon: 'star', tr: 'Masterclass', en: 'Masterclass', d: ['Lowndes × Yes! öğrenme yolları', 'Lowndes × Yes! learning paths'] },
  lexicon: { icon: 'book', tr: 'Sözlük', en: 'Lexicon', d: ['TR/EN sözlük ve etimoloji', 'TR/EN dictionary and etymology'] },
  library: { icon: 'library', tr: 'Kütüphane', en: 'Library', d: ['Kitapların, okuyucu ve kaynaklı arama', 'Your books, reader and cited search'] },
  quotes: { icon: 'quote', tr: 'Alıntılar', en: 'Quotations', d: ['Alıntılar ve vecizeler', 'Quotations and aphorisms'] },
  connections: { icon: 'layers', tr: 'Bilgi bağlantıları', en: 'Knowledge connections', d: ['Bir kelime ya da konunun kartlarında, kitaplarında ve derslerde geçtiği yerler', 'Where a word or topic appears in your cards, books and lessons'] },
  collections: { icon: 'folder', tr: 'Koleksiyonlar', en: 'Collections', d: ['Defter, ifadeler, kayıtlar', 'Notebook, phrases, saved items'] },
  mentor: { icon: 'spark', tr: 'AI Koç', en: 'AI Coach', d: ['Etkileşimli koç: sohbet geçmişi, alıştırmalar, öneriler', 'Interactive coach: chat history, drills, suggestions'] },
  review: { icon: 'repeat', tr: 'Tekrar', en: 'Review', d: ['Aralıklı tekrar kartları', 'Spaced-repetition cards'] },
  progress: { icon: 'chart', tr: 'Analiz', en: 'Analytics', d: ['İlerleme ve istatistikler', 'Progress and statistics'] },
  settings: { icon: 'gear', tr: 'Ayarlar', en: 'Settings', d: ['Görünüm, öğrenme, veri', 'Appearance, learning, data'] },
  appearance: { icon: 'palette', tr: 'Görünüm', en: 'Appearance', d: ['Tema, vurgu rengi, yazı boyutu, yoğunluk', 'Theme, accent, text size, density'] },
  aisettings: { icon: 'key', tr: 'Yapay Zekâ Ayarları', en: 'AI Settings', d: ['Sağlayıcı, API anahtarı, model, kullanım', 'Provider, API key, model, usage'] },
  la: { icon: 'globe', tr: 'Dil Akademisi', en: 'Language Academy', d: ['İngilizce, Fransızca, İtalyanca, İspanyolca', 'English, French, Italian, Spanish'] },
  poly: { icon: 'layers', tr: 'Polyglot Academy', en: 'Polyglot Academy', d: ['Karşılaştırmalı çok dilli öğrenme', 'Comparative multilingual learning'] },
  pro: { icon: 'folder', tr: 'Profesyonel Dil', en: 'Professional Language', d: ['Finans, iş, diplomasi dili', 'Finance, business, diplomacy'] },
  explore: { icon: 'compass', tr: 'Keşfet', en: 'Explore', d: ['Öğrenme alanları', 'Learning areas'], hub: true },
  practice: { icon: 'dumbbell', tr: 'Pratik', en: 'Practice', d: ['Egzersiz, tekrar ve uygulama alanları', 'Drills, review and practice areas'], hub: true },
  learn: { icon: 'cap', tr: 'Öğren', en: 'Learn', d: ['Dersler, akademi, köken, retorik, üslup', 'Lessons, academy, origins, rhetoric, style'], hub: true },
  knowledge: { icon: 'library', tr: 'Bilgi', en: 'Knowledge', d: ['Sözlük, kitaplar, alıntılar, defter', 'Dictionary, books, quotations, notebook'], hub: true },
  growth: { icon: 'chart', tr: 'İlerleme', en: 'Progress', d: ['Analiz, rapor, kartlar, egzersiz geçmişi', 'Analytics, report, cards, drill history'], hub: true },
  plan: { icon: 'calendar', tr: 'Günlük program', en: 'Daily programme', d: ['Sabah, öğle, akşam; 5–60 dakika, verine göre', 'Morning, afternoon, evening; 5–60 minutes, from your data'] },
  lessons: { icon: 'layers', tr: 'Dersler', en: 'Lessons', d: ['Derinlemesine anlatım, çözümlü örnek, kendini dene', 'In-depth explanations, worked examples, self-checks'] },
  drills: { icon: 'bolt', tr: 'AI Egzersizleri', en: 'AI Drills', d: ['AI’ın ürettiği puanlı egzersiz modülleri', 'Scored drill modules built by the AI'] },
  about: { icon: 'compass', tr: 'Modül', en: 'Module', d: ['Başlamadan önce, istatistikler, nasıl çalışır', 'Before you start, statistics, how it works'], hub: true },
};

// Mobile bottom tabs (spec §3): Today / Explore / Practice / Library / AI.
export const MOBILE_TABS = [
  { id: 'today', icon: 'sun', tr: 'Bugün', en: 'Today', match: ['today', 'review', 'progress', 'growth', 'settings', 'appearance', 'aisettings'] },
  { id: 'explore', icon: 'compass', tr: 'Keşfet', en: 'Explore', match: ['explore', 'learn', 'lessons', 'academy', 'atlas', 'rhetoric', 'eloquence', 'zarif', 'lexicon'] },
  { id: 'practice', icon: 'dumbbell', tr: 'Pratik', en: 'Practice', match: ['practice', 'drills', 'gym', 'commlab', 'persuasion', 'masterclass'] },
  { id: 'library', icon: 'library', tr: 'Kütüphane', en: 'Library', match: ['library', 'knowledge', 'quotes', 'collections', 'connections'] },
  { id: 'mentor', icon: 'spark', tr: 'AI', en: 'AI', match: ['mentor'] },
];

export const HUBS = {
  explore: ['lessons', 'lexicon', 'academy', 'atlas', 'rhetoric', 'eloquence', 'zarif'],
  practice: ['drills', 'gym', 'review', 'commlab', 'persuasion', 'masterclass'],
  learn: ['lessons', 'academy', 'atlas', 'rhetoric', 'eloquence', 'zarif'],
  knowledge: ['lexicon', 'library', 'quotes', 'collections', 'connections'],
  growth: ['progress', 'report', 'browse', 'drillhist'],
};

export const groupOf = (id) => GROUPS.find((g) => g.items.includes(id));

// Mobile tabs adapt to the current study academy; the core (Turkish) academy keeps the v0.1 tabs.
export function tabsFor(acId) {
  if (['en', 'fr', 'it', 'es'].includes(acId)) return [
    { id: 'la-home', icon: 'sun', tr: 'Bugün', en: 'Today', href: `#/la/${acId}/home`, match: (r) => r.name === 'la' && (!r.params[1] || ['home', 'settings', 'progress', 'notebook'].includes(r.params[1])) },
    { id: 'la-words', icon: 'cap', tr: 'Kelime', en: 'Words', href: `#/la/${acId}/words`, match: (r) => r.name === 'la' && ['words', 'discover', 'dict', 'idioms', 'etym', 'pro'].includes(r.params[1]) },
    { id: 'la-skills', icon: 'layers', tr: 'Dersler', en: 'Lessons', href: `#/la/${acId}/grammar`, match: (r) => r.name === 'la' && ['grammar', 'conj', 'sentences', 'listen', 'pron', 'translate', 'reading', 'culture', 'rhetoric'].includes(r.params[1]) },
    { id: 'la-practice', icon: 'dumbbell', tr: 'Pratik', en: 'Practice', href: `#/la/${acId}/practice`, match: (r) => (r.name === 'la' && ['practice', 'placement', 'review'].includes(r.params[1])) || r.name === 'review' },
    { id: 'la-ai', icon: 'spark', tr: 'AI', en: 'AI', href: `#/la/${acId}/professor`, match: (r) => r.name === 'la' && ['professor', 'speak'].includes(r.params[1]) },
  ];
  if (acId === 'poly' || acId === 'pro') return [
    { id: 'p-home', icon: 'sun', tr: 'Panel', en: 'Dashboard', href: acId === 'poly' ? '#/poly/home' : '#/pro/phrases', match: (r) => r.name === acId && (!r.params[0] || ['home', 'phrases'].includes(r.params[0])) },
    { id: 'p-cmp', icon: 'grid', tr: 'Karşılaştır', en: 'Compare', href: `#/${acId}/compare`, match: (r) => r.name === acId && ['compare', 'romance', 'falsefriends', 'etym'].includes(r.params[0]) },
    { id: 'p-rev', icon: 'repeat', tr: 'Tekrar', en: 'Review', href: '#/review', match: (r) => r.name === 'review' },
    { id: 'p-lib', icon: 'library', tr: 'Kütüphane', en: 'Library', href: '#/library', match: (r) => ['library', 'quotes', 'collections'].includes(r.name) },
    { id: 'p-ai', icon: 'spark', tr: 'AI', en: 'AI', href: acId === 'poly' ? '#/poly/professor' : '#/pro/studio', match: (r) => r.name === acId && ['professor', 'studio'].includes(r.params[0]) },
  ];
  return MOBILE_TABS.map((t) => ({ ...t, href: '#/' + t.id, match: (r) => t.match.includes(r.name) }));
}
