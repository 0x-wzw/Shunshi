/**
 * 一命二相三风水，四积阴德五读书 — the five factors of fortune, ranked by traditional weight.
 *
 * Pure TypeScript (browser + server). The ordering is also a gradient of agency, which the
 * app makes explicit: 命 is given at birth, 相 is mostly given, 风水 can be adjusted, and
 * 积阴德 and 读书 are entirely one's own doing.
 *
 *   一命  八字 element balance + 紫微 格局 (structure, not "good or bad")
 *   二相  五形 face / hand shape (倪师《天纪》五形论 — 越纯越贵) vs the 日主's favoured elements
 *   三风水 罗盘 — 坐向, 二十四山, 宅命相配 (东四宅/西四宅 vs 东四命/西四命), facing in a 命卦 吉方
 *   四积阴德 功过格 self-ledger (《了凡四训》) — reflective, kept on the user's device
 *   五读书 文昌 / 文曲 / 化科 placement, 八字 印星, and actual study hours
 */

import { elementRelation, TRIGRAMS, type Element, type TrigramKey } from '../iching';
import type { KuaReading } from './kua';
import { BAZHAI_EN, BRIGHTNESS_EN, DIRECTION_EN, ELEMENT_EN, GROUP_EN, RELATION_EN, STEM_PINYIN, palaceEn, starShort, trigramEn } from '../i18n/terms-en';

/** Output language for the factor text. The scores do not depend on it. */
export type Lang = 'zh' | 'en';

export const AGENCY_EN: Record<Factor['agency'], string> = {
  先天所定: 'Fixed at birth', 大半先天: 'Mostly inborn', 可以调整: 'Adjustable', 全在自己: 'Entirely yours',
};
export const TITLE_EN: Record<FactorKey, string> = {
  ming: '1 · Destiny', xiang: '2 · Physiognomy', fengshui: '3 · Feng shui', yinde: '4 · Hidden merit', dushu: '5 · Learning',
};
/** 二十四山 romanised: stems/branches by pinyin, trigrams by name. */
export const MOUNTAIN_EN: Record<string, string> = {
  子: 'Zi', 癸: 'Gui', 丑: 'Chou', 艮: 'Gen', 寅: 'Yin', 甲: 'Jia', 卯: 'Mao', 乙: 'Yi', 辰: 'Chen', 巽: 'Xun', 巳: 'Si', 丙: 'Bing',
  午: 'Wu', 丁: 'Ding', 未: 'Wei', 坤: 'Kun', 申: 'Shen', 庚: 'Geng', 酉: 'You', 辛: 'Xin', 戌: 'Xu', 乾: 'Qian', 亥: 'Hai', 壬: 'Ren',
};

export type FactorKey = 'ming' | 'xiang' | 'fengshui' | 'yinde' | 'dushu';

export interface Factor {
  key: FactorKey;
  rank: 1 | 2 | 3 | 4 | 5;
  title: string;
  english: string;
  agency: '先天所定' | '大半先天' | '可以调整' | '全在自己' ;
  /** 0–100, or null until the user supplies the input. */
  score: number | null;
  headline: string;
  details: string[];
}

const clamp = (x: number) => Math.max(0, Math.min(100, Math.round(x)));

/** Same 喜忌 rule as the timing score: weak 日主 likes 生我/比和, strong likes the rest. */
export function favoured(dayMaster: Element, strength: '偏强' | '偏弱', other: Element): boolean {
  const rel = elementRelation(dayMaster, other);
  const supportive = rel === '生我' || rel === '比和';
  return strength === '偏弱' ? supportive : !supportive;
}

// ─── 一命 ────────────────────────────────────────────────────────────────────

export interface MingInput {
  elements: Record<Element, number>;
  support: number;
  patternLevels: { excellent: number; good: number; neutral: number; caution: number };
}

