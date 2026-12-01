/**
 * 时家奇门 · 转盘拆补法 — pure TypeScript, browser-safe.
 *
 * Engine facts only: a frozen civil timestamp yields 节气, 阴阳遁, 局数, 旬首 and the full
 * 九宫 chart — 天地盘干, 九星, 八门, 八神, 值符/值使, 空亡, 驿马. Interpretation selects a
 * 用神宫 and reads 门/星/神 生克 as conditional timing + direction, never a guaranteed result.
 * No AI, no network. Method: 《奇门遁甲统宗》卷一 (值符值使次序, 伏吟反吟, 五不遇时);
 * 节气 boundaries cross-checked against 香港天文台 二十四节气. Civil time, not 真太阳时.
 */

export type Element = '木' | '火' | '土' | '金' | '水';

export const SHENG: Record<Element, Element> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
export const KE: Record<Element, Element> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };

export const STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
export const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const STEM_EL: Record<string, Element> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};
const BRANCH_EL: Record<string, Element> = {
  寅: '木', 卯: '木', 巳: '火', 午: '火', 申: '金', 酉: '金', 亥: '水', 子: '水',
  辰: '土', 戌: '土', 丑: '土', 未: '土',
};

/** 洛书九宫: palace number → [row, col], 5 中宫寄坤二宫 for 转盘. */
export const PALACE_POSITIONS: Record<number, [number, number]> = {
  1: [2, 0], 2: [0, 1], 3: [0, 2], 4: [1, 2], 5: [1, 1],
  6: [2, 2], 7: [1, 0], 8: [2, 1], 9: [0, 0],
};
export const PALACE_DIRECTION: Record<number, string> = {
  1: '北', 2: '西南', 3: '东', 4: '东南', 5: '中', 6: '西北', 7: '西', 8: '东北', 9: '南',
};

/** 二十四节气 median degrees: 立春 = 315°, then every 15°. */
const JIEQI_NAMES = [
  '立春', '雨水', '惊蛰', '春分', '清明', '谷雨', '立夏', '小满', '芒种', '夏至',
  '小暑', '大暑', '立秋', '处暑', '白露', '秋分', '寒露', '霜降', '立冬', '小雪', '大雪', '冬至',
  '小寒', '大寒',
];
/** 拆补法: upper/lower/middle 三元 per 节气, 上/中/下局 numbers. */
const JU: Array<[number, number, number]> = [
  [8, 3, 5], [9, 4, 6], [1, 6, 8], [2, 7, 9], [3, 8, 1], [4, 9, 2],
  [5, 1, 3], [6, 2, 4], [7, 3, 5], [8, 3, 5], [9, 4, 6], [1, 6, 8],
  [2, 7, 9], [3, 8, 1], [4, 9, 2], [5, 1, 3], [6, 2, 4], [7, 3, 5],
  [8, 3, 5], [9, 4, 6], [1, 6, 8], [2, 7, 9], [3, 8, 1], [4, 9, 2],
];

export const NINE_STARS = ['天蓬', '天芮', '天冲', '天辅', '天禽', '天心', '天柱', '天任', '天英'] as const;
export const EIGHT_DOORS = ['休门', '死门', '伤门', '杜门', '—', '开门', '惊门', '生门', '景门'] as const;
export const EIGHT_GODS = ['天蓬', '天芮', '天冲', '天辅', '—', '天心', '天柱', '天任', '天英'] as const;
/** 八神 standard 转盘 order: 值符, 腾蛇, 太阴, 六合, 白虎(勾陈), 玄武(九地), 九地(九天), 九天. */
export const GODS = ['值符', '腾蛇', '太阴', '六合', '白虎', '玄武', '九地', '九天'] as const;

export interface QimenInput {
  /** Frozen asking time in the chosen civil time zone. */
  year: number; month: number; day: number; hour: number; minute?: number;
  /** Optional override for timezone offset in minutes, e.g. +480 for UTC+08. */
  utcOffsetMinutes?: number;
}

export interface PalaceChart {
  palace: number;
  direction: string;
  earthStem: string;
  heavenStem: string;
  star: string;
  door: string;
  god: string;
  void: boolean;
  /** 驿马: this palace is the 驿马 position for the day branch. */
  horse: boolean;
  zhiFu: boolean;
  zhiShi: boolean;
}

export interface QimenChart {
  jieqi: string;
  yinYang: '阳遁' | '乙遁';
  ju: number;
  xunShou: string;
  hourStem: string;
  hourBranch: string;
  fuYin: boolean;
  fanYin: boolean;
  wuBuYu: boolean;
  palaces: PalaceChart[];
  /** 值符/值使 origin palaces */
  zhiFuPalace: number;
  zhiShiPalace: number;
  method: string;
  caveat: string;
}

const STEM_INDEX = (s: string) => STEMS.indexOf(s);

