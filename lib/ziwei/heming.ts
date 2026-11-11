/**
 * 合盘 — two-chart compatibility for marriage or business partnership.
 *
 * Shunshi-built, deterministic. Knowledge from lib/ziwei/heming-knowledge.ts (vendored from
 * ziwei-doushu; their analysis route is closed-source) implementing its five-step method:
 *
 *   1. 命格基础   命宫 stars, element relation, the compatibility pair table (§九)
 *   2. 宫位互参   天作之合: A's 夫妻 main star = B's 命宫 main star (and reverse)
 *   3. 日月       marriage mode: 太阳 in the woman's chart, 太阴 in the man's (classical convention)
 *   4. 飞化互参   each person's 生年四化 stars located in the OTHER chart — 禄 into 命/财/官 helps,
 *                忌 into 命 strains; marriage: 忌 into 夫妻; business: 忌 into 官禄/财帛
 *   5. 凶组合     廉贞 with 七杀/破军/贪狼 in 夫妻 (marriage); 巨门 in 兄弟/仆役 (business)
 *
 * Output is a 1–5 rating with every factor listed. It is a structured reading of classical
 * rules, not a prediction; the factor list is the deliverable, the number is a summary.
 */

import 'server-only';
import { STAR_DESCRIPTIONS } from './constants';
import { HEMING_SCORE_CRITERIA, SIHUA_IN_FUQI_GU, STAR_IN_FUQI_GU } from './heming-knowledge';
import { getSiHuaByStem } from './sihua';
import type { Palace, SiHua, ZiweiChart } from './types';

export type HemingMode = 'marriage' | 'business';

export interface HemingFactor {
  step: 1 | 2 | 3 | 4 | 5;
  points: number;
  finding: string;
}

export interface PersonSummary {
  label: string;
  mingGong: string[];
  fuqi: string[];
  fude: string[];
  guanlu: string[];
  xiongdi: string[];
  puyi: string[];
  element: string | null;
  birthYearStem: string;
  fuqiKnowledge?: { star: string; summary: string; good: string; bad: string; timing: string }[];
}

export interface HemingResult {
  mode: HemingMode;
  rating: 1 | 2 | 3 | 4 | 5;
  ratingMeaning: string;
  score: number;
  factors: HemingFactor[];
  a: PersonSummary;
  b: PersonSummary;
  crossTransforms: Array<{ from: 'A' | 'B'; type: SiHua; star: string; landsIn: string | null }>;
  source: string;
}

const STEMS = '甲乙丙丁戊己庚辛壬癸';
const GENERATES: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const CONTROLS: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };

const palace = (c: ZiweiChart, name: string): Palace | undefined =>
  c.palaces.find((p) => p.name.replace(/宫$/, '') === name.replace(/宫$/, ''));
const majors = (p?: Palace) => (p ? p.stars.filter((s) => s.type === 'major').map((s) => s.name) : []);
/** Major stars, borrowing from the opposite palace when empty (借星). */
const effectiveMajors = (p?: Palace) => {
  const m = majors(p);
  return m.length ? m : (p?.borrowedStars ?? []);
};
const has = (p: Palace | undefined, star: string) => !!p?.stars.some((s) => s.name === star);

function summarize(c: ZiweiChart, label: string, mode: HemingMode): PersonSummary {
  const ming = effectiveMajors(palace(c, '命宫'));
  const fuqi = effectiveMajors(palace(c, '夫妻'));
  return {
    label,
    mingGong: ming,
    fuqi,
    fude: effectiveMajors(palace(c, '福德')),
    guanlu: effectiveMajors(palace(c, '官禄')),
    xiongdi: effectiveMajors(palace(c, '兄弟')),
    puyi: effectiveMajors(palace(c, '仆役')),
    element: ming.length ? STAR_DESCRIPTIONS[ming[0]]?.element ?? null : null,
    birthYearStem: STEMS[c.lunarInfo.yearStem] ?? '',
    ...(mode === 'marriage'
      ? {
          fuqiKnowledge: fuqi.filter((s) => STAR_IN_FUQI_GU[s]).map((s) => {
            const k = STAR_IN_FUQI_GU[s];
            return { star: s, summary: k.summary, good: k.good, bad: k.bad, timing: k.timing };
          }),
        }
      : {}),
  };
}

