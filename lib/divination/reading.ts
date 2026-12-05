/**
 * Shunshi 顺势 reading — the server side of the 八卦占卜 app.
 *
 * Pure TypeScript (no Python bridge), so it runs on any Node host including serverless.
 *
 *   命 (natal)     八字 four pillars at the true-solar minute, 日主 and a support count;
 *                  紫微 命宫 / 五行局 / 命主; 八宅 命卦; 本命卦 = 梅花 cast of the birth moment
 *   时 (moment)    当下卦 = 梅花 cast of the decision moment; 紫微 流年/流月/流日/流时 scored for the
 *                  question's palaces; 日主 vs the moment's 用卦 element
 *   时势 score     0.4 × 当下卦 体用 + 0.4 × 紫微 timing + 0.2 × 日主 relation, each on −2…+2 (all shown)
 *   windows        the best-scoring days in the next 30, for "right move, wrong time" verdicts
 */

import 'server-only';
import { Solar } from 'lunar-javascript';
import { referencePillars } from '../bazi/reference';
import { meihuaTime, tiYong, elementRelation, TRIGRAMS, type Cast, type Element, type TiYong } from '../iching';
import { kuaReading, type KuaReading } from './kua';
import { timingBand, type TimingBand } from './verdict';
import { chartFromClock } from '../ziwei';
import { buildZiweiCalibration } from '../ziwei/calibration';
import { decisionTiming, scoreDecisionTiming, wallTime, type TargetMoment } from '../ziwei/timing';
import { topicsForQuestion } from '../readings';
import { TOPIC_LABELS } from '../readings/topics';
import type { ChartRequest } from '../shunshi/input';
import { BRANCHES } from '../ziwei/constants';
import { calculateTrueSolarTime, shiftGregorianDate } from '../ziwei/true-solar-time';
import type { DushuInput, MingInput } from './five';
import { ELEMENT_EN, LAYER_EN, RELATION_EN, SIHUA_EN, STEM_PINYIN, STRENGTH_EN, TIYONG_EN, hexagramEn, palaceEn, starShort, trigramEn } from '../i18n/terms-en';

const STEM_ELEMENT: Record<string, Element> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const BRANCH_ELEMENT: Record<string, Element> = { 子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火', 午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水' };
const GENERATED_BY: Record<Element, Element> = { 木: '水', 火: '木', 土: '火', 金: '土', 水: '金' };
const STEMS = '甲乙丙丁戊己庚辛壬癸';

export interface BaziSummary {
  pillars: [string, string, string, string];
  dayMaster: string;
  dayMasterElement: Element;
  elements: Record<Element, number>;
  /** Characters (of 8) that are the 日主 element or generate it. */
  support: number;
  strength: '偏强' | '偏弱';
  favours: string;
}

export interface MomentHexagram {
  target: TargetMoment & { lunar: string; shichen: string };
  cast: Cast;
  tiYong: TiYong | null;
}

export interface TimingComponent {
  source: string;
  detail: string;
  /** English rendering of `source` / `detail` for the EN interface. */
  sourceEn: string;
  detailEn: string;
  /** −2 … +2 */
  score: number;
  weight: number;
}

export interface DivinationReading {
  question: string;
  topics: string[];
  topicsEn: string[];
  palaces: string[];
  time: { trueSolar: string; notes: string[]; shichen: string };
  bazi: BaziSummary;
  ziwei: {
    mingGong: string[];
    wuxingJu: string;
    mingZhu?: string;
    shenZhu?: string;
    emphasis: string;
    dayEmphasis: string | null;
    /** English rendering of `emphasis`. */
    emphasisEn: string;
    patterns: string[];
  };
  kua: KuaReading;
  natal: MomentHexagram;
  moment: MomentHexagram;
  timing: { score: number; band: TimingBand; components: TimingComponent[] };
  windows: Array<{ date: string; score: number; band: TimingBand; hexagram: string; hexagramNumber: number }>;
  /** Present when the request carried a location pin: the asking moment in local true solar time. */
  ask: { longitude: number; clock: string; trueSolar: string; shichen: string; correctionMinutes: number } | null;
  /** Chart-derived inputs for the 五因 panel (lib/divination/five.ts). */
  five: { ming: MingInput; dushu: Omit<DushuInput, 'hoursPerWeek'> };
}

