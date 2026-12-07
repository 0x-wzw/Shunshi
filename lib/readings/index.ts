/**
 * Interpretation readings — lookup into the ziwei-doushu v4.0 dataset (674,976 charts × 13 topics).
 *
 * Data is indexed into monthly zstd chunks, either ahead of time by `npm run readings:fetch`
 * (scripts/readings/fetch.mjs, into SHUNSHI_READINGS_DIR) or, for a year that is missing there,
 * on first request by ./fetch-year (into a writable cache dir — how Vercel serves it). A lookup
 * decompresses one month (~60 MB, ~0.3 s) and scans for the chart key; results are LRU-cached.
 * Nothing is bundled in the repo.
 *
 * Licence: dataset CC BY 4.0 (attribution required). 《天纪》 quotations embedded in the text
 * are CC BY-NC-SA 4.0 and NOT cleared for commercial use — see THIRD_PARTY_NOTICES.md.
 */

import 'server-only';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import zlib from 'node:zlib';

const zstdDecompress = promisify(zlib.zstdDecompress);
const WINDOW_LOG = 27;

export { READING_TOPICS, TOPIC_LABELS, type ReadingTopic } from './topics';
import { READING_TOPICS, type ReadingTopic } from './topics';
import { cacheDir, ensureYear, fetchEnabled } from './fetch-year';

export const DATASET_ATTRIBUTION = {
  name: 'ziwei-doushu interpretation dataset v4.0',
  source: 'https://github.com/Renhuai123/ziwei-doushu/releases/tag/v4.0-13d',
  license: 'CC BY 4.0',
  caveat: '《天纪》 quotations inside the readings are CC BY-NC-SA 4.0 — not cleared for commercial use.',
} as const;

export interface ReadingRecord {
  key: string;
  /** First major star of the 命宫 as the dataset recorded it (null = empty palace). */
  mainStar: string | null;
  /** Character count per topic. */
  chars: Partial<Record<ReadingTopic, number>>;
  topics: Partial<Record<ReadingTopic, string>>;
}

export class ReadingsUnavailableError extends Error {
  constructor(public readonly year: number, dir: string, reason?: string) {
    super(reason
      ? `readings for ${year} could not be downloaded (${reason}) — try again shortly`
      : `readings for ${year} not indexed in ${dir} — run: npm run readings:fetch -- --years ${year}`);
    this.name = 'ReadingsUnavailableError';
  }
}

export function readingsDir(): string {
  return path.resolve(process.env.SHUNSHI_READINGS_DIR || 'data/readings', 'v4');
}

export function readingKey(year: number, month: number, day: number, branch: number, gender: 'male' | 'female'): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}-${branch}-${gender}`;
}

// Small LRU of full records; months are not cached (≈60 MB each).
const CACHE_MAX = 256;
const cache = new Map<string, ReadingRecord | null>();
function remember(key: string, v: ReadingRecord | null) {
  cache.set(key, v);
  if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value as string);
}

/**
 * Look up the dataset reading for a chart. `date` is the Zi Wei charting date (after the
 * late-Zi rule) and `branch` the 时辰 index — exactly what generateChart received.
 * Returns null when the chart is absent from an indexed month (should not happen 1950–2026).
 */
export async function getReading(
  date: { year: number; month: number; day: number },
  branch: number,
  gender: 'male' | 'female',
  topics: readonly ReadingTopic[] = READING_TOPICS,
  dir: string = readingsDir(),
): Promise<ReadingRecord | null> {
  const key = readingKey(date.year, date.month, date.day, branch, gender);
  const cacheKey = `${dir}|${key}`;
  let full = cache.get(cacheKey);
  if (full === undefined) {
    const file = path.join(dir, String(date.year), `${String(date.month).padStart(2, '0')}.jsonl.zst`);
    let buf = await readFile(file).catch(() => null);
    if (!buf && dir === readingsDir() && fetchEnabled()) {
      // Not pre-indexed: fetch this year into the writable cache (Vercel ships without data).
      const cache = cacheDir();
      try {
        await ensureYear(date.year, cache);
      } catch (e) {
        throw new ReadingsUnavailableError(date.year, cache, e instanceof Error ? e.message : String(e));
      }
      buf = await readFile(path.join(cache, String(date.year), path.basename(file))).catch(() => null);
    }
    if (!buf) throw new ReadingsUnavailableError(date.year, dir);
    const text = (await zstdDecompress(buf, { params: { [zlib.constants.ZSTD_d_windowLogMax]: WINDOW_LOG } })).toString('utf8');
    const needle = `{"k":"${key}"`;
    const at = text.indexOf(needle);
    if (at < 0) {
      full = null;
    } else {
      const end = text.indexOf('\n', at);
      const row = JSON.parse(text.slice(at, end < 0 ? undefined : end)) as {
        k: string; ms: string | null; t: Record<string, number>; c: Record<string, string>;
      };
      full = { key: row.k, mainStar: row.ms, chars: row.t, topics: row.c };
    }
    remember(cacheKey, full);
  }
  if (!full) return null;
  const pick = <T,>(o: Partial<Record<ReadingTopic, T>>) =>
    Object.fromEntries(topics.filter((t) => o[t] !== undefined).map((t) => [t, o[t]])) as Partial<Record<ReadingTopic, T>>;
  return { key: full.key, mainStar: full.mainStar, chars: pick(full.chars), topics: pick(full.topics) };
}

/**
 * Route a free-text decision question to reading topics (EN + ZH keywords).
 * Returns domain-specific topics only (never 'overview'); falls back to career + wealth.
 */
export function topicsForQuestion(question: string): ReadingTopic[] {
  const q = question.toLowerCase();
  const rules: Array<[ReadingTopic, RegExp]> = [
    ['career', /career|job|role|promot|ceo|\bmd\b|director|board|business|company|subsidiary|事业|工作|职|升|官|创业|公司/],
    ['wealth', /money|invest|capital|fund|deal|acqui|valuation|salary|income|price|cash|财|钱|投资|收购|融资|收入/],
    ['love', /marr|spouse|partner(ship)?\b(?!.*(business|co-?found))|relationship|wife|husband|婚|夫妻|感情|配偶/],
    ['friends', /team|hire|hiring|staff|co-?found|network|client|alliance|partner|人脉|团队|合伙|员工|客户/],
    ['move', /move|relocat|abroad|overseas|travel|expan|migrat|出国|迁|搬|外派|海外/],
    ['home', /property|house|real estate|land|office|home|房|地产|田宅|置业/],
    ['health', /health|ill|surgery|stress|burnout|健康|病|手术/],
    ['parents', /boss|chairman|superior|regulator|government|licen|上司|长辈|政府|监管/],
    ['children', /child|son|daughter|successor|subordinate|子女|孩子|接班/],
  ];
  const hits = rules.filter(([, re]) => re.test(q)).map(([t]) => t);
  return hits.length ? [...new Set(hits)] : ['career', 'wealth'];
}
