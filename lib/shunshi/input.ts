/**
 * Strict request validation for every endpoint that charts a birth.
 *
 * Every field is type-checked and range-checked before it reaches the Python engine or the
 * Zi Wei engine. Nothing user-supplied is ever interpolated into a shell string — see
 * lib/shunshi/python.ts, which uses execFile with an argv array.
 */

import { findBirthplace } from '../geo/cities';
import { BirthInputError, resolveBirthMoment, type BirthMomentInput, type LateZishiRule } from '../time/birth-moment';
import { isValidGregorianDate } from '../ziwei/true-solar-time';
import { READING_TOPICS, type ReadingTopic } from '../readings/topics';

export interface ChartRequest {
  moment: BirthMomentInput;
  gender: 'male' | 'female';
  question: string;
  leapMonth?: 'split' | 'next-month' | 'prev-month' | 'origin-month';
  birthplaceId?: string;
  /** Dataset reading topics to attach; 'auto' routes from the question. */
  readings?: ReadingTopic[] | 'auto';
  /** Decision date to evaluate (流年/流月/流日/流时); default: now. Wall time where the asker is. */
  targetDate?: { year: number; month: number; day: number; hour: number; minute?: number };
  /** Where the question is asked from (location pin): refines the 当下 时辰 to local true solar time. */
  ask?: { longitude: number; utcOffsetMinutes: number };
}

const MAX_QUESTION = 500;

function int(body: Record<string, unknown>, key: string, required: boolean, fallback?: number): number | undefined {
  const v = body[key];
  if (v === undefined || v === null || v === '') {
    if (required) throw new BirthInputError(`${key} is required`);
    return fallback;
  }
  const n = typeof v === 'string' && /^-?\d+$/.test(v.trim()) ? Number(v) : v;
  if (typeof n !== 'number' || !Number.isInteger(n)) throw new BirthInputError(`${key} must be an integer`);
  return n;
}

function num(body: Record<string, unknown>, key: string): number | undefined {
  const v = body[key];
  if (v === undefined || v === null || v === '') return undefined;
  const n = typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v.trim()) ? Number(v) : v;
  if (typeof n !== 'number' || !Number.isFinite(n)) throw new BirthInputError(`${key} must be a number`);
  return n;
}

/**
 * Accepts both the new field names and the legacy /api/shunshi ones
 * (birthYear/birthMonth/birthDay/birthHour).
 */
export function parseChartRequest(raw: unknown): ChartRequest {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new BirthInputError('body must be a JSON object');
  const body = raw as Record<string, unknown>;

  const year = int(body, body.year !== undefined ? 'year' : 'birthYear', true)!;
  const month = int(body, body.month !== undefined ? 'month' : 'birthMonth', true)!;
  const day = int(body, body.day !== undefined ? 'day' : 'birthDay', true)!;
  const clockHour = int(body, body.clockHour !== undefined ? 'clockHour' : 'birthHour', false, 12)!;
  const clockMinute = int(body, 'clockMinute', false, 0)!;

  const gender = body.gender ?? 'male';
  if (gender !== 'male' && gender !== 'female') throw new BirthInputError(`gender must be "male" or "female"`);

  const q = body.question ?? '';
  if (typeof q !== 'string') throw new BirthInputError('question must be a string');
  if (q.length > MAX_QUESTION) throw new BirthInputError(`question exceeds ${MAX_QUESTION} characters`);
  // Strip control characters; the value is passed as a single argv element, never parsed by a shell.
  // eslint-disable-next-line no-control-regex
  const question = q.replace(/[\u0000-\u001f\u007f]/g, ' ').trim();

  let longitude = num(body, 'longitude');
  let timeZone = typeof body.timeZone === 'string' && body.timeZone ? body.timeZone : undefined;
  const utcOffsetMinutes = num(body, 'utcOffsetMinutes');

  let birthplaceId: string | undefined;
  if (body.birthplace !== undefined && body.birthplace !== '') {
    if (typeof body.birthplace !== 'string') throw new BirthInputError('birthplace must be a string id');
    const place = findBirthplace(body.birthplace);
    if (!place) throw new BirthInputError(`unknown birthplace id: ${body.birthplace}`);
    birthplaceId = place.id;
    longitude ??= place.longitude;
    timeZone ??= place.timeZone;
  }
  if (timeZone !== undefined && !/^[A-Za-z_]+(\/[A-Za-z0-9_+-]+){0,2}$/.test(timeZone)) {
    throw new BirthInputError('timeZone must be an IANA zone name');
  }

  const lateZishi = body.lateZishi as LateZishiRule | undefined;
  const leapMonth = body.leapMonth as ChartRequest['leapMonth'];
  if (leapMonth !== undefined && !['split', 'next-month', 'prev-month', 'origin-month'].includes(leapMonth)) {
    throw new BirthInputError('leapMonth must be split | next-month | prev-month | origin-month');
  }

  const moment: BirthMomentInput = { year, month, day, clockHour, clockMinute, longitude, timeZone, utcOffsetMinutes, lateZishi };
  resolveBirthMoment(moment); // full range/date/zone validation at the boundary; throws BirthInputError

  let readings: ChartRequest['readings'];
  if (body.readings !== undefined && body.readings !== null && body.readings !== false) {
    if (body.readings === 'auto' || body.readings === true) readings = 'auto';
    else if (Array.isArray(body.readings) && body.readings.length <= READING_TOPICS.length &&
      body.readings.every((t) => typeof t === 'string' && (READING_TOPICS as readonly string[]).includes(t))) {
      readings = [...new Set(body.readings as ReadingTopic[])];
    } else {
      throw new BirthInputError(`readings must be "auto" or a subset of: ${READING_TOPICS.join(', ')}`);
    }
  }

  const targetDate = body.targetDate === undefined || body.targetDate === null || body.targetDate === ''
    ? undefined
    : parseTargetDate(body.targetDate);

  let ask: ChartRequest['ask'];
  const askLon = num(body, 'askLongitude');
  if (askLon !== undefined) {
    const off = num(body, 'askUtcOffsetMinutes');
    if (askLon < -180 || askLon > 180) throw new BirthInputError('askLongitude must be −180…180');
    if (off === undefined || off < -720 || off > 840) throw new BirthInputError('askUtcOffsetMinutes (−720…840) is required with askLongitude');
    ask = { longitude: askLon, utcOffsetMinutes: off };
  }

  return {
    moment,
    gender,
    question,
    leapMonth,
    birthplaceId,
    readings,
    targetDate,
    ask,
  };
}

/** "YYYY-MM-DD", "YYYY-MM-DDTHH" or "YYYY-MM-DDTHH:MM" → decision moment (hour defaults to 12, 午时). */
export function parseTargetDate(v: unknown): { year: number; month: number; day: number; hour: number; minute?: number } {
  const m = typeof v === 'string' ? /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2})(?::(\d{2}))?)?$/.exec(v.trim()) : null;
  if (!m) throw new BirthInputError('dates must be YYYY-MM-DD, YYYY-MM-DDTHH or YYYY-MM-DDTHH:MM');
  const [y, mo, d, h] = [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 12 : Number(m[4])];
  const mi = m[5] === undefined ? undefined : Number(m[5]);
  if (!isValidGregorianDate(y, mo, d) || y < 1900 || y > 2100 || h > 23 || (mi !== undefined && mi > 59)) {
    throw new BirthInputError(`date does not exist: ${String(v)}`);
  }
  return mi === undefined ? { year: y, month: mo, day: d, hour: h } : { year: y, month: mo, day: d, hour: h, minute: mi };
}
