# Shunshi 顺势 — 八卦占卜 · Temporal Decision Intelligence

> *"顺势而为: Follow the momentum. Move with the current of time."*

A divination web app that reads your **时辰八字**, **紫微斗数** and the **周易 64卦** field together, then asks
the **打圣杯** question — so the *action* you are weighing and the *timing* of the moment sit on one table.

**▶ Live app: [shunshi.vercel.app](https://shunshi.vercel.app)** · [紫微](https://shunshi.vercel.app/ziwei) · [合盘](https://shunshi.vercel.app/heming) · [八字](https://shunshi.vercel.app/bazi) · [罗盘](https://shunshi.vercel.app/luopan) · [古籍](https://shunshi.vercel.app/library) · [天象](https://shunshi.vercel.app/celestial)

[![CI](https://github.com/0x-wzw/Shunshi/actions/workflows/ci.yml/badge.svg)](https://github.com/0x-wzw/Shunshi/actions/workflows/ci.yml)
![Next.js](https://img.shields.io/badge/Next.js_16-000000?style=for-the-badge&logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript_5-3178c6?style=for-the-badge&logo=typescript)
![Python](https://img.shields.io/badge/Python_3-3776AB?style=for-the-badge&logo=python)
![Bazi](https://img.shields.io/badge/八字-Authentic_Calculation-d946ef?style=for-the-badge)
![Zhouyi](https://img.shields.io/badge/周易-64_Hexagrams-eab308?style=for-the-badge)

---

## The App (`/`) — 问 → 命 → 卦 → 杯 → 断 → 因 → 合

| Step | What happens | Engine |
|---|---|---|
| **一 问** | Enter the action you are weighing, birth date, clock time, birthplace, gender and the moment of asking | true solar time from the clock + birthplace (historical UTC offsets) |
| **二 命** | 时辰八字 (minute-precise pillars, element balance, 日主 strength) · 紫微 命宫/五行局/格局/流年 · 八宅命卦 with all eight directions · 本命卦 cast from the birth moment | `lib/divination/reading.ts`, `lib/ziwei`, `lib/divination/kua.ts` |
| **三 卦** | The 先天 **8×8 方阵** of all 64 hexagrams with 本命卦, 当下卦 (梅花易数 年月日时起卦 for the moment of asking), 本卦 and 变卦 marked; click any cell for 卦辞 and 倪师 notes. **摇卦**: three coins × six lines (背 3 · 字 2), giving 本卦/变卦/互/错/综 and 梅花 体用 | `lib/iching` |
| **四 杯** | **打圣杯**: up to three throws of the moon blocks, stopping at the first that is not 圣杯. 三圣杯 = the action is endorsed · 笑杯 = unclear · 阴杯 = declined | `lib/divination/shengbei.ts` |
| **五 断** | **Action × Timing** matrix → 顺势而为 / 稳中求进 / 待时而动 / 审时度势 / 另辟蹊径 / 静观其变, with every timing component shown and the best windows in the next 30 days | `lib/divination/verdict.ts` |
| **六 因** | **一命二运三风水，四积阴德五读书** — the five factors of fortune, each scored with its sources shown and tagged by how much is yours to change (先天所定 → 全在自己). Canonical citation: the 俗语 as quoted in 清·文康《儿女英雄传》第三十八回; the extended folk version runs 六名，**七相**，八敬神，九交贵人，十养生 (相 ranks seventh there). The app scores 相 as its second row (倪师五形论), while 运 itself is scored separately by the 时势 layer (当下卦 体用 + 紫微 流年四化) | `lib/divination/five.ts` |
| **七 合** | **综合解读** (optional): one button sends the question and the completed reading to Claude, which reads all six stages against the original question — where they agree, where they pull apart — and streams a recommendation with concrete steps dated to your favourable windows. The verdict cell binds the direction; the model explains it, never overturns it | `lib/divination/interpret.ts`, `POST /api/divination/interpret` |

**The five factors (六 因)**

| # | Factor | How it is read | Agency |
|---|---|---|---|
| 一 | 命 | 八字 element balance + 紫微 格局 (structure, not good/bad) | 先天所定 |
| 二 | 相 | Choose your 五形 face and hand shape (倪师五形论); scored against the 日主's 喜忌, +10 when both match (越纯越贵). No camera, no photos | 大半先天 |
| 三 | 风水 | **Live 罗盘 from the phone compass** (iOS `webkitCompassHeading` after a tap-to-allow; Android `deviceorientationabsolute`; manual dial on desktop). Record the door/desk facing → 坐向, 二十四山, 宅命相配 (东四宅/西四宅 vs 东四命/西四命), and which 八宅 star you face; the dial colours your four 吉方 gold | 可以调整 |
| 四 | 积阴德 | 功过格 checklist in the spirit of 《了凡四训》 — kept only in the browser | 全在自己 |
| 五 | 读书 | 文昌 / 文曲 / 生年化科 placement in 命宫's 三方四正, 八字 印星, plus weekly study hours | 全在自己 |

**Integrated interpretation (七 合).** The server recomputes the reading, the coin cast, the cup outcome and the
verdict from the raw inputs (the browser's word is not taken for them), then sends Claude the question and the
*derived* chart only — pillars, palaces, hexagrams, cups, scores and window dates. Birth date, clock time, true-solar
birth time, birthplace and the location pin are never in the prompt (a regression test checks this), and nothing —
question, chart or output — is logged. Default model `claude-opus-5-5` at high effort (override with
`SHUNSHI_INTERPRET_MODEL`), with Anthropic's server-side refusal fallback on and a prompt-cached system prompt.

Who pays — the panel offers two buttons:

| Access | How | Limits |
|---|---|---|
| **Use my own API key** | The visitor pastes an Anthropic key. Kept in the browser (tab session, or "remember on this device"); sent as `x-shunshi-anthropic-key` with each request, used for that one call and discarded — never logged or stored | 30/hour per client (`SHUNSHI_OWN_KEY_HOURLY_LIMIT`) |
| **Own model (OpenAI protocol / custom)** | Same button, *OpenAI-compatible / custom LLM*: presets for OpenAI, Azure OpenAI, DeepSeek, Qwen (DashScope), Kimi, GLM, Gemini's OpenAI endpoint, xAI, Mistral, Groq, OpenRouter, Together, or any custom HTTPS base URL. Choose the protocol (**Chat Completions** `/chat/completions` or **Responses** `/responses`), the auth header (`Authorization: Bearer`, Azure `api-key`, or none) and the model / deployment name. The server forwards to that endpoint only after an SSRF guard: HTTPS only, no URL credentials, no redirects, and every resolved address checked at connect time against private, loopback, link-local, CGNAT and metadata ranges (`SHUNSHI_LLM_ALLOW_PRIVATE=1` lifts it for local development only) | same as own key |
| **Subscribe · use our key** | "Subscribe" opens `SHUNSHI_SUBSCRIBE_URL` (e.g. a Stripe Payment Link). You then issue a pass code: `SHUNSHI_PASS_SECRET=… npm run pass:mint -- --days 30 --note order-123`. The subscriber pastes it; it unlocks `ANTHROPIC_API_KEY`. Passes are HMAC-signed with an expiry; revoke by id with `SHUNSHI_PASS_REVOKED` | 20/day per pass (`SHUNSHI_PASS_DAILY_LIMIT`) |
| Free (optional) | `SHUNSHI_INTERPRET_FREE_PER_HOUR` > 0 lets anyone use the deployment key | per client per hour; default 0 = off |

Without a key or a valid pass the endpoint answers 402. Limits are best-effort and per instance. The subscription
button appears only when both `ANTHROPIC_API_KEY` and `SHUNSHI_PASS_SECRET` are set.

**Location pin.** Optional in step 一: the phone's GPS longitude converts the *asking* moment to local true solar
time, so the 当下卦's 时辰 is read the same way as the birth moment (e.g. 13:30 by the clock in KL is ≈ 12:32 true
solar — 午时, not 未时). Shows an OpenStreetMap pin. Only the longitude is sent to the server.

**`/luopan`** — the compass on its own for on-site use: live heading, 二十四山 and 后天八卦 rings, location pin,
and (with a birth year) the 命卦 overlay and 宅命相配 of a recorded facing. Sensors and location need HTTPS.

**时势 (timing) score** = 0.4 × 当下卦 体用 (用生体 +2 … 用克体 −2) + 0.4 × 紫微 流年/流月/流日/流时 四化 into the
question's palaces (2·tanh(score/6)) + 0.2 × 日主喜忌 vs the moment's 用卦 element (±2). ≥ +0.75 favourable,
≤ −0.75 unfavourable. Weights are fixed and every component is listed on the result.

Coins and moon blocks use the browser's cryptographic RNG (`crypto.getRandomValues`); a regression test checks
圣杯 ≈ ½, 笑杯 ≈ 阴杯 ≈ ¼. The app path is pure TypeScript (`POST /api/divination`) — no Python required, so it
deploys to any Node host.

Verified against classical references in the test suite: the 《梅花易数》 观梅占 example (辰年十二月十七日申时 →
泽火革 初爻动 → 泽山咸, 用克体), 64-hexagram parity with the Python engine, and 八宅 relation symmetry.

Other pages: `/luopan` (罗盘) · `/ziwei` (full chart, readings, decision timing) · `/heming` (合盘) · `/bazi` (Bazi report) ·
`/library` (古籍) · `/celestial`.

In the English interface, 格局 tags show the pinyin name and a one-line meaning (杀破狼 → *Sha Po Lang · bold
change-maker, volatile path*); hover a tag for the Chinese. Release notes: [CHANGELOG.md](CHANGELOG.md) · [Releases](https://github.com/0x-wzw/Shunshi/releases).

### Deploy on Vercel

1. In Vercel: **Add New → Project → Import** `0x-wzw/Shunshi` (framework auto-detects Next.js; `vercel.json`
   pins functions to Singapore, `sin1`). Every push to `main` then deploys to production; PRs get previews.
2. **Settings → Environment Variables** (Production): `SHUNSHI_VISITOR_SECRET` (`openssl rand -hex 32`) and, for the
   inquiry log, `SHUNSHI_SHEETS_ID`, `SHUNSHI_SHEETS_CLIENT_EMAIL`, `SHUNSHI_SHEETS_PRIVATE_KEY` (see `.env.example`).
   For 七 综合解读 subscriptions, add `ANTHROPIC_API_KEY`, `SHUNSHI_PASS_SECRET` (`openssl rand -hex 32`) and
   `SHUNSHI_SUBSCRIBE_URL`. Without them visitors can still use their own Anthropic key.
   Vercel sets `X-Forwarded-For`, so the per-IP reset works without extra config.
3. On Vercel the main app (`/`, `/luopan`, `/ziwei` charts, `/heming`, `/bazi`) is pure TypeScript and runs as is.
   `/api/shunshi` (legacy) needs Python 3 and is unavailable there; use the Dockerfile for a host that has it.
   Zi Wei text readings work without `data/readings`: the first request for a birth year downloads that year
   (~2 MB, SHA-256 verified) and indexes it into `/tmp` (~9 s once per instance; later lookups ~0.1 s).

---

## Timing × Action — 奇门 · 六爻 · 顺势

Two more ways to read the same decision, each answering a different question.

| Layer | Answers | What it reads |
|---|---|---|
| **时势** (existing) | Is this the moment? | 八字 × 紫微 × 当下卦 → timing score |
| **奇门遁甲** | Where, and when? | 时家奇门 九宫 — 门, 星, 神, 干, 值符值使, 空亡, 驿马 |
| **六爻** | Do conditions support acting? | 纳甲卦盘 — 动爻, 六亲, 世应, 旬空, 月日旺衰 |
| **打圣杯** | Is this action itself sound? | three moon-block throws |

奇门 gives a **direction and window**. 六爻 gives an **act / hold tendency** with its evidence.
Both are computed from frozen inputs — no AI re-casting, no hidden weights — and they explain the
six-cell 顺势 verdict without overriding it. Charts are facts; readings are conditional trends.

`POST /api/timing-action` exposes the composed interface. The engines live in `lib/qimen`, `lib/liuyao`
and `lib/interface` — pure TypeScript, browser-safe.

---

## What is Shunshi?

**Shunshi** (顺势) means "follow the momentum" — a Chinese principle of aligning action with the flow of time rather than forcing against it. This platform bridges classical temporal wisdom with modern decision science:

- **Celestial Computations**: Authentic Four Pillars (四柱八字) calculation with 节气 solar term precision
- **Shunshi Decision Flow**: Four-stage closed loop — calibrate → simulate → tune → verify
- **I Ching Integration**: 64 hexagrams with trigram-level computation, 错卦/互卦/变卦 derivations, 京房八宫卦 palace system, Leibniz binary mapping
- **Fengshui**: Ba Zhai (八宅) Kua number and directional analysis with 立春 boundary handling
- **Zi Wei Dou Shu (紫微斗数)**: Full 12-palace chart, 四化 (natal / 大限 / 流年), 1,100+ lines of 格局 rules — engine ingested from [ziwei-doushu](https://github.com/Renhuai123/ziwei-doushu) (MIT)
- **True Solar Time (真太阳时)**: One shared time layer for Bazi and Zi Wei — longitude + equation of time + historical clock offsets (Malaysia UTC+07:30 before 1982, China DST 1986–91)
- **Reflection Engine**: Not AI directives — structured mirrors for self-navigation

---

## Core Capabilities

### 1. Authentic Bazi Calculation

Implements the complete classical system:

| Pillar | Methodology |
|--------|-------------|
| **Year (年柱)** | 立春 boundary adjustment — year changes at solar term |
| **Month (月柱)** | 五虎遁 (Five Tigers) — 24 solar term-based authentic stem sequences |
| **Day (日柱)** | Sexagenary Cycle (六十甲子) — Fliegel & Van Flandern JDN mathematics |
| **Hour (时柱)** | 五鼠遁 (Five Rats) — 2-hour periods, stem derived from Day Master |

**Hidden Stems (藏干)**: Each branch contains primary, secondary, and tertiary hidden influences.

**Na Yin (纳音)**: Complete 30 sound-element mappings across the 60-pair sexagenary cycle.

**Da Yun (大运)**: Luck pillar calculation with forward/backward determination by gender and year stem polarity.

### 2. Shunshi Four-Stage Decision Flow

| Stage | Chinese | Mechanism |
|-------|---------|-----------|
| **1. Personal Calibration** | 个人校准 | Full Bazi with real element counts from all 4 pillars + ten-god analysis via production/control cycle logic |
| **2. Situational Simulation** | 情景模拟 | Traditional three-coin hexagram toss — 本卦 + 变卦 with correct trigram-composed binary lookup |
| **3. Environment Tuning** | 环境调优 | Kua number (八宅派) with 立春-aware date handling + directional analysis |
| **4. Intuition Verification** | 直觉确认 | Simulated 圣杯 (shengbei) three-cup confirmation ritual |

### 3. I Ching / Zhouyi (周易六十四卦)

Complete hexagram computation engine:

- **64 hexagrams** in King Wen order with Chinese names, English names, binary representation, and Unicode trigram symbols (☰☷☵☲☳☴☶☱)
- **卦辞 (Judgments)**: Classical gua-ci text for all 64 hexagrams
- **Trigram Mathematics**: 8 trigrams with element, polarity, family role, and directional mappings
- **错卦 (Opposite)**: Invert all 6 lines — complementary hexagram
- **互卦 (Nuclear)**: Extract middle 4 lines — the hidden inner hexagram
- **变卦 (Changed)**: Flip specific moving lines — the transformed outcome
- **京房八宫卦**: 8 palaces × 8 hexagrams arranged in the canonical 本宫→一世…归魂 sequence
- **Leibniz Binary**: Western binary mapping (Qian=63, Kun=0)
- **Day Pillar → Hexagram**: 4 methods — composite (stem→upper, branch→lower), stem-only, branch-only, 纳甲法

### 4. Mental Models Framework

Cognitive tools derived from Five Element philosophy:

| Element | Mental Models |
|---------|---------------|
| **Wood (木)** | Growth Mindset, Root Before Branch, Flexible Persistence |
| **Fire (火)** | Controlled Burn, Illumination Strategy, Transformational Catalyst |
| **Earth (土)** | Container Principle, Seasonal Timing, Nourishing Support |
| **Metal (金)** | Precise Division, Structural Integrity, Refinement Process |
| **Water (水)** | Adaptive Flow, Penetrating Insight, Depth Accumulation |

**Decision Frameworks**:
- Five Element Matrix for multi-factor decisions
- Seasonal Timing (Spring→Start, Summer→Expand, Autumn→Harvest, Winter→Store)
- Ten God Interactions (印 Resource, 食伤 Expression, 财 Wealth, 官 Officer, 比劫 Companion)
- Branch Interactions (冲 Clash, 合 Combine, 害 Harm, 刑 Punish)
- Cognitive Bias Detection via Element Imbalance

### 5. Zi Wei Dou Shu + True Solar Time

**Why it matters for Malaysian births.** Malaysia runs UTC+8 but Kuala Lumpur sits at 101.7°E — the
clock is ~73 min ahead of mean solar time. A 12:00 KL birth in 1990 is **巳时** (≈10:50 true solar),
not 午时. Before 1 Jan 1982 Peninsular Malaysia and Singapore ran UTC+07:30, so the same clock
reading in 1975 is ≈11:20 — still 午时. Shunshi resolves the clock offset *for the birth date* from
the IANA tz database, then applies longitude and the equation of time once, upstream of both engines.

| Layer | Module |
|---|---|
| Clock + place → true solar time | `lib/time/birth-moment.ts` |
| Birthplaces (MY / SG / SEA / HK / TW + 485 mainland cities) | `lib/geo/cities.ts` |
| Zi Wei chart (vendored upstream, byte-identical) | `lib/ziwei/algorithm.ts` et al. — see `lib/ziwei/UPSTREAM.md` |
| Chart → decision-flow calibration | `lib/ziwei/calibration.ts` |

**Calibration output** (`紫微校准` in `/api/shunshi`): 命宫/身宫 stars, 五行局, 命主/身主, detected 格局,
current 大限 and 流年 with every 化禄/权/科/忌 mapped to the natal palace it lands in *and that palace's
decision domain* (官禄 → career/operating business, 财帛 → cash flow, 仆役 → network/staff/clients…).

**Three-engine Bazi verification** (`八字交叉验证`): every request computes the Four Pillars three ways —
Shunshi's Python engine (Meeus solar longitude, hour precision), lunar-javascript EightChar at the
true-solar minute, and the Zi Wei calendar layer (时辰 midpoint). The minute-precise result is
authoritative; disagreements are reported with the reason. Across 790 sampled births 1950–2029 the
Python engine agrees 100% with the reference; the Zi Wei layer misses only inside a 节 时辰.

### 6. Knowledge Layer (from ziwei-doushu)

| Capability | What it adds to a decision | Endpoint |
|---|---|---|
| **Decision-moment timing** | 大限 → 流年 → 流月 → 流日 → 流时 for the chosen date (`targetDate`), each 四化 mapped to a palace and decision domain; 流年 switches at 正月初一, not 1 Jan | `/api/shunshi`, `/api/ziwei` |
| **择日 — candidate dates** | Ranks up to 31 dates for a question; every scoring factor listed (禄/权/科 into the decision's palaces add, 忌 subtracts; 年3 · 月2 · 日1 · 时0.5) | `POST /api/ziwei/timing` |
| **〈定杂局〉 windows** | 《全书》 decade/year patterns active at the target age and the next three ahead (upstream ships the rules unwired) | in `紫微校准.timing.dingZa` |
| **《全书》 strict 格局** | 41 natal patterns judged to the original text, with source line numbers | in `紫微校准.natal.patterns` |
| **Interpretation readings** | 13 topics × 674,976 charts (≈30k chars/chart). `readings: "auto"` routes the question to the relevant topics | `POST /api/ziwei/reading`; `紫微解读` in `/api/shunshi` |
| **合盘** | Business (co-founder, JV, board) or marriage compatibility of two charts, five-step classical method, all factors shown. Each partner's birthplace is picked by searching a city name (English or Chinese) | `POST /api/heming`, `/heming` |
| **倪师卦解 / 风水** | Ni Haixia's notes on 本卦 and 变卦 (stage 2) and the Ba Zhai 三吉 directions (stage 3) | `倪师知识` in `/api/shunshi` |
| **《天纪》 citations** | 1,848 timestamped quotes linked to the second in the lecture video. **CC BY-NC-SA, off by default** | `/api/knowledge/tianji` |
| **古籍** | 《全书》《全集》《骨髓赋》 core selections (public domain), full-text search | `/library` |

**Readings data is fetched on demand**, not committed (56.6 GB raw upstream):

```bash
npm run readings:fetch -- --years 1975-1995   # ~2 MB download, ~7 MB indexed per year; SHA-256 verified
npm run readings:fetch -- --all               # 1950–2026, ~161 MB download, ~520 MB indexed
```

Each year is re-chunked into monthly zstd files, so a lookup decompresses ~60 MB (~0.5 s) once and
caches the result. A year missing from `data/readings` (or `SHUNSHI_READINGS_DIR`) is fetched and indexed on
first request into `SHUNSHI_READINGS_CACHE_DIR` (default `<tmpdir>/shunshi-readings`); set
`SHUNSHI_READINGS_FETCH=0` to turn that off and answer with the `readings:fetch` hint instead. Every response checks that the dataset's 命宫 star matches this engine's chart
and warns on drift.

**Licensing — read before a commercial deployment.** Engine, Ni hexagram/feng shui notes and the
合盘 knowledge are MIT; classics are public domain; the readings dataset is CC BY 4.0 (attribution
is attached to every response). The 《天纪》 quote corpus, and the 《天纪》 quotations embedded in the
readings text, are **CC BY-NC-SA 4.0 (non-commercial)**. The corpus endpoint stays off unless
`SHUNSHI_ENABLE_NC_CONTENT=1`. See `THIRD_PARTY_NOTICES.md`.

### 7. Daily Unified Report (Cron)

A daily cron script `kairos_daily_report.py` generates three integrated sections:

1. **Shunshi 四步决断** — Full four-stage decision flow for the day
2. **十二时辰卦象对参** — Each shichen mapped to its hexagram with:
   - Hour-stem element → Day Master interaction (比和/生我/我生/克我/我克)
   - Classical gua-ci + 象意 text for all 64 hexagrams
   - Element relationship advice per period
   - Meridian/养生 (traditional body clock) guidance per shichen
3. **全日总评** — Peak energy windows and periods requiring caution

Outputs Markdown for Telegram delivery with optional Notion upload.

---

## Architecture

```
Shunshi/
├── app/                           # Next.js 15 App Router
│   ├── api/
│   │   ├── bazi/route.ts          # POST — Bazi calculation
│   │   ├── shunshi/route.ts       # POST/GET — Four-stage decision flow
│   │   ├── hexagrams/[number]/    # GET/POST/PATCH — Hexagram CRUD
│   │   ├── astronomy/route.ts     # GET — Astronomical data
│   │   ├── celestial/route.ts     # GET — Celestial computations
│   │   ├── chat/route.ts          # POST — AI chat interface
│   │   ├── ephemeris/[planet]/    # GET — Planetary ephemeris
│   │   └── mental-models/route.ts # GET — Framework queries
│   ├── dashboard/                 # Main decision interface
│   └── report/                    # Bazi report page
├── lib/
│   ├── bazi/                      # TypeScript Bazi calculation
│   ├── celestial/                 # Hexagrams, ephemeris, time
│   ├── cycles/                    # Da Yun (大运) calculation
│   ├── interpretation/            # Report generation
│   └── mental_models/             # Cognitive frameworks
├── engine/                        # Python Computation Backend (canonical)
│   ├── celestial_computations/
│   │   ├── aether.py              # Stems (天干), Branches (地支), Phases (五行), Na Yin
│   │   ├── logos.py               # BaziCalculator, SolarTermCalculator, PlanetaryEphemeris
│   │   ├── harmon.py              # BaziAnalyzer — Ten Gods, element balance
│   │   ├── hexagram_calculator.py # 64 hexagrams + trigram math + palaces
│   │   ├── fengshui.py            # Kua number (八宅派) + directional analysis
│   │   ├── shunshi.py             # ShunShiEngine — four-stage decision flow
│   │   └── praxis.py              # CelestialAgent — unified API + CLI
│   ├── skills/                    # Hermes agent skill documents
│   └── pyproject.toml
├── scripts/
│   ├── kairos_daily_report.py     # Unified daily report (cron)
│   └── bazi_*.py                  # Bazi calculation utilities
└── public/
```

### Python Engine (Canonical Backend)

The `engine/` directory is the production-grade Python computation backend — the **canonical reference implementation** that the TypeScript frontend calls for all metaphysical calculations:

| Module | Purpose |
|--------|---------|
| `aether.py` | Cosmological constants — Stems (天干), Branches (地支), Five Phases (五行), Hidden Stems, Na Yin (纳音), Clashes (冲), Combinations (合) |
| `logos.py` | Algorithmic engine — JDN day pillar via Fliegel & Van Flandern, 五虎遁/五鼠遁, 24 solar terms, Skyfield planetary ephemeris |
| `harmon.py` | Relationship synthesis — Ten Gods (十神) with production/control cycle logic, real element counting from all 4 pillars |
| `hexagram_calculator.py` | 64 hexagrams, 错卦/互卦/变卦, 京房八宫卦, Leibniz binary, day pillar→hexagram via 4 methods |
| `fengshui.py` | Kua number calculation with 立春-aware Chinese year detection, 八宅 directional analysis |
| `shunshi.py` | Four-stage decision engine wrapping all subsystems — coin-toss hexagram + 圣杯 verification |
| `praxis.py` | CLI (`python -m celestial_computations shunshi`), CelestialAgent API, result formatting |

---

## Technology Stack

| Layer | Technology |
|-------|------------|
| **Frontend** | Next.js 15 (React 19, App Router) |
| **Languages** | TypeScript 5.7 + Python 3.10+ |
| **Styling** | Tailwind CSS + Custom Design System |
| **Calendar** | `lunar-javascript` + JDN (Julian Day Number) mathematics |
| **Ephemeris** | Skyfield + NASA JPL DE440 |
| **UI** | shadcn/ui pattern, Lucide React icons |

---

## Installation

### Frontend (Next.js)

```bash
git clone https://github.com/0x-wzw/Shunshi.git
cd Shunshi
npm install
npm run dev
# → http://localhost:3000
```

### Python Engine

```bash
cd engine
pip install -e .
# Verify:
PYTHONPATH=. python3 -m celestial_computations bazi 2000 1 1 12
```

---

## API Usage

### Bazi Calculation

```python
from celestial_computations.logos import BaziCalculator

calc = BaziCalculator()
chart = calc.calculate(year=2000, month=1, day=1, hour=12)
# Returns FourPillars — year/month/day/hour pillars + day master
# Correctly handles 立春 (Feb 4/5 boundary) and 小寒 (Jan 6 boundary)
```

### Shunshi Decision Flow

```python
from datetime import datetime
from celestial_computations.shunshi import ShunShiEngine

engine = ShunShiEngine(datetime(1990, 5, 20, 10), gender='male')
result = engine.full_decision("Should I change jobs?")
# Returns:
#   个人校准 — Bazi + element balance + day master assessment
#   情景模拟 — coin-toss 本卦/变卦/变爻 with interpretation prompt
#   环境调优 — Kua number + best direction
#   直觉确认 — shengbei cups + pass/fail
#   综合决断 — one-line synthesis
```

### Hexagram Mathematics

```python
from celestial_computations.hexagram_calculator import HexagramCalculator

hcalc = HexagramCalculator()

# Lookup
hcalc.by_number(1)                           # 乾为天 (The Creative)
hcalc.by_binary("111111")                    # Same as above

# Relationships
hcalc.opposite(1)                             # 坤为地 (错卦 — invert all lines)
hcalc.nuclear(1)                              # 互卦 (middle 4 lines)
hcalc.changed(1, moving_lines=[2, 5])        # 变卦 (flip lines 2 and 5)

# Day pillar → hexagram
hcalc.day_pillar_to_hexagram("甲", "子", method="composite")

# Leibniz
hcalc.leibniz_number(1)                       # → 63 (binary 111111)
hcalc.from_leibniz(42)                        # → hexagram with binary 101010
```

### REST API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/bazi` | Calculate Four Pillars from birth data |
| `POST` | `/api/shunshi` | Four-stage decision flow + 紫微校准 + 时间校准 + 八字交叉验证 |
| `POST` | `/api/ziwei` | Full Zi Wei chart, 格局, calibration, time audit trail |
| `GET` | `/api/birthplaces?q=` | Birthplace search by English or Chinese name, or exact id (longitude + IANA zone) |
| `POST` | `/api/divination` | 八卦占卜 reading: 八字, 紫微, 命卦, 本命卦, 当下卦, 时势 score + components, 30-day windows |
| `GET` / `POST` | `/api/divination/interpret` | 七 综合解读: open access paths, and pass validity with `x-shunshi-pass` (`GET`); streamed integrated recommendation from the birth fields + `castValues`, `throws`, `factors`, `locale`, paid by `x-shunshi-anthropic-key` or `x-shunshi-pass` (`POST`) |
| `POST` | `/api/ziwei/reading` | Dataset readings for a chart (topics or `"auto"`) |
| `POST` | `/api/ziwei/timing` | Rank candidate decision dates (择日) |
| `POST` | `/api/heming` | Two-chart compatibility, `mode: business \| marriage` |
| `GET` | `/api/knowledge/tianji?q=` | 《天纪》 quote search (NC-gated) |
| `GET` | `/api/shunshi?action=hexagram` | Coin-toss hexagram reading |
| `GET` | `/api/hexagrams/:number` | Hexagram with opposite + nuclear |
| `POST` | `/api/hexagrams/transform` | Changed hexagram from moving lines |
| `PATCH` | `/api/hexagrams/temporal` | Temporal hexagram by date/hour |
| `GET` | `/api/ephemeris/:planet` | Planetary ephemeris data |
| `GET` | `/api/astronomy` | Astronomical computations |
| `GET` | `/api/celestial` | Celestial computation queries |
| `GET` | `/api/mental-models` | Five-element mental model frameworks |
| `POST` | `/api/chat` | AI chat with metaphysics context |

### Combined decision flow

```bash
curl -X POST localhost:3000/api/shunshi -H 'content-type: application/json' -d '{
  "year": 1975, "month": 5, "day": 20, "clockHour": 12, "clockMinute": 0,
  "gender": "male", "birthplace": "my-kuala-lumpur",
  "question": "Should I take the subsidiary MD role?"
}'
# → 个人校准 · 情景模拟 · 环境调优 · 直觉确认 · 综合决断   (Python engine, unchanged)
#   时间校准      clock UTC+07:30 (tz database) → true solar 11:20, 午时
#   紫微校准      natal + 大限 + 流年 四化 → palace → decision domain
#   八字交叉验证  three engines, authoritative pillars, mismatch reason
```

Legacy fields (`birthYear`/`birthMonth`/`birthDay`/`birthHour`) are still accepted. Optional:
`longitude`, `timeZone`, `utcOffsetMinutes` (manual override), `lateZishi`, `leapMonth`, `includeZiwei`,
`targetDate` (`"YYYY-MM-DD[THH]"`), `readings` (`"auto"` or topic list).
UI: `/ziwei`, `/heming`, `/library`.

### Tests

```bash
npm run typecheck:engine   # Zi Wei, Bazi, time layer, API routes, tests
npm test                   # 26 regression suites in parallel (needs python3 on PATH; Node ≥ 22.15)
```

Suites: 14 upstream Zi Wei regressions (pan integrity, 立春 boundary, leap-month policy, DST, the
four 《全书》 格表…), plus Shunshi's `birth-moment`, `engine-crosscheck`, `ziwei-calibration`,
`decision-timing`, `iching-core` (观梅占 example, Python parity), `divination` (圣杯 fairness, 八宅 symmetry, 立春), `five-factors` (罗盘 geometry, 坐向, 宅命相配, location-pin true solar time), `readings` (hermetic fixture, no download), `ni-knowledge` (64 hexagrams
cross-checked against the Python engine; NC gating), `heming`, `iztro-time-index-boundary` (adapted)
and `shunshi-input-security` (live command-injection attempts against the Python bridge).

### CLI

```bash
cd engine

# Bazi chart
PYTHONPATH=. python3 -m celestial_computations bazi 2000 1 1 12

# Shunshi full decision
PYTHONPATH=. python3 -m celestial_computations shunshi 1990 5 20 10 male "Should I move?"

# Hexagram lookup
PYTHONPATH=. python3 -m celestial_computations hexagram 1
```

---

## Philosophy

> *"This tool is designed for Reflection and Intelligence Support only. It does not provide definitive predictions or directive advice. Users are encouraged to use these insights as mirrors for self-reference in their daily choice architecture."*

**Shunshi ≠ Fortune Telling**

The goal is **temporal calibration** — understanding when conditions favor:
- **Initiating** (Wood/Spring energy)
- **Expanding** (Fire/Summer energy)
- **Consolidating** (Metal/Autumn energy)
- **Resting/Planning** (Water/Winter energy)

---

## License

MIT © 2025–2026 0x-wzw

Zi Wei engine and classical texts derived from [Renhuai123/ziwei-doushu](https://github.com/Renhuai123/ziwei-doushu)
(MIT; classics public domain) — see `THIRD_PARTY_NOTICES.md`. The upstream Ni Haixia quote corpus
(CC BY-NC-SA) was deliberately not ingested.

*Shunshi (顺势) · Authentic 八字 Calculation · 64 Hexagrams · Temporal Calibration*
