// Runs every scripts/regression/*.test.ts in its own process, in parallel (one per CPU).
// Exits non-zero if any suite fails. `node scripts/regression/run.mjs heming readings` filters by name.
import { execFile } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { promisify } from 'node:util';

const run = promisify(execFile);
const dir = 'scripts/regression';
const only = process.argv.slice(2);
const files = readdirSync(dir).filter((f) => f.endsWith('.test.ts') && (!only.length || only.some((o) => f.includes(o)))).sort();

const results = new Map();
let next = 0;
async function worker() {
  while (next < files.length) {
    const f = files[next++];
    const t0 = Date.now();
    try {
      await run('npx', ['tsx', '--import', `./${dir}/stub-server-only.mjs`, `${dir}/${f}`], { maxBuffer: 16 << 20 });
      results.set(f, { ok: true, s: (Date.now() - t0) / 1000 });
    } catch (e) {
      results.set(f, { ok: false, s: (Date.now() - t0) / 1000, out: `${e.stdout ?? ''}${e.stderr ?? ''}` });
    }
  }
}
await Promise.all(Array.from({ length: Math.min(availableParallelism(), files.length) }, worker));

let failed = 0;
for (const f of files) {
  const r = results.get(f);
  if (r.ok) console.log(`  ✓ ${f} (${r.s.toFixed(1)}s)`);
  else { failed++; console.log(`  ✗ ${f}\n${r.out}`); }
}
console.log(`${files.length - failed}/${files.length} regression suites passed`);
process.exit(failed ? 1 : 0);