export function mingFactor(m: MingInput, lang: Lang = 'zh'): Factor {
  const missing = (Object.keys(m.elements) as Element[]).filter((e) => m.elements[e] === 0);
  const balance = clamp(100 - 15 * missing.length - 6 * Math.abs(m.support - 4));
  const p = m.patternLevels;
  const structure = clamp(50 + 12 * p.excellent + 6 * p.good - 10 * p.caution);
  const goodN = p.excellent + p.good;
  if (lang === 'en') {
    return {
      key: 'ming', rank: 1, title: '一命', english: 'Destiny (natal chart)', agency: '先天所定',
      score: clamp(0.5 * balance + 0.5 * structure),
      headline: `${missing.length ? `Missing ${missing.map((e) => ELEMENT_EN[e]).join(' and ')}` : 'All five elements present'}; ${goodN} favourable and ${p.caution} challenging chart patterns`,
      details: [
        `Element balance ${balance} (−15 for each missing element, −6 for each step the day master is away from balanced)`,
        `Chart structure ${structure} (top pattern +12, middle or supporting pattern +6, adverse pattern −10)`,
        'Your chart is the starting hand, not the result: the other four factors decide how it is played.',
      ],
    };
  }
  return {
    key: 'ming', rank: 1, title: '一命', english: 'Destiny (natal chart)', agency: '先天所定',
    score: clamp(0.5 * balance + 0.5 * structure),
    headline: missing.length ? `五行缺${missing.join('、')}，格局吉${p.excellent + p.good}、忌${p.caution}` : `五行俱全，格局吉${p.excellent + p.good}、忌${p.caution}`,
    details: [
      `五行平衡 ${balance}（缺一行 −15，日主扶抑偏离中和每差一 −6）`,
      `格局结构 ${structure}（上格 +12，中/助力格 +6，恶格 −10）`,
      '命是起点不是终点：后面四项决定这张牌怎么打。',
    ],
  };
}

// ─── 二相 ────────────────────────────────────────────────────────────────────

export interface ShapeOption { element: Element; name: string; description: string; nameEn: string; descriptionEn: string }

export const FACE_SHAPES: ShapeOption[] = [
  { element: '木', name: '木形面', description: '脸形修长，额宽颏略窄，眉清目秀，身形瘦高', nameEn: 'Wood face', descriptionEn: 'Long face, broad forehead and slightly narrow chin, fine brows and clear eyes, tall and slim build' },
  { element: '火', name: '火形面', description: '上尖下阔，额窄颌宽，面带棱角，气色偏红', nameEn: 'Fire face', descriptionEn: 'Pointed at the top and wide at the bottom: narrow forehead, broad jaw, angular features, ruddy complexion' },
  { element: '土', name: '土形面', description: '面厚肉重，方圆敦实，鼻大口阔，背厚', nameEn: 'Earth face', descriptionEn: 'Thick, fleshy face, square-round and solid, large nose and wide mouth, thick back' },
  { element: '金', name: '金形面', description: '方正端整，骨肉匀称，色白，眉目分明', nameEn: 'Metal face', descriptionEn: 'Square and even, balanced bone and flesh, fair complexion, well-defined brows and eyes' },
  { element: '水', name: '水形面', description: '面圆肉丰，眉粗眼大，色偏深润，体态圆', nameEn: 'Water face', descriptionEn: 'Round, full face, thick brows and large eyes, darker moist complexion, rounded build' },
];

export const HAND_SHAPES: ShapeOption[] = [
  { element: '木', name: '木形手', description: '掌长指长，骨节明显，手背筋显', nameEn: 'Wood hand', descriptionEn: 'Long palm and long fingers, prominent knuckles, visible tendons on the back of the hand' },
  { element: '火', name: '火形手', description: '掌长指尖，指端尖锥，掌色偏红', nameEn: 'Fire hand', descriptionEn: 'Long palm with pointed, tapering fingertips; reddish palm' },
  { element: '土', name: '土形手', description: '掌厚而方，指短粗，肉厚有力', nameEn: 'Earth hand', descriptionEn: 'Thick, square palm; short thick fingers; fleshy and strong' },
  { element: '金', name: '金形手', description: '掌方正，指节分明，指不长，肤色白', nameEn: 'Metal hand', descriptionEn: 'Square palm, distinct finger joints, fingers not long, pale skin' },
  { element: '水', name: '水形手', description: '掌圆软，指圆润，肉丰色润', nameEn: 'Water hand', descriptionEn: 'Round, soft palm; rounded fingers; full and moist' },
];

