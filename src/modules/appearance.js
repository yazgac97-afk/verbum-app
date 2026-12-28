import { html, $, $$ } from '../core/util.js';
import { L, state, setSetting, setContext, THEMES, ACCENTS, toast } from '../core/state.js';
import { icon } from '../ui/components.js';

// APPEARANCE — theme (six palettes with live previews), accent colour, text size, density, contrast
// and motion. Every control writes through setSetting(), which persists to IndexedDB and re-applies
// the tokens on <html> immediately, so the whole app (including this page) is the live preview.

const SIZES = [[0.875, '87%'], [0.94, '94%'], [1, '100%'], [1.06, '106%'], [1.12, '112%'], [1.19, '119%'], [1.25, '125%']];

const preview = (id, accent) => html`<div class="preview" data-theme="${id}" style="${accent ? `--accent:${accent}` : ''}" aria-hidden="true">
  <div class="p-side"><i class="on"></i><i></i><i></i><i></i></div>
  <div class="p-main"><div class="p-title">Verbum</div><div class="p-card"><i></i><i></i></div><div class="p-btn"></div></div></div>`;

const seg = (key, val, opts) => html`<div class="seg" role="radiogroup">${opts.map(([v, t]) => html`<button data-seg="${key}" data-v="${v}" class="${String(val) === String(v) ? 'on' : ''}" role="radio" aria-checked="${String(val) === String(v)}">${t}</button>`)}</div>`;
const row = (label, help, control) => html`<div class="setting-row"><div class="grow"><div>${label}</div>${help ? html`<div class="field-help">${help}</div>` : ''}</div><div>${control}</div></div>`;

