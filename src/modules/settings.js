import { html, $, download, pickFile } from '../core/util.js';
import { L, state, setSetting, toast, setContext, APP_VERSION, HOME_SECTIONS, THEMES } from '../core/state.js';
import { icon, confirmBox } from '../ui/components.js';
import { wipeAll, db, listBackups, kvGet } from '../core/db.js';
import { exportFlow, importFlow } from '../ui/backup.js';
import { SCREENS, GROUPS } from '../ui/nav.js';
import { SHORTCUTS } from '../ui/shortcuts.js';
import { aiStatus, PROVIDERS } from '../ai/client.js';
import { SECTION_NAMES } from './today.js';
import { foldKey } from '../core/turkish.js';

// SETTINGS — personalisation (spec §17). Visual preferences live on the dedicated Appearance page;
// here: sidebar, favourites, home widgets,
// language, animation, shortcuts, default AI mode, default learning mode; plus sources and data.
const PRIOS = [['tr-eloquence', 'Türkçe belagat', 'Turkish eloquence'], ['en-eloquence', 'İngilizce belagat', 'English eloquence'], ['etymology', 'Etimoloji', 'Etymology'], ['historical', 'Tarihî dil', 'Historical language'], ['rhetoric', 'Retorik', 'Rhetoric'], ['communication', 'Sosyal iletişim', 'Social communication'], ['persuasion', 'İkna', 'Persuasion'], ['literary', 'Edebî kelime', 'Literary vocabulary'], ['professional', 'Profesyonel kelime', 'Professional vocabulary'], ['books', 'Kitap temelli öğrenme', 'Book-based learning']];
const AI_MODE_NAMES = [['lexicographer', 'Sözlükçü', 'Lexicographer'], ['etymologist', 'Etimolog', 'Etymologist'], ['rhetorician', 'Retorikçi', 'Rhetorician'], ['socratic', 'Sokratik', 'Socratic'], ['editor', 'Editör', 'Editor'], ['persuasion', 'İkna koçu', 'Persuasion coach'], ['scholar', 'Kitap uzmanı', 'Book scholar']];

const seg = (key, val, opts) => html`<div class="seg" role="radiogroup">${opts.map(([v, t]) => html`<button data-seg="${key}" data-v="${v}" class="${String(val) === String(v) ? 'on' : ''}" role="radio" aria-checked="${String(val) === String(v)}">${t}</button>`)}</div>`;
const row = (label, help, control) => html`<div class="setting-row"><div class="grow"><div>${label}</div>${help ? html`<div class="field-help">${help}</div>` : ''}</div><div>${control}</div></div>`;
const sw = (id, on) => html`<label class="switch"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}><i></i></label>`;

