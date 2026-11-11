/** Dataset topic keys — dependency-free so request parsing and client code can import it. */

export const READING_TOPICS = [
  'overview', 'personality', 'love', 'career', 'wealth', 'health', 'family',
  'children', 'move', 'friends', 'home', 'spirit', 'parents',
] as const;
export type ReadingTopic = (typeof READING_TOPICS)[number];

export const TOPIC_LABELS: Record<ReadingTopic, { zh: string; en: string; palace: string }> = {
  overview: { zh: '命格总览', en: 'Overview', palace: '命宫' },
  personality: { zh: '性格特质', en: 'Personality', palace: '命宫' },
  love: { zh: '感情婚姻', en: 'Relationships', palace: '夫妻' },
  career: { zh: '事业职业', en: 'Career', palace: '官禄' },
  wealth: { zh: '财富运势', en: 'Wealth', palace: '财帛' },
  health: { zh: '健康状况', en: 'Health', palace: '疾厄' },
  family: { zh: '兄弟手足', en: 'Siblings & peers', palace: '兄弟' },
  children: { zh: '子女', en: 'Children & juniors', palace: '子女' },
  move: { zh: '迁移出行', en: 'Relocation & external', palace: '迁移' },
  friends: { zh: '人际交友', en: 'Network & team', palace: '仆役' },
  home: { zh: '田宅家宅', en: 'Property & assets', palace: '田宅' },
  spirit: { zh: '精神福德', en: 'Mindset & wellbeing', palace: '福德' },
  parents: { zh: '父母长辈', en: 'Parents & superiors', palace: '父母' },
};
