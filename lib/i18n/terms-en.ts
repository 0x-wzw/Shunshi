/**
 * English glossary for the terms the engines emit in Chinese.
 *
 * The engines (八字, 紫微, 周易, 八宅) keep Chinese as their canonical vocabulary; this module is
 * the presentation layer for the English interface. Style: plain English first, with the
 * romanised term where a reader may want to look it up, e.g. "Wood", "Wealth palace",
 * "Lu Cun (Salary Star)".
 */

import { HEXAGRAMS_EN } from './hexagrams-en';

export const STEM_EN: Record<string, string> = {
  甲: 'Jia (Yang Wood)', 乙: 'Yi (Yin Wood)', 丙: 'Bing (Yang Fire)', 丁: 'Ding (Yin Fire)', 戊: 'Wu (Yang Earth)',
  己: 'Ji (Yin Earth)', 庚: 'Geng (Yang Metal)', 辛: 'Xin (Yin Metal)', 壬: 'Ren (Yang Water)', 癸: 'Gui (Yin Water)',
};
export const STEM_PINYIN: Record<string, string> = {
  甲: 'Jia', 乙: 'Yi', 丙: 'Bing', 丁: 'Ding', 戊: 'Wu', 己: 'Ji', 庚: 'Geng', 辛: 'Xin', 壬: 'Ren', 癸: 'Gui',
};
export const BRANCH_EN: Record<string, string> = {
  子: 'Zi (Rat)', 丑: 'Chou (Ox)', 寅: 'Yin (Tiger)', 卯: 'Mao (Rabbit)', 辰: 'Chen (Dragon)', 巳: 'Si (Snake)',
  午: 'Wu (Horse)', 未: 'Wei (Goat)', 申: 'Shen (Monkey)', 酉: 'You (Rooster)', 戌: 'Xu (Dog)', 亥: 'Hai (Pig)',
};
export const BRANCH_PINYIN: Record<string, string> = {
  子: 'Zi', 丑: 'Chou', 寅: 'Yin', 卯: 'Mao', 辰: 'Chen', 巳: 'Si', 午: 'Wu', 未: 'Wei', 申: 'Shen', 酉: 'You', 戌: 'Xu', 亥: 'Hai',
};
/** Two-hour period (时辰) each branch covers, by the clock of true solar time. */
export const BRANCH_HOURS: Record<string, string> = {
  子: '23:00–01:00', 丑: '01:00–03:00', 寅: '03:00–05:00', 卯: '05:00–07:00', 辰: '07:00–09:00', 巳: '09:00–11:00',
  午: '11:00–13:00', 未: '13:00–15:00', 申: '15:00–17:00', 酉: '17:00–19:00', 戌: '19:00–21:00', 亥: '21:00–23:00',
};

export const ELEMENT_EN: Record<string, string> = { 木: 'Wood', 火: 'Fire', 土: 'Earth', 金: 'Metal', 水: 'Water' };

export const TRIGRAM_EN: Record<string, { pinyin: string; image: string }> = {
  乾: { pinyin: 'Qian', image: 'Heaven' }, 兑: { pinyin: 'Dui', image: 'Lake' }, 离: { pinyin: 'Li', image: 'Fire' },
  震: { pinyin: 'Zhen', image: 'Thunder' }, 巽: { pinyin: 'Xun', image: 'Wind' }, 坎: { pinyin: 'Kan', image: 'Water' },
  艮: { pinyin: 'Gen', image: 'Mountain' }, 坤: { pinyin: 'Kun', image: 'Earth' },
};

export const DIRECTION_EN: Record<string, string> = {
  北: 'North', 东北: 'Northeast', 东: 'East', 东南: 'Southeast', 南: 'South', 西南: 'Southwest', 西: 'West', 西北: 'Northwest',
};
export const DIRECTION_SHORT: Record<string, string> = {
  北: 'N', 东北: 'NE', 东: 'E', 东南: 'SE', 南: 'S', 西南: 'SW', 西: 'W', 西北: 'NW',
};

