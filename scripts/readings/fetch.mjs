#!/usr/bin/env node
/**
 * Fetch the ziwei-doushu v4.0 interpretation dataset and index it for fast lookup.
 *
 *   npm run readings:fetch -- --years 1975-1995
 *   npm run readings:fetch -- --years 1990,2001 --dir /srv/shunshi/readings
 *   npm run readings:fetch -- --all            # 77 years, ~161 MB download, ~240 MB indexed
 *
 * Source: https://github.com/Renhuai123/ziwei-doushu/releases/tag/v4.0-13d (CC BY 4.0;
 * embedded 《天纪》 quotations are CC BY-NC-SA — see THIRD_PARTY_NOTICES.md).
 *
 * Each upstream year file (~2 MB zstd, ~740 MB raw JSONL, one chart per line, 17.5k charts)
 * is SHA-256-verified against the release MANIFEST, then re-chunked into 12 monthly zstd
 * files (~60 MB raw each) so a lookup decompresses one month (~0.3 s) instead of a year
 * (~7 s worst case). Output: <dir>/v4/<YYYY>/<MM>.jsonl.zst + <dir>/v4/manifest.json.
 */

import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, readFile, rm, writeFile, stat } from 'node:fs/promises';
import path from 'node:path';
import readline from 'node:readline';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import zlib from 'node:zlib';

const RELEASE = 'https://github.com/Renhuai123/ziwei-doushu/releases/download/v4.0-13d';
const WINDOW_LOG = 27;

function parseArgs(argv) {
  const out = { dir: process.env.SHUNSHI_READINGS_DIR || 'data/readings', years: [], force: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--dir') out.dir = argv[++i];
    else if (a === '--all') out.all = true;
    else if (a === '--force') out.force = true;
    else if (a === '--years') {
      for (const part of String(argv[++i]).split(',')) {
        const [lo, hi] = part.split('-').map(Number);
        if (!Number.isInteger(lo)) throw new Error(`bad --years part: ${part}`);
        for (let y = lo; y <= (Number.isInteger(hi) ? hi : lo); y++) out.years.push(y);
      }
    } else throw new Error(`unknown argument: ${a}`);
  }
  if (!out.all && !out.years.length) throw new Error('pass --years 1990 | 1985-1995 | 1990,2001 or --all');
  return out;
}

async function download(url, dest) {
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok || !res.body) throw new Error(`${url} → HTTP ${res.status}`);
  await pipeline(Readable.fromWeb(res.body), createWriteStream(dest));
}

async function sha256(file) {
  const h = createHash('sha256');
  for await (const chunk of createReadStream(file)) h.update(chunk);
  return h.digest('hex');
}

const zstdOut = () => zlib.createZstdCompress({
  params: {
    [zlib.constants.ZSTD_c_compressionLevel]: 9,
    [zlib.constants.ZSTD_c_windowLog]: WINDOW_LOG,
    [zlib.constants.ZSTD_c_enableLongDistanceMatching]: 1,
  },
});

async function indexYear(src, outDir) {
  await mkdir(outDir, { recursive: true });
  const writers = new Map();
  const counts = new Map();
  const input = createReadStream(src).pipe(zlib.createZstdDecompress({
    params: { [zlib.constants.ZSTD_d_windowLogMax]: WINDOW_LOG },
  }));
  const rl = readline.createInterface({ input, crlfDelay: Infinity });
  for await (const line of rl) {
    if (!line) continue;
    const m = Number(line.slice(line.indexOf('"m":') + 4, line.indexOf(',', line.indexOf('"m":'))));
    if (!Number.isInteger(m) || m < 1 || m > 12) throw new Error(`unparseable month in line: ${line.slice(0, 80)}`);
    let w = writers.get(m);
    if (!w) {
      const z = zstdOut();
      const file = createWriteStream(path.join(outDir, `${String(m).padStart(2, '0')}.jsonl.zst`));
      z.pipe(file);
      w = { z, done: new Promise((res, rej) => { file.on('finish', res); file.on('error', rej); }) };
      writers.set(m, w);
    }
    if (!w.z.write(line + '\n')) await new Promise((r) => w.z.once('drain', r));
    counts.set(m, (counts.get(m) ?? 0) + 1);
  }
  for (const w of writers.values()) { w.z.end(); await w.done; }
  return [...counts.values()].reduce((a, b) => a + b, 0);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const root = path.join(args.dir, 'v4');
  await mkdir(root, { recursive: true });

  const manifest = JSON.parse(await (await fetch(`${RELEASE}/MANIFEST.json`)).text());
  const byYear = new Map(manifest.files.map((f) => [f.year, f]));
  const years = args.all ? [...byYear.keys()] : args.years;

  const localPath = path.join(root, 'manifest.json');
  let local = { releaseTag: manifest.releaseTag, contentVersion: manifest.contentVersion, license: manifest.license, years: {} };
  try {
    const prev = JSON.parse(await readFile(localPath, 'utf8'));
    if (prev.contentVersion === manifest.contentVersion) local = prev;
  } catch { /* first run */ }

  for (const year of years) {
    const f = byYear.get(year);
    if (!f) { console.warn(`  - ${year}: not in release (covers ${manifest.years})`); continue; }
    if (!args.force && local.years[year]?.sha256 === f.sha256) { console.log(`  = ${year}: already indexed`); continue; }
    const tmp = path.join(root, `.year-${year}.jsonl.zst`);
    const t0 = Date.now();
    await download(`${RELEASE}/year-${year}.jsonl.zst`, tmp);
    const digest = await sha256(tmp);
    if (digest !== f.sha256) { await rm(tmp, { force: true }); throw new Error(`${year}: sha256 mismatch (${digest} ≠ ${f.sha256})`); }
    const n = await indexYear(tmp, path.join(root, String(year)));
    await rm(tmp, { force: true });
    if (n !== f.charts) throw new Error(`${year}: indexed ${n} charts, manifest says ${f.charts}`);
    local.years[year] = { sha256: f.sha256, charts: n, indexedAt: new Date().toISOString() };
    await writeFile(localPath, JSON.stringify(local, null, 1));
    let size = 0;
    for (let m = 1; m <= 12; m++) size += (await stat(path.join(root, String(year), `${String(m).padStart(2, '0')}.jsonl.zst`))).size;
    console.log(`  ✓ ${year}: ${n} charts, ${(size / 1e6).toFixed(1)} MB indexed, ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  }
  console.log(`done → ${root}`);
}

main().catch((e) => { console.error(e.message ?? e); process.exit(1); });
