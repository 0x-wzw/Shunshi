"use client";

import { useEffect, useMemo, useState } from "react";
import type { Palace, ZiweiChart } from "@/lib/ziwei/types";
import type { ZiweiCalibration } from "@/lib/ziwei/calibration";
import type { Pattern } from "@/lib/ziwei/patterns";
import type { Birthplace } from "@/lib/geo/cities";
import { READING_TOPICS, TOPIC_LABELS, type ReadingTopic } from "@/lib/readings/topics";

const STEMS = "甲乙丙丁戊己庚辛壬癸";
const BRANCHES = "子丑寅卯辰巳午未申酉戌亥";
// Traditional board: 巳午未申 across the top, 亥子丑寅 across the bottom (right→left).
const CELL_FOR_BRANCH: Record<number, [number, number]> = {
    5: [1, 1], 6: [1, 2], 7: [1, 3], 8: [1, 4],
    4: [2, 1], 9: [2, 4],
    3: [3, 1], 10: [3, 4],
    2: [4, 1], 1: [4, 2], 0: [4, 3], 11: [4, 4],
};
const HUA_COLOR: Record<string, string> = {
    禄: "bg-emerald-600", 权: "bg-[#C8A75B]", 科: "bg-sky-600", 忌: "bg-rose-600",
};

interface ApiData {
    chart: ZiweiChart;
    patterns: Pattern[];
    calibration: ZiweiCalibration;
    time: { notes: string[]; trueSolar: { hour: number; minute: number }; utcOffsetMinutes: number };
}

