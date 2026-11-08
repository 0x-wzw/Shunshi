/**
 * Birth moment resolution — the single time layer shared by Bazi (八字) and Zi Wei (紫微).
 *
 * Input is what people actually have: a clock reading from a birth certificate, plus where
 * it was read. Output is the local apparent solar time (真太阳时) that both systems chart from.
 *
 *   true solar = clock − clock-offset meridian correction + equation of time
 *   meridian correction = (longitude − offset/4) × 4 min
 *
 * The clock's UTC offset is resolved, in priority order, from:
 *   1. `utcOffsetMinutes`     — caller asserts the offset that was on the clock
 *   2. `timeZone` (IANA)      — offset looked up in the tz database FOR THAT DATE, so
 *                               Peninsular Malaysia/Singapore +07:30 before 1982, the 1942–45
 *                               occupation +09:00, and China's 1986–91 DST are all handled
 *   3. default 480 (UTC+8)    — legacy behaviour; no history applied
 *
 * Without a longitude, no correction is applied and the clock reading is used as-is
 * (this matches upstream ziwei-doushu and keeps old callers stable).
 *
 * Core arithmetic (NOAA equation of time, branch boundaries, late-Zi day rule) is the
 * upstream implementation in lib/ziwei/true-solar-time.ts — not re-implemented here.
 */

import {
  calculateTrueSolarTime,
  isValidGregorianDate,
  resolveZiweiDayOffset,
  shiftGregorianDate,
  type GregorianDate,
  type LateZishiRule,
  type TrueSolarTimeResult,
} from '../ziwei/true-solar-time';

export type { LateZishiRule, GregorianDate };

export interface BirthMomentInput {
  year: number;
  month: number;
  day: number;
  /** Clock hour 0–23 as written on the record. */
  clockHour: number;
  /** Clock minute 0–59. Default 0. */
  clockMinute?: number;
  /** Degrees east positive. Omit to skip true-solar correction. */
  longitude?: number;
  /** IANA zone of the birthplace, e.g. "Asia/Kuala_Lumpur". */
  timeZone?: string;
  /** Explicit clock offset in minutes east of UTC. Overrides timeZone. */
  utcOffsetMinutes?: number;
  /** Late-Zi (23:00–23:59 solar) convention. Default 'next-day' (三合派 / 倪师体系). */
  lateZishi?: LateZishiRule;
}

export type OffsetSource = 'explicit' | 'tz-database' | 'default-utc8';

export interface BirthMoment {
  /** The input as given. */
  clock: GregorianDate & { hour: number; minute: number };
  /** Offset applied to the clock reading, minutes east of UTC. */
  utcOffsetMinutes: number;
  offsetSource: OffsetSource;
  /** Full true-solar computation from the upstream engine. */
  solar: TrueSolarTimeResult;
  /** Civil date on which the true-solar moment falls (no late-Zi rule applied). */
  solarDate: GregorianDate;
  /** True-solar clock hour 0–23 (what Bazi's hour pillar should use). */
  solarHour: number;
  solarMinute: number;
  /** 时辰 branch index 0 (子) … 11 (亥). */
  branch: number;
  /** Charting date for Zi Wei after the late-Zi rule (晚子时换日). */
  ziweiDate: GregorianDate;
  /** Human-readable audit trail of every adjustment made. */
  notes: string[];
}

export class BirthInputError extends RangeError {
  constructor(message: string) {
    super(message);
    this.name = 'BirthInputError';
  }
}

const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);

/**
 * UTC offset (minutes, may be fractional for LMT) in force in `timeZone` at the given
 * LOCAL wall-clock time. Uses the platform tz database via Intl (full ICU in Node ≥ 13
 * and every modern browser).
 */
export function zoneOffsetAtLocal(
  timeZone: string,
  year: number, month: number, day: number, hour: number, minute: number,
): number {
  let fmt: Intl.DateTimeFormat;
  try {
    fmt = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longOffset' });
  } catch {
    throw new BirthInputError(`unknown IANA time zone: ${timeZone}`);
  }
  const offsetAt = (utcMs: number): number => {
    const name = fmt.formatToParts(new Date(utcMs)).find((p) => p.type === 'timeZoneName')?.value ?? 'GMT';
    const m = /^GMT(?:([+-])(\d{1,2})(?::(\d{2}))?(?::(\d{2}))?)?$/.exec(name);
    if (!m || !m[1]) return 0;
    const sign = m[1] === '-' ? -1 : 1;
    return sign * (Number(m[2]) * 60 + Number(m[3] ?? 0) + Number(m[4] ?? 0) / 60);
  };
  // Local wall time → UTC by fixed-point iteration (converges in ≤2 steps outside gaps).
  const wallMs = Date.UTC(year, month - 1, day, hour, minute);
  let offset = offsetAt(wallMs);
  for (let i = 0; i < 3; i++) {
    const next = offsetAt(wallMs - offset * 60_000);
    if (next === offset) break;
    offset = next;
  }
  return offset;
}

