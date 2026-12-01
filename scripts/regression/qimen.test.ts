/** 时家奇门: 节气/遁甲/局数 invariants, 九宫 layers, determinism, conditional readout. */
import assert from 'node:assert/strict';
import {
  castQimen, readout, PALACE_POSITIONS, PALACE_DIRECTION, NINE_STARS, EIGHT_DOORS, GODS,
} from '../../lib/qimen';

// ── 九宫 geometry ──
assert.equal(Object.keys(PALACE_POSITIONS).length, 9);
assert.equal(new Set(Object.values(PALACE_POSITIONS).map((p) => p.join(','))).size, 9);
assert.equal(NINE_STARS.length, 9);
assert.equal(EIGHT_DOORS.length, 9);
assert.equal(GODS.length, 8);

// ── summer (阳遁) vs winter (阴遁) ──
const summer = castQimen({ year: 2026, month: 6, day: 15, hour: 10, minute: 30 });
const winter = castQimen({ year: 2026, month: 12, day: 15, hour: 10, minute: 30 });
assert.equal(summer.yinYang, '阳遁');
assert.equal(winter.yinYang, '乙遁');
assert.ok(summer.ju >= 1 && summer.ju <= 9);
assert.ok(winter.ju >= 1 && winter.ju <= 9);
assert.equal(summer.method, '时家奇门 · 转盘拆补法 · 民用时间');
assert.ok(summer.caveat.includes('非真太阳时'));

// ── chart facts: 9 palaces, each layer populated deterministically ──
for (const chart of [summer, winter]) {
  assert.equal(chart.palaces.length, 9);
  assert.deepEqual(chart.palaces.map((p) => p.palace), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  const earth = chart.palaces.map((p) => p.earthStem);
  assert.equal(new Set(earth).size, 6, '地盘六仪 slides with one repeated');
  chart.palaces.forEach((p) => {
    assert.ok(NINE_STARS.includes(p.star as any));
    assert.ok(EIGHT_DOORS.includes(p.door as any));
    assert.equal(PALACE_DIRECTION[p.palace], p.direction);
    assert.ok(['值符', '腾蛇', '太阴', '六合', '白虎', '玄武', '九地', '九天', '—'].includes(p.god));
  });
  assert.equal(chart.palaces.filter((p) => p.zhiFu).length, 1);
  assert.equal(chart.palaces.filter((p) => p.zhiShi).length, 1);
}

// ── determinism: frozen timestamp → identical chart ──
const stamp = { year: 2026, month: 11, day: 30, hour: 6, minute: 12 } as const;
assert.deepEqual(castQimen(stamp), castQimen(stamp));
// different branch hour → different 值使
const a = castQimen({ ...stamp, hour: 3 });
const b = castQimen({ ...stamp, hour: 9 });
assert.notEqual(a.zhiShiPalace, b.zhiShiPalace);

// ── input validation ──
assert.throws(() => castQimen({ year: 2026, month: 13, day: 1, hour: 1 }), RangeError);

// ── conditional readout: timing + direction, never a verdict ──
for (const q of ['action', 'contact', 'publish', 'travel', 'negotiate', 'wait'] as const) {
  const r = readout(summer, q);
  assert.ok(['有利窗口', '条件平平', '宜守候'].includes(r.timing));
  assert.ok(r.direction.length > 0);
  assert.ok(r.caveat.includes('确定性事实'));
}

console.log('奇门 invariants OK');
