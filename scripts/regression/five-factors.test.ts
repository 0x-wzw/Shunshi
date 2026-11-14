/**
 * 一命二相三风水四积阴德五读书: 罗盘 geometry, 坐向 / 宅命相配, 五形 相, 功过格, 读书, profile,
 * and the location-pin true-solar refinement of the asking moment.
 */
import assert from 'node:assert/strict';
import {
  dushuFactor, favoured, fengshuiFactor, fiveProfile, mingFactor, mountainAt, MOUNTAINS_24, smoothHeading,
  trigramAt, xiangFactor, yindeFactor, zuoXiang, MERIT_ITEMS,
} from '../../lib/divination/five';
import { kuaReading } from '../../lib/divination/kua';
import { divinationReading } from '../../lib/divination/reading';
import { parseChartRequest } from '../../lib/shunshi/input';
import { BirthInputError } from '../../lib/time/birth-moment';

// ── 罗盘: 二十四山 (15° each, 子 centred on N) and 后天八卦 sectors (45°) ──
assert.equal(MOUNTAINS_24.length, 24);
assert.equal(mountainAt(0).name, '子');
assert.equal(mountainAt(7.4).name, '子');
assert.equal(mountainAt(7.6).name, '癸');
assert.equal(mountainAt(352.6).name, '子');
assert.equal(mountainAt(352.4).name, '壬');
assert.equal(mountainAt(180).name, '午');
assert.equal(mountainAt(45).name, '艮');
assert.equal(mountainAt(225).name, '坤');
assert.equal(mountainAt(-90).name, '酉', 'negative angles normalise');
assert.equal(trigramAt(0), '坎');
assert.equal(trigramAt(22.4), '坎');
assert.equal(trigramAt(22.6), '艮');
assert.equal(trigramAt(90), '震');
assert.equal(trigramAt(135), '巽');
assert.equal(trigramAt(180), '离');
assert.equal(trigramAt(270), '兑');
assert.equal(trigramAt(315), '乾');
// the four 维 mountains sit inside their own trigram sector
for (const [m, t] of [['艮', '艮'], ['巽', '巽'], ['坤', '坤'], ['乾', '乾']] as const) {
  assert.equal(trigramAt(MOUNTAINS_24.indexOf(m) * 15), t);
}

// ── smoothing takes the short way round ──
assert.equal(smoothHeading(null, 370), 10);
assert.equal(Math.round(smoothHeading(350, 10, 0.5)), 0);
assert.equal(Math.round(smoothHeading(10, 350, 0.5)), 0);

// ── 坐向 ──
const s = zuoXiang(180);
assert.equal(s.label, '坐子向午');
assert.equal(s.sittingTrigram, '坎');
assert.equal(s.houseGroup, '东四宅');
assert.equal(zuoXiang(135).sittingTrigram, '乾');
assert.equal(zuoXiang(135).houseGroup, '西四宅');

// ── 三风水: 坎命 (1990 male, 东四命) ──
const kan = kuaReading(1990, 'male');
assert.equal(kan.trigram, '坎');
const south = fengshuiFactor(kan, 180);
assert.equal(south.facingStar, '延年');
assert.equal(south.score, 90, '宅命相配 +20, 延年 +20');
const se = fengshuiFactor(kan, 135);
assert.equal(se.facingStar, '生气');
assert.equal(se.score, 60, '西四宅 −20, 生气 +30');
assert.equal(fengshuiFactor(kan, null).score, null);
assert.match(fengshuiFactor(kan, 225).details.join(), /宜将书桌或座位改向生气方/);

// ── 二相 ──
assert.equal(favoured('金', '偏弱', '土'), true, '土生金 helps a weak 金');
assert.equal(favoured('金', '偏强', '土'), false);
assert.equal(xiangFactor('金', '偏弱').score, null);
assert.equal(xiangFactor('金', '偏弱', '土').score, 80);
assert.equal(xiangFactor('金', '偏弱', '土', '土').score, 90, '越纯越贵');
assert.equal(xiangFactor('金', '偏强', '土').score, 40);
assert.equal(xiangFactor('金', '偏弱', '土', '火').score, 60);

// ── 四积阴德 ──
assert.equal(yindeFactor([]).score, 0);
assert.equal(yindeFactor(MERIT_ITEMS.slice(0, 4).map((m) => m.id)).score, 50);
assert.equal(yindeFactor(['not-an-item']).score, 0);

// ── 五读书 ──
const d = dushuFactor({
  wenchang: { palace: '命宫', brightness: '庙' },
  wenqu: { palace: '迁移', brightness: '陷' },
  huake: { star: '太阴', palace: '官禄' },
  yin: 2,
  hoursPerWeek: 8,
});
assert.equal(d.score, 95, '40 +15 +5 +10 +10 +15');
assert.equal(dushuFactor({ yin: 0 }).score, 40);

// ── 一命 ──
const m = mingFactor({ elements: { 木: 2, 火: 0, 土: 4, 金: 2, 水: 0 }, support: 6, patternLevels: { excellent: 2, good: 2, neutral: 0, caution: 1 } });
assert.equal(m.score, 67, 'balance 58, structure 76 → 67');
assert.match(m.headline, /五行缺火、水/);

// ── profile: proverb-order weights 5,4,3,2,1; agency = mean of 风水/阴德/读书 ──
const prof = fiveProfile([m, xiangFactor('金', '偏弱', '土'), south, yindeFactor([]), d]);
assert.equal(prof.completed, 5);
assert.equal(prof.overall, Math.round((67 * 5 + 80 * 4 + 90 * 3 + 0 * 2 + 95 * 1) / 15));
assert.equal(prof.agency, Math.round((90 + 0 + 95) / 3));
assert.equal(fiveProfile([mingFactor({ elements: { 木: 1, 火: 1, 土: 2, 金: 2, 水: 2 }, support: 4, patternLevels: { excellent: 0, good: 0, neutral: 0, caution: 0 } }), xiangFactor('金', '偏弱')]).completed, 1);

// ── location pin: asking moment in local true solar time ──
const base = { year: 1990, month: 5, day: 20, clockHour: 10, gender: 'male', birthplace: 'my-kuala-lumpur', question: 'career move', targetDate: '2026-11-14T13:30' };
const plain = divinationReading(parseChartRequest(base));
assert.equal(plain.ask, null);
assert.equal(plain.moment.target.shichen, '未时', 'clock 13:30 → 未');
const pinned = divinationReading(parseChartRequest({ ...base, askLongitude: 101.6869, askUtcOffsetMinutes: 480 }));
assert.ok(pinned.ask);
assert.equal(pinned.ask!.shichen, '午时', 'KL clock 13:30 is ~12:32 true solar (−73 min longitude, +15.6 min EoT) → 午');
assert.equal(pinned.ask!.trueSolar, '2026-11-14 12:32');
assert.equal(pinned.moment.target.shichen, '午时');
assert.ok(pinned.ask!.correctionMinutes < -50 && pinned.ask!.correctionMinutes > -80);
assert.throws(() => parseChartRequest({ ...base, askLongitude: 101.7 }), BirthInputError, 'offset required with longitude');
assert.throws(() => parseChartRequest({ ...base, askLongitude: 190, askUtcOffsetMinutes: 480 }), BirthInputError);

// chart-derived 五因 inputs are present
assert.ok(pinned.five.ming.patternLevels);
assert.equal(typeof pinned.five.dushu.yin, 'number');
assert.ok(pinned.five.dushu.wenchang?.palace);

console.log('five factors regression passed');
