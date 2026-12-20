/**
 * Mint a subscription pass for 七 合 (integrated interpretation on the deployment's key).
 *
 *   SHUNSHI_PASS_SECRET=... npm run pass:mint -- --days 30 [--note order-1042]
 *
 * Use the same SHUNSHI_PASS_SECRET as the deployment. Give the printed code to the subscriber;
 * they paste it under 综合解读 → Subscribe → "I have a pass code". To revoke, add the printed id to
 * SHUNSHI_PASS_REVOKED (comma-separated) and redeploy. Keep personal data out of --note.
 */
import { mintPass } from '../../lib/server/interpret-access';

const args = process.argv.slice(2);
const opt = (name: string) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
const days = Number(opt('days') ?? 30);
const secret = process.env.SHUNSHI_PASS_SECRET ?? '';
if (!secret) { console.error('Set SHUNSHI_PASS_SECRET (the same value as on the deployment).'); process.exit(1); }
const { code, payload } = mintPass(secret, days, opt('note'));
console.log(code);
console.error(`id ${payload.id} · expires ${new Date(payload.exp * 1000).toISOString()}${payload.note ? ` · note ${payload.note}` : ''}`);
