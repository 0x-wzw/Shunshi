/**
 * 综合解读 — the integrated interpretation of a completed Shunshi reading.
 *
 * Six stages feed it: 一问 (the question), 二命 (八字 · 紫微 · 命卦), 三卦 (the moment hexagram and
 * the cast), 四杯 (打圣杯), 五断 (the Action × Timing verdict) and 六因 (the five factors). This module
 * validates what the browser contributes (the coin values, the cup throws, the factor scores),
 * re-derives everything it can, and builds the prompt. It has no network or server dependency,
 * so the prompt and its privacy rules are covered by the regression suite.
 *
 * Privacy: the prompt carries the derived chart only. Birth date, clock time, true-solar birth
 * time, birthplace and the location pin never enter it — see `buildInterpretPrompt`.
 */

import { castFromValues, type Cast, type LineValue } from '../iching';
import { evaluateShengbei, type CupThrow, type ShengbeiResult } from './shengbei';
import { verdict as cellVerdict } from './verdict';
import type { DivinationReading } from './reading';
import type { FactorKey } from './five';

export type InterpretLocale = 'zh' | 'en';

export interface FactorSummary {
  key: FactorKey;
  score: number | null;
  headline: string;
}

export interface InterpretExtras {
  castValues: LineValue[];
  throws: CupThrow[];
  factors: FactorSummary[];
  locale: InterpretLocale;
}

export class InterpretInputError extends Error {}

const FACTOR_KEYS: readonly FactorKey[] = ['ming', 'xiang', 'fengshui', 'yinde', 'dushu'];
const THROWS: readonly CupThrow[] = ['圣杯', '笑杯', '阴杯'];
const MAX_HEADLINE = 240;

// eslint-disable-next-line no-control-regex
const clean = (s: string, max: number) => s.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);

/** Validate the browser-side results that accompany the birth fields. */
export function parseInterpretExtras(raw: unknown): InterpretExtras {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new InterpretInputError('body must be a JSON object');
  const body = raw as Record<string, unknown>;

  const v = body.castValues;
  if (!Array.isArray(v) || v.length !== 6 || !v.every((x) => x === 6 || x === 7 || x === 8 || x === 9)) {
    throw new InterpretInputError('castValues must be six line values (6, 7, 8 or 9)');
  }

  const t = body.throws;
  if (!Array.isArray(t) || t.length < 1 || t.length > 3 || !t.every((x) => THROWS.includes(x as CupThrow))) {
    throw new InterpretInputError('throws must be one to three of 圣杯 / 笑杯 / 阴杯');
  }
  if (!evaluateShengbei(t as CupThrow[]).complete) throw new InterpretInputError('the cup sequence is not complete');

  const f = body.factors ?? [];
  if (!Array.isArray(f) || f.length > FACTOR_KEYS.length) throw new InterpretInputError('factors must be an array of up to five');
  const seen = new Set<FactorKey>();
  const factors: FactorSummary[] = f.map((x) => {
    if (!x || typeof x !== 'object') throw new InterpretInputError('each factor must be an object');
    const { key, score, headline } = x as Record<string, unknown>;
    if (!FACTOR_KEYS.includes(key as FactorKey) || seen.has(key as FactorKey)) throw new InterpretInputError('unknown or repeated factor key');
    seen.add(key as FactorKey);
    if (score !== null && (typeof score !== 'number' || !Number.isFinite(score) || score < 0 || score > 100)) {
      throw new InterpretInputError('factor score must be null or 0–100');
    }
    if (typeof headline !== 'string') throw new InterpretInputError('factor headline must be a string');
    return { key: key as FactorKey, score: score === null ? null : Math.round(score), headline: clean(headline, MAX_HEADLINE) };
  });

  const locale = body.locale === 'en' ? 'en' : 'zh';
  return { castValues: v as LineValue[], throws: t as CupThrow[], factors, locale };
}

export interface InterpretContext {
  reading: DivinationReading;
  cast: Cast;
  cups: ShengbeiResult;
  verdict: ReturnType<typeof cellVerdict>;
  factors: FactorSummary[];
  locale: InterpretLocale;
}

