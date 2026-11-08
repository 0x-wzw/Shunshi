/**
 * Shunshi time layer: clock + place → true solar time, with historical clock offsets.
 */
import assert from 'node:assert/strict';
import { resolveBirthMoment, zoneOffsetAtLocal, BirthInputError } from '../../lib/time/birth-moment';
import { findBirthplace } from '../../lib/geo/cities';

// ── tz database history ──
assert.equal(zoneOffsetAtLocal('Asia/Kuala_Lumpur', 1975, 6, 1, 12, 0), 450, 'Peninsular Malaysia was UTC+07:30 before 1982');
assert.equal(zoneOffsetAtLocal('Asia/Kuala_Lumpur', 1981, 12, 31, 23, 0), 450, 'last hour of +07:30');
assert.equal(zoneOffsetAtLocal('Asia/Kuala_Lumpur', 1982, 1, 1, 12, 0), 480, 'UTC+08:00 from 1 Jan 1982');
assert.equal(zoneOffsetAtLocal('Asia/Kuala_Lumpur', 1943, 6, 1, 12, 0), 540, 'Japanese occupation UTC+09:00');
assert.equal(zoneOffsetAtLocal('Asia/Kuching', 1975, 6, 1, 12, 0), 480, 'Sabah/Sarawak already UTC+08:00');
assert.equal(zoneOffsetAtLocal('Asia/Singapore', 1975, 6, 1, 12, 0), 450, 'Singapore UTC+07:30 before 1982');
assert.equal(zoneOffsetAtLocal('Asia/Shanghai', 1988, 7, 1, 12, 0), 540, 'China DST 1988');
assert.equal(zoneOffsetAtLocal('Asia/Shanghai', 1988, 12, 1, 12, 0), 480, 'China standard time outside DST');
assert.throws(() => zoneOffsetAtLocal('Not/AZone', 2000, 1, 1, 0, 0), BirthInputError);

// ── Kuala Lumpur, 1990: clock is 73 min ahead of mean solar time ──
const kl = findBirthplace('my-kuala-lumpur')!;
const m1990 = resolveBirthMoment({ year: 1990, month: 5, day: 20, clockHour: 12, clockMinute: 0, longitude: kl.longitude, timeZone: kl.timeZone });
assert.equal(m1990.utcOffsetMinutes, 480);
assert.equal(m1990.offsetSource, 'tz-database');
assert.ok(Math.abs(m1990.solar.longitudeCorrectionMinutes - (101.6869 - 120) * 4) < 1e-9);
// 20 May EoT ≈ +3.6 min → 12:00 − 73.25 + 3.6 ≈ 10:50 → 巳 (branch 5)
assert.equal(m1990.solarHour, 10);
assert.equal(m1990.branch, 5, '12:00 KL clock is 巳时 in true solar time, not 午时');

// ── Same clock in 1975 (+07:30): meridian 112.5°E → correction only −43.25 min ──
const m1975 = resolveBirthMoment({ year: 1975, month: 5, day: 20, clockHour: 12, clockMinute: 0, longitude: kl.longitude, timeZone: kl.timeZone });
assert.equal(m1975.utcOffsetMinutes, 450);
assert.ok(Math.abs(m1975.solar.longitudeCorrectionMinutes - (101.6869 - 112.5) * 4) < 1e-9);
assert.equal(m1975.solarHour, 11, '1975: 12:00 clock → ~11:20 solar → still 午时');
assert.equal(m1975.branch, 6);

// ── Crossing midnight backwards: KL 00:30 (1990) is ~23:15 solar on the previous day ──
const back = resolveBirthMoment({ year: 1990, month: 1, day: 10, clockHour: 0, clockMinute: 30, longitude: kl.longitude, timeZone: kl.timeZone });
assert.deepEqual(back.solarDate, { year: 1990, month: 1, day: 9 }, 'true solar moment is on the previous civil day');
assert.equal(back.branch, 0, '晚子时');
assert.deepEqual(back.ziweiDate, { year: 1990, month: 1, day: 10 }, 'late-Zi next-day rule returns Zi Wei to the clock date');
const backCur = resolveBirthMoment({ year: 1990, month: 1, day: 10, clockHour: 0, clockMinute: 30, longitude: kl.longitude, timeZone: kl.timeZone, lateZishi: 'current-day' });
assert.deepEqual(backCur.ziweiDate, { year: 1990, month: 1, day: 9 }, 'current-day rule keeps the solar date');

// ── No longitude → no correction (legacy behaviour, matches upstream) ──
const raw = resolveBirthMoment({ year: 2000, month: 1, day: 31, clockHour: 23, clockMinute: 30 });
assert.equal(raw.solar.corrected, false);
assert.equal(raw.solarHour, 23);
assert.deepEqual(raw.ziweiDate, { year: 2000, month: 2, day: 1 });

// ── Explicit offset beats timeZone ──
const ex = resolveBirthMoment({ year: 1975, month: 5, day: 20, clockHour: 12, longitude: kl.longitude, timeZone: kl.timeZone, utcOffsetMinutes: 480 });
assert.equal(ex.offsetSource, 'explicit');
assert.equal(ex.utcOffsetMinutes, 480);

// ── Validation ──
for (const bad of [
  { year: 1990, month: 2, day: 30, clockHour: 0 },
  { year: 1990, month: 1, day: 1, clockHour: 24 },
  { year: 1990, month: 1, day: 1, clockHour: 1.5 },
  { year: 1990, month: 1, day: 1, clockHour: 1, clockMinute: 60 },
  { year: 1990, month: 1, day: 1, clockHour: 1, longitude: 181 },
  { year: 1990, month: 1, day: 1, clockHour: 1, utcOffsetMinutes: 900 },
  { year: 1990, month: 1, day: 1, clockHour: 1, lateZishi: 'bogus' as never },
]) {
  assert.throws(() => resolveBirthMoment(bad), BirthInputError, JSON.stringify(bad));
}

console.log('birth-moment regression passed');
