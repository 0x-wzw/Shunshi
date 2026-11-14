/**
 * 八宅 命卦 (Ba Zhai Kua). Same formula as the Python engine (engine/celestial_computations/
 * fengshui.py) but takes the 立春-adjusted year from the minute-precise year pillar instead of a
 * fixed Feb-4 table, and returns all eight directions rather than only the 伏位 direction.
 *
 * Directions follow from trigram pairings (each relation is symmetric):
 *   生气 坎巽 坤艮 震离 乾兑 · 天医 坎震 坤兑 巽离 乾艮 · 延年 坎离 坤乾 震巽 兑艮
 *   祸害 坎兑 坤震 巽乾 离艮 · 六煞 坎乾 坤离 震艮 巽兑 · 五鬼 坎艮 坤巽 震乾 离兑
 *   绝命 坎坤 震兑 巽艮 乾离 · 伏位 = own trigram
 */

import { TRIGRAMS, type TrigramKey } from '../iching';

const KUA_TRIGRAM: Record<number, TrigramKey> = { 1: '坎', 2: '坤', 3: '震', 4: '巽', 6: '乾', 7: '兑', 8: '艮', 9: '离' };

const PAIRS: Record<string, Array<[TrigramKey, TrigramKey]>> = {
  生气: [['坎', '巽'], ['坤', '艮'], ['震', '离'], ['乾', '兑']],
  天医: [['坎', '震'], ['坤', '兑'], ['巽', '离'], ['乾', '艮']],
  延年: [['坎', '离'], ['坤', '乾'], ['震', '巽'], ['兑', '艮']],
  祸害: [['坎', '兑'], ['坤', '震'], ['巽', '乾'], ['离', '艮']],
  六煞: [['坎', '乾'], ['坤', '离'], ['震', '艮'], ['巽', '兑']],
  五鬼: [['坎', '艮'], ['坤', '巽'], ['震', '乾'], ['离', '兑']],
  绝命: [['坎', '坤'], ['震', '兑'], ['巽', '艮'], ['乾', '离']],
};

export const AUSPICIOUS = ['生气', '天医', '延年', '伏位'] as const;
export const INAUSPICIOUS = ['祸害', '六煞', '五鬼', '绝命'] as const;

const MEANING: Record<string, string> = {
  生气: '进取、事业、财运 — 最宜坐向与办公朝向',
  天医: '健康、贵人、化解',
  延年: '人和、合作、婚姻、长久',
  伏位: '稳定、守成、静心',
  祸害: '口舌、小损',
  六煞: '桃花纠缠、散财',
  五鬼: '是非、意外、小人',
  绝命: '大忌 — 避免久坐或开门于此',
};

const digitSum = (n: number) => { while (n >= 10) n = String(n).split('').reduce((a, d) => a + Number(d), 0); return n; };

/** `lichunYear`: the year in force at birth by 立春 (e.g. a 1990-01-20 birth → 1989). */
export function kuaNumber(lichunYear: number, gender: 'male' | 'female'): number {
  const base = digitSum(String(lichunYear).split('').reduce((a, d) => a + Number(d), 0));
  const kua = digitSum(gender === 'male' ? 11 - base : 4 + base);
  return kua === 5 ? (gender === 'male' ? 2 : 8) : kua;
}

export interface KuaReading {
  kua: number;
  trigram: TrigramKey;
  group: '东四命' | '西四命';
  element: string;
  directions: Array<{ name: string; trigram: TrigramKey; direction: string; auspicious: boolean; meaning: string }>;
}

export function kuaReading(lichunYear: number, gender: 'male' | 'female'): KuaReading {
  const kua = kuaNumber(lichunYear, gender);
  const own = KUA_TRIGRAM[kua];
  const partner = (pairs: Array<[TrigramKey, TrigramKey]>) => {
    const p = pairs.find(([a, b]) => a === own || b === own)!;
    return p[0] === own ? p[1] : p[0];
  };
  const dirs = [
    ...AUSPICIOUS.map((n) => ({ n, t: n === '伏位' ? own : partner(PAIRS[n]), auspicious: true })),
    ...INAUSPICIOUS.map((n) => ({ n, t: partner(PAIRS[n]), auspicious: false })),
  ];
  return {
    kua,
    trigram: own,
    group: [1, 3, 4, 9].includes(kua) ? '东四命' : '西四命',
    element: TRIGRAMS[own].element,
    directions: dirs.map(({ n, t, auspicious }) => ({ name: n, trigram: t, direction: TRIGRAMS[t].direction, auspicious, meaning: MEANING[n] })),
  };
}
