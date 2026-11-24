// v0.2 regression tests: settings migration, secret storage, export privacy, pre-upgrade snapshot,
// AI error classification, cost estimates, model tiers, studio diff, palette fuzzy matching.
import 'fake-indexeddb/auto';
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.navigator ??= { onLine: true };
const { migrateSettings, state } = await import('../src/core/state.js');
const { db, exportAll, snapshotBeforeUpgrade, listBackups, importAll, kvSet } = await import('../src/core/db.js');
const { setSecret, getSecret, delSecret, maskKey, migratePlainKey, secretInfo } = await import('../src/core/secure.js');
const { classifyError, errorText, estimateCost, modelTier, VERIFIED_PRICES } = await import('../src/ai/client.js');
const { wordDiff } = await import('../src/ui/studio.js');
const { fuzzy } = await import('../src/ui/palette.js');

test('v0.1 settings migrate to schema 2 without losing choices', () => {
  const old = { lang: 'en', theme: 'dark', dailyMinutes: 30, newPerDay: 15, priorities: ['rhetoric'], ai: { model: 'claude-opus-5-5', mode: 'proxy', baseUrl: 'https://proxy.example', maxTokens: 2000 }, dailyFormat: 'deep' };
  const m = migrateSettings(old);
  assert.equal(m.schema, 3);
  assert.equal(m.theme, 'graphite');
  assert.equal(m.lang, 'en');
  assert.equal(m.dailyMinutes, 30);
  assert.deepEqual(m.priorities, ['rhetoric']);
  assert.equal(m.ai.provider, 'anthropic');
  assert.deepEqual(m.ai.providers.anthropic, { model: 'claude-opus-5-5', mode: 'proxy', baseUrl: 'https://proxy.example' });
  assert.equal(m.ai.maxTokens, 2000);
  assert.equal(m.defaultLearningMode, 'deep');
  assert.equal(m.onboarded, true, 'existing users are not forced through onboarding');
  assert.equal(migrateSettings({ theme: 'sepia' }).theme, 'ivory');
  assert.equal(migrateSettings({ theme: 'light' }).theme, 'ivory');
  // v0.2 settings: only the theme name changes
  const v2 = { schema: 2, theme: 'paper', ai: { provider: 'gemini', providers: { gemini: { model: 'x' } } } };
  assert.deepEqual(migrateSettings(v2), { ...v2, schema: 3, theme: 'ivory' });
  assert.equal(migrateSettings({ schema: 2, theme: 'midnight' }).theme, 'graphite');
  // v0.3 settings are left alone
  const v3 = { schema: 3, theme: 'forest', accent: '#7CC9A0' };
  assert.deepEqual(migrateSettings(v3), v3);
});

test('secrets are encrypted at rest, round-trip, and never exported', async () => {
  const key = 'sk-ant-api03-ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  await setSecret('anthropic', key);
  const row = await db.get('kv', 'secret:anthropic');
  assert.ok(row.v.ct && row.v.iv, 'ciphertext stored');
  assert.ok(!JSON.stringify(row).includes('ABCDEFGHIJ'), 'plaintext not stored');
  assert.equal(await getSecret('anthropic'), key);
  assert.equal((await secretInfo('anthropic')).alg, 'webcrypto-aes-gcm');
  const exp = JSON.stringify(await exportAll());
  assert.ok(!exp.includes('secret:'), 'secrets excluded from export');
  assert.ok(!exp.includes('vaultKey'), 'device key excluded from export');
  assert.ok(!exp.includes('ABCDEFGHIJ'));
  // importing a crafted file cannot plant secrets
  await importAll({ app: 'verbum', stores: { kv: [{ k: 'secret:openai', v: { alg: 'x' } }, { k: 'note', v: 1 }] } });
  assert.equal(await db.get('kv', 'secret:openai'), undefined);
  await delSecret('anthropic');
  assert.equal(await getSecret('anthropic'), '');
});

test('masked key never reveals the middle of the key', () => {
  const k = 'sk-ant-api03-SECRETSECRETSECRET-wxyz';
  const m = maskKey(k);
  assert.ok(m.startsWith('sk-ant-') && m.endsWith('wxyz'));
  assert.ok(!m.includes('SECRET'));
  assert.equal(maskKey('short'), '•••••');
});

test('v0.1 plaintext key is migrated into encrypted storage and removed', async () => {
  await kvSet('ai.apiKey', 'sk-ant-legacy-0123456789abcdef');
  assert.equal(await migratePlainKey(), true);
  assert.equal(await db.get('kv', 'ai.apiKey'), undefined);
  assert.equal(await getSecret('anthropic'), 'sk-ant-legacy-0123456789abcdef');
  assert.equal(await migratePlainKey(), false);
});

test('pre-upgrade snapshot is taken once and preserves learning data', async () => {
  await db.put('cards', { id: 'c1', kind: 'word', front: 'mitigate', back: 'x', fsrs: { due: new Date().toISOString() } });
  assert.equal(await snapshotBeforeUpgrade('0.2.0'), true);
  assert.equal(await snapshotBeforeUpgrade('0.2.0'), false);
  const b = await listBackups();
  assert.equal(b.length, 1);
  assert.equal(b[0].data.stores.cards[0].front, 'mitigate');
  assert.ok(!JSON.stringify(b[0].data).includes('secret:'));
  assert.ok(!JSON.stringify(await exportAll()).includes('backup:'), 'backups are not nested into exports');
});