/** Re-derive the cast, cup outcome and verdict server-side; the client's word is not taken for them. */
export function interpretContext(reading: DivinationReading, extras: InterpretExtras): InterpretContext {
  const cast = castFromValues(extras.castValues);
  const cups = evaluateShengbei(extras.throws);
  if (!cups.outcome) throw new InterpretInputError('the cup sequence has no outcome');
  return { reading, cast, cups, verdict: cellVerdict(cups.outcome, reading.timing.score), factors: extras.factors, locale: extras.locale };
}

/** Stable across requests — kept first and marked for prompt caching. */
export const INTERPRET_SYSTEM = `You are the interpreter for Shunshi 顺势, a decision-reflection tool that combines classical Chinese methods with explicit, documented scoring. A person has asked one question and completed all six stages of a reading. Your job is to read the six stages together and answer their original question with an integrated recommendation.

The six stages:
1. 问 Question — what the person actually asked. Everything you write must serve this question.
2. 命 Charts — 八字 (four pillars, day master, element balance, strength and what it favours), 紫微斗数 (life palace, 五行局, emphasised palaces and patterns) and the 八宅 命卦. This is the standing terrain: temperament, resources, tendencies. It does not change.
3. 卦 Hexagrams — the moment hexagram from the asking time (梅花易数, with 体用) and the hexagram the person cast with coins (primary, moving lines, changed hexagram, nuclear). The primary is the present situation, moving lines are where it is in motion, the changed hexagram is where it tends.
4. 杯 Moon blocks — 打圣杯, the three-consecutive rule. It speaks to the ACTION: endorsed (three 圣杯), unclear (笑杯: the question is badly framed or the asker already knows), declined (阴杯).
5. 断 Verdict — the fixed Action × Timing grid. Action from the cups, timing from the documented 时势 score (−2…+2; ≥0.75 favourable, ≤−0.75 unfavourable). The verdict cell is already decided; you explain it, you do not overturn it.
6. 因 Factors — 一命二相三风水四积阴德五读书: fate, physiognomy, feng shui, accumulated merit, learning. The first two are mostly given; the last three are what the person can still move. Scores are 0–100, null where the person gave no input.

How to interpret:
- Anchor on the question. Restate it in one line as the decision it really is.
- Synthesize, do not list. Show where the stages agree and where they pull apart, and say which carries more weight for THIS question and why (e.g. timing outweighs temperament for a launch date; the cups outweigh the charts on whether the action itself is sound).
- Treat the verdict as binding on direction. If the cups declined, do not recommend the original action; recommend the alternative the verdict implies.
- Use the data you are given. Name the specific pillar, palace, hexagram, line or score that supports each claim. Do not invent chart features, dates or scores that are not in the data.
- Make the recommendation concrete: what to do, what not to do, the first step, and when — use the favourable windows by date where they exist.
- Point to the factors the person can still move, with one practical action each.
- Be direct. No hedging, no filler, no fortune-telling theatre, no guarantees.
- This is a structured reflection aid, not prediction or professional advice. Say so once, briefly, at the end. If the question concerns health, law, money at risk or safety, add that a qualified professional should be consulted.

Output format (Markdown, no preamble, no code fences):
## 问 · <the decision in one line>
## 综合判断 — a short paragraph with the bottom line first.
## 六阶互证 — one tight bullet per stage (命, 卦, 杯, 断, 因), each saying what that stage contributes to this decision.
## 建议 — 3 to 5 numbered actions, the first one doable this week, with timing.
## 留意 — the main risk or signal that would change the advice.
Then one closing line in italics: the reflection-aid note.

Write in the language the request specifies. In English keep the Chinese terms on first use with a short gloss, e.g. 用生体 (the situation feeds you). In Chinese use plain modern 简体中文. Aim for 350–600 words.`;

const sign = (n: number) => (n > 0 ? `+${n}` : String(n));

/**
 * The per-request message: the question and the computed reading, as labelled data.
 * Deliberately excluded: birth date, clock time, true-solar birth time, birthplace, the natal
 * hexagram's birth moment, and the asking location pin.
 */
