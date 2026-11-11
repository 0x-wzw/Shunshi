/**
 * Zi Wei → Shunshi decision-flow calibration.
 *
 * Shunshi-native layer on top of the upstream ziwei-doushu engine. It reduces a full
 * 12-palace chart to what the four-stage decision flow consumes:
 *
 *   natal      — 命宫 / 身宫 stars, 五行局, 命主/身主, 生年四化, detected 格局
 *   timing     — for one decision moment (default now, UTC+8): 大限, 流年, 流月, 流日, 流时
 *                with their 四化, each transform mapped to the natal palace it lands in and
 *                that palace's decision domain; 〈定杂局〉 active/upcoming windows
 *   crossCheck — Bazi four pillars from this chart's calendar engine (lunar-javascript)
 *                compared against an externally supplied set (the Python engine), so the
 *                two independent implementations verify each other on every request
 *
 * No interpretation text is generated here; it stays structured data for the flow.
 */

import 'server-only';
import { BRANCHES, STAR_DESCRIPTIONS } from './constants';
import { detectPatterns, type Pattern } from './patterns';
import { decisionTiming, wallTime, type DecisionTiming, type Landing, type TargetMoment } from './timing';
import type { DingZaHit } from './patterns-dingza';
import type { Palace, SiHua, ZiweiChart } from './types';

/** Palace → the decision domain it governs (三合派 conventions). */
export const PALACE_DOMAINS: Record<string, { zh: string; en: string }> = {
  命: { zh: '自我·主体判断', en: 'Self, core judgement' },
  兄弟: { zh: '同辈·合伙·现金周转', en: 'Peers, co-founders, working capital' },
  夫妻: { zh: '伴侣·核心合作关系', en: 'Spouse, principal partnerships' },
  子女: { zh: '下属·投资出口·创作', en: 'Juniors, investment outlets, output' },
  财帛: { zh: '现金流·收入', en: 'Cash flow, income' },
  疾厄: { zh: '健康·身体承载', en: 'Health, physical capacity' },
  迁移: { zh: '外部环境·出行·对外形象', en: 'External arena, travel, public face' },
  仆役: { zh: '人脉·团队·客户', en: 'Network, staff, clients' },
  交友: { zh: '人脉·团队·客户', en: 'Network, staff, clients' },
  官禄: { zh: '事业·职位·业务', en: 'Career, role, operating business' },
  田宅: { zh: '资产·不动产·根据地', en: 'Assets, property, home base' },
  福德: { zh: '心态·精神·享受', en: 'Mindset, wellbeing, discretionary spend' },
  父母: { zh: '上级·文书·制度', en: 'Superiors, documents, institutions' },
};

const SIHUA_ORDER: SiHua[] = ['禄', '权', '科', '忌'];
const SIHUA_EN: Record<SiHua, string> = { 禄: 'flow / gain', 权: 'control / push', 科: 'reputation / ease', 忌: 'friction / attachment' };

export interface TransformLanding {
  type: SiHua;
  star: string;
  palace: string | null;
  domain: string | null;
  meaning: string;
}

export interface ZiweiCalibration {
  natal: {
    mingGong: {
      branch: string;
      /** Display form with brightness/四化, e.g. 七杀旺. Empty when the palace is empty. */
      stars: string[];
      /** Plain names of the stars that govern this palace — borrowed from the opposite palace when empty (借星). */
      effectiveStars: string[];
      borrowedFrom?: string;
      keywords: string[];
    };
    shenGong: { branch: string; palace: string; stars: string[] };
    wuxingJu: string;
    mingZhu?: string;
    shenZhu?: string;
    yinYangGender?: string;
    birthYearSiHua: TransformLanding[];
    patterns: Array<Pick<Pattern, 'name' | 'level' | 'source'>>;
  };
  timing: {
    target: DecisionTiming['target'];
    age: number;
    daXian: null | {
      ages: [number, number];
      palace: string;
      domain: string | null;
      stem: string;
      transforms: TransformLanding[];
    };
    liuNian: {
      year: number;
      ganzhi: string;
      /** 流年命宫 — the natal palace on this year's branch. */
      palace: string;
      stem: string;
      transforms: TransformLanding[];
    };
    liuYue: { lunarMonth: number; stem: string; transforms: TransformLanding[] };
    liuRi: { stem: string; transforms: TransformLanding[] } | null;
    liuShi: { stem: string; transforms: TransformLanding[] };
    /** 《全书》〈定杂局〉 decade/year patterns: in force at the target, and the next ones ahead. */
    dingZa: { active: DingZaHit[]; upcoming: DingZaHit[] };
    /** One-line emphasis for the decision flow: where this year's 禄 and 忌 land. */
    emphasis: string;
    /** Same for the target day (流日). */
    dayEmphasis: string | null;
  };
  calendar: {
    lunar: string;
    fourPillars?: [string, string, string, string];
  };
}

