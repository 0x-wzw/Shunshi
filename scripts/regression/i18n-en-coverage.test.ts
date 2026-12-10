/**
 * EN locale must render English, not fall back to the canonical Chinese vocabulary.
 * Pins full English coverage for every hexagram, every Zi Wei pattern the engine can name,
 * the 八宅 directions, 体用 relations, cup outcomes, verdict advice, and the English
 * variants of the five-factor engine and the reading's timing breakdown.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { HEXAGRAMS_EN } from '../../lib/i18n/hexagrams-en';
import {
  BAZHAI_EN, CUP_OUTCOME_EN, TIYONG_EN, VERDICT_ADVICE_EN, patternEn, starLabelEn,
} from '../../lib/i18n/terms-en';
import { FACE_SHAPES, HAND_SHAPES, MERIT_ITEMS, dushuFactor, fengshuiFactor, mingFactor, xiangFactor, yindeFactor } from '../../lib/divination/five';
import { divinationReading } from '../../lib/divination/reading';
import { parseChartRequest } from '../../lib/shunshi/input';

const HAN = /[㐀-鿿]/;
const english = (label: string, s: string | undefined | null) => {
  assert.ok(s && s.trim(), `${label}: missing English`);
  assert.ok(!HAN.test(s), `${label}: contains Chinese → ${s}`);
};

// 64 hexagrams
for (let n = 1; n <= 64; n++) {
  const h = HEXAGRAMS_EN[n];
  assert.ok(h, `hexagram ${n} missing`);
  for (const k of ['name', 'pinyin', 'judgement', 'ni', 'divination'] as const) english(`hexagram ${n}.${k}`, h[k]);
}

// Every static pattern name in the Zi Wei engine
const dir = path.join(process.cwd(), 'lib/ziwei');
const names = new Set<string>();
for (const f of ['patterns.ts', 'patterns-dinggui.ts', 'patterns-dingfu.ts', 'patterns-dingpin.ts', 'patterns-dingza.ts']) {
  const src = readFileSync(path.join(dir, f), 'utf8');
  for (const m of src.matchAll(/name:\s*'([^']+)'/g)) names.add(m[1]);
  for (const m of src.matchAll(/name:\s*\w+\s*(?:===\s*'[^']+'\s*)?\?\s*'([^']{2,10})'\s*:\s*'([^']{2,10})'/g)) { names.add(m[1]); names.add(m[2]); }
}
assert.ok(names.size > 70, `expected the full pattern catalogue, got ${names.size}`);
for (const n of names) if (HAN.test(n)) english(`pattern ${n}`, patternEn(n));
// Pattern tags lead with the pinyin name, then a short meaning ("Sha Po Lang · …"), not a word-for-word calque.
for (const n of names) if (HAN.test(n)) assert.match(patternEn(n), /^[A-Z][a-z]+( [A-Z][a-z]+)* · [a-z]/, `pattern ${n} not "Pinyin · gloss": ${patternEn(n)}`);
assert.equal(patternEn('天机化禄入命'), 'Tian Ji Hua Lu · Prosperity in the Life palace');
english('templated pattern', patternEn('天机化禄入命'));
english('templated pattern', patternEn('巨门化忌入迁'));
english('star label', starLabelEn('紫微得化科'));
english('star label', starLabelEn('借天相'));

for (const k of ['生气', '天医', '延年', '伏位', '祸害', '六煞', '五鬼', '绝命']) { english(`bazhai ${k}`, BAZHAI_EN[k]?.name); english(`bazhai ${k}`, BAZHAI_EN[k]?.meaning); }
for (const k of ['用生体', '比和', '体克用', '体生用', '用克体']) english(`tiyong ${k}`, TIYONG_EN[k]?.reading);
for (const k of ['endorsed', 'unclear', 'declined'] as const) for (const b of ['favourable', 'neutral', 'unfavourable']) {
  english(`cup ${k}`, CUP_OUTCOME_EN[k].meaning);
  english(`advice ${k}.${b}`, VERDICT_ADVICE_EN[`${k}.${b}`]);
}
for (const o of [...FACE_SHAPES, ...HAND_SHAPES]) { english('shape', o.nameEn); english('shape', o.descriptionEn); }
for (const m of MERIT_ITEMS) english(`merit ${m.id}`, m.textEn);

// End-to-end: a reading, with every English field and the five factors in English
const r = divinationReading(parseChartRequest({ year: 1985, month: 3, day: 12, clockHour: 9, clockMinute: 15, gender: 'male', birthplace: 'my-kuala-lumpur', question: 'Should I accept the role?', targetDate: '2026-12-05T10:00' }));
english('emphasisEn', r.ziwei.emphasisEn);
for (const c of r.timing.components) { english('sourceEn', c.sourceEn); english('detailEn', c.detailEn); }
for (const t of r.topicsEn) english('topic', t);
for (const s of r.ziwei.mingGong) english(`mingGong ${s}`, starLabelEn(s));
for (const p of r.ziwei.patterns) english(`pattern ${p}`, patternEn(p));
const facts = [
  mingFactor(r.five.ming, 'en'),
  xiangFactor(r.bazi.dayMasterElement, r.bazi.strength, '木', '金', 'en'),
  fengshuiFactor(r.kua, null, 'en'),
  fengshuiFactor(r.kua, 200, 'en'),
  yindeFactor(['rescue'], 'en'),
  dushuFactor({ ...r.five.dushu, hoursPerWeek: 5 }, 'en'),
];
for (const f of facts) { english(`${f.key} english`, f.english); english(`${f.key} headline`, f.headline); f.details.forEach((d, i) => english(`${f.key} detail ${i}`, d)); }

console.log(`i18n EN coverage: 64 hexagrams, ${names.size} pattern names, five factors and reading fields`);
