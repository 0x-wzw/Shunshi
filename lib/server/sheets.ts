import 'server-only';
import { createSign } from 'node:crypto';

/**
 * Append-only logging of inquiries and intents to a dedicated Google Sheet — a separate store
 * from anything else the app uses, holding questions and outcomes only (never birth details,
 * location or IP).
 *
 * Credentials are used once per write and dropped: each append signs a fresh service-account
 * JWT, exchanges it for a short-lived access token (≤ 5 min requested lifetime), makes the one
 * call, and lets both go out of scope. Nothing is cached between requests.
 *
 * Env (all required, otherwise logging is a silent no-op):
 *   SHUNSHI_SHEETS_ID             spreadsheet id (the dedicated inquiry/intent spreadsheet)
 *   SHUNSHI_SHEETS_CLIENT_EMAIL   service account email (share the sheet with it as Editor)
 *   SHUNSHI_SHEETS_PRIVATE_KEY    service account PEM private key (\n escapes allowed)
 * Tabs "Inquiries" and "Intents" must exist in the spreadsheet.
 */

export type SheetTab = 'Inquiries' | 'Intents';
type Fetch = typeof fetch;

const SCOPE = 'https://www.googleapis.com/auth/spreadsheets';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const b64url = (b: Buffer | string) => Buffer.from(b).toString('base64url');

export function sheetsConfigured(env: Record<string, string | undefined> = process.env): boolean {
  return Boolean(env.SHUNSHI_SHEETS_ID && env.SHUNSHI_SHEETS_CLIENT_EMAIL && env.SHUNSHI_SHEETS_PRIVATE_KEY);
}

export function signedAssertion(email: string, pem: string, now = Math.floor(Date.now() / 1000)): string {
  const head = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64url(JSON.stringify({ iss: email, scope: SCOPE, aud: TOKEN_URL, iat: now, exp: now + 300 }));
  const signer = createSign('RSA-SHA256');
  signer.update(`${head}.${claim}`);
  return `${head}.${claim}.${b64url(signer.sign(pem))}`;
}

/** Plain-text cell: trimmed, capped, never interpreted (RAW input + leading-quote guard). */
export function cell(v: unknown, max = 500): string {
  const s = String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
  return /^[=+\-@]/.test(s) ? `'${s}` : s;
}

export async function appendRow(tab: SheetTab, row: unknown[], opts: { env?: Record<string, string | undefined>; fetchImpl?: Fetch; timeoutMs?: number } = {}): Promise<boolean> {
  const env = opts.env ?? process.env;
  if (!sheetsConfigured(env)) return false;
  const doFetch = opts.fetchImpl ?? fetch;
  const signal = AbortSignal.timeout(opts.timeoutMs ?? 5000);
  try {
    const pem = env.SHUNSHI_SHEETS_PRIVATE_KEY!.replace(/\\n/g, '\n');
    const tokenRes = await doFetch(TOKEN_URL, {
      method: 'POST', signal,
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: signedAssertion(env.SHUNSHI_SHEETS_CLIENT_EMAIL!, pem) }),
    });
    if (!tokenRes.ok) throw new Error(`token ${tokenRes.status}`);
    let { access_token: token } = (await tokenRes.json()) as { access_token?: string };
    if (!token) throw new Error('no token');
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(env.SHUNSHI_SHEETS_ID!)}/values/${tab}!A1:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`;
    const res = await doFetch(url, {
      method: 'POST', signal,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ values: [row.map((v) => cell(v))] }),
    });
    token = undefined; // single use: never kept past this call
    if (!res.ok) throw new Error(`append ${res.status}`);
    return true;
  } catch (e) {
    console.warn(`sheets: ${tab} append skipped (${e instanceof Error ? e.message : 'error'})`);
    return false;
  }
}