function palaceKey(name: string): string {
  return name.replace(/宫$/, '');
}

function domainOf(name: string | null): string | null {
  if (!name) return null;
  const d = PALACE_DOMAINS[palaceKey(name)];
  return d ? `${d.zh} (${d.en})` : null;
}

function majorStars(p: Palace | undefined): string[] {
  return p ? p.stars.filter((s) => s.type === 'major').map((s) => `${s.name}${s.brightnessRaw ?? ''}${s.siHua ? '化' + s.siHua : ''}`) : [];
}

export function buildZiweiCalibration(chart: ZiweiChart, at: Date | TargetMoment = new Date()): ZiweiCalibration {
  const ming = chart.palaces.find((p) => p.branch === chart.mingGongBranch);
  const shen = chart.palaces.find((p) => p.branch === chart.shenGongBranch);

  const mingMajors = ming?.stars.filter((s) => s.type === 'major').map((s) => s.name) ?? [];
  const keywordSource = mingMajors.length ? mingMajors : (ming?.borrowedStars ?? []);
  const keywords = keywordSource.flatMap((n) => (STAR_DESCRIPTIONS[n]?.keywords ?? '').split('·').filter(Boolean)).slice(0, 6);

  const birthYearSiHua: TransformLanding[] = chart.palaces.flatMap((p) =>
    p.stars
      .filter((s): s is typeof s & { siHua: SiHua } => !!s.siHua)
      .map((s) => ({ type: s.siHua, star: s.name, palace: p.name, domain: domainOf(p.name), meaning: SIHUA_EN[s.siHua] })),
  ).sort((a, b) => SIHUA_ORDER.indexOf(a.type) - SIHUA_ORDER.indexOf(b.type));

  const patterns = detectPatterns(chart).map(({ name, level, source }) => ({ name, level, source }));

  const target: TargetMoment = at instanceof Date ? wallTime(at) : at;
  const t = decisionTiming(chart, target);
  const enrich = (ls: Landing[]): TransformLanding[] =>
    ls.map((l) => ({ ...l, domain: domainOf(l.palace), meaning: SIHUA_EN[l.type] }));
  const say = (label: string, ls: TransformLanding[]) => {
    const lu = ls.find((l) => l.type === '禄');
    const ji = ls.find((l) => l.type === '忌');
    return `${label}：化禄${lu?.star ?? '?'}入${lu?.palace ?? '?'}（${lu?.domain ?? '—'}）宜进取；` +
      `化忌${ji?.star ?? '?'}入${ji?.palace ?? '?'}（${ji?.domain ?? '—'}）宜守、宜预留余量。`;
  };
  const liuNian = enrich(t.liuNian.transforms);
  const liuRi = t.liuRi ? enrich(t.liuRi.transforms) : null;

  const li = chart.lunarInfo;
  return {
    natal: {
      mingGong: {
        branch: BRANCHES[chart.mingGongBranch] ?? '',
        stars: majorStars(ming),
        effectiveStars: keywordSource,
        borrowedFrom: ming?.isEmpty ? ming.borrowedFromName : undefined,
        keywords,
      },
      shenGong: { branch: BRANCHES[chart.shenGongBranch] ?? '', palace: shen?.name ?? '', stars: majorStars(shen) },
      wuxingJu: chart.wuxingJuName,
      mingZhu: chart.mingZhu,
      shenZhu: chart.shenZhu,
      yinYangGender: chart.yinYangGender,
      birthYearSiHua,
      patterns,
    },
    timing: {
      target: t.target,
      age: t.age,
      daXian: t.daXian
        ? { ages: t.daXian.ages, palace: t.daXian.palace, domain: domainOf(t.daXian.palace), stem: t.daXian.stem, transforms: enrich(t.daXian.transforms) }
        : null,
      liuNian: { year: t.liuNian.year, ganzhi: t.liuNian.ganzhi, palace: t.liuNian.palace, stem: t.liuNian.stem, transforms: liuNian },
      liuYue: { lunarMonth: t.liuYue.lunarMonth, stem: t.liuYue.stem, transforms: enrich(t.liuYue.transforms) },
      liuRi: t.liuRi && liuRi ? { stem: t.liuRi.stem, transforms: liuRi } : null,
      liuShi: { stem: t.liuShi.stem, transforms: enrich(t.liuShi.transforms) },
      dingZa: t.dingZa,
      emphasis: say(`${t.liuNian.year} 流年${t.liuNian.stem}干`, liuNian),
      dayEmphasis: liuRi ? say(`${target.year}-${target.month}-${target.day} 流日${t.liuRi!.stem}干`, liuRi) : null,
    },
    calendar: {
      lunar: `农历${li.lunarYear}年${li.isLeapMonth ? '闰' : ''}${Math.abs(li.lunarMonth)}月${li.lunarDay}日`,
      fourPillars: li.fourPillars,
    },
  };
}

