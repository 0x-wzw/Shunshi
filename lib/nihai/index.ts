/**
 * 倪海厦 天纪 / 地纪 — Shunshi entry point.
 *
 * tianji.ts / diji.ts / types.ts are vendored verbatim from ziwei-doushu (lib/ is MIT there).
 * Upstream's index also re-exports 人纪 (acupuncture, herbal formulas); that module is
 * deliberately NOT ingested — dosing/treatment content has no place in a decision product.
 */

export * from './types';
export { TIANJI_MODULES, HEXAGRAMS, FENGSHUI_ENTRIES, TIANJI_EPISODES, TIANJI_QUOTES, TIANJI_STATS } from './tianji';
export { DIJI_MODULES, DIJI_STATS } from './diji';
