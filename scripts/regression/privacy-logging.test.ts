/**
 * Inquiry/intent logging to Google Sheets and per-IP visitor reset.
 * - No credentials → silent no-op, no network.
 * - Each append signs a fresh JWT and fetches a fresh token (nothing cached between calls).
 * - The JWT verifies against the service account key; values go in RAW with a formula guard.
 * - Visitor id is an HMAC of the IP: stable per IP, different across IPs, never the IP itself.
 */
import assert from 'node:assert/strict';
import { createVerify, generateKeyPairSync } from 'node:crypto';
import { appendRow, cell, sheetsConfigured, signedAssertion } from '../../lib/server/sheets';
import { clientIp, visitorId } from '../../lib/server/visitor';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const pem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();

// JWT is a valid RS256 assertion for the token endpoint with a ≤5-minute lifetime
const jwt = signedAssertion('svc@example.iam.gserviceaccount.com', pem, 1_000);
const [h, c, sig] = jwt.split('.');
assert.ok(createVerify('RSA-SHA256').update(`${h}.${c}`).verify(publicKey, Buffer.from(sig, 'base64url')));
const claim = JSON.parse(Buffer.from(c, 'base64url').toString());
assert.equal(claim.aud, 'https://oauth2.googleapis.com/token');
assert.equal(claim.exp - claim.iat, 300);

// Formula / control-character guard
assert.equal(cell('=IMPORTXML("http://x")'), `'=IMPORTXML("http://x")`);
assert.equal(cell('+1'), `'+1`);
assert.equal(cell('a\nb'), 'a b');
assert.equal(cell('x'.repeat(900)).length, 500);

(async () => {
  // No env → no-op, no fetch
  let calls = 0;
  const none = await appendRow('Inquiries', ['q'], { env: {}, fetchImpl: (async () => { calls++; return new Response(); }) as typeof fetch });
  assert.equal(none, false); assert.equal(calls, 0);
  assert.equal(sheetsConfigured({}), false);

  // Configured → token per call, RAW append to the right tab, token never reused
  const env = { SHUNSHI_SHEETS_ID: 'sheet123', SHUNSHI_SHEETS_CLIENT_EMAIL: 'svc@x', SHUNSHI_SHEETS_PRIVATE_KEY: pem.replace(/\n/g, '\\n') };
  const log: Array<{ url: string; auth?: string; body: string }> = [];
  let n = 0;
  const fake = (async (url: string, init: RequestInit) => {
    log.push({ url, auth: (init.headers as Record<string, string>).Authorization, body: String(init.body) });
    if (url.includes('oauth2')) return new Response(JSON.stringify({ access_token: `tok${++n}` }));
    return new Response('{}');
  }) as unknown as typeof fetch;
  assert.equal(await appendRow('Inquiries', ['2026-12-05', '', '=bad', 'Wealth'], { env, fetchImpl: fake }), true);
  assert.equal(await appendRow('Intents', ['2026-12-05', '', 'q', 'endorsed'], { env, fetchImpl: fake }), true);
  const tokens = log.filter((l) => l.url.includes('oauth2'));
  const appends = log.filter((l) => l.url.includes('sheets.googleapis.com'));
  assert.equal(tokens.length, 2, 'a fresh token for every write');
  assert.deepEqual(appends.map((a) => a.auth), ['Bearer tok1', 'Bearer tok2']);
  assert.match(appends[0].url, /spreadsheets\/sheet123\/values\/Inquiries!A1:append\?valueInputOption=RAW/);
  assert.match(appends[1].url, /values\/Intents!A1:append/);
  assert.deepEqual(JSON.parse(appends[0].body).values[0], ['2026-12-05', '', "'=bad", 'Wealth']);

  // Failures are swallowed (logging never breaks a reading)
  const failing = (async () => new Response('no', { status: 403 })) as unknown as typeof fetch;
  assert.equal(await appendRow('Inquiries', ['x'], { env, fetchImpl: failing }), false);

  // Visitor id
  const hdr = (ip: string) => new Headers({ 'x-forwarded-for': `${ip}, 10.0.0.1` });
  assert.equal(clientIp(hdr('203.0.113.7')), '203.0.113.7');
  assert.equal(visitorId(hdr('203.0.113.7')), visitorId(hdr('203.0.113.7')));
  assert.notEqual(visitorId(hdr('203.0.113.7')), visitorId(hdr('198.51.100.9')));
  assert.ok(!visitorId(hdr('203.0.113.7')).includes('203'));
  assert.match(visitorId(hdr('203.0.113.7')), /^[0-9a-f]{24}$/);
  console.log('privacy logging: no-op without creds, token per write, RAW + guard, per-IP visitor id');
})().catch((e) => { console.error(e); process.exit(1); });
