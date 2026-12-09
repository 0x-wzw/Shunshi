/**
 * 合盘 engine: symmetry, cross-transform correctness, and each rule firing on a chart that
 * structurally satisfies it (found by scanning real charts, not hand-built fixtures).
 */
import assert from 'node:assert/strict';
import { searchBirthplaces } from '../../lib/geo/cities';
import { generateChart } from '../../lib/ziwei/algorithm';
import { analyzeHeming } from '../../lib/ziwei/heming';
import type { ZiweiChart } from '../../lib/ziwei/types';

const majorsIn = (c: ZiweiChart, name: string) =>
  c.palaces.find((p) => p.name.replace(/宫$/, '') === name)?.stars.filter((s) => s.type === 'major').map((s) => s.name) ?? [];

const pool: ZiweiChart[] = [];
for (let d = 1; d <= 28; d += 3) for (let h = 0; h < 12; h += 1) {
  pool.push(generateChart({ year: 1985, month: 3, day: d, hour: h, gender: h % 2 ? 'female' : 'male' }));
}

// ── symmetry & bookkeeping on a sample of pairs ──
for (let i = 0; i < 12; i++) {
  const a = pool[i * 7 % pool.length], b = pool[(i * 13 + 5) % pool.length];
  for (const mode of ['business', 'marriage'] as const) {
    const ab = analyzeHeming(a, b, mode), ba = analyzeHeming(b, a, mode);
    assert.equal(ab.score, ba.score, `${mode}: score must not depend on argument order`);
    assert.equal(ab.rating, Math.max(1, Math.min(5, Math.round(3 + ab.score / 2))));
    assert.equal(ab.score, Math.round(ab.factors.reduce((t, f) => t + f.points, 0) * 100) / 100);
    assert.equal(ab.crossTransforms.length, 8);
    for (const x of ab.crossTransforms) {
      const target = x.from === 'A' ? b : a;
      const where = target.palaces.find((p) => p.stars.some((s) => s.name === x.star));
      assert.equal(x.landsIn, where ? where.name.replace(/宫$/, '') : null, `${x.star} location`);
    }
  }
}

// ── 天作之合 (one-way at least) fires when A's 夫妻 star is B's 命宫 star ──
outer: for (const a of pool) for (const b of pool) {
  const fq = majorsIn(a, '夫妻'), mg = majorsIn(b, '命宫');
  if (fq.length && mg.length && fq.some((s) => mg.includes(s))) {
    assert.ok(analyzeHeming(a, b, 'marriage').factors.some((f) => f.step === 2 && /夫妻宫主星/.test(f.finding)));
    break outer;
  }
}

// ── 巨门 in 仆役/兄弟 → business warning ──
const jumen = pool.find((c) => majorsIn(c, '仆役').includes('巨门') || majorsIn(c, '兄弟').includes('巨门'));
assert.ok(jumen, 'pool should contain a 巨门-in-仆役/兄弟 chart');
assert.ok(analyzeHeming(jumen, pool[0], 'business').factors.some((f) => /巨门在(仆役|兄弟)宫/.test(f.finding)));

// ── 廉贞 + 七杀/破军/贪狼 in 夫妻 → step 5 ──
const lz = pool.find((c) => { const f = majorsIn(c, '夫妻'); return f.includes('廉贞') && f.some((s) => ['七杀', '破军', '贪狼'].includes(s)); });
if (lz) assert.ok(analyzeHeming(lz, pool[1], 'marriage').factors.some((f) => f.step === 5));

// ── marriage mode carries 夫妻宫 knowledge; business does not ──
const m = analyzeHeming(pool[3], pool[40], 'marriage');
const b = analyzeHeming(pool[3], pool[40], 'business');
assert.ok(Array.isArray(m.a.fuqiKnowledge));
assert.equal(b.a.fuqiKnowledge, undefined);
assert.ok(m.ratingMeaning.length > 0 && b.ratingMeaning.startsWith(`${b.rating}/5`));

console.log('heming regression passed');

// Birthplace picker resolves a stored id back to its name (exact-id lookup).
{
  const hit = searchBirthplaces('sg-singapore');
  assert.ok(hit.some((b) => b.id === 'sg-singapore'), 'searchBirthplaces should match an exact id');
}
