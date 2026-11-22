import { html } from '../core/util.js';
import { L, setContext } from '../core/state.js';
import { icon } from '../ui/components.js';
import { SCREENS, HUBS } from '../ui/nav.js';
import { dueCards } from '../srs/srs.js';

// Mobile hub screens behind the Explore and Practice bottom tabs (also reachable on desktop).
export function hub(id) {
  return {
    async render(el) {
      const sc = SCREENS[id];
      setContext({ label: L(sc.tr, sc.en) });
      const due = id === 'practice' ? (await dueCards({ limit: 999 })).length : 0;
      el.innerHTML = String(html`<div class="hero"><div class="eyebrow">VERBUM</div><h1>${L(sc.tr, sc.en)}</h1><p class="lede">${L(...sc.d)}</p></div>
        <div class="hub-list stack">${HUBS[id].map((s) => { const x = SCREENS[s]; return html`<a class="card hover row" href="#/${s}" style="text-decoration:none;color:inherit;gap:16px"><span class="tech-num" style="display:grid;place-items:center">${icon(x.icon)}</span><div class="grow"><h3 style="margin:0">${L(x.tr, x.en)}</h3><div class="small muted">${L(...x.d)}</div></div>${s === 'review' && due ? html`<span class="badge fill">${due}</span>` : ''}${icon('chevron')}</a>`; })}</div>`);
    },
  };
}
export const explore = hub('explore');
export const practice = hub('practice');
