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
import { Interpretation } from "@/components/shunshi/Interpretation";
import type { FactorSummary } from "@/lib/divination/interpret";
import { LocationPin, type Pin } from "@/components/shunshi/Luopan";
import { useLocale } from "@/components/LocaleProvider";
import { HEXAGRAMS_EN } from "@/lib/i18n/hexagrams-en";
import {
    BAZHAI_EN, CUP_OUTCOME_EN, DIRECTION_EN, ELEMENT_EN, FAVOURS_EN, GROUP_EN, STEM_PINYIN, BRANCH_PINYIN,
    STRENGTH_EN, TIYONG_EN, VERDICT_ADVICE_EN, WUXING_JU_EN, hexagramEn, lunarEn, palaceEn, patternEn, shichenEn, starLabelEn, starShort, trigramEn,
} from "@/lib/i18n/terms-en";

const EL_COLOR: Record<string, string> = { 木: "bg-emerald-600", 火: "bg-rose-600", 土: "bg-amber-600", 金: "bg-slate-400", 水: "bg-sky-600" };
const EL_TEXT: Record<string, string> = { 木: "text-emerald-700", 火: "text-rose-700", 土: "text-amber-700", 金: "text-slate-600", 水: "text-sky-700" };
const STEM_EL: Record<string, string> = { 甲: "木", 乙: "木", 丙: "火", 丁: "火", 戊: "土", 己: "土", 庚: "金", 辛: "金", 壬: "水", 癸: "水" };
const BRANCH_EL: Record<string, string> = { 子: "水", 丑: "土", 寅: "木", 卯: "木", 辰: "土", 巳: "火", 午: "火", 未: "土", 申: "金", 酉: "金", 戌: "土", 亥: "水" };
const BAND_LABEL: Record<TimingBand, string> = { favourable: "天时有利", neutral: "时势平平", unfavourable: "天时未至" };
const BAND_EN: Record<TimingBand, string> = { favourable: "Timing favourable", neutral: "Timing neutral", unfavourable: "Timing not yet right" };
const NUM_EN: Record<string, string> = { 一: "1", 二: "2", 三: "3", 四: "4", 五: "5", 六: "6", 七: "7" };
const PILLAR_EN: Record<string, string> = { 年: "Year", 月: "Month", 日: "Day", 时: "Hour" };
const GATE_EN = "“The first divination answers; asking again and again is disrespect”";
const STEPS = ["问", "命", "卦", "杯", "断", "因", "合"] as const;
const VERDICT_EN: Record<string, string> = {
  act: 'Act now', steady: 'Proceed in steps', wait: 'Right move, wrong time',
  reframe: 'Reframe the question', hold: 'Hold and observe', alternative: 'Good timing, different action',
};
const STEP_EN: Record<(typeof STEPS)[number], string> = {
  "问": "Ask", "命": "Chart", "卦": "Hexagram", "杯": "Cups", "断": "Verdict", "因": "Factors", "合": "Synthesis",
};

