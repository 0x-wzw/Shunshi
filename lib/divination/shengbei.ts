/**
 * 打圣杯 (掷筊 / 擲筊) — the moon-block ritual, used here as the ACTION axis of the reading.
 *
 * Each block has a flat face and a rounded face. One throw lands as:
 *   圣杯 (聖筊)  one flat up, one flat down  — assent            p = 1/2
 *   笑杯         both flat faces up          — no clear answer    p = 1/4
 *   阴杯 (怒筊)  both flat faces down        — refusal            p = 1/4
 *
 * Convention used: ask one clear question about the intended action, throw up to three times and
 * stop at the first throw that is not 圣杯. Three consecutive 圣杯 (三圣杯) = the action is endorsed.
 */

export type CupThrow = '圣杯' | '笑杯' | '阴杯';
export type ActionOutcome = 'endorsed' | 'unclear' | 'declined';

/** Each element: is the block's flat face up? */
export function classifyThrow(flatUp: readonly [boolean, boolean]): CupThrow {
  if (flatUp[0] !== flatUp[1]) return '圣杯';
  return flatUp[0] ? '笑杯' : '阴杯';
}

/** Fair random throw using the platform CSPRNG (browser or Node). */
export function randomThrow(): [boolean, boolean] {
  const b = new Uint8Array(2);
  globalThis.crypto.getRandomValues(b);
  return [(b[0] & 1) === 1, (b[1] & 1) === 1];
}

export interface ShengbeiResult {
  throws: CupThrow[];
  /** Consecutive 圣杯 from the start. */
  holy: number;
  complete: boolean;
  outcome: ActionOutcome | null;
  /** −1 declined · 0 unclear · +1 endorsed */
  score: number | null;
  label: string | null;
  meaning: string | null;
}

export const MAX_THROWS = 3;

/** Evaluate a (possibly partial) throw sequence under the three-consecutive rule. */
export function evaluateShengbei(throws: readonly CupThrow[]): ShengbeiResult {
  const seq = throws.slice(0, MAX_THROWS);
  const firstMiss = seq.findIndex((t) => t !== '圣杯');
  const holy = firstMiss === -1 ? seq.length : firstMiss;
  const base = { throws: [...seq], holy };
  if (firstMiss === -1 && seq.length < MAX_THROWS) {
    return { ...base, complete: false, outcome: null, score: null, label: null, meaning: null };
  }
  if (firstMiss === -1) {
    return { ...base, complete: true, outcome: 'endorsed', score: 1, label: '三圣杯 · 允', meaning: '所问之事得允：此行动本身站得住。' };
  }
  if (seq[firstMiss] === '笑杯') {
    return {
      ...base, complete: true, outcome: 'unclear', score: 0, label: `${holy ? `${holy}圣` : ''}笑杯 · 未明`,
      meaning: '神明笑而不答：问题未问清，或心中已有答案。宜重新厘清所问再掷。',
    };
  }
  return {
    ...base, complete: true, outcome: 'declined', score: -1, label: `${holy ? `${holy}圣` : ''}阴杯 · 否`,
    meaning: '所问之事不允：此行动方案本身需要修正。',
  };
}