test('AI errors are classified into the spec categories', () => {
  assert.equal(classifyError({ status: 401, body: '{"error":{"type":"authentication_error","message":"invalid x-api-key"}}' }), 'INVALID_API_KEY');
  assert.equal(classifyError({ status: 400, body: '{"error":{"message":"Your credit balance is too low to access the Anthropic API."}}' }), 'INSUFFICIENT_CREDITS');
  assert.equal(classifyError({ status: 429, body: '{"error":{"code":"insufficient_quota","message":"You exceeded your current quota"}}' }), 'INSUFFICIENT_CREDITS');
  assert.equal(classifyError({ status: 429, body: '{"error":{"type":"rate_limit_error"}}' }), 'RATE_LIMITED');
  assert.equal(classifyError({ status: 404, body: '{"error":{"type":"not_found_error","message":"model: claude-x"}}' }), 'MODEL_UNAVAILABLE');
  assert.equal(classifyError({ status: 400, body: '{"error":{"message":"API key not valid. Please pass a valid API key."}}' }), 'INVALID_API_KEY');
  assert.equal(classifyError({ status: 529, body: 'overloaded_error' }), 'PROVIDER_ERROR');
  assert.equal(classifyError({ status: 500 }), 'PROVIDER_ERROR');
  assert.equal(classifyError({ network: true }), 'NETWORK_ERROR');
  for (const c of ['CONNECTED', 'INVALID_API_KEY', 'INSUFFICIENT_CREDITS', 'RATE_LIMITED', 'NETWORK_ERROR', 'MODEL_UNAVAILABLE', 'PROVIDER_ERROR']) {
    state.settings.lang = 'tr'; const tr = errorText(c); state.settings.lang = 'en'; const en = errorText(c);
    assert.ok(tr[0] && tr[1] && en[0] && en[1] && tr[1] !== en[1], 'bilingual message for ' + c);
  }
  state.settings.lang = 'en';
  assert.match(errorText('INSUFFICIENT_CREDITS')[1], /subscriptions/i, 'explains consumer subscriptions do not include API access');
});

test('cost estimates use the verified Anthropic prices and are null when unknown', () => {
  assert.equal(estimateCost('claude-sonnet-5-5', 1e6, 1e6), 12);
  assert.equal(estimateCost('claude-opus-5-5', 1e6, 0), 4);
  assert.equal(estimateCost('claude-haiku-5-5', 100000, 0), 0.01);
  assert.equal(estimateCost('claude-haiku-5-5', 200000, 1e6), (0.5 * 200000 + 2.5 * 1e6) / 1e6, 'long-context Haiku pricing above 100k-token prompts');
  assert.equal(estimateCost('some-unknown-model', 1000, 1000), null);
  state.settings.ai.prices = { 'gpt-x': { in: 1, out: 2 } };
  assert.equal(estimateCost('gpt-x', 1e6, 1e6), 3, 'user price overrides are honoured');
  state.settings.ai.prices = {};
  assert.deepEqual(Object.keys(VERIFIED_PRICES).sort(), ['claude-fable-5-2', 'claude-haiku-5-5', 'claude-opus-5-5', 'claude-sonnet-5-5']);
});

test('model speed tiers are estimated from the name', () => {
  assert.equal(modelTier('claude-haiku-5-5'), 'fast');
  assert.equal(modelTier('gemini-2.5-flash'), 'fast');
  assert.equal(modelTier('gpt-5-mini'), 'fast');
  assert.equal(modelTier('claude-sonnet-5-5'), 'balanced');
  assert.equal(modelTier('claude-opus-5-5'), 'advanced');
  assert.equal(modelTier('gemini-2.5-pro'), 'advanced');
});

test('studio word diff marks insertions and deletions and reconstructs both texts', () => {
  const a = 'I think that we should probably consider the proposal.';
  const b = 'We should consider the proposal.';
  const d = wordDiff(a, b);
  const old = d.filter((p) => p.t !== 'ins').map((p) => p.s).join('');
  const neu = d.filter((p) => p.t !== 'del').map((p) => p.s).join('');
  assert.equal(neu, b);
  assert.equal(old.replace(/\s+/g, ' ').trim(), a);
  assert.ok(d.some((p) => p.t === 'del' && /probably/.test(p.s)));
  assert.ok(d.some((p) => p.t === 'eq' && /proposal/.test(p.s)));
  const tr = wordDiff('Bu konuyu yarın konuşalım.', 'Bu meseleyi yarın konuşalım.');
  assert.ok(tr.some((p) => p.t === 'ins' && p.s.includes('meseleyi')) && tr.some((p) => p.t === 'del' && p.s.includes('konuyu')));
});

test('palette fuzzy matching is accent-insensitive and ranks prefixes first', () => {
  assert.ok(fuzzy('sozluk', 'Sözlük') > 0);
  assert.ok(fuzzy('ayar', 'Ayarlar') > fuzzy('ayar', 'Yapay Zekâ Ayarları'));
  assert.ok(fuzzy('ystg', 'Yapay Zekâ Ayarları') === 0 || fuzzy('ystg', 'Yapay Zekâ Ayarları') < 50);
  assert.equal(fuzzy('xyz', 'Lexicon'), 0);
});