function localNow() {
    const d = new Date();
    const p = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:00`;
}

const ASK_GATE_KEY = "shunshi.ask-gate.v1";
/** Personal details are dropped after this much inactivity. */
const IDLE_RESET_MS = 15 * 60 * 1000;
const EMPTY_FORM = { question: "", date: "", time: "", gender: "male", birthplace: "my-kuala-lumpur", when: "" };
const ASK_GATE_MS = 24 * 60 * 60 * 1000;

/** The re-ask seal stores a one-way hash of the question, never its text. */
function questionKey(q: string) {
    const s = q.trim().replace(/\s+/g, " ").toLocaleLowerCase();
    let h1 = 0x811c9dc5, h2 = 0x01000193;
    for (let i = 0; i < s.length; i++) {
        const c = s.charCodeAt(i);
        h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
        h2 = Math.imul(h2 ^ c, 0x5bd1e995) >>> 0;
    }
    return `h:${h1.toString(16).padStart(8, "0")}${h2.toString(16).padStart(8, "0")}`;
}
/** Live seals only: expired entries and legacy plain-text keys are dropped. */
function readAskGates(now = Date.now()): Record<string, number> {
    try {
        const raw = JSON.parse(localStorage.getItem(ASK_GATE_KEY) || "{}") as Record<string, number>;
        return Object.fromEntries(Object.entries(raw).filter(([k, at]) => k.startsWith("h:") && now - at < ASK_GATE_MS));
    } catch { return {}; }
}
function gateRemaining(q: string, now = Date.now()) {
    const at = readAskGates()[questionKey(q)];
    return at ? Math.max(0, at + ASK_GATE_MS - now) : 0;
}
function formatRemaining(ms: number) {
    const totalMinutes = Math.max(1, Math.ceil(ms / 60_000));
    const h = Math.floor(totalMinutes / 60);
    const m = totalMinutes % 60;
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export default function ShunshiApp() {
    const { locale, t } = useLocale();
    const isEn = locale === "en";
    const [form, setForm] = useState(EMPTY_FORM);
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
    const [showPin, setShowPin] = useState(false);
    const [gateMs, setGateMs] = useState(0);
    const [gateOpen, setGateOpen] = useState(false);
    const [gateAck, setGateAck] = useState(false);
    const gateRecorded = useRef<DivinationReading | null>(null);
    const askRef = useRef<HTMLFormElement>(null);
    const intentToken = useRef<string | null>(null);
    const readBody = useRef<Record<string, unknown> | null>(null);
    const [factorSummary, setFactorSummary] = useState<FactorSummary[]>([]);
    const questionRef = useRef<HTMLTextAreaElement>(null);
    const chartsRef = useRef<HTMLDivElement>(null);
    const guaRef = useRef<HTMLElement>(null);
    const cupRef = useRef<HTMLElement>(null);
    const verdictRef = useRef<HTMLDivElement>(null);
    const factorsRef = useRef<HTMLElement>(null);
    const synthesisRef = useRef<HTMLElement>(null);

    useEffect(() => { setForm((f) => (f.when ? f : { ...f, when: localNow() })); }, []);
    // Rewrite stored seals once so legacy plain-text question keys and expired seals are purged.
    useEffect(() => { try { localStorage.setItem(ASK_GATE_KEY, JSON.stringify(readAskGates())); } catch { /* storage disabled */ } }, []);
    useEffect(() => {
        const timer = setTimeout(() => {
            fetch(`/api/birthplaces?q=${encodeURIComponent(q)}`).then((r) => r.json()).then((j) => setPlaces(j.data ?? [])).catch(() => setPlaces([]));
        }, 150);
        return () => clearTimeout(timer);
    }, [q]);

    async function read(e: React.FormEvent) {
        e.preventDefault();
        const remaining = gateRemaining(form.question);
        if (remaining > 0) {
            setError(isEn
                ? `${GATE_EN} — this same question is sealed for ${formatRemaining(remaining)}. Reflect on the earlier verdict, or ask a different question.`
                : `初筮告，再三渎 — 同一事尚需 ${formatRemaining(remaining)} 方可再问。请先三思前断，或另问一事。`);
            askRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
            return;
        }
        setLoading(true); setError(null); setCast(null); setCups(null); setRound((r) => r + 1);
        const [year, month, day] = form.date.split("-").map(Number);
        const [clockHour, clockMinute] = form.time.split(":").map(Number);
        const targetDate = form.when ? form.when.slice(0, 16) : undefined;
        const ask = pin
            ? { askLongitude: Number(pin.longitude.toFixed(4)), askUtcOffsetMinutes: -new Date(form.when || Date.now()).getTimezoneOffset() }
            : {};
        const body = { year, month, day, clockHour, clockMinute, gender: form.gender, birthplace: form.birthplace || undefined, question: form.question, targetDate, ...ask };
        readBody.current = body;
        try {
            const r = await fetch("/api/divination", {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body),
            });
            const j = await r.json();
            if (!j.success) throw new Error(j.error);
            intentToken.current = j.intentToken ?? null;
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
        setTimeout(() => cupRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
    }
    function onCups(r: ShengbeiResult) {
        setCups(r);
        setTimeout(() => verdictRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    }

    // "Ask another question": start a fresh question, keep the birth details and location pin.
    // Clears the sealed question (otherwise an immediate re-submit hits the 初筮告 gate),
    // re-stamps the asking moment to now, and drops any open re-ask confirmation.
    function resetQuestion() {
        setReading(null); setCast(null); setCups(null); setError(null); setSelected(undefined); readBody.current = null;
        setGateOpen(false); setGateAck(false); setGateMs(0);
        setForm((f) => ({ ...f, question: "", when: localNow() }));
        setTimeout(() => {
            askRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
            questionRef.current?.focus({ preventScroll: true });
        }, 40);
    }

    // Full reset: birth details, location pin and the whole reading. Used after inactivity and
    // by "Clear my details" — nothing personal outlives the session in this tab.
    function clearAll() {
        setReading(null); setCast(null); setCups(null); setError(null); setSelected(undefined); readBody.current = null;
        setGateOpen(false); setGateAck(false); setGateMs(0);
        setPin(null); setShowPin(false); setQ("");
        setForm({ ...EMPTY_FORM, when: localNow() });
        window.scrollTo({ top: 0, behavior: "smooth" });
    }
    useEffect(() => {
        let timer = window.setTimeout(clearAll, IDLE_RESET_MS);
        const bump = () => { window.clearTimeout(timer); timer = window.setTimeout(clearAll, IDLE_RESET_MS); };
        const events = ["pointerdown", "keydown", "scroll", "touchstart"] as const;
        events.forEach((e) => window.addEventListener(e, bump, { passive: true }));
        return () => { window.clearTimeout(timer); events.forEach((e) => window.removeEventListener(e, bump)); };
    }, []);

    const final = reading && cups?.outcome ? verdict(cups.outcome, reading.timing.score) : null;

    // Intent log (question + outcome only), once per completed verdict.
    const intentSent = useRef<object | null>(null);
    useEffect(() => {
        if (!final || !reading?.question || !cups?.outcome || intentSent.current === cups) return;
        intentSent.current = cups;
        fetch("/api/intent", {
            method: "POST", headers: { "Content-Type": "application/json" }, keepalive: true,
            body: JSON.stringify({
                question: reading.question, topics: reading.topicsEn, outcome: cups.outcome, band: final.band,
                score: reading.timing.score, verdict: final.key, hexagram: cast?.primary.number ?? "", locale,
                intentToken: intentToken.current,
            }),
        }).catch(() => { /* logging is best-effort */ });
    }, [final, reading, cups, cast, locale]);

    // Re-ask discipline: once a verdict is reached, the same question is sealed for 24h.
    useEffect(() => {
        if (!final || !reading?.question) return;
        const key = questionKey(reading.question);
        if (gateRecorded.current === reading) return;
        gateRecorded.current = reading;
        const gates = readAskGates();
        gates[key] = Date.now();
        try { localStorage.setItem(ASK_GATE_KEY, JSON.stringify(gates)); } catch { /* storage disabled */ }
        setGateOpen(false); setGateAck(false);
    }, [final, reading?.question]);

    useEffect(() => {
        if (!reading?.question) { setGateMs(0); return; }
        const tick = () => setGateMs(gateRemaining(reading.question || ""));
        tick();
        const timer = window.setInterval(tick, 30_000);
        return () => window.clearInterval(timer);
    }, [reading?.question, !!final]);

    function recastCoins() {
        setCups(null); setRound((r) => r + 1); setCast(null);
    }
    function proceedDespiteGate() {
        if (!gateAck || !reading?.question) return;
        const gates = readAskGates();
        delete gates[questionKey(reading.question)];
        try { localStorage.setItem(ASK_GATE_KEY, JSON.stringify(gates)); } catch { /* storage disabled */ }
        setGateMs(0); setGateOpen(false); setGateAck(false);
        gateRecorded.current = null;
        recastCoins();
    }

    // 问(0) → after reading, 命 is done and 卦(2) is current → 杯(3) → 断(4); 因 unlocked with verdict
    const step = !reading ? 0 : !cast ? 2 : !cups ? 3 : 4;
    const marks = {
        natal: reading?.natal.cast.primary.number,
        moment: reading?.moment.cast.primary.number,
        primary: cast?.primary.number,
        changed: cast?.changed?.number,
    };
    const detail = useMemo(() => (selected ? hexagramByNumber(selected) : null), [selected]);

    const stepTargets = [askRef, chartsRef, guaRef, cupRef, verdictRef, factorsRef, synthesisRef] as const;

    function goStep(i: number) {
        const el = stepTargets[i]?.current;
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
        else if (i === 0) askRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    return (
        <main className="pb-20">
            <header className="shunshi-hero flex min-h-[min(92svh,820px)] items-end px-4 pb-20 pt-16 text-white sm:pb-24 sm:pt-20">
                <div className="mx-auto grid w-full max-w-6xl gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-end">
                    <div>
                        <h1 className="hero-enter font-serif-cn text-[clamp(3.25rem,11vw,6.75rem)] font-bold leading-[0.92] tracking-wide">
                            {isEn ? <>Shunshi</> : <>顺势</>}
                        </h1>
                        <p className="hero-enter-delay mt-3 font-display text-lg text-[var(--gold)] sm:text-xl">
                            {isEn ? "Follow the momentum" : "八卦占卜 · Follow the momentum"}
                        </p>
                        <p className="hero-enter-delay mt-5 max-w-xl text-sm leading-relaxed text-white/75 sm:text-base">
                            {isEn
                                ? "Read the action against the timing — Bazi, Zi Wei, the 64 hexagrams, and the moon blocks on one table."
                                : "以时辰八字定命，以紫微斗数看运，以周易六十四卦观当下之势，再以打圣杯问所行之事 —— 把「行动」与「时机」放在同一张表上看。"}
                        </p>
                        <div className="hero-enter-delay-2 mt-9 flex flex-wrap items-center gap-4">
                            <button type="button"
                                className="group inline-flex items-center gap-3 rounded-full border border-[var(--gold)] bg-[var(--gold)] px-7 py-3.5 text-base font-semibold tracking-wide text-[var(--ink)] transition duration-300 hover:brightness-110 active:scale-[0.98]"
                                style={{ borderRadius: 10 }}
                                onClick={() => askRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}>
                                {isEn ? "Begin the reading" : "开始问事"}
                            </button>
                            <p className="text-xs tracking-wide text-white/45">
                                {isEn ? "Ask → Chart → Hexagram → Cups → Verdict → Synthesis" : "问 → 命 → 卦 → 杯 → 断 → 因 → 合"}
                            </p>
                        </div>
                    </div>
                    <div className="hero-enter-delay-2 hidden justify-self-end lg:block" aria-hidden>
                        <svg width="280" height="280" viewBox="0 0 280 280" className="opacity-40">
                            <circle cx="140" cy="140" r="118" fill="none" stroke="rgba(200,167,91,0.35)" strokeWidth="1" />
                            <circle cx="140" cy="140" r="78" fill="none" stroke="rgba(200,167,91,0.22)" strokeWidth="1" />
                            <circle cx="140" cy="140" r="28" fill="none" stroke="rgba(200,167,91,0.45)" strokeWidth="1.5" />
                            {Array.from({ length: 8 }).map((_, i) => {
                                const a = (i * Math.PI) / 4;
                                const x1 = 140 + Math.cos(a) * 34;
                                const y1 = 140 + Math.sin(a) * 34;
                                const x2 = 140 + Math.cos(a) * 112;
                                const y2 = 140 + Math.sin(a) * 112;
                                return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="rgba(200,167,91,0.28)" strokeWidth="1" />;
                            })}
                            <text x="140" y="146" textAnchor="middle" fill="rgba(200,167,91,0.7)" fontSize="22" fontFamily="serif">势</text>
                        </svg>
                    </div>
                </div>
            </header>

            {reading && (
                <div className="sticky top-[76px] z-30 border-b border-[var(--border)] bg-[var(--mist)]/92 backdrop-blur-md">
                    <ol className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 py-2.5">
                        {STEPS.map((s, i) => {
                            const reached = i <= step || (i >= 5 && !!reading && !!final);
                            const current = i === step || (i === 5 && step >= 4 && !!final);
                            const locked = (i > 0 && !reading) || (i === 6 && !final);
                            return (
                                <li key={s}>
                                    <button type="button" disabled={locked}
                                        onClick={() => goStep(i)}
                                        title={STEP_EN[s]}
                                        className={`flex items-center gap-2 px-3 py-1.5 text-sm transition ${
                                            current
                                                ? "bg-[var(--navy)] text-[var(--gold)] animate-step-glow"
                                                : reached
                                                    ? "text-[var(--navy)] hover:bg-white/60"
                                                    : "text-[var(--muted)]"
                                        }`}
                                        style={{ borderRadius: 10 }}>
                                        <span className={`font-serif-cn text-xs ${current ? "text-[var(--gold)]" : "text-[var(--gold)]/80"}`}>
                                            {isEn ? i + 1 : ["一", "二", "三", "四", "五", "六"][i]}
                                        </span>
                                        <span className="font-serif-cn whitespace-nowrap">{isEn ? STEP_EN[s] : s}</span>
                                    </button>
                                </li>
                            );
                        })}
                    </ol>
                </div>
            )}

            <div className="mx-auto max-w-6xl space-y-12 px-4 pt-8 sm:space-y-16 sm:pt-10">
                <form ref={askRef} id="ask" onSubmit={read} autoComplete="off" className="shunshi-panel scroll-mt-40">
                    <SectionTitle n="一" zh="问 · 生辰与所问" en="Ask · birth moment and question" />
                    <label className="mt-5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--muted)]">
                        {isEn ? "The action you are weighing" : "所问之事 · The action you are weighing"}
                        <textarea ref={questionRef} required maxLength={500} rows={3} className="shunshi-input mt-2.5 text-base leading-relaxed" value={form.question}
                            placeholder={isEn
                                ? "e.g. Should I accept the subsidiary MD role this quarter?"
                                : "例：我是否应在本季度接任上市子公司的董事经理？"}
                            onChange={(e) => setForm({ ...form, question: e.target.value })} />
                    </label>

                    <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        <label className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--muted)]">
                            {isEn ? "Birth date" : "出生日期"}
                            <input type="date" required className="shunshi-input mt-1.5" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
                        </label>
                        <label className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--muted)]">
                            {isEn ? "Birth time (clock)" : "出生时间（钟表）"}
                            <input type="time" required className="shunshi-input mt-1.5" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} />
                        </label>
                        <label className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--muted)]">
                            {isEn ? "Gender" : "性别"}
                            <select className="shunshi-input mt-1.5" value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                                <option value="male">{isEn ? "Male" : "男 Male"}</option>
                                <option value="female">{isEn ? "Female" : "女 Female"}</option>
                            </select>
                        </label>
                        <label className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--muted)]">
                            {isEn ? "Moment of asking" : "问事时刻"}
                            <input type="datetime-local" className="shunshi-input mt-1.5" value={form.when} onChange={(e) => setForm({ ...form, when: e.target.value })} />
                        </label>
                    </div>

                    <label className="mt-5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--muted)]">
                        {isEn ? "Birthplace (true solar time)" : "出生地（真太阳时）"}
                        <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
                            <input placeholder={isEn ? "Search" : "搜索 Search"} className="shunshi-input sm:w-40" value={q} onChange={(e) => setQ(e.target.value)} />
                            <select className="shunshi-input flex-1" value={form.birthplace} onChange={(e) => setForm({ ...form, birthplace: e.target.value })}>
                                <option value="">{isEn ? "— no correction —" : "— 不校正 —"}</option>
                                {form.birthplace && !places.some((p) => p.id === form.birthplace) && <option value={form.birthplace}>{form.birthplace}</option>}
                                {places.map((p) => <option key={p.id} value={p.id}>{isEn ? `${p.name}${p.region ? `, ${p.region}` : ""}` : `${p.nameZh} ${p.name}`}</option>)}
                            </select>
                        </div>
                    </label>

                    <div className="mt-5 border border-dashed border-[var(--border)] p-3" style={{ borderRadius: 10 }}>
                        <button type="button" className="flex w-full items-center justify-between text-left text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--muted)]"
                            onClick={() => setShowPin((v) => !v)} aria-expanded={showPin}>
                            <span>{isEn ? "Asking location (optional) · true solar for the moment hexagram" : "问事所在地（可选）· 以此地真太阳时起当下卦"}</span>
                            <span className="text-[var(--gold)]">{showPin || pin ? "▾" : "▸"}</span>
                        </button>
                        {(showPin || pin) && (
                            <div className="mt-3">
                                <LocationPin pin={pin} onPin={setPin} />
                            </div>
                        )}
                    </div>

                    <button disabled={loading} className="shunshi-btn-primary mt-6 w-full py-3.5 text-base">
                        {loading ? (isEn ? "Casting…" : "推演中…") : (isEn ? "Read the moment" : "起盘 · Read the moment")}
                    </button>
                    <div className="mt-3 flex flex-wrap items-start justify-between gap-3 text-[11px] leading-relaxed text-[var(--muted)]">
                        <p className="max-w-measure">{isEn
                            ? "Privacy: your question and its outcome are recorded anonymously to improve Shunshi. Birth details, location and IP address are never stored, and this page clears them after 15 minutes of inactivity."
                            : "隐私：所问之事及其结果会匿名记录以改进顺势；生辰、位置与 IP 绝不保存，页面闲置 15 分钟后自动清除。"}</p>
                        <button type="button" onClick={clearAll} className="shrink-0 underline hover:text-[var(--navy)]">{isEn ? "Clear my details" : "清除我的资料"}</button>
                    </div>
                    {error && <p className="mt-3 border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700" style={{ borderRadius: 10 }}>{error}</p>}
                </form>

                {reading && (
                    <>
                        <section ref={chartsRef} className="animate-rise scroll-mt-40">
                            <SectionTitle n="二" zh="命 · 八字 紫微 命卦" en="Chart · Bazi, Zi Wei, natal hexagram" />
                            <p className="mb-6 max-w-measure text-sm text-[var(--muted)]">
                                {isEn
                                    ? <>True solar time {reading.time.trueSolar} ({shichenEn(reading.time.shichen)}) · {reading.time.notes.join(" · ")}</>
                                    : <>真太阳时 {reading.time.trueSolar}（{reading.time.shichen}）· {reading.time.notes.join(" · ")}</>}
                            </p>

                            <div className="shunshi-panel">
                                <h3 className="font-serif-cn text-sm font-bold text-[var(--navy)]">{isEn ? "Four pillars" : "时辰八字"}</h3>
                                <div className="mt-4 grid grid-cols-4 gap-2 text-center sm:gap-4">
                                    {(["年", "月", "日", "时"] as const).map((l, i) => {
                                        const p = reading.bazi.pillars[i];
                                        return (
                                            <div key={l} className={`py-3 ${i === 2 ? "bg-[color-mix(in_srgb,var(--gold)_14%,transparent)] ring-1 ring-[var(--gold)]" : "bg-white/50"}`} style={{ borderRadius: 10 }}>
                                                <div className="text-[10px] tracking-wider text-[var(--muted)]">{isEn ? PILLAR_EN[l] : `${l}柱`}</div>
                                                <div className={`font-serif-cn text-3xl font-bold sm:text-4xl ${EL_TEXT[STEM_EL[p[0]]]}`}>{p[0]}</div>
                                                <div className={`font-serif-cn text-3xl font-bold sm:text-4xl ${EL_TEXT[BRANCH_EL[p[1]]]}`}>{p[1]}</div>
                                                {isEn && <div className="mt-1 text-[10px] leading-tight text-[var(--muted)]">{STEM_PINYIN[p[0]]} {BRANCH_PINYIN[p[1]]}<br />{ELEMENT_EN[STEM_EL[p[0]]]} · {ELEMENT_EN[BRANCH_EL[p[1]]]}</div>}
                                            </div>
                                        );
                                    })}
                                </div>
                                <div className="mt-5 grid gap-6 border-t border-[var(--border)] pt-5 lg:grid-cols-[1.1fr_1fr]">
                                    <div className="space-y-1.5">
                                        {Object.entries(reading.bazi.elements).map(([el, n]) => (
                                            <div key={el} className="flex items-center gap-2 text-xs">
                                                <span className={isEn ? "w-11" : "w-4 font-serif-cn"}>{isEn ? ELEMENT_EN[el] : el}</span>
                                                <div className="h-2 flex-1 bg-slate-200/80" style={{ borderRadius: 999 }}><div className={`h-2 ${EL_COLOR[el]}`} style={{ width: `${(n / 8) * 100}%`, borderRadius: 999 }} /></div>
                                                <span className="w-3 text-[var(--muted)]">{n}</span>
                                            </div>
                                        ))}
                                        {isEn ? (
                                            <p className="pt-2 text-sm text-[var(--fg)]">
                                                Day master <b>{STEM_PINYIN[reading.bazi.dayMaster]} {ELEMENT_EN[reading.bazi.dayMasterElement]}</b> is {STRENGTH_EN[reading.bazi.strength] ?? reading.bazi.strength}: it {FAVOURS_EN[reading.bazi.strength] ?? reading.bazi.favours}.
                                            </p>
                                        ) : (
                                            <p className="pt-2 text-sm text-[var(--fg)]">
                                                日主{" "}
                                                <b className="font-serif-cn">{reading.bazi.dayMaster}{reading.bazi.dayMasterElement}</b>{" "}
                                                {reading.bazi.strength}，{reading.bazi.favours}
                                            </p>
                                        )}
                                    </div>
                                    <div>
                                        {isEn ? (
                                            <>
                                                <p className="text-[10px] uppercase tracking-wider text-[var(--muted)]">Zi Wei · stars in the Life palace</p>
                                                <p className="font-display text-lg font-bold text-[var(--navy)]">{reading.ziwei.mingGong.map(starLabelEn).join(" · ") || "Life palace empty"}</p>
                                                <p className="mt-1 text-xs text-[var(--muted)]">
                                                    {WUXING_JU_EN[reading.ziwei.wuxingJu] ?? reading.ziwei.wuxingJu} · Life ruler {starShort(reading.ziwei.mingZhu ?? "")} · Body ruler {starShort(reading.ziwei.shenZhu ?? "")}
                                                </p>
                                            </>
                                        ) : (
                                            <>
                                                <p className="font-serif-cn text-xl font-bold text-[var(--navy)]">{reading.ziwei.mingGong.join(" ") || "命宫空"}</p>
                                                <p className="mt-1 text-xs text-[var(--muted)]">
                                                    命宫 · {reading.ziwei.wuxingJu} · 命主{reading.ziwei.mingZhu} · 身主{reading.ziwei.shenZhu}
                                                </p>
                                            </>
                                        )}
                                        <div className="mt-2 flex flex-wrap gap-1.5">
                                            {reading.ziwei.patterns.map((p) => (
                                                <span key={p} title={isEn ? p : undefined} className="bg-[var(--mist-deep)] px-2 py-0.5 text-[11px] text-[var(--navy)]" style={{ borderRadius: 10 }}>{isEn ? patternEn(p) : p}</span>
                                            ))}
                                        </div>
                                        <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">{isEn ? reading.ziwei.emphasisEn : reading.ziwei.emphasis}</p>
                                    </div>
                                </div>
                            </div>

                            <div className="mt-4 grid gap-4 lg:grid-cols-2">
                                <div className="shunshi-panel">
                                    <h3 className="font-serif-cn text-sm font-bold text-[var(--navy)]">
                                        {isEn ? <>Eight Mansions kua · {reading.kua.kua} {trigramEn(reading.kua.trigram)}</> : <>八宅命卦 · {reading.kua.kua} {reading.kua.trigram}</>}
                                    </h3>
                                    <p className="mt-1 text-xs text-[var(--muted)]">{isEn ? <>{GROUP_EN[reading.kua.group] ?? reading.kua.group} · element {ELEMENT_EN[reading.kua.element]}</> : <>{reading.kua.group} · 五行{reading.kua.element}</>}</p>
                                    <ul className="mt-3 grid grid-cols-2 gap-1 text-xs">
                                        {reading.kua.directions.map((d) => (
                                            <li key={d.name} title={isEn ? BAZHAI_EN[d.name]?.meaning : d.meaning} className={`px-2 py-1.5 ${d.auspicious ? "bg-[color-mix(in_srgb,var(--gold)_16%,transparent)] text-[#7A5C14]" : "bg-white/60 text-[var(--muted)]"}`} style={{ borderRadius: 10 }}>
                                                {isEn ? <><b>{BAZHAI_EN[d.name]?.name ?? d.name}</b> · {DIRECTION_EN[d.direction] ?? d.direction}</> : <><b className="font-serif-cn">{d.name}</b> {d.direction}</>}
                                            </li>
                                        ))}
                                    </ul>
                                    <p className="mt-3 text-[11px] text-[var(--muted)]">
                                        {isEn
                                            ? <>Best direction: {DIRECTION_EN[reading.kua.directions[0].direction]} ({BAZHAI_EN[reading.kua.directions[0].name]?.name}) — {BAZHAI_EN[reading.kua.directions[0].name]?.meaning}. Green cells are your four good directions.</>
                                            : <>生气方 {reading.kua.directions[0].direction}：{reading.kua.directions[0].meaning}</>}
                                    </p>
                                </div>
                                <div className="shunshi-panel">
                                    <h3 className="mb-3 font-serif-cn text-sm font-bold text-[var(--navy)]">{isEn ? "Natal hexagram" : "本命卦（生辰起卦）"}</h3>
                                    <HexBlock hex={reading.natal.cast.primary} moving={reading.natal.cast.moving} />
                                    <p className="mt-3 text-xs text-[var(--muted)]">{isEn ? <>Plum Blossom (Meihua) casting from your birth moment · {lunarEn(reading.natal.target.lunar)}, {shichenEn(reading.natal.target.shichen)}</> : <>梅花易数 · {reading.natal.target.lunar} {reading.natal.target.shichen}</>}</p>
                                </div>
                            </div>
                        </section>

                        <section ref={guaRef} className="animate-rise scroll-mt-40">
                            <SectionTitle n="三" zh="卦 · 六十四卦方阵" en="Hexagram · the 8×8 field" />
                            <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr]">
                                <div className="shunshi-panel">
                                    <Grid64 marks={marks} selected={selected} onPick={(h) => setSelected(h.number)} />
                                    <p className="mt-3 text-[11px] text-[var(--muted)]">
                                        {isEn ? "Xiantian grid: row = upper, column = lower. Tap any cell for the judgement." : "先天八卦方阵：行为上卦，列为下卦。点任一卦查看卦辞。"}
                                    </p>
                                </div>
                                <div className="space-y-4">
                                    <div className="shunshi-panel">
                                        <h3 className="mb-3 font-serif-cn text-sm font-bold text-[var(--navy)]">
                                            {isEn ? <>Moment hexagram · {lunarEn(reading.moment.target.lunar)}, {shichenEn(reading.moment.target.shichen)}</> : <>当下卦 · {reading.moment.target.lunar} {reading.moment.target.shichen}</>}
                                        </h3>
                                        <HexBlock hex={reading.moment.cast.primary} moving={reading.moment.cast.moving} />
                                        {reading.moment.tiYong && <TiYongLine ty={reading.moment.tiYong} className="mt-3 text-sm" />}
                                        {reading.moment.cast.changed && <p className="mt-1 text-xs text-[var(--muted)]">{isEn ? <>Changes to → {hexagramEn(reading.moment.cast.changed.number).title}</> : <>之卦 → {reading.moment.cast.changed.fullName}</>}</p>}
                                        {reading.ask && <p className="mt-2 text-[11px] text-[var(--muted)]">{isEn
                                            ? <>Longitude {reading.ask.longitude.toFixed(2)}°: clock {reading.ask.clock} → true solar {reading.ask.trueSolar} ({shichenEn(reading.ask.shichen)}, {reading.ask.correctionMinutes > 0 ? "+" : ""}{reading.ask.correctionMinutes} min)</>
                                            : <>经度 {reading.ask.longitude.toFixed(2)}°：钟表 {reading.ask.clock} → 真太阳时 {reading.ask.trueSolar}（{reading.ask.shichen}，{reading.ask.correctionMinutes > 0 ? "+" : ""}{reading.ask.correctionMinutes} 分）</>}</p>}
                                    </div>
                                    {detail && selected !== reading.moment.cast.primary.number && (
                                        <div className="shunshi-panel">
                                            <h3 className="mb-3 font-serif-cn text-sm font-bold text-[var(--navy)]">{isEn ? `Looking · #${detail.number}` : `查看 · 第${detail.number}卦`}</h3>
                                            <HexBlock hex={detail} />
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div className="shunshi-panel mt-5">
                                <h3 className="font-serif-cn text-lg font-bold text-[var(--navy)]">{isEn ? "Cast · three coins" : "摇卦 · 三钱起卦"}</h3>
                                <p className="mb-4 mt-1 max-w-measure text-sm text-[var(--muted)]">
                                    {isEn
                                        ? "Hold the question in mind. Cast six times, bottom line first. Each plain side (yang) counts 3 and each inscribed side (yin) counts 2; a total of 9 (old yang ○) or 6 (old yin ×) is a moving line."
                                        : "心中默念所问之事，自下而上摇六次。背为三、字为二；老阳○、老阴×为动爻。"}
                                </p>
                                <CoinToss key={round} onComplete={onCast} />
                                {cast && <CastResult cast={cast} />}
                            </div>
                        </section>

                        <section ref={cupRef} className="animate-rise scroll-mt-40">
                            <SectionTitle n="四" zh="杯 · 打圣杯问行动" en="Cups · ask about the action" />
                            <div className="shunshi-panel">
                                <p className={`mb-5 border border-[var(--gold)]/35 bg-[color-mix(in_srgb,var(--navy)_6%,transparent)] p-4 text-sm ${isEn ? "" : "font-serif-cn"} leading-relaxed text-[var(--navy)]`} style={{ borderRadius: 10 }}>
                                    {isEn
                                        ? <>Ask silently: “If I act now — {reading.question || "this matter"} — is it sound?” Three “yes” throws in a row (one flat face up, one down) endorse it; a “laughing” throw (both flat up) means unclear; a “no” throw (both flat down) declines.</>
                                        : <>默念：「我现在去做 —— {reading.question || "所问之事"} —— 是否可行？」连得三圣杯为允；笑杯为未明；阴杯为否。</>}
                                </p>
                                <CupRitual key={round} onComplete={onCups} />
                                {cups?.meaning && <p className="mt-4 text-sm text-[var(--fg)]">{isEn && cups.outcome ? <><b>{CUP_OUTCOME_EN[cups.outcome].label}:</b> {CUP_OUTCOME_EN[cups.outcome].meaning}</> : <>{cups.label}：{cups.meaning}</>}</p>}
                            </div>
                        </section>

                        {final && cups?.outcome && (
                            <section ref={verdictRef} className="animate-rise scroll-mt-40">
                                <SectionTitle n="五" zh="断 · 行动 × 时机" en="Verdict · action × timing" />
                                <div className="grid gap-5 lg:grid-cols-[1fr_1.05fr]">
                                    <div className="relative overflow-hidden bg-[var(--ink)] p-7 text-white sm:p-8" style={{ borderRadius: 10 }}>
                                        <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[var(--gold)]/15 blur-3xl" />
                                        <p className="font-display text-xs uppercase tracking-[0.28em] text-[var(--gold)]">{isEn ? "Verdict" : final.english}</p>
                                        <h3 className={`mt-2 font-bold text-[var(--gold)] ${isEn ? "font-display text-3xl sm:text-4xl" : "font-serif-cn text-4xl sm:text-5xl"}`}>{isEn ? final.english ?? VERDICT_EN[final.key] : final.title}</h3>
                                        <p className="mt-4 max-w-measure text-sm leading-relaxed text-white/80">
                                            {isEn ? VERDICT_ADVICE_EN[`${cups.outcome}.${final.band}`] ?? final.english : final.advice}
                                        </p>
                                        <dl className="mt-6 grid grid-cols-2 gap-3 text-xs">
                                            <div className="bg-white/5 p-3" style={{ borderRadius: 10 }}>
                                                <dt className="text-white/45">{isEn ? "Action · cups" : "行 · 圣杯"}</dt>
                                                <dd className={`mt-1 text-lg ${isEn ? "" : "font-serif-cn"}`}>{isEn ? CUP_OUTCOME_EN[cups.outcome].label : cups.label}</dd>
                                            </div>
                                            <div className="bg-white/5 p-3" style={{ borderRadius: 10 }}>
                                                <dt className="text-white/45">{isEn ? "Timing score" : "时 · 时势分"}</dt>
                                                <dd className={`mt-1 text-lg ${isEn ? "" : "font-serif-cn"}`}>{isEn ? <>{BAND_EN[final.band]} ({reading.timing.score > 0 ? "+" : ""}{reading.timing.score})</> : <>{BAND_LABEL[final.band]}（{reading.timing.score > 0 ? "+" : ""}{reading.timing.score}）</>}</dd>
                                            </div>
                                        </dl>
                                        {cast && <p className="mt-5 text-xs leading-relaxed text-white/55">
                                            {isEn
                                                ? <>Cast hexagram: {hexagramEn(cast.primary.number).title}{cast.changed ? ` → ${hexagramEn(cast.changed.number).title}` : " (no moving lines)"}. {HEXAGRAMS_EN[cast.primary.number]?.divination}</>
                                                : <>所问之卦：{cast.primary.fullName}{cast.changed ? ` → ${cast.changed.fullName}` : "（静卦）"}。{cast.primary.divination}</>}
                                        </p>}
                                    </div>
                                    <div className="space-y-4">
                                        <Matrix action={cups.outcome} band={final.band} />
                                        <div className="shunshi-panel">
                                            <h3 className="mb-3 font-serif-cn text-sm font-bold text-[var(--navy)]">
                                                {isEn ? "How the timing score is made" : "时势构成"}
                                            </h3>
                                            <ul className="space-y-2 text-xs">
                                                {reading.timing.components.map((c) => (
                                                    <li key={c.source} className="flex gap-2">
                                                        <span className={`w-10 shrink-0 text-right tabular-nums ${c.score >= 0 ? "text-emerald-600" : "text-rose-600"}`}>{c.score > 0 ? "+" : ""}{c.score}</span>
                                                        <span className="w-10 shrink-0 text-[var(--muted)]">×{c.weight}</span>
                                                        <span><b>{isEn ? c.sourceEn : c.source}</b> {isEn ? c.detailEn : c.detail}</span>
                                                    </li>
                                                ))}
                                            </ul>
                                            <p className="mt-3 text-[11px] text-[var(--muted)]">
                                                {isEn ? <>Question topics: {reading.topicsEn.join(", ")} ({reading.palaces.map(palaceEn).join(", ")})</> : <>问题归入：{reading.topics.join("、")}（{reading.palaces.join("、")}）</>}
                                            </p>
                                        </div>
                                        {final.band !== "favourable" && reading.windows.length > 0 && (
                                            <div className="shunshi-panel">
                                                <h3 className="mb-3 font-serif-cn text-sm font-bold text-[var(--navy)]">
                                                    {isEn ? "Better windows in 30 days" : "未来三十日较佳窗口"}
                                                </h3>
                                                <ul className="space-y-1.5 text-xs">
                                                    {reading.windows.map((w) => (
                                                        <li key={w.date}><b>{w.date}</b> · {isEn ? <>{BAND_EN[w.band]} ({w.score > 0 ? "+" : ""}{w.score}) · {hexagramEn(w.hexagramNumber).title}</> : <>{BAND_LABEL[w.band]}（{w.score > 0 ? "+" : ""}{w.score}）· {w.hexagram}</>}</li>
                                                    ))}
                                                </ul>
                                            </div>
                                        )}
                                    </div>
                                </div>
                                <div className="mt-5 rounded-xl border border-[var(--gold)]/45 bg-[color-mix(in_srgb,var(--gold)_8%,white)] p-4" style={{ borderRadius: 10 }}>
                                    <p className="font-serif-cn text-sm font-bold text-[var(--navy)]">
                                        {isEn ? <>Re-asking discipline · {GATE_EN}</> : "初筮告，再三渎 — 再问之戒"}
                                    </p>
                                    <p className="mt-1.5 text-xs leading-relaxed text-[var(--muted)]">
                                        {isEn
                                            ? "The first divination answers; repeated asking is importunity. Before asking the same question again: reflect on this verdict, confirm the facts or timing have materially changed, and wait a day. A new question is always welcome."
                                            : "初筮告，再三渎，渎则不告。同一事再问之前，须先三思此断，确认事实时势确有变化，并隔日再卜。另问一事，随时可以。"}
                                    </p>
                                    {gateMs > 0 && (
                                        <p className="mt-2 text-xs font-semibold text-rose-700">
                                            {isEn ? "Same question re-opens in " : "同一事可再问："}{formatRemaining(gateMs)}
                                        </p>
                                    )}
                                    {gateOpen && (
                                        <div className="mt-3 space-y-3 border-t border-[var(--gold)]/30 pt-3">
                                            <label className="flex items-start gap-2.5 text-xs leading-relaxed text-[var(--fg)]">
                                                <input type="checkbox" checked={gateAck} onChange={(e) => setGateAck(e.target.checked)}
                                                    className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--navy)]" />
                                                <span>{isEn
                                                    ? "I have reflected on this verdict, and the facts, the action, or the timing have genuinely changed — not just the wording."
                                                    : "我已三思此断，且事实、所行之事或时势确有变化，并非只改换字句。"}</span>
                                            </label>
                                            <button type="button" onClick={proceedDespiteGate} disabled={!gateAck}
                                                className="shunshi-btn-ghost text-xs disabled:cursor-not-allowed disabled:opacity-40">
                                                {isEn ? "Confirm changed circumstances and recast" : "确认情形已变，重新起卦"}
                                            </button>
                                        </div>
                                    )}
                                </div>
                                <div className="mt-4 flex flex-wrap gap-3">
                                    <button type="button" onClick={() => gateMs > 0 ? setGateOpen((v) => !v) : recastCoins()}
                                        className="shunshi-btn-ghost">
                                        {isEn ? "Recast coins & cups" : "重新摇卦掷杯"}
                                    </button>
                                    <button type="button" onClick={resetQuestion} className="px-4 py-2 text-sm text-[var(--muted)] hover:text-[var(--navy)]">
                                        {isEn ? "Ask another question" : "另问一事"}
                                    </button>
                                </div>
                                <p className="mt-8 max-w-measure text-[11px] leading-relaxed text-[var(--muted)]">
                                    {isEn
                                        ? "Shunshi is a mirror for reflection and decisions, not prophecy. The timing score combines three parts at fixed weights — the moment hexagram (you vs. the matter), the Zi Wei year/month/day/hour transformations, and what your Bazi day master favours — all listed above. Coins and cups use your browser's cryptographic randomness."
                                        : "顺势为自省与决策辅助工具，非预言。时势分由当下卦体用、紫微流年月日时四化与八字日主喜忌按固定权重合成，所有成分如上列出；圣杯与摇卦使用浏览器密码学随机数。"}
                                </p>
                            </section>
                        )}

                        <section ref={factorsRef} className="animate-rise scroll-mt-40">
                            <SectionTitle n="六" zh="因 · 一命二相三风水四积阴德五读书" en="Factors · what you can still move" />
                            <FiveFactors reading={reading} onFactors={setFactorSummary} />
                        </section>

                        {final && cast && cups && (
                            <section ref={synthesisRef} className="animate-rise scroll-mt-40">
                                <SectionTitle n="七" zh="合 · 综合解读" en="Synthesis · integrated interpretation" />
                                <Interpretation request={readBody.current} castValues={cast.values} throws={cups.throws}
                                    factors={factorSummary} round={cups} />
                            </section>
                        )}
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
        <div className="mb-5 flex flex-wrap items-end gap-3 border-b border-[var(--border)] pb-3">
            <span className="font-serif-cn text-sm font-bold text-[var(--gold)]">{locale === "en" ? NUM_EN[n] ?? n : n}</span>
            <h2 className="font-serif-cn text-2xl font-bold tracking-wide text-[var(--navy)] sm:text-3xl">{label}</h2>
            {locale !== "en" && <span className="mb-1 hidden text-xs tracking-wide text-[var(--muted)] sm:inline">{en}</span>}
        </div>
    );
}

