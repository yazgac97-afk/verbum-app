import { html, raw, esc, md, $ } from '../core/util.js';
import { L, state, toast } from '../core/state.js';
import { icon, srcBadge, spinner } from '../ui/components.js';
import { ai, aiReady, AIError } from '../ai/client.js';
import { addCard } from '../srs/srs.js';
import { langName, LANGS } from '../lexicon/langcodes.js';
import { audioUrl } from '../lexicon/lookup.js';

export const uiLang = () => state.settings.lang;

// ── Speech synthesis (where the platform provides voices) ──
export function canSpeak() { return typeof speechSynthesis !== 'undefined'; }
export function speak(text, lang) {
  if (!canSpeak()) { toast(L('Bu cihazda sesli okuma yok.', 'Text-to-speech is not available on this device.')); return; }
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang === 'tr' ? 'tr-TR' : lang === 'fr' ? 'fr-FR' : 'en-GB';
  const v = speechSynthesis.getVoices().find((x) => x.lang && x.lang.toLowerCase().startsWith(u.lang.slice(0, 2)));
  if (v) u.voice = v;
  speechSynthesis.cancel(); speechSynthesis.speak(u);
}

// ── "Configure AI" call-to-action shown by every AI feature when no provider is set up ──
export function configureAI(compact = false) {
  return html`<div class="notice ${compact ? '' : 'warn'}" style="align-items:center">${icon('key')}<div class="grow">${L('Yapay zekâ yapılandırılmadı. Kendi API anahtarını ekleyince bu özellik çalışır.', 'AI is not configured. Add your own API key to use this feature.')}</div><a class="btn primary sm" href="#/aisettings">${L('Yapay Zekâyı Yapılandır', 'Configure AI')}</a></div>`;
}

// ── AI output box: streams into `el`, never throws to the page ──
export async function runAI(el, opts) {
  if (!(await aiReady())) {
    el.innerHTML = String(configureAI());
    return null;
  }
  el.innerHTML = String(html`<div class="row" style="margin-bottom:8px">${srcBadge('AI')}</div><div class="ai-out">${spinner(L('Düşünüyor…', 'Thinking…'))}</div>`);
  const out = el.querySelector('.ai-out');
  try {
    const text = await ai({ ...opts, onText: (full) => { out.innerHTML = md(full); } });
    out.innerHTML = md(text);
    return text;
  } catch (e) {
    out.innerHTML = String(html`<div class="notice bad">${e instanceof AIError ? e.message : String(e.message || e)}</div>`);
    return null;
  }
}

// ── Save helpers ──
export async function saveWord(word, lang, sum) {
  const firstDef = sum?.defs?.[0]?.def || '';
  const { duplicate } = await addCard({
    kind: 'word', lang, ref: `word:${lang}:${word}`, deck: lang === 'tr' ? 'Türkçe' : 'English',
    front: word, back: firstDef, extra: { src: sum?.defs?.[0]?.src || '', example: sum?.examples?.[0]?.text || '' },
  });
  toast(duplicate ? L('Zaten kartlarında.', 'Already in your cards.') : L('Kartlara eklendi.', 'Added to your cards.'), duplicate ? 'info' : 'ok');
  document.dispatchEvent(new Event('verbum:cards-changed'));
}

