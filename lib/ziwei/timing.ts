/**
 * Decision-moment timing for Zi Wei: 大限 → 流年 → 流月 → 流日 → 流时, all evaluated for ONE
 * target moment, plus 〈定杂局〉 decade/year windows and a transparent date-comparison score.
 *
 * Calendar rule: 流年 changes at 正月初一 (lunar new year), not 1 January — the year stem and
 * 虚岁 are taken from the lunar date of the target moment. (The previous calibration used the
 * Gregorian year, which mislabels every decision dated between 1 Jan and Chinese New Year.)
 *
 * The score is a heuristic for ranking candidate dates, not a verdict: 禄/权/科 landing in the
 * decision's palaces (or 命宫) add, 忌 subtracts, weighted by layer (年 > 月 > 日 > 时).
 */

import 'server-only';
import { Solar } from 'lunar-javascript';
import { BRANCHES, STEMS } from './constants';
import { detectDingZa, type DingZaHit } from './patterns-dingza';
import { getDaXianSiHua, getLiuRiSiHua, getLiuShiSiHua, getLiuYueSiHua, getSiHuaByStem } from './sihua';
import { CHILDHOOD_DAXIAN_INDEX } from './yunxian-context';
import type { SiHua, ZiweiChart } from './types';

export interface TargetMoment { year: number; month: number; day: number; hour: number }

export interface Landing {
  type: SiHua;
  star: string;
  palace: string | null;
}

export interface Layer {
  stem: string;
  transforms: Landing[];
}

export interface DecisionTiming {
  target: TargetMoment & { lunar: string; lunarYear: number; shichen: string };
  age: number;
  daXian: (Layer & { ages: [number, number]; palace: string }) | null;
  liuNian: Layer & { year: number; ganzhi: string; palace: string };
  liuYue: Layer & { lunarMonth: number };
  liuRi: Layer | null;
  liuShi: Layer;
  dingZa: { active: DingZaHit[]; upcoming: DingZaHit[] };
}

const ORDER: SiHua[] = ['禄', '权', '科', '忌'];

function land(chart: ZiweiChart, transforms: Record<SiHua, string>): Landing[] {
  return ORDER.map((type) => {
    const star = transforms[type];
    const p = chart.palaces.find((pp) => pp.stars.some((s) => s.name === star));
    return { type, star, palace: p?.name ?? null };
  });
}

export function hourToBranch(hour: number): number {
  return hour === 23 || hour === 0 ? 0 : Math.floor((hour + 1) / 2);
}

/** Wall-clock components of `d` at a fixed UTC offset (default UTC+8). */
export function wallTime(d: Date, offsetMinutes = 480): TargetMoment {
  const t = new Date(d.getTime() + offsetMinutes * 60_000);
  return { year: t.getUTCFullYear(), month: t.getUTCMonth() + 1, day: t.getUTCDate(), hour: t.getUTCHours() };
}

