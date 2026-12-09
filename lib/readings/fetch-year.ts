/**
 * On-demand fetch + index of one dataset year, for deployments that ship without data/readings
 * (Vercel: the indexed dataset is ~520 MB, over the 250 MB function limit).
 *
 * On a miss, downloads year-YYYY.jsonl.zst (~2 MB) from the upstream release, verifies it
 * against the release MANIFEST (SHA-256 + chart count) and re-chunks it into monthly zstd
 * files — the same layout scripts/readings/fetch.mjs writes — under a writable cache dir
 * (default <os.tmpdir()>/shunshi-readings/v4). ~9 s and ~9 MB per year, once per instance;
 * Vercel's 512 MB /tmp holds ~50 years.
 * Concurrent requests for the same year share one fetch. Disable with SHUNSHI_READINGS_FETCH=0.
 */

import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { access, mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { Readable } from 'node:stream';
import zlib from 'node:zlib';

export const RELEASE = 'https://github.com/Renhuai123/ziwei-doushu/releases/download/v4.0-13d';
const WINDOW_LOG = 27; // upstream files need a 128 MB decode window
// Output window 16 MB, not 128 MB: peak RSS ~450 MB instead of ~1.25 GB (fits a 1–2 GB
// function), at ~9 MB vs ~7 MB per indexed year. Readers decode either (windowLogMax 27).
const OUT_WINDOW_LOG = 24;
const DONE = '.complete';

type Fetch = (url: string) => Promise<Response>;
interface ManifestEntry { year: number; sha256: string; charts: number }

export function fetchEnabled(): boolean {
  return process.env.SHUNSHI_READINGS_FETCH !== '0';
}

export function cacheDir(): string {
  return path.resolve(process.env.SHUNSHI_READINGS_CACHE_DIR || path.join(tmpdir(), 'shunshi-readings'), 'v4');
}

let manifest: Promise<Map<number, ManifestEntry>> | null = null;
function loadManifest(fetchImpl: Fetch): Promise<Map<number, ManifestEntry>> {
  manifest ??= (async () => {
    const res = await fetchImpl(`${RELEASE}/MANIFEST.json`);
    if (!res.ok) throw new Error(`MANIFEST.json → HTTP ${res.status}`);
    const m = (await res.json()) as { files: ManifestEntry[] };
    return new Map(m.files.map((f) => [f.year, f]));
  })().catch((e) => { manifest = null; throw e; });
  return manifest;
}

/** Test hook: forget the cached manifest. */
export function resetManifestCache() { manifest = null; }

const zstdOut = () => zlib.createZstdCompress({
  params: {
    [zlib.constants.ZSTD_c_compressionLevel]: 9,
    [zlib.constants.ZSTD_c_windowLog]: OUT_WINDOW_LOG,
    [zlib.constants.ZSTD_c_enableLongDistanceMatching]: 1,
  },
});

/**
 * Split a year file (zstd JSONL, rows sorted by month) into <outDir>/MM.jsonl.zst.
 * One compressor open at a time (rows arrive month by month).
 */
export async function indexYearBuffer(src: Buffer, outDir: string): Promise<number> {
  await mkdir(outDir, { recursive: true });
  const input = Readable.from([src]).pipe(zlib.createZstdDecompress({
    params: { [zlib.constants.ZSTD_d_windowLogMax]: WINDOW_LOG },
  }));
  const rl = readline.createInterface({ input, crlfDelay: Infinity });
  const seen = new Set<number>();
  type Writer = { m: number; z: zlib.ZstdCompress; done: Promise<void> };
  let cur = null as Writer | null;
  const close = async () => { const w = cur; cur = null; if (w) { w.z.end(); await w.done; } };
  let n = 0;
  for await (const line of rl) {
    if (!line) continue;
    const at = line.indexOf('"m":');
    const m = Number(line.slice(at + 4, line.indexOf(',', at)));
    if (!Number.isInteger(m) || m < 1 || m > 12) throw new Error(`unparseable month in line: ${line.slice(0, 80)}`);
    if (cur?.m !== m) {
      await close();
      if (seen.has(m)) throw new Error(`year file not sorted by month (month ${m} reappears)`);
      seen.add(m);
      const z = zstdOut();
      const file = createWriteStream(path.join(outDir, `${String(m).padStart(2, '0')}.jsonl.zst`));
      z.pipe(file);
      cur = { m, z, done: new Promise((res, rej) => { file.on('finish', res); file.on('error', rej); z.on('error', rej); }) };
    }
    const w = cur as Writer;
    if (!w.z.write(line + '\n')) await new Promise((r) => w.z.once('drain', r));
    n++;
  }
  await close();
  return n;
}

const exists = (p: string) => access(p).then(() => true, () => false);

async function fetchAndIndex(year: number, root: string, fetchImpl: Fetch): Promise<void> {
  const entry = (await loadManifest(fetchImpl)).get(year);
  if (!entry) throw new Error(`year ${year} is not in the dataset release`);
  const res = await fetchImpl(`${RELEASE}/year-${year}.jsonl.zst`);
  if (!res.ok) throw new Error(`year-${year}.jsonl.zst → HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const digest = createHash('sha256').update(buf).digest('hex');
  if (digest !== entry.sha256) throw new Error(`year ${year}: sha256 mismatch`);

  await mkdir(root, { recursive: true });
  const staging = path.join(root, `.staging-${year}-${randomBytes(4).toString('hex')}`);
  try {
    const n = await indexYearBuffer(buf, staging);
    if (n !== entry.charts) throw new Error(`year ${year}: indexed ${n} charts, manifest says ${entry.charts}`);
    await writeFile(path.join(staging, DONE), JSON.stringify({ sha256: entry.sha256, charts: n, indexedAt: new Date().toISOString() }));
    const final = path.join(root, String(year));
    await rm(final, { recursive: true, force: true });
    await rename(staging, final);
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
}

const inflight = new Map<string, Promise<void>>();

// One index job at a time per process: each peaks at ~450 MB, and one instance can serve
// concurrent cold requests for different years (Vercel fluid compute). Same-year callers
// already share a job via `inflight`; other years queue behind it.
let indexQueue: Promise<unknown> = Promise.resolve();
function serialized<T>(job: () => Promise<T>): Promise<T> {
  const run = indexQueue.then(job, job);
  indexQueue = run.catch(() => undefined);
  return run;
}

/**
 * Ensure `year` is indexed under `root` (default: cacheDir()). Resolves once the monthly files
 * exist; rejects if the download, verification or indexing fails.
 */
export async function ensureYear(year: number, root: string = cacheDir(), fetchImpl: Fetch = fetch): Promise<string> {
  if (await exists(path.join(root, String(year), DONE))) return root;
  const key = `${root}|${year}`;
  let p = inflight.get(key);
  if (!p) {
    p = serialized(async () => {
      // Another queued job may have produced this year while we waited.
      if (!(await exists(path.join(root, String(year), DONE)))) await fetchAndIndex(year, root, fetchImpl);
    }).finally(() => inflight.delete(key));
    inflight.set(key, p);
  }
  await p;
  return root;
}
