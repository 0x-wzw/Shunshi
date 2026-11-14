/**
 * 周易 core for the Shunshi 顺势 app — pure TypeScript, runs in the browser and on the server.
 *
 *   Trigrams    8 经卦 with 先天数, 五行, lines (bottom → top)
 *   Hexagrams   64 卦 keyed by (upper, lower); names, trigrams and 卦辞 from Ni Haixia's table
 *               (lib/nihai/tianji.ts), which the regression suite cross-checks against the
 *               Python engine's King Wen table
 *   Relations   变卦 (moving lines), 互卦 (nuclear), 错卦 (all lines inverted), 综卦 (turned over)
 *   Casting     三钱法 from line values 6/7/8/9; 梅花易数 年月日时起卦
 *   Judgement   梅花 体用生克 — the classical deterministic 吉凶 rule for a cast with moving lines
 */

import { HEXAGRAMS as NI_HEXAGRAMS } from '../nihai/tianji';

export type Element = '金' | '木' | '水' | '火' | '土';
export type TrigramKey = '乾' | '兑' | '离' | '震' | '巽' | '坎' | '艮' | '坤';

export interface Trigram {
  key: TrigramKey;
  symbol: string;
  nature: string;
  /** 先天八卦数 (乾1 兑2 离3 震4 巽5 坎6 艮7 坤8) — used by 梅花易数 */
  xiantian: number;
  element: Element;
  /** Lines bottom → top, true = yang. */
  lines: [boolean, boolean, boolean];
  direction: string;
}

export const TRIGRAMS: Record<TrigramKey, Trigram> = {
  乾: { key: '乾', symbol: '☰', nature: '天', xiantian: 1, element: '金', lines: [true, true, true], direction: '西北' },
  兑: { key: '兑', symbol: '☱', nature: '泽', xiantian: 2, element: '金', lines: [true, true, false], direction: '西' },
  离: { key: '离', symbol: '☲', nature: '火', xiantian: 3, element: '火', lines: [true, false, true], direction: '南' },
  震: { key: '震', symbol: '☳', nature: '雷', xiantian: 4, element: '木', lines: [true, false, false], direction: '东' },
  巽: { key: '巽', symbol: '☴', nature: '风', xiantian: 5, element: '木', lines: [false, true, true], direction: '东南' },
  坎: { key: '坎', symbol: '☵', nature: '水', xiantian: 6, element: '水', lines: [false, true, false], direction: '北' },
  艮: { key: '艮', symbol: '☶', nature: '山', xiantian: 7, element: '土', lines: [false, false, true], direction: '东北' },
  坤: { key: '坤', symbol: '☷', nature: '地', xiantian: 8, element: '土', lines: [false, false, false], direction: '西南' },
};

/** 先天八卦 order — rows/columns of the 8×8 grid. */
export const XIANTIAN_ORDER: TrigramKey[] = ['乾', '兑', '离', '震', '巽', '坎', '艮', '坤'];

const BY_XIANTIAN = new Map(XIANTIAN_ORDER.map((k) => [TRIGRAMS[k].xiantian, k]));

export function trigramFromLines(lines: readonly boolean[]): TrigramKey {
  const hit = XIANTIAN_ORDER.find((k) => TRIGRAMS[k].lines.every((l, i) => l === lines[i]));
  if (!hit) throw new Error(`invalid trigram lines ${lines}`);
  return hit;
}

export interface Hexagram {
  /** King Wen number 1–64 */
  number: number;
  name: string;
  /** e.g. 水风井 */
  fullName: string;
  upper: TrigramKey;
  lower: TrigramKey;
  /** Lines bottom → top, true = yang. */
  lines: boolean[];
  /** Unicode hexagram glyph (U+4DC0 block is in King Wen order). */
  glyph: string;
  judgement: string;
  niInterpretation: string;
  divination: string;
}

