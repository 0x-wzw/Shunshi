/**
 * v4.0 dataset reader — hermetic: builds a synthetic indexed month in a temp dir in the same
 * format scripts/readings/fetch.mjs writes (monthly zstd JSONL, long-window), so CI needs no
 * download. Covers key format, topic selection, not-indexed handling, engine-drift guard,
 * and question → topic routing.
 */
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { getReading, readingKey, ReadingsUnavailableError, topicsForQuestion } from '../../lib/readings/index';
import { readingsForChart } from '../../lib/readings/for-chart';
import { chartFromClock } from '../../lib/ziwei/index';

const root = mkdtempSync(path.join(tmpdir(), 'shunshi-readings-'));
const dir = path.join(root, 'v4');
process.env.SHUNSHI_READINGS_DIR = root;
process.env.SHUNSHI_READINGS_FETCH = '0'; // hermetic: on-demand fetch is covered by readings-fetch.test.ts

function row(key: string, ms: string | null) {
  const [y, m, d, h, g] = key.split('-');
  return JSON.stringify({
    k: key, y: +y, m: +m, d: +d, h: +h, g, ms,
    t: { career: 7, wealth: 6 },
    c: { career: `career:${key}`, wealth: `wealth:${key}` },
  });
}

async function main() {
  // 1990-05: real chart for 1990-05-20 巳时 male has 七杀 in 命宫; 1990-05-21 deliberately mislabelled.
  mkdirSync(path.join(dir, '1990'), { recursive: true });
  const lines = [
    row('1990-05-19-5-male', '天府'),
    row('1990-05-20-5-male', '七杀'),
    row('1990-05-20-5-female', '天相'),
    row('1990-05-21-5-male', '紫微'),
  ].join('\n') + '\n';
  writeFileSync(
    path.join(dir, '1990', '05.jsonl.zst'),
    zlib.zstdCompressSync(Buffer.from(lines), {
      params: { [zlib.constants.ZSTD_c_windowLog]: 27, [zlib.constants.ZSTD_c_enableLongDistanceMatching]: 1 },
    }),
  );

  assert.equal(readingKey(1990, 5, 20, 5, 'male'), '1990-05-20-5-male', 'zero-padded key matches dataset');

  const r = await getReading({ year: 1990, month: 5, day: 20 }, 5, 'male', ['career'], dir);
  assert.ok(r);
  assert.equal(r.key, '1990-05-20-5-male');
  assert.equal(r.mainStar, '七杀');
  assert.deepEqual(Object.keys(r.topics), ['career'], 'only requested topics returned');
  assert.equal(r.topics.career, 'career:1990-05-20-5-male');

  const again = await getReading({ year: 1990, month: 5, day: 20 }, 5, 'male', ['wealth'], dir);
  assert.equal(again?.topics.wealth, 'wealth:1990-05-20-5-male', 'cached record serves other topics');

  assert.equal(await getReading({ year: 1990, month: 5, day: 22 }, 5, 'male', ['career'], dir), null, 'absent key → null');
  await assert.rejects(getReading({ year: 1991, month: 1, day: 1 }, 0, 'male', ['career'], dir), ReadingsUnavailableError);

  // ── readingsForChart: real engine chart, drift guard, availability ──
  const ok = chartFromClock({ year: 1990, month: 5, day: 20, clockHour: 10 }, 'male');
  const res = await readingsForChart(ok.chart, ok.moment, ['career', 'wealth']);
  assert.equal(res.status, 'ok');
  assert.deepEqual(res.warnings, [], 'dataset 命宫 star matches engine');
  assert.deepEqual(res.readings?.map((x) => x.topic), ['career', 'wealth']);
  assert.equal(res.readings?.[0].palace, '官禄');
  assert.equal(res.attribution.license, 'CC BY 4.0');

  const drift = chartFromClock({ year: 1990, month: 5, day: 21, clockHour: 10 }, 'male');
  const dres = await readingsForChart(drift.chart, drift.moment, ['career']);
  assert.equal(dres.status, 'ok');
  assert.match(dres.warnings.join(' '), /Engine drift: dataset recorded 命宫 紫微/);

  const missing = chartFromClock({ year: 1991, month: 3, day: 3, clockHour: 10 }, 'male');
  const mres = await readingsForChart(missing.chart, missing.moment, ['career']);
  assert.equal(mres.status, 'not-indexed');
  assert.match(mres.hint ?? '', /readings:fetch -- --years 1991/);

  const old = chartFromClock({ year: 1949, month: 3, day: 3, clockHour: 10 }, 'male');
  assert.equal((await readingsForChart(old.chart, old.moment, ['career'])).status, 'out-of-range');

  // ── question routing ──
  assert.deepEqual(topicsForQuestion('Should I take the listed subsidiary MD role?'), ['career']);
  assert.deepEqual(topicsForQuestion('收购这家公司并组建团队'), ['career', 'wealth', 'friends']);
  assert.deepEqual(topicsForQuestion('Relocate the family to Singapore and buy a house?'), ['move', 'home']);
  assert.deepEqual(topicsForQuestion('hmm'), ['career', 'wealth'], 'fallback');

  rmSync(root, { recursive: true, force: true });
  console.log('readings regression passed');
}

main().catch((e) => { rmSync(root, { recursive: true, force: true }); console.error(e); process.exit(1); });
