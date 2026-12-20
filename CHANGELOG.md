# Changelog

Each `## vX.Y.Z — title` section becomes a GitHub Release. `.github/workflows/release.yml` runs on every push
to `main` and publishes any version here that has no tag yet:

- a section with a `<!-- commit: SHA -->` marker is tagged at that commit (used to backfill past releases);
- the section matching `package.json`'s version is tagged at the pushed commit;
- other untagged sections are skipped.

To ship a release: bump `package.json`, add its section at the top, merge to `main`.

## v5.4.0 — 七 合 on any OpenAI-protocol or custom LLM

Live app: [shunshi.vercel.app](https://shunshi.vercel.app)

- **Bring your own model.** *Use my own API key / model* now offers *OpenAI-compatible / custom LLM* next to
  Anthropic. Presets: OpenAI, Azure OpenAI, DeepSeek, Qwen (DashScope), Kimi, GLM, Gemini (OpenAI endpoint), xAI,
  Mistral, Groq, OpenRouter, Together — or any custom HTTPS base URL (vLLM, LM Studio behind a tunnel, a corporate
  gateway…).
- **Both OpenAI API protocols.** Chat Completions (`/chat/completions`) and Responses (`/responses`), streamed;
  a server that ignores `stream` and answers with JSON also works. Auth by `Authorization: Bearer`, Azure-style
  `api-key`, or none. The endpoint path is appended to the base URL and any query (e.g. `?api-version=`) kept.
  Reasoning text (`reasoning_content`) is not shown; `length` and `content_filter` finishes are reported.
- **SSRF guard.** The server only calls HTTPS endpoints with no credentials in the URL, follows no redirects, and
  checks every address the hostname resolves to *at connect time* (rebinding-safe) against private, loopback,
  link-local, CGNAT, multicast, metadata and IPv6 local / mapped / NAT64 / 6to4 ranges. `localhost`, `.local`,
  `.internal` and single-label hosts are refused up front. `SHUNSHI_LLM_ALLOW_PRIVATE=1` lifts it for local
  development only.
- The key is forwarded to the chosen endpoint for that call only and never logged; the deployment key and
  subscription passes are never used for a custom endpoint. Settings stay in the browser (tab session or
  "remember on this device"). The panel badge and disclaimer name the provider in use; a 401/403, 404 or blocked
  address reopens the settings with a specific message.
- Regression suite `llm-openai`: address classes, header parsing and endpoint building, event parsing, and real
  streaming against a local mock for both protocols, JSON fallback, truncation, error statuses and the
  connect-time block.

## v5.3.0 — 七 合: an integrated interpretation of the whole reading

Live app: [shunshi.vercel.app](https://shunshi.vercel.app)

- **New step 七 · 合 综合解读.** After the verdict, one button reads all six stages together against the original
  question: 一问 the question, 二命 八字 / 紫微 / 命卦, 三卦 the moment hexagram and the coin cast, 四杯 the moon blocks,
  五断 the Action × Timing verdict, 六因 the five factors. Claude streams back the decision restated, a bottom line,
  what each stage contributes, 3–5 dated actions drawn from the favourable windows, and the signal that would change
  the advice. The verdict cell binds the direction: a declined action is never recommended. English or 简体中文 to
  match the interface. Appears in the step bar as 合 / Synthesis.
- **Grounded and re-derived.** `POST /api/divination/interpret` recomputes the reading, cast, cup outcome and verdict
  server-side from the birth fields, the six coin values and the throw sequence; the browser supplies only those
  and the five-factor scores. `GET` reports whether the feature is on.
- **Privacy.** The prompt carries the question and the derived chart only. Birth date, clock time, true-solar birth
  time, birthplace and the location pin are never sent (regression-tested). Nothing is logged: no question, no
  chart, no output. The panel says what is sent before you press the button.
- **Two ways to pay.** *Use my own API key*: the visitor pastes an Anthropic key, kept only in the browser (tab
  session by default, "remember on this device" optional), sent with each request, used for that call and
  discarded. *Subscribe · use our key*: a Subscribe button opens `SHUNSHI_SUBSCRIBE_URL`; the subscriber then
  enters a signed, expiring pass code (`npm run pass:mint -- --days 30`) that unlocks the deployment key, with a
  per-pass daily allowance and revocation by id. The deployment key is never used without a pass unless
  `SHUNSHI_INTERPRET_FREE_PER_HOUR` opens a free quota. A rejected key or expired pass reopens the chooser.
- **Model.** `claude-opus-5-5` at high effort by default, `SHUNSHI_INTERPRET_MODEL` to change it; Anthropic's
  server-side refusal fallback is on; the static system prompt is prompt-cached. 300 s `maxDuration` for the stream.
- Regression suites `interpret` (input validation, server-side re-derivation, all six stages present, no birth
  details or location in the prompt) and `interpret-access` (pass signing, expiry, tampering, revocation; key
  format; which key pays; limits; no secrets in the public status).
- README: step 七, the endpoint, env vars; fixed the app table that a blank line split in two.

## v5.2.4 — Readable pattern names and a birthplace search on 合盘

- **English 格局 tags read as names, not calques.** Every Zi Wei pattern now shows its pinyin name and a short
  meaning (杀破狼 → "Sha Po Lang · bold change-maker, volatile path"; 空劫夹命 → "Kong Jie Jia Ming · losses,
  unconventional path") instead of word-for-word translations. Hovering a tag shows the Chinese. Templated patterns
  follow suit ("Tian Ji Hua Lu · Prosperity in the Life palace"). The 紫微 page's 格局 card adds the same gloss.
- **合盘 birthplace is a searchable picker.** It no longer takes an internal id (`my-kuala-lumpur`); both partners pick
  a city by English or Chinese name, as on 紫微. A shared `BirthplacePicker` now backs both pages, and a stored id
  resolves back to its city name.
- Regression: pattern tags must be "Pinyin · gloss"; birthplace search matches an exact id.
- README: Next.js 16 badge, 合盘 birthplace search, English pattern tags, links to release notes.

## v5.2.3 — Zi Wei readings for every year on Vercel

- **Fixed: `/ziwei` written readings failed on the live site** ("readings for 1980 not indexed in
  /var/task/data/readings/v4"). Charts were fine; the interpretation dataset (~520 MB indexed) is over Vercel's
  250 MB function limit and was never deployed, so only years present on the server could be read.
- **On-demand fetch.** A birth year missing from `data/readings` is now downloaded from the upstream release
  (~2 MB), checked against the release MANIFEST (SHA-256 and chart count), re-chunked into monthly files under a
  writable cache (`/tmp` on Vercel) and served. Costs ~9 s on the first request for a year per instance, ~0.1 s
  after. Concurrent requests for one year share one download, and cold requests for different years are indexed
  one at a time per instance (each job peaks at ~450 MB); a failed or tampered download leaves nothing behind
  and answers 503 with a retry hint. `SHUNSHI_READINGS_FETCH=0` turns it off; `SHUNSHI_READINGS_CACHE_DIR` moves it.
- Reading and timing routes allow 60 s (`maxDuration`) to cover the first fetch. Indexing uses a 16 MB zstd
  window (peak ~450 MB memory, down from ~1.25 GB with the CLI's 128 MB window).
- New regression suite `readings-fetch` (stubbed network): dedupe, warm cache, integrity failure, unsorted input,
  kill switch.

## v5.2.2 — Celestial (天象) fixes, found debugging the live site

A sweep of shunshi.vercel.app in a real browser (both languages, 390px) found the 天象 page broken and its
numbers wrong. All other pages were clean.

- **Snapshot crashed on every request** (`/api/celestial` → 500): the element balance asked the planetary
  table for the Sun and Moon, which are not in it. New `eclipticLongitude()` gives the Sun (geocentric), Moon
  (Meeus mean longitude + main term) and planets.
- **Planets were frozen at their year-2000 positions**: the mean-longitude rate (degrees/century) was divided
  by 3600 as if it were arcseconds. The Sun on 7 Dec 2026 now reads 254.5° instead of 283°.
- **Zodiac signs used heliocentric longitudes**; they now use the view from Earth (Mercury was 34° off).
- **Day pillar ran one day behind** (JD starts at noon); 2000-01-07 is 甲子 again. **Daily hexagram was always
  #1** (fractional day index missed the lookup); it now cycles through all 64.
- **Three endpoints the page calls did not exist** (`/api/celestial/snapshot`, `/api/hexagrams/temporal`,
  `/api/astronomy/conjunctions`): their handlers were parked as `PATCH` on other routes. Each is now a real `GET`.
- **Great conjunctions** reported today's date; they now land on the documented dates and signs
  (2000-05-28 Taurus, 2020-12-21 Aquarius, 2040-10-31 Libra).
- **Element eras** on the Great Conjunctions tab were hard-coded and wrong (a "Fire trigon 2020–2040" changing
  element every 20 years, "60-year cycle"). They now show the conventional great mutations: Earth 1802–2020,
  Air 2020–~2159 (active, worked out from today's date), then Water and Fire; the fake element bands behind the
  timeline are gone.
- New regression suite `celestial.test.ts` pins all of the above (32 suites).
- **Next.js 16.2.9 → 16.5.0**: fixes the intermittent `next/font/google queries have exactly one entry` build
  failure (vercel/next.js#99114), which hit CI twice when Google Fonts returned extensionless font URLs.

## v5.2.1 — Privacy hardening

- **No question text left on the device.** The 24h re-ask seal now stores a one-way hash of the question,
  not its text; expired seals and older plain-text entries are purged on load. "Clear my details" therefore
  leaves no question behind.
- **Per-IP reset needs a shared secret.** Without `SHUNSHI_VISITOR_SECRET` the visitor id is off, instead of a
  per-process random key that differed between workers and could wipe local state on ordinary page loads.
- **Intent log can't be forged or flooded.** `POST /api/intent` now requires the `intentToken` issued with the
  reading (bound to its question, 6h lifetime, single use) and is rate-limited per client.

## v5.2.0 — Full English reading, privacy reset, inquiry log

- **English, end to end.** The EN interface no longer falls back to Chinese: chart terms, Zi Wei stars and
  all 89 pattern names, Eight Mansions directions, all 64 hexagram texts, ti-yong, cups, verdict advice, the
  timing breakdown, the five factors and the compass are in English. Chinese data stays authoritative.
- **Traditional Chinese removed.** The switcher offers 简体 and EN; a saved 繁體 preference falls back to 简体.
- **"Ask another question" fixed.** Starts a clean question: clears the old question and the re-ask panel,
  re-stamps the asking moment, focuses the question box; birth details and location pin are kept.
- **Per-IP reset.** `GET /api/session` returns an opaque HMAC of the client IP; when it changes the browser
  wipes all local Shunshi state and reloads.
- **Personal details are not kept.** Birth fields start blank, autofill is off, and everything personal is
  cleared after 15 minutes idle or via "Clear my details".
- **Inquiry / intent log (Google Sheets).** Questions (`Inquiries`) and completed outcomes (`Intents`, via
  `POST /api/intent`) are appended to a dedicated spreadsheet after the response. A fresh service-account
  token per write, never cached; RAW values with a formula guard; no birth details, location or IP.
  Off until `SHUNSHI_SHEETS_*` is set (see `.env.example`).

## v5.1.0 — Multilingual interface (简体 · 繁體 · English)

The app now serves three interface languages with a switcher in the navigation bar. The choice is
persisted locally and applies across pages; existing URLs are unchanged.

- **简体 / 繁體 / EN** — navigation, hero and section headings, verdict banner and timing bands switch language.
- **Classical terms stay verbatim** (八字, 紫微, 卦, 圣杯, 用神, 奇门, 六爻) with English glosses — the technical vocabulary is not translated away.
- `POST /api/timing-action` accepts an optional `locale`; the Qimen/Liuyao synthesis and caveat then
  switch between Chinese and English. **Chart facts never change with locale.**
- No new runtime dependencies; locale state is stored in `localStorage`.

## v5.0.0 — 奇门 × 六爻 · the timing ↔ action interface

A major capability release. Two new deterministic engines sit beside the existing 时势 score and 打圣杯,
so the question **"is now the moment?"** and the question **"should I move?"** are answered separately,
then composed. Both are pure TypeScript and run in the browser.

### What is new

**奇门遁甲 — 时家奇门 · 转盘拆补法**
- Freeze the asking moment in civil time → 节气, 阴阳遁, 局数, 旬首.
- Full 九宫: 天地盘干, 九星, 八门, 八神, 值符/值使, 空亡, 驿马.
- 用神宫 gives a **direction and timing window** — where to look, when to move.
- Method: 《奇门遁甲统宗》卷一; 节气 boundaries cross-checked with 香港天文台. One school only; civil time, not 真太阳时.

**六爻 — 纳甲 / 京房 金钱卦**
- Six frozen coin results (6/7/8/9, 初爻→上爻) → 本卦, 变卦, 动爻.
- Full layers: 纳甲干支, 五行, 六亲, 六兽, 世应, 旬空, 伏神, 月日旺衰, 生克冲合.
- 用神 by question category → **推进 / 等待 / 补充资料 / 调整做法**, with evidence shown.
- Method: 《增删卜易》. 六冲/六合 are conditional labels, never verdicts.

**The interface**
`POST /api/timing-action` composes 奇门 (where / when), 六爻 (whether), the existing 时势 score
and 打圣杯 into the same six-cell 顺势 verdict. The two new layers explain the verdict; they do not
override it. Every chart fact is computed from frozen inputs — no re-casting, no AI, no randomness.

### Boundaries
- Charts are deterministic facts; readings are conditional trends, not predictions.
- Qimen uses civil time; if a reading needs 真太阳时, use the existing Shunshi time layer instead.
- Medical, legal, financial and safety decisions rely on real-world evidence and professional advice.

**Full changes:** this release.

## v4.1.2 — Maintenance: canonical proverb citation & repository hygiene

Documentation and packaging only. No change to readings, charts, scoring or app behaviour.

- **README** — the 六因 row now cites the canonical proverb as quoted in 清·文康《儿女英雄传》第三十八回:
  **一命二运三风水，四积阴德五读书**. Notes that the extended folk couplet runs 六名，七相，八敬神，九交贵人，十养生
  (相 ranks seventh there), that this app scores 相 second using 倪师五形论, and that 运 is scored separately by
  the 时势 layer (当下卦 体用 + 紫微 流年四化). The earlier wording, 一命二相三风水, is now corrected.
- **Packaging** — `engine/pyproject.toml` author metadata now lists a single generic contributor entry; personal
  email addresses removed.
- **Engine tooling** — `verify_module.py` resolves the celestial-computations package relative to its own file
  instead of a hardcoded local path, so the verification script runs from any checkout location.
- **Repository** — made public after a full secret/PII sweep of every tracked file and all git objects across
  every branch and tag. No credentials were found; personal data in historical commit metadata and docs was
  scrubbed. See the audit summary on task `t_9adbf31d`.

**Full changes:** #51 and the post-audit hygiene commit.

## v4.1.1 — Maintenance: build pipeline & dependencies

No change to readings, charts or the app's behaviour.

- GitHub Actions: `actions/checkout` v4 → v7 and `actions/setup-node` v4 → v7 in CI and the release workflow (supersedes #44, #45).
- `autoprefixer` minimum raised to `^10.6.2`, the version already installed (supersedes #43).
- `package-lock.json` now records the Node ≥ 22.15 engine requirement.

Deferred to a separate major release, after testing: Next 16 (#41), TypeScript 6 (#42), React (#40), lucide-react 1.x (#39).

## v4.1.0 — 一命二相三风水，四积阴德五读书 · 罗盘 · 定位
<!-- commit: b1a2d2019394bc58b562cec903d632c330f4502f -->

### 六 因 — the five factors of fortune
A new step in the app scores each factor, shows its sources, and tags how much of it is yours to change.

| # | Factor | Reading | Agency |
|---|---|---|---|
| 一 | 命 | 八字 element balance + 紫微 格局 | 先天所定 |
| 二 | 相 | Choose your 五形 face and hand shape (倪师五形论), checked against your 日主's 喜忌 — 越纯越贵. No camera | 大半先天 |
| 三 | 风水 | Live 罗盘: record your door or desk facing → 坐向, 二十四山, 宅命相配, and which 八宅 direction you face | 可以调整 |
| 四 | 积阴德 | 功过格 checklist (《了凡四训》), kept only on your device | 全在自己 |
| 五 | 读书 | 文昌 / 文曲 / 化科 placement, 印星, and weekly study hours | 全在自己 |

The profile is weighted 5·4·3·2·1 in the proverb's order, plus a 「可为之处」 score: 风水 + 阴德 + 读书, the factors you can act on.

### 罗盘 — live phone compass
- iPhone: tap to allow sensor access. Android: works directly. Desktop: manual dial.
- The dial shows the 二十四山 and 后天八卦 rings, with your four 吉方 in gold. It reads magnetic north, like a traditional 罗盘.
- Standalone page at **`/luopan`** for use on site.

### 📍 Location pin
Optional. Uses your GPS longitude to read the moment you ask in local true solar time, the same way your birth moment is read. Example: 13:30 by the clock in KL is ≈ 12:32 true solar, so 午时, not 未时. Shows an OpenStreetMap pin. Only the longitude is sent to the server.

### Notes
- The compass and location need HTTPS and the user's permission.
- Fixed a server/client rendering mismatch in the compass dial.

**Full changes:** #49

## v4.0.0 — Shunshi 顺势 · 八卦占卜
<!-- commit: 93eec5a9aaea05ac77f4c78ba5406e361d62b0a1 -->

The home page is now a divination app that puts **the action you are weighing** and **the timing of the moment** on one table.

### The flow — 问 → 命 → 卦 → 杯 → 断
1. **问** — Enter the action you're weighing, your birth date, clock time, birthplace and gender, and the moment of asking. Your birthplace corrects the clock time to true solar time.
2. **命** — 时辰八字 to the minute, with element balance and 日主 strength · 紫微 命宫, 五行局, 格局 and this year's emphasis · 八宅命卦 with all eight directions · 本命卦 cast from the birth moment.
3. **卦** — The **先天 8×8 grid of all 64 hexagrams**, marking 本命卦, **当下卦** (梅花易数 年月日时起卦 for the moment of asking), 本卦 and 变卦. Tap any hexagram to read its 卦辞 and 倪师 notes. **三钱摇卦**: six interactive coin throws give 本卦 → 变卦, 互卦, 错卦, 综卦 and the 体用 judgement.
4. **杯** — **打圣杯**: up to three animated throws of the moon blocks. 三圣杯 means the action is endorsed, 笑杯 means unclear, 阴杯 means declined.
5. **断** — An **Action × Timing** verdict: 顺势而为 · 稳中求进 · 待时而动 · 审时度势 · 另辟蹊径 · 静观其变. Every part of the timing score is listed, plus the best days in the next 30.

### How timing is scored
时势 = 0.4 × 当下卦 体用 + 0.4 × 紫微 流年/月/日/时 四化 in the question's palaces + 0.2 × 日主喜忌. The weights are fixed and every component appears on the result.

### Under the hood
- `lib/iching` and `lib/divination` are pure TypeScript. `POST /api/divination` runs on any Node host with no Python (~180 ms per reading).
- Coins and moon blocks use the browser's cryptographic random generator.
- Checked against classical references: the 《梅花易数》 观梅占 example (泽火革, 初爻动 → 泽山咸, 用克体), parity with the Python engine on all 64 hexagrams, and consistent 八宅 directions for all eight 命卦.
- A navy/gold navigation bar now appears on every page.

### Breaking
- `/` is now the divination app. The previous 八字 form moved to **`/bazi`**.
- APIs are unchanged. Node ≥ 22.15 is still required.

**Full changes:** #48

## v3.1.0 — Zi Wei Dou Shu integration & knowledge layer
<!-- commit: 8a61e080110711c0d1e5132ff79365e6371a654a -->

### Security
- Fixed remote command injection in `/api/shunshi` (shell-string `execSync` → `execFile` + strict input validation).

### New
- **Zi Wei Dou Shu engine** (vendored from Renhuai123/ziwei-doushu, MIT), including the strict 《紫微斗数全书》 卷一 pattern tables.
- **True solar time** shared by Bazi and Zi Wei: longitude, equation of time, and the clock offset in force on the birth date (Malaysia UTC+07:30 before 1982, the 1942–45 occupation, China DST 1986–91).
- **Three-engine Bazi cross-check** on every request; the minute-precise result is authoritative.
- **Decision-moment timing** (大限 → 流年 → 流月 → 流日 → 流时), **择日** (`POST /api/ziwei/timing`), **合盘** (`POST /api/heming`).
- **Interpretation readings** (v4.0 dataset, CC BY 4.0) fetched on demand with `npm run readings:fetch`.
- **Ni Haixia knowledge** in stages 2 and 3; the 《天纪》 quote corpus (CC BY-NC-SA) is off unless `SHUNSHI_ENABLE_NC_CONTENT=1`.
- New pages: `/ziwei`, `/heming`, `/library`.

### Fixes
- 流年 and 虚岁 change at lunar new year rather than 1 January.
- The app installs, typechecks and builds; CI now fails on errors.

### Breaking for deployers
- Requires **Node ≥ 22.15**. Next 15.1 → 15.5.

### Licensing
The engine is MIT and the classics are public domain. The readings dataset is CC BY 4.0. The 《天纪》 quotations, including those embedded in the readings text, are **non-commercial only**. See `THIRD_PARTY_NOTICES.md`.

**Full changes:** #46, #47
