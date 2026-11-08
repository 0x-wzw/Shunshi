/**
 * Three independent Four Pillars implementations must agree:
 *   Shunshi Python (Meeus solar longitude)  ·  lunar-javascript EightChar  ·  Zi Wei calendar layer
 *
 * Sample: ~790 date/hour pairs 1950–2029 (every 37 days, hour cycling through all 24) plus
 * the three 节-day cases where the engines are known to diverge, which pin down why.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { referencePillars, type Pillars } from '../../lib/bazi/reference';
import { generateChart } from '../../lib/ziwei/algorithm';
import { crossCheckPillars } from '../../lib/ziwei/calibration';

const cases: Array<[number, number, number, number]> = [];
for (let t = Date.UTC(1950, 0, 1), k = 0; t < Date.UTC(2030, 0, 1); t += 37 * 86_400_000, k++) {
  const d = new Date(t);
  cases.push([d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), (k * 5) % 24]);
}
// Known boundaries: 节 instant falls inside the birth hour/时辰.
const BOUNDARY: Array<[number, number, number, number]> = [
  [1958, 8, 8, 9],   // 立秋 09:17
  [2007, 11, 8, 3],  // 立冬 03:24
  [2021, 1, 5, 11],  // 小寒 11:23
];
cases.push(...BOUNDARY);

const py: Pillars[] = JSON.parse(
  execFileSync('python3', ['scripts/regression/bazi_batch.py'], {
    input: JSON.stringify(cases),
    env: { ...process.env, PYTHONPATH: 'engine' },
    stdio: ['pipe', 'pipe', 'ignore'],
    maxBuffer: 1 << 24,
  }).toString(),
);

const branchOf = (h: number) => (h === 23 || h === 0 ? 0 : Math.floor((h + 1) / 2));
let ziweiBoundaryMisses = 0;

cases.forEach(([y, m, d, h], i) => {
  const ref = referencePillars(y, m, d, h, 0);
  // Zi Wei charts the late-Zi hour on the next day (same convention as sect 1 above).
  const next = new Date(Date.UTC(y, m - 1, d + (h === 23 ? 1 : 0)));
  const zw = generateChart({
    year: next.getUTCFullYear(), month: next.getUTCMonth() + 1, day: next.getUTCDate(),
    hour: branchOf(h), gender: 'male',
  }).lunarInfo.fourPillars;

  const x = crossCheckPillars(py[i], ref, zw);
  const label = `${y}-${m}-${d} ${h}:00`;
  assert.deepEqual(x.mismatches.shunshi, [], `${label}: Python ${py[i]} vs reference ${ref}`);
  assert.ok(
    x.mismatches.ziwei.every((k) => k === 'year' || k === 'month'),
    `${label}: Zi Wei day/hour pillar disagrees — ${zw} vs ${ref}`,
  );
  if (x.mismatches.ziwei.length) {
    ziweiBoundaryMisses++;
    assert.match(x.note ?? '', /时辰 midpoint/);
  }
});

// The Zi Wei calendar layer samples the 时辰 midpoint (upstream algorithm.ts, effHour = index*2),
// so it can only miss inside a boundary 时辰; Shunshi's engine and the reference must not.
assert.ok(ziweiBoundaryMisses >= 2, 'boundary fixtures should exercise the midpoint approximation');
assert.ok(ziweiBoundaryMisses <= BOUNDARY.length + 2, `unexpected Zi Wei calendar misses: ${ziweiBoundaryMisses}`);

console.log(`engine cross-check passed (${cases.length} cases, ${ziweiBoundaryMisses} Zi Wei 时辰-midpoint boundary misses)`);
