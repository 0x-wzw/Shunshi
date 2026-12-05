import 'server-only';
import { createHmac, randomBytes } from 'node:crypto';

/**
 * Opaque visitor id = HMAC(secret, client IP). The raw IP is never returned, logged or stored.
 * Without SHUNSHI_VISITOR_SECRET a per-process random secret is used: ids then change on every
 * restart (browsers wipe their local Shunshi state once), and no id is written to Google Sheets.
 */
const configured = process.env.SHUNSHI_VISITOR_SECRET;
const secret = configured || randomBytes(32).toString('hex');
export const visitorSecretConfigured = Boolean(configured);

export function clientIp(headers: Headers): string {
  const fwd = headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  return headers.get('x-real-ip')?.trim() || headers.get('cf-connecting-ip')?.trim() || 'unknown';
}

export function visitorId(headers: Headers): string {
  return createHmac('sha256', secret).update(clientIp(headers)).digest('hex').slice(0, 24);
}
