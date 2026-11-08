/**
 * Minute-precise reference Four Pillars via lunar-javascript's EightChar.
 *
 * Used only as an independent check on the Python engine (Meeus solar longitude, hour
 * precision) and the Zi Wei engine's calendar layer (时辰-midpoint precision). Sect 1 =
 * day pillar rolls at 23:00, matching Shunshi's Python engine and the 晚子时换日 rule.
 */

import { Solar } from 'lunar-javascript';

export type Pillars = [string, string, string, string];

export function referencePillars(year: number, month: number, day: number, hour: number, minute = 0): Pillars {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ec = (Solar as any).fromYmdHms(year, month, day, hour, minute, 0).getLunar().getEightChar();
  ec.setSect(1);
  return [ec.getYear(), ec.getMonth(), ec.getDay(), ec.getTime()];
}
