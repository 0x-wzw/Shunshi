/** 六爻: structural invariants, 纳甲 layers, 世应, 旬空, 动变, 用神 readout. */
import assert from 'node:assert/strict';
import {
  castLiuyao, readout, YONGSHEN, BRANCH_ELEMENT, STEMS, BRANCHES,
} from '../../lib/liuyao';

const base = { dayStem: '甲', dayBranch: '子', monthBranch: '寅' };

// ── six throws, order, moving lines ──
const allYang = castLiuyao({ ...base, values: [9, 9, 9, 9, 9, 9] });
assert.equal(allYang.primary.fullName, '乾为天');
assert.equal(allYang.changed?.fullName, '坤为地');
assert.deepEqual(allYang.moving, [1, 2, 3, 4, 5, 6]);
const allYin = castLiuyao({ ...base, values: [6, 6, 6, 6, 6, 6] });
assert.equal(allYin.primary.fullName, '坤为地');
assert.equal(allYin.changed?.fullName, '乾为天');
const still = castLiuyao({ ...base, values: [7, 8, 7, 8, 7, 8] });
assert.equal(still.changed, null);
assert.equal(still.moving.length, 0);

// ── 纳甲 layers: every line has stem/branch/element/六亲/六兽 ──
for (const chart of [allYang, allYin, still]) {
  assert.equal(chart.lines.length, 6);
  chart.lines.forEach((l, i) => {
    assert.equal(l.position, i + 1);
    assert.ok(STEMS.includes(l.stem));
    assert.ok(BRANCHES.includes(l.branch));
    assert.equal(BRANCH_ELEMENT[l.branch], l.element);
    assert.ok(['兄弟', '子孙', '父母', '妻财', '官鬼'].includes(l.relation));
    assert.ok(['青龙', '朱雀', '勾陈', '腾蛇', '白虎', '玄武'].includes(l.beast));
  });
  const shi = chart.lines.filter((l) => l.role === '世');
  const ying = chart.lines.filter((l) => l.role === '应');
  assert.equal(shi.length, 1, 'exactly one 世爻');
  assert.equal(ying.length, 1, 'exactly one 应爻');
  assert.equal((shi[0].position + 3 - 1) % 6 + 1, ying[0].position, '世应相隔三爻');
}

// ── 旬空: 甲子旬 → 戌亥空 ──
assert.deepEqual(still.xunKong, ['戌', '亥']);
assert.equal(castLiuyao({ ...base, values: [7, 7, 7, 7, 7, 7], dayStem: '甲', dayBranch: '戌' }).xunKong[0], '申');
assert.throws(() => castLiuyao({ ...base, values: [7, 7, 7, 7, 7] as any }), RangeError);
assert.throws(() => castLiuyao({ ...base, values: [1, 7, 8, 7, 8, 7] as any }), RangeError);
assert.throws(() => castLiuyao({ dayStem: '甲', dayBranch: '丑', monthBranch: '寅', values: [7, 7, 7, 7, 7, 7] }), RangeError);

// ── determinism: same frozen throws → identical chart ──
const input = { ...base, values: [9, 8, 7, 6, 8, 7] as const };
assert.deepEqual(castLiuyao(input as any), castLiuyao(input as any));

// ── 用神 readout: all categories return a conditional tendency ──
const chart = castLiuyao({ ...base, values: [9, 8, 7, 6, 8, 7] });
for (const cat of Object.keys(YONGSHEN) as Array<keyof typeof YONGSHEN>) {
  const r = readout(chart, cat);
  assert.ok(['推进', '等待', '补充资料', '调整做法'].includes(r.tendency));
  assert.ok(r.evidence.length > 0, `${cat} has evidence`);
  assert.ok(r.caveat.includes('不等于成败'));
}

console.log('六爻 invariants OK');
