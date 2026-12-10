/**
 * Birthplace lookup → { longitude, timeZone } for true-solar-time correction.
 *
 * Southeast Asia + Greater China hubs are listed here with their IANA zone so the clock
 * offset is resolved historically (e.g. Peninsular Malaysia & Singapore ran UTC+07:30 until
 * 31 Dec 1981; Sabah/Sarawak were already UTC+08:00). Mainland China falls back to the
 * upstream 485-city table in lib/ziwei/cities.ts, all on Asia/Shanghai.
 *
 * Longitudes are city-centre values, 4 d.p. 1° of longitude = 4 minutes of solar time, so a
 * city-level fix is accurate to ±1–3 min — adequate except within a few minutes of a 时辰 edge.
 */

import { PROVINCES } from '../ziwei/cities';

export interface Birthplace {
  id: string;
  name: string;
  nameZh: string;
  country: 'MY' | 'SG' | 'ID' | 'TH' | 'VN' | 'PH' | 'HK' | 'MO' | 'TW' | 'CN' | 'BN';
  region?: string;
  longitude: number;
  timeZone: string;
}

const MY_WEST = 'Asia/Kuala_Lumpur';
const MY_EAST = 'Asia/Kuching';

export const BIRTHPLACES: Birthplace[] = [
  // ── Malaysia · Peninsular (UTC+07:30 before 1982) ──
  { id: 'my-kuala-lumpur', name: 'Kuala Lumpur', nameZh: '吉隆坡', country: 'MY', region: 'W.P. Kuala Lumpur', longitude: 101.6869, timeZone: MY_WEST },
  { id: 'my-putrajaya', name: 'Putrajaya', nameZh: '布城', country: 'MY', region: 'W.P. Putrajaya', longitude: 101.6964, timeZone: MY_WEST },
  { id: 'my-petaling-jaya', name: 'Petaling Jaya', nameZh: '八打灵再也', country: 'MY', region: 'Selangor', longitude: 101.6067, timeZone: MY_WEST },
  { id: 'my-subang-jaya', name: 'Subang Jaya', nameZh: '梳邦再也', country: 'MY', region: 'Selangor', longitude: 101.5810, timeZone: MY_WEST },
  { id: 'my-shah-alam', name: 'Shah Alam', nameZh: '莎阿南', country: 'MY', region: 'Selangor', longitude: 101.5183, timeZone: MY_WEST },
  { id: 'my-klang', name: 'Klang', nameZh: '巴生', country: 'MY', region: 'Selangor', longitude: 101.4467, timeZone: MY_WEST },
  { id: 'my-seremban', name: 'Seremban', nameZh: '芙蓉', country: 'MY', region: 'Negeri Sembilan', longitude: 101.9381, timeZone: MY_WEST },
  { id: 'my-melaka', name: 'Melaka', nameZh: '马六甲', country: 'MY', region: 'Melaka', longitude: 102.2501, timeZone: MY_WEST },
  { id: 'my-johor-bahru', name: 'Johor Bahru', nameZh: '新山', country: 'MY', region: 'Johor', longitude: 103.7414, timeZone: MY_WEST },
  { id: 'my-muar', name: 'Muar', nameZh: '麻坡', country: 'MY', region: 'Johor', longitude: 102.5689, timeZone: MY_WEST },
  { id: 'my-batu-pahat', name: 'Batu Pahat', nameZh: '峇株巴辖', country: 'MY', region: 'Johor', longitude: 102.9325, timeZone: MY_WEST },
  { id: 'my-ipoh', name: 'Ipoh', nameZh: '怡保', country: 'MY', region: 'Perak', longitude: 101.0901, timeZone: MY_WEST },
  { id: 'my-taiping', name: 'Taiping', nameZh: '太平', country: 'MY', region: 'Perak', longitude: 100.7333, timeZone: MY_WEST },
  { id: 'my-george-town', name: 'George Town', nameZh: '乔治市（槟城）', country: 'MY', region: 'Penang', longitude: 100.3354, timeZone: MY_WEST },
  { id: 'my-butterworth', name: 'Butterworth', nameZh: '北海', country: 'MY', region: 'Penang', longitude: 100.3632, timeZone: MY_WEST },
  { id: 'my-alor-setar', name: 'Alor Setar', nameZh: '亚罗士打', country: 'MY', region: 'Kedah', longitude: 100.3685, timeZone: MY_WEST },
  { id: 'my-kangar', name: 'Kangar', nameZh: '加央', country: 'MY', region: 'Perlis', longitude: 100.1987, timeZone: MY_WEST },
  { id: 'my-kuantan', name: 'Kuantan', nameZh: '关丹', country: 'MY', region: 'Pahang', longitude: 103.3256, timeZone: MY_WEST },
  { id: 'my-kuala-terengganu', name: 'Kuala Terengganu', nameZh: '瓜拉登嘉楼', country: 'MY', region: 'Terengganu', longitude: 103.1324, timeZone: MY_WEST },
  { id: 'my-kota-bharu', name: 'Kota Bharu', nameZh: '哥打巴鲁', country: 'MY', region: 'Kelantan', longitude: 102.2381, timeZone: MY_WEST },
  // ── Malaysia · Borneo (UTC+08:00) ──
  { id: 'my-kuching', name: 'Kuching', nameZh: '古晋', country: 'MY', region: 'Sarawak', longitude: 110.3593, timeZone: MY_EAST },
  { id: 'my-sibu', name: 'Sibu', nameZh: '诗巫', country: 'MY', region: 'Sarawak', longitude: 111.8167, timeZone: MY_EAST },
  { id: 'my-miri', name: 'Miri', nameZh: '美里', country: 'MY', region: 'Sarawak', longitude: 113.9914, timeZone: MY_EAST },
  { id: 'my-kota-kinabalu', name: 'Kota Kinabalu', nameZh: '亚庇', country: 'MY', region: 'Sabah', longitude: 116.0735, timeZone: MY_EAST },
  { id: 'my-sandakan', name: 'Sandakan', nameZh: '山打根', country: 'MY', region: 'Sabah', longitude: 118.0817, timeZone: MY_EAST },
  { id: 'my-tawau', name: 'Tawau', nameZh: '斗湖', country: 'MY', region: 'Sabah', longitude: 117.8912, timeZone: MY_EAST },
  // ── Region ──
  { id: 'sg-singapore', name: 'Singapore', nameZh: '新加坡', country: 'SG', longitude: 103.8198, timeZone: 'Asia/Singapore' },
  { id: 'bn-bandar-seri-begawan', name: 'Bandar Seri Begawan', nameZh: '斯里巴加湾', country: 'BN', longitude: 114.9398, timeZone: 'Asia/Brunei' },
  { id: 'id-jakarta', name: 'Jakarta', nameZh: '雅加达', country: 'ID', longitude: 106.8456, timeZone: 'Asia/Jakarta' },
  { id: 'id-medan', name: 'Medan', nameZh: '棉兰', country: 'ID', longitude: 98.6722, timeZone: 'Asia/Jakarta' },
  { id: 'id-surabaya', name: 'Surabaya', nameZh: '泗水', country: 'ID', longitude: 112.7521, timeZone: 'Asia/Jakarta' },
  { id: 'th-bangkok', name: 'Bangkok', nameZh: '曼谷', country: 'TH', longitude: 100.5018, timeZone: 'Asia/Bangkok' },
  { id: 'vn-ho-chi-minh', name: 'Ho Chi Minh City', nameZh: '胡志明市', country: 'VN', longitude: 106.6297, timeZone: 'Asia/Ho_Chi_Minh' },
  { id: 'vn-hanoi', name: 'Hanoi', nameZh: '河内', country: 'VN', longitude: 105.8342, timeZone: 'Asia/Bangkok' },
  { id: 'ph-manila', name: 'Manila', nameZh: '马尼拉', country: 'PH', longitude: 120.9842, timeZone: 'Asia/Manila' },
  { id: 'hk-hong-kong', name: 'Hong Kong', nameZh: '香港', country: 'HK', longitude: 114.1694, timeZone: 'Asia/Hong_Kong' },
  { id: 'mo-macau', name: 'Macau', nameZh: '澳门', country: 'MO', longitude: 113.5439, timeZone: 'Asia/Macau' },
  { id: 'tw-taipei', name: 'Taipei', nameZh: '台北', country: 'TW', longitude: 121.5654, timeZone: 'Asia/Taipei' },
  { id: 'tw-kaohsiung', name: 'Kaohsiung', nameZh: '高雄', country: 'TW', longitude: 120.3014, timeZone: 'Asia/Taipei' },
];

/** Mainland China cities from the upstream table, ids `cn-<province>-<city>`. */
export const CHINA_BIRTHPLACES: Birthplace[] = PROVINCES.flatMap((p) =>
  p.cities.map((c) => ({
    id: `cn-${p.name}-${c.name}`,
    name: c.name,
    nameZh: c.name,
    country: 'CN' as const,
    region: p.name,
    longitude: c.longitude,
    timeZone: 'Asia/Shanghai',
  })),
);

const BY_ID = new Map<string, Birthplace>([...BIRTHPLACES, ...CHINA_BIRTHPLACES].map((b) => [b.id, b]));

export function findBirthplace(id: string): Birthplace | undefined {
  return BY_ID.get(id);
}

/** Case-insensitive search over English and Chinese names. */
export function searchBirthplaces(query: string, limit = 20): Birthplace[] {
  const q = query.trim().toLowerCase();
  if (!q) return BIRTHPLACES.slice(0, limit);
  const out: Birthplace[] = [];
  for (const b of [...BIRTHPLACES, ...CHINA_BIRTHPLACES]) {
    if (b.id === q || b.name.toLowerCase().includes(q) || b.nameZh.includes(query.trim())) out.push(b);
    if (out.length >= limit) break;
  }
  return out;
}
