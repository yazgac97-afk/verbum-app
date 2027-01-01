import { html, $, $$ } from '../core/util.js';
import { L, state, setContext, setSetting, toast } from '../core/state.js';
import { icon } from '../ui/components.js';
import { SCREENS, HUBS } from '../ui/nav.js';
import { CATALOG, CATS, visitsOf } from '../ui/catalog.js';
import { currentAcademy } from '../academies/profile.js';
import { SECTIONS, LANG_ACADEMIES, academyName } from '../academies/registry.js';

// v0.7 HUBS — Trader Math-style card pages for each area (Learn, Practice, Knowledge, Progress; Explore is
// the old name of Learn and keeps working). A card opens the module page; “Aç” opens the module itself.
export const info = (id) => {
  const c = CATALOG[id] || {}, sc = SCREENS[id] || {};
  return { id, href: c.href || '#/' + id, icon: c.icon || sc.icon || 'compass', title: c.tr ? L(c.tr, c.en) : L(sc.tr || id, sc.en || id), desc: c.d ? L(...c.d) : sc.d ? L(...sc.d) : '', ...c };
};
const POLY = [['home', 'chart', 'Panel', 'Dashboard'], ['compare', 'grid', 'Kavram karşılaştırma', 'Concept comparison'], ['romance', 'layers', 'Romans Laboratuvarı', 'Romance Lab'], ['falsefriends', 'warn', 'Yalancı Eşler', 'False Friends'], ['professor', 'spark', 'AI Profesör', 'AI Professor']];
const PRO = [['phrases', 'folder', 'Kalıplar', 'Phrases'], ['compare', 'grid', 'Dört dilde aynı işlev', 'Same function, four languages'], ['studio', 'quill', 'Yazı stüdyosu', 'Writing studio']];

function academyCards() {
  const ac = currentAcademy();
  let items = [];
  if (LANG_ACADEMIES.includes(ac.id)) items = SECTIONS.flatMap((g) => g.items.map(([id, ic, tr, en]) => ({ href: `#/la/${ac.id}/${id}`, icon: ic, title: L(tr, en), desc: L(...g.group) })));
  else if (ac.id === 'poly') items = POLY.map(([id, ic, tr, en]) => ({ href: `#/poly/${id}`, icon: ic, title: L(tr, en), desc: academyName(ac) }));
  else if (ac.id === 'pro') items = PRO.map(([id, ic, tr, en]) => ({ href: `#/pro/${id}`, icon: ic, title: L(tr, en), desc: academyName(ac) }));
  else if (ac.id === 'ota') items = [{ href: '#/academy/historical', icon: 'cap', title: L('Osmanlıca Akademisi', 'Ottoman Academy'), desc: academyName(ac) }];
  return items.length ? { title: `${ac.code} · ${academyName(ac)}`, items } : null;
}