/** 八宅 (Eight Mansions) directions. */
export const BAZHAI_EN: Record<string, { name: string; meaning: string }> = {
  生气: { name: 'Sheng Qi · Vitality', meaning: 'drive, career, wealth — the best direction to sit or face at work' },
  天医: { name: 'Tian Yi · Health', meaning: 'health, helpful people, resolving problems' },
  延年: { name: 'Yan Nian · Longevity', meaning: 'harmony, partnership, marriage, lasting ties' },
  伏位: { name: 'Fu Wei · Stability', meaning: 'stability, consolidation, a calm mind' },
  祸害: { name: 'Huo Hai · Mishap', meaning: 'arguments, minor losses' },
  六煞: { name: 'Liu Sha · Six Killings', meaning: 'entangled relationships, money leaking away' },
  五鬼: { name: 'Wu Gui · Five Ghosts', meaning: 'gossip, accidents, backstabbing' },
  绝命: { name: 'Jue Ming · Total Loss', meaning: 'the worst direction — avoid sitting long or placing a door here' },
};

export const GROUP_EN: Record<string, string> = {
  东四命: 'East group (person)', 西四命: 'West group (person)', 东四宅: 'East group house', 西四宅: 'West group house',
};

export const STRENGTH_EN: Record<string, string> = { 偏强: 'on the strong side', 偏弱: 'on the weak side' };
export const FAVOURS_EN: Record<string, string> = {
  偏强: 'benefits from elements that drain, use or control it (output, wealth, authority)',
  偏弱: 'benefits from elements that support it (resource and peers)',
};

/** Five-element relation of another element to the self (日主 / 体). */
export const RELATION_EN: Record<string, string> = {
  比和: 'same element (peer)', 生我: 'supports me', 我生: 'drains me (I produce it)', 克我: 'controls me', 我克: 'I control it',
};

/** 梅花 体用 judgement of a cast. */
export const TIYONG_EN: Record<string, { relation: string; reading: string }> = {
  用生体: { relation: 'The matter supports you', reading: 'Gain ahead: outside forces help you, and the matter comes together easily.' },
  比和: { relation: 'You and the matter are in step', reading: 'Inside and outside share one energy; things go smoothly.' },
  体克用: { relation: 'You control the matter', reading: 'It can be done, but it takes effort: you can steer the situation.' },
  体生用: { relation: 'The matter drains you', reading: 'Risk of depletion: you will put in more than you get back.' },
  用克体: { relation: 'The matter controls you', reading: 'Unfavourable: outside conditions are pressing against you.' },
};

export const CUP_EN: Record<string, { name: string; meaning: string }> = {
  圣杯: { name: 'Yes (sheng bei)', meaning: 'one flat face up, one down — assent' },
  笑杯: { name: 'Laughing (xiao bei)', meaning: 'both flat faces up — no clear answer' },
  阴杯: { name: 'No (yin bei)', meaning: 'both flat faces down — refusal' },
};
export const CUP_OUTCOME_EN: Record<'endorsed' | 'unclear' | 'declined', { label: string; meaning: string }> = {
  endorsed: { label: 'Three yes throws · endorsed', meaning: 'The action is endorsed: the plan itself is sound.' },
  unclear: { label: 'Laughing cups · unclear', meaning: 'The gods laugh and do not answer: the question is not yet clear, or you already know the answer. Clarify what you are really asking, then throw again.' },
  declined: { label: 'No · declined', meaning: 'The action is not endorsed: the plan itself needs to change.' },
};

export const VERDICT_ADVICE_EN: Record<string, string> = {
  'endorsed.favourable': 'The action is endorsed and the timing is with you: go ahead as planned and use the window.',
  'endorsed.neutral': 'The action is sound but the timing is middling: proceed in stages, starting with a step you can reverse.',
  'endorsed.unfavourable': 'Right direction, but not yet the time: get your conditions in place and move in the next favourable window.',
  'unclear.favourable': 'The timing is usable but the question is unclear: break the action into concrete options and ask about each.',
  'unclear.neutral': 'No clear answer: first work out what you actually need to decide, then cast and throw again.',
  'unclear.unfavourable': 'The question is unclear and the timing is against you: do not decide yet; gather information.',
  'declined.favourable': 'The timing is usable, but this plan is not right: use the window with a different approach.',
  'declined.neutral': 'The plan is not endorsed and the timing is flat: pause this plan and redesign it.',
  'declined.unfavourable': 'Both the plan and the timing are against you: do not act; consolidate.',
};

