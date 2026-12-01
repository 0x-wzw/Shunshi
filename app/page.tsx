"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { castFromValues, hexagramByNumber, tiYong, TRIGRAMS, type Cast, type Hexagram, type LineValue } from "@/lib/iching";
import type { ShengbeiResult } from "@/lib/divination/shengbei";
import { verdict, VERDICT_GRID, type TimingBand } from "@/lib/divination/verdict";
import type { DivinationReading } from "@/lib/divination/reading";
import type { Birthplace } from "@/lib/geo/cities";
import { Grid64, HexLines, GOLD, NAVY } from "@/components/shunshi/Hexagram";
import { CoinToss, CupRitual } from "@/components/shunshi/Ritual";
import { FiveFactors } from "@/components/shunshi/FiveFactors";
import { LocationPin, type Pin } from "@/components/shunshi/Luopan";
import { useLocale } from "@/components/LocaleProvider";

const EL_COLOR: Record<string, string> = { 木: "bg-emerald-600", 火: "bg-rose-600", 土: "bg-amber-600", 金: "bg-slate-400", 水: "bg-sky-600" };
const EL_TEXT: Record<string, string> = { 木: "text-emerald-700", 火: "text-rose-700", 土: "text-amber-700", 金: "text-slate-600", 水: "text-sky-700" };
const STEM_EL: Record<string, string> = { 甲: "木", 乙: "木", 丙: "火", 丁: "火", 戊: "土", 己: "土", 庚: "金", 辛: "金", 壬: "水", 癸: "水" };
const BRANCH_EL: Record<string, string> = { 子: "水", 丑: "土", 寅: "木", 卯: "木", 辰: "土", 巳: "火", 午: "火", 未: "土", 申: "金", 酉: "金", 戌: "土", 亥: "水" };
const BAND_LABEL: Record<TimingBand, string> = { favourable: "天时有利", neutral: "时势平平", unfavourable: "天时未至" };
const STEPS = ["问", "命", "卦", "杯", "断", "因"];
const VERDICT_EN: Record<string, string> = {
  act: 'Act now', steady: 'Proceed in steps', wait: 'Right move, wrong time',
  reframe: 'Reframe the question', hold: 'Hold and observe', alternative: 'Good timing, different action',
};
const STEP_EN: Record<string, string> = {
  "问": "Ask", "命": "Chart", "卦": "Hexagram", "杯": "Moon blocks", "断": "Verdict", "因": "Factors",
};

