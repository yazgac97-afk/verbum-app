import { html, $ } from '../core/util.js';
import { state, L } from '../core/state.js';
import { db, kvGet, kvSet } from '../core/db.js';
import { icon } from './components.js';

// Weekly backup reminder: at most once a day, only when there is learning data, the setting is on and
// the last export is older than 7 days (or never happened). Non-blocking; "Later" snoozes until tomorrow.
const DAY = 864e5;
export async function backupDue(now = Date.now()) {
  if (state.settings.backupReminder === false) return false;
  if ((await db.count('cards')) + (await db.count('notes')) === 0) return false;
  const snooze = await kvGet('meta:backupSnooze', '');
  if (snooze && snooze >= new Date(now).toISOString().slice(0, 10)) return false;
  const last = await kvGet('meta:lastBackup', null);
  return !last || now - new Date(last).getTime() >= 7 * DAY;
}
export async function maybeBackupReminder() {
  if (document.querySelector('.onboard, .modal-back') || $('#bkRemind')) return;
  if (!(await backupDue())) return;
  const last = await kvGet('meta:lastBackup', null);
  const days = last ? Math.floor((Date.now() - new Date(last).getTime()) / DAY) : null;
  const el = document.createElement('div');
  el.id = 'bkRemind'; el.className = 'bk-remind'; el.setAttribute('role', 'status');
  el.innerHTML = String(html`${icon('upload')}<span class="grow small">${days == null ? L('Verilerini hiç dışa aktarmadın. Bir yedek almak ister misin?', 'You have never exported your data. Would you like to make a backup?') : L(`Son yedeğin ${days} gün önce. Yeni bir yedek almak ister misin?`, `Your last backup was ${days} days ago. Make a new one?`)}</span>
    <button class="btn sm primary" id="bkNow">${L('Şimdi yedekle', 'Back up now')}</button><button class="btn sm ghost" id="bkLater">${L('Sonra', 'Later')}</button>`);
  document.body.appendChild(el);
  const close = () => el.remove();
  $('#bkLater', el).onclick = async () => { await kvSet('meta:backupSnooze', new Date().toISOString().slice(0, 10)); close(); };
  $('#bkNow', el).onclick = async () => { await kvSet('meta:backupSnooze', new Date().toISOString().slice(0, 10)); close(); (await import('./backup.js')).exportFlow(); };
}