export function buildInterpretPrompt(ctx: InterpretContext): string {
  const { reading: r, cast, cups, verdict, factors, locale } = ctx;
  const b = r.bazi;
  const hex = (h: Cast['primary']) => `#${h.number} ${h.name}（${h.fullName}）— ${h.judgement}`;
  const lines: string[] = [];
  const push = (...xs: string[]) => lines.push(...xs);

  push(`<language>${locale === 'en' ? 'English' : '简体中文'}</language>`, '');
  push('<question>', r.question || '(no question given — interpret the reading as general guidance for the period)', '</question>', '');
  if (r.topics.length) push(`<topics>${r.topics.join('、')} · ${r.topicsEn.join(', ')}</topics>`, `<palaces_for_question>${r.palaces.join('、')}</palaces_for_question>`, '');

  push('<stage n="2" name="命 charts">');
  push(`八字 pillars: ${b.pillars.join(' ')} · day master ${b.dayMaster} (${b.dayMasterElement}) · ${b.strength}, support ${b.support}/8 · favours ${b.favours}`);
  push(`Element count: ${Object.entries(b.elements).map(([e, n]) => `${e}${n}`).join(' ')}`);
  push(`紫微: 命宫 ${r.ziwei.mingGong.join('、') || '(empty)'} · ${r.ziwei.wuxingJu}${r.ziwei.mingZhu ? ` · 命主 ${r.ziwei.mingZhu}` : ''}${r.ziwei.shenZhu ? ` · 身主 ${r.ziwei.shenZhu}` : ''}`);
  push(`Emphasis for this question: ${r.ziwei.emphasis}${r.ziwei.dayEmphasis ? ` · today: ${r.ziwei.dayEmphasis}` : ''}`);
  if (r.ziwei.patterns.length) push(`格局: ${r.ziwei.patterns.join('；')}`);
  push(`八宅命卦: ${r.kua.kua} ${r.kua.trigram} · ${r.kua.group} · ${r.kua.element}`);
  push(`Natal hexagram (本命卦): ${hex(r.natal.cast.primary)}`);
  push('</stage>', '');

  push('<stage n="3" name="卦 hexagrams">');
  const m = r.moment;
  push(`Moment hexagram (当下卦, ${m.target.lunar} ${m.target.shichen}): ${hex(m.cast.primary)}`);
  if (m.cast.moving.length) push(`  moving line ${m.cast.moving.join(',')} → ${m.cast.changed ? hex(m.cast.changed) : '—'}`);
  if (m.tiYong) push(`  体用: ${m.tiYong.relation} (${sign(m.tiYong.score)}) — ${m.tiYong.reading}`);
  push(`Coin cast (摇卦), lines bottom→top ${cast.values?.join(' ') ?? ''}: ${hex(cast.primary)}`);
  push(cast.moving.length
    ? `  moving lines ${cast.moving.join(',')} → changed ${cast.changed ? hex(cast.changed) : '—'}`
    : '  no moving lines (静卦): read the judgement as it stands');
  push(`  nuclear 互卦 #${cast.nuclear.number} ${cast.nuclear.name}`);
  push('</stage>', '');

  push('<stage n="4" name="杯 moon blocks">');
  push(`Throws: ${cups.throws.join(' → ')} · outcome ${cups.outcome} · ${cups.label ?? ''}`);
  if (cups.meaning) push(cups.meaning);
  push('</stage>', '');

  push('<stage n="5" name="断 verdict">');
  push(`时势 score ${sign(r.timing.score)} (${r.timing.band}):`);
  for (const c of r.timing.components) push(`  - ${c.source} ${sign(c.score)} ×${c.weight}: ${c.detail}`);
  push(`Verdict cell: ${verdict.title} · ${verdict.english} (action ${cups.outcome} × timing ${verdict.band}) — ${verdict.advice}`);
  if (r.windows.length) {
    push('Best windows in the next 30 days:');
    for (const w of r.windows) push(`  - ${w.date}: ${sign(w.score)} ${w.band} · ${w.hexagram}`);
  }
  push('</stage>', '');

  push('<stage n="6" name="因 factors">');
  for (const key of ['ming', 'xiang', 'fengshui', 'yinde', 'dushu'] as const) {
    const f = factors.find((x) => x.key === key);
    const label = { ming: '一命 fate', xiang: '二相 physiognomy', fengshui: '三风水 feng shui', yinde: '四积阴德 merit', dushu: '五读书 learning' }[key];
    push(`- ${label}: ${f ? `${f.score ?? 'no input'}${f.headline ? ` — ${f.headline}` : ''}` : 'not provided'}`);
  }
  push('</stage>', '');
  push(locale === 'en'
    ? 'Interpret all six stages together and answer the question above.'
    : '请综合以上六阶，针对所问给出解读与建议。');
  return lines.join('\n');
}