// ── Dictionary entry view ──
export function entryView(entry, sum, { compact = false } = {}) {
  if (!entry) return '';
  if (!entry.found) {
    const net = entry.errors.some((e) => e.kind === 'network');
    return html`<div class="notice ${net ? 'warn' : ''}">
      ${net ? L('Sözlük kaynaklarına şu an ulaşılamadı (çevrimdışı ya da kaynak erişime kapalı). Hiçbir anlam uydurulmadı; bağlantı gelince tekrar deneyin.', 'The dictionary sources could not be reached right now (offline or blocked). Nothing has been made up — try again when connected.')
        : L('Bu kelime kaynak sözlüklerde bulunamadı.', 'This word was not found in the source dictionaries.')}
      ${entry.errors.map((e) => html`<div class="tiny muted">${e.src}: ${e.kind}${e.msg ? ' — ' + e.msg : ''}</div>`)}</div>`;
  }
  const lang = entry.lang;
  const byPos = {};
  sum.defs.forEach((d) => { const k = (d.src === 'tdk' ? 'TDK' : 'Wiktionary') + '|' + (d.pos || ''); (byPos[k] = byPos[k] || []).push(d); });
  const ety = sum.etymology;
  return html`<div class="entry">
    <div class="row between">
      <div>
        <div class="headword ${compact ? '' : 'xl'}">${entry.wikt?.title || entry.word}</div>
        <div class="row">
          ${sum.ipa.slice(0, 2).map((p) => html`<span class="ipa">${p.ipa}${p.accent ? html` <span class="tiny">(${p.accent})</span>` : ''}</span>`)}
          ${entry.tdk?.entries?.[0]?.telaffuz ? html`<span class="ipa">${entry.tdk.entries[0].telaffuz}</span>` : ''}
          <span class="chip">${langName(lang, uiLang())}</span>
          ${sum.tdkOrigin ? html`<span class="chip" title="TDK">${L('TDK kökeni:', 'TDK origin:')} ${sum.tdkOrigin}</span>` : ''}
          ${sum.ota.length ? html`<span class="chip" title="Wiktionary">${L('Osmanlıca yazım:', 'Ottoman spelling:')} <span class="arabic">${sum.ota[0]}</span></span>` : ''}
        </div>
      </div>
      <div class="row">
        <button class="icon-btn" data-act="speak" title="${L('Sesli oku', 'Speak')}">${icon('speaker')}</button>
        ${sum.audio[0] ? html`<button class="icon-btn" data-act="audio" data-src="${audioUrl(sum.audio[0].file)}" title="${L('Kayıtlı telaffuz (Wikimedia Commons)', 'Recorded pronunciation (Wikimedia Commons)')}">${icon('mic')}</button>` : ''}
        <button class="btn small" data-act="save">${icon('bookmark')}${L('Kartlara ekle', 'Add to cards')}</button>
      </div>
    </div>
    ${Object.entries(byPos).map(([k, defs]) => { const [src, pos] = k.split('|'); return html`
      <div class="pos">${pos || L('anlamlar', 'senses')} <span class="tiny muted">· ${src}</span></div>
      <ol>${defs.slice(0, compact ? 3 : 12).map((d) => html`<li>${d.def}</li>`)}</ol>`; })}
    ${sum.examples.length ? html`<div class="pos">${L('Örnekler', 'Examples')}</div>
      <ul class="stack" style="padding-left:18px">${sum.examples.slice(0, compact ? 2 : 6).map((e) => html`<li class="serif"><em>${e.text}</em>${e.author ? html` <span class="tiny muted">— ${e.author}</span>` : ''}${e.translation ? html`<div class="tiny muted">${e.translation}</div>` : ''}</li>`)}</ul>` : ''}
    ${ety && !compact ? html`<div class="pos">${L('Köken', 'Etymology')} <span class="tiny muted">· Wiktionary</span></div><p class="serif">${ety.text}</p>
      <a class="btn small" href="#/atlas/${encodeURIComponent(entry.word)}/${lang}">${icon('tree')}${L('Etimoloji Atlası’nda aç', 'Open in Etymology Atlas')}</a>` : ''}
    ${!compact && (sum.synonyms.length || sum.antonyms.length || sum.related.length) ? html`<div class="grid g3" style="margin-top:14px">
      ${[['synonyms', L('Eş anlamlılar', 'Synonyms')], ['antonyms', L('Zıt anlamlılar', 'Antonyms')], ['related', L('İlişkili', 'Related')]].map(([k, label]) => sum[k].length ? html`<div><div class="caps">${label}</div><div class="row" style="margin-top:6px">${sum[k].slice(0, 14).map((w) => html`<a class="chip click" href="#/lexicon/${encodeURIComponent(w)}/${lang}">${w}</a>`)}</div></div>` : '')}</div>` : ''}
    <div class="srcline">${srcBadge('DICT')} ${entry.sources.map((s) => html` <a href="${s.url}" target="_blank" rel="noopener">${s.name}</a> <span class="tiny">(${s.licence})</span>`)} · ${L('alındı', 'fetched')} ${new Date(entry.fetchedAt).toLocaleDateString()}</div>
  </div>`;
}