export async function render(el) {
  setContext({ label: L('Görünüm', 'Appearance') });
  const draw = () => {
    const s = state.settings;
    const custom = /^#[0-9a-f]{6}$/i.test(s.accent || '') ? s.accent : '';
    const TERM = { terminal: { cyan: '#2FB8E0', amber: '#FFB02E', green: '#4FD18B' }, 'terminal-light': { cyan: '#0B6E9E', amber: '#8A5300', green: '#0F6B47' } };
    const isTerm = !!TERM[s.theme], ta = ['cyan', 'amber', 'green'].includes(s.termAccent) ? s.termAccent : 'cyan';
    const themeAccent = isTerm ? TERM[s.theme][ta] : THEMES[s.theme].accent;
    el.innerHTML = String(html`
      <div class="hero"><h1>${L('Görünüm', 'Appearance')}</h1><p class="lede">${L('Değişiklikler anında uygulanır ve bu cihazda saklanır.', 'Changes apply instantly and are saved on this device.')}</p></div>

      <section class="settings-section" id="ap-theme"><h2>${L('Tema', 'Theme')}</h2>
        <div class="theme-grid" role="radiogroup" aria-label="${L('Tema', 'Theme')}">
          ${Object.entries(THEMES).map(([id, t]) => html`<button class="theme-card ${s.theme === id ? 'on' : ''}" data-theme-id="${id}" role="radio" aria-checked="${s.theme === id}">
            ${preview(id, custom)}<span class="tc-name"><span>${L(t.tr, t.en)}</span>${s.theme === id ? icon('check') : html`<span class="tiny muted">${t.dark ? L('Koyu', 'Dark') : L('Açık', 'Light')}</span>`}</span></button>`)}
        </div>
      </section>

      <section class="settings-section" id="ap-nav"><h2>${L('Navigasyon', 'Navigation')}</h2>
        ${row(L('Telefonda alt sekmeler', 'Bottom tabs on phones'), L('Kapalıyken menü sol üstteki düğmeden açılır (Trader Math düzeni). Açıkken eski beş sekme altta durur.', 'When off, the menu opens from the top-left button (Trader Math layout). When on, the old five tabs sit at the bottom.'),
          html`<label class="switch"><input type="checkbox" id="navTabs" ${s.sidebar?.tabs ? 'checked' : ''}><i></i></label>`)}
        ${row(L('Menüde son açılanlar', 'Recent items in the menu'), L('Yer imlerinin altında son açtığın dört ekran.', 'The four screens you opened last, under bookmarks.'),
          html`<label class="switch"><input type="checkbox" id="navRecent" ${s.sidebar?.showRecents !== false ? 'checked' : ''}><i></i></label>`)}
      </section>

      <section class="settings-section" id="ap-accent"><h2>${L('Vurgu rengi', 'Accent colour')}</h2>
        <p class="field-help" style="margin-bottom:12px">${L('Düğmeler, seçimler, ilerleme çubukları ve bağlantılarda kullanılır. Varsayılan, temanın kendi vurgusudur.', 'Used for buttons, selections, progress bars and links. The default is the theme’s own accent.')}</p>
        ${isTerm ? html`<div class="row" style="gap:10px;margin-bottom:12px;flex-wrap:wrap" id="termAcc"><span class="small">${L('Terminal vurgusu', 'Terminal accent')}</span>
          <div class="seg" role="radiogroup" aria-label="${L('Terminal vurgusu', 'Terminal accent')}">${[['cyan', L('Camgöbeği', 'Cyan')], ['amber', L('Kehribar', 'Amber')], ['green', L('Yeşil', 'Green')]].map(([v, t]) => html`<button data-seg="termAccent" data-v="${v}" class="${ta === v ? 'on' : ''}" role="radio" aria-checked="${ta === v}"><span class="dot-sw" style="background:${TERM[s.theme][v]}"></span>${t}</button>`)}</div>
          ${custom ? html`<span class="tiny muted">${L('Özel renk seçili olduğu için o kullanılıyor; “Sıfırla” ile terminal vurgusuna dönersin.', 'A custom colour is selected, so it is used; “Reset” returns to the terminal accent.')}</span>` : ''}</div>` : ''}
        <div class="swatches" role="radiogroup" aria-label="${L('Vurgu rengi', 'Accent colour')}">
          <button class="swatch ${!custom ? 'on' : ''}" data-accent="" style="background:${themeAccent}" title="${L('Tema varsayılanı', 'Theme default')}" aria-label="${L('Tema varsayılanı', 'Theme default')}" role="radio" aria-checked="${!custom}"></button>
          ${ACCENTS.filter((c) => c.toLowerCase() !== themeAccent.toLowerCase()).map((c) => html`<button class="swatch ${custom.toLowerCase() === c.toLowerCase() ? 'on' : ''}" data-accent="${c}" style="background:${c}" aria-label="${c}" title="${c}" role="radio" aria-checked="${custom.toLowerCase() === c.toLowerCase()}"></button>`)}
          <label class="row small" style="gap:8px;margin-left:4px"><input type="color" id="accPick" value="${custom || themeAccent}" aria-label="${L('Özel renk', 'Custom colour')}"><span class="muted">${L('Özel', 'Custom')}</span></label>
          ${custom ? html`<button class="btn sm ghost" id="accReset">${icon('undo')}<span>${L('Sıfırla', 'Reset')}</span></button>` : ''}
        </div>
      </section>

      <section class="settings-section" id="ap-text"><h2>${L('Metin ve yoğunluk', 'Text & density')}</h2>
        ${row(L('Yazı boyutu', 'Text size'), L('Tüm arayüz ölçeklenir; okuyucunun kendi boyutu ayrıca ayarlanır.', 'Scales the whole interface; the reader keeps its own size setting.'),
          html`<div class="row" style="gap:10px;flex-wrap:nowrap"><button class="icon-btn" id="fsDown" aria-label="${L('Küçült', 'Smaller')}" ${s.fontScale <= 0.875 ? 'disabled' : ''}>${icon('minus')}</button>
            <input type="range" id="fs" min="0.875" max="1.25" step="0.005" value="${s.fontScale}" style="width:150px" aria-label="${L('Yazı boyutu', 'Text size')}">
            <button class="icon-btn" id="fsUp" aria-label="${L('Büyüt', 'Larger')}" ${s.fontScale >= 1.25 ? 'disabled' : ''}>${icon('plus')}</button><span class="small mono" id="fsVal" style="min-width:40px">${Math.round(s.fontScale * 100)}%</span></div>`)}
        ${row(L('Arayüz yoğunluğu', 'Interface density'), L('Kart iç boşluğu, kontrol yüksekliği ve satır aralığı.', 'Card padding, control height and spacing.'),
          seg('density', s.density, [['dense', L('Çok sık', 'Dense')], ['compact', L('Sıkı', 'Compact')], ['comfortable', L('Rahat', 'Comfortable')], ['spacious', L('Geniş', 'Spacious')]]))}
        ${row(L('Doğru cevaptan sonra otomatik geç', 'Auto-advance after a correct answer'), L('Ders alıştırmalarında doğru cevaptan 1,4 sn sonra sıradaki soruya geçer. Yanlışta her zaman bekler.', 'In lesson exercises, moves to the next question 1.4 s after a right answer. Always waits after a wrong one.'),
          html`<label class="switch"><input type="checkbox" id="autoAdv" ${s.practice?.autoAdvance ? 'checked' : ''}><i></i></label>`)}
        ${row(L('AI şeridi', 'AI strip'), L('Kompakt: ekrana en uygun bir-iki eylem, “Sor” ve “Tümü”. Tam: bütün hazır eylemler ve soru kutusu her ekranda açık.', 'Compact: the one or two most relevant actions, “Ask” and “All”. Full: every ready action and the question box on every screen.'),
          html`<div class="seg" role="radiogroup" aria-label="${L('AI şeridi', 'AI strip')}"><button data-strip="0" class="${s.aiStrip?.full ? '' : 'on'}" role="radio" aria-checked="${!s.aiStrip?.full}">${L('Kompakt', 'Compact')}</button><button data-strip="1" class="${s.aiStrip?.full ? 'on' : ''}" role="radio" aria-checked="${!!s.aiStrip?.full}">${L('Tam', 'Full')}</button></div>`)}
        ${row(L('AI paneli sayfanın yanında', 'AI panel beside the page'), L('Açık katlanabilir telefon ve tablet genişliğinde sabitlenmiş AI paneli dersi kapatmaz; solda ders, sağda panel durur.', 'On unfolded foldables and tablets the docked AI panel does not cover the lesson: lesson on the left, panel on the right.'),
          html`<label class="switch"><input type="checkbox" id="aiSplit" ${s.aiPanel?.split !== false ? 'checked' : ''}><i></i></label>`)}
        ${row(L('Yüksek kontrast', 'High contrast'), L('İkincil metinleri ve çizgileri belirginleştirir.', 'Strengthens secondary text and borders.'),
          html`<label class="switch"><input type="checkbox" id="hc" ${s.contrast === 'high' ? 'checked' : ''}><i></i></label>`)}
        ${row(L('Animasyon', 'Motion'), L('Sistemde “hareketi azalt” açıksa her zaman azaltılır.', 'Always reduced when the system “reduce motion” setting is on.'),
          seg('motion', s.motion, [['full', L('Tam', 'Full')], ['reduced', L('Azaltılmış', 'Reduced')], ['off', L('Kapalı', 'Off')]]))}
      </section>

      <section class="settings-section" id="ap-type"><h2>${L('Tipografi', 'Typography')}</h2>
        ${row(L('Sözlük başlıkları ve alıntılar', 'Dictionary headwords & quotations'), L('Literata editoryal bir serif; Inter arayüz yazı tipi.', 'Literata is an editorial serif; Inter is the interface typeface.'),
          seg('type.headwords', s.type?.headwords || 'serif', [['serif', 'Literata'], ['sans', 'Inter']]))}
        ${row(L('Okuma yazı tipi', 'Reading typeface'), L('Kitap okuyucuda kullanılır.', 'Used in the book reader.'), seg('reader.font', s.reader?.font || 'serif', [['serif', 'Literata'], ['sans', 'Inter']]))}
        ${[['size', L('Okuma boyutu', 'Reading size'), 0.9, 1.6, 0.02, (v) => Math.round(v * 16) + 'px'], ['lh', L('Satır aralığı', 'Line spacing'), 1.4, 2.2, 0.05, (v) => v.toFixed(2)], ['para', L('Paragraf aralığı', 'Paragraph spacing'), 0.4, 2, 0.1, (v) => v.toFixed(1) + 'em'], ['width', L('Okuma genişliği', 'Reading width'), 480, 920, 20, (v) => v + 'px']].map(([k, label, mn, mx, st, f]) => {
          const v = Number(s.reader?.[k] ?? { size: 1.12, lh: 1.75, para: 1, width: 680 }[k]);
          return row(label, '', html`<div class="row" style="gap:10px;flex-wrap:nowrap"><input type="range" min="${mn}" max="${mx}" step="${st}" value="${v}" data-reader="${k}" style="width:160px" aria-label="${label}"><span class="small mono" style="min-width:52px" data-out="${k}">${f(v)}</span></div>`);
        })}
        ${row(L('Osmanlıca (Arap harfli) yazı boyutu', 'Ottoman (Arabic-script) text size'), html`<span class="arabic" style="font-size:calc(1.3em * var(--arabic-scale))">لسان · كتاب</span>`,
          html`<div class="row" style="gap:10px;flex-wrap:nowrap"><input type="range" min="0.9" max="1.6" step="0.05" value="${s.type?.ottomanScale || 1.15}" id="osz" style="width:160px" aria-label="${L('Osmanlıca yazı boyutu', 'Ottoman text size')}"><span class="small mono" id="oszv" style="min-width:52px">${Math.round((s.type?.ottomanScale || 1.15) * 100)}%</span></div>`)}
      </section>

      <section class="settings-section" id="ap-sample"><h2>${L('Önizleme', 'Preview')}</h2>
        <div class="live-sample">
          <div class="row between" style="margin-bottom:6px"><span class="eyebrow">${L('Günün kelimesi', 'Word of the day')} · TR</span><span class="badge b">${L('yeni', 'new')}</span></div>
          <div class="headword" style="font-size:var(--t-2xl)">müstesna</div>
          <div class="entry-meta"><span class="pos">${L('sıfat', 'adjective')}</span><span>Ar. istisnâ</span></div>
          <p class="def" style="margin-top:8px">${L('Benzerlerinden ayrı tutulan; eşi az bulunur, seçkin. — İğdiş, ıslık, çağrı, öğüt, şükür: Türkçe karakterler.', 'Exceptional; set apart from its peers. — İğdiş, ıslık, çağrı, öğüt, şükür: Turkish characters.')}</p>
          <div class="row" style="margin-top:12px"><button class="btn primary sm" type="button">${icon('plus')}<span>${L('Karta ekle', 'Add card')}</span></button><button class="btn sm" type="button">${icon('speaker')}<span>${L('Dinle', 'Listen')}</span></button><span class="grow"></span><div class="progress" style="max-width:140px"><i style="width:62%"></i></div></div>
        </div>
        <p class="field-help" style="margin-top:8px">${L('Bu örnek yalnızca görünümü gösterir; düğmeleri işlevsizdir.', 'This sample only illustrates the look; its buttons do nothing.')}</p>
      </section>

      <div class="row" style="margin-top:var(--s-4)"><button class="btn ghost" id="apReset">${icon('undo')}<span>${L('Görünümü varsayılana döndür', 'Reset appearance to defaults')}</span></button></div>`);

    el.querySelectorAll('[data-theme-id]').forEach((b) => (b.onclick = async () => { await setSetting('theme', b.dataset.themeId); draw(); }));
    el.querySelectorAll('[data-accent]').forEach((b) => (b.onclick = async () => { await setSetting('accent', b.dataset.accent); draw(); }));
    const pick = $('#accPick', el);
    pick.oninput = () => setSetting('accent', pick.value, { silent: true });
    pick.onchange = async () => { await setSetting('accent', pick.value); draw(); };
    $('#accReset', el)?.addEventListener('click', async () => { await setSetting('accent', ''); draw(); });
    const fs = $('#fs', el), fsVal = $('#fsVal', el);
    const setFs = async (v, redraw) => { v = Math.min(1.25, Math.max(0.875, Math.round(v * 1000) / 1000)); fsVal.textContent = Math.round(v * 100) + '%'; await setSetting('fontScale', v, { silent: !redraw }); if (redraw) draw(); };
    fs.oninput = () => setFs(Number(fs.value), false);
    fs.onchange = () => setFs(Number(fs.value), true);
    const step = (d) => { const cur = state.settings.fontScale; const i = SIZES.findIndex(([v]) => v >= cur - 0.001); const next = d > 0 ? SIZES.find(([v]) => v > cur + 0.001) : [...SIZES].reverse().find(([v]) => v < cur - 0.001); if (next) setFs(next[0], true); else if (i < 0) setFs(cur, true); };
    $('#fsDown', el).onclick = () => step(-1);
    $('#fsUp', el).onclick = () => step(1);
    $('#navTabs', el)?.addEventListener('change', (e) => setSetting('sidebar.tabs', e.target.checked));
    $('#navRecent', el)?.addEventListener('change', (e) => setSetting('sidebar.showRecents', e.target.checked));
    $('#autoAdv', el)?.addEventListener('change', (e) => setSetting('practice.autoAdvance', e.target.checked, { silent: true }));
    $$('[data-strip]', el).forEach((b) => b.addEventListener('click', async () => { await setSetting('aiStrip.full', b.dataset.strip === '1', { silent: true }); $$('[data-strip]', el).forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); }); }));
    $('#aiSplit', el)?.addEventListener('change', async (e) => { await setSetting('aiPanel.split', e.target.checked, { silent: true }); (await import('../ui/aipanel.js')).syncSplit(); });
    el.querySelectorAll('[data-seg]').forEach((b) => (b.onclick = async () => { await setSetting(b.dataset.seg, b.dataset.v); draw(); }));
    const FMT = { size: (v) => Math.round(v * 16) + 'px', lh: (v) => v.toFixed(2), para: (v) => v.toFixed(1) + 'em', width: (v) => v + 'px' };
    el.querySelectorAll('[data-reader]').forEach((i) => {
      i.oninput = () => { const k = i.dataset.reader, v = Number(i.value); el.querySelector(`[data-out="${k}"]`).textContent = FMT[k](v); };
      i.onchange = () => setSetting('reader', { ...(state.settings.reader || {}), [i.dataset.reader]: Number(i.value) }, { silent: true });
    });
    const osz = $('#osz', el);
    osz.oninput = () => { $('#oszv', el).textContent = Math.round(Number(osz.value) * 100) + '%'; document.documentElement.style.setProperty('--arabic-scale', osz.value); };
    osz.onchange = () => setSetting('type.ottomanScale', Number(osz.value), { silent: true });
    $('#hc', el).onchange = async (e) => { await setSetting('contrast', e.target.checked ? 'high' : 'normal'); draw(); };
    $('#apReset', el).onclick = async () => {
      for (const [k, v] of [['theme', 'graphite'], ['accent', ''], ['termAccent', 'cyan'], ['fontScale', 1], ['density', 'comfortable'], ['contrast', 'normal'], ['motion', 'full'], ['type', { headwords: 'serif', ottomanScale: 1.15 }], ['reader', { ...(state.settings.reader || {}), size: 1.12, lh: 1.75, para: 1, width: 680, font: 'serif' }]]) await setSetting(k, v, { silent: true });
      await setSetting('theme', 'graphite');
      toast(L('Görünüm varsayılana döndü.', 'Appearance reset.'), 'ok', 1600); draw();
    };
  };
  draw();
}
