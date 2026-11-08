# Upstream: Renhuai123/ziwei-doushu

| | |
|---|---|
| Source | https://github.com/Renhuai123/ziwei-doushu |
| Commit | `a600484` — fix: reject invalid runtime gender values in generateChart (#49) |
| Ingested | 2026-11-08 |
| Licence | MIT (code). See `/THIRD_PARTY_NOTICES.md` |
| Validated against | `iztro@2.6.1`, `lunar-javascript@1.7.7` (pinned exactly in package.json — do not float) |

## Vendored verbatim (keep byte-identical; re-sync by copying over)

`algorithm.ts` `constants.ts` `types.ts` `sihua.ts` `patterns.ts` `shier-shen.ts`
`true-solar-time.ts` `cities.ts` `dst-cn.ts` `clock-adjust.ts` `lunar-solar.ts`
`school-config.ts` `school-data.ts` `school-tables.generated.ts` `yunxian-context.ts`
`lunar-javascript.d.ts`, and `lib/classics/**` (public-domain classical texts).

Regression tests copied verbatim into `scripts/regression/`: `pan-integrity`, `dst-cn`,
`clock-adjust`, `sizhu-lichun-boundary`, `hongluan-tianxi`, `solar-date-exists`,
`gender-validation`, `natal-dual-sihua-same-palace`, `leap-policy-validation`,
`patterns-sihua-bonus`. `iztro-time-index-boundary` is adapted (form adapter replaced by
`resolveBirthMoment` → `toZiweiBirthInfo`).

## Shunshi-owned (not upstream)

- `index.ts` — public entry; `chartFromClock()` applies the shared time layer once
- `calibration.ts` — chart → decision-flow calibration; three-way Bazi cross-check
- `/lib/time/birth-moment.ts` — clock + IANA zone + longitude → true solar time
- `/lib/geo/cities.ts` — Malaysia / SEA / Greater China birthplaces

## Deliberately NOT ingested

| Upstream asset | Reason |
|---|---|
| `docs/tianji-ziwei/` (1,848 Ni Haixia quotes) | CC BY-NC-SA 4.0 — non-commercial only |
| `lib/nihai/` | Contains the same NC quote corpus plus TCM/acupuncture content outside scope |
| `lib/ziwei/famous.ts` | Estimated birth hours of real people; no engine value |
| `share.ts`, `history.ts`, UI components | Coupled to their React form; replaced by Shunshi's own page |
| `db-analysis.ts`, `heming-knowledge.ts` | Placeholder / compatibility feature not wired here |
| v3/v4 interpretation datasets (33–57 GB) | Release assets, CC BY 4.0. Pull on demand if an interpretation layer is built; attribution required |

## Known divergence

Upstream's 节气四柱 resolves 节/立春 at the 时辰 **midpoint** (`effHour = index × 2`). Shunshi's
Python engine resolves at the hour and `lib/bazi/reference.ts` at the minute. `/api/shunshi`
reports all three and treats the minute-precise value as authoritative
(`engine-crosscheck.test.ts` pins this).
