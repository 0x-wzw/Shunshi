/**
 * 倪海厦《天纪 · 紫微斗数》 quotation corpus — 1,848 short quotes, each with the second it was
 * said in the source video (vendored from ziwei-doushu docs/tianji-ziwei, knowledge/tianji-ziwei/).
 *
 * LICENCE: CC BY-NC-SA 4.0 — non-commercial only; copyright in the lectures remains with the
 * rights holder. Serving is therefore OFF unless SHUNSHI_ENABLE_NC_CONTENT=1. Turn it on only
 * for non-commercial deployments (research, personal use). Every result carries its licence
 * and a timestamped source link.
 */

import 'server-only';
import { readFileSync } from 'node:fs';
import path from 'node:path';

export interface TianjiQuote {
  quote: string;
  /** Topic path from the corpus outline, e.g. "01-stars › 紫微（北斗 · 帝星）" */
  topic: string;
  t: string;
  url: string;
}

export const TIANJI_LICENSE = {
  license: 'CC BY-NC-SA 4.0',
  attribution: '倪海厦《天纪》紫微斗数部分 · 整理：Renhuai123/ziwei-doushu docs/tianji-ziwei',
  commercialUse: false,
} as const;

export function ncContentEnabled(): boolean {
  return process.env.SHUNSHI_ENABLE_NC_CONTENT === '1';
}

interface Row {
  book: string; h2: string; h3: string; quote: string; t_hms: string; bvid: string; part: number; hay: string;
}

let rows: Row[] | null = null;
function load(): Row[] {
  if (rows) return rows;
  const file = path.join(process.cwd(), 'knowledge', 'tianji-ziwei', 'entries.jsonl');
  rows = readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => {
    const r = JSON.parse(l) as Omit<Row, 'hay'>;
    return { ...r, hay: `${r.h2} ${r.h3} ${r.quote}` };
  });
  return rows;
}

const seconds = (hms: string) => hms.split(':').reduce((a, x) => a * 60 + Number(x), 0);

/**
 * Rank quotes by how many of `terms` they mention (heading matches weigh double).
 * `book` narrows to an outline volume: 01-stars, 02-palaces, 03-patterns, 04-sihua, 07-methodology…
 */
export function searchTianji(terms: string[], opts: { limit?: number; book?: string } = {}): TianjiQuote[] {
  const wanted = terms.map((t) => t.replace(/宫$/, '')).filter(Boolean);
  if (!wanted.length) return [];
  const scored: Array<{ r: Row; s: number }> = [];
  for (const r of load()) {
    if (opts.book && !r.book.startsWith(opts.book)) continue;
    let s = 0;
    for (const w of wanted) {
      if (`${r.h2}${r.h3}`.includes(w)) s += 2;
      if (r.quote.includes(w)) s += 1;
    }
    if (s > 0) scored.push({ r, s });
  }
  scored.sort((a, b) => b.s - a.s || a.r.quote.length - b.r.quote.length);
  return scored.slice(0, opts.limit ?? 5).map(({ r }) => ({
    quote: r.quote,
    topic: [r.book, r.h2, r.h3].filter(Boolean).join(' › '),
    t: r.t_hms,
    url: `https://www.bilibili.com/video/${r.bvid}?p=${r.part}&t=${seconds(r.t_hms)}`,
  }));
}

export function corpusSize(): number {
  return load().length;
}