const HEX_BY_KEY = new Map<string, Hexagram>();
const HEX_BY_NUMBER = new Map<number, Hexagram>();
for (const h of NI_HEXAGRAMS) {
  const upper = h.upper as TrigramKey;
  const lower = h.lower as TrigramKey;
  const hex: Hexagram = {
    number: h.number,
    name: h.name,
    fullName: h.composition,
    upper,
    lower,
    lines: [...TRIGRAMS[lower].lines, ...TRIGRAMS[upper].lines],
    glyph: String.fromCodePoint(0x4dc0 + h.number - 1),
    judgement: h.meaning,
    niInterpretation: h.niInterpretation,
    divination: h.divination,
  };
  HEX_BY_KEY.set(upper + lower, hex);
  HEX_BY_NUMBER.set(h.number, hex);
}

export const ALL_HEXAGRAMS: Hexagram[] = [...HEX_BY_NUMBER.values()].sort((a, b) => a.number - b.number);

export function hexagram(upper: TrigramKey, lower: TrigramKey): Hexagram {
  const h = HEX_BY_KEY.get(upper + lower);
  if (!h) throw new Error(`no hexagram for ${upper}/${lower}`);
  return h;
}

export function hexagramByNumber(n: number): Hexagram {
  const h = HEX_BY_NUMBER.get(n);
  if (!h) throw new Error(`no hexagram #${n}`);
  return h;
}

export function hexagramFromLines(lines: readonly boolean[]): Hexagram {
  if (lines.length !== 6) throw new Error('a hexagram has six lines');
  return hexagram(trigramFromLines(lines.slice(3)), trigramFromLines(lines.slice(0, 3)));
}

/** 变卦: flip the moving lines (positions 1–6, bottom = 1). */
export function changed(h: Hexagram, moving: readonly number[]): Hexagram {
  return hexagramFromLines(h.lines.map((l, i) => (moving.includes(i + 1) ? !l : l)));
}

/** 互卦: lines 2-3-4 form the lower trigram, 3-4-5 the upper. */
export function nuclear(h: Hexagram): Hexagram {
  return hexagramFromLines([h.lines[1], h.lines[2], h.lines[3], h.lines[2], h.lines[3], h.lines[4]]);
}

/** 错卦: every line inverted. */
export function opposite(h: Hexagram): Hexagram {
  return hexagramFromLines(h.lines.map((l) => !l));
}

/** 综卦: the hexagram turned upside down. */
export function reversed(h: Hexagram): Hexagram {
  return hexagramFromLines([...h.lines].reverse());
}

// ─── Casting ────────────────────────────────────────────────────────────────

/** 三钱法 line values: 6 老阴 (moving), 7 少阳, 8 少阴, 9 老阳 (moving). */
export type LineValue = 6 | 7 | 8 | 9;

export interface Cast {
  method: 'coins' | 'meihua';
  primary: Hexagram;
  /** Moving line positions, 1 = bottom. */
  moving: number[];
  changed: Hexagram | null;
  nuclear: Hexagram;
  opposite: Hexagram;
  reversed: Hexagram;
  /** For coin casts: the six line values bottom → top. */
  values?: LineValue[];
}

function assemble(method: Cast['method'], primary: Hexagram, moving: number[], values?: LineValue[]): Cast {
  return {
    method,
    primary,
    moving,
    changed: moving.length ? changed(primary, moving) : null,
    nuclear: nuclear(primary),
    opposite: opposite(primary),
    reversed: reversed(primary),
    ...(values ? { values } : {}),
  };
}

/** Three coins: heads = 3, tails = 2; the sum is the line value. */
export function coinLine(coins: readonly [boolean, boolean, boolean]): LineValue {
  return coins.reduce<number>((s, heads) => s + (heads ? 3 : 2), 0) as LineValue;
}

