import { html, $, esc, raw } from '../core/util.js';
import { L, state, setContext, toast } from '../core/state.js';
import { icon, spinner, srcBadge } from '../ui/components.js';
import { lookup, summarize } from '../lexicon/lookup.js';
import { db } from '../core/db.js';
import { langName } from '../lexicon/langcodes.js';
import { foldKey } from '../core/turkish.js';
import { chainView, timelineView, anatomyView, runAI, uiLang } from './shared.js';
import { pushLayer, popLayer } from '../ui/layers.js';
import { saveNote } from '../core/notebook.js';

// ETYMOLOGY ATLAS (spec §6) — interactive graph built ONLY from the source's etymology templates:
// zoom, pan, click a node, expand/collapse groups, expand an ancestor's own ancestry from its
// dictionary entry, compare two words (shared ancestors are merged), save discoveries, open
// related entries. Phones get a simplified vertical viewer. Nothing is inferred or invented.

const LOOKUP_LANGS = new Set(['tr', 'en', 'fr']);
const REL = () => ({ inherited: L('miras', 'inherited'), derived: L('türetilmiş', 'derived'), borrowed: L('alıntı', 'borrowed'), learned: L('bilgin alıntısı', 'learned'), 'semi-learned': L('yarı bilgin', 'semi-learned'), calque: L('öykünme çeviri', 'calque'), 'semantic loan': L('anlam alıntısı', 'semantic loan'), 'phono-semantic': L('ses-anlam eşleşmesi', 'phono-semantic'), cognate: L('akraba', 'cognate'), part: L('parça', 'part'), family: L('aile', 'family') });

