/**
 * Decision-moment timing: 流年 at lunar new year, 虚岁, 流日/流时 stems vs an independent
 * Bazi computation, 童限, 〈定杂局〉 windows, and the candidate-date score.
 */
import assert from 'node:assert/strict';
import { referencePillars } from '../../lib/bazi/reference';
import { BRANCHES } from '../../lib/ziwei/constants';
import { chartFromClock } from '../../lib/ziwei/index';
import { buildZiweiCalibration } from '../../lib/ziwei/calibration';
import { decisionTiming, hourToBranch, scoreDecisionTiming, wallTime } from '../../lib/ziwei/timing';

const { chart } = chartFromClock({ year: 1990, month: 5, day: 20, clockHour: 10 }, 'male');
assert.equal(chart.lunarInfo.lunarYear, 1990);

// ── 流年 changes at 正月初一 (2026-02-17), not 1 Jan ──
const beforeCny = decisionTiming(chart, { year: 2026, month: 2, day: 10, hour: 12 });
const afterCny = decisionTiming(chart, { year: 2026, month: 2, day: 20, hour: 12 });
assert.equal(beforeCny.liuNian.ganzhi, '乙巳', '10 Feb 2026 is still lunar 乙巳');
assert.equal(afterCny.liuNian.ganzhi, '丙午');
assert.equal(beforeCny.age, 36);
assert.equal(afterCny.age, 37, '虚岁 increments at lunar new year');
assert.deepEqual(beforeCny.liuNian.transforms.map((t) => t.star), ['天机', '天梁', '紫微', '太阴'], '乙: 机梁紫阴');
assert.equal(
  chart.palaces.find((p) => p.name === afterCny.liuNian.palace)?.branch,
  BRANCHES.indexOf('午'),
  '流年命宫 sits on the year branch',
);

// calibration uses the same rule (regression for the Gregorian-year bug)
const cal = buildZiweiCalibration(chart, { year: 2026, month: 2, day: 10, hour: 12 });
assert.equal(cal.timing.liuNian.stem, '乙');
assert.match(cal.timing.emphasis, /^2025 流年乙干/);
assert.ok(cal.timing.dayEmphasis?.startsWith('2026-2-10 流日'));

// ── 流日 / 流时 stems agree with Bazi day/hour pillars (independent lunar-javascript EightChar) ──
for (const [y, m, d, h] of [[2026, 11, 9, 9], [2027, 3, 1, 15], [2025, 12, 31, 1], [2026, 6, 15, 21]] as const) {
  const t = decisionTiming(chart, { year: y, month: m, day: d, hour: h });
  const [, , dayP, hourP] = referencePillars(y, m, d, h, 30);
  assert.equal(t.liuRi?.stem, dayP[0], `${y}-${m}-${d}: 流日 stem = day pillar stem`);
  assert.equal(t.liuShi.stem, hourP[0], `${y}-${m}-${d} ${h}h: 流时 stem = hour pillar stem`);
  assert.equal(t.target.shichen, `${BRANCHES[hourToBranch(h)]}时`);
}

// ── 大限 by age; 童限 before the first decade ──
const adult = decisionTiming(chart, { year: 2026, month: 11, day: 9, hour: 12 });
assert.ok(adult.daXian && adult.age >= adult.daXian.ages[0] && adult.age <= adult.daXian.ages[1]);
const child = decisionTiming(chart, { year: 1991, month: 6, day: 1, hour: 12 });
assert.equal(child.age, 2);
if (child.age < chart.daXians[0].startAge) assert.equal(child.daXian?.palace, '童限');

// ── 〈定杂局〉 windows are consistent with age ──
for (const h of adult.dingZa.active) {
  assert.ok(h.unit === '大限' ? adult.age >= h.startAge! && adult.age <= h.endAge! : [h.startAge, h.endAge].includes(adult.age));
}
for (const h of adult.dingZa.upcoming) assert.ok(h.startAge! > adult.age);

// ── wallTime: 2026-11-08T20:00Z is 9 Nov 04:00 in UTC+8 ──
assert.deepEqual(wallTime(new Date(Date.UTC(2026, 10, 8, 20))), { year: 2026, month: 11, day: 9, hour: 4 });

// ── score: auditable and layer-weighted ──
const s = scoreDecisionTiming(adult, ['官禄']);
assert.equal(s.score, s.factors.reduce((a, f) => a + f.points, 0));
for (const f of s.factors) assert.ok(['命宫', '官禄'].includes(f.palace.replace(/^命$/, '命宫')) || f.palace === '命宫');
const sameYear = [9, 10, 11, 12].map((d) => scoreDecisionTiming(decisionTiming(chart, { year: 2026, month: 11, day: d, hour: 12 }), ['官禄']));
const yearPart = (x: typeof s) => x.factors.filter((f) => f.layer === 'liuNian').reduce((a, f) => a + f.points, 0);
assert.ok(sameYear.every((x) => yearPart(x) === yearPart(sameYear[0])), '流年 contribution constant within a lunar year');

console.log('decision timing regression passed');