export function decisionTiming(chart: ZiweiChart, target: TargetMoment): DecisionTiming {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const lunar = (Solar as any).fromYmdHms(target.year, target.month, target.day, target.hour, 0, 0).getLunar() as {
    getYear(): number; getMonth(): number; getDay(): number; getDayGan(): string; getYearGan(): string; getYearZhi(): string;
  };
  const ly = lunar.getYear();
  const lmRaw = lunar.getMonth();
  const leap = lmRaw < 0;
  const lm = Math.abs(lmRaw);
  const ld = lunar.getDay();
  const yearStem = STEMS.indexOf(lunar.getYearGan());
  const yearBranch = BRANCHES.indexOf(lunar.getYearZhi());
  const dayStem = STEMS.indexOf(lunar.getDayGan());
  const branch = hourToBranch(target.hour);

  // 虚岁 at the target: lunar-year difference + 1 (same convention as the engine's daXian ages)
  const age = ly - chart.lunarInfo.lunarYear + 1;
  const dxs = chart.daXians;
  const dxIdx = dxs.findIndex((d) => age >= d.startAge && age <= d.endAge);
  const useIdx = dxIdx >= 0 ? dxIdx : (dxs.length && age < dxs[0].startAge ? CHILDHOOD_DAXIAN_INDEX : -1);
  const dxSiHua = useIdx === -1 ? null : getDaXianSiHua(chart, useIdx, target.year);
  const dx = dxIdx >= 0 ? dxs[dxIdx] : null;

  const nextYearStem = (yearStem + 1) % 10;
  const ly4 = getLiuYueSiHua(yearStem, lm, { isLeapMonth: leap, liuriDay: ld, nextYearStem });
  const lr = getLiuRiSiHua(ly, lm, ld, leap);
  const ls = getLiuShiSiHua(dayStem, branch);

  const liuNianPalace = chart.palaces.find((p) => p.branch === yearBranch);

  const all = detectDingZa(chart);
  const active = all.filter((h) =>
    h.startAge !== undefined && h.endAge !== undefined &&
    (h.unit === '大限' ? age >= h.startAge && age <= h.endAge : age === h.startAge || age === h.endAge));
  const upcoming = all.filter((h) => (h.startAge ?? -1) > age).sort((a, b) => a.startAge! - b.startAge!).slice(0, 3);

  return {
    target: {
      ...target,
      lunar: `农历${ly}年${leap ? '闰' : ''}${lm}月${ld}日`,
      lunarYear: ly,
      shichen: `${BRANCHES[branch]}时`,
    },
    age,
    daXian: dxSiHua
      ? {
          ages: dx ? [dx.startAge, dx.endAge] : [1, (dxs[0]?.startAge ?? 2) - 1],
          palace: dx ? (chart.palaces.find((p) => p.branch === dx.palaceBranch)?.name ?? dx.palaceName) : '童限',
          stem: dxSiHua.stemName,
          transforms: land(chart, dxSiHua.transforms),
        }
      : null,
    liuNian: {
      year: ly,
      ganzhi: `${STEMS[yearStem]}${BRANCHES[yearBranch]}`,
      palace: liuNianPalace?.name ?? '',
      stem: STEMS[yearStem],
      transforms: land(chart, getSiHuaByStem(yearStem)),
    },
    liuYue: { lunarMonth: ly4.month, stem: ly4.stemName, transforms: land(chart, ly4.transforms) },
    liuRi: lr ? { stem: lr.stemName, transforms: land(chart, lr.transforms) } : null,
    liuShi: { stem: ls.stemName, transforms: land(chart, ls.transforms) },
    dingZa: { active, upcoming },
  };
}

// ─── Candidate-date comparison ──────────────────────────────────────────────

const LAYER_WEIGHT = { liuNian: 3, liuYue: 2, liuRi: 1, liuShi: 0.5 } as const;
const HUA_WEIGHT: Record<SiHua, number> = { 禄: 2, 权: 1, 科: 1, 忌: -3 };

export interface DateScore {
  target: DecisionTiming['target'];
  score: number;
  /** Every contribution, so the ranking is auditable. */
  factors: Array<{ layer: keyof typeof LAYER_WEIGHT; type: SiHua; star: string; palace: string; points: number }>;
}

/**
 * Score a moment for a decision whose relevant palaces are `palaces` (e.g. 官禄 for a career
 * move). 命宫 always counts. The 流年 layer is identical for dates in the same lunar year, so
 * within a year the ranking is driven by 流月 / 流日 / 流时.
 */
export function scoreDecisionTiming(t: DecisionTiming, palaces: string[]): DateScore {
  const want = new Set(['命宫', ...palaces].map((p) => p.replace(/宫$/, '')));
  const factors: DateScore['factors'] = [];
  for (const layer of Object.keys(LAYER_WEIGHT) as Array<keyof typeof LAYER_WEIGHT>) {
    const l = t[layer];
    if (!l) continue;
    for (const x of l.transforms) {
      if (!x.palace || !want.has(x.palace.replace(/宫$/, ''))) continue;
      const points = LAYER_WEIGHT[layer] * HUA_WEIGHT[x.type];
      factors.push({ layer, type: x.type, star: x.star, palace: x.palace, points });
    }
  }
  return { target: t.target, score: factors.reduce((a, f) => a + f.points, 0), factors };
}