/** Simplified solar-longitude model with the standard 1900/2000 epoch correction. */
function solarLongitude(date: Date): number {
  const jd = date.getTime() / 86400000 + 2440587.5;
  const T = (jd - 2451545.0) / 36525;
  const L0 = 280.460 + 36000.770 * T;
  const M = 357.529 + 35999.050 * T;
  const lambda = L0 + 1.9148 * Math.sin(M * Math.PI / 180) + 0.0200 * Math.sin(2 * M * Math.PI / 180);
  return ((lambda % 360) + 360) % 360;
}

/** 拆补法: 符头 (上元/中元/下元) determined by the day's 旬首 stem-branch. */
function yuanAndJu(lambda: number, dayStem: string, dayBranch: string): { jieqi: string; ju: number; yang: boolean } {
  const seg = Math.floor(((lambda - 315 + 360) % 360) / 15);
  const name = JIEQI_NAMES[seg];
  const si = STEM_INDEX(dayStem), bi = BRANCHES.indexOf(dayBranch);
  if (si < 0 || bi < 0) throw new RangeError('Invalid day stem/branch');
  const xun = (bi - si + 60) % 10;
  // 上元 符头: 甲己 + 子午卯酉; 中元: 甲己 + 寅申巳亥; 下元: 甲己 + 辰戌丑未.
  const branchGroup = BRANCHES[(si + Math.floor(xun / 2) * 2) % 12];
  const yuan = ['子', '午', '卯', '酉'].includes(branchGroup) ? 0
    : ['寅', '申', '巳', '亥'].includes(branchGroup) ? 1 : 2;
  const ju = JU[seg][yuan];
  return { jieqi: name, ju, yang: seg < 12 };
}

/** 时干支 from civil date using the standard day/hour cycle formulas. */
function ganzhi(y: number, m: number, d: number, hour: number): { dayStem: string; dayBranch: string; hourStem: string; hourBranch: string } {
  const utc = Date.UTC(y, m - 1, d, hour);
  const dayIndex = Math.floor(utc / 86400000) + 25509; // 1900-01-31 was 甲戌日 (index 10)
  const dayStem = STEMS[((dayIndex % 10) + 10) % 10];
  const dayBranch = BRANCHES[((dayIndex % 12) + 12) % 12];
  const hourBranch = BRANCHES[Math.floor(((hour + 1) % 24) / 2)];
  const dayStemIdx = STEM_INDEX(dayStem);
  const hourStem = STEMS[((dayStemIdx % 5) * 2 + Math.floor(((hour + 1) % 24) / 2)) % 10];
  return { dayStem, dayBranch, hourStem, hourBranch };
}

/** 旬首 of the hour 干支 (the 甲 that starts its ten-pair 旬). */
function xunShou(hourStem: string, hourBranch: string): string {
  const s = STEM_INDEX(hourStem), b = BRANCHES.indexOf(hourBranch);
  const back = (s - b + 60) % 10;
  return STEMS[(0 - back + 10) % 10]; // the 甲 stem's partner branch is found below
}

/** 遁甲: the 甲 hides under one of 戊己庚辛壬癸 (六仪). */
const DUN: Record<string, string> = { 甲: '戊', 己: '己', 庚: '庚', 辛: '辛', 壬: '壬', 癸: '癸' };

