import 'server-only';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

/**
 * Who pays for an integrated interpretation (七 合).
 *
 *   1. Own key — the visitor pastes an Anthropic API key, or configures any OpenAI-protocol endpoint
 *      (lib/server/llm-openai.ts). It is sent with that one request
 *      (header `x-shunshi-anthropic-key`), used for that call and dropped: never logged, never
 *      stored server-side.
 *   2. Pass — a subscriber holds a signed pass code (header `x-shunshi-pass`) that unlocks the
 *      deployment's own key (ANTHROPIC_API_KEY). Passes are HMAC-signed with SHUNSHI_PASS_SECRET,
 *      carry an expiry, and are minted with `npm run pass:mint`. Revoke by id with SHUNSHI_PASS_REVOKED.
 *   3. Free — optional: SHUNSHI_INTERPRET_FREE_PER_HOUR > 0 lets anyone use the deployment key a
 *      few times an hour. Default 0: the deployment key is for subscribers only.
 *
 * Limits are best-effort and per instance (in memory), keyed by hashes — never raw IPs or keys.
 */

export type Env = Record<string, string | undefined>;

export interface AccessConfig {
  houseKey: string;
  passSecret: string;
  revoked: Set<string>;
  freePerHour: number;
  passPerDay: number;
  ownKeyPerHour: number;
  subscribeUrl: string | null;
}

export function accessConfig(env: Env = process.env): AccessConfig {
  const url = env.SHUNSHI_SUBSCRIBE_URL?.trim();
  return {
    houseKey: env.ANTHROPIC_API_KEY ?? '',
    passSecret: env.SHUNSHI_PASS_SECRET ?? '',
    revoked: new Set((env.SHUNSHI_PASS_REVOKED ?? '').split(',').map((s) => s.trim()).filter(Boolean)),
    freePerHour: Math.max(0, Number(env.SHUNSHI_INTERPRET_FREE_PER_HOUR) || 0),
    passPerDay: Math.max(1, Number(env.SHUNSHI_PASS_DAILY_LIMIT) || 20),
    ownKeyPerHour: Math.max(1, Number(env.SHUNSHI_OWN_KEY_HOURLY_LIMIT) || 30),
    subscribeUrl: url && /^https:\/\//.test(url) ? url : null,
  };
}

/** What the browser may show: which ways in are open. No secrets. */
export function accessStatus(c: AccessConfig) {
  return {
    ownKey: true,
    customLlm: true,
    subscription: Boolean(c.houseKey && c.passSecret),
    free: c.houseKey ? c.freePerHour : 0,
    subscribeUrl: c.houseKey && c.passSecret ? c.subscribeUrl : null,
  };
}

// ── own key ──
const KEY_RE = /^sk-ant-[A-Za-z0-9_-]{20,250}$/;
export const looksLikeAnthropicKey = (k: string) => KEY_RE.test(k);

// ── passes ──
export interface PassPayload { id: string; exp: number; note?: string }
const PREFIX = 'SS1';
const sign = (secret: string, body: string) => createHmac('sha256', secret).update(`pass:${body}`).digest('base64url');

/** Mint a pass valid for `days`. `note` is for the issuer (e.g. an order number) — keep personal data out. */
export function mintPass(secret: string, days: number, note?: string, now = Date.now()): { code: string; payload: PassPayload } {
  if (!secret) throw new Error('SHUNSHI_PASS_SECRET is not set');
  if (!(days > 0)) throw new Error('days must be positive');
  const payload: PassPayload = { id: randomBytes(6).toString('base64url'), exp: Math.floor(now / 1000 + days * 86_400), ...(note ? { note: note.slice(0, 40) } : {}) };
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return { code: `${PREFIX}.${body}.${sign(secret, body)}`, payload };
}

export type PassCheck = { ok: true; payload: PassPayload } | { ok: false; reason: 'malformed' | 'invalid' | 'expired' | 'revoked' | 'disabled' };

export function verifyPass(code: string, c: Pick<AccessConfig, 'passSecret' | 'revoked'>, now = Date.now()): PassCheck {
  if (!c.passSecret) return { ok: false, reason: 'disabled' };
  const parts = code.trim().split('.');
  if (parts.length !== 3 || parts[0] !== PREFIX || code.length > 400) return { ok: false, reason: 'malformed' };
  const [, body, sig] = parts;
  const want = Buffer.from(sign(c.passSecret, body));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return { ok: false, reason: 'invalid' };
  let payload: PassPayload;
  try { payload = JSON.parse(Buffer.from(body, 'base64url').toString()); } catch { return { ok: false, reason: 'malformed' }; }
  if (typeof payload.id !== 'string' || typeof payload.exp !== 'number') return { ok: false, reason: 'malformed' };
  if (c.revoked.has(payload.id)) return { ok: false, reason: 'revoked' };
  if (payload.exp * 1000 <= now) return { ok: false, reason: 'expired' };
  return { ok: true, payload };
}

// ── limits ──
const windows = new Map<string, number[]>();
function take(bucket: string, limit: number, windowMs: number, now: number): boolean {
  const recent = (windows.get(bucket) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) { windows.set(bucket, recent); return false; }
  recent.push(now); windows.set(bucket, recent);
  if (windows.size > 10_000) for (const [k, v] of windows) if (!v.some((t) => now - t < 86_400_000)) windows.delete(k);
  return true;
}
const h = (s: string) => createHash('sha256').update(s).digest('base64url').slice(0, 22);

export type Access =
  | { ok: true; mode: 'own-key' | 'own-llm' | 'pass' | 'free'; apiKey: string; passExpires?: number }
  | { ok: false; status: 400 | 401 | 402 | 429; code: string };

/**
 * Decide how to pay for this request. `ownKey` and `pass` are the raw header values (may be empty).
 * `client` is an opaque client identifier (it is hashed here).
 */
export function resolveAccess(
  { ownKey, ownLlm, pass, client }: { ownKey?: string | null; ownLlm?: boolean; pass?: string | null; client: string },
  c: AccessConfig = accessConfig(),
  now = Date.now(),
): Access {
  if (ownLlm) {
    if (!take(`own:${h(client)}`, c.ownKeyPerHour, 3_600_000, now)) return { ok: false, status: 429, code: 'limit' };
    return { ok: true, mode: 'own-llm', apiKey: '' };
  }
  const key = ownKey?.trim();
  if (key) {
    if (!looksLikeAnthropicKey(key)) return { ok: false, status: 400, code: 'badkey' };
    if (!take(`own:${h(client)}`, c.ownKeyPerHour, 3_600_000, now)) return { ok: false, status: 429, code: 'limit' };
    return { ok: true, mode: 'own-key', apiKey: key };
  }
  const p = pass?.trim();
  if (p) {
    if (!c.houseKey) return { ok: false, status: 402, code: 'nohouse' };
    const v = verifyPass(p, c, now);
    if (!v.ok) return { ok: false, status: 401, code: `pass-${v.reason}` };
    if (!take(`pass:${v.payload.id}`, c.passPerDay, 86_400_000, now)) return { ok: false, status: 429, code: 'pass-limit' };
    return { ok: true, mode: 'pass', apiKey: c.houseKey, passExpires: v.payload.exp };
  }
  if (c.houseKey && c.freePerHour > 0) {
    if (!take(`free:${h(client)}`, c.freePerHour, 3_600_000, now)) return { ok: false, status: 429, code: 'free-limit' };
    return { ok: true, mode: 'free', apiKey: c.houseKey };
  }
  return { ok: false, status: 402, code: 'needs-access' };
}