export function resolveBirthMoment(input: BirthMomentInput): BirthMoment {
  const { year, month, day, clockHour } = input;
  const clockMinute = input.clockMinute ?? 0;

  if (!isInt(year) || year < 1800 || year > 2200) throw new BirthInputError(`year out of range: ${String(year)}`);
  if (!isInt(month) || !isInt(day) || !isValidGregorianDate(year, month, day)) {
    throw new BirthInputError(`solar date does not exist: ${year}-${String(month)}-${String(day)}`);
  }
  if (!isInt(clockHour) || clockHour < 0 || clockHour > 23) throw new BirthInputError(`clockHour must be 0–23: ${String(clockHour)}`);
  if (!isInt(clockMinute) || clockMinute < 0 || clockMinute > 59) throw new BirthInputError(`clockMinute must be 0–59: ${String(clockMinute)}`);
  if (input.longitude !== undefined && (typeof input.longitude !== 'number' || !Number.isFinite(input.longitude) || input.longitude < -180 || input.longitude > 180)) {
    throw new BirthInputError(`longitude must be −180…180: ${String(input.longitude)}`);
  }
  if (input.utcOffsetMinutes !== undefined && (typeof input.utcOffsetMinutes !== 'number' || !Number.isFinite(input.utcOffsetMinutes) || input.utcOffsetMinutes < -720 || input.utcOffsetMinutes > 840)) {
    throw new BirthInputError(`utcOffsetMinutes must be −720…840: ${String(input.utcOffsetMinutes)}`);
  }
  const lateZishi: LateZishiRule = input.lateZishi ?? 'next-day';
  if (!['next-day', 'current-day', 'all-current', 'day-cur-time-next'].includes(lateZishi)) {
    throw new BirthInputError(`unknown lateZishi rule: ${String(lateZishi)}`);
  }

  const notes: string[] = [];
  let utcOffsetMinutes = 480;
  let offsetSource: OffsetSource = 'default-utc8';
  if (input.utcOffsetMinutes !== undefined) {
    utcOffsetMinutes = input.utcOffsetMinutes;
    offsetSource = 'explicit';
  } else if (input.timeZone) {
    utcOffsetMinutes = zoneOffsetAtLocal(input.timeZone, year, month, day, clockHour, clockMinute);
    offsetSource = 'tz-database';
    if (utcOffsetMinutes !== 480) {
      notes.push(`Clock offset from tz database (${input.timeZone} on ${year}-${month}-${day}): UTC${fmtOffset(utcOffsetMinutes)}`);
    }
  }

  const solar = calculateTrueSolarTime({
    year, month, day, clockHour, clockMinute,
    longitude: input.longitude,
    utcOffsetMinutes,
  });

  if (solar.corrected) {
    notes.push(
      `True solar time: longitude ${signed(solar.longitudeCorrectionMinutes)} min, ` +
      `equation of time ${signed(solar.equationOfTimeMinutes)} min → ` +
      `${pad(solar.hour)}:${pad(solar.minute)}`,
    );
  } else {
    notes.push('No longitude supplied — clock time used without true-solar correction');
  }

  const solarDate = shiftGregorianDate({ year, month, day }, solar.dayOffset);
  if (solar.dayOffset !== 0) notes.push(`True solar moment falls on ${fmtDate(solarDate)} (civil day ${signed(solar.dayOffset)})`);

  const zwOffset = resolveZiweiDayOffset(solar, lateZishi);
  const ziweiDate = shiftGregorianDate({ year, month, day }, zwOffset);
  if (zwOffset !== solar.dayOffset) notes.push(`Late Zi hour (晚子时, rule ${lateZishi}): Zi Wei charts on ${fmtDate(ziweiDate)}`);

  return {
    clock: { year, month, day, hour: clockHour, minute: clockMinute },
    utcOffsetMinutes,
    offsetSource,
    solar,
    solarDate,
    solarHour: solar.hour,
    solarMinute: solar.minute,
    branch: solar.branch,
    ziweiDate,
    notes,
  };
}

const pad = (n: number) => String(n).padStart(2, '0');
const signed = (n: number) => `${n >= 0 ? '+' : '−'}${Math.abs(Math.round(n * 10) / 10)}`;
const fmtDate = (d: GregorianDate) => `${d.year}-${pad(d.month)}-${pad(d.day)}`;
function fmtOffset(min: number): string {
  const sign = min < 0 ? '-' : '+';
  const a = Math.abs(min);
  return `${sign}${pad(Math.floor(a / 60))}:${pad(Math.round(a % 60))}`;
}
