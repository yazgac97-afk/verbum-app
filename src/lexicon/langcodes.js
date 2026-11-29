// Wiktionary language / etymology codes used in etymology templates → display names.
// Ordered roughly by historical depth for timeline display (era: 0 = modern … 9 = reconstructed).
export const LANGS = {
  en: ['İngilizce', 'English', 0], enm: ['Orta İngilizce', 'Middle English', 3], ang: ['Eski İngilizce', 'Old English', 5],
  'en-early': ['Erken Modern İngilizce', 'Early Modern English', 1], sco: ['İskoçça', 'Scots', 1],
  tr: ['Türkçe', 'Turkish', 0], ota: ['Osmanlı Türkçesi', 'Ottoman Turkish', 2], otk: ['Eski Türkçe', 'Old Turkic', 6],
  'trk-oat': ['Eski Anadolu Türkçesi', 'Old Anatolian Turkish', 4], 'trk-pro': ['Ana Türkçe', 'Proto-Turkic', 9], chg: ['Çağatayca', 'Chagatai', 4],
  az: ['Azerice', 'Azerbaijani', 0], tk: ['Türkmence', 'Turkmen', 0], 'xqa': ['Karahanlıca', 'Karakhanid', 5],
  fr: ['Fransızca', 'French', 0], frm: ['Orta Fransızca', 'Middle French', 3], fro: ['Eski Fransızca', 'Old French', 4],
  xno: ['Anglo-Normanca', 'Anglo-Norman', 4], 'fro-nor': ['Eski Kuzey Fransızcası', 'Old Northern French', 4], 'roa-opt': ['Eski Galiçya-Portekizce', 'Old Galician-Portuguese', 4],
  la: ['Latince', 'Latin', 6], 'la-lat': ['Geç Latince', 'Late Latin', 5], 'la-med': ['Orta Çağ Latincesi', 'Medieval Latin', 5], 'la-new': ['Yeni Latince', 'New Latin', 2],
  'la-vul': ['Halk Latincesi', 'Vulgar Latin', 5], 'la-ecc': ['Kilise Latincesi', 'Ecclesiastical Latin', 5], LL: ['Geç Latince', 'Late Latin', 5], ML: ['Orta Çağ Latincesi', 'Medieval Latin', 5],
  'LL.': ['Geç Latince', 'Late Latin', 5], 'ML.': ['Orta Çağ Latincesi', 'Medieval Latin', 5], NL: ['Yeni Latince', 'New Latin', 2], 'NL.': ['Yeni Latince', 'New Latin', 2], VL: ['Halk Latincesi', 'Vulgar Latin', 5], 'VL.': ['Halk Latincesi', 'Vulgar Latin', 5],
  itc: ['İtalik diller', 'Italic', 7], 'itc-pro': ['Ana İtalikçe', 'Proto-Italic', 8],
  grc: ['Antik Yunanca', 'Ancient Greek', 7], 'grc-koi': ['Koine Yunancası', 'Koine Greek', 6], gkm: ['Bizans Yunancası', 'Byzantine Greek', 5], el: ['Yunanca', 'Greek', 0], 'grc-dor': ['Dor Yunancası', 'Doric Greek', 7],
  ar: ['Arapça', 'Arabic', 4], 'ar-cla': ['Klasik Arapça', 'Classical Arabic', 5], fa: ['Farsça', 'Persian', 1], 'fa-cls': ['Klasik Farsça', 'Classical Persian', 4], pal: ['Orta Farsça (Pehlevi)', 'Middle Persian', 6], peo: ['Eski Farsça', 'Old Persian', 7],
  'ira-pro': ['Ana İranca', 'Proto-Iranian', 8], 'iir-pro': ['Ana Hint-İranca', 'Proto-Indo-Iranian', 9], sa: ['Sanskritçe', 'Sanskrit', 7], 'sem-pro': ['Ana Samice', 'Proto-Semitic', 9], arc: ['Aramice', 'Aramaic', 7], syc: ['Süryanice', 'Classical Syriac', 6], he: ['İbranice', 'Hebrew', 0], hbo: ['Eski İbranice', 'Biblical Hebrew', 7], akk: ['Akadca', 'Akkadian', 8],
  it: ['İtalyanca', 'Italian', 0], vec: ['Venedikçe', 'Venetian', 1], lij: ['Ligurca (Cenevizce)', 'Ligurian', 1], es: ['İspanyolca', 'Spanish', 0], pt: ['Portekizce', 'Portuguese', 0], ca: ['Katalanca', 'Catalan', 0], ro: ['Rumence', 'Romanian', 0], oc: ['Oksitanca', 'Occitan', 1], pro: ['Eski Oksitanca', 'Old Occitan', 4], osp: ['Eski İspanyolca', 'Old Spanish', 4],
  de: ['Almanca', 'German', 0], gmh: ['Orta Yüksek Almanca', 'Middle High German', 3], goh: ['Eski Yüksek Almanca', 'Old High German', 5], nl: ['Felemenkçe', 'Dutch', 0], dum: ['Orta Felemenkçe', 'Middle Dutch', 3], odt: ['Eski Felemenkçe', 'Old Dutch', 5],
  non: ['Eski İskandinavca', 'Old Norse', 5], gem: ['Cermen dilleri', 'Germanic', 8], 'gem-pro': ['Ana Cermence', 'Proto-Germanic', 8], 'gmw-pro': ['Ana Batı Cermence', 'Proto-West Germanic', 7], got: ['Gotça', 'Gothic', 6], frk: ['Frankça', 'Frankish', 5], osx: ['Eski Saksonca', 'Old Saxon', 5],
  'ine-pro': ['Ana Hint-Avrupaca', 'Proto-Indo-European', 9], ine: ['Hint-Avrupa dilleri', 'Indo-European', 9],
  ru: ['Rusça', 'Russian', 0], hy: ['Ermenice', 'Armenian', 0], xcl: ['Eski Ermenice', 'Old Armenian', 6], ka: ['Gürcüce', 'Georgian', 0], ku: ['Kürtçe', 'Kurdish', 0], sq: ['Arnavutça', 'Albanian', 0], bg: ['Bulgarca', 'Bulgarian', 0], sh: ['Sırp-Hırvatça', 'Serbo-Croatian', 0], hu: ['Macarca', 'Hungarian', 0], mn: ['Moğolca', 'Mongolian', 0], 'xng': ['Orta Moğolca', 'Middle Mongol', 4],
  ja: ['Japonca', 'Japanese', 0], zh: ['Çince', 'Chinese', 0], hi: ['Hintçe', 'Hindi', 0], ur: ['Urduca', 'Urdu', 0], egy: ['Eski Mısırca', 'Egyptian', 9], cop: ['Kıptice', 'Coptic', 6], cel: ['Kelt dilleri', 'Celtic', 8], 'cel-pro': ['Ana Keltçe', 'Proto-Celtic', 8], ga: ['İrlandaca', 'Irish', 0], cy: ['Galce', 'Welsh', 0], ga_old: ['Eski İrlandaca', 'Old Irish', 5], sga: ['Eski İrlandaca', 'Old Irish', 5],
  'sla-pro': ['Ana Slavca', 'Proto-Slavic', 8], cu: ['Eski Kilise Slavcası', 'Old Church Slavonic', 5], pl: ['Lehçe', 'Polish', 0], cs: ['Çekçe', 'Czech', 0], lt: ['Litvanca', 'Lithuanian', 0],
};
export const langName = (code, uiLang) => {
  const e = LANGS[code];
  if (!e) return code;
  return uiLang === 'tr' ? e[0] : e[1];
};
export const langEra = (code) => (LANGS[code] ? LANGS[code][2] : 5);

// Wiktionary L2 headers for the languages Verbum looks up.
export const L2 = { en: 'English', tr: 'Turkish', fr: 'French', it: 'Italian', es: 'Spanish', ota: 'Ottoman Turkish' };