function TiYongLine({ ty, className, dash }: { ty: { relation: string; ti: string; yong: string; reading: string }; className?: string; dash?: boolean }) {
    const { locale } = useLocale();
    const ti = TRIGRAMS[ty.ti as keyof typeof TRIGRAMS], yong = TRIGRAMS[ty.yong as keyof typeof TRIGRAMS];
    if (locale === "en") {
        const e = TIYONG_EN[ty.relation];
        return <p className={className}><b className="text-[var(--fg)]">{e?.relation ?? ty.relation}</b> (you: {trigramEn(ty.ti)}, {ELEMENT_EN[ti.element]} · the matter: {trigramEn(ty.yong)}, {ELEMENT_EN[yong.element]}){dash ? " — " : " "}{e?.reading ?? ty.reading}</p>;
    }
    return <p className={className}><b className="text-[var(--fg)]">{ty.relation}</b>（体{ty.ti}{ti.element} · 用{ty.yong}{yong.element}）{dash ? "— " : ""}{ty.reading}</p>;
}

function HexBlock({ hex, moving = [] }: { hex: Hexagram; moving?: number[] }) {
    const { locale } = useLocale();
    const en = locale === "en" ? HEXAGRAMS_EN[hex.number] : undefined;
    if (en) {
        return (
            <div className="flex gap-4">
                <HexLines hex={hex} moving={moving} size={64} />
                <div className="min-w-0">
                    <p className="font-display text-xl font-bold text-[var(--navy)]">{hex.glyph} {en.name}</p>
                    <p className="text-[11px] text-[var(--muted)]">#{hex.number} {en.pinyin} · {trigramEn(hex.upper)} over {trigramEn(hex.lower)}{moving.length ? ` · moving line${moving.length > 1 ? "s" : ""} ${moving.join(", ")}` : ""}</p>
                    <p className="mt-1 text-sm italic text-[var(--fg)]">“{en.judgement}”</p>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">Ni Haixia: {en.ni} {en.divination}</p>
                </div>
            </div>
        );
    }
    return (
        <div className="flex gap-4">
            <HexLines hex={hex} moving={moving} size={64} />
            <div className="min-w-0">
                <p className="font-serif-cn text-xl font-bold text-[var(--navy)]">{hex.glyph} {hex.fullName}</p>
                <p className="text-[11px] text-[var(--muted)]">第{hex.number}卦 · {TRIGRAMS[hex.upper].nature}上{TRIGRAMS[hex.lower].nature}下{moving.length ? ` · 动爻 ${moving.join("、")}` : ""}</p>
                <p className="mt-1 font-serif-cn text-sm text-[var(--fg)]">「{hex.judgement}」</p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">倪师：{hex.niInterpretation}。{hex.divination}</p>
            </div>
        </div>
    );
}

