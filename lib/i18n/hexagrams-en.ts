/**
 * English renderings of the 64 hexagrams, keyed by King Wen number.
 *
 *   name        conventional English title (Wilhelm/Legge tradition, plain wording)
 *   pinyin      romanised Chinese name
 *   judgement   the 卦辞 (Judgement) as given in lib/nihai/tianji.ts, rendered in plain English
 *   ni          倪海厦 (Ni Haixia) reading of the hexagram
 *   divination  what it says for a decision, from the same source
 *
 * The Chinese source text stays authoritative; these are translations of it, not new readings.
 */

export interface HexagramEn {
  pinyin: string;
  name: string;
  judgement: string;
  ni: string;
  divination: string;
}

export const HEXAGRAMS_EN: Record<number, HexagramEn> = {
  1: { pinyin: 'Qián', name: 'The Creative', judgement: 'Supreme success, furthered by perseverance. Heaven moves with strength; the noble person strives ceaselessly.', ni: 'Pure yang: firm, upright and centred — the greatest strength.', divination: 'Highly auspicious, but beware overreach: the dragon that climbs too high has regrets.' },
  2: { pinyin: 'Kūn', name: 'The Receptive', judgement: 'Supreme success, furthered by the steadiness of a mare. The earth is receptive; the noble person carries all things with broad virtue.', ni: 'Pure yin: yielding, supporting, carrying.', divination: 'Follow and support; do not take the lead.' },
  3: { pinyin: 'Zhūn', name: 'Difficulty at the Beginning', judgement: 'Success through perseverance, but do not set out to go anywhere yet.', ni: 'All things just sprouting — starting a venture is hard.', divination: 'Early stage: hold your ground rather than push forward.' },
  4: { pinyin: 'Méng', name: 'Youthful Folly', judgement: 'Success. I do not seek the young learner; the young learner seeks me.', ni: 'The hexagram of teaching and learning; it needs patience.', divination: 'Favourable for study and seeking guidance — be open to being taught.' },
  5: { pinyin: 'Xū', name: 'Waiting', judgement: 'With sincerity there is bright success; perseverance brings good fortune. It furthers one to cross the great water.', ni: 'Waiting for the right moment; patience is required.', divination: 'Wait until the time is ripe, then act.' },
  6: { pinyin: 'Sòng', name: 'Conflict', judgement: 'Sincere but obstructed — be cautious. Stopping halfway is fortunate; going to the end brings misfortune.', ni: 'The hexagram of disputes; not a time to fight.', divination: 'Litigation and confrontation go badly — settle and give ground.' },
  7: { pinyin: 'Shī', name: 'The Army', judgement: 'Perseverance under a seasoned leader brings good fortune and no blame.', ni: 'Leading troops — the cause must be just.', divination: 'Act only with proper standing and a legitimate mandate.' },
  8: { pinyin: 'Bǐ', name: 'Holding Together', judgement: 'Good fortune. Consult the oracle again: lasting, sincere commitment brings no blame.', ni: 'Drawing close and supporting one another; unity.', divination: 'Seek partners and alliances.' },
  9: { pinyin: 'Xiǎo Chù', name: 'Small Accumulating', judgement: 'Success. Dense clouds, but no rain yet from the western border.', ni: 'Modest reserves — not yet enough for a major achievement.', divination: 'Small matters succeed; large ones must still wait.' },
  10: { pinyin: 'Lǚ', name: 'Treading Carefully', judgement: 'Treading on the tiger’s tail, yet it does not bite. Success.', ni: 'Proceed with care, as if stepping on a tiger’s tail.', divination: 'Caution turns danger into safety.' },
  11: { pinyin: 'Tài', name: 'Peace', judgement: 'The small departs, the great approaches. Good fortune and success.', ni: 'Heaven and earth in communion — everything flows.', divination: 'Everything goes smoothly; highly auspicious.' },
  12: { pinyin: 'Pǐ', name: 'Standstill', judgement: 'Standstill caused by the wrong people; it does not favour the noble person’s perseverance.', ni: 'Heaven and earth out of touch — blocked and closed.', divination: 'Nothing goes well; hold position and wait for the time.' },
  13: { pinyin: 'Tóng Rén', name: 'Fellowship', judgement: 'Fellowship in the open brings success. It furthers one to cross the great water.', ni: 'Kindred spirits sharing one purpose.', divination: 'Working together with others is favourable.' },
  14: { pinyin: 'Dà Yǒu', name: 'Great Possession', judgement: 'Supreme success.', ni: 'A great harvest — open and above-board.', divination: 'Business flourishes; substantial gains.' },
  15: { pinyin: 'Qiān', name: 'Modesty', judgement: 'Success. The noble person carries things through to the end.', ni: 'Modesty — the only hexagram whose six lines are all auspicious.', divination: 'Stay humble and careful; all matters go well.' },
  16: { pinyin: 'Yù', name: 'Enthusiasm', judgement: 'It furthers one to appoint helpers and to set the troops marching.', ni: 'Ease and contentment — but not to excess.', divination: 'You can achieve something, but do not grow complacent.' },
  17: { pinyin: 'Suí', name: 'Following', judgement: 'Supreme success, furthered by perseverance. No blame.', ni: 'Following — choose what is good and follow it.', divination: 'Adapt to circumstances and move with the current.' },
  18: { pinyin: 'Gǔ', name: 'Repairing the Decay', judgement: 'Supreme success. It furthers one to cross the great water.', ni: 'Clearing out accumulated problems and restoring order.', divination: 'Reorganisation and reform are needed.' },
  19: { pinyin: 'Lín', name: 'Approach', judgement: 'Supreme success, furthered by perseverance — but in the eighth month there will be misfortune.', ni: 'Overseeing in person, from above.', divination: 'You can act, but mind the time limit.' },
  20: { pinyin: 'Guān', name: 'Contemplation', judgement: 'The ablution is made but not yet the offering; full of trust, they look up.', ni: 'Observing and examining — viewing from below.', divination: 'Study the situation; do not rush in.' },
  21: { pinyin: 'Shì Kè', name: 'Biting Through', judgement: 'Success. It furthers one to administer justice.', ni: 'Decisive judgement — removing the obstruction.', divination: 'Deal with obstacles decisively and clear the difficulty.' },
  22: { pinyin: 'Bì', name: 'Grace', judgement: 'Success. Small undertakings are favoured.', ni: 'Adornment — attention to outward form.', divination: 'Presentation matters; small matters succeed.' },
  23: { pinyin: 'Bō', name: 'Splitting Apart', judgement: 'It does not further one to go anywhere.', ni: 'Peeling away and decline.', divination: 'Do not act; stay still and wait for change.' },
  24: { pinyin: 'Fù', name: 'Return', judgement: 'Success. Going out and coming in without harm; friends come without blame.', ni: 'The first yang returns — after the worst comes recovery.', divination: 'A turning point appears; things gradually improve.' },
  25: { pinyin: 'Wú Wàng', name: 'Innocence', judgement: 'Supreme success, furthered by perseverance.', ni: 'Even an undeserved misfortune must be met calmly.', divination: 'Acting rightly brings good fortune; reckless action brings misfortune.' },
  26: { pinyin: 'Dà Chù', name: 'Great Accumulating', judgement: 'Perseverance furthers. Not eating at home brings good fortune; it furthers one to cross the great water.', ni: 'Great reserves — build deeply, release in time.', divination: 'Build strength and get ready to move.' },
  27: { pinyin: 'Yí', name: 'Nourishment', judgement: 'Perseverance brings good fortune. Watch how one nourishes, and seek one’s own sustenance.', ni: 'Nourishing and caring for life.', divination: 'Look after diet and health; be self-reliant.' },
  28: { pinyin: 'Dà Guò', name: 'Great Excess', judgement: 'The ridgepole sags. It furthers one to have somewhere to go. Success.', ni: 'Yang in excess — too much is as bad as too little.', divination: 'Things have gone too far and need adjusting.' },
  29: { pinyin: 'Kǎn', name: 'The Abysmal (Water)', judgement: 'Danger upon danger. With sincerity the heart succeeds.', ni: 'Peril on peril — but a sincere heart gets through.', divination: 'Many difficulties, but holding to your conviction carries you through.' },
  30: { pinyin: 'Lí', name: 'The Clinging (Fire)', judgement: 'Perseverance furthers; success. Caring for the cow brings good fortune.', ni: 'Brightness that clings to its source — the image of civilisation.', divination: 'Keep to the right path; act openly.' },
  31: { pinyin: 'Xián', name: 'Influence', judgement: 'Success, furthered by perseverance. Taking a wife brings good fortune.', ni: 'Mutual attraction between man and woman.', divination: 'Very auspicious for relationships and marriage.' },
  32: { pinyin: 'Héng', name: 'Duration', judgement: 'Success without blame; perseverance furthers. It furthers one to have somewhere to go.', ni: 'Enduring and unchanging — keep at it.', divination: 'Persistence leads to success.' },
  33: { pinyin: 'Dùn', name: 'Retreat', judgement: 'Success. Small perseverance furthers.', ni: 'Withdrawal — retreat at the right time.', divination: 'Retreat rather than advance; stay out of the line of fire for now.' },
  34: { pinyin: 'Dà Zhuàng', name: 'Great Power', judgement: 'Perseverance furthers.', ni: 'Strong and vigorous — but strength must not act rashly.', divination: 'Plenty of energy, but stay principled.' },
  35: { pinyin: 'Jìn', name: 'Progress', judgement: 'The prince is honoured with many horses.', ni: 'The sun rising over the earth — steady advancement.', divination: 'Career advancement; a bright outlook.' },
  36: { pinyin: 'Míng Yí', name: 'Darkening of the Light', judgement: 'It furthers one to persevere in adversity.', ni: 'Light wounded — conceal your brilliance and bide your time.', divination: 'Keep a low profile and hide your strengths.' },
  37: { pinyin: 'Jiā Rén', name: 'The Family', judgement: 'The perseverance of the woman furthers.', ni: 'Harmony in the household.', divination: 'Family matters go well.' },
  38: { pinyin: 'Kuí', name: 'Opposition', judgement: 'In small matters, good fortune.', ni: 'Divergence — seek common ground, accept differences.', divination: 'Small matters succeed; large ones do not.' },
  39: { pinyin: 'Jiǎn', name: 'Obstruction', judgement: 'The southwest furthers; the northeast does not.', ni: 'A hard road to travel.', divination: 'The way ahead is difficult — go with companions.' },
  40: { pinyin: 'Xiè', name: 'Deliverance', judgement: 'The southwest furthers. If there is nowhere left to go, returning brings good fortune.', ni: 'Release from difficulty — the sky clears after rain.', divination: 'The difficulty is lifting; act promptly.' },
  41: { pinyin: 'Sǔn', name: 'Decrease', judgement: 'With sincerity, supreme good fortune and no blame.', ni: 'Decreasing below to increase above — a fitting sacrifice.', divination: 'You must give something up to gain.' },
  42: { pinyin: 'Yì', name: 'Increase', judgement: 'It furthers one to undertake something and to cross the great water.', ni: 'Decreasing above to increase below — there is gain to be had.', divination: 'Business benefits; act boldly.' },
  43: { pinyin: 'Guài', name: 'Breakthrough', judgement: 'It must be made known at the king’s court.', ni: 'Resolution — yang decisively displaces yin.', divination: 'Act decisively; do not hesitate.' },
  44: { pinyin: 'Gòu', name: 'Coming to Meet', judgement: 'The woman is too strong; do not marry such a woman.', ni: 'An encounter — the first yin appears.', divination: 'A chance meeting; do not get too deeply involved.' },
  45: { pinyin: 'Cuì', name: 'Gathering Together', judgement: 'Success. The king approaches his temple.', ni: 'Gathering — many wills make a fortress.', divination: 'Pool resources and work as a team.' },
  46: { pinyin: 'Shēng', name: 'Pushing Upward', judgement: 'Supreme success. Go and see the great person.', ni: 'Ascending — rising step by step.', divination: 'Career is rising; seek out influential supporters.' },
  47: { pinyin: 'Kùn', name: 'Oppression', judgement: 'Success through perseverance; for the great person, good fortune and no blame.', ni: 'Exhaustion and hardship — but the great person fares well.', divination: 'You are in a bind; keep to what is right and you will get through.' },
  48: { pinyin: 'Jǐng', name: 'The Well', judgement: 'The town may change, but the well does not.', ni: 'The well — what stays constant amid change.', divination: 'Hold to fundamentals; do not change them lightly.' },
  49: { pinyin: 'Gé', name: 'Revolution', judgement: 'On the day of completion you are believed.', ni: 'Change — discard the old, establish the new.', divination: 'When the time is ripe, make the change.' },
  50: { pinyin: 'Dǐng', name: 'The Cauldron', judgement: 'Supreme good fortune. Success.', ni: 'Renewal — establishing a new order.', divination: 'Business renewal; highly auspicious.' },
  51: { pinyin: 'Zhèn', name: 'The Arousing (Thunder)', judgement: 'Success. Thunder comes — fear and trembling.', ni: 'Shock — first alarm, then calm.', divination: 'A disturbance first, then stability.' },
  52: { pinyin: 'Gèn', name: 'Keeping Still (Mountain)', judgement: 'Keeping the back still, so that one no longer feels the body.', ni: 'Stillness — knowing when to stop.', divination: 'Stop and watch; do not rush ahead.' },
  53: { pinyin: 'Jiàn', name: 'Gradual Progress', judgement: 'The maiden is given in marriage: good fortune. Perseverance furthers.', ni: 'Progress in proper order.', divination: 'Move step by step; do not force the pace.' },
  54: { pinyin: 'Guī Mèi', name: 'The Marrying Maiden', judgement: 'Undertakings bring misfortune; nothing furthers.', ni: 'A young woman married off — out of her rightful place.', divination: 'Be careful in matters of the heart.' },
  55: { pinyin: 'Fēng', name: 'Abundance', judgement: 'Success. The king attains abundance.', ni: 'Abundance — but the sun declines after noon.', divination: 'What peaks must decline; stay alert in good times.' },
  56: { pinyin: 'Lǚ', name: 'The Wanderer', judgement: 'Success in small matters. Perseverance brings the wanderer good fortune.', ni: 'Away from home, travelling.', divination: 'Travel is mildly favourable; take care.' },
  57: { pinyin: 'Xùn', name: 'The Gentle (Wind)', judgement: 'Success in small matters. It furthers one to have somewhere to go.', ni: 'Yielding — gentle, persistent penetration.', divination: 'Go with the flow; do not force things.' },
  58: { pinyin: 'Duì', name: 'The Joyous (Lake)', judgement: 'Success, furthered by perseverance.', ni: 'Joy — getting along in good spirits.', divination: 'Harmony and goodwill; good for social and business relationships.' },
  59: { pinyin: 'Huàn', name: 'Dispersion', judgement: 'Success. The king approaches his temple.', ni: 'Scattering — dissolving what is divided.', divination: 'The team is scattered; rebuild cohesion.' },
  60: { pinyin: 'Jié', name: 'Limitation', judgement: 'Success. But harsh limitation should not be persisted in.', ni: 'Restraint — moderation is best.', divination: 'Exercise restraint; too much is as bad as too little.' },
  61: { pinyin: 'Zhōng Fú', name: 'Inner Truth', judgement: 'Even pigs and fishes — good fortune. It furthers one to cross the great water.', ni: 'Sincerity — complete good faith moves others.', divination: 'Deal honestly and great things can be done.' },
  62: { pinyin: 'Xiǎo Guò', name: 'Small Excess', judgement: 'Success, furthered by perseverance. Small things may be done; great things should not.', ni: 'A slight overstepping.', divination: 'Small matters are possible; large ones are not.' },
  63: { pinyin: 'Jì Jì', name: 'After Completion', judgement: 'Success in small matters; perseverance furthers. Good fortune at first, disorder at the end.', ni: 'The matter is accomplished — but guard against decline.', divination: 'It is done; now attend to the follow-through.' },
  64: { pinyin: 'Wèi Jì', name: 'Before Completion', judgement: 'Success. The little fox, nearly across, wets its tail.', ni: 'Not yet complete — the outcome is up to you.', divination: 'Not finished; keep working at it.' },
};
