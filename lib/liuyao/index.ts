/**
 * 六爻 / 纳甲筮法 — pure TypeScript, browser-safe.
 *
 * Engine facts only: six frozen coin results (6/7/8/9) produce 本卦, 变卦, 动爻 and the
 * 纳甲/京房 layers (干支, 五行, 六亲, 六兽, 世应, 旬空, 伏神). Interpretation is conditional:
 * 用神 is selected by question category; 月日旺衰 and 生克冲合 are presented as evidence,
 * not as guaranteed outcomes. No AI, no randomness, no network.
 *
 * Method reference: 《增删卜易》 (六合/六冲 context, 世应, 动变 回头生/克).
 */

import { hexagramFromLines, type Hexagram } from '../iching';

export type Element = '木' | '火' | '土' | '金' | '水';

export const ELEMENT_SHENG: Record<Element, Element> = {
  木: '火', 火: '土', 土: '金', 金: '水', 水: '木',
};
export const ELEMENT_KE: Record<Element, Element> = {
  木: '土', 土: '水', 水: '火', 火: '金', 金: '木',
};

export interface Line {
  /** 1 = 初爻 … 6 = 上爻 */
  position: number;
  /** coin sum: 6 老阴, 7 少阳, 8 少阴, 9 老阳 */
  value: 6 | 7 | 8 | 9;
  yang: boolean;
  moving: boolean;
  /** 纳甲 天干 */
  stem: string;
  /** 纳甲 地支 */
  branch: string;
  element: Element;
  /** 六亲, relative to the chart's 卦宫五行 */
  relation: string;
  /** 六兽, from the day stem */
  beast: string;
  /** 世 / 应 marker */
  role?: '世' | '应';
  void: boolean;
}

export interface LiuyaoChart {
  primary: Hexagram;
  changed: Hexagram | null;
  lines: Line[];
  moving: number[];
  palace: string;
  palaceElement: Element;
  dayStem: string;
  dayBranch: string;
  monthBranch: string;
  xunKong: [string, string];
}

export type QuestionCategory =
  | 'career' | 'relationship' | 'money' | 'legal' | 'travel' | 'health' | 'general';

const STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const BRANCH_ELEMENT: Record<string, Element> = {
  寅: '木', 卯: '木', 巳: '火', 午: '火',
  申: '金', 酉: '金', 亥: '水', 子: '水',
  辰: '土', 戌: '土', 丑: '土', 未: '土',
};

/** 京房 八卦纳甲: lower trigram stems, upper trigram stems, by line position. */
const NAJIA_LOWER: Record<string, string[]> = {
  乾: ['甲', '甲', '甲'], 坤: ['乙', '乙', '乙'],
  震: ['庚', '庚', '庚'], 巽: ['辛', '辛', '辛'],
  坎: ['戊', '戊', '戊'], 离: ['己', '己', '己'],
  艮: ['丙', '丙', '丙'], 兑: ['丁', '丁', '丁'],
};
const NAJIA_UPPER: Record<string, string[]> = {
  乾: ['壬', '壬', '壬'], 坤: ['癸', '癸', '癸'],
  震: ['庚', '庚', '庚'], 巽: ['辛', '辛', '辛'],
  坎: ['戊', '戊', '戊'], 离: ['己', '己', '己'],
  艮: ['丙', '丙', '丙'], 兑: ['丁', '丁', '丁'],
};
/** 纳甲 地支 by trigram, bottom → top (初/二/三 or 四/五/上). */
const NAJIA_BRANCH: Record<string, string[]> = {
  乾: ['子', '寅', '辰'], 坤: ['未', '巳', '卯'],
  震: ['子', '寅', '辰'], 巽: ['丑', '亥', '酉'],
  坎: ['寅', '辰', '午'], 离: ['亥', '丑', '卯'],
  艮: ['辰', '午', '申'], 兑: ['巳', '卯', '丑'],
};
/** 京房 八宫卦: which palace each hexagram belongs to. */
const PALACE_BY_NUMBER: Record<number, string> = {
  1: '乾', 2: '坤', 3: '屯', 4: '蒙', 5: '需', 6: '讼', 7: '师', 8: '比',
  9: '小畜', 10: '履', 11: '泰', 12: '否', 13: '同人', 14: '大有', 15: '谦', 16: '豫',
  17: '随', 18: '蛊', 19: '临', 20: '观', 21: '噬嗑', 22: '贲', 23: '剥', 24: '复',
  25: '无妄', 26: '大畜', 27: '颐', 28: '大过', 29: '坎', 30: '离',
  31: '咸', 32: '恒', 33: '遁', 34: '大壮', 35: '晋', 36: '明夷',
  37: '家人', 38: '睽', 39: '蹇', 40: '解', 41: '损', 42: '益',
  43: '夬', 44: '姤', 45: '萃', 46: '升', 47: '困', 48: '井',
  49: '革', 50: '鼎', 51: '震', 52: '艮', 53: '渐', 54: '归妹',
  55: '丰', 56: '旅', 57: '巽', 58: '兑', 59: '涣', 60: '节',
  61: '中孚', 62: '小过', 63: '既济', 64: '未济',
};
const PALACE_ELEMENT: Record<string, Element> = {
  乾: '金', 兑: '金', 坤: '土', 艮: '土', 离: '火', 坎: '水', 震: '木', 巽: '木',
};
/** 六兽 order by day stem: 青龙 → 朱雀 → 勾陈 → 腾蛇 → 白虎 → 玄武. */
const BEAST_START: Record<string, number> = {
  甲: 0, 乙: 1, 丙: 2, 丁: 3, 戊: 4, 己: 5, 庚: 0, 辛: 1, 壬: 2, 癸: 3,
};
const BEASTS = ['青龙', '朱雀', '勾陈', '腾蛇', '白虎', '玄武'];