export function bindEntry(root, entry, sum) {
  root.querySelector('[data-act="speak"]')?.addEventListener('click', () => speak(entry.word, entry.lang));
  root.querySelector('[data-act="audio"]')?.addEventListener('click', (e) => { new Audio(e.currentTarget.dataset.src).play().catch(() => toast(L('Ses dosyası oynatılamadı.', 'Could not play the audio file.'))); });
  root.querySelector('[data-act="save"]')?.addEventListener('click', () => saveWord(entry.word, entry.lang, sum));
}

// ── Etymology chain view ──
export function chainView(word, lang, ety) {
  if (!ety || (!ety.steps.length && !ety.parts.length)) return html`<div class="notice">${L('Kaynakta yapılandırılmış bir köken zinciri yok. Kaynağın yazdığı köken metni aşağıda.', 'The source has no structured etymology chain. The source’s own etymology text is below.')}</div>`;
  const nodes = [{ lang, form: word, rel: '', gloss: '' }, ...ety.steps];
  const REL = { inherited: L('miras', 'inherited'), derived: L('türetilmiş', 'derived from'), borrowed: L('alıntı', 'borrowed from'), learned: L('bilgin alıntısı', 'learned borrowing'), 'semi-learned': L('yarı bilgin alıntısı', 'semi-learned'), calque: L('öykünme çeviri', 'calque'), 'semantic loan': L('anlam alıntısı', 'semantic loan'), 'phono-semantic': L('ses-anlam eşleşmesi', 'phono-semantic matching') };
  return html`<div class="ety-chain">${nodes.map((n, i) => html`<div class="ety-node ${i === 0 ? 'modern' : ''}">
    ${i > 0 ? html`<div class="rel">↑ ${REL[n.rel] || n.rel}</div>` : ''}
    <div class="lang">${langName(n.lang, uiLang())}</div>
    <div class="form ${/[؀-ۿ]/.test(n.form) ? 'arabic' : ''}">${n.form || '—'}${n.translit ? html` <span class="ipa">(${n.translit})</span>` : ''}</div>
    ${n.gloss ? html`<div class="gloss">“${n.gloss}”</div>` : ''}</div>`)}</div>`;
}

export function timelineView(ety) {
  const eras = [[0, L('Modern', 'Modern')], [1, L('Erken modern', 'Early modern')], [2, L('17.–19. yy', '17th–19th c.')], [3, L('Geç Orta Çağ', 'Late medieval')], [4, L('Orta Çağ', 'Medieval')], [5, L('Erken Orta Çağ', 'Early medieval')], [6, L('Antik', 'Classical')], [7, L('Eski Çağ', 'Antiquity')], [8, L('Ana dil (yeniden kurulmuş)', 'Proto (reconstructed)')], [9, L('Derin ana dil', 'Deep proto')]];
  const hit = new Set((ety?.steps || []).map((s) => (LANGS[s.lang] ? LANGS[s.lang][2] : null)).filter((x) => x != null));
  hit.add(0);
  return html`<div class="timeline-bar">${eras.slice().reverse().map(([e, label]) => html`<div style="flex:1" class="${hit.has(e) ? 'hit' : ''}">${label}</div>`)}</div>
  <div class="tiny muted" style="margin-top:6px">${L('Dönemler dil koduna göre yaklaşık yerleştirilir; kesin tarih yalnızca kaynakta tarih varsa gösterilir.', 'Eras are placed approximately by language code; exact dates appear only when the source gives one.')}</div>`;
}

export function anatomyView(parts) {
  if (!parts || !parts.length) return '';
  return html`<div class="anatomy">${parts.map((p, i) => html`${i ? html`<span class="plus">+</span>` : ''}<div class="part"><b class="${/[؀-ۿ]/.test(p.form) ? 'arabic' : ''}">${p.form}</b><span class="tiny muted">${langName(p.lang, uiLang())}</span>${p.gloss ? html`<div class="tiny">“${p.gloss}”</div>` : ''}</div>`)}</div>`;
}

export const backLink = (href, label) => html`<a class="btn ghost small" href="${href}">${icon('back')}${label}</a>`;
export { raw, esc };