export function xiangFactor(dm: Element, strength: '偏强' | '偏弱', face?: Element, hand?: Element, lang: Lang = 'zh'): Factor {
  const base = { key: 'xiang' as const, rank: 2 as const, title: '二相', english: 'Physiognomy (face & hand)', agency: '大半先天' as const };
  const parts = [face && { label: '面相', el: face }, hand && { label: '手相', el: hand }].filter(Boolean) as Array<{ label: string; el: Element }>;
  if (!parts.length) {
    return lang === 'en'
      ? { ...base, score: null, headline: 'Choose a face shape and a hand shape to complete this factor', details: ['Ni Haixia’s five-shape theory: people are typed Wood, Fire, Earth, Metal or Water — the purer the type, the better.'] }
      : { ...base, score: null, headline: '选择面形与手形以完成此项', details: ['倪师五形论：木火土金水五形，越纯越贵。'] };
  }
  const details = parts.map((p) => {
    const ok = favoured(dm, strength, p.el);
    return { ok, text: `${p.label}${p.el}形：对日主${dm}为「${elementRelation(dm, p.el)}」，${ok ? '合所喜' : '非所喜'}` };
  });
  const pure = face && hand && face === hand;
  const score = clamp(details.reduce((a, d) => a + (d.ok ? 80 : 40), 0) / details.length + (pure ? 10 : 0));
  if (lang === 'en') {
    const en = parts.map((p) => {
      const ok = favoured(dm, strength, p.el);
      const what = p.label === '面相' ? 'face' : 'hand';
      return { short: `${ELEMENT_EN[p.el]} ${what}`, text: `${ELEMENT_EN[p.el]} ${what}: to your ${ELEMENT_EN[dm]} day master it ${RELATION_EN[elementRelation(dm, p.el)]} — ${ok ? 'favourable' : 'not favourable'}` };
    });
    return {
      ...base, score,
      headline: pure ? `Face and hand both ${ELEMENT_EN[face!]} · a pure type` : en.map((d) => d.short).join(' · '),
      details: [
        ...en.map((d) => d.text),
        ...(pure ? ['Face and hand share one element: a pure five-shape type, traditionally a mark of distinction.'] : []),
        'Appearance follows the mind: complexion shifts every two weeks or so, and can be cultivated.',
      ],
    };
  }
  return {
    ...base,
    score,
    headline: pure ? `面手同为${face}形 · 越纯越贵` : details.map((d) => d.text.split('：')[0]).join(' · '),
    details: [
      ...details.map((d) => d.text),
      ...(pure ? ['面形与手形同属一行：五形纯正，古法以为贵。'] : []),
      '相由心生：气色两周一变，可以修。',
    ],
  };
}

// ─── 三风水 · 罗盘 ──────────────────────────────────────────────────────────

/** 二十四山 clockwise from north; each spans 15°, 子 centred on 0°. */
export const MOUNTAINS_24 = ['子', '癸', '丑', '艮', '寅', '甲', '卯', '乙', '辰', '巽', '巳', '丙', '午', '丁', '未', '坤', '申', '庚', '酉', '辛', '戌', '乾', '亥', '壬'] as const;

/** 后天八卦 sectors on the compass: 45° each, 坎 centred on north. */
export const COMPASS_TRIGRAMS: TrigramKey[] = ['坎', '艮', '震', '巽', '离', '坤', '兑', '乾'];

export const norm = (deg: number) => ((deg % 360) + 360) % 360;

export function mountainAt(deg: number) {
  const i = Math.floor(norm(deg + 7.5) / 15) % 24;
  return { name: MOUNTAINS_24[i], index: i, center: i * 15 };
}

