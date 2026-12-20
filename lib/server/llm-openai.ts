import 'server-only';
import dns from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import type { LookupFunction } from 'node:net';

/**
 * Bring-your-own LLM over the OpenAI API protocols: Chat Completions (`/chat/completions`, spoken by
 * OpenAI, Azure OpenAI v1, DeepSeek, Qwen/DashScope, Kimi, Groq, OpenRouter, Mistral, Gemini's
 * OpenAI endpoint, xAI, Together, vLLM, LM Studio…) and Responses (`/responses`).
 *
 * The base URL comes from the visitor, so the server must not become a proxy into private networks:
 * HTTPS only, no credentials in the URL, no redirects followed, and every address the hostname resolves
 * to is checked at connect time (the check runs inside the socket's DNS lookup, so a rebinding answer
 * is caught too). `SHUNSHI_LLM_ALLOW_PRIVATE=1` lifts this for local development only.
 *
 * The visitor's key is sent to their endpoint for this call and nowhere else; it is never logged.
 */

export type OpenAiProtocol = 'chat' | 'responses';
export type OpenAiAuth = 'bearer' | 'api-key' | 'none';

export interface OpenAiConfig {
  endpoint: URL;
  model: string;
  protocol: OpenAiProtocol;
  auth: OpenAiAuth;
  key: string;
}

export class LlmError extends Error {
  constructor(public code: 'badkey' | 'endpoint' | 'busy' | 'blocked' | 'failed' | 'rejected', message?: string) { super(message ?? code); }
}

// ── addresses ──
function v4ToInt(ip: string) { return ip.split('.').reduce((a, o) => (a << 8) + Number(o), 0) >>> 0; }
const V4_BLOCKED: Array<[string, number]> = [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12],
  ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15],
  ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
];
function v4Public(ip: string): boolean {
  const n = v4ToInt(ip);
  return !V4_BLOCKED.some(([base, bits]) => (n >>> (32 - bits)) === (v4ToInt(base) >>> (32 - bits)));
}
function expandV6(ip: string): number[] | null {
  let s = ip.toLowerCase().split('%')[0];
  const v4 = /(\d+\.\d+\.\d+\.\d+)$/.exec(s);
  if (v4) {
    if (net.isIP(v4[1]) !== 4) return null;
    const n = v4ToInt(v4[1]);
    s = s.slice(0, -v4[1].length) + `${(n >>> 16).toString(16)}:${(n & 0xffff).toString(16)}`;
  }
  const halves = s.split('::');
  if (halves.length > 2) return null;
  const parse = (p: string) => (p ? p.split(':').map((x) => (/^[0-9a-f]{1,4}$/.test(x) ? parseInt(x, 16) : NaN)) : []);
  const a = parse(halves[0]), b = halves.length === 2 ? parse(halves[1]) : [];
  const fill = 8 - a.length - b.length;
  if ((halves.length === 1 && fill !== 0) || fill < 0) return null;
  const out = [...a, ...Array(fill).fill(0), ...b];
  return out.every((x) => Number.isInteger(x)) ? out : null;
}
export function isPublicAddress(ip: string): boolean {
  const kind = net.isIP(ip);
  if (kind === 4) return v4Public(ip);
  if (kind !== 6) return false;
  const w = expandV6(ip);
  if (!w) return false;
  if (w.every((x) => x === 0)) return false;                                   // ::
  if (w.slice(0, 7).every((x) => x === 0) && w[7] === 1) return false;         // ::1
  if ((w[0] & 0xfe00) === 0xfc00) return false;                                // fc00::/7 unique local
  if ((w[0] & 0xffc0) === 0xfe80) return false;                                // fe80::/10 link local
  if ((w[0] & 0xff00) === 0xff00) return false;                                // multicast
  if (w[0] === 0x2001 && w[1] === 0x0db8) return false;                        // documentation
  const embedded = (hi: number, lo: number) => `${hi >>> 8}.${hi & 255}.${lo >>> 8}.${lo & 255}`;
  if (w.slice(0, 5).every((x) => x === 0) && (w[5] === 0xffff || w[5] === 0)) return v4Public(embedded(w[6], w[7])); // v4-mapped / compatible
  if (w[0] === 0x64 && w[1] === 0xff9b) return v4Public(embedded(w[6], w[7])); // NAT64
  if (w[0] === 0x2002) return v4Public(embedded(w[1], w[2]));                  // 6to4
  return true;
}