function relationTo(palaceElement: Element, lineElement: Element): string {
  if (lineElement === palaceElement) return '兄弟';
  if (ELEMENT_SHENG[palaceElement] === lineElement) return '子孙';
  if (ELEMENT_SHENG[lineElement] === palaceElement) return '父母';
  if (ELEMENT_KE[palaceElement] === lineElement) return '妻财';
  if (ELEMENT_KE[lineElement] === palaceElement) return '官鬼';
  return '兄弟';
}

/** 旬空: the two branches missing from the ten-pair 旬 containing the day. */
function xunKong(dayStem: string, dayBranch: string): [string, string] {
  const s = STEMS.indexOf(dayStem), b = BRANCHES.indexOf(dayBranch);
  if (s < 0 || b < 0 || (s - b + 60) % 2 !== 0) throw new RangeError('Invalid 干支 day');
  // A 旬 starts at the 甲 whose branch pairs by parity. Count pairs from 甲子.
  const stemToJia = (s - 0 + 10) % 10;
  const branchAtJia = ((b - stemToJia) % 12 + 12) % 12;
  const kongStart = (branchAtJia + 10) % 12;
  return [BRANCHES[kongStart], BRANCHES[(kongStart + 1) % 12]];
}

export interface CastInput {
  /** six coin sums, 初爻 first */
  values: Array<6 | 7 | 8 | 9>;
  dayStem: string;
  dayBranch: string;
  monthBranch: string;
}

export function castLiuyao(input: CastInput): LiuyaoChart {
  const v = input.values;
  if (v.length !== 6 || v.some((x) => ![6, 7, 8, 9].includes(x))) {
    throw new RangeError('六爻 requires exactly six coin sums, each 6/7/8/9');
  }
  const yang = v.map((x) => x === 7 || x === 9);
  const moving = v.map((x) => x === 6 || x === 9);
  const primary = hexagramFromLines(yang);
  const changedYang = yang.map((y, i) => (moving[i] ? !y : y));
  const changed = moving.some(Boolean) ? hexagramFromLines(changedYang) : null;

  const palace = PALACE_BY_NUMBER[primary.number];
  if (!palace) throw new RangeError(`No 八宫 palace for hexagram #${primary.number}`);
  const palaceElement = PALACE_ELEMENT[palace];
  const lower = primary.lower, upper = primary.upper;
  const lowerStems = NAJIA_LOWER[lower], upperStems = NAJIA_UPPER[upper];
  const lowerBranches = NAJIA_BRANCH[lower], upperBranches = NAJIA_BRANCH[upper];
  const [kong1, kong2] = xunKong(input.dayStem, input.dayBranch);
  const beastStart = BEAST_START[input.dayStem];
  const lines: Line[] = v.map((value, i) => {
    const isUpper = i >= 3;
    const branch = (isUpper ? upperBranches : lowerBranches)[i % 3];
    const element = BRANCH_ELEMENT[branch];
    return {
      position: i + 1, value, yang: yang[i], moving: moving[i],
      stem: (isUpper ? upperStems : lowerStems)[i % 3],
      branch, element,
      relation: relationTo(palaceElement, element),
      beast: BEASTS[(beastStart + i) % 6],
      void: branch === kong1 || branch === kong2,
    };
  });
  // 世爻: 八宫 rule — 八纯卦 世在上爻, 一世→初, 二世→二 … 五世→五, 游魂→四, 归魂→三.
  const shiIndex = palace === primary.fullName.slice(0, -1) ? 5 : shiPosition(primary.number, palace);
  lines[shiIndex].role = '世';
  lines[(shiIndex + 3) % 6].role = '应';
  return {
    primary, changed, lines, moving: moving.flatMap((m, i) => (m ? [i + 1] : [])),
    palace, palaceElement,
    dayStem: input.dayStem, dayBranch: input.dayBranch, monthBranch: input.monthBranch,
    xunKong: [kong1, kong2],
  };
}