export function trigramAt(deg: number): TrigramKey {
  return COMPASS_TRIGRAMS[Math.floor(norm(deg + 22.5) / 45) % 8];
}

/** Shortest-arc low-pass filter for compass headings. */
export function smoothHeading(prev: number | null, next: number, alpha = 0.25): number {
  if (prev === null) return norm(next);
  const delta = ((next - prev + 540) % 360) - 180;
  return norm(prev + alpha * delta);
}

const EAST_HOUSES: TrigramKey[] = ['坎', '离', '震', '巽'];

export interface ZuoXiang {
  facing: number;
  sitting: number;
  facingMountain: string;
  sittingMountain: string;
  facingTrigram: TrigramKey;
  sittingTrigram: TrigramKey;
  /** 宅卦 is named by the sitting (坐) trigram. */
  houseGroup: '东四宅' | '西四宅';
  label: string;
}

export function zuoXiang(facingDeg: number): ZuoXiang {
  const facing = norm(facingDeg);
  const sitting = norm(facing + 180);
  const sm = mountainAt(sitting);
  const fm = mountainAt(facing);
  const st = trigramAt(sitting);
  return {
    facing, sitting,
    facingMountain: fm.name, sittingMountain: sm.name,
    facingTrigram: trigramAt(facing), sittingTrigram: st,
    houseGroup: EAST_HOUSES.includes(st) ? '东四宅' : '西四宅',
    label: `坐${sm.name}向${fm.name}`,
  };
}

const DIRECTION_VALUE: Record<string, number> = { 生气: 30, 天医: 20, 延年: 20, 伏位: 10, 祸害: -10, 六煞: -20, 五鬼: -20, 绝命: -30 };

export function fengshuiFactor(kua: KuaReading, facingDeg?: number | null, lang: Lang = 'zh'): Factor & { zuoXiang?: ZuoXiang; facingStar?: string } {
  const base = { key: 'fengshui' as const, rank: 3 as const, title: '三风水', english: 'Feng shui (luopan compass)', agency: '可以调整' as const };
  const best = kua.directions[0];
  if (facingDeg === undefined || facingDeg === null) {
    if (lang === 'en') {
      return {
        ...base, score: null,
        headline: `${GROUP_EN[kua.group]} · your Vitality direction is ${DIRECTION_EN[best.direction]}`,
        details: ['Point the compass along your front door or desk and record it to see whether the facing suits you.'],
      };
    }
    return {
      ...base, score: null,
      headline: `${kua.group} · 生气方在${best.direction}`,
      details: ['用罗盘对准大门或书桌朝向并记录，即可判断坐向与宅命是否相配。'],
    };
  }
  const zx = zuoXiang(facingDeg);
  const match = (zx.houseGroup === '东四宅') === (kua.group === '东四命');
  const star = kua.directions.find((d) => d.trigram === zx.facingTrigram)!;
  const score = clamp(50 + (match ? 20 : -20) + DIRECTION_VALUE[star.name]);
  if (lang === 'en') {
    const facingDir = DIRECTION_EN[TRIGRAMS[zx.facingTrigram].direction];
    return {
      ...base, score, zuoXiang: zx, facingStar: star.name,
      headline: `Sits ${MOUNTAIN_EN[zx.sittingMountain]}, faces ${MOUNTAIN_EN[zx.facingMountain]} · ${GROUP_EN[zx.houseGroup]} ${match ? 'suits' : 'does not suit'} an ${GROUP_EN[kua.group].replace(' (person)', '')} person · facing ${BAZHAI_EN[star.name].name}`,
      details: [
        `Sitting ${MOUNTAIN_EN[zx.sittingMountain]} (${trigramEn(zx.sittingTrigram)} sector), facing ${MOUNTAIN_EN[zx.facingMountain]} (${trigramEn(zx.facingTrigram)} sector, ${facingDir}), ${Math.round(zx.facing)}° from magnetic north`,
        match
          ? `House and person match: an ${GROUP_EN[zx.houseGroup]} suits an ${GROUP_EN[kua.group].replace(' (person)', '')} person.`
          : `House and person do not match: an ${GROUP_EN[zx.houseGroup]} is the opposite group to yours — compensate by turning the bed head and desk towards your good directions.`,
        `You face your ${BAZHAI_EN[star.name].name} direction: ${BAZHAI_EN[star.name].meaning}.`,
        star.auspicious ? 'This facing is one of your four good directions.' : `Turn your desk or seat to face ${BAZHAI_EN[best.name].name} (${DIRECTION_EN[best.direction]}).`,
      ],
    };
  }
  return {
    ...base, score, zuoXiang: zx, facingStar: star.name,
    headline: `${zx.label} · ${zx.houseGroup}${match ? '配' : '不配'}${kua.group} · 朝向${star.name}`,
    details: [
      `坐${zx.sittingMountain}（${zx.sittingTrigram}宫）向${zx.facingMountain}（${zx.facingTrigram}宫，${TRIGRAMS[zx.facingTrigram].direction}），磁北 ${Math.round(zx.facing)}°`,
      match ? `宅命相配：${zx.houseGroup}宜${kua.group}之人。` : `宅命不配：${zx.houseGroup}与${kua.group}相反，宜以床头、书桌朝向吉方调整。`,
      `所向为${star.name}方：${star.meaning}`,
      star.auspicious ? '朝向在本命吉方。' : `宜将书桌或座位改向${best.name}方（${best.direction}）。`,
    ],
  };
}

