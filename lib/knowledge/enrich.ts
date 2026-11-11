/**
 * Ni Haixia knowledge → Shunshi's four stages.
 *
 *   Stage 2 情景模拟: 倪师卦解 for 本卦 and 变卦 (King Wen numbering, shared with the Python engine)
 *   Stage 3 环境调优: 倪师风水 entries relevant to the Ba Zhai result (三吉六秀, 阳宅布局)
 *   紫微校准: optional 《天纪》 citations for the natal 命宫 stars, current 大限 palace and this
 *            year's 化忌 — only when SHUNSHI_ENABLE_NC_CONTENT=1 (CC BY-NC-SA corpus)
 */

import 'server-only';
import { FENGSHUI_ENTRIES, HEXAGRAMS } from '../nihai';
import { ncContentEnabled, searchTianji, TIANJI_LICENSE, type TianjiQuote } from './tianji-quotes';
import type { ZiweiCalibration } from '../ziwei/calibration';

const BY_NUMBER = new Map(HEXAGRAMS.map((h) => [h.number, h]));

export interface NiHexagram {
  number: number;
  name: string;
  composition: string;
  judgement: string;
  niInterpretation: string;
  divination: string;
}

export function niHexagram(number: number | undefined | null): NiHexagram | null {
  if (!number) return null;
  const h = BY_NUMBER.get(number);
  return h
    ? { number: h.number, name: h.name, composition: h.composition, judgement: h.meaning, niInterpretation: h.niInterpretation, divination: h.divination }
    : null;
}

/** 本卦 is the situation; 变卦 is where it is heading. */
export function niHexagramReading(original?: number, changed?: number | null) {
  const o = niHexagram(original);
  const c = niHexagram(changed ?? undefined);
  return {
    本卦: o,
    变卦: c,
    读法: c
      ? `本卦${o?.name ?? '?'}为当下之势（${o?.divination ?? '—'}），变卦${c.name}为其走向（${c.divination}）。`
      : `无变爻：以本卦${o?.name ?? '?'}卦辞为断（${o?.divination ?? '—'}）。`,
    source: '倪海厦《天纪》64卦易图 (via ziwei-doushu lib/nihai, MIT)',
  };
}

export function niFengshui() {
  const ids = ['fs-sanjilx', 'fs-yangzhai'];
  return {
    entries: FENGSHUI_ENTRIES.filter((e) => ids.includes(e.id)).map(({ title, description, keyPoints }) => ({ title, description, keyPoints })),
    source: '倪海厦《天纪》堪舆学 (via ziwei-doushu lib/nihai, MIT)',
  };
}

export interface TianjiCitations {
  enabled: boolean;
  license: typeof TIANJI_LICENSE;
  reason?: string;
  natal?: TianjiQuote[];
  daXian?: TianjiQuote[];
  liuNianJi?: TianjiQuote[];
}

export function tianjiCitations(cal: ZiweiCalibration, limit = 3): TianjiCitations {
  if (!ncContentEnabled()) {
    return {
      enabled: false,
      license: TIANJI_LICENSE,
      reason: 'CC BY-NC-SA corpus — set SHUNSHI_ENABLE_NC_CONTENT=1 only for non-commercial deployments.',
    };
  }
  const stars = cal.natal.mingGong.effectiveStars;
  const ji = cal.timing.liuNian.transforms.find((t) => t.type === '忌');
  return {
    enabled: true,
    license: TIANJI_LICENSE,
    natal: searchTianji([...stars, '命宫'], { limit, book: '01-stars' }),
    daXian: cal.timing.daXian ? searchTianji([cal.timing.daXian.palace, '大限'], { limit, book: '02-palaces' }) : [],
    liuNianJi: ji ? searchTianji(['化忌', ji.star, ji.palace ?? ''], { limit, book: '04-sihua' }) : [],
  };
}
