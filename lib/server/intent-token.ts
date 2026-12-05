import 'server-only';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Guards POST /api/intent against forged or flooded writes.
 * - /api/divination issues `intentToken` = issuedAt.HMAC(key, issuedAt|question); /api/intent only
 *   logs a question that a real reading was produced for, within TOKEN_TTL_MS.
 * - Each token is accepted once per instance, and each client is limited to RATE_LIMIT writes
 *   per hour (best-effort, in memory).
 * The key is SHUNSHI_VISITOR_SECRET, else derived from the Sheets private key — both shared by every
 * worker, so tokens verify across instances. With neither, logging is off and nothing is accepted.
 */
export const TOKEN_TTL_MS = 6 * 60 * 60 * 1000;
export const RATE_LIMIT = 20;

export function tokenKey(env: Record<string, string | undefined> = process.env): string {
  if (env.SHUNSHI_VISITOR_SECRET) return env.SHUNSHI_VISITOR_SECRET;
  if (env.SHUNSHI_SHEETS_PRIVATE_KEY) return createHash('sha256').update(`intent:${env.SHUNSHI_SHEETS_PRIVATE_KEY}`).digest('hex');
  return '';
}

const mac = (key: string, issuedAt: number, question: string) =>
  createHmac('sha256', key).update(`${issuedAt}|${question}`).digest('base64url');

export function issueIntentToken(question: string, key = tokenKey(), now = Date.now()): string | null {
  return key ? `${now}.${mac(key, now, question)}` : null;
}

const used = new Map<string, number>();
const hits = new Map<string, number[]>();

export type IntentCheck = 'ok' | 'invalid' | 'expired' | 'replayed' | 'rate-limited';

export function checkIntent(token: unknown, question: string, client: string, key = tokenKey(), now = Date.now()): IntentCheck {
  if (!key || typeof token !== 'string') return 'invalid';
  const [ts, sig] = token.split('.');
  const issuedAt = Number(ts);
  if (!Number.isFinite(issuedAt) || !sig) return 'invalid';
  const want = Buffer.from(mac(key, issuedAt, question));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return 'invalid';
  if (now - issuedAt > TOKEN_TTL_MS || issuedAt - now > 60_000) return 'expired';
  for (const [t, at] of used) if (now - at > TOKEN_TTL_MS) used.delete(t);
  if (used.has(token)) return 'replayed';
  const recent = (hits.get(client) ?? []).filter((t) => now - t < 3_600_000);
  if (recent.length >= RATE_LIMIT) { hits.set(client, recent); return 'rate-limited'; }
  recent.push(now); hits.set(client, recent);
  used.set(token, now);
  return 'ok';
}