// ─── 四积阴德 ──────────────────────────────────────────────────────────────

/** A compact 功过格 in the spirit of 《了凡四训》. */
export const MERIT_ITEMS = [
  { id: 'rescue', text: '助人于急难（不求回报）', textEn: 'Helped someone in urgent need (expecting nothing back)' },
  { id: 'speech', text: '不说人是非，守口业', textEn: 'Did not gossip or speak ill of others' },
  { id: 'trust', text: '守信守诺，言行一致', textEn: 'Kept my word; my actions matched what I said' },
  { id: 'give', text: '布施钱财、时间或知识', textEn: 'Gave money, time or knowledge' },
  { id: 'filial', text: '孝亲敬长，照顾家人', textEn: 'Cared for parents, elders and family' },
  { id: 'life', text: '护生惜物，不浪费', textEn: 'Protected living things; wasted nothing' },
  { id: 'uplift', text: '成人之美，提携后进', textEn: 'Helped others succeed; supported someone junior' },
  { id: 'reflect', text: '每日省过，知错即改', textEn: 'Reviewed my faults today and corrected one' },
] as const;

export function yindeFactor(checked: readonly string[], lang: Lang = 'zh'): Factor {
  const n = MERIT_ITEMS.filter((m) => checked.includes(m.id)).length;
  if (lang === 'en') {
    return {
      key: 'yinde', rank: 4, title: '四积阴德', english: 'Hidden merit', agency: '全在自己',
      score: clamp((n / MERIT_ITEMS.length) * 100),
      headline: `Merit ledger ${n}/${MERIT_ITEMS.length}`,
      details: [
        '“Fate is of my own making; blessings are mine to seek.” — Liao Fan’s Four Lessons',
        n >= 6 ? 'Keep it up: merit is not counted in a single day.' : 'One good deed every day matters more than many at once.',
      ],
    };
  }
  return {
    key: 'yinde', rank: 4, title: '四积阴德', english: 'Hidden merit', agency: '全在自己',
    score: clamp((n / MERIT_ITEMS.length) * 100),
    headline: `功过格 ${n}/${MERIT_ITEMS.length}`,
    details: [
      '「命由我作，福自己求。」——《了凡四训》',
      n >= 6 ? '持之以恒：阴德不计于一时。' : '每天做一件，比一次做很多更重要。',
    ],
  };
}

// ─── 五读书 ──────────────────────────────────────────────────────────────