function baziSummary(pillars: [string, string, string, string]): BaziSummary {
  const elements: Record<Element, number> = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
  for (const p of pillars) {
    elements[STEM_ELEMENT[p[0]]]++;
    elements[BRANCH_ELEMENT[p[1]]]++;
  }
  const dm = pillars[2][0];
  const dmEl = STEM_ELEMENT[dm];
  const support = elements[dmEl] + elements[GENERATED_BY[dmEl]];
  const strong = support >= 4;
  return {
    pillars,
    dayMaster: dm,
    dayMasterElement: dmEl,
    elements,
    support,
    strength: strong ? '偏强' : '偏弱',
    favours: strong ? '喜泄耗克（我生、我克、克我）' : '喜生扶（生我、比和）',
  };
}

/** English version of the calibration's one-line 流年 emphasis (where 禄 and 忌 land). */
function emphasisEn(ln: { year: number; stem: string; transforms: Array<{ type: string; star: string; palace: string | null }> }): string {
  const lu = ln.transforms.find((l) => l.type === '禄');
  const ji = ln.transforms.find((l) => l.type === '忌');
  return `${ln.year} (year stem ${STEM_PINYIN[ln.stem] ?? ln.stem}): Prosperity on ${lu ? starShort(lu.star) : '?'} lands in the ${palaceEn(lu?.palace)} — push ahead there; ` +
    `Obstruction on ${ji ? starShort(ji.star) : '?'} lands in the ${palaceEn(ji?.palace)} — be defensive there and keep a margin.`;
}

function lunarOf(t: TargetMoment) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const l = (Solar as any).fromYmdHms(t.year, t.month, t.day, t.hour, 0, 0).getLunar();
  return {
    yearBranch: BRANCHES.indexOf(l.getYearZhi() as string),
    month: Math.abs(l.getMonth() as number),
    day: l.getDay() as number,
    label: `农历${l.getYear()}年${(l.getMonth() as number) < 0 ? '闰' : ''}${Math.abs(l.getMonth() as number)}月${l.getDay()}日`,
  };
}

const hourBranch = (h: number) => (h === 23 || h === 0 ? 0 : Math.floor((h + 1) / 2));

function momentHexagram(t: TargetMoment, branch = hourBranch(t.hour)): MomentHexagram {
  const l = lunarOf(t);
  const cast = meihuaTime({ yearBranch: l.yearBranch, lunarMonth: l.month, lunarDay: l.day, hourBranch: branch });
  return { target: { ...t, lunar: l.label, shichen: `${BRANCHES[branch]}时` }, cast, tiYong: tiYong(cast) };
}

function baziRelationScore(b: BaziSummary, m: MomentHexagram): TimingComponent {
  const yongEl = m.tiYong ? TRIGRAMS[m.tiYong.yong].element : TRIGRAMS[m.cast.primary.upper].element;
  const rel = elementRelation(b.dayMasterElement, yongEl);
  const good = b.strength === '偏弱' ? rel === '生我' || rel === '比和' : rel !== '生我' && rel !== '比和';
  return {
    source: '八字 · 日主',
    detail: `日主${b.dayMaster}${b.dayMasterElement}${b.strength}，当下用卦${yongEl}对日主为「${rel}」，${good ? '合' : '不合'}所喜`,
    sourceEn: 'Bazi · day master',
    detailEn: `Day master ${STEM_PINYIN[b.dayMaster] ?? b.dayMaster} ${ELEMENT_EN[b.dayMasterElement]} is ${STRENGTH_EN[b.strength]}; the moment's active trigram is ${ELEMENT_EN[yongEl]}, which ${RELATION_EN[rel]} — ${good ? 'favourable' : 'not favourable'} for this chart`,
    score: good ? 2 : -2,
    weight: 0.2,
  };
}

