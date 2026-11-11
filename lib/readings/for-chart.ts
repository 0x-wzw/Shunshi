/**
 * Attach dataset readings to a chart the engine just produced, with guards:
 *  - engine drift: the dataset's recorded 命宫 star must match this chart's
 *  - leap-month policy: dataset was generated with the engine default ('split')
 *  - availability: a year that has not been fetched is reported, not thrown
 */

import 'server-only';
import type { BirthMoment } from '../time/birth-moment';
import type { ZiweiChart } from '../ziwei/types';
import {
  DATASET_ATTRIBUTION,
  getReading,
  ReadingsUnavailableError,
  TOPIC_LABELS,
  type ReadingTopic,
} from './index';

export interface ChartReadings {
  status: 'ok' | 'not-indexed' | 'out-of-range' | 'missing';
  key?: string;
  topics?: ReadingTopic[];
  readings?: Array<{ topic: ReadingTopic; label: string; palace: string; markdown: string }>;
  warnings: string[];
  hint?: string;
  attribution: typeof DATASET_ATTRIBUTION;
}

export async function readingsForChart(
  chart: ZiweiChart,
  moment: BirthMoment,
  topics: ReadingTopic[],
  opts: { leapMonth?: string } = {},
): Promise<ChartReadings> {
  const warnings: string[] = [];
  const base = { warnings, attribution: DATASET_ATTRIBUTION };
  const { year } = moment.ziweiDate;
  if (year < 1950 || year > 2026) {
    return { ...base, status: 'out-of-range', hint: 'Dataset covers charts dated 1950–2026.' };
  }
  if (opts.leapMonth && opts.leapMonth !== 'split' && chart.lunarInfo.isLeapMonth) {
    warnings.push(`Leap-month birth charted with policy "${opts.leapMonth}"; dataset readings assume "split" and may describe a different chart.`);
  }

  let rec;
  try {
    rec = await getReading(moment.ziweiDate, moment.branch, chart.birthInfo.gender, topics);
  } catch (e) {
    if (e instanceof ReadingsUnavailableError) return { ...base, status: 'not-indexed', hint: e.message };
    throw e;
  }
  if (!rec) return { ...base, status: 'missing' };

  const ming = chart.palaces.find((p) => p.branch === chart.mingGongBranch);
  const engineStar = ming?.stars.find((s) => s.type === 'major')?.name ?? null;
  if (rec.mainStar !== engineStar) {
    warnings.push(`Engine drift: dataset recorded 命宫 ${rec.mainStar ?? '空宫'}, this engine places ${engineStar ?? '空宫'}. Treat the readings as describing a different chart.`);
  }

  return {
    ...base,
    status: 'ok',
    key: rec.key,
    topics,
    readings: topics
      .filter((t) => rec.topics[t] !== undefined)
      .map((t) => ({ topic: t, label: `${TOPIC_LABELS[t].zh} · ${TOPIC_LABELS[t].en}`, palace: TOPIC_LABELS[t].palace, markdown: rec.topics[t]! })),
  };
}
