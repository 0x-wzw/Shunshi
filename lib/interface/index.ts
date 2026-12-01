/**
 * The timing ↔ action interface.
 *
 * Two independent deterministic layers sit alongside the existing 时势 score and 打圣杯:
 *   · 奇门 (Qimen) — WHERE and WHEN: 用神宫, 方向, 时机窗口.
 *   · 六爻 (Liuyao) — WHETHER conditions support acting: 用神旺衰 → 推进/等待/调整.
 *
 * Both consume frozen facts only. This module never re-casts a chart, never calls AI, and
 * never converts a conditional tendency into a verdict. It is browser-safe (pure TS).
 */

import { castQimen, readout as qimenReadout, DIRECTION_EN, type QimenInput, type QimenQuestion } from '../qimen';
import { castLiuyao, readout as liuyaoReadout, type CastInput, type QuestionCategory } from '../liuyao';
import type { ActionOutcome } from '../divination/shengbei';
import { verdict, type Verdict } from '../divination/verdict';

export type Locale = 'zh-Hans' | 'zh-Hant' | 'en';

export interface InterfaceInput {
  qimen: QimenInput;
  liuyao: CastInput;
  question: QimenQuestion;
  category: QuestionCategory;
  /** existing Shunshi 时势 score from /api/divination */
  timingScore: number;
  /** existing 打圣杯 outcome */
  action: ActionOutcome;
  locale?: Locale;
}

export interface TimingActionInterface {
  qimen: ReturnType<typeof castQimen>;
  qimenView: ReturnType<typeof qimenReadout>;
  liuyao: ReturnType<typeof castLiuyao>;
  liuyaoView: ReturnType<typeof liuyaoReadout>;
  verdict: Verdict & { band: string };
  /** how the two new layers modulate the existing verdict, in plain language */
  synthesis: string[];
  caveat: string;
}

export function timingActionInterface(input: InterfaceInput): TimingActionInterface {
  const qimen = castQimen(input.qimen);
  const liuyao = castLiuyao(input.liuyao);
  const qimenView = qimenReadout(qimen, input.question);
  const liuyaoView = liuyaoReadout(liuyao, input.category);
  const v = verdict(input.action, input.timingScore);
  const isEn = input.locale === 'en';
  const synthesis: string[] = [];

  if (qimenView.timing === '宜守候') synthesis.push(isEn
    ? 'Qimen: no support at the 用神 palace — hold for a better window.'
    : '奇门：用神宫无支持，时机宜守候。');
  else if (qimenView.timing === '有利窗口') synthesis.push(isEn
    ? `Qimen: a favourable window toward ${DIRECTION_EN[qimenView.direction] ?? qimenView.direction}.`
    : `奇门：${qimenView.direction}方见到有利窗口。`);
  else synthesis.push(isEn ? 'Qimen: conditions are neutral — direction only.' : '奇门：条件平平，方向参考为主。');

  if (liuyaoView.tendency === '推进') synthesis.push(isEn
    ? 'Liuyao: the 用神 gains month/day support — conditions favour moving.'
    : '六爻：用神得月日生扶，条件支持推进。');
  else if (liuyaoView.tendency === '等待') synthesis.push(isEn
    ? 'Liuyao: the 用神 is restrained or void — wait for conditions to ripen.'
    : '六爻：用神受制或旬空，宜等条件成熟。');
  else synthesis.push(isEn
    ? `Liuyao: ${liuyaoView.tendency} — complete the conditions before acting.`
    : `六爻：${liuyaoView.tendency}——先补齐条件再动。`);

  if (input.timingScore <= -0.75) synthesis.push(isEn
    ? 'Timing: unfavourable now — hold, then move.'
    : '时势：当下不利，先守后动。');

  return {
    qimen, qimenView, liuyao, liuyaoView,
    verdict: v, synthesis,
    caveat: isEn
      ? 'Both layers give conditional trends only; they do not overwrite the six-cell verdict. Medical, legal, financial and safety decisions rely on real-world evidence and professional advice.'
      : '两层只提供条件性趋势，不改写既有六格断语；医疗、法律、财务与安全事项以现实资料与专业意见为准。',
  };
}
