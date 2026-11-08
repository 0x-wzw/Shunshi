/**
 * Zi Wei Dou Shu (紫微斗数) engine — public entry point for Shunshi.
 *
 * Charting core is vendored from Renhuai123/ziwei-doushu (MIT); see lib/ziwei/UPSTREAM.md.
 * This file and calibration.ts are the Shunshi integration surface; the remaining files in
 * this directory are kept byte-identical to upstream so future syncs are a clean diff.
 */

import { generateChart, type LunarMonthPolicy } from './algorithm';
import type { BirthInfo, ZiweiChart } from './types';
import { resolveBirthMoment, type BirthMoment, type BirthMomentInput } from '../time/birth-moment';

export { generateChart } from './algorithm';
export type { LunarMonthPolicy } from './algorithm';
export type { BirthInfo, ZiweiChart, Palace, Star, SiHua, DaXian, LunarInfo } from './types';

export interface ChartFromClockResult {
  chart: ZiweiChart;
  moment: BirthMoment;
}

/** Turn a resolved birth moment into the engine's BirthInfo (date after late-Zi rule, branch index). */
export function toZiweiBirthInfo(moment: BirthMoment, gender: 'male' | 'female', longitude?: number): BirthInfo {
  return {
    ...moment.ziweiDate,
    hour: moment.branch,
    gender,
    longitude,
    origInput: {
      year: moment.clock.year,
      month: moment.clock.month,
      day: moment.clock.day,
      clockHour: moment.clock.hour,
      clockMinute: moment.clock.minute,
    },
  };
}

/** Clock reading + place → full Zi Wei chart, with true-solar correction applied once, here. */
export function chartFromClock(
  input: BirthMomentInput,
  gender: 'male' | 'female',
  opts?: { leapMonth?: LunarMonthPolicy },
): ChartFromClockResult {
  const moment = resolveBirthMoment(input);
  const chart = generateChart(toZiweiBirthInfo(moment, gender, input.longitude), opts);
  return { chart, moment };
}
