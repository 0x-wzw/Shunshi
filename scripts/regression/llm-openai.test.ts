/**
 * Bring-your-own LLM over the OpenAI protocols (Chat Completions + Responses):
 * SSRF guard (address classes, hostnames, connect-time lookup), header parsing, endpoint building,
 * event parsing, and real streaming against a local mock for both protocols and error statuses.
 */
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { guardedLookup, isPublicAddress, LlmError, parseOpenAiConfig, readEvent, requestBody, streamOpenAi } from '../../lib/server/llm-openai';

// ── addresses ──
for (const ip of ['8.8.8.8', '1.1.1.1', '104.18.0.1', '2606:4700::1111', '2001:4860:4860::8888']) assert.ok(isPublicAddress(ip), ip);
for (const ip of [
  '127.0.0.1', '10.1.2.3', '172.16.0.1', '172.31.255.255', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0',
  '224.0.0.1', '255.255.255.255', '::', '::1', 'fd00::1', 'fe80::1', '::ffff:127.0.0.1', '::ffff:10.0.0.1',
  '64:ff9b::a9fe:a9fe', '2002:a9fe:a9fe::1', 'ff02::1', 'not-an-ip',
]) assert.ok(!isPublicAddress(ip), ip);
assert.ok(isPublicAddress('172.32.0.1') && isPublicAddress('::ffff:8.8.8.8'));

// ── header parsing ──
const H = (o: Record<string, string>) => new Headers(o);
const base = { 'x-shunshi-llm-base': 'https://api.deepseek.com/v1', 'x-shunshi-llm-model': 'deepseek-chat', 'x-shunshi-llm-key': 'sk-abc123' };
assert.equal(parseOpenAiConfig(H({}), false), null, 'no headers → not this path');
const c1 = parseOpenAiConfig(H(base), false);
assert.ok(c1 && !('error' in c1));
assert.equal(c1.endpoint.toString(), 'https://api.deepseek.com/v1/chat/completions');
assert.equal(c1.auth, 'bearer');
const az = parseOpenAiConfig(H({ ...base, 'x-shunshi-llm-base': 'https://r.openai.azure.com/openai/v1/?api-version=preview', 'x-shunshi-llm-auth': 'api-key', 'x-shunshi-llm-protocol': 'responses' }), false);
assert.ok(az && !('error' in az));
assert.equal(az.endpoint.toString(), 'https://r.openai.azure.com/openai/v1/responses?api-version=preview', 'path appended, query kept');
const already = parseOpenAiConfig(H({ ...base, 'x-shunshi-llm-base': 'https://x.example.com/v1/chat/completions' }), false);
assert.ok(already && !('error' in already) && already.endpoint.pathname === '/v1/chat/completions', 'no double suffix');
const none = parseOpenAiConfig(H({ 'x-shunshi-llm-base': 'https://llm.example.com/v1', 'x-shunshi-llm-model': 'm', 'x-shunshi-llm-auth': 'none' }), false);
assert.ok(none && !('error' in none) && none.key === '', 'auth none needs no key');
const err = (o: Record<string, string>) => { const r = parseOpenAiConfig(H({ ...base, ...o }), false); return r && 'error' in r ? r.error : 'ok'; };
assert.equal(err({ 'x-shunshi-llm-base': 'http://api.deepseek.com/v1' }), 'llm-url', 'https only');
assert.equal(err({ 'x-shunshi-llm-base': 'https://user:pw@api.deepseek.com/v1' }), 'llm-url', 'no credentials in URL');
assert.equal(err({ 'x-shunshi-llm-base': 'file:///etc/passwd' }), 'llm-url');
assert.equal(err({ 'x-shunshi-llm-base': 'not a url' }), 'llm-url');
for (const b of ['https://localhost/v1', 'https://127.0.0.1/v1', 'https://169.254.169.254/latest', 'https://[::1]/v1', 'https://10.0.0.5/v1',
  'https://metadata.google.internal/v1', 'https://printer.local/v1', 'https://intranet/v1', 'https://[::ffff:7f00:1]/v1']) {
  assert.equal(err({ 'x-shunshi-llm-base': b }), 'llm-blocked', b);
}
assert.equal(err({ 'x-shunshi-llm-model': '' }), 'llm-model');
assert.equal(err({ 'x-shunshi-llm-model': 'a b' }), 'llm-model');
assert.equal(err({ 'x-shunshi-llm-key': '' }), 'llm-key');
assert.equal(err({ 'x-shunshi-llm-protocol': 'grpc' }), 'llm-protocol');
assert.equal(err({ 'x-shunshi-llm-auth': 'cookie' }), 'llm-protocol');
const dev = parseOpenAiConfig(H({ ...base, 'x-shunshi-llm-base': 'http://127.0.0.1:9/v1' }), true);
assert.ok(dev && !('error' in dev), 'SHUNSHI_LLM_ALLOW_PRIVATE lifts the guard for local development');

// ── bodies & events ──
assert.deepEqual(requestBody({ ...c1, protocol: 'chat' }, 'S', 'U'), { model: 'deepseek-chat', stream: true, messages: [{ role: 'system', content: 'S' }, { role: 'user', content: 'U' }] });
assert.deepEqual(requestBody({ ...c1, protocol: 'responses' }, 'S', 'U'), { model: 'deepseek-chat', stream: true, instructions: 'S', input: 'U' });
assert.deepEqual(readEvent('chat', { choices: [{ delta: { content: 'hi' } }] }), { text: 'hi', end: undefined });
assert.deepEqual(readEvent('chat', { choices: [{ delta: { reasoning_content: 'thinking' } }] }), { text: undefined, end: undefined }, 'reasoning is not shown');
assert.equal(readEvent('chat', { choices: [{ delta: {}, finish_reason: 'length' }] }).end, 'truncated');
assert.equal(readEvent('chat', { choices: [{ delta: {}, finish_reason: 'content_filter' }] }).end, 'refusal');
assert.equal(readEvent('chat', { choices: [{ message: { content: 'whole' } }] }).text, 'whole', 'non-streaming JSON');
assert.equal(readEvent('responses', { type: 'response.output_text.delta', delta: 'x' }).text, 'x');
assert.equal(readEvent('responses', { type: 'response.incomplete' }).end, 'truncated');
assert.equal(readEvent('responses', { type: 'response.failed' }).error, true);
assert.equal(readEvent('responses', { output: [{ content: [{ type: 'output_text', text: 'a' }, { type: 'output_text', text: 'b' }] }] }).text, 'ab');