export async function render(el, params) {
  if (params[0] === 'tools') return tools(el);
  const word = params[0] || '';
  const lang = params[1] || (state.settings.lang === 'tr' ? 'tr' : 'en');
  const cmpWord = params[2] || '', cmpLang = params[3] || lang;
  el.innerHTML = String(html`
    ${word ? '' : html`<div class="hero"><div class="eyebrow">${L('Öğren', 'Learn')}</div><h1>${L('Etimoloji Atlası', 'Etymology Atlas')}</h1>
      <p class="lede">${L('Bir kelimenin yolculuğu: hangi dilden, hangi biçimlerle bugüne geldi. Grafik yalnızca kaynağın belgelediği adımları gösterir.', 'A word’s journey: from which language, through which forms. The graph shows only the steps the source documents.')}</p></div>`}
    <form id="f" class="row" style="margin-bottom:var(--s-5);gap:8px;flex-wrap:wrap">
      <div class="search-field" style="flex:1;min-width:200px">${icon('search')}<input class="input" id="q" data-search value="${word}" placeholder="${L('Kelime…', 'Word…')}" aria-label="${L('Kelime', 'Word')}"></div>
      <select class="input" id="lg" style="width:auto;height:48px" aria-label="${L('Dil', 'Language')}">${[['tr', 'Türkçe'], ['en', 'English'], ['fr', 'Français']].map(([v, t]) => html`<option value="${v}" ${lang === v ? 'selected' : ''}>${t}</option>`)}</select>
      <button class="btn primary lg">${L('Keşfet', 'Explore')}</button>
      ${word ? html`<button type="button" class="btn lg" id="cmpBtn">${icon('layers')}${cmpWord ? L('Karşılaştırmayı kapat', 'Close comparison') : L('Karşılaştır', 'Compare')}</button>` : html`<a class="btn lg" href="#/atlas/tools">${icon('spark')}${L('Ters sözlük ve araçlar', 'Reverse dictionary & tools')}</a>`}
    </form>
    <form id="cmpForm" class="row" hidden style="margin:-8px 0 var(--s-5);gap:8px"><input class="input" id="cmpIn" placeholder="${L('Karşılaştırılacak kelime (aynı dil)…', 'Word to compare (same language)…')}" style="max-width:340px"><button class="btn primary">${L('Karşılaştır', 'Compare')}</button></form>
    <div id="out"></div>`);
  $('#cmpForm', el).onsubmit = (e) => { e.preventDefault(); const v = $('#cmpIn', el).value.trim(); if (v) location.hash = `#/atlas/${encodeURIComponent(word)}/${lang}/${encodeURIComponent(v)}/${lang}`; };
  $('#f', el).onsubmit = (e) => { e.preventDefault(); const v = $('#q', el).value.trim(); if (v) location.hash = `#/atlas/${encodeURIComponent(v)}/${$('#lg', el).value}`; };
  const out = $('#out', el);
  if (!word) { setContext({ label: L('Etimoloji Atlası', 'Etymology Atlas') }); return overview(out); }
  $('#cmpBtn', el).onclick = () => {
    if (cmpWord) { location.hash = `#/atlas/${encodeURIComponent(word)}/${lang}`; return; }
    const f = $('#cmpForm', el); f.hidden = !f.hidden; if (!f.hidden) $('#cmpIn', el).focus();
  };
  globalThis.verbumCrumb?.(cmpWord ? `${word} × ${cmpWord}` : word);
  out.innerHTML = String(spinner(L('Kaynaktan köken okunuyor…', 'Reading the etymology from the source…')));
  const entry = await lookup(word, lang);
  const sum = summarize(entry);
  const cmp = cmpWord ? await lookup(cmpWord, cmpLang) : null;
  if (!out.isConnected) return;
  if (!entry.found) { out.innerHTML = String(html`<div class="notice warn">${icon('wifi')}<div>${L('Kaynağa ulaşılamadı ya da kelime bulunamadı; köken uydurulmadı.', 'Source unreachable or word not found; no etymology was invented.')}</div></div>`); return; }
  const etys = entry.wikt?.etymologies || [];
  setContext({ label: L('Atlas', 'Atlas') + ' · ' + word, word, lang, def: sum.defs[0]?.def || '', text: etys.map((e) => e.text).join(' ') });

  const graph = new Graph();
  graph.addWord(entry, 0);
  if (cmp?.found) graph.addWord(cmp, 1);
  const shared = graph.sharedCount();
  out.innerHTML = String(html`
    ${cmpWord ? html`<div class="notice ${shared ? 'ok' : ''}" style="margin-bottom:12px">${icon('layers')}<div>${cmp?.found ? (shared ? L(`Kaynaklara göre ortak ${shared} ata biçim bulundu (vurgulu).`, `The sources share ${shared} ancestor form(s) (highlighted).`) : L('Kaynaklarda ortak bir ata biçim yok. Bu, akraba olmadıkları anlamına gelmeyebilir; yalnızca belgelenmemiştir.', 'The sources share no ancestor form. That does not prove they are unrelated — only that it is not documented.')) : L(`“${cmpWord}” için kaynak bulunamadı.`, `No source entry for “${cmpWord}”.`)}</div></div>` : ''}
    <div class="seg atlas-mode" role="radiogroup" aria-label="${L('Görünüm', 'View')}"><button data-am="graph" role="radio">${icon('tree')}${L('Grafik', 'Graph')}</button><button data-am="list" role="radio">${icon('rows')}${L('Soy çizgisi', 'Lineage')}</button></div>
    <div class="graph-wrap" id="gw">
      <svg id="svg" role="img" aria-label="${L('Etimoloji grafiği', 'Etymology graph')}"><g id="vp"></g></svg>
      <div class="graph-tools" role="toolbar" aria-label="${L('Grafik araçları', 'Graph tools')}">
        <button class="icon-btn" data-z="in" title="${L('Yakınlaştır', 'Zoom in')}" aria-label="${L('Yakınlaştır', 'Zoom in')}">${icon('zoomin')}</button>
        <button class="icon-btn" data-z="out" title="${L('Uzaklaştır', 'Zoom out')}" aria-label="${L('Uzaklaştır', 'Zoom out')}">${icon('zoomout')}</button>
        <button class="icon-btn" data-z="fit" title="${L('Sığdır', 'Fit')}" aria-label="${L('Sığdır', 'Fit')}">${icon('target')}</button>
        <button class="icon-btn" id="gFull" title="${L('Tam ekran', 'Fullscreen')}" aria-label="${L('Tam ekran', 'Fullscreen')}">${icon('expand')}</button>
        <button class="icon-btn" id="saveDisc" title="${L('Keşfi kaydet', 'Save discovery')}" aria-label="${L('Keşfi kaydet', 'Save discovery')}">${icon('bookmark')}</button>
      </div>
      <div class="graph-legend">${[['inherited', L('miras', 'inherited'), 'var(--ink-3)', ''], ['borrowed', L('alıntı', 'borrowed'), 'var(--accent)', 'dashed'], ['derived', L('türetilmiş', 'derived'), 'var(--ink-3)', 'dotted'], ['cognate', L('akraba', 'cognate'), 'var(--ink-3)', 'dotted'], ['part', L('parça', 'part'), 'var(--ok)', '']].map(([k, t, c, st]) => html`<span><i style="border-color:${c};border-top-style:${st || 'solid'}"></i>${t}</span>`)}<span>${L('← bugün · geçmiş →', '← today · past →')}</span></div>
      <div id="nodeCard"></div>
    </div>
    <div class="row between" id="gHint" style="margin:8px 0 var(--s-8)"><span class="tiny muted">${L('Sürükle: kaydır · Tekerlek/çimdik: yakınlaştır · Düğüme tıkla: ayrıntı · “+” grupları açar', 'Drag: pan · Wheel/pinch: zoom · Click a node: details · “+” expands groups')}</span></div>
    <div id="listBox" hidden class="card" style="margin-bottom:var(--s-8)">${etys.length ? etys.map((e) => chainView(entry.wikt.title, lang, e)) : ''}</div>

    <div class="grid g2">
      <div class="stack">
        ${sum.etymology?.parts?.length ? html`<div class="card"><div class="eyebrow">${L('Kelime anatomisi', 'Word anatomy')}</div><div style="margin-top:10px">${anatomyView(sum.etymology.parts)}</div></div>` : ''}
        <div class="card"><div class="eyebrow">${L('Tarihsel zaman çizgisi', 'Historical timeline')}</div><div style="margin-top:10px">${timelineView(sum.etymology)}</div>
          ${sum.etymology?.dates?.length ? html`<p class="small" style="margin-top:8px">${L('Kaynakta belirtilen ilk kayıt:', 'First attestation given by the source:')} <strong>${sum.etymology.dates.join(', ')}</strong></p>` : ''}</div>
        ${sum.tdkOrigin ? html`<div class="notice">TDK: <strong>${sum.tdkOrigin}</strong></div>` : ''}
      </div>
      <div class="card"><div class="row between"><div class="eyebrow">${L('Kaynağın köken metni', 'Source etymology text')}</div>${srcBadge('DICT')}</div>
        ${etys.length ? etys.map((e, i) => html`${etys.length > 1 ? html`<div class="eyebrow" style="margin-top:10px">${L('Köken', 'Etymology')} ${i + 1}</div>` : ''}<p class="serif" style="margin-top:8px">${e.text}</p>`) : html`<p class="small muted" style="margin-top:8px">${L('Wiktionary bu kelime için köken bölümü içermiyor.', 'Wiktionary has no etymology section for this word.')}</p>`}
        <p class="tiny muted">Wiktionary · CC BY-SA 4.0 · <a href="${entry.sources.find((s) => s.id === 'wiktionary')?.url || '#'}" target="_blank" rel="noopener">${L('kaynağı aç', 'open source')}</a> · <a href="#/lexicon/${encodeURIComponent(word)}/${lang}">${L('sözlük girişi', 'lexicon entry')}</a></p></div>
    </div>
    <div class="section-title"><h3>${L('AI Etimolog', 'AI Etymologist')}</h3></div>
    <div class="btn-row"><button class="btn" data-ai="story">${L('Bu zinciri anlat', 'Narrate this chain')}</button><button class="btn" data-ai="semantic">${L('Anlam değişimi', 'Semantic evolution')}</button><button class="btn" data-ai="dispute">${L('Tartışmalı noktalar', 'Disputed points')}</button></div>
    <div id="aiOut" style="margin-top:12px"></div>`);

  const view = new GraphView($('#gw', out), graph, { onSelect: (n) => nodeCard(out, n, view, graph) });
  view.draw(); view.fit();
  // Phones start in the structured lineage view; the interactive graph is one tap away.
  const setMode = (m) => {
    const list = m === 'list';
    $('#gw', out).hidden = list; $('#listBox', out).hidden = !list; $('#gHint', out).hidden = list;
    out.querySelectorAll('[data-am]').forEach((b) => { b.classList.toggle('on', b.dataset.am === m); b.setAttribute('aria-checked', String(b.dataset.am === m)); });
    if (!list) requestAnimationFrame(() => view.fit());
  };
  out.querySelectorAll('[data-am]').forEach((b) => (b.onclick = () => setMode(b.dataset.am)));
  setMode(matchMedia('(max-width: 599px)').matches ? 'list' : 'graph');
  let fullLayer = null;
  const exitFull = (fromHistory) => { $('#gw', out).classList.remove('graph-full'); document.body.classList.remove('graph-full-on'); $('#gFull', out).innerHTML = String(icon('expand')); if (fullLayer && fromHistory !== true) popLayer(fullLayer); fullLayer = null; requestAnimationFrame(() => view.fit()); };
  $('#gFull', out).onclick = () => {
    if (fullLayer) return exitFull();
    $('#gw', out).classList.add('graph-full'); document.body.classList.add('graph-full-on'); $('#gFull', out).innerHTML = String(icon('shrink'));
    fullLayer = pushLayer(() => exitFull(true), 'graph'); requestAnimationFrame(() => view.fit());
  };
  out.querySelectorAll('[data-z]').forEach((b) => (b.onclick = () => (b.dataset.z === 'fit' ? view.fit() : view.zoomBy(b.dataset.z === 'in' ? 1.25 : 0.8))));
  $('#saveDisc', out).onclick = () => saveNote({ title: L('Etimoloji keşfi: ', 'Etymology discovery: ') + (cmpWord ? `${word} × ${cmpWord}` : word), text: graph.describe(), source: 'Wiktionary (CC BY-SA 4.0) · Verbum Atlas', tags: ['etymology'] });
  const src = `SOURCE (Wiktionary etymology text): ${etys.map((e) => e.text).join(' || ') || 'none'}${sum.tdkOrigin ? `\nTDK origin field: ${sum.tdkOrigin}` : ''}`;
  const tasks = { story: 'Narrate the journey of this word step by step as a short, elegant story for a learner. Do not add steps that are not in the source.', semantic: 'Explain how the meaning shifted along the documented chain. If the source does not document a shift, say so.', dispute: 'Does the source mark anything as uncertain, disputed or of unknown origin? List it. If it does not, say so; do not invent disputes.' };
  out.querySelectorAll('[data-ai]').forEach((b) => (b.onclick = () => runAI($('#aiOut', out), { system: 'You are VERBUM\'s Etymologist. You may only narrate and explain what the SOURCE states. Anything beyond it must be labelled as uncertain general knowledge with a confidence level, or omitted.', prompt: `Word: "${word}" (${lang}).\n${tasks[b.dataset.ai]}\n\n${src}`, feature: 'atlas' })));
}