export default function ZiweiPage() {
    const [form, setForm] = useState({
        date: "1990-05-20", time: "10:00", gender: "male", birthplace: "my-kuala-lumpur", lateZishi: "next-day",
        target: new Date().toISOString().slice(0, 10),
    });
    const [topic, setTopic] = useState<ReadingTopic>("career");
    const [reading, setReading] = useState<{ status: string; markdown?: string; hint?: string; warnings?: string[]; attribution?: { license: string; caveat: string; source: string } } | null>(null);
    const [readingLoading, setReadingLoading] = useState(false);
    const [places, setPlaces] = useState<Birthplace[]>([]);
    const [q, setQ] = useState("");
    const [data, setData] = useState<ApiData | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        const t = setTimeout(() => {
            fetch(`/api/birthplaces?q=${encodeURIComponent(q)}`)
                .then((r) => r.json()).then((j) => setPlaces(j.data ?? [])).catch(() => setPlaces([]));
        }, 150);
        return () => clearTimeout(t);
    }, [q]);

    function birthBody() {
        const [year, month, day] = form.date.split("-").map(Number);
        const [clockHour, clockMinute] = form.time.split(":").map(Number);
        return { year, month, day, clockHour, clockMinute, gender: form.gender, birthplace: form.birthplace || undefined, lateZishi: form.lateZishi };
    }

    async function loadReading() {
        setReadingLoading(true);
        try {
            const r = await fetch("/api/ziwei/reading", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ ...birthBody(), readings: [topic] }),
            });
            const j = await r.json();
            const d = j.data ?? {};
            setReading({ status: d.status ?? "error", markdown: d.readings?.[0]?.markdown, hint: d.hint ?? j.error, warnings: d.warnings, attribution: d.attribution });
        } catch (e) {
            setReading({ status: "error", hint: e instanceof Error ? e.message : String(e) });
        } finally {
            setReadingLoading(false);
        }
    }

    async function submit() {
        setLoading(true); setError(null); setReading(null);
        try {
            const r = await fetch("/api/ziwei", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ ...birthBody(), targetDate: form.target || undefined }),
            });
            const j = await r.json();
            if (!j.success) throw new Error(j.error);
            setData(j.data);
        } catch (e) {
            setError(e instanceof Error ? e.message : String(e));
            setData(null);
        } finally {
            setLoading(false);
        }
    }

    const byBranch = useMemo(() => {
        const m = new Map<number, Palace>();
        data?.chart.palaces.forEach((p) => m.set(p.branch, p));
        return m;
    }, [data]);

    const input = "shunshi-input";

    return (
        <div className="min-h-screen">
        <main className="mx-auto max-w-6xl px-4 py-8 text-[var(--fg)]">
            <header className="mb-8 border-b border-[var(--border)] pb-4">
                <h1 className="font-serif-cn text-4xl font-bold text-[var(--navy)]">紫微斗数</h1>
                <p className="mt-2 font-display text-sm text-[var(--gold)]">Zi Wei Dou Shu</p>
                <p className="mt-2 max-w-measure text-sm text-[var(--muted)]">
                    True-solar-time charting with historical clock offsets. Engine: ziwei-doushu (MIT), integrated into Shunshi.
                </p>
            </header>

            <section className="mb-6 grid gap-3 bg-[var(--ink)] p-5 text-white sm:grid-cols-2 lg:grid-cols-6" style={{ borderRadius: 10 }}>
                <label className="text-xs">Date
                    <input type="date" className={input} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
                </label>
                <label className="text-xs">Clock time
                    <input type="time" className={input} value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} />
                </label>
                <label className="text-xs">Gender
                    <select className={input} value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                        <option value="male">Male 男</option><option value="female">Female 女</option>
                    </select>
                </label>
                <label className="text-xs lg:col-span-2">Birthplace
                    <div className="flex gap-2">
                        <input placeholder="Search…" className={`${input} w-1/3`} value={q} onChange={(e) => setQ(e.target.value)} />
                        <select className={input} value={form.birthplace} onChange={(e) => setForm({ ...form, birthplace: e.target.value })}>
                            <option value="">— none (no correction) —</option>
                            {form.birthplace && !places.some((p) => p.id === form.birthplace) && <option value={form.birthplace}>{form.birthplace}</option>}
                            {places.map((p) => <option key={p.id} value={p.id}>{p.name} {p.nameZh}{p.region ? ` · ${p.region}` : ""}</option>)}
                        </select>
                    </div>
                </label>
                <label className="text-xs">Late Zi 晚子时
                    <select className={input} value={form.lateZishi} onChange={(e) => setForm({ ...form, lateZishi: e.target.value })}>
                        <option value="next-day">Next day (default)</option>
                        <option value="current-day">Same day</option>
                    </select>
                </label>
                <label className="text-xs">Decision date 决策日
                    <input type="date" className={input} value={form.target} onChange={(e) => setForm({ ...form, target: e.target.value })} />
                </label>
                <button onClick={submit} disabled={loading}
                    className="rounded-lg bg-[#C8A75B] px-4 py-2 text-sm font-semibold text-[#111827] hover:brightness-110 disabled:opacity-50 sm:col-span-2 lg:col-span-6">
                    {loading ? "Charting…" : "Generate chart 排盘"}
                </button>
            </section>

            {error && <p className="mb-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}

            {data && (
                <div className="grid items-start gap-6 lg:grid-cols-[1fr_340px]">
                    <div className="grid self-start grid-cols-4 grid-rows-[repeat(4,minmax(140px,auto))] gap-px overflow-hidden rounded-xl border border-[#111827] bg-[#111827] text-xs">
                        {Array.from(byBranch.entries()).map(([b, p]) => {
                            const [r, c] = CELL_FOR_BRANCH[b];
                            return (
                                <div key={b} style={{ gridRow: r, gridColumn: c }}
                                    className={`p-2 ${p.isMingGong ? "bg-amber-50" : "bg-white"} ${p.isCurrentDaXian ? "ring-2 ring-inset ring-[#C8A75B]" : ""}`}>
                                    <div className="flex flex-wrap gap-x-1.5 gap-y-0.5">
                                        {p.stars.filter((s) => s.type === "major").map((s) => (
                                            <span key={s.name} className="font-bold text-[#111827]">
                                                {s.name}<sub className="text-[9px] text-slate-400">{s.brightnessRaw}</sub>
                                                {s.siHua && <span className={`ml-0.5 rounded px-0.5 text-[9px] text-white ${HUA_COLOR[s.siHua]}`}>{s.siHua}</span>}
                                            </span>
                                        ))}
                                        {p.isEmpty && p.borrowedStars?.length ? <span className="text-slate-400">借{p.borrowedStars.join("")}</span> : null}
                                    </div>
                                    <div className="mt-1 flex flex-wrap gap-x-1 text-[10px] text-slate-500">
                                        {p.stars.filter((s) => s.type !== "major").map((s) => (
                                            <span key={s.name} className={s.type === "sha" ? "text-rose-500" : s.type === "lucky" ? "text-emerald-600" : ""}>
                                                {s.name}{s.siHua && <span className={`ml-0.5 rounded px-0.5 text-white ${HUA_COLOR[s.siHua]}`}>{s.siHua}</span>}
                                            </span>
                                        ))}
                                    </div>
                                    <div className="mt-2 flex items-end justify-between border-t border-slate-100 pt-1">
                                        <span className="text-[10px] text-slate-400">{p.daXianAge ? `${p.daXianAge[0]}–${p.daXianAge[1]}` : ""}</span>
                                        <span className="font-semibold">
                                            {p.name}{p.isShenGong && <span className="ml-1 text-[#C8A75B]">身</span>}
                                            <span className="ml-1 text-slate-400">{STEMS[p.stem]}{BRANCHES[p.branch]}</span>
                                        </span>
                                    </div>
                                </div>
                            );
                        })}
                        <div style={{ gridRow: "2 / 4", gridColumn: "2 / 4" }} className="flex flex-col justify-center gap-1 bg-[#111827] p-4 text-center text-white">
                            <div className="font-display text-lg text-[#C8A75B]">{data.calibration.natal.wuxingJu}</div>
                            <div>{data.calibration.calendar.lunar}</div>
                            <div className="tracking-widest">{data.calibration.calendar.fourPillars?.join(" ")}</div>
                            <div className="text-slate-300">命主 {data.calibration.natal.mingZhu} · 身主 {data.calibration.natal.shenZhu} · {data.calibration.natal.yinYangGender}</div>
                            <div className="text-slate-400">
                                True solar {String(data.time.trueSolar.hour).padStart(2, "0")}:{String(data.time.trueSolar.minute).padStart(2, "0")}
                                {" "}({BRANCHES[data.chart.birthInfo.hour]}时)
                            </div>
                        </div>
                    </div>

                    <aside className="space-y-4 text-sm">
                        <Card title="Time calibration 时间校准">
                            <ul className="list-disc space-y-1 pl-4 text-xs text-slate-600">{data.time.notes.map((n) => <li key={n}>{n}</li>)}</ul>
                        </Card>
                        <Card title={`Decision moment · ${data.calibration.timing.target.lunar} ${data.calibration.timing.target.shichen}`}>
                            <p className="mb-2 text-xs text-slate-500">虚岁 {data.calibration.timing.age} · 流年{data.calibration.timing.liuNian.ganzhi}，流年命宫在{data.calibration.timing.liuNian.palace}</p>
                            {([
                                ["流年", data.calibration.timing.liuNian],
                                ["流月", data.calibration.timing.liuYue],
                                ["流日", data.calibration.timing.liuRi],
                                ["流时", data.calibration.timing.liuShi],
                            ] as const).map(([label, layer]) => layer && (
                                <div key={label} className="mb-2">
                                    <div className="text-xs font-semibold text-[#111827]">{label} · {layer.stem}干</div>
                                    <Transforms items={layer.transforms} />
                                </div>
                            ))}
                            <p className="mt-2 border-t border-slate-100 pt-2 text-xs leading-relaxed">{data.calibration.timing.emphasis}</p>
                            {data.calibration.timing.dayEmphasis && <p className="mt-1 text-xs leading-relaxed text-slate-600">{data.calibration.timing.dayEmphasis}</p>}
                        </Card>
                        {(data.calibration.timing.dingZa.active.length > 0 || data.calibration.timing.dingZa.upcoming.length > 0) && (
                            <Card title="定杂局 · decade/year windows">
                                <ul className="space-y-1 text-xs">
                                    {data.calibration.timing.dingZa.active.map((h) => (
                                        <li key={`a${h.no}-${h.startAge}`}><span className="mr-1 rounded bg-[#C8A75B] px-1 text-[#111827]">now</span><b>{h.name}</b> {h.startAge}–{h.endAge}岁 · {h.palaceName} <span className="text-slate-500">「{h.note}」</span></li>
                                    ))}
                                    {data.calibration.timing.dingZa.upcoming.map((h) => (
                                        <li key={`u${h.no}-${h.startAge}`}><span className="mr-1 rounded bg-slate-200 px-1">next</span><b>{h.name}</b> {h.startAge}–{h.endAge}岁 · {h.palaceName} <span className="text-slate-500">「{h.note}」</span></li>
                                    ))}
                                </ul>
                            </Card>
                        )}
                        {data.calibration.timing.daXian && (
                            <Card title={`大限 ${data.calibration.timing.daXian.ages[0]}–${data.calibration.timing.daXian.ages[1]} · ${data.calibration.timing.daXian.palace}`}>
                                <Transforms items={data.calibration.timing.daXian.transforms} />
                            </Card>
                        )}
                        <Card title="生年四化">
                            <Transforms items={data.calibration.natal.birthYearSiHua} />
                        </Card>
                        <Card title={`格局 (${data.patterns.length})`}>
                            <ul className="space-y-1 text-xs">
                                {data.patterns.map((p) => (
                                    <li key={p.name}>
                                        <span className={`mr-1 inline-block h-2 w-2 rounded-full ${p.level === "excellent" ? "bg-emerald-500" : p.level === "good" ? "bg-[#C8A75B]" : p.level === "caution" ? "bg-rose-500" : "bg-slate-400"}`} />
                                        <b>{p.name}</b> <span className="text-slate-500">{p.description}</span>
                                    </li>
                                ))}
                            </ul>
                        </Card>
                    </aside>
                </div>
            )}

            {data && (
                <section className="mt-6 rounded-xl border border-slate-200 bg-white p-4">
                    <div className="mb-3 flex flex-wrap items-center gap-2">
                        <h3 className="mr-2 border-l-4 border-[#C8A75B] pl-2 font-semibold">解读 · Readings</h3>
                        <select className={`${input} w-auto`} value={topic} onChange={(e) => setTopic(e.target.value as ReadingTopic)}>
                            {READING_TOPICS.map((t) => <option key={t} value={t}>{TOPIC_LABELS[t].zh} · {TOPIC_LABELS[t].en}</option>)}
                        </select>
                        <button onClick={loadReading} disabled={readingLoading}
                            className="rounded-lg bg-[#111827] px-3 py-2 text-sm font-semibold text-[#C8A75B] disabled:opacity-50">
                            {readingLoading ? "Loading…" : "Load reading"}
                        </button>
                    </div>
                    {reading && reading.status !== "ok" && <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">{reading.hint ?? reading.status}</p>}
                    {reading?.warnings?.map((w) => <p key={w} className="mb-2 rounded-lg bg-rose-50 p-2 text-xs text-rose-700">{w}</p>)}
                    {reading?.markdown && <Markdown text={reading.markdown} />}
                    {reading?.attribution && (
                        <p className="mt-3 border-t border-slate-100 pt-2 text-[10px] text-slate-400">
                            Source: <a className="underline" href={reading.attribution.source}>ziwei-doushu interpretation dataset v4.0</a> · {reading.attribution.license}. {reading.attribution.caveat}
                        </p>
                    )}
                </section>
            )}
        </main>
        </div>
    );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
    return (
        <div className="rounded-xl border border-slate-200 bg-white p-4">
            <h3 className="mb-2 border-l-4 border-[#C8A75B] pl-2 font-semibold text-[#111827]">{title}</h3>
            {children}
        </div>
    );
}

