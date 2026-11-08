/**
 * The previous /api/shunshi built a shell string from request fields and ran it with
 * execSync — gender, birth fields and `$(...)` in the question all executed on the host.
 * This test pins the fix: strict parsing rejects non-conforming fields, and hostile text
 * that is allowed through (the question) reaches Python as one inert argv element.
 */
import assert from 'node:assert/strict';
import { existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { parseChartRequest } from '../../lib/shunshi/input';
import { runShunshiDecision } from '../../lib/shunshi/python';
import { BirthInputError } from '../../lib/time/birth-moment';

const base = { birthYear: 1990, birthMonth: 5, birthDay: 20, birthHour: 10 };

// ── Rejected at the boundary ──
for (const [label, body] of [
  ['gender injection', { ...base, gender: 'male; touch /tmp/x' }],
  ['year injection', { ...base, birthYear: '1990; id' }],
  ['hour injection', { ...base, birthHour: '$(id)' }],
  ['float hour', { ...base, birthHour: 10.5 }],
  ['timeZone injection', { ...base, timeZone: 'Asia/Kuala_Lumpur; id' }],
  ['unknown birthplace', { ...base, birthplace: '../../etc/passwd' }],
  ['question type', { ...base, question: { $ne: 1 } }],
  ['question length', { ...base, question: 'x'.repeat(501) }],
  ['array body', [base]],
  ['impossible date', { ...base, birthMonth: 2, birthDay: 30 }],
] as const) {
  assert.throws(() => parseChartRequest(body), BirthInputError, label);
}

// ── Legacy field names still accepted; birthplace fills longitude + zone ──
const ok = parseChartRequest({ ...base, gender: 'female', birthplace: 'my-kuala-lumpur', question: '  Should I\nmove?  ' });
assert.equal(ok.moment.year, 1990);
assert.equal(ok.moment.clockHour, 10);
assert.equal(ok.moment.longitude, 101.6869);
assert.equal(ok.moment.timeZone, 'Asia/Kuala_Lumpur');
assert.equal(ok.gender, 'female');
assert.equal(ok.question, 'Should I move?', 'control characters stripped');

// ── Live: hostile question text must not execute ──
async function main() {
const marker = path.join(tmpdir(), `shunshi-pwned-${process.pid}`);
rmSync(marker, { force: true });
const hostile = [
  `$(touch ${marker})`,
  `\`touch ${marker}\``,
  `"; touch ${marker}; echo "`,
  `'; touch ${marker}; echo '`,
];
for (const q of hostile) {
  const { question } = parseChartRequest({ ...base, question: q });
  const res = await runShunshiDecision({ year: 1990, month: 5, day: 20, hour: 10, gender: 'male', question });
  assert.equal(res.问题 as unknown, q, 'question round-trips verbatim as data');
  assert.equal(existsSync(marker), false, `payload executed: ${q}`);
}

console.log('shunshi input security regression passed');
}

main().catch((e) => { console.error(e); process.exit(1); });