function timingFor(
  chart: Parameters<typeof decisionTiming>[0], bazi: BaziSummary, palaces: string[], t: TargetMoment,
): { score: number; components: TimingComponent[]; moment: MomentHexagram } {
  const moment = momentHexagram(t);
  const zw = scoreDecisionTiming(decisionTiming(chart, t), palaces);
  // Smooth, bounded: a 流年 化忌 (−9) weighs ≈ −1.8 but still lets 流月/流日/流时 move the score
  const zwNorm = 2 * Math.tanh(zw.score / 6);
  const components: TimingComponent[] = [
    {
      source: '周易 · 当下卦',
      detail: moment.tiYong
        ? `${moment.cast.primary.fullName}，${moment.tiYong.relation}（体${moment.tiYong.ti}${TRIGRAMS[moment.tiYong.ti].element}·用${moment.tiYong.yong}${TRIGRAMS[moment.tiYong.yong].element}）`
        : `${moment.cast.primary.fullName}，静卦`,
      sourceEn: 'I Ching · moment hexagram',
      detailEn: moment.tiYong
        ? `${hexagramEn(moment.cast.primary.number).title}: ${TIYONG_EN[moment.tiYong.relation].relation.toLowerCase()} (you = ${trigramEn(moment.tiYong.ti)}, ${ELEMENT_EN[TRIGRAMS[moment.tiYong.ti].element]}; matter = ${trigramEn(moment.tiYong.yong)}, ${ELEMENT_EN[TRIGRAMS[moment.tiYong.yong].element]})`
        : `${hexagramEn(moment.cast.primary.number).title}: no moving line, read the Judgement`,
      score: moment.tiYong?.score ?? 0,
      weight: 0.4,
    },
    {
      source: '紫微 · 流年月日时',
      detail: zw.factors.length
        ? zw.factors.map((f) => `${{ liuNian: '流年', liuYue: '流月', liuRi: '流日', liuShi: '流时' }[f.layer]}${f.star}化${f.type}入${f.palace}`).join('；')
        : `本时四化未入${palaces.join('、')}或命宫`,
      sourceEn: 'Zi Wei · year, month, day, hour',
      detailEn: zw.factors.length
        ? zw.factors.map((f) => `${LAYER_EN[f.layer]}: ${starShort(f.star)} ${SIHUA_EN[f.type] ?? f.type} enters the ${palaceEn(f.palace)}`).join('; ')
        : `No transformation this hour reaches the ${['命宫', ...palaces].map(palaceEn).join(', ')}`,
      score: Math.round(zwNorm * 100) / 100,
      weight: 0.4,
    },
    baziRelationScore(bazi, moment),
  ];
  const score = Math.round(components.reduce((a, c) => a + c.score * c.weight, 0) * 100) / 100;
  return { score, components, moment };
}

