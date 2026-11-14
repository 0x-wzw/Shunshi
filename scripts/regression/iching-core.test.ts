/**
 * 周易 core: 64-hexagram parity with the Python engine, structural relations, casting methods,
 * and the classical 梅花易数 worked example (观梅占).
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  ALL_HEXAGRAMS, TRIGRAMS, XIANTIAN_ORDER, castFromValues, changed, coinLine, elementRelation, hexagram,
  hexagramByNumber, hexagramFromLines, meihuaTime, nuclear, opposite, reversed, tiYong,
} from '../../lib/iching';

// ── 64 hexagrams, every (upper, lower) pair exactly once, matching Python ──
assert.equal(ALL_HEXAGRAMS.length, 64);
const seen = new Set<string>();
for (const u of XIANTIAN_ORDER) for (const l of XIANTIAN_ORDER) seen.add(hexagram(u, l).fullName);
assert.equal(seen.size, 64, '8×8 grid covers 64 distinct hexagrams');

const py: Array<{ number: number; binary: string; upper: string; lower: string }> = JSON.parse(
  execFileSync('python3', ['-c', [
    'import json',
    'from celestial_computations.hexagram_calculator import HexagramCalculator',
    'h = HexagramCalculator()',
    'print(json.dumps([h.by_number(i).to_dict() for i in range(1, 65)], ensure_ascii=False))',
  ].join('\n')], { env: { ...process.env, PYTHONPATH: 'engine' }, stdio: ['ignore', 'pipe', 'ignore'] }).toString(),
);
for (const p of py) {
  const h = hexagramByNumber(p.number);
  // Python binary is top → bottom; ours is bottom → top
  assert.equal([...h.lines].reverse().map((x) => (x ? '1' : '0')).join(''), p.binary, `#${p.number} lines`);
  assert.equal(h.upper, p.upper);
  assert.equal(h.lower, p.lower);
  assert.equal(h.glyph.codePointAt(0), 0x4dc0 + p.number - 1);
}

// ── relations ──
assert.equal(opposite(hexagramByNumber(1)).number, 2, '乾 错 坤');
assert.equal(reversed(hexagramByNumber(3)).number, 4, '屯 综 蒙');
assert.equal(nuclear(hexagramByNumber(63)).number, 64, '既济 互 未济');
assert.equal(nuclear(hexagramByNumber(1)).number, 1);
for (const h of ALL_HEXAGRAMS) {
  assert.equal(opposite(opposite(h)).number, h.number);
  assert.equal(reversed(reversed(h)).number, h.number);
  assert.equal(changed(h, [1, 2, 3, 4, 5, 6]).number, opposite(h).number);
  assert.equal(hexagramFromLines(h.lines).number, h.number);
}

// ── coins ──
assert.equal(coinLine([true, true, true]), 9);
assert.equal(coinLine([false, false, false]), 6);
assert.equal(coinLine([true, false, false]), 7);
assert.equal(coinLine([true, true, false]), 8);
const allOld = castFromValues([9, 9, 9, 9, 9, 9]);
assert.equal(allOld.primary.number, 1);
assert.deepEqual(allOld.moving, [1, 2, 3, 4, 5, 6]);
assert.equal(allOld.changed?.number, 2, '乾 六爻皆动 → 坤');
const still = castFromValues([7, 8, 7, 8, 7, 8]);
assert.equal(still.changed, null);
assert.equal(still.primary.fullName, '水火既济', '阳阴阳 under 阴阳阴 = 离下坎上');
assert.equal(tiYong(still), null, '静卦 has no 体用');
assert.throws(() => castFromValues([7, 7, 7, 7, 7]), RangeError);
assert.throws(() => castFromValues([7, 7, 7, 7, 7, 5]), RangeError);

// ── 梅花易数 观梅占: 辰年十二月十七日申时 → 泽火革，初爻动，之泽山咸；离火克兑金，用克体 ──
const guanmei = meihuaTime({ yearBranch: 4, lunarMonth: 12, lunarDay: 17, hourBranch: 8 });
assert.equal(guanmei.primary.fullName, '泽火革');
assert.deepEqual(guanmei.moving, [1]);
assert.equal(guanmei.changed?.fullName, '泽山咸');
const ty = tiYong(guanmei)!;
assert.equal(ty.ti, '兑');
assert.equal(ty.yong, '离');
assert.equal(ty.relation, '用克体');
assert.equal(ty.score, -2);

// mod-8 / mod-6 zero wraps to 8 (坤) and 6 (上爻)
const wrap = meihuaTime({ yearBranch: 7, lunarMonth: 0, lunarDay: 0, hourBranch: 7 }); // 8, 16 → 坤/坤, line 16%6=4
assert.equal(wrap.primary.fullName, '坤为地');
assert.deepEqual(wrap.moving, [4]);

// ── elements ──
assert.equal(elementRelation('金', '土'), '生我');
assert.equal(elementRelation('金', '水'), '我生');
assert.equal(elementRelation('金', '火'), '克我');
assert.equal(elementRelation('金', '木'), '我克');
assert.equal(TRIGRAMS.坎.element, '水');

console.log('iching core regression passed');
