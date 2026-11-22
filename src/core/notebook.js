import { db } from './db.js';
import { uid } from './util.js';
import { state, L, toast } from './state.js';

// Personal notebook — notes saved from anywhere (AI answers, studio versions, reader passages, Ctrl+N).
// Stored in the existing `notes` store with kind 'note', so they are included in exports/backups.
export async function saveNote({ title = '', text, source = '', tags = [] }) {
  if (!String(text || '').trim()) return null;
  const ctx = state.context || {};
  const n = { id: uid('nt'), kind: 'note', title: title || (ctx.title ? String(ctx.title) : ''), text: String(text), source: source || ctx.label || '', route: location.hash, tags, at: new Date().toISOString() };
  await db.put('notes', n);
  toast(L('Deftere kaydedildi.', 'Saved to notebook.'), 'ok', 2000);
  document.dispatchEvent(new Event('verbum:notes-changed'));
  return n;
}
export const listNotes = async () => (await db.byIndex('notes', 'kind', 'note')).sort((a, b) => b.at.localeCompare(a.at));