/** §九 compatibility pairs, keyed on 命宫 main stars. */
const PAIR_RULES: Array<{ test: (a: string[], b: string[]) => boolean; points: number; finding: string }> = [
  { test: (a, b) => (a.includes('紫微') && b.includes('天府')) || (a.includes('天府') && b.includes('紫微')), points: 1.5, finding: '紫微 + 天府：帝星遇财库，相互成就，最稳定 ★★★★★' },
  { test: (a, b) => (a.includes('太阳') && b.includes('太阴')) || (a.includes('太阴') && b.includes('太阳')), points: 1, finding: '太阳 + 太阴：日月并明，阴阳调和 ★★★★' },
  { test: (a, b) => (a.includes('天梁') && b.includes('天同')) || (a.includes('天同') && b.includes('天梁')), points: 1, finding: '天梁 + 天同：老成与温和互补 ★★★★' },
  { test: (a, b) => a.includes('天相') || b.includes('天相'), points: 0.5, finding: '天相在命：印星佐才，适应性强 ★★★★' },
  { test: (a, b) => (a.includes('武曲') && b.includes('天同')) || (a.includes('天同') && b.includes('武曲')), points: 0.5, finding: '武曲 + 天同：刚柔互济 ★★★' },
  { test: (a, b) => a.includes('七杀') && b.includes('七杀'), points: -1, finding: '七杀 + 七杀：两虎相争，矛盾多 ★★' },
  { test: (a, b) => a.includes('破军') && b.includes('破军'), points: -1, finding: '破军 + 破军：彼此破坏，不稳 ★★' },
  {
    test: (a, b) => (a.includes('廉贞') && (b.includes('七杀') || b.includes('破军'))) || (b.includes('廉贞') && (a.includes('七杀') || a.includes('破军'))),
    points: -1.5, finding: '廉贞 + 七杀/破军：三凶组合之二，风险最高 ★',
  },
  {
    test: (a, b) => {
      const spl = (x: string[]) => x.some((s) => ['七杀', '破军', '贪狼'].includes(s));
      const jytl = (x: string[]) => x.some((s) => ['天机', '太阴', '天同', '天梁'].includes(s));
      return (spl(a) && jytl(b)) || (spl(b) && jytl(a));
    },
    points: 0.5, finding: '杀破狼 + 机月同梁：动静互补，一方开拓一方守成 ★★★',
  },
];

function crossFlying(from: ZiweiChart, to: ZiweiChart, who: 'A' | 'B') {
  const t = getSiHuaByStem(from.lunarInfo.yearStem);
  return (['禄', '权', '科', '忌'] as SiHua[]).map((type) => {
    const star = t[type];
    const p = to.palaces.find((pp) => pp.stars.some((s) => s.name === star));
    return { from: who, type, star, landsIn: p ? p.name.replace(/宫$/, '') : null };
  });
}

