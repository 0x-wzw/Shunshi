# Third-party notices

## ziwei-doushu — Zi Wei Dou Shu charting engine

Portions of `lib/ziwei/`, `lib/classics/` and `scripts/regression/` are derived from
https://github.com/Renhuai123/ziwei-doushu (commit `a600484`). See `lib/ziwei/UPSTREAM.md`.

```
MIT License

Copyright (c) 2026 紫微研究

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

The classical texts in `lib/classics/data/` (《紫微斗数全书》《紫微斗数全集》《骨髓赋》) are
in the public domain.

The 奇门 and 六爻 engines in `lib/qimen` and `lib/liuyao` implement public classical methods.
Method references: 《奇门遁甲统宗》卷一 (值符值使次序, 伏吟反吟, 五不遇时) and 《增删卜易》
(六合/六冲 语境, 世应, 动变回头生克). Both are public-domain texts. The 二十四节气 reference is
香港天文台's published solar-term table, used only to cross-check the clock layer. Method descriptions
on openfate.ai were consulted for scope and boundary wording; no code was copied from that service.

### Interpretation dataset v4.0 — CC BY 4.0 (fetched at runtime, not committed)

`npm run readings:fetch` downloads https://github.com/Renhuai123/ziwei-doushu/releases/tag/v4.0-13d
("紫微斗数开源解读数据集 v4.0", CC BY 4.0, https://creativecommons.org/licenses/by/4.0/). Every API
response that includes its text carries this attribution. **《天纪》 quotations embedded in the
readings are CC BY-NC-SA 4.0 and are not cleared for commercial use.**

### 《天纪 · 紫微斗数》 quotation corpus — CC BY-NC-SA 4.0

`knowledge/tianji-ziwei/` (1,848 quotes, from ziwei-doushu `docs/tianji-ziwei/`, itself from
nihai-tianji-corpus) keeps its own `LICENSE.md`. Copyright in the original lectures remains with
倪海厦 and his successors. **Non-commercial only:** Shunshi serves it solely when
`SHUNSHI_ENABLE_NC_CONTENT=1`, and it is off by default.

## Runtime dependencies

`iztro` (MIT) and `lunar-javascript` (MIT) — Zi Wei star placement and Chinese calendar.