function CastResult({ cast }: { cast: Cast }) {
    const ty = tiYong(cast);
    const { locale } = useLocale();
    if (locale === "en") {
        const t = (n: number) => hexagramEn(n).title;
        return (
            <div className="mt-6 grid gap-5 border-t border-[var(--border)] pt-5 md:grid-cols-2">
                <div>
                    <p className="mb-2 text-xs font-semibold tracking-wide text-rose-700">Primary · where things stand</p>
                    <HexBlock hex={cast.primary} moving={cast.moving} />
                </div>
                <div>
                    <p className="mb-2 text-xs font-semibold tracking-wide text-emerald-700">{cast.changed ? "Changed · where it is heading" : "Still · no moving lines"}</p>
                    {cast.changed ? <HexBlock hex={cast.changed} /> : <p className="text-sm text-[var(--muted)]">All six lines are still: read the primary hexagram’s judgement.</p>}
                </div>
                <div className="text-xs text-[var(--muted)] md:col-span-2">
                    {ty ? <TiYongLine ty={ty} dash /> : null}
                    <p className="mt-1">Nuclear {t(cast.nuclear.number)} · Opposite {t(cast.opposite.number)} · Reversed {t(cast.reversed.number)}</p>
                </div>
            </div>
        );
    }
    return (
        <div className="mt-6 grid gap-5 border-t border-[var(--border)] pt-5 md:grid-cols-2">
            <div>
                <p className="mb-2 text-xs font-semibold tracking-wide text-rose-700">本卦 · 事之现状</p>
                <HexBlock hex={cast.primary} moving={cast.moving} />
            </div>
            <div>
                <p className="mb-2 text-xs font-semibold tracking-wide text-emerald-700">{cast.changed ? "变卦 · 事之走向" : "静卦 · 无变"}</p>
                {cast.changed ? <HexBlock hex={cast.changed} /> : <p className="text-sm text-[var(--muted)]">六爻皆静，以本卦卦辞为断。</p>}
            </div>
            <div className="text-xs text-[var(--muted)] md:col-span-2">
                {ty ? <TiYongLine ty={ty} dash /> : null}
                <p className="mt-1">互卦 {cast.nuclear.fullName} · 错卦 {cast.opposite.fullName} · 综卦 {cast.reversed.fullName}</p>
            </div>
        </div>
    );
}

