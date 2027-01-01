import { html, $ } from '../core/util.js';
import { L, state, setContext, setSetting, toast } from '../core/state.js';
import { icon } from '../ui/components.js';
import { SCREENS } from '../ui/nav.js';
import { CATALOG, visitsOf } from '../ui/catalog.js';
import { info } from './hub.js';
import { TRACKS } from '../data/lessons.js';

// MODULE PAGE (Trader Math activity page): before you start (left) · your statistics (right) · how it
// works (below) · lessons and AI drill for this area. Nothing starts until “Başla” is pressed.
export async function render(el, params) {
  const id = params[0];
  const c = CATALOG[id];
  if (!c) { location.replace('#/learn'); return; }
  const i = info(id);
  setContext({ label: i.title, text: i.desc });
  globalThis.verbumCrumb?.(i.title);
  let st = []; try { st = (await c.stats?.()) || []; } catch {}
  const v = await visitsOf(id);
  const track = c.lessons != null && c.lessons !== '' ? TRACKS.find((t) => t.id === c.lessons) : null;
  const done = (await import('../core/db.js').then((m) => m.kvGet('lessons:done', {}))) || {};
  const fav = state.settings.sidebar.favourites || [];
  const hubName = { konus: L('Konuş', 'Speak'), learn: L('Dil', 'Language'), practice: L('Pratik', 'Practice'), knowledge: L('Bilgi', 'Knowledge'), growth: L('İlerleme', 'Progress') }[c.hub];
  el.innerHTML = String(html`<div class="hero" style="max-width:none">${c.hub ? html`<a class="btn ghost sm" href="#/${c.hub}">${icon('back')}${hubName}</a>` : ''}
      <div class="row" style="gap:12px;margin-top:10px;align-items:center"><span class="hc-ic mod-ic">${icon(i.icon)}</span><div class="grow"><h1 style="margin:0">${i.title}</h1><p class="lede" style="margin-top:4px">${i.desc}</p></div>
      ${SCREENS[id] ? html`<button class="icon-btn" id="modStar" aria-pressed="${fav.includes(id)}" title="${fav.includes(id) ? L('Yer iminden çıkar', 'Remove bookmark') : L('Yer imlerine ekle', 'Bookmark')}" aria-label="${L('Yer imi', 'Bookmark')}">${icon('star')}</button>` : ''}</div></div>
    <div class="mod-grid">
      <div class="card"><h3 style="margin-top:0">${L('Başlamadan önce', 'Before you start')}</h3>
        <dl class="mod-facts"><dt>${L('Süre', 'Time')}</dt><dd>≈ ${c.mins} ${L('dk', 'min')}</dd><dt>${L('Yöntem', 'Method')}</dt><dd>${L(...c.method)}</dd><dt>${L('Kayıtlar', 'Saved')}</dt><dd>${L('Bu cihazda; yedekle dışa aktarılır.', 'On this device; included in backups.')}</dd></dl>
        <div class="row" style="gap:8px;flex-wrap:wrap"><a class="btn primary lg" href="${i.href}" id="modStart">${icon('play')}${L('Başla', 'Start')}</a>
          ${track ? html`<a class="btn" href="#/lessons/${track.id}">${icon('layers')}${L('Önce dersi oku', 'Read the lesson first')}</a>` : ''}
          ${c.drill ? html`<a class="btn" href="#/drills/${c.drill === 'lesson' ? '' : c.drill}">${icon('bolt')}${L('AI egzersizi', 'AI drill')}</a>` : ''}</div>
      </div>
      <div class="card"><h3 style="margin-top:0">${L('İstatistiklerin', 'Your statistics')}</h3>
        <div class="mod-stats">${st.map(([k, val]) => html`<div class="mod-stat"><b>${val}</b><span>${k}</span></div>`)}
          <div class="mod-stat"><b>${v ? v.n : 0}</b><span>${L('kez açıldı', 'times opened')}</span></div>
          <div class="mod-stat"><b>${v ? new Date(v.last).toLocaleDateString(L('tr-TR', 'en-GB')) : '—'}</b><span>${L('son açılış', 'last opened')}</span></div></div>
        ${!st.length && !v ? html`<p class="small muted" style="margin-top:10px">${L('Bu alanda henüz kayıt yok; başladığında sayılar burada görünür.', 'No records here yet; numbers appear once you start.')}</p>` : ''}
      </div>
    </div>
    <div class="card" style="margin-top:var(--gap)"><h3 style="margin-top:0">${L('Nasıl çalışır', 'How it works')}</h3><ol class="mod-how">${c.how.map((h) => html`<li>${L(...h)}</li>`)}</ol></div>
    ${track ? html`<div class="card" style="margin-top:var(--gap)"><div class="row between"><h3 style="margin:0">${L('Derinlemesine', 'In depth')}: ${L(...track.t)}</h3><a class="small" href="#/lessons/${track.id}">${L('Parkur', 'Track')} →</a></div>
      <div class="stack" style="gap:6px;margin-top:10px">${track.lessons.map((l, k) => html`<a class="row dr-hrow" href="#/lessons/${track.id}/${l.id}"><span class="tech-num" style="min-width:28px;display:grid;place-items:center">${k + 1}</span><span class="grow">${L(...l.t)}</span><span class="tiny muted">≈ ${l.mins} ${L('dk', 'min')}</span>${done[track.id + '.' + l.id] ? html`<span class="badge ok">✓</span>` : ''}</a>`)}</div></div>` : ''}`);
  $('#modStar', el)?.addEventListener('click', async (e) => {
    const f = (state.settings.sidebar.favourites || []).slice(), k = f.indexOf(id);
    k >= 0 ? f.splice(k, 1) : f.push(id);
    await setSetting('sidebar.favourites', f);
    e.currentTarget.setAttribute('aria-pressed', String(k < 0));
    toast(k < 0 ? L('Yer imlerine eklendi.', 'Bookmarked.') : L('Yer iminden çıkarıldı.', 'Bookmark removed.'), 'ok', 1400);
  });
}
