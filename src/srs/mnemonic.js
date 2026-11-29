// Memory aids for word cards ("hafıza zinciri").
// 1) Keyword method per card: the word → a familiar Turkish sound-alike (sound bridge) → one vivid
//    image that joins the sound-alike to the meaning. 2) A chain (link method): the day's new words
//    joined in order into one short story. The AI writes them on request (or automatically when the
//    user allows it); the user can always write or edit their own. Nothing is presented as a source.
import { db } from '../core/db.js';
import { state } from '../core/state.js';
import { uid } from '../core/util.js';

export const isWordCard = (c) => c && c.kind === 'word' && c.front && c.back;
const LANG_EN = { tr: 'Turkish', en: 'English', fr: 'French', it: 'Italian', es: 'Spanish', ota: 'Ottoman Turkish' };
const clean = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const stem = (s) => String(s).toLocaleLowerCase('tr-TR').normalize('NFD').replace(/\p{M}+/gu, '').replace(/[^\p{L}\s]/gu, '').trim();

// Validation of an AI (or imported) mnemonic. Returns '' when valid, else the reason.
export function validMnemo(m) {
  if (!m || typeof m !== 'object') return 'object';
  const kw = clean(m.keyword, 60), img = clean(m.image, 500);
  if (!kw) return 'keyword';
  if (img.length < 20) return 'image';
  // The image must actually contain the sound bridge, otherwise it does not link anything.
  const k = stem(kw).split(/\s+/).filter((w) => w.length >= 3);
  if (k.length && !k.some((w) => stem(img).includes(w.slice(0, Math.max(3, w.length - 2))))) return 'image-without-keyword';
  return '';
}
export function normMnemo(m, src) {
  return { keyword: clean(m.keyword, 60), sound: clean(m.sound, 160), image: clean(m.image, 500), etym: clean(m.etym, 300), src, at: new Date().toISOString() };
}

export function mnemoPrompt(card) {
  const lang = card.lang || 'tr';
  const target = lang === 'tr' || lang === 'ota'
    ? `The learner is a native Turkish speaker who does not know this rare/literary Turkish word. Build the sound bridge from a COMMON Turkish word or phrase that sounds like the whole word or its first syllables (or, only if you are sure, from a familiar word of the same root, e.g. hasret → tahassür).`
    : `The learner is a native Turkish speaker learning ${LANG_EN[lang] || lang}. Build the sound bridge from a COMMON Turkish word or short phrase that sounds like the ${LANG_EN[lang] || lang} word (or its stressed syllables) when pronounced.`;
  return {
    system: `You create vocabulary mnemonics with the keyword method. ${target}
Rules:
- keyword: a real, everyday Turkish word/phrase (never an invented word). It must sound similar to the target word.
- sound: show the sound match briefly, e.g. "albeit ≈ OLBİT → ol-bit".
- image: ONE vivid, concrete, slightly absurd scene in Turkish (1–2 sentences, max 45 words) in which the keyword visibly interacts with the MEANING. Use the keyword literally in the sentence and make the meaning unmistakable. Keep it decent.
- etym: a one-line origin hint ONLY if you are certain it is established and it helps memory; otherwise an empty string. Never invent an etymology.
- Do not change or add to the meaning given by the learner.`,
    prompt: `Word (${LANG_EN[lang] || lang}): ${card.front}\nMeaning as saved by the learner: ${clean(card.back, 400)}\nReturn JSON: {"keyword": "...", "sound": "...", "image": "...", "etym": ""}`,
  };
}

async function freshCard(id) { return db.get('cards', id); }
/** Save a mnemonic on a card without touching its schedule. */
export async function setMnemo(id, mnemo) {
  const c = await freshCard(id); if (!c) return null;
  c.extra = { ...(c.extra || {}) };
  if (mnemo) c.extra.mnemo = mnemo; else delete c.extra.mnemo;
  await db.put('cards', c);
  document.dispatchEvent(new CustomEvent('verbum:mnemo', { detail: { id, mnemo } }));
  return c;
}