export function analyzeHeming(a: ZiweiChart, b: ZiweiChart, mode: HemingMode): HemingResult {
  const A = summarize(a, 'A', mode);
  const B = summarize(b, 'B', mode);
  const factors: HemingFactor[] = [];
  const add = (step: HemingFactor['step'], points: number, finding: string) => factors.push({ step, points, finding });

  // ── 1. 命格基础 ──
  if (A.element && B.element) {
    if (A.element === B.element) add(1, 0.5, `命宫主星五行同属${A.element}（比和）`);
    else if (GENERATES[A.element] === B.element) add(1, 0.75, `A 命宫${A.element}生 B 命宫${B.element}：A 扶持 B`);
    else if (GENERATES[B.element] === A.element) add(1, 0.75, `B 命宫${B.element}生 A 命宫${A.element}：B 扶持 A`);
    else if (CONTROLS[A.element] === B.element) add(1, -0.5, `A 命宫${A.element}克 B 命宫${B.element}：A 压制 B`);
    else if (CONTROLS[B.element] === A.element) add(1, -0.5, `B 命宫${B.element}克 A 命宫${A.element}：B 压制 A`);
  }
  for (const r of PAIR_RULES) if (r.test(A.mingGong, B.mingGong)) add(1, r.points, r.finding);
  const isSPL = (x: string[]) => x.some((s) => ['七杀', '破军', '贪狼'].includes(s));
  if (isSPL(A.mingGong) && isSPL(B.mingGong)) add(1, -0.5, '双方皆杀破狼格：两虎相争，需明确分工');

  // ── 2. 宫位互参 ──
  if (mode === 'marriage') {
    const aToB = A.fuqi.some((s) => B.mingGong.includes(s));
    const bToA = B.fuqi.some((s) => A.mingGong.includes(s));
    if (aToB && bToA) add(2, 2, '天作之合：双方夫妻宫主星互为对方命宫主星');
    else if (aToB) add(2, 1, 'A 夫妻宫主星 = B 命宫主星（单向对应）');
    else if (bToA) add(2, 1, 'B 夫妻宫主星 = A 命宫主星（单向对应）');
  } else {
    const comp = A.guanlu.some((s) => B.mingGong.includes(s)) || B.guanlu.some((s) => A.mingGong.includes(s));
    if (comp) add(2, 1, '一方官禄宫主星 = 对方命宫主星：事业方向天然契合');
    for (const [who, c] of [['A', a], ['B', b]] as const) {
      for (const pal of ['兄弟', '仆役']) {
        if (has(palace(c, pal), '巨门')) add(5, -1, `${who} 巨门在${pal}宫：倪师「跟朋友合伙会朋友变仇人」，合约与权责须写清`);
      }
      if (has(palace(c, '兄弟'), '禄存')) add(2, 0.5, `${who} 兄弟宫有禄存：合伙资金面稳`);
    }
  }

  // ── 3. 日月 (marriage) ──
  if (mode === 'marriage') {
    for (const [who, c] of [['A', a], ['B', b]] as const) {
      const key = c.birthInfo.gender === 'female' ? '太阳' : '太阴';
      const star = c.palaces.flatMap((p) => p.stars).find((s) => s.name === key);
      if (!star) continue;
      if (star.siHua === '忌') add(3, -1, `${who}（${c.birthInfo.gender === 'female' ? '女' : '男'}命）${key}化忌：古法主配偶缘受损`);
      else if (star.brightness === 'bright') add(3, 0.5, `${who}（${c.birthInfo.gender === 'female' ? '女' : '男'}命）${key}庙旺：古法主配偶得力`);
      else if (star.brightness === 'dim') add(3, -0.5, `${who}（${c.birthInfo.gender === 'female' ? '女' : '男'}命）${key}落陷`);
    }
  }

  // ── 4. 飞化互参 ──
  const cross = [...crossFlying(a, b, 'A'), ...crossFlying(b, a, 'B')];
  const good = mode === 'marriage' ? ['命宫', '命', '夫妻', '福德'] : ['命宫', '命', '官禄', '财帛'];
  const badJi = mode === 'marriage' ? ['夫妻'] : ['官禄', '财帛'];
  for (const x of cross) {
    const other = x.from === 'A' ? 'B' : 'A';
    if (!x.landsIn) continue;
    if ((x.type === '禄' || x.type === '科') && good.includes(x.landsIn)) {
      add(4, x.type === '禄' ? 1 : 0.5, `${x.from} 生年化${x.type}（${x.star}）入 ${other} ${x.landsIn}：${x.type === '禄' ? '对对方正向助力' : '和谐、互相尊重'}`);
    }
    if (x.type === '忌' && (x.landsIn === '命宫' || x.landsIn === '命')) add(4, -1, `${x.from} 生年化忌（${x.star}）入 ${other} 命宫：给对方带来压力`);
    if (x.type === '忌' && badJi.includes(x.landsIn)) {
      add(4, -1, mode === 'marriage'
        ? `${x.from} 生年化忌（${x.star}）入 ${other} 夫妻宫：${SIHUA_IN_FUQI_GU['化忌'].split('；')[0]}`
        : `${x.from} 生年化忌（${x.star}）入 ${other} ${x.landsIn}：${x.landsIn === '财帛' ? '消耗对方钱财' : '牵制对方事业'}`);
    }
  }
  const aJiB = cross.some((x) => x.from === 'A' && x.type === '忌' && (x.landsIn === '命宫' || x.landsIn === '命'));
  const bJiA = cross.some((x) => x.from === 'B' && x.type === '忌' && (x.landsIn === '命宫' || x.landsIn === '命'));
  if (aJiB && bJiA) add(4, -1, '双方互化忌入命：「冤家路窄」型，强烈但痛苦并存');

  // ── 5. 凶组合 (marriage) ──
  if (mode === 'marriage') {
    for (const [who, s] of [['A', A], ['B', B]] as const) {
      if (s.fuqi.includes('廉贞') && s.fuqi.some((x) => ['七杀', '破军', '贪狼'].includes(x))) {
        add(5, -1.5, `${who} 夫妻宫廉贞会${s.fuqi.filter((x) => x !== '廉贞').join('')}：倪师「非生离即死别」之组合`);
      }
    }
  }

  const score = factors.reduce((t, f) => t + f.points, 0);
  const rating = Math.max(1, Math.min(5, Math.round(3 + score / 2))) as HemingResult['rating'];
  const meaningKey = ['一星', '二星', '三星', '四星', '五星'][rating - 1] as keyof typeof HEMING_SCORE_CRITERIA;

  return {
    mode,
    rating,
    ratingMeaning: mode === 'marriage' ? HEMING_SCORE_CRITERIA[meaningKey] : `${rating}/5 — business-partnership reading of the same rules (官禄 · 兄弟/仆役 · 财帛)`,
    score: Math.round(score * 100) / 100,
    factors: factors.sort((x, y) => x.step - y.step),
    a: A,
    b: B,
    crossTransforms: cross,
    source: '倪海厦《天纪》+《紫微斗数全书》合盘五步法 (knowledge via ziwei-doushu lib/ziwei/heming-knowledge.ts, MIT)',
  };
}
