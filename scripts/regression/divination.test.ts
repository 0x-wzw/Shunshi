/**
 * Divination layer: 圣杯 semantics and fairness, 八宅 命卦 table, Action × Timing grid, and the
 * full reading's invariants (score = weighted components, 立春 handling, windows).
 */
import assert from 'node:assert/strict';
import { classifyThrow, evaluateShengbei, randomThrow, type CupThrow } from '../../lib/divination/shengbei';
import { kuaNumber, kuaReading } from '../../lib/divination/kua';
import { timingBand, verdict, VERDICT_GRID } from '../../lib/divination/verdict';
import { divinationReading } from '../../lib/divination/reading';
import { parseChartRequest } from '../../lib/shunshi/input';
import { XIANTIAN_ORDER } from '../../lib/iching';

// ── 圣杯 ──
assert.equal(classifyThrow([true, false]), '圣杯');
assert.equal(classifyThrow([false, true]), '圣杯');
assert.equal(classifyThrow([true, true]), '笑杯');
assert.equal(classifyThrow([false, false]), '阴杯');
const S: CupThrow = '圣杯';
assert.equal(evaluateShengbei([S, S]).complete, false, 'two 圣杯 still in progress');
assert.equal(evaluateShengbei([S, S, S]).outcome, 'endorsed');
assert.equal(evaluateShengbei([S, S, S]).score, 1);
assert.equal(evaluateShengbei([S, '笑杯']).outcome, 'unclear');
assert.equal(evaluateShengbei([S, '笑杯']).holy, 1);
assert.equal(evaluateShengbei(['阴杯']).outcome, 'declined');
assert.equal(evaluateShengbei(['阴杯']).score, -1);
assert.equal(evaluateShengbei([S, S, '阴杯']).label, '2圣阴杯 · 否');
// fairness of the CSPRNG throw: 圣杯 ≈ 1/2, 笑杯 ≈ 阴杯 ≈ 1/4
const n = 40000;
const freq: Record<CupThrow, number> = { 圣杯: 0, 笑杯: 0, 阴杯: 0 };
for (let i = 0; i < n; i++) freq[classifyThrow(randomThrow())]++;
assert.ok(Math.abs(freq.圣杯 / n - 0.5) < 0.015, `圣杯 ${freq.圣杯 / n}`);
assert.ok(Math.abs(freq.笑杯 / n - 0.25) < 0.015, `笑杯 ${freq.笑杯 / n}`);
assert.ok(Math.abs(freq.阴杯 / n - 0.25) < 0.015, `阴杯 ${freq.阴杯 / n}`);

// ── 命卦 (same formula as engine/celestial_computations/fengshui.py) ──
assert.equal(kuaNumber(1990, 'male'), 1);
assert.equal(kuaNumber(1990, 'female'), 8, '5 寄艮');
assert.equal(kuaNumber(1985, 'male'), 6);
assert.equal(kuaNumber(2005, 'male'), 4);
assert.equal(kuaNumber(1989, 'male'), 2, '5 寄坤');
for (const y of [1950, 1977, 1990, 2003, 2024]) for (const g of ['male', 'female'] as const) {
  const k = kuaReading(y, g);
  const names = k.directions.map((d) => d.name);
  assert.deepEqual(names, ['生气', '天医', '延年', '伏位', '祸害', '六煞', '五鬼', '绝命']);
  assert.equal(new Set(k.directions.map((d) => d.trigram)).size, 8, `${y} ${g}: eight distinct directions`);
  assert.equal(k.directions[3].trigram, k.trigram, '伏位 = own trigram');
}
// symmetry check across all eight Kua trigrams
const byTrigram = new Map([1, 2, 3, 4, 6, 7, 8, 9].map((kua) => {
  const year = [1990, 1989, 1988, 1987, 1986, 1985, 1984, 1983, 1982].find((y) => kuaNumber(y, "male") === kua)!;
  return [kuaReading(year, 'male').trigram, kuaReading(year, 'male')] as const;
}));
assert.equal(byTrigram.size, 8);
for (const [t, k] of byTrigram) for (const d of k.directions) {
  const back = byTrigram.get(d.trigram)!.directions.find((x) => x.name === d.name)!;
  assert.equal(back.trigram, t, `${d.name} is symmetric between ${t} and ${d.trigram}`);
}
assert.equal(byTrigram.get('坎')!.directions.find((d) => d.name === '生气')!.direction, '东南', '坎命生气在东南');
assert.ok(XIANTIAN_ORDER.length === 8);

// ── Action × Timing grid ──
assert.equal(timingBand(0.75), 'favourable');
assert.equal(timingBand(-0.75), 'unfavourable');
assert.equal(timingBand(0), 'neutral');
assert.equal(verdict('endorsed', 1.2).title, '顺势而为');
assert.equal(verdict('endorsed', -1).title, '待时而动');
assert.equal(verdict('declined', 1).title, '另辟蹊径');
assert.equal(verdict('unclear', 0).title, '审时度势');
for (const a of Object.values(VERDICT_GRID)) for (const v of Object.values(a)) assert.ok(v.title && v.advice);

// ── full reading ──
const req = parseChartRequest({
  year: 1985, month: 3, day: 12, clockHour: 9, clockMinute: 15, gender: 'male',
  birthplace: 'my-kuala-lumpur', question: 'Should I accept the subsidiary MD role?', targetDate: '2026-11-14T10',
});
const r = divinationReading(req);
assert.deepEqual(r.bazi.pillars, ['乙丑', '己卯', '庚戌', '庚辰']);
assert.equal(r.bazi.dayMaster, '庚');
assert.equal(Object.values(r.bazi.elements).reduce((a, b) => a + b, 0), 8);
assert.equal(r.kua.kua, 6, '1985 male → 乾');
assert.deepEqual(r.palaces, ['命宫', '官禄']);
assert.equal(r.moment.target.lunar, '农历2026年10月6日');
assert.equal(r.moment.cast.method, 'meihua');
assert.equal(r.moment.cast.moving.length, 1);
const sum = Math.round(r.timing.components.reduce((a, c) => a + c.score * c.weight, 0) * 100) / 100;
assert.equal(r.timing.score, sum, 'score is exactly the weighted components');
assert.equal(r.timing.band, timingBand(r.timing.score));
assert.equal(r.windows.length, 3);
for (const w of r.windows) assert.ok(w.date > '2026-11-14');
assert.ok(r.windows[0].score >= r.windows[1].score);

// 立春: a 1990-02-01 birth belongs to 己巳 (1989) → male 命卦 2
const early = divinationReading(parseChartRequest({ year: 1990, month: 2, day: 1, clockHour: 12, gender: 'male', question: 'x', targetDate: '2026-11-14' }));
assert.equal(early.bazi.pillars[0], '己巳');
assert.equal(early.kua.kua, 2);
const late = divinationReading(parseChartRequest({ year: 1990, month: 2, day: 10, clockHour: 12, gender: 'male', question: 'x', targetDate: '2026-11-14' }));
assert.equal(late.bazi.pillars[0], '庚午');
assert.equal(late.kua.kua, 1);

console.log('divination regression passed');
