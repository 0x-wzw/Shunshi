/**
 * 七 · 综合解读: input validation, server-side re-derivation of cast / cups / verdict, and the
 * prompt — it must carry all six stages and the question, and must NOT carry birth date, clock
 * time, true-solar birth time, birthplace or the location pin.
 */
import assert from 'node:assert/strict';
import { castFromValues } from '../../lib/iching';
import { divinationReading } from '../../lib/divination/reading';
import { parseChartRequest } from '../../lib/shunshi/input';
import {
  INTERPRET_SYSTEM, InterpretInputError, buildInterpretPrompt, interpretContext, parseInterpretExtras,
} from '../../lib/divination/interpret';

const birth = {
  year: 1987, month: 6, day: 15, clockHour: 9, clockMinute: 42, gender: 'female', birthplace: 'sg-singapore',
  question: 'Should I launch the new product line in Q1?', targetDate: '2026-12-20T10:00',
  askLongitude: 103.8198, askUtcOffsetMinutes: 480,
};
const extras = {
  castValues: [7, 9, 8, 8, 6, 7], throws: ['圣杯', '圣杯', '圣杯'],
  factors: [{ key: 'ming', score: 62, headline: '五行缺火' }, { key: 'xiang', score: null, headline: '' }, { key: 'dushu', score: 48.6, headline: '文昌近命\u0007' }],
  locale: 'en',
};

// ── validation ──
const ok = parseInterpretExtras({ ...birth, ...extras });
assert.equal(ok.locale, 'en');
assert.equal(ok.factors[2].score, 49, 'scores are rounded');
assert.equal(ok.factors[2].headline, '文昌近命', 'control characters stripped');
assert.equal(parseInterpretExtras({ ...extras, locale: 'fr' }).locale, 'zh', 'unknown locale falls back to zh');
const bad = (patch: Record<string, unknown>, why: string) =>
  assert.throws(() => parseInterpretExtras({ ...extras, ...patch }), InterpretInputError, why);
bad({ castValues: [7, 8, 9] }, 'six lines');
bad({ castValues: [7, 8, 9, 6, 7, 10] }, 'line values 6–9 only');
bad({ throws: [] }, 'at least one throw');
bad({ throws: ['圣杯', '圣杯'] }, 'incomplete cup sequence');
bad({ throws: ['圣杯', 'x'] }, 'unknown throw');
bad({ throws: ['圣杯', '圣杯', '圣杯', '圣杯'] }, 'at most three throws');
bad({ factors: [{ key: 'luck', score: 1, headline: '' }] }, 'unknown factor');
bad({ factors: [{ key: 'ming', score: 1, headline: '' }, { key: 'ming', score: 2, headline: '' }] }, 'repeated factor');
bad({ factors: [{ key: 'ming', score: 101, headline: '' }] }, 'score range');
assert.equal(parseInterpretExtras({ ...extras, factors: [{ key: 'ming', score: 1, headline: 'x'.repeat(999) }] }).factors[0].headline.length, 240);

// ── re-derivation ──
const reading = divinationReading(parseChartRequest(birth));
const ctx = interpretContext(reading, ok);
assert.equal(ctx.cast.primary.number, castFromValues([7, 9, 8, 8, 6, 7]).primary.number);
assert.deepEqual(ctx.cast.moving, [2, 5]);
assert.equal(ctx.cups.outcome, 'endorsed');
assert.equal(ctx.verdict.band, reading.timing.band, 'verdict band follows the recomputed timing');
const declined = interpretContext(reading, parseInterpretExtras({ ...extras, throws: ['阴杯'] }));
assert.equal(declined.cups.outcome, 'declined');
assert.notEqual(declined.verdict.key, 'act', 'a declined action is never "act now"');

// ── prompt content ──
const prompt = buildInterpretPrompt(ctx);
assert.ok(prompt.includes(birth.question), 'question present');
assert.match(prompt, /<language>English<\/language>/);
for (const stage of ['命 charts', '卦 hexagrams', '杯 moon blocks', '断 verdict', '因 factors']) assert.ok(prompt.includes(stage), stage);
assert.ok(prompt.includes(reading.bazi.pillars.join(' ')), 'pillars');
assert.ok(prompt.includes(`#${ctx.cast.primary.number} ${ctx.cast.primary.name}`), 'cast hexagram');
assert.ok(prompt.includes(`changed #${ctx.cast.changed!.number}`), 'changed hexagram');
assert.ok(prompt.includes(ctx.verdict.title) && prompt.includes(ctx.verdict.english), 'verdict cell');
assert.ok(prompt.includes('一命 fate: 62 — 五行缺火'), 'factor line');
assert.ok(prompt.includes('二相 physiognomy: no input'), 'null score');
assert.ok(prompt.includes('四积阴德 merit: not provided'), 'missing factor');
for (const w of reading.windows) assert.ok(prompt.includes(w.date), `window ${w.date}`);
assert.match(buildInterpretPrompt({ ...ctx, locale: 'zh' }), /<language>简体中文<\/language>/);

// ── privacy: no raw birth details or location in the prompt ──
for (const leak of ['1987', reading.time.trueSolar, '09:42', '9:42', 'Singapore', '新加坡', 'sg-singapore', '103.8', String(birth.askLongitude)]) {
  assert.ok(!prompt.includes(leak), `prompt must not contain ${leak}`);
}
assert.ok(!INTERPRET_SYSTEM.includes('{'), 'system prompt is static text (cacheable, no interpolation)');

console.log('interpret: ok');