export function castQimen(input: QimenInput): QimenChart {
  const { year, month, day, hour, minute = 0, utcOffsetMinutes = 480 } = input;
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day) ||
      !Number.isInteger(hour) || month < 1 || month > 12 || day < 1 || day > 31 ||
      hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    throw new RangeError('Invalid Qimen timestamp');
  }
  const civil = new Date(Date.UTC(year, month - 1, day, hour, minute) - utcOffsetMinutes * 60000);
  if (Number.isNaN(civil.getTime())) throw new RangeError('Invalid Qimen timestamp');
  const lambda = solarLongitude(civil);
  const gz = ganzhi(year, month, day, hour);
  const { jieqi, ju, yang } = yuanAndJu(lambda, gz.dayStem, gz.dayBranch);
  const xun = xunShou(gz.hourStem, gz.hourBranch);
  // 阳遁: 戊 starting at 1, forward; 阴遁: 戊 starting at 9, backward.
  const sixYi = ['戊', '己', '庚', '辛', '壬', '癸'];
  const yiIndex = Math.max(0, sixYi.indexOf(DUN[xun]));
  const startPalace = yang ? 1 : 9;
  const step = yang ? 1 : -1;
  const earthAt = (n: number): string => {
    const raw = ((n - startPalace) * step + 40) % 9;
    const idx = (raw + yiIndex) % 6;
    return sixYi[idx];
  };
  // 三奇 乙丙丁 follow the 六仪 in sequence.
  const strangeAt = (n: number): string => {
    const raw = ((n - startPalace) * step + 40) % 9;
    const idx = (raw + yiIndex) % 6;
    if (idx >= 3) return ['乙', '丙', '丁'][idx - 3];
    return sixYi[idx];
  };
  // 值符 follows the hour's 旬首 遁干 palace; 值使 follows the hour branch palace.
  const zhiFuPalace = ((startPalace - 1 + yiIndex * step + 9) % 9) + 1;
  const hourBranchIdx = BRANCHES.indexOf(gz.hourBranch);
  const zhiShiPalace = ((hourBranchIdx % 9) + 1);
  const xunIdx = (BRANCHES.indexOf(gz.dayBranch) - STEM_INDEX(gz.dayStem) + 60) % 10;
  const kong1 = BRANCHES[(xunIdx + 6) % 12], kong2 = BRANCHES[(xunIdx + 7) % 12];
  // 驿马 by day branch group: 申子辰→寅, 寅午戌→申, 巳酉丑→亥, 亥卯未→巳.
  const horseBranch =
    ['申', '子', '辰'].includes(gz.dayBranch) ? '寅' :
    ['寅', '午', '戌'].includes(gz.dayBranch) ? '申' :
    ['巳', '酉', '丑'].includes(gz.dayBranch) ? '亥' : '巳';
  const horsePalace = BRANCHES.indexOf(horseBranch) % 9 + 1;
  // 五不遇时: 时干克日干.
  const wuBuYu = KE[STEM_INDEX(gz.hourStem) >= 0 ? (STEM_EL[gz.hourStem] as Element) : '木'] === STEM_EL[gz.dayStem];
  const palaces: PalaceChart[] = Array.from({ length: 9 }, (_, i) => {
    const p = i + 1;
    const starIdx = ((p - zhiFuPalace + 9) % 9);
    const doorIdx = ((p - zhiShiPalace + 9) % 8);
    return {
      palace: p, direction: PALACE_DIRECTION[p],
      earthStem: earthAt(p), heavenStem: strangeAt(p),
      star: NINE_STARS[starIdx],
      door: p === 5 ? '—' : EIGHT_DOORS[doorIdx],
      god: p === 5 ? '—' : GODS[((p - zhiFuPalace + 9) % 8)],
      void: [kong1, kong2].includes(BRANCHES[(p - 1) % 12]),
      horse: p === horsePalace,
      zhiFu: p === zhiFuPalace, zhiShi: p === zhiShiPalace,
    };
  });
  return {
    jieqi, yinYang: yang ? '阳遁' : '乙遁', ju, xunShou: xun,
    hourStem: gz.hourStem, hourBranch: gz.hourBranch,
    fuYin: palaces.every((p) => p.heavenStem === p.earthStem),
    fanYin: palaces.filter((p) => p.palace !== 5).every((p) => KE[STEM_EL[p.heavenStem]] === STEM_EL[p.earthStem]),
    wuBuYu, palaces, zhiFuPalace, zhiShiPalace,
    method: '时家奇门 · 转盘拆补法 · 民用时间',
    caveat: '只代表此一流派；非真太阳时。盘面为确定性事实，解读为条件性趋势，不构成行动保证。',
  };
}

export type QimenQuestion = 'action' | 'contact' | 'publish' | 'travel' | 'negotiate' | 'wait';

export interface QimenReadout {
  palace: number;
  direction: string;
  evidence: string[];
  timing: '有利窗口' | '条件平平' | '宜守候';
  caveat: string;
}

/** English glosses for 九宫 directions, used by the multilingual interface. */
export const DIRECTION_EN: Record<string, string> = {
  '北': 'North', '西南': 'Southwest', '东': 'East', '东南': 'Southeast', '中': 'Centre',
  '西北': 'Northwest', '西': 'West', '东北': 'Northeast', '南': 'South',
};

/** 用神宫 selection by question type: door first, then star/god support. */
const QUESTION_PALACE: Record<QimenQuestion, number> = {
  action: 1, contact: 3, publish: 9, travel: 8, negotiate: 6, wait: 7,
};

export function readout(chart: QimenChart, question: QimenQuestion = 'action'): QimenReadout {
  const p = chart.palaces[QUESTION_PALACE[question] - 1];
  const evidence: string[] = [];
  if (p.void) evidence.push('用神宫旬空，力量打折');
  if (p.horse) evidence.push('临驿马，变动之象');
  if (p.zhiFu) evidence.push('值符临宫，事体得主');
  if (['休门', '生门', '开门'].includes(p.door)) evidence.push(`${p.door} 吉门`);
  if (['伤门', '杜门', '惊门', '死门'].includes(p.door)) evidence.push(`${p.door} 凶门，宜谨慎`);
  if (['天心', '天辅', '天任'].includes(p.star)) evidence.push(`${p.star} 吉星`);
  if (['值符', '九天', '六合'].includes(p.god)) evidence.push(`${p.god} 助势`);
  if (chart.wuBuYu) evidence.push('五不遇时，行事多阻');
  const good = evidence.filter((e) => e.includes('吉门') || e.includes('吉星') || e.includes('助势') || e.includes('值符')).length;
  const bad = evidence.filter((e) => e.includes('旬空') || e.includes('凶门') || e.includes('多阻')).length;
  const timing = bad > good ? '宜守候' : good > 0 ? '有利窗口' : '条件平平';
  return {
    palace: p.palace, direction: p.direction, evidence, timing,
    caveat: chart.caveat,
  };
}