const BLOCKED_HOSTS = /(^|\.)(localhost|local|internal|intranet|lan|home|corp|localdomain)$/i;

export const guardedLookup: LookupFunction = (hostname, options, callback) => {
  dns.lookup(hostname, { ...options, all: true }, (err, addrs) => {
    if (err) return (callback as (e: NodeJS.ErrnoException | null) => void)(err);
    const list = addrs as dns.LookupAddress[];
    if (!list.length || list.some((a) => !isPublicAddress(a.address))) {
      const e = Object.assign(new Error(`blocked address for ${hostname}`), { code: 'EBLOCKED' });
      return (callback as (e: NodeJS.ErrnoException | null) => void)(e);
    }
    if (options.all) (callback as (e: null, a: dns.LookupAddress[]) => void)(null, list);
    else (callback as (e: null, a: string, f: number) => void)(null, list[0].address, list[0].family);
  });
};

// ── config from request headers ──
const MODEL_RE = /^[\w.:/@+-]{1,160}$/;
const KEY_RE = /^[\x21-\x7e]{1,600}$/;

/**
 * Read the visitor's endpoint from `x-shunshi-llm-*` headers. Returns null when none was sent,
 * or a code when it is unusable.
 */
export function parseOpenAiConfig(h: Headers, allowPrivate = process.env.SHUNSHI_LLM_ALLOW_PRIVATE === '1'): OpenAiConfig | { error: string } | null {
  const base = h.get('x-shunshi-llm-base')?.trim();
  if (!base) return null;
  const model = h.get('x-shunshi-llm-model')?.trim() ?? '';
  const protocol = (h.get('x-shunshi-llm-protocol') ?? 'chat') as OpenAiProtocol;
  const auth = (h.get('x-shunshi-llm-auth') ?? 'bearer') as OpenAiAuth;
  const key = h.get('x-shunshi-llm-key')?.trim() ?? '';
  if (!MODEL_RE.test(model)) return { error: 'llm-model' };
  if (protocol !== 'chat' && protocol !== 'responses') return { error: 'llm-protocol' };
  if (auth !== 'bearer' && auth !== 'api-key' && auth !== 'none') return { error: 'llm-protocol' };
  if (auth !== 'none' && !KEY_RE.test(key)) return { error: 'llm-key' };
  let url: URL;
  try { url = new URL(base); } catch { return { error: 'llm-url' }; }
  if (base.length > 400 || url.username || url.password || url.hash) return { error: 'llm-url' };
  if (url.protocol !== 'https:' && !(allowPrivate && url.protocol === 'http:')) return { error: 'llm-url' };
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (!allowPrivate && (BLOCKED_HOSTS.test(host) || (net.isIP(host) && !isPublicAddress(host)) || !host.includes('.') && !net.isIP(host))) {
    return { error: 'llm-blocked' };
  }
  const endpoint = new URL(url.toString());
  const path = endpoint.pathname.replace(/\/+$/, '');
  const suffix = protocol === 'chat' ? '/chat/completions' : '/responses';
  endpoint.pathname = path.endsWith(suffix) ? path : path + suffix;
  return { endpoint, model, protocol, auth: auth === 'none' ? 'none' : auth, key: auth === 'none' ? '' : key };
}

export function requestBody(c: OpenAiConfig, system: string, user: string) {
  return c.protocol === 'chat'
    ? { model: c.model, stream: true, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }
    : { model: c.model, stream: true, instructions: system, input: user };
}

export type StreamEnd = 'end' | 'truncated' | 'refusal';

/** Interpret one parsed SSE/JSON event. Returns text to emit and/or a terminal state. */
export function readEvent(protocol: OpenAiProtocol, data: unknown): { text?: string; end?: StreamEnd; error?: boolean } {
  if (!data || typeof data !== 'object') return {};
  const d = data as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  if (d.error) return { error: true };
  if (protocol === 'chat') {
    const c = d.choices?.[0];
    const text = typeof c?.delta?.content === 'string' ? c.delta.content : typeof c?.message?.content === 'string' ? c.message.content : undefined;
    const end = c?.finish_reason === 'length' ? 'truncated' : c?.finish_reason === 'content_filter' ? 'refusal' : undefined;
    return { text, end };
  }
  switch (d.type) {
    case 'response.output_text.delta': return { text: typeof d.delta === 'string' ? d.delta : undefined };
    case 'response.incomplete': return { end: 'truncated' };
    case 'response.refusal.delta': return { end: 'refusal' };
    case 'response.failed': case 'error': return { error: true };
    default:
      // A non-streaming JSON body (server ignored stream: true).
      if (typeof d.output_text === 'string') return { text: d.output_text };
      if (Array.isArray(d.output)) {
        const t = d.output.flatMap((o: any) => o?.content ?? []).filter((c: any) => c?.type === 'output_text').map((c: any) => c.text).join(''); // eslint-disable-line @typescript-eslint/no-explicit-any
        return t ? { text: t } : {};
      }
      return {};
  }
}

