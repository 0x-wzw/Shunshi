# Upstream: Renhuai123/ziwei-doushu

| | |
|---|---|
| Source | https://github.com/Renhuai123/ziwei-doushu |
| Commit | `7922285` — feat(格局): 按《紫微斗数全书》卷一严格实现四张格表 49 条 (#82) |
| Ingested | 2026-11-08 (`a600484`), synced 2026-11-09 (`7922285`) |
| Licence | MIT (code). See `/THIRD_PARTY_NOTICES.md` |
| Validated against | `iztro@2.6.1`, `lunar-javascript@1.7.7` (pinned exactly in package.json — do not float) |

## Vendored verbatim (keep byte-identical; re-sync by copying over)

`algorithm.ts` `constants.ts` `types.ts` `sihua.ts` `patterns.ts` `shier-shen.ts`
`true-solar-time.ts` `cities.ts` `dst-cn.ts` `clock-adjust.ts` `lunar-solar.ts`
`school-config.ts` `school-data.ts` `school-tables.generated.ts` `yunxian-context.ts`
`patterns-dinggui.ts` `patterns-dingfu.ts` `patterns-dingpin.ts` `patterns-dingza.ts`
`heming-knowledge.ts` `lunar-javascript.d.ts`, `lib/classics/**` (public-domain classical texts),
`lib/nihai/{tianji,diji,types}.ts`, and `knowledge/tianji-ziwei/{entries.jsonl,LICENSE.md,README.md}`.

Regression tests copied verbatim into `scripts/regression/`: `pan-integrity`, `dst-cn`,
`clock-adjust`, `sizhu-lichun-boundary`, `hongluan-tianxi`, `solar-date-exists`,
`gender-validation`, `natal-dual-sihua-same-palace`, `leap-policy-validation`,
`patterns-sihua-bonus`, `patterns-dinggui`, `patterns-dingfu`, `patterns-dingpin`,
`patterns-dingza`. `iztro-time-index-boundary` is adapted (form adapter replaced by
`resolveBirthMoment` → `toZiweiBirthInfo`).

## Shunshi-owned (not upstream)

- `index.ts` — public entry; `chartFromClock()` applies the shared time layer once
- `calibration.ts` — chart → decision-flow calibration; three-way Bazi cross-check
- `/lib/time/birth-moment.ts` — clock + IANA zone + longitude → true solar time
- `/lib/geo/cities.ts` — Malaysia / SEA / Greater China birthplaces
- `timing.ts` — decision-moment 大限/流年/流月/流日/流时, wires upstream's unwired 〈定杂局〉
  (`patterns-dingza.ts`), candidate-date scoring
- `heming.ts` — deterministic 合盘 engine over `heming-knowledge.ts` (upstream's route is closed)
- `/lib/readings/` + `/scripts/readings/fetch.mjs` — v4.0 dataset fetch/index/lookup
- `/lib/knowledge/` — NC-gated 《天纪》 quote search; Ni hexagram/feng shui enrichment
- `/lib/nihai/index.ts` — re-export without 人纪

## Deliberately NOT ingested

| Upstream asset | Reason |
|---|---|
| `lib/nihai/renji.ts` (人纪) | Acupuncture and herbal-formula content — no place in a decision product |
| `lib/ziwei/famous.ts` | Estimated birth hours of real people; no engine value |
| `share.ts`, `history.ts`, UI components | Coupled to their React form; replaced by Shunshi's own pages |
| `db-analysis.ts`, `lib/seo/knowledge.ts` | Upstream placeholder — the star-judgment library is closed; the v4.0 dataset supersedes it |
| v4.0 dataset files | Not committed (56.6 GB raw). Fetched and indexed on demand: `npm run readings:fetch` |

## Licence boundaries in use

| Asset | Licence | How Shunshi uses it |
|---|---|---|
| Engine code, `lib/nihai` tianji/diji, `heming-knowledge.ts` | MIT | Freely |
| `lib/classics` | Public domain | Freely |
| v4.0 interpretation dataset | CC BY 4.0 | Served with attribution on every response |
| 《天纪》 quotations inside the dataset text | CC BY-NC-SA 4.0 | Flagged in every response's `attribution.caveat` |
| `knowledge/tianji-ziwei` quote corpus | CC BY-NC-SA 4.0 | **Off unless `SHUNSHI_ENABLE_NC_CONTENT=1`** |

## Knowledge provenance caveat

`lib/nihai/tianji.ts` and `heming-knowledge.ts` contain paraphrased 倪海厦 sayings (`ni_quote`,
`TIANJI_QUOTES`). Upstream licenses `lib/` as MIT; the verbatim, timestamped corpus is the NC one.
Shunshi relies on upstream's licensing statement for the paraphrases.

## Known divergence

Upstream's 节气四柱 resolves 节/立春 at the 时辰 **midpoint** (`effHour = index × 2`). Shunshi's
Python engine resolves at the hour and `lib/bazi/reference.ts` at the minute. `/api/shunshi`
reports all three and treats the minute-precise value as authoritative
(`engine-crosscheck.test.ts` pins this).
