/**
 * Celestial module (天象): the snapshot must not throw, positions must move with time, and the
 * calendar anchors must match published values.
 * - Snapshot builds for any date (Sun/Moon are not in the Keplerian table).
 * - Mean-longitude rate is degrees/century: the Sun on 2026-12-07 sits ~255° (Sagittarius).
 * - Day pillar uses the civil-date JDN: 2000-01-07 is 甲子, 2026-12-07 is 乙卯.
 * - Daily hexagram cycles through all 64 instead of falling back to #1.
 * - Great conjunctions land on the documented dates and signs.
 */
import assert from 'node:assert/strict';
import { generateCelestialSnapshot } from '../../lib/celestial';
import { eclipticLongitude } from '../../lib/celestial/ephemeris';
import { calculateGreatConjunction } from '../../lib/celestial/astronomy';

const d = new Date('2026-12-07T04:00:00Z');
const snap = generateCelestialSnapshot(d);
assert.equal(snap.dayPillar.stem + snap.dayPillar.branch, '乙卯');
assert.equal(generateCelestialSnapshot(new Date('2000-01-07T04:00:00Z')).dayPillar.stem
    + generateCelestialSnapshot(new Date('2000-01-07T04:00:00Z')).dayPillar.branch, '甲子');

const sun = eclipticLongitude('sun', d);
assert.ok(Math.abs(sun - 254.9) < 1.5, `Sun longitude ${sun}`);
const moonA = eclipticLongitude('moon', d), moonB = eclipticLongitude('moon', new Date(d.getTime() + 86_400_000));
const moonStep = (moonB - moonA + 360) % 360;
assert.ok(moonStep > 10 && moonStep < 16, `Moon moves ~13°/day, got ${moonStep}`);

const hexes = new Set<number>();
for (let i = 0; i < 64; i++) hexes.add(generateCelestialSnapshot(new Date(d.getTime() + i * 86_400_000)).hexagram.number);
assert.equal(hexes.size, 64);

const sat = generateCelestialSnapshot(d).planetary.find((p) => p.planet === 'saturn')!;
assert.equal(sat.zodiacSign, 'aries'); // Saturn is in early Aries in late 2026 (geocentric)

const gc = calculateGreatConjunction(new Date('1990-01-01'), 3);
const want = [['2000-05-28', 52.7, 'taurus'], ['2020-12-21', 300.5, 'aquarius'], ['2040-10-31', 197.9, 'libra']] as const;
gc.forEach((c, i) => {
    const [date, lon, sign] = want[i];
    assert.ok(Math.abs(c.date.getTime() - new Date(date).getTime()) < 5 * 86_400_000, `${c.date.toISOString()} vs ${date}`);
    assert.ok(Math.abs(c.longitude - lon) < 2, `${c.longitude} vs ${lon}`);
    assert.equal(c.sign, sign);
});

// The next conjunction is never skipped or already past, whichever side of the heliocentric one we start on
const next = (d: string) => calculateGreatConjunction(new Date(d), 1)[0].date.toISOString().slice(0, 10);
assert.ok(next('2020-11-15').startsWith('2020-12'), next('2020-11-15'));
assert.ok(next('2000-06-10').startsWith('2020-12'), next('2000-06-10'));
assert.ok(next('2000-05-01').startsWith('2000-05'), next('2000-05-01'));

console.log('celestial: OK');