function Transforms({ items }: { items: ZiweiCalibration["natal"]["birthYearSiHua"] }) {
    return (
        <ul className="space-y-1 text-xs">
            {items.map((t) => (
                <li key={t.type + t.star}>
                    <span className={`mr-1 rounded px-1 text-white ${HUA_COLOR[t.type]}`}>{t.type}</span>
                    <b>{t.star}</b> → {t.palace ?? "—"} <span className="text-slate-500">{t.domain}</span>
                </li>
            ))}
        </ul>
    );
}

/** Minimal renderer for the dataset's Markdown: bold spans, 【】 headings, bullets. React escapes all text. */
function Markdown({ text }: { text: string }) {
    const inline = (line: string) => line.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
        part.startsWith("**") && part.endsWith("**") ? <strong key={i}>{part.slice(2, -2)}</strong> : <span key={i}>{part}</span>);
    return (
        <div className="space-y-2 text-sm leading-relaxed text-slate-800">
            {text.split("\n").filter((l) => l.trim()).map((line, i) => {
                const t = line.trim();
                if (/^\*\*【.+】\*\*$/.test(t)) return <h4 key={i} className="mt-4 font-semibold text-[#111827]">{t.slice(2, -2)}</h4>;
                if (/^#{1,6}\s/.test(t)) return <h4 key={i} className="mt-4 font-semibold text-[#111827]">{inline(t.replace(/^#{1,6}\s+/, ""))}</h4>;
                if (t.startsWith(">")) return <blockquote key={i} className="border-l-2 border-[#C8A75B] pl-3 text-slate-600">{inline(t.replace(/^>\s*/, ""))}</blockquote>;
                if (/^[·•▍▸◇✦]/.test(t)) return <p key={i} className="pl-3 text-slate-700">{inline(t)}</p>;
                return <p key={i}>{inline(t)}</p>;
            })}
        </div>
    );
}