(async () => {
  // connect-time lookup refuses loopback
  await new Promise<void>((resolve) => guardedLookup('localhost', {}, (e) => { assert.equal((e as NodeJS.ErrnoException)?.code, 'EBLOCKED'); resolve(); }));

  // ── streaming against a local mock ──
  let last: { url?: string; headers: http.IncomingHttpHeaders; body: any } = { headers: {}, body: null }; // eslint-disable-line @typescript-eslint/no-explicit-any
  const server = http.createServer((req, res) => {
    let b = ''; req.on('data', (c) => (b += c)); req.on('end', () => {
      last = { url: req.url, headers: req.headers, body: JSON.parse(b) };
      const status = Number(req.headers['x-test-status'] ?? 200);
      if (status !== 200) { res.writeHead(status); return res.end('{"error":{"message":"nope"}}'); }
      if (req.url?.includes('/json')) { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ choices: [{ message: { content: 'plain json' } }] })); }
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      const send = (o: unknown) => res.write(`data: ${JSON.stringify(o)}\r\n\r\n`);
      if (req.url?.endsWith('/responses')) {
        send({ type: 'response.created' }); send({ type: 'response.output_text.delta', delta: '## 问' }); send({ type: 'response.output_text.delta', delta: ' · ok' }); send({ type: 'response.completed' });
      } else {
        send({ choices: [{ delta: { role: 'assistant' } }] }); send({ choices: [{ delta: { content: '## 问' } }] });
        res.write(': keep-alive comment\n\n');
        send({ choices: [{ delta: { content: ' · ok' }, finish_reason: req.url?.includes('/long') ? 'length' : null }] }); res.write('data: [DONE]\n\n');
      }
      res.end();
    });
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const port = (server.address() as AddressInfo).port;
  const cfg = (path: string, o: Record<string, string> = {}) => {
    const r = parseOpenAiConfig(H({ ...base, 'x-shunshi-llm-base': `http://127.0.0.1:${port}${path}`, ...o }), true);
    assert.ok(r && !('error' in r)); return r;
  };
  const run = async (c: ReturnType<typeof cfg>) => {
    let out = '';
    const end = await streamOpenAi(c, 'SYS', 'USER', (t) => (out += t), { allowPrivate: true });
    return { out, end };
  };

  const chat = await run(cfg('/v1'));
  assert.deepEqual(chat, { out: '## 问 · ok', end: 'end' });
  assert.equal(last.url, '/v1/chat/completions');
  assert.equal(last.headers.authorization, 'Bearer sk-abc123');
  assert.equal(last.body.messages[0].content, 'SYS');

  const resp = await run(cfg('/v1', { 'x-shunshi-llm-protocol': 'responses', 'x-shunshi-llm-auth': 'api-key' }));
  assert.deepEqual(resp, { out: '## 问 · ok', end: 'end' });
  assert.equal(last.url, '/v1/responses');
  assert.equal(last.headers['api-key'], 'sk-abc123');
  assert.equal(last.headers.authorization, undefined, 'api-key auth sends no bearer');
  assert.equal(last.body.instructions, 'SYS');

  assert.deepEqual(await run(cfg('/long/v1')), { out: '## 问 · ok', end: 'truncated' });
  assert.deepEqual(await run(cfg('/json/v1')), { out: 'plain json', end: 'end' });

  // error statuses → codes: the mock answers with the status named in x-test-status
  for (const [status, code] of [[401, 'badkey'], [403, 'badkey'], [404, 'endpoint'], [429, 'busy'], [400, 'rejected'], [500, 'failed']] as const) {
    const c = cfg('/v1');
    const orig = http.request;
    (http as any).request = (url: URL, opts: any, cb: any) => orig(url, { ...opts, headers: { ...opts.headers, 'x-test-status': String(status) } }, cb); // eslint-disable-line @typescript-eslint/no-explicit-any
    try {
      await assert.rejects(streamOpenAi(c, 'S', 'U', () => {}, { allowPrivate: true }), (e: unknown) => e instanceof LlmError && e.code === code, `${status} → ${code}`);
    } finally { (http as any).request = orig; } // eslint-disable-line @typescript-eslint/no-explicit-any
  }

  // the guard is applied when private access is not allowed (connect-time lookup)
  const guarded = cfg('/v1');
  const named = { ...guarded, endpoint: new URL(`http://localhost:${port}/v1/chat/completions`) };
  await assert.rejects(streamOpenAi(named, 'S', 'U', () => {}, { allowPrivate: false }), (e: unknown) => e instanceof LlmError && e.code === 'blocked');

  // unreachable endpoint
  await assert.rejects(streamOpenAi({ ...guarded, endpoint: new URL('http://127.0.0.1:9/v1/chat/completions') }, 'S', 'U', () => {}, { allowPrivate: true }),
    (e: unknown) => e instanceof LlmError && e.code === 'endpoint');

  server.close();
  console.log('llm-openai: ok');
})().catch((e) => { console.error(e); process.exit(1); });
