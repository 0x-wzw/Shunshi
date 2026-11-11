/**
 * Ni Haixia knowledge layer:
 *  - 64-hexagram table agrees with the Python engine's King Wen table (number, composition, trigrams)
 *  - Tianji quote corpus is gated off by default (CC BY-NC-SA) and searchable when enabled
 *  - citations attach to a real calibration
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { HEXAGRAMS } from '../../lib/nihai';
import { niFengshui, niHexagramReading, tianjiCitations } from '../../lib/knowledge/enrich';
import { corpusSize, searchTianji } from '../../lib/knowledge/tianji-quotes';
import { chartFromClock } from '../../lib/ziwei/index';
import { buildZiweiCalibration } from '../../lib/ziwei/calibration';

// ── 64 hexagrams: Ni table vs Python engine ──
const py: Array<{ number: number; name: string; upper: string; lower: string }> = JSON.parse(
  execFileSync('python3', ['-c', [
    'import json',
    'from celestial_computations.hexagram_calculator import HexagramCalculator',
    'h = HexagramCalculator()',
    'print(json.dumps([h.by_number(i).to_dict() for i in range(1, 65)], ensure_ascii=False))',
  ].join('\n')], { env: { ...process.env, PYTHONPATH: 'engine' }, stdio: ['ignore', 'pipe', 'ignore'] }).toString(),
);
assert.equal(HEXAGRAMS.length, 64);
for (const p of py) {
  const n = HEXAGRAMS.find((h) => h.number === p.number);
  assert.ok(n, `Ni table missing #${p.number}`);
  assert.ok(p.name.startsWith(n.composition), `#${p.number}: Python "${p.name}" vs Ni "${n.composition}"`);
  assert.equal(n.upper, p.upper, `#${p.number} upper trigram`);
  assert.equal(n.lower, p.lower, `#${p.number} lower trigram`);
}

const r = niHexagramReading(44, 32);
assert.equal(r.本卦?.name, '姤');
assert.equal(r.变卦?.name, '恒');
assert.match(r.读法, /本卦姤.*变卦恒/);
assert.match(niHexagramReading(1, null).读法, /无变爻/);
assert.ok(niFengshui().entries.some((e) => e.title === '三吉六秀'));

// ── NC gating ──
const { chart } = chartFromClock({ year: 1990, month: 5, day: 20, clockHour: 10 }, 'male');
const cal = buildZiweiCalibration(chart, new Date(Date.UTC(2026, 10, 9)));
delete process.env.SHUNSHI_ENABLE_NC_CONTENT;
const off = tianjiCitations(cal);
assert.equal(off.enabled, false, 'corpus must be off by default');
assert.equal(off.license.commercialUse, false);
assert.equal(off.natal, undefined, 'no quotes leak when disabled');

process.env.SHUNSHI_ENABLE_NC_CONTENT = '1';
assert.equal(corpusSize(), 1848);
const hits = searchTianji(['七杀', '命宫'], { limit: 3, book: '01-stars' });
assert.equal(hits.length, 3);
for (const h of hits) {
  assert.match(h.quote + h.topic, /七杀/);
  assert.match(h.url, /^https:\/\/www\.bilibili\.com\/video\/BV\w+\?p=\d+&t=\d+$/);
}
const on = tianjiCitations(cal);
assert.equal(on.enabled, true);
assert.ok((on.natal?.length ?? 0) > 0, 'natal citations for 七杀 命宫');
assert.ok(on.liuNianJi?.every((q) => q.topic.startsWith('04-sihua')));
delete process.env.SHUNSHI_ENABLE_NC_CONTENT;

console.log('ni knowledge regression passed');

// ── empty 命宫 borrows stars for citations (regression: searched only "命宫" before) ──
{
  const { chart: empty } = chartFromClock({ year: 1990, month: 5, day: 20, clockHour: 10, longitude: 101.6869, timeZone: 'Asia/Kuala_Lumpur' }, 'male');
  const c2 = buildZiweiCalibration(empty, new Date(Date.UTC(2026, 10, 9)));
  assert.equal(c2.natal.mingGong.stars.length, 0, 'KL true-solar 辰时 chart has an empty 命宫');
  assert.deepEqual(c2.natal.mingGong.effectiveStars, ['太阳', '太阴']);
  process.env.SHUNSHI_ENABLE_NC_CONTENT = '1';
  const cit = tianjiCitations(c2);
  assert.ok(cit.natal!.length > 0 && cit.natal!.every((q) => /太阳|太阴/.test(q.topic + q.quote)), 'citations follow borrowed stars');
  delete process.env.SHUNSHI_ENABLE_NC_CONTENT;
  console.log('ni knowledge borrowed-star regression passed');
}