export function divinationReading(req: ChartRequest, now: Date = new Date()): DivinationReading {
  const { chart, moment } = chartFromClock(req.moment, req.gender, { leapMonth: req.leapMonth });
  const pillars = referencePillars(moment.solarDate.year, moment.solarDate.month, moment.solarDate.day, moment.solarHour, moment.solarMinute);
  const bazi = baziSummary(pillars);

  // 立春 year for 命卦: the Gregorian year whose 干支 matches the year pillar
  const gz = (y: number) => STEMS[((y - 4) % 10 + 10) % 10] + BRANCHES[((y - 4) % 12 + 12) % 12];
  const lichunYear = gz(moment.solarDate.year) === pillars[0] ? moment.solarDate.year : moment.solarDate.year - 1;

  const topics = topicsForQuestion(req.question);
  const palaces = [...new Set(topics.map((t) => TOPIC_LABELS[t].palace))];
  const clockTarget = req.targetDate ?? wallTime(now, req.ask?.utcOffsetMinutes ?? req.moment.utcOffsetMinutes ?? 480);
  // With a location pin, the asking moment is read in local true solar time (same rule as the birth moment)
  let target: TargetMoment = { year: clockTarget.year, month: clockTarget.month, day: clockTarget.day, hour: clockTarget.hour };
  let ask: DivinationReading['ask'] = null;
  if (req.ask) {
    const minute = (clockTarget as { minute?: number }).minute ?? 0;
    const st = calculateTrueSolarTime({ ...clockTarget, clockHour: clockTarget.hour, clockMinute: minute, longitude: req.ask.longitude, utcOffsetMinutes: req.ask.utcOffsetMinutes });
    const d = shiftGregorianDate(clockTarget, st.dayOffset);
    target = { ...d, hour: st.hour };
    const pad = (n: number) => String(n).padStart(2, '0');
    ask = {
      longitude: req.ask.longitude,
      clock: `${clockTarget.year}-${pad(clockTarget.month)}-${pad(clockTarget.day)} ${pad(clockTarget.hour)}:${pad(minute)}`,
      trueSolar: `${d.year}-${pad(d.month)}-${pad(d.day)} ${pad(st.hour)}:${pad(st.minute)}`,
      shichen: `${BRANCHES[st.branch]}时`,
      correctionMinutes: Math.round(st.totalCorrectionMinutes),
    };
  }

  const natal = momentHexagram(
    { year: moment.ziweiDate.year, month: moment.ziweiDate.month, day: moment.ziweiDate.day, hour: moment.solarHour },
    moment.branch,
  );
  const now_ = timingFor(chart, bazi, palaces, target);

  // Best windows in the next 30 days at the same hour
  const windows: DivinationReading['windows'] = [];
  for (let i = 1; i <= 30; i++) {
    const d = new Date(Date.UTC(target.year, target.month - 1, target.day + i));
    const t = { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), hour: target.hour };
    const r = timingFor(chart, bazi, palaces, t);
    windows.push({ date: `${t.year}-${String(t.month).padStart(2, '0')}-${String(t.day).padStart(2, '0')}`, score: r.score, band: timingBand(r.score), hexagram: r.moment.cast.primary.fullName, hexagramNumber: r.moment.cast.primary.number });
  }
  windows.sort((a, b) => b.score - a.score || a.date.localeCompare(b.date));

  const cal = buildZiweiCalibration(chart, target);
  const levels = { excellent: 0, good: 0, neutral: 0, caution: 0 };
  for (const p of cal.natal.patterns) levels[p.level]++;
  const starAt = (name: string) => {
    const p = chart.palaces.find((pp) => pp.stars.some((x) => x.name === name));
    const st = p?.stars.find((x) => x.name === name);
    return p ? { palace: p.name, brightness: st?.brightnessRaw } : undefined;
  };
  const ke = cal.natal.birthYearSiHua.find((l) => l.type === '科');
  return {
    question: req.question,
    topics: topics.map((t) => `${TOPIC_LABELS[t].zh}`),
    topicsEn: topics.map((t) => TOPIC_LABELS[t].en),
    palaces: ['命宫', ...palaces],
    time: {
      trueSolar: `${moment.solarDate.year}-${moment.solarDate.month}-${moment.solarDate.day} ${String(moment.solarHour).padStart(2, '0')}:${String(moment.solarMinute).padStart(2, '0')}`,
      notes: moment.notes,
      shichen: `${BRANCHES[moment.branch]}时`,
    },
    bazi,
    ziwei: {
      mingGong: cal.natal.mingGong.stars.length ? cal.natal.mingGong.stars : cal.natal.mingGong.effectiveStars.map((s) => `借${s}`),
      wuxingJu: cal.natal.wuxingJu,
      mingZhu: cal.natal.mingZhu,
      shenZhu: cal.natal.shenZhu,
      emphasis: cal.timing.emphasis,
      emphasisEn: emphasisEn(cal.timing.liuNian),
      dayEmphasis: cal.timing.dayEmphasis,
      patterns: cal.natal.patterns.slice(0, 6).map((p) => p.name),
    },
    kua: kuaReading(lichunYear, req.gender),
    natal,
    moment: now_.moment,
    timing: { score: now_.score, band: timingBand(now_.score), components: now_.components },
    windows: windows.slice(0, 3),
    ask,
    five: {
      ming: { elements: bazi.elements, support: bazi.support, patternLevels: levels },
      dushu: {
        wenchang: starAt('文昌'),
        wenqu: starAt('文曲'),
        huake: ke ? { star: ke.star, palace: ke.palace } : undefined,
        yin: bazi.elements[GENERATED_BY[bazi.dayMasterElement]],
      },
    },
  };
}