export type PillarKey = 'year' | 'month' | 'day' | 'hour';

export interface PillarCrossCheck {
  /** All three engines agree. */
  agree: boolean;
  /** Minute-precise pillars — the value the decision flow should treat as canonical. */
  authoritative: [string, string, string, string];
  engines: {
    /** Shunshi Python engine (Meeus solar longitude, hour precision). */
    shunshi: [string, string, string, string];
    /** lunar-javascript EightChar at the true-solar minute. */
    reference: [string, string, string, string];
    /** Zi Wei engine calendar layer (节 resolved at the 时辰 midpoint). */
    ziwei: [string, string, string, string] | null;
  };
  mismatches: { shunshi: PillarKey[]; ziwei: PillarKey[] };
  note: string | null;
}

const KEYS: PillarKey[] = ['year', 'month', 'day', 'hour'];
const diff = (a: string[], b: string[] | null | undefined): PillarKey[] =>
  b ? KEYS.filter((_, i) => a[i] !== b[i]) : [...KEYS];

/**
 * Three-way Bazi verification on every request. All engines receive the same true-solar
 * moment; any disagreement is a solar-term (节) or 立春 instant inside the birth hour/时辰,
 * where the more precise engine wins. Disagreement on day/hour pillars would indicate a bug.
 */
export function crossCheckPillars(
  shunshi: [string, string, string, string],
  reference: [string, string, string, string],
  ziwei: [string, string, string, string] | undefined,
): PillarCrossCheck {
  const ms = diff(reference, shunshi);
  const mz = diff(reference, ziwei);
  const agree = ms.length === 0 && mz.length === 0;
  let note: string | null = null;
  if (!agree) {
    const boundaryOnly = [...ms, ...mz].every((k) => k === 'year' || k === 'month');
    note = boundaryOnly
      ? 'Birth falls within the same hour/时辰 as a 节 or 立春 instant. Pillars resolved at the true-solar minute are authoritative; ' +
        (ms.length ? 'the Python engine (hour precision) ' : '') +
        (mz.length ? (ms.length ? 'and ' : '') + 'the Zi Wei calendar layer (时辰 midpoint) ' : '') +
        'landed on the other side of the boundary.'
      : 'Engines disagree on day/hour pillars — investigate; this is not a boundary effect.';
  }
  return {
    agree,
    authoritative: reference,
    engines: { shunshi, reference, ziwei: ziwei ?? null },
    mismatches: { shunshi: ms, ziwei: mz },
    note,
  };
}