/** Ask the AI for a keyword mnemonic, validate it (one retry), store it. Throws AIError on failure. */
export async function generateMnemo(card, { signal } = {}) {
  const { aiJSON } = await import('../ai/client.js');
  const p = mnemoPrompt(card);
  let last = 'invalid';
  for (let attempt = 0; attempt < 2; attempt++) {
    const j = await aiJSON({ ...p, feature: 'mnemonic', kind: 'mnemonic', maxTokens: 400, temperature: 0.8, signal, prompt: p.prompt + (attempt ? `\n(Previous answer was rejected: ${last}. The image MUST contain the keyword.)` : '') });
    last = validMnemo(j);
    if (!last) return (await setMnemo(card.id, normMnemo(j, 'ai'))).extra.mnemo;
  }
  const { AIError } = await import('../ai/client.js');
  throw new AIError('INVALID_RESPONSE', 'mnemonic: ' + last);
}

// ── Background queue: new word cards get a mnemonic automatically when the user allows it ──
const queue = []; let running = false;
export function queueMnemo(id) { if (!queue.includes(id)) queue.push(id); run(); }
async function run() {
  if (running) return; running = true;
  try {
    const { aiReady } = await import('../ai/client.js');
    while (queue.length) {
      const id = queue.shift();
      if (!state.settings.mnemo?.auto || !(await aiReady())) { queue.length = 0; break; }
      const c = await freshCard(id);
      if (!isWordCard(c) || c.extra?.mnemo) continue;
      try { await generateMnemo(c); } catch { /* the card keeps its "create hint" button */ }
      await new Promise((r) => setTimeout(r, 400));
    }
  } finally { running = false; }
}

// ── Memory chain (link method): several words in order, one story ──
export function chainPrompt(cards) {
  return {
    system: `You write a memory chain (link method) in Turkish for a native Turkish speaker. Join the words IN THE GIVEN ORDER into one short, vivid, slightly absurd story (one sentence per word, max 30 words each). Each sentence must contain the word itself written exactly as given, wrapped in double square brackets like [[word]], and must make that word's meaning unmistakable. If a keyword image is provided for a word, reuse it. Each sentence must lead physically into the next so the chain can be walked from start to end. Keep it decent. Do not change any meaning.`,
    prompt: `Words (in order):\n${cards.map((c, i) => `${i + 1}. ${c.front} = ${clean(c.back, 160)}${c.extra?.mnemo?.image ? ` | keyword image: ${c.extra.mnemo.image}` : ''}`).join('\n')}\nReturn JSON: {"title": "short Turkish title", "steps": ["sentence 1 with [[word1]]", "sentence 2 with [[word2]]", ...]}`,
  };
}
export function validChain(j, cards) {
  if (!j || !Array.isArray(j.steps) || j.steps.length !== cards.length) return 'steps';
  for (let i = 0; i < cards.length; i++) {
    const m = String(j.steps[i]).match(/\[\[([^\]]+)\]\]/);
    if (!m || stem(m[1]) !== stem(cards[i].front)) return 'word ' + (i + 1);
  }
  return '';
}
export async function generateChain(cards, { signal } = {}) {
  const { aiJSON, AIError } = await import('../ai/client.js');
  const p = chainPrompt(cards);
  let bad = '';
  for (let attempt = 0; attempt < 2; attempt++) {
    const j = await aiJSON({ ...p, feature: 'mnemonic-chain', maxTokens: 1200, temperature: 0.8, signal, prompt: p.prompt + (attempt ? `\n(Previous answer was rejected: ${bad}. Use exactly ${cards.length} steps, each with the exact word in [[ ]].)` : '') });
    bad = validChain(j, cards);
    if (!bad) return saveChain(cards, clean(j.title, 80), j.steps.map((s) => clean(s, 400)), 'ai');
  }
  throw new AIError('INVALID_RESPONSE', 'chain: ' + bad);
}
export async function saveChain(cards, title, steps, src) {
  const ch = { id: uid('chain'), kind: 'mchain', title: title || '', cards: cards.map((c) => c.id), words: cards.map((c) => c.front), steps, src, at: new Date().toISOString() };
  await db.put('sessions', ch);
  for (const c of cards) { const f = await freshCard(c.id); if (f) { f.extra = { ...(f.extra || {}), chain: ch.id }; await db.put('cards', f); } }
  return ch;
}
export const listChains = async () => (await db.byIndex('sessions', 'kind', 'mchain')).sort((a, b) => b.at.localeCompare(a.at));