// ─── 紫微斗数 ─────────────────────────────────────────────────────────

export const PALACE_EN: Record<string, string> = {
  命: 'Life', 兄弟: 'Siblings', 夫妻: 'Spouse', 子女: 'Children', 财帛: 'Wealth', 疾厄: 'Health',
  迁移: 'Travel', 交友: 'Friends', 仆役: 'Friends', 奴仆: 'Friends', 官禄: 'Career', 事业: 'Career',
  田宅: 'Property', 福德: 'Wellbeing', 父母: 'Parents', 身: 'Body',
};

export const STAR_EN: Record<string, string> = {
  紫微: 'Zi Wei (Emperor)', 天机: 'Tian Ji (Strategist)', 太阳: 'Tai Yang (Sun)', 武曲: 'Wu Qu (Finance)',
  天同: 'Tian Tong (Contentment)', 廉贞: 'Lian Zhen (Integrity)', 天府: 'Tian Fu (Treasury)', 太阴: 'Tai Yin (Moon)',
  贪狼: 'Tan Lang (Desire)', 巨门: 'Ju Men (Gate of Words)', 天相: 'Tian Xiang (Minister)', 天梁: 'Tian Liang (Elder)',
  七杀: 'Qi Sha (General)', 破军: 'Po Jun (Vanguard)',
  文昌: 'Wen Chang (Scholarship)', 文曲: 'Wen Qu (Eloquence)', 左辅: 'Zuo Fu (Left Aide)', 右弼: 'You Bi (Right Aide)',
  天魁: 'Tian Kui (Noble Helper)', 天钺: 'Tian Yue (Noble Helper)', 禄存: 'Lu Cun (Salary)', 天马: 'Tian Ma (Travel Horse)',
  擎羊: 'Qing Yang (Blade)', 陀罗: 'Tuo Luo (Spinning Top)', 火星: 'Huo Xing (Fire Star)', 铃星: 'Ling Xing (Bell Star)',
  地空: 'Di Kong (Void)', 地劫: 'Di Jie (Robbery)', 红鸾: 'Hong Luan (Romance)', 天喜: 'Tian Xi (Joy)',
};

export const SIHUA_EN: Record<string, string> = { 禄: 'Prosperity (Lu)', 权: 'Power (Quan)', 科: 'Recognition (Ke)', 忌: 'Obstruction (Ji)' };
export const LAYER_EN: Record<string, string> = { liuNian: 'year', liuYue: 'month', liuRi: 'day', liuShi: 'hour', 流年: 'year', 流月: 'month', 流日: 'day', 流时: 'hour' };

export const BRIGHTNESS_EN: Record<string, string> = {
  庙: 'brilliant', 旺: 'bright', 得: 'favoured', 利: 'fair', 平: 'neutral', 不: 'weak', 陷: 'fallen',
};

export const WUXING_JU_EN: Record<string, string> = {
  水二局: 'Water 2 frame', 木三局: 'Wood 3 frame', 金四局: 'Metal 4 frame', 土五局: 'Earth 5 frame', 火六局: 'Fire 6 frame',
};