/** 八宫 世爻 position by hexagram's relation to its palace head. */
function shiPosition(number: number, palace: string): number {
  const heads: Record<string, number> = {
    乾: 1, 坤: 2, 坎: 29, 离: 30, 震: 51, 艮: 52, 巽: 57, 兑: 58,
  };
  const generators: Record<string, number> = {
    乾: 6, 坤: 7, 坎: 4, 离: 5, 震: 8, 艮: 9, 巽: 10, 兑: 11,
  };
  if (heads[palace] === number) return 5;
  if (generators[palace] === number) return 0;
  // 游魂 (hexagram 4th in palace sequence) → 四爻; 归魂 (8th) → 三爻.
  const order = PALACE_ORDER[palace] ?? [];
  const at = order.indexOf(number);
  if (at === 4) return 3;
  if (at === 7) return 2;
  if (at >= 0 && at <= 3) return at;
  return 4;
}

/** 京房 八宫 sequence: 本宫, 一世, 二世, 三世, 四世(游魂), 五世, 一世(归魂)… — head + 7 changes. */
const PALACE_ORDER: Record<string, number[]> = {
  乾: [1, 6, 33, 12, 25, 5, 35, 2],
  坤: [2, 24, 3, 29, 20, 8, 36, 1],
  坎: [29, 60, 27, 3, 48, 7, 40, 63],
  离: [30, 55, 37, 21, 22, 13, 49, 64],
  震: [51, 17, 16, 11, 54, 32, 62, 42],
  艮: [52, 18, 26, 10, 53, 39, 20, 23],
  巽: [57, 9, 59, 58, 28, 18, 61, 27],
  兑: [58, 10, 61, 19, 45, 41, 38, 8],
};

/** 用神 by question category, in 六亲 terms. */
export const YONGSHEN: Record<QuestionCategory, string> = {
  career: '官鬼', relationship: '妻财', money: '妻财', legal: '官鬼',
  travel: '子孙', health: '子孙', general: '世',
};

export interface LiuyaoReadout {
  yongshen: string;
  evidence: string[];
  tendency: '推进' | '等待' | '补充资料' | '调整做法';
  caveat: string;
}

/**
 * Conditional readout. Never a verdict: the caller must present it as a tendency under
 * the frozen chart, not as a guaranteed result.
 */
export function readout(chart: LiuyaoChart, category: QuestionCategory): LiuyaoReadout {
  const want = YONGSHEN[category];
  const candidates = want === '世'
    ? chart.lines.filter((l) => l.role === '世')
    : chart.lines.filter((l) => l.relation === want);
  const evidence: string[] = [];
  const monthEl = BRANCH_ELEMENT[chart.monthBranch];
  const dayEl = BRANCH_ELEMENT[chart.dayBranch];
  if (!candidates.length) {
    evidence.push(`用神「${want}」未现于卦中（伏神或另择用神）`);
    return {
      yongshen: want, evidence, tendency: '补充资料',
      caveat: '用神不上卦，先厘清所问对象。六冲/六合等结构只作条件标签，不等于成败。',
    };
  }
  for (const l of candidates) {
    if (l.void) evidence.push(`${l.branch} 旬空，力量打折`);
    if (ELEMENT_SHENG[monthEl] === l.element || monthEl === l.element) evidence.push(`${l.branch} 得月令`);
    if (ELEMENT_SHENG[dayEl] === l.element || dayEl === l.element) evidence.push(`${l.branch} 得日辰`);
    if (ELEMENT_KE[dayEl] === l.element) evidence.push(`${l.branch} 受日辰克制`);
    if (l.moving) evidence.push(`${l.position}爻动（${l.value === 9 ? '老阳' : '老阴'}）`);
    if (l.role === '世') evidence.push('临世爻，事主与所问直接相关');
  }
  const strong = candidates.some((l) => !l.void &&
    (ELEMENT_SHENG[monthEl] === l.element || monthEl === l.element ||
     ELEMENT_SHENG[dayEl] === l.element || dayEl === l.element));
  const blocked = candidates.every((l) => l.void || ELEMENT_KE[dayEl] === l.element);
  const tendency = blocked ? '等待' : strong ? '推进' : '调整做法';
  return {
    yongshen: want, evidence, tendency,
    caveat: '六冲/六合等结构只作条件标签，不等于成败；医疗、法律、财务事项以现实资料与专业意见为准。',
  };
}

export { STEMS, BRANCHES, BRANCH_ELEMENT, BEASTS };
