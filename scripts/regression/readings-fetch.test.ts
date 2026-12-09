/**
 * On-demand dataset fetch (lib/readings/fetch-year.ts) — hermetic: global fetch is stubbed to
 * serve a synthetic release (MANIFEST.json + year-YYYY.jsonl.zst), so CI needs no network.
 * Covers: miss → download → verify → monthly index → lookup; concurrent requests share one
 * download; warm cache skips the network; SHA-256 mismatch and kill switch surface as
 * ReadingsUnavailableError with no partial files left behind; unsorted input is rejected.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';

const root = mkdtempSync(path.join(tmpdir(), 'shunshi-fetch-'));
process.env.SHUNSHI_READINGS_DIR = path.join(root, 'empty'); // nothing pre-indexed
process.env.SHUNSHI_READINGS_CACHE_DIR = path.join(root, 'cache');
delete process.env.SHUNSHI_READINGS_FETCH;

const zst = (s: string) => zlib.zstdCompressSync(Buffer.from(s), {
  params: { [zlib.constants.ZSTD_c_windowLog]: 27, [zlib.constants.ZSTD_c_enableLongDistanceMatching]: 1 },
});
const row = (y: number, m: number, d: number) => {
  const k = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}-5-male`;
  return JSON.stringify({ k, y, m, d, h: 5, g: 'male', ms: '七杀', t: { career: 3 }, c: { career: `career:${k}` } });
};
function yearFile(y: number, months: number[]) {
  return zst(months.flatMap((m) => [row(y, m, 1), row(y, m, 2)]).join('\n') + '\n');
}

const ALL = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const files = new Map<string, Buffer>([
  ['year-1980.jsonl.zst', yearFile(1980, ALL)],
  ['year-1981.jsonl.zst', Buffer.from('tampered')],
  ['year-1982.jsonl.zst', yearFile(1982, [1, 2, 1])],
  ['year-1983.jsonl.zst', yearFile(1983, ALL)],
]);
const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex');
const manifest = {
  files: [
    { year: 1980, sha256: sha(files.get('year-1980.jsonl.zst')!), charts: 24 },
    { year: 1981, sha256: '0'.repeat(64), charts: 24 },
    { year: 1982, sha256: sha(files.get('year-1982.jsonl.zst')!), charts: 6 },
    { year: 1983, sha256: sha(files.get('year-1983.jsonl.zst')!), charts: 24 },
  ],
};

const calls: string[] = [];
let y1980DoneWhen1983Fetched: boolean | null = null;
globalThis.fetch = (async (input: string | URL | Request) => {
  const url = String(input);
  calls.push(url.slice(url.lastIndexOf('/') + 1));
  if (url.endsWith('year-1983.jsonl.zst')) {
    y1980DoneWhen1983Fetched = existsSync(path.join(root, 'cache', 'v4', '1980', '.complete'));
  }
  await new Promise((r) => setTimeout(r, 20));
  if (url.endsWith('/MANIFEST.json')) return new Response(JSON.stringify(manifest));
  const body = files.get(url.slice(url.lastIndexOf('/') + 1));
  return body ? new Response(new Uint8Array(body)) : new Response('nope', { status: 404 });
}) as typeof fetch;

async function main() {
  const { getReading, ReadingsUnavailableError } = await import('../../lib/readings/index');
  const { indexYearBuffer } = await import('../../lib/readings/fetch-year');
  const cache = path.join(root, 'cache', 'v4');

  // Miss → one download shared by concurrent lookups → indexed monthly → served.
  // A concurrent cold request for another year queues behind it (one index job per process).
  const [a, b, c, d] = await Promise.all([
    getReading({ year: 1980, month: 3, day: 1 }, 5, 'male', ['career']),
    getReading({ year: 1980, month: 3, day: 2 }, 5, 'male', ['career']),
    getReading({ year: 1980, month: 12, day: 2 }, 5, 'male', ['career']),
    getReading({ year: 1983, month: 4, day: 1 }, 5, 'male', ['career']),
  ]);
  assert.equal(d?.topics.career, 'career:1983-04-01-5-male');
  assert.equal(y1980DoneWhen1983Fetched, true, 'different years are indexed one at a time, not in parallel');
  assert.equal(a?.topics.career, 'career:1980-03-01-5-male');
  assert.equal(b?.topics.career, 'career:1980-03-02-5-male');
  assert.equal(c?.topics.career, 'career:1980-12-02-5-male');
  assert.deepEqual(calls, ['MANIFEST.json', 'year-1980.jsonl.zst', 'year-1983.jsonl.zst'], 'one manifest + one download per year for 4 concurrent misses');
  assert.equal(readdirSync(path.join(cache, '1980')).filter((f) => f.endsWith('.jsonl.zst')).length, 12, '12 monthly chunks');
  assert.ok(existsSync(path.join(cache, '1980', '.complete')), 'completion marker written');

  // Warm cache: no network.
  calls.length = 0;
  assert.equal((await getReading({ year: 1980, month: 7, day: 1 }, 5, 'male', ['career']))?.key, '1980-07-01-5-male');
  assert.equal(await getReading({ year: 1980, month: 7, day: 9 }, 5, 'male', ['career']), null, 'absent key in fetched year → null');
  assert.deepEqual(calls, [], 'cached year served without fetching');

  // Tampered download → ReadingsUnavailableError, nothing left behind.
  await assert.rejects(
    getReading({ year: 1981, month: 1, day: 1 }, 5, 'male', ['career']),
    (e: unknown) => e instanceof ReadingsUnavailableError && /could not be downloaded \(year 1981: sha256 mismatch\)/.test(e.message),
  );
  assert.ok(!existsSync(path.join(cache, '1981')), 'no partial year dir');
  assert.deepEqual(readdirSync(cache).filter((f) => f.startsWith('.staging')), [], 'staging cleaned up');

  // Year file whose months are out of order is rejected, not silently truncated.
  await assert.rejects(getReading({ year: 1982, month: 1, day: 1 }, 5, 'male', ['career']), /not sorted by month/);
  await assert.rejects(indexYearBuffer(Buffer.from('not zstd'), path.join(root, 'junk')));

  // Kill switch: no fetch, original "not indexed" guidance.
  process.env.SHUNSHI_READINGS_FETCH = '0';
  calls.length = 0;
  await assert.rejects(
    getReading({ year: 1990, month: 1, day: 1 }, 5, 'male', ['career']),
    (e: unknown) => e instanceof ReadingsUnavailableError && /not indexed .* readings:fetch -- --years 1990/.test(e.message),
  );
  assert.deepEqual(calls, [], 'SHUNSHI_READINGS_FETCH=0 never touches the network');

  console.log('readings-fetch: on-demand download, dedupe, cache, integrity and kill switch OK');
}

main().finally(() => rmSync(root, { recursive: true, force: true })).catch((e) => { console.error(e); process.exit(1); });
