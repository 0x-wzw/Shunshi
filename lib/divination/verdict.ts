/**
 * Action × Timing — the Shunshi 顺势 verdict.
 *
 *   ACTION  (行)  from 打圣杯: is the intended action itself sound?           −1 · 0 · +1
 *   TIMING  (时)  from the reading: is now the moment?  favourable / neutral / unfavourable
 *
 * The six cells are fixed and documented; nothing is hidden in weights at this stage.
 */

import type { ActionOutcome } from './shengbei';

export type TimingBand = 'favourable' | 'neutral' | 'unfavourable';

export function timingBand(score: number): TimingBand {
  return score >= 0.75 ? 'favourable' : score <= -0.75 ? 'unfavourable' : 'neutral';
}

export interface Verdict {
  key: string;
  title: string;
  english: string;
  advice: string;
  tone: 'go' | 'steady' | 'wait' | 'rethink' | 'hold';
}

const CELLS: Record<ActionOutcome, Record<TimingBand, Verdict>> = {
  endorsed: {
    favourable: { key: 'act', title: '顺势而为', english: 'Act now', tone: 'go', advice: '行动得允，天时亦顺：按计划推进，抓住窗口。' },
    neutral: { key: 'steady', title: '稳中求进', english: 'Proceed in steps', tone: 'steady', advice: '行动可行，时势平平：分阶段推进，先做可逆的一步。' },
    unfavourable: { key: 'wait', title: '待时而动', english: 'Right move, wrong time', tone: 'wait', advice: '方向正确但时机未到：先备齐条件，择下一个有利窗口再动。' },
  },
  unclear: {
    favourable: { key: 'reframe', title: '审时度势', english: 'Reframe the question', tone: 'rethink', advice: '时势可用但所问未明：把行动拆成具体选项，逐一再问。' },
    neutral: { key: 'reframe', title: '审时度势', english: 'Reframe the question', tone: 'rethink', advice: '答案未明：先厘清自己真正要决定的是什么，再起卦掷杯。' },
    unfavourable: { key: 'hold', title: '静观其变', english: 'Hold and observe', tone: 'hold', advice: '所问未明且时势不顺：暂不决定，收集信息。' },
  },
  declined: {
    favourable: { key: 'alternative', title: '另辟蹊径', english: 'Good timing, different action', tone: 'rethink', advice: '时机可用，但这个方案不对：换一个做法利用此窗口。' },
    neutral: { key: 'hold', title: '静观其变', english: 'Hold and observe', tone: 'hold', advice: '方案不获允，时势亦平：暂停此方案，重新设计。' },
    unfavourable: { key: 'hold', title: '静观其变', english: 'Hold and observe', tone: 'hold', advice: '方案与时机皆不顺：不宜行动，守成为上。' },
  },
};

export function verdict(action: ActionOutcome, timingScore: number): Verdict & { band: TimingBand } {
  const band = timingBand(timingScore);
  return { ...CELLS[action][band], band };
}

export const VERDICT_GRID = CELLS;