/** 《紫微斗数全书》 chart patterns (格局). */
export const PATTERN_EN: Record<string, string> = {
  七杀朝斗: 'General Facing the Dipper', 三奇加会: 'Three Wonders Converge', 刑囚夹印: 'Seal Flanked by Punishment',
  化权入官: 'Power in the Career Palace', 化禄入财: 'Prosperity in the Wealth Palace', 双禄朝垣: 'Double Prosperity',
  君臣庆会: 'Ruler and Ministers Meet', 坐贵向贵: 'Noble Seat, Noble Facing', 天同天梁格: 'Contentment and Elder',
  巨日同宫: 'Gate of Words with the Sun', 巨机居卯: 'Words and Strategist in Mao', 巨火羊: 'Words, Fire and Blade',
  府相朝垣: 'Treasury and Minister Converge', 廉杀羊: 'Integrity, General and Blade', 廉贞天相格: 'Integrity and Minister',
  文星暗拱: 'Hidden Scholar Stars', 日出扶桑: 'Sunrise in the East', 日月同临: 'Sun and Moon Arrive Together',
  日月同宫: 'Sun and Moon Share a Palace', 日月夹命: 'Sun and Moon Flank the Life Palace', 日月并明: 'Sun and Moon Both Bright',
  昌曲夹命: 'Scholarship and Eloquence Flank Life', 明珠出海: 'Pearl Rising from the Sea', 明禄暗禄: 'Open and Hidden Prosperity',
  月生沧海: 'Moon over the Sea', 月落亥宫: 'Moon Setting in Hai', 机月同梁: 'Strategist, Moon, Contentment and Elder',
  机月同梁三星会: 'Strategist, Moon, Contentment and Elder Converge', 杀破狼: 'General, Vanguard and Desire',
  权禄生逢: 'Power Meets Prosperity', 武曲七杀: 'Finance with General', 武曲守垣: 'Finance Holds the Gate',
  武贪格: 'Finance and Desire', 火铃夹命: 'Fire and Bell Flank Life', 石中隐玉: 'Jade Hidden in Stone',
  禄马佩印: 'Salary, Horse and Seal', 科明暗禄: 'Open Recognition, Hidden Prosperity', 科权双会: 'Recognition Meets Power',
  科权禄拱: 'Recognition, Power and Prosperity Converge', 空劫夹命: 'Void and Robbery Flank Life', 紫府同宫: 'Emperor and Treasury Together',
  紫府朝垣: 'Emperor and Treasury Converge', 紫微入命: 'Emperor in the Life Palace', 羊刃入庙: 'Blade in Its Temple',
  羊陀夹忌: 'Blade and Top Flank Obstruction', 财印夹禄: 'Wealth and Seal Flank Prosperity', 贪火相逢: 'Desire Meets Fire',
  辅弼同会: 'Left and Right Aides Meet', 辅弼夹命: 'Aides Flank the Life Palace', 辅弼拱主: 'Aides Support the Ruler',
  金舆扶驾: 'Golden Carriage', 铃昌陀武: 'Bell, Scholarship, Top and Finance', 阳梁昌禄: 'Sun, Elder, Scholarship and Prosperity',
  马头带剑: 'Sword on the Horse’s Head', 马头带箭: 'Arrow on the Horse’s Head', 魁钺同会: 'Noble Helpers Meet',
  魁钺夹命: 'Noble Helpers Flank Life',
};

// ─── Helpers ────────────────────────────────────────────────────────

/** "命宫" / "财帛" / "借天相" → English palace or star name. */
export function palaceEn(name: string | null | undefined): string {
  if (!name) return '—';
  const key = name.replace(/宫$/, '');
  return PALACE_EN[key] ? `${PALACE_EN[key]} palace` : name;
}

export function starEn(name: string): string {
  if (name.startsWith('借')) return `${starEn(name.slice(1))} (borrowed from the opposite palace)`;
  return STAR_EN[name] ?? name;
}

/** Short star name without the gloss: "Wen Chang". */
export function starShort(name: string): string {
  return (STAR_EN[name] ?? name).replace(/\s*\(.*\)$/, '');
}

export function hexagramEn(n: number): { title: string; name: string; pinyin: string } {
  const h = HEXAGRAMS_EN[n];
  return h ? { title: `${h.name} (${h.pinyin}, #${n})`, name: h.name, pinyin: h.pinyin } : { title: `#${n}`, name: `#${n}`, pinyin: '' };
}

export function trigramEn(key: string): string {
  const t = TRIGRAM_EN[key];
  return t ? `${t.image} (${t.pinyin})` : key;
}

/** "辰时" → "Chen hour (07:00–09:00)". */
export function shichenEn(label: string): string {
  const b = label.replace(/时$/, '');
  return BRANCH_PINYIN[b] ? `${BRANCH_PINYIN[b]} hour (${BRANCH_HOURS[b]})` : label;
}