export async function render(el, params) {
  const s = state.settings;
  setContext({ label: L('Ayarlar', 'Settings') });
  const counts = { cards: await db.count('cards'), books: await db.count('books'), lex: await db.count('lex'), notes: await db.count('notes') };
  const backups = await listBackups();
  const lastBackup = await kvGet('meta:lastBackup', null);
  const st = await aiStatus();
  const allScreens = GROUPS.flatMap((g) => g.items);

  el.innerHTML = String(html`
    <div class="hero"><h1>${L('Ayarlar', 'Settings')}</h1><p class="lede">${L('Gezinme, öğrenme, kaynaklar ve verilerin.', 'Navigation, learning, sources and your data.')}</p></div>
    <div class="search-field settings-search">${icon('search')}<input class="input" id="setQ" data-search placeholder="${L('Ayarlarda ara… (ör. tema, yedek, kısayol)', 'Search settings… (e.g. theme, backup, shortcut)')}" aria-label="${L('Ayarlarda ara', 'Search settings')}"></div>
    <p class="small muted" id="setNone" hidden>${L('Bu aramayla eşleşen ayar yok.', 'No setting matches this search.')}</p>
    <div class="settings-layout">
      <nav class="settings-nav">${[['appearance', L('Görünüm', 'Appearance')], ['navigation', L('Gezinme', 'Navigation')], ['home', L('Bugün ekranı', 'Today screen')], ['learning', L('Öğrenme', 'Learning')], ['ai', L('Yapay zekâ', 'AI')], ['shortcuts', L('Kısayollar', 'Shortcuts')], ['sources', L('Kaynaklar', 'Sources')], ['data', L('Veri ve yedek', 'Data & backups')], ['about', L('Hakkında', 'About')]].map(([id, t]) => html`<a href="#set-${id}" data-sec="${id}">${t}</a>`)}</nav>
      <div>
        <section class="settings-section" id="set-appearance"><h2>${L('Görünüm', 'Appearance')}</h2>
          ${row(L('Arayüz dili', 'Interface language'), '', seg('lang', s.lang, [['tr', 'Türkçe'], ['en', 'English']]))}
          ${row(L('Tema, vurgu rengi, yazı boyutu, yoğunluk, kontrast', 'Theme, accent, text size, density, contrast'), L('Şu an: ', 'Current: ') + L(THEMES[s.theme].tr, THEMES[s.theme].en) + ' · ' + Math.round(s.fontScale * 100) + '% · ' + ({ compact: L('Sıkı', 'Compact'), comfortable: L('Rahat', 'Comfortable'), spacious: L('Geniş', 'Spacious') }[s.density]), html`<a class="btn" href="#/appearance">${icon('palette')}<span>${L('Görünümü aç', 'Open Appearance')}</span></a>`)}
        </section>

        <section class="settings-section" id="set-navigation"><h2>${L('Gezinme', 'Navigation')}</h2>
          ${row(L('Kenar çubuğu daraltılmış', 'Collapsed sidebar'), 'Ctrl+B', sw('sbCol', s.sidebar.collapsed))}
          ${row(L('Son açılanları göster', 'Show recents'), '', sw('sbRec', s.sidebar.showRecents))}
          <div class="field-label" style="margin-top:12px">${L('Favoriler (kenar çubuğunda sabitlenir)', 'Favourites (pinned in the sidebar)')}</div>
          <div class="chips">${allScreens.map((id) => html`<button class="chip ${s.sidebar.favourites.includes(id) ? 'on' : ''}" data-fav="${id}" aria-pressed="${s.sidebar.favourites.includes(id)}">${L(SCREENS[id].tr, SCREENS[id].en)}</button>`)}</div>
          <div class="row" style="margin-top:10px"><button class="btn sm ghost" id="clrRec">${L('Son açılanları temizle', 'Clear recents')}</button></div>
        </section>

        <section class="settings-section" id="set-home"><h2>${L('Bugün ekranı', 'Today screen')}</h2>
          <p class="field-help" style="margin-bottom:10px">${L('Bölümleri sırala, gizle ya da göster. Aynısını Bugün ekranındaki “Düzenle” ile de yapabilirsin.', 'Reorder, hide or show sections. You can do the same with “Customise” on the Today screen.')}</p>
          <div class="stack customise-list" id="homeList">${s.home.order.map((id, i) => html`<div class="list-row" data-sec-id="${id}"><span class="grow">${L(...SECTION_NAMES[id])}</span>
            <button class="icon-btn" data-up="${i}" ${i === 0 ? 'disabled' : ''} aria-label="${L('Yukarı', 'Up')}">${icon('up')}</button><button class="icon-btn" data-down="${i}" ${i === s.home.order.length - 1 ? 'disabled' : ''} aria-label="${L('Aşağı', 'Down')}">${icon('down')}</button>
            <label class="switch" title="${L('Göster', 'Show')}"><input type="checkbox" data-show="${id}" ${s.home.hidden.includes(id) ? '' : 'checked'}><i></i></label></div>`)}</div>
          <div class="row" style="margin-top:10px"><button class="btn sm ghost" id="homeReset">${L('Varsayılana dön', 'Reset to default')}</button></div>
        </section>

        <section class="settings-section" id="set-learning"><h2>${L('Öğrenme', 'Learning')}</h2>
          ${row(L('Varsayılan öğrenme modu', 'Default learning mode'), L('Hızlı: 5 dk · Standart: günlük program · Derin: uzun okuma ve alıştırma', 'Quick: 5 min · Standard: daily programme · Deep: long reading and practice'), seg('defaultLearningMode', s.defaultLearningMode, [['quick', L('Hızlı', 'Quick')], ['standard', L('Standart', 'Standard')], ['deep', L('Derin', 'Deep')]]))}
          ${row(L('Günlük süre', 'Daily time'), '', seg('dailyMinutes', s.dailyMinutes, [[5, '5'], [15, '15'], [30, '30'], [60, '60']]))}
          ${row(L('Günde yeni kelime (her dil için)', 'New words per day (per language)'), '', seg('newPerDay', s.newPerDay, [[3, '3'], [5, '5'], [10, '10'], [15, '15'], [20, '20']]))}
          <div class="field-label" style="margin-top:12px">${L('Öncelikler', 'Priorities')}</div>
          <div class="chips">${PRIOS.map(([k, tr, en]) => html`<button class="chip ${s.priorities.includes(k) ? 'on' : ''}" data-prio="${k}" aria-pressed="${s.priorities.includes(k)}">${L(tr, en)}</button>`)}</div>
        </section>

        <section class="settings-section" id="set-ai"><h2>${L('Yapay zekâ', 'AI')}</h2>
          ${row(L('Bağlantı', 'Connection'), PROVIDERS[s.ai.provider]?.name + (s.ai.providers[s.ai.provider]?.model ? ' · ' + s.ai.providers[s.ai.provider].model : ''), html`<a class="btn ${st === 'unconfigured' ? 'primary' : ''}" href="#/aisettings">${icon('key')}${st === 'unconfigured' ? L('Yapay Zekâyı Yapılandır', 'Configure AI') : L('Yapay Zekâ Ayarları', 'AI Settings')}</a>`)}
          ${row(L('Varsayılan AI modu', 'Default AI mode'), L('AI panelinin açılış modu', 'The mode the AI panel opens in'), html`<select class="input" id="aiMode" style="width:auto">${AI_MODE_NAMES.map(([v, tr, en]) => html`<option value="${v}" ${s.defaultAiMode === v ? 'selected' : ''}>${L(tr, en)}</option>`)}</select>`)}
          ${row(L('Kitap pasajlarını AI’a gönder', 'Send book passages to AI'), L('Kitap sorularında yalnızca ilgili kısa pasajlar gönderilir.', 'For book questions only short relevant passages are sent.'), sw('share', s.aiShareBooks))}
        </section>

        <section class="settings-section" id="set-shortcuts"><h2>${L('Kısayollar', 'Shortcuts')}</h2>
          <div class="grid g3">${[['next', L('Sonraki', 'Next')], ['repeat', L('Tekrarla', 'Repeat')], ['help', L('Yardım', 'Help')]].map(([k, t]) => html`<label class="field"><span>${t}</span><input class="input" maxlength="1" data-sc="${k}" value="${s.shortcuts[k]}" style="width:70px;text-align:center"></label>`)}</div>
          <table class="shortcut-table">${SHORTCUTS().map(([k, d]) => html`<tr><td>${k.split(' ').map((x) => html`<kbd>${x}</kbd> `)}</td><td>${d}</td></tr>`)}</table>
        </section>

        <section class="settings-section" id="set-sources"><h2>${L('Sözlük kaynakları', 'Dictionary sources')}</h2>
          ${row(L('Yeni kelime kartlarına hafıza ipucu yaz', 'Write a memory hint for new word cards'), L('Kelimeyi kartlara kaydedince AI, anahtar kelime yöntemiyle bir ses köprüsü ve görüntü yazar (yalnız AI yapılandırılmışsa; kart başına bir küçük istek). Kapalıyken ipucunu kartta elle üretebilir ya da kendin yazabilirsin.', 'When you save a word, the AI writes a sound bridge and image with the keyword method (only if AI is configured; one small request per card). When off, you can still create or write hints on the card.'), sw('mnemoAuto', s.mnemo?.auto !== false))}
          ${row(L('TDK Güncel Türkçe Sözlük’ü sorgula', 'Query the TDK Turkish dictionary'), L('TDK içeriği © Türk Dil Kurumu; yalnızca kişisel çalışma için sorgulanır.', 'TDK content is © Türk Dil Kurumu; queried for personal study only.'), sw('tdk', s.tdkEnabled))}
          <p class="field-help">${L('Wiktionary içeriği CC BY-SA 4.0 lisanslıdır ve her girişte atıfla gösterilir. Çevrimdışı önbellek:', 'Wiktionary content is CC BY-SA 4.0 and shown with attribution on every entry. Offline cache:')} ${counts.lex} ${L('kayıt', 'entries')}.</p>
          <button class="btn sm" id="clearLex" style="margin-top:8px">${L('Sözlük önbelleğini temizle', 'Clear dictionary cache')}</button>
        </section>

        <section class="settings-section" id="set-data"><h2>${L('Veri ve yedek', 'Data & backups')}</h2>
          <p class="small ink2">${counts.cards} ${L('kart', 'cards')} · ${counts.books} ${L('kitap', 'books')} · ${counts.notes} ${L('not/alıntı', 'notes/quotes')}</p>
          <p class="field-help">${L('Dışa aktarım API anahtarlarını ve şifreleme anahtarını asla içermez. Telefon ↔ bilgisayar arasında taşımak için dışa/içe aktar (birleştirerek içe aktarır). Otomatik bulut senkronizasyonu yok.', 'Exports never contain API keys or the encryption key. Move data between phone and computer with export/import (import merges). There is no automatic cloud sync.')}</p>
          <p class="small" style="margin-top:6px">${L('Son dışa aktarım', 'Last export')}: <b id="lastBk">${lastBackup ? new Date(lastBackup).toLocaleString(s.lang === 'tr' ? 'tr-TR' : 'en-GB') : L('hiç', 'never')}</b></p>
          ${row(L('Haftalık yedek hatırlatıcısı', 'Weekly backup reminder'), L('Son dışa aktarımdan 7 gün geçince uygulama açılışında bir kez hatırlatır. API anahtarları yedeğe asla girmez.', 'After 7 days without an export, reminds you once when the app opens. API keys are never included in a backup.'), sw('bkRem', s.backupReminder !== false))}
          <div class="btn-row" style="margin-top:10px"><button class="btn" id="exp">${icon('upload')}${L('Dışa aktar', 'Export')}</button><button class="btn" id="imp">${L('İçe aktar', 'Import')}</button></div>
          <div class="field-label" style="margin-top:16px">${L('Yükseltme öncesi otomatik yedekler', 'Automatic pre-upgrade backups')}</div>
          ${backups.length ? html`<div class="stack">${backups.map((b) => html`<div class="list-row small"><span class="grow">${b.key.replace('backup:', 'v')} · ${new Date(b.at).toLocaleString()}</span><button class="btn sm" data-bk="${b.key}">${L('İndir', 'Download')}</button></div>`)}</div>` : html`<p class="small muted">${L('Henüz yok.', 'None yet.')}</p>`}
          <div class="row" style="margin-top:16px"><button class="btn danger" id="wipe">${icon('trash')}${L('Tüm verileri sil', 'Delete all data')}</button></div>
        </section>

        <section class="settings-section" id="set-about"><h2>${L('Hakkında', 'About')}</h2>
          <p class="small ink2">VERBUM · ${L('Dil. Düşünce. Etki.', 'Language. Thought. Influence.')} · v${APP_VERSION}</p>
          <p class="tiny muted">${L('Yazı tipleri: Inter, Amiri (SIL OFL). Simgeler: Lucide (ISC). Tekrar algoritması: FSRS (ts-fsrs, MIT). PDF: pdf.js (Apache-2.0). EPUB/DOCX: JSZip (MIT).', 'Fonts: Inter, Amiri (SIL OFL). Icons: Lucide (ISC). Scheduling: FSRS (ts-fsrs, MIT). PDF: pdf.js (Apache-2.0). EPUB/DOCX: JSZip (MIT).')}</p>
        </section>
      </div>
    </div>`);

  const again = () => render(el, params);
  el.querySelectorAll('[data-seg]').forEach((b) => (b.onclick = async () => {
    const k = b.dataset.seg; const v = /^(dailyMinutes|newPerDay)$/.test(k) ? Number(b.dataset.v) : b.dataset.v;
    await setSetting(k, v); if (k !== 'lang') again();
  }));
  $('#sbCol', el).onchange = (e) => setSetting('sidebar.collapsed', e.target.checked);
  $('#sbRec', el).onchange = (e) => setSetting('sidebar.showRecents', e.target.checked);
  $('#clrRec', el).onclick = async () => { await setSetting('recents', []); toast(L('Temizlendi.', 'Cleared.'), 'ok', 1400); };
  el.querySelectorAll('[data-fav]').forEach((c) => (c.onclick = async () => { const f = s.sidebar.favourites.slice(); const i = f.indexOf(c.dataset.fav); i >= 0 ? f.splice(i, 1) : f.push(c.dataset.fav); await setSetting('sidebar.favourites', f); again(); }));
  const move = async (i, d) => { const o = s.home.order.slice(); [o[i], o[i + d]] = [o[i + d], o[i]]; await setSetting('home.order', o, { silent: true }); again(); };
  el.querySelectorAll('[data-up]').forEach((b) => (b.onclick = () => move(Number(b.dataset.up), -1)));
  el.querySelectorAll('[data-down]').forEach((b) => (b.onclick = () => move(Number(b.dataset.down), 1)));
  el.querySelectorAll('[data-show]').forEach((c) => (c.onchange = () => { const h = new Set(s.home.hidden); c.checked ? h.delete(c.dataset.show) : h.add(c.dataset.show); setSetting('home.hidden', [...h], { silent: true }); }));
  $('#homeReset', el).onclick = async () => { await setSetting('home', { order: HOME_SECTIONS.slice(), hidden: [], pinned: [] }, { silent: true }); again(); };
  el.querySelectorAll('[data-prio]').forEach((c) => (c.onclick = async () => { const p = new Set(s.priorities); p.has(c.dataset.prio) ? p.delete(c.dataset.prio) : p.add(c.dataset.prio); await setSetting('priorities', [...p], { silent: true }); again(); }));
  $('#aiMode', el).onchange = (e) => setSetting('defaultAiMode', e.target.value, { silent: true }).then(() => toast(L('Kaydedildi.', 'Saved.'), 'ok', 1200));
  $('#share', el).onchange = (e) => setSetting('aiShareBooks', e.target.checked, { silent: true });
  $('#tdk', el).onchange = (e) => setSetting('tdkEnabled', e.target.checked, { silent: true });
  $('#mnemoAuto', el).onchange = (e) => setSetting('mnemo.auto', e.target.checked, { silent: true });
  $('#bkRem', el).onchange = (e) => setSetting('backupReminder', e.target.checked, { silent: true });
  el.querySelectorAll('[data-sc]').forEach((i) => (i.onchange = () => {
    const v = i.value.trim().toLowerCase();
    const others = Object.entries(s.shortcuts).filter(([k]) => k !== i.dataset.sc).map(([, x]) => x);
    if (!v || /[0-9 ]/.test(v) || others.includes(v)) { toast(L('Bu tuş kullanılamaz ya da zaten atanmış.', 'That key cannot be used or is already assigned.'), 'bad'); i.value = s.shortcuts[i.dataset.sc]; return; }
    setSetting('shortcuts.' + i.dataset.sc, v, { silent: true }).then(() => { toast(L('Kısayol kaydedildi.', 'Shortcut saved.'), 'ok', 1200); again(); });
  }));
  $('#clearLex', el).onclick = async () => { if (await confirmBox(L('Sözlük önbelleği silinsin mi? (Kartların etkilenmez.)', 'Clear the dictionary cache? (Your cards are not affected.)'))) { await db.clear('lex'); toast(L('Önbellek temizlendi.', 'Cache cleared.'), 'ok'); again(); } };
  $('#exp', el).onclick = () => exportFlow();
  $('#imp', el).onclick = async () => { const f = await pickFile('.json,application/json'); if (!f) return; if (await importFlow(f)) setTimeout(() => location.reload(), 900); };
  el.querySelectorAll('[data-bk]').forEach((b) => (b.onclick = () => { const bk = backups.find((x) => x.key === b.dataset.bk); download(`verbum-${bk.key.replace(':', '-')}.json`, JSON.stringify(bk.data)); }));
  $('#wipe', el).onclick = async () => { if (await confirmBox(L('Tüm kartlar, kitaplar, notlar, anahtarlar ve ayarlar bu cihazdan kalıcı olarak silinsin mi? Bu geri alınamaz.', 'Permanently delete all cards, books, notes, keys and settings from this device? This cannot be undone.'))) { await wipeAll(); location.reload(); } };
  const nav = el.querySelectorAll('.settings-nav a');
  nav.forEach((a) => (a.onclick = (e) => { e.preventDefault(); el.querySelector(a.getAttribute('href'))?.scrollIntoView({ behavior: state.settings.motion === 'off' ? 'auto' : 'smooth' }); nav.forEach((x) => x.classList.toggle('on', x === a)); }));
  if (params[0]) setTimeout(() => el.querySelector('#set-' + params[0])?.scrollIntoView(), 50);
  // Settings search: accent-insensitive, matches labels, help text and section titles.
  $('#setQ', el).oninput = (e) => {
    const q = foldKey(e.target.value.trim()); let any = false;
    el.querySelectorAll('.settings-section').forEach((sec) => {
      const head = foldKey(sec.querySelector('h2')?.textContent || ''), rows = [...sec.querySelectorAll('.setting-row')];
      let hits = 0;
      rows.forEach((r) => { const m = !q || head.includes(q) || foldKey(r.textContent).includes(q); r.hidden = !m; r.classList.toggle('hit', !!q && m && !head.includes(q)); if (m) hits++; });
      const show = !q || head.includes(q) || hits > 0 || (!rows.length && foldKey(sec.textContent).includes(q));
      sec.hidden = !show; if (show) any = true;
    });
    nav.forEach((a) => (a.hidden = !!q && el.querySelector(a.getAttribute('href'))?.hidden));
    $('#setNone', el).hidden = any;
  };
}
