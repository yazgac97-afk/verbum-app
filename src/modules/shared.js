import { canSpeak, speakText } from '../core/speech.js';
import { html, raw, esc, md, $ } from '../core/util.js';
import { L, state, toast } from '../core/state.js';
import { icon, srcBadge, spinner } from '../ui/components.js';
import { ai, aiReady, AIError } from '../ai/client.js';
import { addCard } from '../srs/srs.js';
import { langName, LANGS } from '../lexicon/langcodes.js';
import { audioUrl } from '../lexicon/lookup.js';

export const uiLang = () => state.settings.lang;

// ── Speech synthesis (where the platform provides voices) ──
export { canSpeak };
// Speaks through the browser engine or, in the Android app, the native TextToSpeech bridge.
// Reports clearly when no engine is available instead of failing silently.
export async function speak(text, lang, opts = {}) {
  const v = state.settings.voice || {};
  const r = await speakText(text, lang, { rate: opts.rate || v.rate || 1, voice: opts.voice || (lang === 'en' ? v.ttsEn : lang === 'tr' ? v.ttsTr : (v.byLang || {})[lang]) || '' });
  if (!r.ok) toast(r.reason === 'unsupported' ? L('Bu cihazda sesli okuma motoru yok.', 'No text-to-speech engine on this device.') : r.reason === 'initialising' ? L('Ses motoru başlatılıyor; birazdan tekrar dene.', 'The speech engine is starting; try again in a moment.') : L('Sesli okuma başarısız oldu. Cihazın ses ayarlarında bu dil için bir ses yüklü olmayabilir.', 'Speech failed. A voice for this language may not be installed on the device.'), 'warn', 3500);
  return r;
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
  el.classList.remove('ai-result');
  el.innerHTML = String(html`<div class="row" style="margin-bottom:8px">${srcBadge('AI')}</div><div class="ai-out">${spinner(L('Düşünüyor…', 'Thinking…'))}</div>`);
  const out = el.querySelector('.ai-out');
  try {
    const text = await ai({ ...opts, onText: (full) => { out.innerHTML = md(full); } });
    out.innerHTML = md(text);
    el.classList.add('ai-result'); // gets a "Sohbet et" button (coach.js initChatAbout)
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
  const groups = Object.entries(byPos);
  const nDefs = sum.defs.length;
  const first = sum.defs[0];
  const relCount = sum.synonyms.length + sum.antonyms.length + sum.related.length;
  const acc = (id, title, count, body, open = false) => html`<details class="acc" data-acc="${id}" ${open ? 'open' : ''}><summary>${title}${count != null ? html`<span class="count">${count}</span>` : ''}</summary><div class="acc-body">${body}</div></details>`;
  const defsBody = groups.map(([k, defs]) => { const [src, pos] = k.split('|'); return html`
      <div class="entry-meta" style="margin:6px 0 2px"><span class="pos">${pos || L('anlamlar', 'senses')}</span><span class="tiny">${src}</span></div>
      <ol class="def-list">${defs.slice(0, compact ? 3 : 12).map((d) => html`<li>${d.def}</li>`)}</ol>`; });
  const cacheNote = entry.fromCache ? html`<p class="tiny ${entry.stale ? 'warn-t' : 'muted'}" style="margin:0 0 6px">${icon(entry.stale ? 'wifioff' : 'history')} ${entry.stale ? L('Kaynağa ulaşılamadı; cihazdaki kayıt gösteriliyor', 'Source unreachable; showing the copy saved on this device') : L('Cihazdaki kayıttan', 'From the copy saved on this device')} · ${new Date(entry.fetchedAt).toLocaleDateString(state.settings.lang === 'tr' ? 'tr-TR' : 'en-GB')}</p>` : '';
  return html`<div class="entry">${cacheNote}
    <div class="entry-head">
      <div class="row between" style="align-items:flex-start;flex-wrap:nowrap">
        <div class="grow"><div class="headword ${compact ? '' : 'xl'}">${entry.wikt?.title || entry.word}</div>
          <div class="entry-meta">
            ${sum.ipa.slice(0, 2).map((p) => html`<span class="ipa">${p.ipa}${p.accent ? html` <span class="tiny">(${p.accent})</span>` : ''}</span>`)}
            ${entry.tdk?.entries?.[0]?.telaffuz ? html`<span class="ipa">${entry.tdk.entries[0].telaffuz}</span>` : ''}
            <span class="badge">${langName(lang, uiLang())}</span>
            ${first?.pos ? html`<span class="pos">${first.pos}</span>` : ''}
            ${sum.tdkOrigin ? html`<span title="TDK">${L('Köken (TDK):', 'Origin (TDK):')} ${sum.tdkOrigin}</span>` : ''}
            ${sum.ota.length ? html`<span title="Wiktionary">${L('Osmanlıca:', 'Ottoman:')} <span class="arabic">${sum.ota[0]}</span></span>` : ''}
          </div></div>
        <div class="row" style="flex-wrap:nowrap;gap:2px">
          <button class="icon-btn" data-act="speak" title="${L('Sesli oku', 'Speak')}" aria-label="${L('Sesli oku', 'Speak')}">${icon('speaker')}</button>
          ${sum.audio[0] ? html`<button class="icon-btn" data-act="audio" data-src="${audioUrl(sum.audio[0].file)}" title="${L('Kayıtlı telaffuz (Wikimedia Commons)', 'Recorded pronunciation (Wikimedia Commons)')}" aria-label="${L('Kayıtlı telaffuz', 'Recorded pronunciation')}">${icon('mic')}</button>` : ''}
          <button class="btn small" data-act="save" style="margin-left:4px">${icon('bookmark')}<span class="hide-m">${L('Kartlara ekle', 'Add to cards')}</span></button>
        </div>
      </div>
      ${first ? html`<p class="primary-def">${first.def}</p>` : ''}
    </div>
    ${compact ? html`${defsBody}${sum.examples[0] ? html`<p class="small muted"><em>${sum.examples[0].text}</em></p>` : ''}` : html`
      ${acc('defs', L('Tanımlar', 'Definitions'), nDefs, defsBody, true)}
      ${sum.examples.length ? acc('examples', L('Örnekler', 'Examples'), Math.min(6, sum.examples.length), html`<ul class="ex-list">${sum.examples.slice(0, 6).map((e) => html`<li><em>${e.text}</em>${e.author ? html` <span class="tiny muted">— ${e.author}</span>` : ''}${e.translation ? html`<div class="tiny muted">${e.translation}</div>` : ''}</li>`)}</ul>`) : ''}
      ${ety ? acc('etymology', L('Köken', 'Etymology'), null, html`<p class="small ink2">${ety.text}</p><div class="row" style="margin-top:8px"><a class="btn small" href="#/atlas/${encodeURIComponent(entry.word)}/${lang}">${icon('tree')}<span>${L('Etimoloji Atlası’nda aç', 'Open in Etymology Atlas')}</span></a><span class="tiny muted">Wiktionary</span></div>`) : ''}
      ${relCount ? acc('related', L('Eş anlamlılar ve ilişkili', 'Synonyms & related'), relCount, html`<div class="stack" style="gap:12px">${[['synonyms', L('Eş anlamlılar', 'Synonyms')], ['antonyms', L('Zıt anlamlılar', 'Antonyms')], ['related', L('İlişkili', 'Related')]].map(([k, label]) => sum[k].length ? html`<div><div class="eyebrow" style="margin-bottom:6px">${label}</div><div class="chips">${sum[k].slice(0, 14).map((w) => html`<a class="chip" href="#/lexicon/${encodeURIComponent(w)}/${lang}">${w}</a>`)}</div></div>` : '')}</div>`) : ''}`}
    <div class="srcline" style="margin-top:12px">${srcBadge('DICT')} ${entry.sources.map((s) => html` <a href="${s.url}" target="_blank" rel="noopener">${s.name}</a> <span class="tiny">(${s.licence})</span>`)} · ${L('alındı', 'fetched')} ${new Date(entry.fetchedAt).toLocaleDateString()}</div>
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
  const steps = ety?.steps || [];
  const recon = steps.filter((x) => /^\*/.test(x.form || '') || /-pro$/.test(x.lang || '')).length;
  const dated = (ety?.dates || []).length;
  return html`<div class="timeline-bar">${eras.slice().reverse().map(([e, label]) => html`<div style="flex:1" class="${hit.has(e) ? 'hit' : ''}">${label}</div>`)}</div>
  <ul class="tl-key">
    <li><b>${L('İlk yazılı kayıt', 'Earliest recorded attestation')}:</b> ${dated ? ety.dates.join(', ') : L('kaynakta tarih yok', 'no date in the source')}</li>
    <li><b>${L('Yeniden kurulmuş biçimler', 'Reconstructed forms')}:</b> ${recon ? L(`${recon} adet (yıldızlı, yazılı kaydı olmayan varsayımsal biçimler)`, `${recon} (starred, hypothetical forms with no written record)`) : L('yok', 'none')}</li>
    <li><b>${L('Dönem yerleşimi', 'Period placement')}:</b> ${L('dil koduna göre tahminî', 'estimated from the language code')}</li>
  </ul>
  <div class="tiny muted">${L('İlk yazılı kayıt, kelimenin ortaya çıktığı tarih değildir; yalnızca bilinen en eski belgedir.', 'The earliest record is not when a word was born; it is only the oldest known document.')}</div>
  <div class="tiny muted" style="margin-top:6px">${L('Dönemler dil koduna göre yaklaşık yerleştirilir; kesin tarih yalnızca kaynakta tarih varsa gösterilir.', 'Eras are placed approximately by language code; exact dates appear only when the source gives one.')}</div>`;
}

export function anatomyView(parts) {
  if (!parts || !parts.length) return '';
  return html`<div class="anatomy">${parts.map((p, i) => html`${i ? html`<span class="plus">+</span>` : ''}<div class="part"><b class="${/[؀-ۿ]/.test(p.form) ? 'arabic' : ''}">${p.form}</b><span class="tiny muted">${langName(p.lang, uiLang())}</span>${p.gloss ? html`<div class="tiny">“${p.gloss}”</div>` : ''}</div>`)}</div>`;
}

export const backLink = (href, label) => html`<a class="btn ghost small" href="${href}">${icon('back')}${label}</a>`;
export { raw, esc };