// ── Graph model ──
class Graph {
  constructor() { this.nodes = new Map(); this.edges = []; this.collapsed = new Set(['family0', 'family1']); this.roots = []; }
  key(lang, form) { return lang + '|' + foldKey(form || ''); }
  node(lang, form, extra) {
    const k = this.key(lang, form);
    let n = this.nodes.get(k);
    if (!n) { n = { id: k, lang, form: form || '—', gloss: '', col: 0, row: 0, roots: new Set(), owners: new Set(), ...extra }; this.nodes.set(k, n); }
    if (extra && extra.owner != null) n.owners.add(extra.owner);
    if (extra?.gloss && !n.gloss) n.gloss = extra.gloss;
    return n;
  }
  edge(a, b, rel, group) { if (!this.edges.some((e) => e.a === a.id && e.b === b.id)) this.edges.push({ a: a.id, b: b.id, rel, group }); }
  addWord(entry, rootIdx) {
    const sum = summarize(entry), ety = sum.etymology;
    const root = this.node(entry.lang, entry.wikt?.title || entry.word, { kind: 'root', col: 0, lookup: true, rootIdx, owner: rootIdx });
    root.roots.add(rootIdx); this.roots.push(root);
    let prev = root;
    (ety?.steps || []).forEach((s, i) => {
      const n = this.node(s.lang, s.form, { kind: 'step', gloss: s.gloss, translit: s.translit, col: i + 1, owner: rootIdx });
      n.col = Math.max(n.col, i + 1); n.roots.add(rootIdx);
      this.edge(prev, n, s.rel, null); prev = n;
    });
    const anchor = ety?.steps?.length ? this.node(ety.steps[0].lang, ety.steps[0].form) : root;
    (ety?.cognates || []).slice(0, 14).forEach((c) => { const n = this.node(c.lang, c.form, { kind: 'cognate', gloss: c.gloss, col: anchor.col - 1 < 0 ? 0 : anchor.col - 1, group: 'cognates' + rootIdx, owner: rootIdx }); this.edge(n, anchor, 'cognate', 'cognates' + rootIdx); });
    (ety?.parts || []).forEach((p) => { const n = this.node(p.lang, p.form, { kind: 'part', gloss: p.gloss, col: -1, owner: rootIdx }); this.edge(n, root, 'part', null); });
    [...new Set([...(sum.derived || []), ...(sum.related || [])])].slice(0, 16).forEach((w) => { const n = this.node(entry.lang, w, { kind: 'family', col: -1, lookup: true, group: 'family' + rootIdx, owner: rootIdx }); this.edge(n, root, 'family', 'family' + rootIdx); });
  }
  graft(node, entry) {
    const ety = summarize(entry).etymology; let prev = node; let added = 0;
    (ety?.steps || []).forEach((s, i) => { const n = this.node(s.lang, s.form, { kind: 'step', gloss: s.gloss, col: node.col + i + 1, owner: [...node.owners][0] }); if (n.col < node.col + i + 1) n.col = node.col + i + 1; this.edge(prev, n, s.rel, null); prev = n; added++; });
    node.expanded = true;
    return added;
  }
  sharedCount() { return [...this.nodes.values()].filter((n) => n.roots.size > 1).length; }
  visible() {
    const hiddenGroups = this.collapsed;
    const nodes = [...this.nodes.values()].filter((n) => !n.group || !hiddenGroups.has(n.group));
    const ids = new Set(nodes.map((n) => n.id));
    return { nodes, edges: this.edges.filter((e) => ids.has(e.a) && ids.has(e.b)) };
  }
  groups() { const g = {}; this.nodes.forEach((n) => { if (n.group) (g[n.group] = g[n.group] || []).push(n); }); return g; }
  describe() {
    const lines = [];
    this.roots.forEach((r) => {
      const chain = []; let cur = r;
      for (let guard = 0; guard < 20; guard++) { chain.push(`${cur.form} (${langName(cur.lang, uiLang())})`); const e = this.edges.find((x) => x.a === cur.id && !x.group && x.rel !== 'part' && x.rel !== 'family'); if (!e) break; cur = this.nodes.get(e.b); }
      lines.push(chain.join(' ← '));
    });
    const shared = [...this.nodes.values()].filter((n) => n.roots.size > 1);
    if (shared.length) lines.push(L('Ortak atalar: ', 'Shared ancestors: ') + shared.map((n) => `${n.form} (${langName(n.lang, uiLang())})`).join(', '));
    return lines.join('\n');
  }
}