const statusCode = (s: number): LlmError['code'] =>
  s === 401 || s === 403 ? 'badkey' : s === 404 ? 'endpoint' : s === 429 ? 'busy' : s >= 400 && s < 500 ? 'rejected' : 'failed';

/** Stream an interpretation from the visitor's endpoint, calling `onText` per delta. */
export function streamOpenAi(
  c: OpenAiConfig, system: string, user: string, onText: (t: string) => void,
  { signal, allowPrivate = process.env.SHUNSHI_LLM_ALLOW_PRIVATE === '1', idleMs = 120_000 }: { signal?: AbortSignal; allowPrivate?: boolean; idleMs?: number } = {},
): Promise<StreamEnd> {
  const body = JSON.stringify(requestBody(c, system, user));
  const headers: Record<string, string> = {
    'Content-Type': 'application/json', Accept: 'text/event-stream, application/json', 'User-Agent': 'Shunshi/interpret',
    'Content-Length': String(Buffer.byteLength(body)),
  };
  if (c.auth === 'bearer') headers.Authorization = `Bearer ${c.key}`;
  if (c.auth === 'api-key') headers['api-key'] = c.key;
  const lib = c.endpoint.protocol === 'http:' ? http : https;

  return new Promise<StreamEnd>((resolve, reject) => {
    let settled = false;
    const done = (fn: () => void) => { if (!settled) { settled = true; fn(); } };
    const req = lib.request(c.endpoint, { method: 'POST', headers, signal, ...(allowPrivate ? {} : { lookup: guardedLookup }) }, (res) => {
      const status = res.statusCode ?? 0;
      if (status < 200 || status >= 300) {
        res.resume();
        return done(() => reject(new LlmError(statusCode(status), `HTTP ${status}`)));
      }
      res.setEncoding('utf8');
      const json = /application\/json/i.test(String(res.headers['content-type']));
      let buf = '', total = 0, end: StreamEnd = 'end';
      const handle = (payload: string) => {
        if (!payload || payload === '[DONE]') return;
        let parsed: unknown;
        try { parsed = JSON.parse(payload); } catch { return; }
        const ev = readEvent(c.protocol, parsed);
        if (ev.error) throw new LlmError('failed', 'provider error event');
        if (ev.text) { total += ev.text.length; if (total > 200_000) throw new LlmError('failed', 'response too long'); onText(ev.text); }
        if (ev.end) end = ev.end;
      };
      res.on('data', (chunk: string) => {
        buf += chunk;
        if (json) return;
        let i: number;
        try {
          while ((i = buf.indexOf('\n')) >= 0) {
            const line = buf.slice(0, i).replace(/\r$/, '');
            buf = buf.slice(i + 1);
            if (line.startsWith('data:')) handle(line.slice(5).trim());
          }
        } catch (e) { req.destroy(); done(() => reject(e)); }
      });
      res.on('end', () => {
        try {
          if (json) handle(buf.trim());
          else if (buf.startsWith('data:')) handle(buf.slice(5).trim());
          done(() => resolve(end));
        } catch (e) { done(() => reject(e)); }
      });
      res.on('error', (e) => done(() => reject(e)));
    });
    req.setTimeout(idleMs, () => req.destroy(new LlmError('failed', 'timeout')));
    req.on('error', (e: NodeJS.ErrnoException) => done(() => reject(
      e instanceof LlmError ? e
        : e.code === 'EBLOCKED' ? new LlmError('blocked')
        : e.name === 'AbortError' ? Object.assign(new Error('aborted'), { name: 'AbortError' })
        : e.code === 'ENOTFOUND' || e.code === 'ECONNREFUSED' || e.code === 'CERT_HAS_EXPIRED' || e.code?.startsWith('ERR_TLS') ? new LlmError('endpoint', e.code)
        : new LlmError('failed', e.code),
    )));
    req.end(body);
  });
}
