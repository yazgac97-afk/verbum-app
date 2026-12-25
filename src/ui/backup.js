import { html, esc, download } from '../core/util.js';
import { L, toast, APP_VERSION } from '../core/state.js';
import { exportAll, importAll, inspectBackup, kvSet } from '../core/db.js';

// Last successful export (shown in Settings; drives the weekly backup reminder).
const markBackup = () => kvSet('meta:lastBackup', new Date().toISOString()).catch(() => {});
import { modal, icon } from './components.js';

const STORE_NAME = { cards: ['Kartlar', 'Cards'], revlog: ['Tekrar kayıtları', 'Review history'], notes: ['Notlar, alıntılar, ifadeler', 'Notes, quotes, phrases'], sessions: ['Oturumlar ve sohbetler', 'Sessions & conversations'], books: ['Kitap bilgileri', 'Book records'], chunks: ['Kitap metinleri', 'Book text'], lex: ['Sözlük önbelleği', 'Dictionary cache'], usage: ['AI kullanım kaydı', 'AI usage log'], kv: ['Ayarlar ve günlük durum', 'Settings & daily state'] };
const nameOf = (k) => L(...(STORE_NAME[k] || [k, k]));
const kb = (n) => (n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');

// Android: the APK shares the JSON through the system share sheet (save to Files/Drive, send…). A share
// intent cannot carry very large payloads (Binder transaction limit ≈ 1 MB), so large exports are refused
// with an explanation instead of failing silently.
const ANDROID_SHARE_LIMIT = 900 * 1024;

export async function exportFlow() {
  const name = `verbum-yedek-${new Date().toISOString().slice(0, 10)}.json`;
  const android = !!globalThis.VerbumAndroid?.share;
  const data = await exportAll({ skipLex: android, appVersion: APP_VERSION });
  const text = JSON.stringify(data);
  const m = data.meta;
  const parts = android && text.length > ANDROID_SHARE_LIMIT ? splitExport(data, ANDROID_SHARE_LIMIT) : [text];
  const body = html`<h2>${L('Yedeği dışa aktar', 'Export backup')}</h2>
    <p class="small ink2">${L('Bu dosya şunları içerir:', 'This file contains:')}</p>
    <table class="shortcut-table"><tbody>${m.contains.map((k) => html`<tr><td>${nameOf(k)}</td><td class="mono">${m.counts[k]}</td></tr>`)}</tbody></table>
    <p class="small muted" style="margin-top:10px">${L('Dahil değil: ', 'Not included: ')}${m.excluded.join(' · ')}</p>
    <p class="small">${L('Boyut', 'Size')}: <b>${kb(text.length)}</b> · ${L('Uygulama', 'App')} ${APP_VERSION} · ${L('veritabanı', 'database')} v${m.dbVersion}</p>
    ${parts.length > 1 ? html`<div class="notice warn">${L(`Bu yedek tek seferde paylaşılamayacak kadar büyük (Android paylaşım sınırı). ${parts.length} parçaya bölündü; her parça geçerli bir yedek dosyasıdır. Hepsini sırayla paylaşıp kaydet. Geri yüklerken parçaları “Birleştir” ile tek tek içe aktar.`, `This backup is too large to share at once (Android share limit). It has been split into ${parts.length} parts; each part is a valid backup file. Share and save each one; restore them one by one with “Merge”.`)}</div>
      <div class="row" style="margin-top:10px">${parts.map((p, i) => html`<button class="btn" data-part="${i}">${L('Parça', 'Part')} ${i + 1}/${parts.length} · ${kb(p.length)}</button>`)}</div>` : ''}
    <div class="row" style="justify-content:flex-end;margin-top:14px"><button class="btn" data-close>${L('Vazgeç', 'Cancel')}</button>
      ${parts.length > 1 ? '' : html`<button class="btn primary" id="doExp">${android ? L('Paylaş / kaydet', 'Share / save') : L('İndir', 'Download')}</button>`}</div>`;
  const dlg = modal(String(body), { label: L('Yedeği dışa aktar', 'Export backup') });
  dlg.el.querySelectorAll('[data-part]').forEach((b) => (b.onclick = () => {
    const i = Number(b.dataset.part);
    try { globalThis.VerbumAndroid.share(name.replace('.json', `-parca${i + 1}of${parts.length}.json`), parts[i]); if (i === parts.length - 1) markBackup(); b.classList.add('is-success'); b.insertAdjacentHTML('beforeend', ' ✓'); }
    catch (e) { toast(L('Paylaşılamadı: ', 'Share failed: ') + (e.message || e), 'bad', 5000); }
  }));
  dlg.el.querySelector('#doExp') && (dlg.el.querySelector('#doExp').onclick = () => {
    try {
      if (android) globalThis.VerbumAndroid.share(name, text); else download(name, text);
      markBackup();
      dlg.close(); toast(android ? L('Paylaşım menüsü açıldı; “Dosyalar”a kaydetmeyi seçebilirsin.', 'Share sheet opened; choose “Files” to save it.') : L('Yedek indirildi.', 'Backup downloaded.'), 'ok', 3500);
    } catch (e) { toast(L('Dışa aktarılamadı: ', 'Export failed: ') + (e.message || e), 'bad', 5000); }
  });
}

// Splits an export into self-contained backup files below `limit` characters: small stores together,
// large ones (review history, sessions…) sliced by rows.
function splitExport(data, limit) {
  const base = (stores, part) => ({ ...data, stores, meta: { ...data.meta, part } });
  const out = []; let cur = {};
  const flush = () => { if (Object.keys(cur).length) { out.push(cur); cur = {}; } };
  for (const [name, rows] of Object.entries(data.stores)) {
    if (JSON.stringify(rows).length < limit * 0.8) {
      const trial = { ...cur, [name]: rows };
      if (JSON.stringify(trial).length > limit * 0.85) flush();
      cur = { ...cur, [name]: rows };
      continue;
    }
    flush();
    let slice = [], size = 0;
    for (const r of rows) {
      const n = JSON.stringify(r).length + 1;
      if (size + n > limit * 0.85 && slice.length) { out.push({ [name]: slice }); slice = []; size = 0; }
      slice.push(r); size += n;
    }
    if (slice.length) out.push({ [name]: slice });
  }
  flush();
  return out.map((stores, i) => JSON.stringify(base(stores, `${i + 1}/${out.length}`)));
}

export async function importFlow(file) {
  let data;
  try { data = JSON.parse(await file.text()); } catch { toast(L('Bu dosya okunamadı: geçerli bir JSON değil.', 'This file could not be read: it is not valid JSON.'), 'bad', 5000); return false; }
  const info = inspectBackup(data);
  if (!info.ok) { toast(L('Bu bir Verbum yedeği değil ya da bozuk.', 'This is not a Verbum backup, or it is damaged.'), 'bad', 5000); return false; }
  // A file with damaged rows may only be merged: replacing would clear current data and write back less.
  const damaged = Object.keys(info.bad).length > 0 || info.problems.length > 0;
  return new Promise((resolve) => {
    const body = html`<h2>${L('Yedeği geri yükle', 'Restore backup')}</h2>
      ${damaged ? html`<div class="notice warn small">${icon('warn')}<div>${L('Bu dosyada bozuk ya da tanınmayan kayıtlar var. Mevcut verinin üzerine yazılmasın diye yalnızca “Birleştir” açık.', 'This file has damaged or unrecognised entries. To avoid overwriting your current data, only “Merge” is available.')}</div></div>` : ''}
      <p class="small ink2">${esc(file.name)} · ${kb(file.size)}${info.exportedAt ? html` · ${new Date(info.exportedAt).toLocaleString()}` : ''}${info.appVersion ? html` · Verbum ${info.appVersion}` : ''}</p>
      <table class="shortcut-table"><tbody>${Object.entries(info.counts).map(([k, n]) => html`<tr><td>${nameOf(k)}</td><td class="mono">${n}${info.bad[k] ? html` <span class="badge warn">${info.bad[k]} ${L('geçersiz, atlanacak', 'invalid, skipped')}</span>` : ''}</td></tr>`)}</tbody></table>
      ${info.problems.length ? html`<p class="small muted">${L('Tanınmayan bölümler atlanacak: ', 'Unrecognised sections will be skipped: ')}${info.problems.join(', ')}</p>` : ''}
      <div class="stack" style="margin:12px 0">
        <label class="check"><input type="radio" name="imode" value="merge" checked> <span><b>${L('Birleştir', 'Merge')}</b> — ${L('mevcut verine eklenir; bir kartın daha yeni tekrar edilmiş kopyası korunur.', 'added to your data; a card’s more recently reviewed copy is kept.')}</span></label>
        <label class="check"><input type="radio" name="imode" value="replace" ${damaged ? 'disabled' : ''}> <span><b>${L('Değiştir', 'Replace')}</b> — ${L('dosyadaki bölümler mevcut olanların yerine geçer. Önce mevcut verinin otomatik yedeği alınır.', 'sections in the file replace your current ones. Your current data is backed up automatically first.')}</span></label>
      </div>
      <div class="row" style="justify-content:flex-end"><button class="btn" data-close>${L('Vazgeç', 'Cancel')}</button><button class="btn primary" id="doImp">${L('Geri yükle', 'Restore')}</button></div>`;
    const dlg = modal(String(body), { label: L('Yedeği geri yükle', 'Restore backup'), onClose: () => resolve(false) });
    dlg.el.querySelector('#doImp').onclick = async () => {
      const merge = dlg.el.querySelector('input[name="imode"]:checked').value === 'merge';
      dlg.el.querySelector('#doImp').classList.add('is-loading');
      try {
        const sum = await importAll(data, { merge });
        const kept = Object.values(sum).reduce((a, x) => a + x.keptNewer, 0);
        dlg.dismiss(); resolve(true);
        toast(L(`Geri yüklendi.${kept ? ` ${kept} kartın daha yeni kopyası korundu.` : ''}`, `Restored.${kept ? ` Kept the newer copy of ${kept} cards.` : ''}`), 'ok', 4000);
      } catch (e) { dlg.el.querySelector('#doImp').classList.remove('is-loading'); toast(L('Geri yüklenemedi: ', 'Restore failed: ') + e.message, 'bad', 5000); }
    };
  });
}