// ── Layout + rendering (SVG, no overlapping labels: widths measured, columns spaced by max width) ──
class GraphView {
  constructor(wrap, graph, { onSelect }) {
    this.wrap = wrap; this.g = graph; this.onSelect = onSelect;
    this.svg = wrap.querySelector('svg'); this.vp = wrap.querySelector('#vp');
    this.k = 1; this.tx = 0; this.ty = 0; this.sel = null;
    this.bindPanZoom();
  }
  measure(n) {
    const ctx = (GraphView.ctx ||= document.createElement('canvas').getContext('2d'));
    ctx.font = '500 17px "EB Garamond", serif'; const w1 = ctx.measureText(n.form).width;
    ctx.font = '600 10px Inter, sans-serif'; const w2 = ctx.measureText(langName(n.lang, uiLang()).toUpperCase()).width * 1.1;
    ctx.font = 'italic 12px "EB Garamond", serif'; const w3 = n.gloss ? Math.min(220, ctx.measureText('“' + n.gloss + '”').width) : 0;
    n.w = Math.ceil(Math.max(w1, w2, w3, 40) + 30); n.h = n.gloss ? 66 : 50;
  }
  layout() {
    const { nodes } = this.g.visible();
    nodes.forEach((n) => this.measure(n));
    const groupsOf = (r) => Object.keys(this.g.groups()).filter((g) => Number(g.replace(/\D/g, '') || 0) === (r.rootIdx || 0)).length;
    nodes.forEach((n) => { n.pad = n.kind === 'root' ? groupsOf(n) * 30 + 6 : 0; });
    const order = (n) => (n.kind === 'root' ? 0 : n.kind === 'step' ? 1 : n.kind === 'part' ? 2 : n.kind === 'cognate' ? 3 : 4);
    const cols = {};
    nodes.forEach((n) => (cols[n.col] = cols[n.col] || []).push(n));
    const keys = Object.keys(cols).map(Number).sort((a, b) => a - b);
    let x = 0; const colX = {};
    keys.forEach((c, i) => { const maxW = Math.max(...cols[c].map((n) => n.w)); if (i > 0) { const pw = Math.max(...cols[keys[i - 1]].map((n) => n.w)); x += pw / 2 + 80 + maxW / 2; } colX[c] = x; });
    // Band 0: the first word (and anything shared); band 1: nodes owned only by the compared word.
    const band = (n) => (n.owners?.has(1) && !n.owners?.has(0) ? 1 : 0);
    let bandTop = 0;
    for (const b of [0, 1]) {
      let bottom = bandTop;
      keys.forEach((c) => {
        const list = cols[c].filter((n) => band(n) === b).sort((p, q) => order(p) - order(q));
        let y = bandTop;
        list.forEach((n, i) => { n.x = colX[c]; if (i === 0) n.y = bandTop; else { y += (list[i - 1].h + n.h) / 2 + 22 + (list[i - 1].pad || 0); n.y = y; } bottom = Math.max(bottom, n.y + n.h / 2 + (n.pad || 0)); });
      });
      bandTop = bottom + 110;
    }
    return this.g.visible();
  }
  draw() {
    const { nodes, edges } = this.layout();
    const byId = new Map(nodes.map((n) => [n.id, n]));
    const groups = this.g.groups();
    const REL_T = REL();
    const edgeSvg = edges.map((e) => {
      const a = byId.get(e.a), b = byId.get(e.b);
      const left = a.x <= b.x ? a : b, right = a.x <= b.x ? b : a;
      const x1 = left.x + left.w / 2, y1 = left.y, x2 = right.x - right.w / 2, y2 = right.y;
      const mx = (x1 + x2) / 2;
      const d = Math.abs(x2 - x1) < 2 ? `M${a.x},${a.y + a.h / 2} L${b.x},${b.y - b.h / 2}` : `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`;
      const lbl = e.rel && !['family', 'part', 'cognate'].includes(e.rel) ? `<text x="${mx}" y="${(y1 + y2) / 2 - 6}" text-anchor="middle" style="font:500 10px Inter,sans-serif;fill:var(--ink-3)">${esc(REL_T[e.rel] || e.rel)}</text>` : '';
      return `<path class="gedge ${esc(e.rel || 'inherited')}" d="${d}"/>${lbl}`;
    }).join('');
    const nodeSvg = nodes.map((n) => {
      const shared = n.roots.size > 1;
      return `<g class="gnode ${n.kind === 'root' ? 'root' : ''} ${this.sel === n.id ? 'sel' : ''}" data-id="${esc(n.id)}" transform="translate(${n.x - n.w / 2},${n.y - n.h / 2})" tabindex="0" role="button" aria-label="${esc(n.form + ', ' + langName(n.lang, uiLang()))}">
        <rect width="${n.w}" height="${n.h}" rx="10" ${shared ? 'style="stroke:var(--accent);stroke-width:2.5"' : ''}/>
        <text class="lang" x="15" y="18">${esc(langName(n.lang, uiLang()).toUpperCase())}</text>
        <text x="15" y="38" ${/[؀-ۿ]/.test(n.form) ? 'style="font-family:var(--arabic)"' : ''}>${esc(n.form)}</text>
        ${n.gloss ? `<text class="gl" x="15" y="56">${esc('“' + (n.gloss.length > 34 ? n.gloss.slice(0, 33) + '…' : n.gloss) + '”')}</text>` : ''}
      </g>`;
    }).join('');
    // group toggles (+N / –) attached to the root
    const perRoot = {};
    const toggles = Object.entries(groups).map(([gname, list]) => {
      const ri = Number(gname.replace(/\D/g, '')) || 0; const i = (perRoot[ri] = (perRoot[ri] ?? -1) + 1);
      const anchor = this.g.roots[ri] || this.g.roots[0];
      const open = !this.g.collapsed.has(gname);
      const label = (open ? '− ' : '+ ') + list.length + ' ' + (gname.startsWith('family') ? L('aile', 'family') : L('akraba', 'cognates'));
      const x = anchor.x - anchor.w / 2, y = anchor.y + anchor.h / 2 + 10 + i * 30;
      return `<g class="gnode" data-tog="${esc(gname)}" transform="translate(${x},${y})" tabindex="0" role="button" aria-expanded="${open}"><rect class="tog" width="${label.length * 7 + 20}" height="24" rx="12"/><text class="tog-t" x="10" y="16">${esc(label)}</text></g>`;
    }).join('');
    this.vp.innerHTML = edgeSvg + nodeSvg + toggles;
    this.apply();
    this.vp.querySelectorAll('[data-id]').forEach((g) => {
      const pick = () => { this.sel = g.dataset.id; this.vp.querySelectorAll('.gnode').forEach((x) => x.classList.toggle('sel', x.dataset.id === this.sel)); this.onSelect(this.g.nodes.get(g.dataset.id)); };
      g.addEventListener('click', (e) => { if (this.moved) return; e.stopPropagation(); pick(); });
      g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
    });
    this.vp.querySelectorAll('[data-tog]').forEach((g) => {
      const t = () => { const k = g.dataset.tog; this.g.collapsed.has(k) ? this.g.collapsed.delete(k) : this.g.collapsed.add(k); this.draw(); };
      g.addEventListener('click', (e) => { if (this.moved) return; e.stopPropagation(); t(); });
      g.addEventListener('keydown', (e) => { if (e.key === 'Enter') t(); });
    });
  }
  bounds() { const { nodes } = this.g.visible(); const xs = nodes.flatMap((n) => [n.x - n.w / 2, n.x + n.w / 2]), ys = nodes.flatMap((n) => [n.y - n.h / 2, n.y + n.h / 2 + 70]); return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; }
  fit() {
    const r = this.svg.getBoundingClientRect(), b = this.bounds();
    const k = Math.min(1.4, (r.width - 80) / (b.x1 - b.x0 || 1), (r.height - 100) / (b.y1 - b.y0 || 1));
    // On phones a whole-graph fit makes labels unreadable: keep a readable scale and start at the word
    // itself (the graph can be dragged to follow the chain).
    const minK = r.width < 900 ? 0.8 : 0.3;
    this.k = Math.max(minK, k);
    const root = this.g.roots[0];
    const cx = this.k > k && root ? root.x + root.w / 2 + 40 : (b.x0 + b.x1) / 2;
    const cy = this.k > k && root ? root.y : (b.y0 + b.y1) / 2;
    this.tx = (this.k > k && root ? Math.min(r.width / 2, 24 + (root.w / 2) * this.k) - (root.x - 0) * this.k + 0 : r.width / 2 - cx * this.k);
    if (!(this.k > k && root)) this.tx = r.width / 2 - cx * this.k;
    this.ty = (this.k > k && root ? r.height * 0.42 : r.height / 2) - cy * this.k; this.apply();
  }
  zoomBy(f, cx, cy) {
    const r = this.svg.getBoundingClientRect(); cx = cx ?? r.width / 2; cy = cy ?? r.height / 2;
    const k = Math.min(3, Math.max(0.25, this.k * f)); this.tx = cx - (cx - this.tx) * (k / this.k); this.ty = cy - (cy - this.ty) * (k / this.k); this.k = k; this.apply();
  }
  apply() { this.vp.setAttribute('transform', `translate(${this.tx},${this.ty}) scale(${this.k})`); }
  bindPanZoom() {
    const pts = new Map(); let last = null, pinch = null;
    // Pointer capture starts only once the pointer actually moves, so plain clicks still reach the nodes.
    this.svg.addEventListener('pointerdown', (e) => { pts.set(e.pointerId, [e.clientX, e.clientY]); last = [e.clientX, e.clientY]; this.moved = false; });
    this.svg.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) {
        const [a, b] = [...pts.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        const r = this.svg.getBoundingClientRect();
        if (pinch) this.zoomBy(d / pinch, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top);
        pinch = d; this.moved = true; return;
      }
      const dx = e.clientX - last[0], dy = e.clientY - last[1];
      if (!this.moved && Math.abs(dx) + Math.abs(dy) < 4) return;
      if (!this.moved) { this.moved = true; try { this.svg.setPointerCapture(e.pointerId); } catch {} this.svg.classList.add('dragging'); }
      this.tx += dx; this.ty += dy; last = [e.clientX, e.clientY]; this.apply();
    });
    const end = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; if (!pts.size) { this.svg.classList.remove('dragging'); setTimeout(() => (this.moved = false), 0); } };
    this.svg.addEventListener('pointerup', end); this.svg.addEventListener('pointercancel', end);
    this.svg.addEventListener('wheel', (e) => { e.preventDefault(); const r = this.svg.getBoundingClientRect(); this.zoomBy(e.deltaY < 0 ? 1.12 : 0.89, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    this.svg.addEventListener('click', () => { if (!this.moved) { this.sel = null; this.wrap.querySelector('#nodeCard').innerHTML = ''; this.vp.querySelectorAll('.gnode').forEach((x) => x.classList.remove('sel')); } });
  }
}

function nodeCard(out, n, view, graph) {
  const box = $('#nodeCard', out);
  const canLookup = LOOKUP_LANGS.has(n.lang) && n.form && n.form !== '—';
  const inEdge = graph.edges.find((e) => e.b === n.id && !e.group);
  const wikt = `https://en.wiktionary.org/wiki/${encodeURIComponent((n.lang.endsWith('-pro') || n.lang === 'ine-pro' ? 'Reconstruction:' + langName(n.lang, 'en').replace(/ /g, '_') + '/' : '') + n.form.replace(/^\*/, '').replace(/ /g, '_'))}`;
  box.innerHTML = String(html`<div class="node-card" role="dialog" aria-label="${n.form}"><div class="row between"><div class="eyebrow">${langName(n.lang, uiLang())}</div><button class="icon-btn" id="ncX" aria-label="${L('Kapat', 'Close')}">${icon('x')}</button></div>
    <div class="headword" style="margin:4px 0">${n.form}${n.translit ? html` <span class="ipa">(${n.translit})</span>` : ''}</div>
    ${n.gloss ? html`<p class="serif" style="margin:0 0 8px"><em>“${n.gloss}”</em></p>` : ''}
    <div class="tiny muted">${inEdge ? L('İlişki: ', 'Relation: ') + (REL()[inEdge.rel] || inEdge.rel) : n.kind === 'root' ? L('İncelenen kelime', 'The word under study') : REL()[n.kind] || ''}${n.roots.size > 1 ? ' · ' + L('iki kelimenin ortak atası', 'shared by both words') : ''} · ${srcBadge('DICT')}</div>
    <div class="btn-row" style="margin-top:12px;flex-wrap:wrap">
      ${canLookup ? html`<a class="btn sm" href="#/lexicon/${encodeURIComponent(n.form)}/${n.lang}">${icon('book')}${L('Girişi aç', 'Open entry')}</a>` : ''}
      ${canLookup && n.kind !== 'root' ? html`<button class="btn sm" id="ncExpand" ${n.expanded ? 'disabled' : ''}>${icon('tree')}${n.expanded ? L('Açıldı', 'Expanded') : L('Kökenini genişlet', 'Expand its origin')}</button>` : ''}
      ${canLookup && n.kind !== 'root' ? html`<a class="btn sm ghost" href="#/atlas/${encodeURIComponent(n.form)}/${n.lang}">${L('Atlas’ta merkeze al', 'Centre in Atlas')}</a>` : ''}
      ${!canLookup ? html`<a class="btn sm ghost" href="${wikt}" target="_blank" rel="noopener">Wiktionary ↗</a>` : ''}
    </div></div>`);
  $('#ncX', box).onclick = (e) => { e.stopPropagation(); box.innerHTML = ''; };
  $('#ncExpand', box) && ($('#ncExpand', box).onclick = async (e) => {
    const b = e.currentTarget; b.classList.add('is-loading');
    const ent = await lookup(n.form, n.lang);
    const added = ent.found ? graph.graft(n, ent) : 0;
    b.classList.remove('is-loading');
    if (!added) { toast(ent.found ? L('Kaynakta bu biçim için daha eski bir adım yok.', 'The source has no earlier step for this form.') : L('Bu biçimin kaynak kaydına ulaşılamadı.', 'Could not reach the source record for this form.'), 'info'); n.expanded = true; }
    view.draw(); nodeCard(out, n, view, graph);
  });
}

async function overview(out) {
  const cached = await db.all('lex');
  const notes = (await db.byIndex('notes', 'kind', 'note')).filter((n) => (n.tags || []).includes('etymology')).sort((a, b) => b.at.localeCompare(a.at));
  const routes = {};
  for (const c of cached) {
    const steps = c.wikt?.etymologies?.[0]?.steps || [];
    const tdk = c.tdk?.entries?.[0]?.lisan || '';
    let src = steps[0]?.lang || '';
    if (!src && /Fransızca/i.test(tdk)) src = 'fr';
    if (!src && /Arapça/i.test(tdk)) src = 'ar';
    if (!src && /Farsça/i.test(tdk)) src = 'fa';
    if (!src && /İtalyanca/i.test(tdk)) src = 'it';
    if (!src && /Yunanca|Rumca/i.test(tdk)) src = 'el';
    if (!src) continue;
    (routes[`${c.lang}←${src}`] = routes[`${c.lang}←${src}`] || []).push(c);
  }
  const entries = Object.entries(routes).sort((a, b) => b[1].length - a[1].length);
  out.innerHTML = String(html`<div class="grid g2" style="grid-template-columns:minmax(0,1.6fr) minmax(0,1fr)">
    <div class="card"><div class="row between"><div class="eyebrow">${L('Ödünçleme haritası — senin kelimelerin', 'Borrowing map — your words')}</div>${srcBadge('DICT')}</div>
    <p class="small ink2" style="margin-top:8px">${L('Baktığın her kelime, kaynağın belirttiği ilk köken diline göre buraya düşer. Köken her kelimenin kendi kaynak kaydından hesaplanır.', 'Each word you look up lands here by the first source language its dictionary entry gives — computed from each word’s own source record.')}</p>
    ${entries.length ? html`<div class="stack" style="margin-top:12px">${entries.map(([k, list]) => { const [to, from] = k.split('←'); return html`<div class="list-row" style="flex-wrap:wrap"><div style="min-width:min(180px,100%)"><strong>${langName(to, uiLang())}</strong> ← ${langName(from, uiLang())}</div><div class="grow chips">${list.slice(0, 18).map((c) => html`<a class="chip" href="#/atlas/${encodeURIComponent(c.word)}/${c.lang}">${c.word}</a>`)}</div><span class="badge plain">${list.length}</span></div>`; })}</div>`
      : html`<div class="empty" style="margin-top:12px"><h3>${L('Harita henüz boş', 'The map is empty so far')}</h3><p>${L('Sözlükte ya da Kelime Akademisi’nde kelimeler açtıkça dolacak.', 'It fills as you open words in the Lexicon or Vocabulary Academy.')}</p><a class="btn primary" href="#/academy">${L('Akademiye git', 'Go to the Academy')}</a></div>`}</div>
    <div class="card"><div class="eyebrow">${L('Kaydedilen keşifler', 'Saved discoveries')}</div>
      ${notes.length ? html`<div class="stack" style="margin-top:10px">${notes.slice(0, 12).map((n) => html`<div class="list-row" style="align-items:flex-start"><div class="grow"><div class="small"><strong>${n.title}</strong></div><div class="tiny muted" style="white-space:pre-wrap">${n.text}</div></div></div>`)}</div>` : html`<p class="small muted" style="margin-top:8px">${L('Bir kelimenin grafiğinde ', 'Use ')}${icon('bookmark')}${L(' ile keşiflerini kaydet.', ' in a word’s graph to save discoveries.')}</p>`}</div></div>`);
}

function tools(el) {
  setContext({ label: L('Kelime araçları', 'Word tools') });
  el.innerHTML = String(html`
    <div class="hero"><div class="eyebrow">${L('Etimoloji Atlası', 'Etymology Atlas')}</div><h1>${L('Kelime araçları', 'Word tools')}</h1><p class="lede">${L('Aklındaki fikri anlat, kelimesini bul. Dilinin ucundakini birkaç ipucuyla yakala.', 'Describe an idea and find its word. Catch the one on the tip of your tongue from a few clues.')}</p></div>
    <div class="tabs" id="tabs" role="tablist"><button data-t="reverse" class="on" role="tab">${L('Ters sözlük', 'Reverse dictionary')}</button><button data-t="tot" role="tab">${L('Dilimin ucunda', 'Tip of the tongue')}</button><button data-t="bilingual" role="tab">${L('İki dilli düşünce', 'Bilingual thought')}</button></div>
    <div id="pane" style="margin-top:var(--s-4)"></div>`);
  const panes = {
    reverse: { ph: L('Örn: “başkasının başarısızlığından gizlice duyulan sevinç”', 'E.g. “quiet pleasure at someone else’s misfortune”'), task: (v, lg) => `REVERSE DICTIONARY. The user describes an idea: "${v}". Propose up to 8 ${lg === 'tr' ? 'Turkish' : lg === 'en' ? 'English' : 'Turkish and English'} words or expressions that fit, best first. For each: the word, a one-line gloss, register, and how close a fit it is. Do not state etymologies. Remind the user to open each in the Lexicon for sourced definitions.` },
    tot: { ph: L('Örn: “m ile başlıyor, üç hece, birinin görüşünü yazılı bildirmesi gibi”', 'E.g. “starts with p, about 4 syllables, means very perceptive”'), task: (v, lg) => `TIP-OF-THE-TONGUE SEARCH. Clues: "${v}" (letters, sounds, partial meaning). Language: ${lg}. Offer up to 10 candidate words ranked by fit, each with a short gloss and which clues it matches.` },
    bilingual: { ph: L('Türkçe ya da İngilizce karmaşık bir fikir yazın…', 'Write a complex idea in Turkish or English…'), task: (v) => `BILINGUAL THOUGHT RECONSTRUCTION. Re-express this idea naturally in the other language (Turkish↔English). Do NOT translate word for word: rebuild it the way an eloquent native speaker would think it. Give 2 versions (plain / elegant), then explain the key choices and any nuance lost or gained.\n\nIdea: "${v}"` },
  };
  const show = (t) => {
    el.querySelectorAll('[data-t]').forEach((b) => b.classList.toggle('on', b.dataset.t === t));
    $('#pane', el).innerHTML = String(html`<div class="card"><textarea class="input" id="in" rows="3" placeholder="${panes[t].ph}"></textarea>
      <div class="row" style="margin-top:10px;gap:8px">${t !== 'bilingual' ? html`<select class="input" id="lg" style="width:auto"><option value="tr">Türkçe</option><option value="en">English</option><option value="both">${L('İkisi de', 'Both')}</option></select>` : ''}<button class="btn primary" id="go">${L('Bul', 'Find')} <kbd>Ctrl Enter</kbd></button></div></div>
      <div id="o" style="margin-top:12px"></div>`);
    const go = () => { const v = $('#in', el).value.trim(); if (!v) return; runAI($('#o', el), { system: 'You are VERBUM\'s word-finding assistant.', prompt: panes[t].task(v, $('#lg', el)?.value || state.settings.lang), feature: 'atlas-tools' }); };
    $('#go', el).onclick = go;
    globalThis.verbumSetActions?.({ submit: go });
  };
  el.querySelectorAll('[data-t]').forEach((b) => (b.onclick = () => show(b.dataset.t)));
  show('reverse');
}