/** "农历2026年闰10月27日" → "Lunar 2026, leap month 10, day 27". */
export function lunarEn(label: string): string {
  const m = /农历(\d+)年(闰?)(\d+)月(\d+)日/.exec(label);
  return m ? `Lunar ${m[1]}, ${m[2] ? 'leap ' : ''}month ${m[3]}, day ${m[4]}` : label;
}

/** "甲子" → "Jia Zi". */
export function ganzhiEn(gz: string): string {
  return [...gz].map((c) => STEM_PINYIN[c] ?? BRANCH_PINYIN[c] ?? c).join(' ');
}

Object.assign(PATTERN_EN, {
  一生孤贫: 'Lifelong Solitude and Want', 两重华盖: 'Double Canopy', 吉凶相伴: 'Fortune and Misfortune Together',
  君子在野: 'Gentleman Out of Office', 日月夹财: 'Sun and Moon Flank Wealth', 日月照璧: 'Sun and Moon Light the Wall',
  日月藏辉: 'Sun and Moon Hide Their Light', 枯木逢春: 'Dry Wood Meets Spring', 步数无依: 'Steps Without Support',
  水上驾星: 'Star Riding on Water', 生不逢时: 'Born Out of Season', 禄衰马困: 'Weak Salary, Trapped Horse',
  禄逢两杀: 'Prosperity Between Two Killers', 荫印拱身: 'Shelter and Seal Support the Body', 衣锦还乡: 'Returning Home in Silk',
  财与囚仇: 'Wealth at Odds with the Prisoner', 财禄夹马: 'Wealth and Salary Flank the Horse', 财荫夹印: 'Wealth and Shelter Flank the Seal',
  金灿光辉: 'Golden Radiance', 锦上添花: 'Flowers on Brocade', 风云际会: 'Wind and Clouds Meet', 马落空亡: 'Horse Falls into the Void',
  天马入命: 'Travel Horse in the Life Palace', 天马在迁: 'Travel Horse in the Travel Palace', 昌曲坐命: 'Scholarship and Eloquence in Life',
  昌曲同会: 'Scholarship and Eloquence Converge', 禄存守命: 'Salary Guards the Life Palace', 禄存守身: 'Salary Guards the Body Palace',
  化科入命: 'Recognition in the Life Palace', 化科入身: 'Recognition in the Body Palace', 火贪格: 'Fire and Desire', 铃贪格: 'Bell and Desire',
  左辅右弼同会三方四正: 'Left and Right Aides Converge',
});

const SIHUA_WORD: Record<string, string> = { 禄: 'Prosperity', 权: 'Power', 科: 'Recognition', 忌: 'Obstruction' };
const STAR_KEYS = Object.keys(STAR_EN).sort((a, b) => b.length - a.length);

/** "紫微得化科" → "Zi Wei (favoured, Recognition)"; "借天相" → "Tian Xiang (borrowed)". */
export function starLabelEn(raw: string): string {
  let s = raw, borrowed = false;
  if (s.startsWith('借')) { borrowed = true; s = s.slice(1); }
  const key = STAR_KEYS.find((k) => s.startsWith(k));
  if (!key) return raw;
  let rest = s.slice(key.length);
  const notes: string[] = [];
  if (rest && BRIGHTNESS_EN[rest[0]]) { notes.push(BRIGHTNESS_EN[rest[0]]); rest = rest.slice(1); }
  const hua = /^化(.)/.exec(rest);
  if (hua && SIHUA_WORD[hua[1]]) { notes.push(SIHUA_WORD[hua[1]]); rest = rest.slice(2); }
  if (borrowed) notes.push('borrowed');
  if (rest) return raw;
  return notes.length ? `${starShort(key)} (${notes.join(', ')})` : starShort(key);
}

/** Pattern names, including the templated ones ("天机化禄入命"). */
export function patternEn(name: string): string {
  if (PATTERN_EN[name]) return PATTERN_EN[name];
  const m = /^(.+?)化(.)入(.)$/.exec(name);
  if (m && SIHUA_WORD[m[2]]) {
    const where = m[3] === '命' ? 'the Life palace' : m[3] === '迁' ? 'the Travel palace' : m[3] === '身' ? 'the Body palace' : m[3];
    return `${SIHUA_WORD[m[2]]} on ${starShort(m[1])} in ${where}`;
  }
  return name;
}
