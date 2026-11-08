// Runs every scripts/regression/*.test.ts in its own process; exits non-zero on first failure.
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';

const dir = 'scripts/regression';
const only = process.argv.slice(2);
const files = readdirSync(dir).filter((f) => f.endsWith('.test.ts') && (!only.length || only.some((o) => f.includes(o)))).sort();
let failed = 0;
for (const f of files) {
  const t0 = Date.now();
  try {
    execFileSync('npx', ['tsx', '--import', `./${dir}/stub-server-only.mjs`, `${dir}/${f}`], { stdio: ['ignore', 'pipe', 'pipe'] });
    console.log(`  ✓ ${f} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
  } catch (e) {
    failed++;
    console.log(`  ✗ ${f}\n${e.stdout?.toString() ?? ''}${e.stderr?.toString() ?? ''}`);
  }
}
console.log(`${files.length - failed}/${files.length} regression suites passed`);
process.exit(failed ? 1 : 0);