export function castFromValues(values: readonly number[]): Cast {
  if (values.length !== 6 || !values.every((v) => v === 6 || v === 7 || v === 8 || v === 9)) {
    throw new RangeError('six line values, each 6, 7, 8 or 9, bottom to top');
  }
  const v = values as LineValue[];
  const primary = hexagramFromLines(v.map((x) => x === 7 || x === 9));
  const moving = v.flatMap((x, i) => (x === 6 || x === 9 ? [i + 1] : []));
  return assemble('coins', primary, moving, [...v]);
}

/**
 * 梅花易数 · 年月日时起卦.
 *   上卦 = (年支数 + 月 + 日) mod 8      (0 → 8, 先天数)
 *   下卦 = (年支数 + 月 + 日 + 时支数) mod 8
 *   动爻 = (年支数 + 月 + 日 + 时支数) mod 6   (0 → 6)
 * 年支数 / 时支数: 子 = 1 … 亥 = 12. Month and day are lunar.
 */
export function meihuaTime(p: { yearBranch: number; lunarMonth: number; lunarDay: number; hourBranch: number }): Cast {
  const yb = p.yearBranch + 1;
  const hb = p.hourBranch + 1;
  const upperN = (yb + p.lunarMonth + p.lunarDay) % 8 || 8;
  const total = yb + p.lunarMonth + p.lunarDay + hb;
  const lowerN = total % 8 || 8;
  const line = total % 6 || 6;
  const primary = hexagram(BY_XIANTIAN.get(upperN)!, BY_XIANTIAN.get(lowerN)!);
  return assemble('meihua', primary, [line]);
}

// ─── 体用 judgement ─────────────────────────────────────────────────────────

const GENERATES: Record<Element, Element> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const CONTROLS: Record<Element, Element> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };

export type ElementRelation = '比和' | '生我' | '我生' | '克我' | '我克';

/** Relation of `other` to `self`, from self's point of view. */
export function elementRelation(self: Element, other: Element): ElementRelation {
  if (self === other) return '比和';
  if (GENERATES[other] === self) return '生我';
  if (GENERATES[self] === other) return '我生';
  if (CONTROLS[other] === self) return '克我';
  return '我克';
}

export interface TiYong {
  ti: TrigramKey;
  yong: TrigramKey;
  relation: '用生体' | '体克用' | '比和' | '体生用' | '用克体';
  /** −2 … +2 */
  score: number;
  reading: string;
}

const TIYONG_TABLE: Record<ElementRelation, Pick<TiYong, 'relation' | 'score' | 'reading'>> = {
  生我: { relation: '用生体', score: 2, reading: '用生体，有进益之喜：外力助我，事易成。' },
  比和: { relation: '比和', score: 1, reading: '体用比和，百事顺遂：内外同气。' },
  我克: { relation: '体克用', score: 1, reading: '体克用，事可成但须用力：我能驾驭局面。' },
  我生: { relation: '体生用', score: -1, reading: '体生用，有耗泄之患：付出多于所得。' },
  克我: { relation: '用克体', score: -2, reading: '用克体，诸事不利：外部形势压制我方。' },
};

/**
 * 梅花 体用: the trigram holding the moving line(s) is 用 (the matter), the other is 体 (the
 * asker). With moving lines in both trigrams, the one with more moving lines is 用 (ties: upper).
 * A cast without moving lines (静卦) has no 体用 — returns null; read the 卦辞 instead.
 */
export function tiYong(c: Cast): TiYong | null {
  if (!c.moving.length) return null;
  const inLower = c.moving.filter((m) => m <= 3).length;
  const inUpper = c.moving.length - inLower;
  const yongIsUpper = inUpper >= inLower;
  const ti = yongIsUpper ? c.primary.lower : c.primary.upper;
  const yong = yongIsUpper ? c.primary.upper : c.primary.lower;
  const rel = elementRelation(TRIGRAMS[ti].element, TRIGRAMS[yong].element);
  return { ti, yong, ...TIYONG_TABLE[rel] };
}