export function hub(id) {
  return {
    async render(el) {
      const sc = SCREENS[id];
      setContext({ label: L(sc.tr, sc.en) });
      const ids = HUBS[id] || [];
      const fav = state.settings.sidebar.favourites || [];
      const cards = await Promise.all(ids.map(async (x) => { const i = info(x); let st = []; try { st = (await i.stats?.()) || []; } catch {} const v = await visitsOf(x); return { ...i, st, v }; }));
      const cats = ['all', ...new Set(cards.map((c) => c.cat).filter(Boolean))];
      const acc = id === 'learn' || id === 'explore' ? academyCards() : null;
      const card = (c) => html`<div class="hub-card" data-cat="${c.cat || ''}" data-q="${(c.title + ' ' + c.desc).toLocaleLowerCase('tr-TR')}">
        <span class="hc-ic">${icon(c.icon)}</span>
        ${SCREENS[c.id] ? html`<button class="hc-star ${fav.includes(c.id) ? 'on' : ''}" data-star="${c.id}" aria-pressed="${fav.includes(c.id)}" aria-label="${L('Yer imi', 'Bookmark')}: ${c.title}" title="${fav.includes(c.id) ? L('Yer iminden çıkar', 'Remove bookmark') : L('Yer imlerine ekle', 'Bookmark')}">${icon('star')}</button>` : ''}
        <h3><a class="hc-link" href="${CATALOG[c.id] ? '#/about/' + c.id : c.href}">${c.title}</a></h3>
        <p>${c.desc}</p>
        <div class="hc-meta">${c.mins ? html`<span>≈ ${c.mins} ${L('dk', 'min')}</span>` : ''}${c.st?.[0] ? html`<span>${c.st[0][0]}: <b>${c.st[0][1]}</b></span>` : ''}${c.v ? html`<span>${L('Son', 'Last')}: ${new Date(c.v.last).toLocaleDateString(L('tr-TR', 'en-GB'))}</span>` : html`<span>${L('Henüz açılmadı', 'Not opened yet')}</span>`}<span class="grow"></span>${CATALOG[c.id] ? html`<a class="hc-go" href="${c.href}" data-direct="${c.id}">${L('Aç', 'Open')} →</a>` : ''}</div></div>`;
      el.innerHTML = String(html`<div class="hero"><div class="eyebrow">VERBUM</div><h1>${L(sc.tr, sc.en)}</h1><p class="lede">${L(...sc.d)}</p></div>
        <div class="hub-top"><input class="input" id="hubFind" type="search" data-search placeholder="${L('Bu bölümde ara…', 'Search this section…')}" aria-label="${L('Bu bölümde ara', 'Search this section')}">
          ${cats.length > 2 ? html`<div class="chips" role="group" aria-label="${L('Filtre', 'Filter')}">${cats.map((k) => html`<button class="chip ${k === 'all' ? 'on' : ''}" data-cat-f="${k}" aria-pressed="${k === 'all'}">${L(...CATS[k])}</button>`)}</div>` : ''}</div>
        <div class="hub-grid" id="hubGrid">${cards.map(card)}</div>
        ${acc ? html`<h2 class="hub-sec">${acc.title}</h2><div class="hub-grid" id="acGrid">${acc.items.map((x) => html`<div class="hub-card" data-q="${(x.title + ' ' + x.desc).toLocaleLowerCase('tr-TR')}"><span class="hc-ic">${icon(x.icon)}</span><h3><a class="hc-link" href="${x.href}">${x.title}</a></h3><p>${x.desc}</p></div>`)}</div>` : ''}
        <p class="small muted" id="hubNone" hidden>${L('Eşleşen bölüm yok.', 'No matching section.')}</p>`);
      let cat = 'all';
      const filter = () => {
        const q = $('#hubFind', el).value.trim().toLocaleLowerCase('tr-TR'); let any = 0;
        $$('.hub-card', el).forEach((c) => { const hit = (!q || c.dataset.q.includes(q)) && (cat === 'all' || !c.dataset.cat || c.dataset.cat === cat || !c.closest('#hubGrid')); c.hidden = !hit; if (hit) any++; });
        $('#hubNone', el).hidden = !!any;
      };
      $('#hubFind', el).oninput = filter;
      $$('[data-cat-f]', el).forEach((b) => (b.onclick = () => { cat = b.dataset.catF; $$('[data-cat-f]', el).forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); }); filter(); }));
      $$('[data-star]', el).forEach((b) => (b.onclick = async (e) => {
        e.preventDefault(); e.stopPropagation();
        const f = (state.settings.sidebar.favourites || []).slice(), k = f.indexOf(b.dataset.star);
        k >= 0 ? f.splice(k, 1) : f.push(b.dataset.star);
        await setSetting('sidebar.favourites', f);
        const on = k < 0; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
        toast(on ? L('Yer imlerine eklendi.', 'Bookmarked.') : L('Yer iminden çıkarıldı.', 'Bookmark removed.'), 'ok', 1400);
      }));
    },
  };
}
export const konus = hub('konus');
export const explore = hub('explore');
export const practice = hub('practice');
export const learn = hub('learn');
export const knowledge = hub('knowledge');
export const growth = hub('growth');