const ACTIONS = [
    { key: "endorsed", label: "允 · 三圣杯", en: "Endorsed" },
    { key: "unclear", label: "未明 · 笑杯", en: "Unclear" },
    { key: "declined", label: "否 · 阴杯", en: "Declined" },
] as const;
const BAND_SHORT_EN: Record<TimingBand, string> = { favourable: "Favourable", neutral: "Neutral", unfavourable: "Not yet" };
const BANDS: TimingBand[] = ["favourable", "neutral", "unfavourable"];

function Matrix({ action, band }: { action: "endorsed" | "unclear" | "declined"; band: TimingBand }) {
    const { locale } = useLocale();
    const isEn = locale === "en";
    return (
        <div className="shunshi-panel">
            <h3 className="mb-3 font-serif-cn text-sm font-bold text-[var(--navy)]">{isEn ? "Action × Timing matrix" : "行动 × 时机 矩阵"}</h3>
            <div className="grid grid-cols-[72px_repeat(3,minmax(0,1fr))] gap-1 text-center text-[11px]">
                <div />
                {BANDS.map((b) => <div key={b} className="py-1 font-semibold text-[var(--muted)]">{isEn ? BAND_SHORT_EN[b] : BAND_LABEL[b]}</div>)}
                {ACTIONS.map((a) => (
                    <Row key={a.key} label={isEn ? a.en : a.label} cells={BANDS.map((b) => ({ v: VERDICT_GRID[a.key][b], on: a.key === action && b === band }))} en={isEn} />
                ))}
            </div>
        </div>
    );
}

function Row({ label, cells, en }: { label: string; cells: Array<{ v: { title: string; english: string }; on: boolean }>; en?: boolean }) {
    return (
        <>
            <div className="flex items-center justify-end pr-1 font-semibold text-[var(--muted)]">{label}</div>
            {cells.map((c, i) => (
                <div key={i}
                    className={`border px-1 py-2 font-serif-cn ${c.on ? "border-[var(--gold)] text-sm font-bold" : "border-[var(--border)] text-[var(--muted)]"}`}
                    style={{ borderRadius: 10, ...(c.on ? { background: NAVY, color: GOLD } : {}) }}>
                    {en ? c.v.english : c.v.title}
                </div>
            ))}
        </>
    );
}
