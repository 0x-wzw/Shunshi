/** Interface: Qimen (where/when) + Liuyao (whether) compose with the existing 六格 verdict. */
import assert from 'node:assert/strict';
import { timingActionInterface } from '../../lib/interface';
import { VERDICT_GRID } from '../../lib/divination/verdict';

const input = {
  qimen: { year: 2026, month: 11, day: 30, hour: 6, minute: 12 },
  liuyao: {
    values: [9, 8, 7, 6, 8, 7] as Array<6 | 7 | 8 | 9>,
    dayStem: '甲', dayBranch: '子', monthBranch: '寅',
  },
  question: 'action' as const,
  category: 'career' as const,
  timingScore: 0.8,
  action: 'endorsed' as const,
};

const out = timingActionInterface(input);
assert.equal(out.verdict.key, VERDICT_GRID.endorsed.favourable.key);
assert.equal(out.verdict.title, '顺势而为');
assert.equal(out.qimen.palaces.length, 9);
assert.equal(out.liuyao.lines.length, 6);
assert.ok(out.synthesis.length >= 2);
assert.ok(out.synthesis.some((s) => s.startsWith('奇门：')));
assert.ok(out.synthesis.some((s) => s.startsWith('六爻：')));
assert.ok(out.caveat.includes('不改写既有六格断语'));

// A declined action with unfavourable timing must still map to 静观其变.
const held = timingActionInterface({ ...input, action: 'declined', timingScore: -0.9 });
assert.equal(held.verdict.key, 'hold');

// English locale: synthesis and caveat switch, chart facts stay identical.
const en = timingActionInterface({ ...input, locale: 'en' });
assert.ok(en.synthesis.some((s) => s.startsWith('Qimen:')));
assert.ok(en.synthesis.some((s) => s.startsWith('Liuyao:')));
assert.ok(en.caveat.startsWith('Both layers'));
assert.deepEqual(en.qimen, out.qimen, 'locale does not alter the chart');
assert.deepEqual(en.liuyao, out.liuyao);

// Frozen inputs → identical output.
assert.deepEqual(timingActionInterface(input), out);

console.log('interface OK');
