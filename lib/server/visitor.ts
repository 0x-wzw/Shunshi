import 'server-only';
import { createHmac } from 'node:crypto';

/**
 * Opaque visitor id = HMAC(SHUNSHI_VISITOR_SECRET, client IP). The raw IP is never returned,
 * logged or stored. Without the secret there is no id: per-IP reset and visitor columns are off,
 * rather than using a per-process random key that would differ between workers and wipe state
 * on every page load that lands on another instance.
 */
const secret = process.env.SHUNSHI_VISITOR_SECRET || '';
export const visitorSecretConfigured = secret.length > 0;

export function clientIp(headers: Headers): string {
  const fwd = headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  return headers.get('x-real-ip')?.trim() || headers.get('cf-connecting-ip')?.trim() || 'unknown';
}

export function visitorId(headers: Headers, key: string = secret): string | null {
  if (!key) return null;
  return createHmac('sha256', key).update(clientIp(headers)).digest('hex').slice(0, 24);
}
