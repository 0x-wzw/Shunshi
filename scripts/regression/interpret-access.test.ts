/**
 * 七 合 access: own key vs subscription pass vs optional free quota.
 * - Passes are HMAC-signed, expire, can be revoked, and fail on any tampering or a wrong secret.
 * - Own keys are format-checked and never fall through to the deployment key.
 * - The deployment key is used only with a valid pass (or an explicit free quota).
 * - Limits: per client per hour (own key, free), per pass per day.
 */
import assert from 'node:assert/strict';
import { accessConfig, accessStatus, looksLikeAnthropicKey, mintPass, resolveAccess, verifyPass } from '../../lib/server/interpret-access';

const SECRET = 'test-pass-secret';
const NOW = Date.UTC(2026, 11, 20);
const KEY = 'sk-ant-api03-' + 'a'.repeat(40);
const HOUSE = 'sk-ant-house-' + 'b'.repeat(40);

// ── key format ──
assert.ok(looksLikeAnthropicKey(KEY));
for (const bad of ['', 'sk-123', 'sk-ant-short', `sk-ant-${'x'.repeat(30)} `, `sk-ant-${'x'.repeat(30)}\nX: y`]) assert.ok(!looksLikeAnthropicKey(bad), bad);

// ── passes ──
const cfg = accessConfig({ ANTHROPIC_API_KEY: HOUSE, SHUNSHI_PASS_SECRET: SECRET });
const { code, payload } = mintPass(SECRET, 30, 'order-1', NOW);
assert.match(code, /^SS1\.[\w-]+\.[\w-]+$/);
const ok = verifyPass(code, cfg, NOW);
assert.ok(ok.ok && ok.payload.id === payload.id && ok.payload.note === 'order-1');
assert.equal(payload.exp, NOW / 1000 + 30 * 86_400);
assert.deepEqual(verifyPass(code, cfg, NOW + 31 * 86_400_000), { ok: false, reason: 'expired' });
assert.deepEqual(verifyPass(code, { ...cfg, passSecret: 'other' }, NOW), { ok: false, reason: 'invalid' }, 'wrong secret');
assert.deepEqual(verifyPass(code, { ...cfg, passSecret: '' }, NOW), { ok: false, reason: 'disabled' });
assert.deepEqual(verifyPass(code, { ...cfg, revoked: new Set([payload.id]) }, NOW), { ok: false, reason: 'revoked' });
// tamper with the payload (extend expiry) — signature must fail
const [, body, sig] = code.split('.');
const forged = Buffer.from(JSON.stringify({ ...payload, exp: payload.exp + 365 * 86_400 })).toString('base64url');
assert.equal(verifyPass(`SS1.${forged}.${sig}`, cfg, NOW).ok, false);
assert.equal(verifyPass(`SS1.${body}.${sig.slice(0, -2)}xx`, cfg, NOW).ok, false);
assert.deepEqual(verifyPass('hello', cfg, NOW), { ok: false, reason: 'malformed' });
assert.throws(() => mintPass('', 30));

// ── resolution ──
assert.deepEqual(resolveAccess({ ownKey: KEY, client: 'a' }, cfg, NOW), { ok: true, mode: 'own-key', apiKey: KEY });
assert.deepEqual(resolveAccess({ ownKey: 'sk-nope', pass: code, client: 'a' }, cfg, NOW), { ok: false, status: 400, code: 'badkey' },
  'a malformed own key never falls through to the deployment key');
const viaPass = resolveAccess({ pass: code, client: 'a' }, cfg, NOW);
assert.ok(viaPass.ok && viaPass.mode === 'pass' && viaPass.apiKey === HOUSE);
assert.deepEqual(resolveAccess({ client: 'a' }, cfg, NOW), { ok: false, status: 402, code: 'needs-access' }, 'no free use by default');
assert.deepEqual(resolveAccess({ pass: 'SS1.x.y', client: 'a' }, cfg, NOW), { ok: false, status: 401, code: 'pass-invalid' });
const noHouse = accessConfig({ SHUNSHI_PASS_SECRET: SECRET });
assert.deepEqual(resolveAccess({ pass: code, client: 'a' }, noHouse, NOW), { ok: false, status: 402, code: 'nohouse' });
assert.ok(resolveAccess({ ownKey: KEY, client: 'a' }, accessConfig({}), NOW).ok, 'own key works with nothing configured');
const llmAccess = resolveAccess({ ownLlm: true, pass: 'garbage', client: 'a' }, accessConfig({}), NOW);
assert.ok(llmAccess.ok && llmAccess.mode === 'own-llm' && llmAccess.apiKey === '', 'own LLM endpoint never gets the deployment key');

// limits
const limited = accessConfig({ ANTHROPIC_API_KEY: HOUSE, SHUNSHI_PASS_SECRET: SECRET, SHUNSHI_PASS_DAILY_LIMIT: '2', SHUNSHI_OWN_KEY_HOURLY_LIMIT: '2', SHUNSHI_INTERPRET_FREE_PER_HOUR: '1' });
const p2 = mintPass(SECRET, 2, undefined, NOW).code;
assert.ok(resolveAccess({ pass: p2, client: 'x' }, limited, NOW).ok);
assert.ok(resolveAccess({ pass: p2, client: 'y' }, limited, NOW).ok, 'pass limit is per pass, not per client');
assert.deepEqual(resolveAccess({ pass: p2, client: 'z' }, limited, NOW), { ok: false, status: 429, code: 'pass-limit' });
assert.ok(resolveAccess({ pass: p2, client: 'z' }, limited, NOW + 86_400_001).ok, 'daily window rolls');
assert.ok(resolveAccess({ ownKey: KEY, client: 'k' }, limited, NOW).ok);
assert.ok(resolveAccess({ ownKey: KEY, client: 'k' }, limited, NOW).ok);
assert.deepEqual(resolveAccess({ ownKey: KEY, client: 'k' }, limited, NOW), { ok: false, status: 429, code: 'limit' });
assert.ok(resolveAccess({ ownKey: KEY, client: 'k2' }, limited, NOW).ok);
const free = resolveAccess({ client: 'f' }, limited, NOW);
assert.ok(free.ok && free.mode === 'free' && free.apiKey === HOUSE);
assert.deepEqual(resolveAccess({ client: 'f' }, limited, NOW), { ok: false, status: 429, code: 'free-limit' });

// ── public status never leaks secrets ──
const st = accessStatus(accessConfig({ ANTHROPIC_API_KEY: HOUSE, SHUNSHI_PASS_SECRET: SECRET, SHUNSHI_SUBSCRIBE_URL: 'https://buy.example.com/shunshi' }));
assert.deepEqual(st, { ownKey: true, customLlm: true, subscription: true, free: 0, subscribeUrl: 'https://buy.example.com/shunshi' });
assert.ok(!JSON.stringify(st).includes(HOUSE) && !JSON.stringify(st).includes(SECRET));
assert.equal(accessStatus(accessConfig({ ANTHROPIC_API_KEY: HOUSE, SHUNSHI_PASS_SECRET: SECRET, SHUNSHI_SUBSCRIBE_URL: 'javascript:alert(1)' })).subscribeUrl, null);
assert.deepEqual(accessStatus(accessConfig({})), { ownKey: true, customLlm: true, subscription: false, free: 0, subscribeUrl: null });

console.log('interpret-access: ok');
