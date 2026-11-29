// Academies: one shared educational engine, one entry per study language.
// `tr` is the original Verbum (Turkish + English eloquence) and keeps every existing route.
// Foreign academies run on the language-academy engine at #/la/<lang>/<section>.
import { L } from '../core/state.js';

export const ACADEMIES = [
  { id: 'tr', code: 'TR', tr: 'Türkçe Akademisi', en: 'Turkish Academy', native: 'Türkçe', accent: '#B08D57', kind: 'core', home: '#/today' },
  { id: 'en', code: 'EN', tr: 'English Academy', en: 'English Academy', sub: ['İngilizce / Türkçe', 'English / Turkish'], native: 'English', accent: '#6B8FC7', kind: 'lang', home: '#/la/en' },
  { id: 'fr', code: 'FR', tr: 'Académie Française', en: 'Académie Française', sub: ['Fransızca / Türkçe', 'French / Turkish'], native: 'Français', accent: '#5B6FB5', kind: 'lang', home: '#/la/fr' },
  { id: 'it', code: 'IT', tr: 'Accademia Italiana', en: 'Accademia Italiana', sub: ['İtalyanca / Türkçe', 'Italian / Turkish'], native: 'Italiano', accent: '#4E9A72', kind: 'lang', home: '#/la/it' },
  { id: 'es', code: 'ES', tr: 'Academia Española', en: 'Academia Española', sub: ['İspanyolca / Türkçe', 'Spanish / Turkish'], native: 'Español', accent: '#C98B3B', kind: 'lang', home: '#/la/es' },
  { id: 'ota', code: 'OT', tr: 'Osmanlı Türkçesi Akademisi', en: 'Ottoman Turkish Academy', native: 'لسان عثمانی', accent: '#9C7A4A', kind: 'core', home: '#/academy/historical' },
  { id: 'poly', code: 'PL', tr: 'Polyglot Academy', en: 'Polyglot Academy', sub: ['Karşılaştırmalı çok dilli öğrenme', 'Comparative multilingual learning'], native: 'TR · EN · FR · IT · ES', accent: '#8C7BB8', kind: 'poly', home: '#/poly' },
  { id: 'pro', code: 'PR', tr: 'Professional Language Academy', en: 'Professional Language Academy', sub: ['Finans, iş, diplomasi', 'Finance, business, diplomacy'], native: 'EN · FR · IT · ES', accent: '#7A8794', kind: 'pro', home: '#/pro' },
];
export const LANG_ACADEMIES = ['en', 'fr', 'it', 'es'];
export const academy = (id) => ACADEMIES.find((a) => a.id === id) || ACADEMIES[0];
export const academyName = (a) => L(a.tr, a.en);
export const academySub = (a) => (a.sub ? L(...a.sub) : a.native);

// BCP-47 voices used for TTS per study language (Spanish follows the regional preference).
export const VOICE = { tr: 'tr-TR', en: 'en-GB', fr: 'fr-FR', it: 'it-IT', es: 'es-ES', 'es-419': 'es-MX' };
export const LANG_NAME = { tr: ['Türkçe', 'Turkish'], en: ['İngilizce', 'English'], fr: ['Fransızca', 'French'], it: ['İtalyanca', 'Italian'], es: ['İspanyolca', 'Spanish'], ota: ['Osmanlıca', 'Ottoman Turkish'] };
export const langName = (code) => L(...(LANG_NAME[code] || [code, code]));
// English language names for AI prompts (prompts are written in English regardless of the UI language).
export const langEn = (code) => (LANG_NAME[code] || [code, code])[1];
export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

// Sections of a language academy (spec §6). Grouped for the navigation drawer.
export const SECTIONS = [
  { group: ['Temel', 'Basics'], items: [
    ['home', 'sun', 'Bugün', 'Today'], ['discover', 'compass', 'Sınırsız Kelime', 'Infinite Vocabulary'], ['dict', 'book', 'Sözlük', 'Dictionary'], ['words', 'cap', 'Kelime Akademisi', 'Vocabulary Academy']] },
  { group: ['Dil bilgisi', 'Grammar'], items: [
    ['grammar', 'layers', 'Dil Bilgisi', 'Grammar'], ['conj', 'grid', 'Fiil Çekimleri', 'Conjugation'], ['sentences', 'rows', 'Cümle Laboratuvarı', 'Sentence Lab']] },
  { group: ['Beceriler', 'Skills'], items: [
    ['listen', 'speaker', 'Dinleme', 'Listening'], ['pron', 'mic', 'Telaffuz', 'Pronunciation'], ['speak', 'chat', 'Konuşma', 'Speaking'], ['translate', 'globe', 'Çeviri', 'Translation'], ['reading', 'library', 'Okuma', 'Reading']] },
  { group: ['İleri düzey', 'Advanced'], items: [
    ['idioms', 'quote', 'Deyimler ve Kalıplar', 'Idioms & Expressions'], ['etym', 'tree', 'Etimoloji', 'Etymology'], ['culture', 'star', 'Edebiyat ve Kültür', 'Literature & Culture'], ['pro', 'folder', 'Profesyonel Dil', 'Professional Language'], ['rhetoric', 'scale', 'Retorik', 'Rhetoric']] },
  { group: ['Sınav, tekrar, gelişim', 'Tests, review, progress'], items: [
    ['practice', 'dumbbell', 'Pratik Salonu', 'Practice Arena'], ['placement', 'goal', 'Seviye Sınavları', 'Placement & Tests'], ['professor', 'spark', 'AI Dil Profesörü', 'AI Language Professor'], ['review', 'repeat', 'FSRS Tekrar', 'FSRS Review'], ['notebook', 'note', 'Dil Defteri', 'Language Notebook'], ['progress', 'chart', 'Gelişim', 'Progress']] },
];
export const SECTION = Object.fromEntries(SECTIONS.flatMap((g) => g.items.map(([id, ic, tr, en]) => [id, { id, icon: ic, tr, en }])));

// Card decks: every card keeps a language identifier (card.lang) and a subdivision (extra.sub).
export const DECK_SUBS = [['vocab', 'Kelime', 'Vocabulary'], ['grammar', 'Dil bilgisi', 'Grammar'], ['conj', 'Çekim', 'Conjugation'], ['expr', 'İfadeler', 'Expressions'], ['listen', 'Dinleme', 'Listening'], ['translate', 'Çeviri', 'Translation'], ['personal', 'Kişisel', 'Personal']];
export const deckName = (lang, sub) => `${langName(lang)} · ${L(...(DECK_SUBS.find((d) => d[0] === sub) || ['', sub, sub]).slice(1))}`;