export interface DushuInput {
  wenchang?: { palace: string; brightness?: string };
  wenqu?: { palace: string; brightness?: string };
  /** Palace where the birth-year 化科 star sits. */
  huake?: { star: string; palace: string | null };
  /** 八字 characters of the element that generates the 日主 (印星). */
  yin: number;
  hoursPerWeek?: number | null;
}

/** 命宫's 三方四正 (engine palace names carry 宫 only on 命宫). */
const MING_SANFANG = ['命', '财帛', '官禄', '迁移'];
const inSanfang = (p?: string | null) => !!p && MING_SANFANG.includes(p.replace(/宫$/, ''));

export function dushuFactor(d: DushuInput, lang: Lang = 'zh'): Factor {
  const en = lang === 'en';
  const details: string[] = [];
  let s = 40;
  for (const [label, star] of [['文昌', d.wenchang], ['文曲', d.wenqu]] as const) {
    if (!star) continue;
    const near = inSanfang(star.palace);
    const bright = star.brightness === '庙' || star.brightness === '旺';
    const dim = star.brightness === '陷' || star.brightness === '不';
    s += (near ? 10 : 0) + (bright ? 5 : dim ? -5 : 0);
    details.push(en
      ? `${starShort(label)} sits in the ${palaceEn(star.palace)}${star.brightness ? ` (${BRIGHTNESS_EN[star.brightness] ?? star.brightness})` : ''}${near ? ', in the Life palace’s core triangle' : ''}`
      : `${label}在${star.palace}${star.brightness ? `（${star.brightness}）` : ''}${near ? '，入命宫三方四正' : ''}`);
  }
  if (d.huake) {
    const near = inSanfang(d.huake.palace);
    if (near) s += 10;
    details.push(en
      ? `Birth-year Recognition transformation on ${starShort(d.huake.star)} lands in the ${palaceEn(d.huake.palace)}${near ? ' — academic recognition is within reach' : ''}`
      : `生年化科${d.huake.star}入${d.huake.palace ?? '—'}${near ? '，科名在望' : ''}`);
  }
  s += d.yin === 0 ? 0 : d.yin <= 3 ? 10 : 5;
  details.push(en
    ? `${d.yin} Resource character${d.yin === 1 ? '' : 's'} in the Bazi${d.yin === 0 ? ': make up for it with diligent study' : d.yin > 3 ? ': plenty — turn learning into practice' : ': a solid base for learning'}`
    : `八字印星 ${d.yin} 个${d.yin === 0 ? '：靠后天勤学补足' : d.yin > 3 ? '：印多宜学以致用' : '：学有根基'}`);
  const h = d.hoursPerWeek;
  if (h !== undefined && h !== null) {
    s += h <= 0 ? 0 : h <= 3 ? 5 : h <= 7 ? 10 : 15;
    details.push(en ? `${h} hours of reading or study a week` : `每周读书 ${h} 小时`);
  }
  details.push(en ? 'Learning is the only one of the five you can add to every single day.' : '读书是五项中唯一可以每天加分的。');
  return {
    key: 'dushu', rank: 5, title: '五读书', english: 'Learning', agency: '全在自己',
    score: clamp(s),
    headline: details[0] ?? (en ? 'Learning changes fate' : '读书改命'),
    details,
  };
}

/** Rank-weighted overall (5,4,3,2,1 — the proverb's order) over factors that have a score. */
export function fiveProfile(factors: Factor[]) {
  const scored = factors.filter((f) => f.score !== null);
  const w = (f: Factor) => 6 - f.rank;
  const total = scored.reduce((a, f) => a + w(f), 0);
  const overall = total ? Math.round(scored.reduce((a, f) => a + (f.score as number) * w(f), 0) / total) : null;
  const yours = scored.filter((f) => f.agency === '可以调整' || f.agency === '全在自己');
  const agency = yours.length ? Math.round(yours.reduce((a, f) => a + (f.score as number), 0) / yours.length) : null;
  return { overall, agency, completed: scored.length };
}
