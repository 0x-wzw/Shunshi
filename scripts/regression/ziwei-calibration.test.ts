/**
 * Zi Wei → decision-flow calibration: shape and determinism.
 * Run with --import ./scripts/regression/stub-server-only.mjs (patterns.ts is server-only).
 */
import assert from 'node:assert/strict';
import { chartFromClock } from '../../lib/ziwei/index';
import { buildZiweiCalibration, PALACE_DOMAINS } from '../../lib/ziwei/calibration';

const NOW = new Date(Date.UTC(2026, 10, 8));
const { chart, moment } = chartFromClock(
  { year: 1990, month: 5, day: 20, clockHour: 10, clockMinute: 0 },
  'male',
);
assert.equal(moment.branch, 5);
const cal = buildZiweiCalibration(chart, NOW);

assert.deepEqual(cal.calendar.fourPillars, ['庚午', '辛巳', '乙酉', '辛巳'], 'matches Python engine for the README example');
assert.equal(cal.natal.wuxingJu, chart.wuxingJuName);
assert.equal(cal.natal.mingGong.branch, '子');
assert.ok(cal.natal.mingGong.stars.some((s) => s.startsWith('七杀')));

// 生年四化: 庚 → 太阳禄 武曲权 太阴科 天同忌, one landing each, ordered 禄权科忌
assert.deepEqual(cal.natal.birthYearSiHua.map((l) => l.type + l.star), ['禄太阳', '权武曲', '科太阴', '忌天同']);
for (const l of cal.natal.birthYearSiHua) {
  assert.ok(l.palace, `${l.star} must land in a palace`);
  assert.ok(l.domain, `${l.palace} must map to a decision domain`);
}

// 2026 = 丙午 → 天同禄 天机权 文昌科 廉贞忌
assert.equal(cal.timing.liuNian.year, 2026);
assert.equal(cal.timing.liuNian.stem, '丙');
assert.deepEqual(cal.timing.liuNian.transforms.map((l) => l.star), ['天同', '天机', '文昌', '廉贞']);
assert.match(cal.timing.emphasis, /^2026 流年丙干：化禄天同入/);

assert.ok(cal.timing.daXian, 'adult chart has a current 大限');
assert.equal(cal.timing.daXian!.transforms.length, 4);

// Every palace name the engine emits has a domain.
for (const p of chart.palaces) {
  assert.ok(PALACE_DOMAINS[p.name.replace(/宫$/, '')], `no domain for ${p.name}`);
}

console.log('ziwei calibration regression passed');