function localNow() {
    const d = new Date();
    const p = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:00`;
}

export default function ShunshiApp() {
    const { locale, t } = useLocale();
    const tr = (zh: string, en: string) => t({ "zh-Hans": zh, "zh-Hant": zh, en });
    const isEn = locale === "en";
    const [form, setForm] = useState({
        question: "", date: "1985-03-12", time: "09:15", gender: "male", birthplace: "my-kuala-lumpur", when: "",
    });
    const [places, setPlaces] = useState<Birthplace[]>([]);
    const [q, setQ] = useState("");
    const [reading, setReading] = useState<DivinationReading | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [cast, setCast] = useState<Cast | null>(null);
    const [cups, setCups] = useState<ShengbeiResult | null>(null);
    const [selected, setSelected] = useState<number | undefined>();
    const [pin, setPin] = useState<Pin | null>(null);
    const [round, setRound] = useState(0);
    const chartsRef = useRef<HTMLDivElement>(null);
    const verdictRef = useRef<HTMLDivElement>(null);

    useEffect(() => { setForm((f) => (f.when ? f : { ...f, when: localNow() })); }, []);
    useEffect(() => {
        const t = setTimeout(() => {
            fetch(`/api/birthplaces?q=${encodeURIComponent(q)}`).then((r) => r.json()).then((j) => setPlaces(j.data ?? [])).catch(() => setPlaces([]));
        }, 150);
        return () => clearTimeout(t);
    }, [q]);

    async function read(e: React.FormEvent) {
        e.preventDefault();
        setLoading(true); setError(null); setCast(null); setCups(null); setRound((r) => r + 1);
        const [year, month, day] = form.date.split("-").map(Number);
        const [clockHour, clockMinute] = form.time.split(":").map(Number);
        const targetDate = form.when ? form.when.slice(0, 16) : undefined;
        const ask = pin
            ? { askLongitude: Number(pin.longitude.toFixed(4)), askUtcOffsetMinutes: -new Date(form.when || Date.now()).getTimezoneOffset() }
            : {};
        try {
            const r = await fetch("/api/divination", {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ year, month, day, clockHour, clockMinute, gender: form.gender, birthplace: form.birthplace || undefined, question: form.question, targetDate, ...ask }),
            });
            const j = await r.json();
            if (!j.success) throw new Error(j.error);
            setReading(j.data);
            setSelected(j.data.moment.cast.primary.number);
            setTimeout(() => chartsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
        } catch (err) {
            setError(err instanceof Error ? err.message : String(err)); setReading(null);
        } finally {
            setLoading(false);
        }
    }

    function onCast(values: LineValue[]) {
        const c = castFromValues(values);
        setCast(c);
        setSelected(c.primary.number);
    }
    function onCups(r: ShengbeiResult) {
        setCups(r);
        setTimeout(() => verdictRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    }

    const final = reading && cups?.outcome ? verdict(cups.outcome, reading.timing.score) : null;
    const step = !reading ? 0 : !cast ? 2 : !cups ? 3 : 5;
    const marks = {
        natal: reading?.natal.cast.primary.number,
        moment: reading?.moment.cast.primary.number,
        primary: cast?.primary.number,
        changed: cast?.changed?.number,
    };
    const detail = useMemo(() => (selected ? hexagramByNumber(selected) : null), [selected]);
    const input = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#111827] focus:border-[#C8A75B] focus:outline-none";

    return (
        <main className="pb-16">
            {/* ── Hero ── */}
            <header className="bg-[#0B1B33] px-4 pb-10 pt-8 text-white">
                <div className="mx-auto max-w-6xl">
                    <p className="text-xs uppercase tracking-[0.3em] text-[#C8A75B]">Shunshi · Follow the momentum</p>
                    <h1 className="mt-2 font-serif-cn text-4xl font-bold sm:text-5xl">{isEn ? "Shunshi · Divination" : "顺势 · 八卦占卜"}</h1>
                    <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-300">
                        {isEn
                            ? "Bazi fixes the constitution, Zi Wei reads the current, the 64 hexagrams show the moment, and the moon blocks ask about the action — putting action and timing on one table."
                            : "以时辰八字定命，以紫微斗数看运，以周易六十四卦观当下之势，再以打圣杯问所行之事 —— 把「行动」与「时机」放在同一张表上看。"}
                    </p>
                    <ol className="mt-6 flex gap-2">
                        {STEPS.map((s, i) => (
                            <li key={s} title={STEP_EN[s]} className={`flex h-9 w-9 items-center justify-center rounded-full border font-serif-cn text-sm ${i <= step ? "border-[#C8A75B] bg-[#C8A75B] text-[#0B1B33]" : "border-slate-600 text-slate-500"}`}>{isEn ? STEP_EN[s] ?? s : s}</li>
                        ))}
                    </ol>
                </div>
            </header>

            <div className="mx-auto max-w-6xl space-y-8 px-4">
                {/* ── 一 问 ── */}
                <form onSubmit={read} className="-mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <SectionTitle n="一" zh="问 · 生辰与所问" en="Your birth moment and your question" />
                    <label className="block text-xs font-semibold text-slate-600">所问之事 · The action you are weighing
                        <textarea required maxLength={500} rows={2} className={`${input} mt-1`} value={form.question}
                            placeholder="例：我是否应在本季度接任上市子公司的董事经理？ / Should I accept the subsidiary MD role this quarter?"
                            onChange={(e) => setForm({ ...form, question: e.target.value })} />
                    </label>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
                        <label className="text-xs font-semibold text-slate-600">出生日期<input type="date" required className={input} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></label>
                        <label className="text-xs font-semibold text-slate-600">出生时间（钟表）<input type="time" required className={input} value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} /></label>
                        <label className="text-xs font-semibold text-slate-600">性别
                            <select className={input} value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                                <option value="male">男 Male</option><option value="female">女 Female</option>
                            </select>
                        </label>
                        <label className="text-xs font-semibold text-slate-600 lg:col-span-2">出生地（真太阳时）
                            <div className="flex gap-2">
                                <input placeholder="搜索 Search" className={`${input} w-2/5`} value={q} onChange={(e) => setQ(e.target.value)} />
                                <select className={input} value={form.birthplace} onChange={(e) => setForm({ ...form, birthplace: e.target.value })}>
                                    <option value="">— 不校正 —</option>
                                    {form.birthplace && !places.some((p) => p.id === form.birthplace) && <option value={form.birthplace}>{form.birthplace}</option>}
                                    {places.map((p) => <option key={p.id} value={p.id}>{p.nameZh} {p.name}</option>)}
                                </select>
                            </div>
                        </label>
                        <label className="text-xs font-semibold text-slate-600">问事时刻<input type="datetime-local" className={input} value={form.when} onChange={(e) => setForm({ ...form, when: e.target.value })} /></label>
                    </div>
                    <div className="mt-4 rounded-xl border border-dashed border-slate-300 p-3">
                        <p className="mb-2 text-xs font-semibold text-slate-600">问事所在地（可选）· 以此地真太阳时起当下卦</p>
                        <LocationPin pin={pin} onPin={setPin} />
                    </div>
                    <button disabled={loading} className="mt-4 w-full rounded-lg bg-[#0B1B33] py-3 text-sm font-semibold tracking-wide text-[#C8A75B] hover:brightness-125 disabled:opacity-50">
                        {loading ? "推演中…" : "起盘 · Read the moment"}
                    </button>
                    {error && <p className="mt-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
                </form>

                {reading && (
                    <>
                        {/* ── 二 命 ── */}
                        <section ref={chartsRef} className="animate-rise scroll-mt-16">
                            <SectionTitle n="二" zh="命 · 八字 紫微 命卦" en="Your charts" />
                            <p className="mb-3 text-xs text-slate-500">真太阳时 {reading.time.trueSolar}（{reading.time.shichen}）· {reading.time.notes.join(" · ")}</p>
                            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                                <Card title="时辰八字">
                                    <div className="grid grid-cols-4 gap-1 text-center">
                                        {(["年", "月", "日", "时"] as const).map((l, i) => {
                                            const p = reading.bazi.pillars[i];
                                            return (
                                                <div key={l} className={`rounded-lg border py-2 ${i === 2 ? "border-[#C8A75B] bg-amber-50/60" : "border-slate-100"}`}>
                                                    <div className="text-[10px] text-slate-400">{l}柱</div>
                                                    <div className={`font-serif-cn text-2xl font-bold ${EL_TEXT[STEM_EL[p[0]]]}`}>{p[0]}</div>
                                                    <div className={`font-serif-cn text-2xl font-bold ${EL_TEXT[BRANCH_EL[p[1]]]}`}>{p[1]}</div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                    <div className="mt-3 space-y-1">
                                        {Object.entries(reading.bazi.elements).map(([el, n]) => (
                                            <div key={el} className="flex items-center gap-2 text-xs">
                                                <span className="w-4 font-serif-cn">{el}</span>
                                                <div className="h-2 flex-1 rounded-full bg-slate-100"><div className={`h-2 rounded-full ${EL_COLOR[el]}`} style={{ width: `${(n / 8) * 100}%` }} /></div>
                                                <span className="w-3 text-slate-500">{n}</span>
                                            </div>
                                        ))}
                                    </div>
                                    <p className="mt-2 text-xs text-slate-600">日主 <b className="font-serif-cn">{reading.bazi.dayMaster}{reading.bazi.dayMasterElement}</b> {reading.bazi.strength}，{reading.bazi.favours}</p>
                                </Card>
                                <Card title="紫微斗数">
                                    <p className="font-serif-cn text-lg font-bold">{reading.ziwei.mingGong.join(" ") || "命宫空"}</p>
                                    <p className="text-xs text-slate-500">命宫 · {reading.ziwei.wuxingJu} · 命主{reading.ziwei.mingZhu} · 身主{reading.ziwei.shenZhu}</p>
                                    <div className="mt-2 flex flex-wrap gap-1">
                                        {reading.ziwei.patterns.map((p) => <span key={p} className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px]">{p}</span>)}
                                    </div>
                                    <p className="mt-2 text-xs leading-relaxed text-slate-600">{reading.ziwei.emphasis}</p>
                                </Card>
                                <Card title={`八宅命卦 · ${reading.kua.kua} ${reading.kua.trigram}`}>
                                    <p className="text-xs text-slate-500">{reading.kua.group} · 五行{reading.kua.element}</p>
                                    <ul className="mt-2 grid grid-cols-2 gap-1 text-xs">
                                        {reading.kua.directions.map((d) => (
                                            <li key={d.name} title={d.meaning} className={`rounded px-1.5 py-1 ${d.auspicious ? "bg-amber-50 text-[#7A5C14]" : "bg-slate-50 text-slate-400"}`}>
                                                <b className="font-serif-cn">{d.name}</b> {d.direction}
                                            </li>
                                        ))}
                                    </ul>
                                    <p className="mt-2 text-[11px] text-slate-500">生气方 {reading.kua.directions[0].direction}：{reading.kua.directions[0].meaning}</p>
                                </Card>
                                <Card title="本命卦（生辰起卦）">
                                    <HexBlock hex={reading.natal.cast.primary} moving={reading.natal.cast.moving} />
                                    <p className="mt-2 text-xs text-slate-500">梅花易数 · {reading.natal.target.lunar} {reading.natal.target.shichen}</p>
                                </Card>
                            </div>
                        </section>

                        {/* ── 三 卦 ── */}
                        <section className="animate-rise">
                            <SectionTitle n="三" zh="卦 · 六十四卦方阵" en="The 8×8 field of 64 hexagrams" />
                            <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr]">
                                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                                    <Grid64 marks={marks} selected={selected} onPick={(h) => setSelected(h.number)} />
                                    <p className="mt-2 text-[11px] text-slate-400">先天八卦方阵：行为上卦，列为下卦。点任一卦查看卦辞。</p>
                                </div>
                                <div className="space-y-4">
                                    <Card title={`当下卦 · ${reading.moment.target.lunar} ${reading.moment.target.shichen}`}>
                                        <HexBlock hex={reading.moment.cast.primary} moving={reading.moment.cast.moving} />
                                        {reading.moment.tiYong && (
                                            <p className="mt-2 text-xs"><b>{reading.moment.tiYong.relation}</b>（体{reading.moment.tiYong.ti}{TRIGRAMS[reading.moment.tiYong.ti].element} · 用{reading.moment.tiYong.yong}{TRIGRAMS[reading.moment.tiYong.yong].element}）{reading.moment.tiYong.reading}</p>
                                        )}
                                        {reading.moment.cast.changed && <p className="mt-1 text-xs text-slate-500">之卦 → {reading.moment.cast.changed.fullName}</p>}
                                        {reading.ask && <p className="mt-1 text-[11px] text-slate-400">📍 经度 {reading.ask.longitude.toFixed(2)}°：钟表 {reading.ask.clock} → 真太阳时 {reading.ask.trueSolar}（{reading.ask.shichen}，{reading.ask.correctionMinutes > 0 ? "+" : ""}{reading.ask.correctionMinutes} 分）</p>}
                                    </Card>
                                    {detail && selected !== reading.moment.cast.primary.number && (
                                        <Card title={`查看 · 第${detail.number}卦`}><HexBlock hex={detail} /></Card>
                                    )}
                                </div>
                            </div>

                            <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-5">
                                <h3 className="font-serif-cn text-lg font-bold">摇卦 · 三钱起卦</h3>
                                <p className="mb-3 text-xs text-slate-500">心中默念所问之事，自下而上摇六次。背为三、字为二；老阳○、老阴×为动爻。</p>
                                <CoinToss key={round} onComplete={onCast} />
                                {cast && <CastResult cast={cast} />}
                            </div>
                        </section>

                        {/* ── 四 杯 ── */}
                        <section className="animate-rise">
                            <SectionTitle n="四" zh="杯 · 打圣杯问行动" en="Ask about the action itself" />
                            <div className="rounded-2xl border border-slate-200 bg-white p-5">
                                <p className="mb-4 rounded-lg bg-[#0B1B33]/5 p-3 font-serif-cn text-sm text-[#0B1B33]">
                                    默念：「我现在去做 —— {reading.question || "所问之事"} —— 是否可行？」连得三圣杯为允；笑杯为未明；阴杯为否。
                                </p>
                                <CupRitual key={round} onComplete={onCups} />
                                {cups?.meaning && <p className="mt-3 text-sm text-slate-700">{cups.label}：{cups.meaning}</p>}
                            </div>
                        </section>

                        {/* ── 五 断 ── */}
                        {final && cups?.outcome && (
                            <section ref={verdictRef} className="animate-rise scroll-mt-16">
                                <SectionTitle n="五" zh="断 · 行动 × 时机" en="Action × Timing" />
                                <div className="grid gap-5 lg:grid-cols-[1fr_1.1fr]">
                                    <div className="rounded-2xl bg-[#0B1B33] p-6 text-white">
                                        <p className="text-xs uppercase tracking-[0.25em] text-[#C8A75B]">{final.english}</p>
                                        <h3 className="mt-1 font-serif-cn text-4xl font-bold text-[#C8A75B]">{final.title}</h3>
                                        {isEn && <p className="mt-1 text-sm font-semibold text-[#C8A75B]">{final.english ?? VERDICT_EN[final.key]}</p>}
                                        <p className="mt-3 text-sm leading-relaxed text-slate-200">{isEn ? VERDICT_EN[final.key] ?? final.title : final.advice}</p>
                                        <dl className="mt-5 grid grid-cols-2 gap-3 text-xs">
                                            <div className="rounded-lg bg-white/5 p-3"><dt className="text-slate-400">行 · 圣杯</dt><dd className="mt-1 font-serif-cn text-base">{cups.label}</dd></div>
                                            <div className="rounded-lg bg-white/5 p-3"><dt className="text-slate-400">时 · 时势分</dt><dd className="mt-1 font-serif-cn text-base">{isEn ? final.band : BAND_LABEL[final.band]}（{reading.timing.score > 0 ? "+" : ""}{reading.timing.score}）</dd></div>
                                        </dl>
                                        {cast && <p className="mt-4 text-xs text-slate-300">所问之卦：{cast.primary.fullName}{cast.changed ? ` → ${cast.changed.fullName}` : "（静卦）"}。{cast.primary.divination}</p>}
                                    </div>
                                    <div className="space-y-4">
                                        <Matrix action={cups.outcome} band={final.band} />
                                        <Card title="时势构成 · how the timing score is made">
                                            <ul className="space-y-2 text-xs">
                                                {reading.timing.components.map((c) => (
                                                    <li key={c.source} className="flex gap-2">
                                                        <span className={`w-10 shrink-0 text-right font-mono ${c.score >= 0 ? "text-emerald-600" : "text-rose-600"}`}>{c.score > 0 ? "+" : ""}{c.score}</span>
                                                        <span className="w-10 shrink-0 text-slate-400">×{c.weight}</span>
                                                        <span><b>{c.source}</b> {c.detail}</span>
                                                    </li>
                                                ))}
                                            </ul>
                                            <p className="mt-2 text-[11px] text-slate-400">问题归入：{reading.topics.join("、")}（{reading.palaces.join("、")}）</p>
                                        </Card>
                                        {final.band !== "favourable" && reading.windows.length > 0 && (
                                            <Card title="未来三十日较佳窗口">
                                                <ul className="space-y-1 text-xs">
                                                    {reading.windows.map((w) => (
                                                        <li key={w.date}><b>{w.date}</b> · {isEn ? w.band : BAND_LABEL[w.band]}（{w.score > 0 ? "+" : ""}{w.score}）· 当日卦 {w.hexagram}</li>
                                                    ))}
                                                </ul>
                                            </Card>
                                        )}
                                    </div>
                                </div>
                                <div className="mt-4 flex flex-wrap gap-2">
                                    <button type="button" onClick={() => { setCups(null); setRound((r) => r + 1); setCast(null); }}
                                        className="rounded-lg border border-[#0B1B33] px-4 py-2 text-sm font-semibold text-[#0B1B33]">重新摇卦掷杯</button>
                                    <button type="button" onClick={() => { window.scrollTo({ top: 0, behavior: "smooth" }); }}
                                        className="rounded-lg px-4 py-2 text-sm text-slate-500">另问一事</button>
                                </div>
                                <p className="mt-6 text-[11px] leading-relaxed text-slate-400">
                                    顺势为自省与决策辅助工具，非预言。时势分由当下卦体用、紫微流年月日时四化与八字日主喜忌按固定权重合成，所有成分如上列出；圣杯与摇卦使用浏览器密码学随机数。
                                </p>
                            </section>
                        )}
                        {/* ── 六 因 ── */}
                        <section className="animate-rise">
                            <SectionTitle n="六" zh="因 · 一命二相三风水四积阴德五读书" en="Five factors of fortune — and which ones are yours to move" />
                            <FiveFactors reading={reading} />
                        </section>
                    </>
                )}
            </div>
        </main>
    );
}

function SectionTitle({ n, zh, en }: { n: string; zh: string; en: string }) {
    const { locale } = useLocale();
    const label = locale === "en" ? en : zh;
    return (
        <div className="mb-3 flex items-baseline gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#C8A75B] font-serif-cn text-sm font-bold text-[#0B1B33]">{n}</span>
            <h2 className="font-serif-cn text-xl font-bold text-[#0B1B33]">{label}</h2>
            {locale !== "en" && <span className="hidden text-xs text-slate-400 sm:inline">{en}</span>}
        </div>
    );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
    return (
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <h3 className="mb-3 border-l-4 border-[#C8A75B] pl-2 font-serif-cn text-sm font-bold text-[#0B1B33]">{title}</h3>
            {children}
        </div>
    );
}

function HexBlock({ hex, moving = [] }: { hex: Hexagram; moving?: number[] }) {
    return (
        <div className="flex gap-4">
            <HexLines hex={hex} moving={moving} size={64} />
            <div className="min-w-0">
                <p className="font-serif-cn text-xl font-bold text-[#0B1B33]">{hex.glyph} {hex.fullName}</p>
                <p className="text-[11px] text-slate-400">第{hex.number}卦 · {TRIGRAMS[hex.upper].nature}上{TRIGRAMS[hex.lower].nature}下{moving.length ? ` · 动爻 ${moving.join("、")}` : ""}</p>
                <p className="mt-1 font-serif-cn text-sm text-slate-700">「{hex.judgement}」</p>
                <p className="mt-1 text-xs text-slate-500">倪师：{hex.niInterpretation}。{hex.divination}</p>
            </div>
        </div>
    );
}

function CastResult({ cast }: { cast: Cast }) {
    const ty = tiYong(cast);
    return (
        <div className="mt-5 grid gap-4 border-t border-slate-100 pt-4 md:grid-cols-2">
            <div>
                <p className="mb-2 text-xs font-semibold text-rose-700">本卦 · 事之现状</p>
                <HexBlock hex={cast.primary} moving={cast.moving} />
            </div>
            <div>
                <p className="mb-2 text-xs font-semibold text-emerald-700">{cast.changed ? "变卦 · 事之走向" : "静卦 · 无变"}</p>
                {cast.changed ? <HexBlock hex={cast.changed} /> : <p className="text-sm text-slate-600">六爻皆静，以本卦卦辞为断。</p>}
            </div>
            <div className="text-xs text-slate-600 md:col-span-2">
                {ty ? <p><b>{ty.relation}</b>（体{ty.ti}{TRIGRAMS[ty.ti].element} · 用{ty.yong}{TRIGRAMS[ty.yong].element}）— {ty.reading}</p> : null}
                <p className="mt-1 text-slate-500">互卦 {cast.nuclear.fullName} · 错卦 {cast.opposite.fullName} · 综卦 {cast.reversed.fullName}</p>
            </div>
        </div>
    );
}

const ACTIONS = [
    { key: "endorsed", label: "允 · 三圣杯" },
    { key: "unclear", label: "未明 · 笑杯" },
    { key: "declined", label: "否 · 阴杯" },
] as const;
const BANDS: TimingBand[] = ["favourable", "neutral", "unfavourable"];

function Matrix({ action, band }: { action: "endorsed" | "unclear" | "declined"; band: TimingBand }) {
    const { locale } = useLocale();
    const isEn = locale === "en";
    return (
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <h3 className="mb-3 border-l-4 border-[#C8A75B] pl-2 font-serif-cn text-sm font-bold text-[#0B1B33]">{isEn ? "Action × Timing matrix" : "行动 × 时机 矩阵"}</h3>
            <div className="grid grid-cols-[72px_repeat(3,minmax(0,1fr))] gap-1 text-center text-[11px]">
                <div />
                {BANDS.map((b) => <div key={b} className="py-1 font-semibold text-slate-500">{isEn ? b : BAND_LABEL[b]}</div>)}
                {ACTIONS.map((a) => (
                    <Row key={a.key} label={a.label} cells={BANDS.map((b) => ({ v: VERDICT_GRID[a.key][b], on: a.key === action && b === band }))} />
                ))}
            </div>
        </div>
    );
}

function Row({ label, cells }: { label: string; cells: Array<{ v: { title: string }; on: boolean }> }) {
    return (
        <>
            <div className="flex items-center justify-end pr-1 font-semibold text-slate-500">{label}</div>
            {cells.map((c, i) => (
                <div key={i} style={c.on ? { background: NAVY, color: GOLD } : undefined}
                    className={`rounded-md border px-1 py-2 font-serif-cn ${c.on ? "border-[#C8A75B] text-sm font-bold" : "border-slate-100 text-slate-500"}`}>
                    {c.v.title}
                </div>
            ))}
        </>
    );
}
