"use client";

import { useState } from "react";
import type { HemingResult } from "@/lib/ziwei/heming";
import BirthplacePicker from "@/components/BirthplacePicker";

interface Person { date: string; time: string; gender: "male" | "female"; birthplace: string }

const STEP_LABEL = ["", "命格基础", "宫位互参", "日月", "飞化互参", "凶组合"];

export default function HemingPage() {
    const [mode, setMode] = useState<"business" | "marriage">("business");
    const [a, setA] = useState<Person>({ date: "1980-08-15", time: "09:30", gender: "male", birthplace: "my-kuala-lumpur" });
    const [b, setB] = useState<Person>({ date: "1983-02-02", time: "14:00", gender: "female", birthplace: "sg-singapore" });
    const [res, setRes] = useState<HemingResult | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);

    const body = (p: Person) => {
        const [year, month, day] = p.date.split("-").map(Number);
        const [clockHour, clockMinute] = p.time.split(":").map(Number);
        return { year, month, day, clockHour, clockMinute, gender: p.gender, birthplace: p.birthplace || undefined };
    };

    async function run() {
        setLoading(true); setError(null);
        try {
            const r = await fetch("/api/heming", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ mode, a: body(a), b: body(b) }),
            });
            const j = await r.json();
            if (!j.success) throw new Error(j.error);
            setRes(j.data);
        } catch (e) {
            setError(e instanceof Error ? e.message : String(e)); setRes(null);
        } finally {
            setLoading(false);
        }
    }

    const input = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#111827] focus:border-[#C8A75B] focus:outline-none";
    const personForm = (label: string, p: Person, set: (p: Person) => void) => (
        <fieldset className="grid gap-2 rounded-xl bg-[#111827] p-4 text-xs text-white sm:grid-cols-2">
            <legend className="px-1 font-display text-sm text-[#C8A75B]">{label}</legend>
            <label>Date<input type="date" className={input} value={p.date} onChange={(e) => set({ ...p, date: e.target.value })} /></label>
            <label>Clock time<input type="time" className={input} value={p.time} onChange={(e) => set({ ...p, time: e.target.value })} /></label>
            <label>Gender
                <select className={input} value={p.gender} onChange={(e) => set({ ...p, gender: e.target.value as Person["gender"] })}>
                    <option value="male">Male 男</option><option value="female">Female 女</option>
                </select>
            </label>
            <label className="sm:col-span-2">Birthplace
                <BirthplacePicker inputClassName={input} value={p.birthplace} onChange={(id) => set({ ...p, birthplace: id })} />
            </label>
        </fieldset>
    );

    return (
        <div className="min-h-screen">
            <main className="mx-auto max-w-5xl px-4 py-8 text-[var(--fg)]">
                <header className="mb-8 border-b border-[var(--border)] pb-4">
                    <h1 className="font-serif-cn text-4xl font-bold text-[var(--navy)]">合盘</h1>
                    <p className="mt-2 font-display text-sm text-[var(--gold)]">Compatibility</p>
                    <p className="mt-2 max-w-measure text-sm text-[var(--muted)]">Co-founder, JV or board partner (business) · spouse (marriage). Classical five-step method; every factor shown.</p>
                </header>

                <div className="mb-4 flex gap-2">
                    {(["business", "marriage"] as const).map((m) => (
                        <button key={m} onClick={() => setMode(m)}
                            className={`px-4 py-2 text-sm font-semibold ${mode === m ? "bg-[var(--gold)] text-[var(--navy)]" : "bg-white text-[var(--muted)] ring-1 ring-[var(--border)]"}`}
                            style={{ borderRadius: 10 }}>
                            {m === "business" ? "Business 事业合伙" : "Marriage 婚姻"}
                        </button>
                    ))}
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                    {personForm("A", a, setA)}
                    {personForm("B", b, setB)}
                </div>
                <button onClick={run} disabled={loading}
                    className="shunshi-btn-primary mt-4 w-full disabled:opacity-50">
                    {loading ? "Analysing…" : "Run 合盘"}
                </button>
                {error && <p className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}

                {res && (
                    <section className="mt-6 grid gap-4 md:grid-cols-[260px_1fr]">
                        <div className="rounded-xl bg-[#111827] p-5 text-center text-white">
                            <div className="font-display text-3xl tracking-wide text-[#C8A75B]">{"★".repeat(res.rating)}<span className="text-slate-600">{"★".repeat(5 - res.rating)}</span></div>
                            <div className="mt-2 text-sm">score {res.score > 0 ? "+" : ""}{res.score}</div>
                            <p className="mt-3 text-xs leading-relaxed text-slate-300">{res.ratingMeaning}</p>
                            <div className="mt-4 grid grid-cols-2 gap-2 text-left text-xs">
                                {[res.a, res.b].map((p) => (
                                    <div key={p.label} className="rounded-lg bg-white/5 p-2">
                                        <div className="font-semibold text-[#C8A75B]">{p.label} · {p.birthYearStem}年</div>
                                        <div>命 {p.mingGong.join("") || "空"}</div>
                                        <div>官 {p.guanlu.join("") || "空"}</div>
                                        <div>夫 {p.fuqi.join("") || "空"}</div>
                                    </div>
                                ))}
                            </div>
                        </div>
                        <div className="rounded-xl border border-slate-200 bg-white p-4">
                            <h3 className="mb-2 border-l-4 border-[#C8A75B] pl-2 font-semibold">Factors</h3>
                            <ul className="space-y-1.5 text-sm">
                                {res.factors.map((f, i) => (
                                    <li key={i} className="flex gap-2">
                                        <span className={`w-12 shrink-0 text-right font-mono text-xs ${f.points >= 0 ? "text-emerald-600" : "text-rose-600"}`}>{f.points > 0 ? "+" : ""}{f.points}</span>
                                        <span className="w-16 shrink-0 text-xs text-slate-400">{STEP_LABEL[f.step]}</span>
                                        <span>{f.finding}</span>
                                    </li>
                                ))}
                                {res.factors.length === 0 && <li className="text-slate-500">No classical rule fired — neutral pairing.</li>}
                            </ul>
                            <p className="mt-3 border-t border-slate-100 pt-2 text-[10px] text-slate-400">{res.source}</p>
                        </div>
                    </section>
                )}
            </main>
        </div>
    );
}
