"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocale } from "@/components/LocaleProvider";
import type { FactorSummary } from "@/lib/divination/interpret";

const ERROR_MARK = "\n\n\u2063ERROR:";

const ERRORS: Record<string, { zh: string; en: string }> = {
    refusal: { zh: "模型未能就此问题作答。可换一种问法再试。", en: "The model declined to interpret this question. Try rephrasing it." },
    truncated: { zh: "解读过长被截断。", en: "The interpretation was cut short." },
    busy: { zh: "解读服务繁忙，请稍后再试。", en: "The interpretation service is busy — try again shortly." },
    config: { zh: "解读服务配置有误（API 密钥）。", en: "The interpretation service is misconfigured (API key)." },
    failed: { zh: "解读中断，请重试。", en: "The interpretation was interrupted — please retry." },
    aborted: { zh: "已停止。", en: "Stopped." },
};

/** Minimal, safe Markdown → React: ##/### headings, -/1. lists, **bold**, *italic*. No HTML is ever injected. */
function inline(s: string, key: string): ReactNode[] {
    const out: ReactNode[] = [];
    const re = /\*\*(.+?)\*\*|\*(.+?)\*/g;
    let last = 0, m: RegExpExecArray | null, i = 0;
    while ((m = re.exec(s))) {
        if (m.index > last) out.push(s.slice(last, m.index));
        out.push(m[1] !== undefined
            ? <b key={`${key}-${i++}`} className="text-[var(--navy)]">{m[1]}</b>
            : <i key={`${key}-${i++}`}>{m[2]}</i>);
        last = m.index + m[0].length;
    }
    if (last < s.length) out.push(s.slice(last));
    return out;
}

export function Markdown({ text }: { text: string }) {
    const blocks: ReactNode[] = [];
    let list: { ordered: boolean; items: string[] } | null = null;
    const flush = () => {
        if (!list) return;
        const k = `l${blocks.length}`;
        const items = list.items.map((it, j) => <li key={j} className="pl-1">{inline(it, `${k}-${j}`)}</li>);
        blocks.push(list.ordered
            ? <ol key={k} className="ml-5 list-decimal space-y-1.5">{items}</ol>
            : <ul key={k} className="ml-5 list-disc space-y-1.5 marker:text-[var(--gold)]">{items}</ul>);
        list = null;
    };
    for (const raw of text.split("\n")) {
        const line = raw.trimEnd();
        const h = /^#{2,4}\s+(.*)$/.exec(line);
        const ul = /^\s*[-*•]\s+(.*)$/.exec(line);
        const ol = /^\s*\d+[.)、]\s+(.*)$/.exec(line);
        if (ul || ol) {
            const ordered = Boolean(ol);
            if (list && list.ordered !== ordered) flush();
            list ??= { ordered, items: [] };
            list.items.push((ul ?? ol)![1]);
            continue;
        }
        flush();
        if (!line.trim()) continue;
        const k = `b${blocks.length}`;
        if (h) blocks.push(<h3 key={k} className="mt-6 border-b border-[var(--border)] pb-1.5 font-serif-cn text-lg font-bold text-[var(--navy)] first:mt-0">{inline(h[1], k)}</h3>);
        else blocks.push(<p key={k} className="leading-relaxed">{inline(line, k)}</p>);
    }
    flush();
    return <div className="space-y-3 text-[15px] text-[var(--fg)]">{blocks}</div>;
}

type Status = "idle" | "loading" | "streaming" | "done" | "error";

/**
 * 七 · 综合解读 — sends the question and the completed reading to /api/divination/interpret and
 * streams the integrated recommendation. `request` is the birth body the reading was made from.
 */
export function Interpretation({ request, castValues, throws, factors, round }: {
    request: Record<string, unknown> | null;
    castValues: number[] | undefined;
    throws: string[];
    factors: FactorSummary[];
    round: unknown;
}) {
    const { locale } = useLocale();
    const en = locale === "en";
    const [available, setAvailable] = useState<boolean | null>(null);
    const [status, setStatus] = useState<Status>("idle");
    const [text, setText] = useState("");
    const [error, setError] = useState<string | null>(null);
    const abort = useRef<AbortController | null>(null);

    useEffect(() => {
        fetch("/api/divination/interpret").then((r) => r.json()).then((j) => setAvailable(Boolean(j.available))).catch(() => setAvailable(false));
    }, []);
    // A new cast, new cups or a new question invalidates the previous interpretation.
    useEffect(() => {
        abort.current?.abort();
        setStatus("idle"); setText(""); setError(null);
    }, [round]);
    useEffect(() => () => abort.current?.abort(), []);

    async function run() {
        if (!request || !castValues) return;
        abort.current?.abort();
        const ctrl = new AbortController();
        abort.current = ctrl;
        setStatus("loading"); setText(""); setError(null);
        try {
            const r = await fetch("/api/divination/interpret", {
                method: "POST", headers: { "Content-Type": "application/json" }, signal: ctrl.signal,
                body: JSON.stringify({ ...request, castValues, throws, factors, locale }),
            });
            if (!r.ok || !r.body) {
                const j = await r.json().catch(() => null);
                throw new Error(j?.error ?? `HTTP ${r.status}`);
            }
            const reader = r.body.getReader();
            const decoder = new TextDecoder();
            let acc = "";
            for (;;) {
                const { done, value } = await reader.read();
                if (done) break;
                acc += decoder.decode(value, { stream: true });
                const cut = acc.indexOf(ERROR_MARK);
                setText(cut === -1 ? acc : acc.slice(0, cut));
                setStatus("streaming");
            }
            const cut = acc.indexOf(ERROR_MARK);
            if (cut !== -1) {
                const code = acc.slice(cut + ERROR_MARK.length).trim();
                const e = ERRORS[code] ?? ERRORS.failed;
                setError(en ? e.en : e.zh);
                setStatus(cut > 0 ? "done" : "error");
            } else {
                setStatus(acc.trim() ? "done" : "error");
                if (!acc.trim()) setError(en ? ERRORS.failed.en : ERRORS.failed.zh);
            }
        } catch (err) {
            if (ctrl.signal.aborted) return;
            setError(err instanceof Error ? err.message : String(err));
            setStatus("error");
        }
    }

    const busy = status === "loading" || status === "streaming";
    if (available === false) {
        return (
            <p className="border border-dashed border-[var(--border)] p-5 text-sm text-[var(--muted)]" style={{ borderRadius: 10 }}>
                {en
                    ? "The integrated interpretation is not switched on for this deployment (no model API key configured). Every stage above is still complete on its own."
                    : "本站尚未开启综合解读（未配置模型 API 密钥）。以上六阶各自完整可用。"}
            </p>
        );
    }

    return (
        <div className="space-y-4">
            <div className="relative overflow-hidden bg-[var(--ink)] p-6 text-white sm:p-7" style={{ borderRadius: 10 }}>
                <div className="pointer-events-none absolute -left-10 -top-16 h-48 w-48 rounded-full bg-[var(--gold)]/15 blur-3xl" />
                <p className={`text-[var(--gold)] ${en ? "font-display text-2xl font-bold" : "font-serif-cn text-2xl font-bold tracking-wider"}`}>
                    {en ? "Question · Charts · Hexagrams · Cups · Verdict · Factors" : "一问 二命 三卦 四杯 五断 六因"}
                </p>
                <p className="mt-3 max-w-measure text-sm leading-relaxed text-white/70">
                    {en
                        ? "Read all six stages together against your original question: where they agree, where they pull apart, and what to do — with dates from your favourable windows."
                        : "以所问为纲，合观六阶：何处互证、何处相左，以及当下该怎么做——并据有利窗口给出时间。"}
                </p>
                <div className="mt-5 flex flex-wrap items-center gap-3">
                    <button type="button" onClick={run} disabled={busy || available === null || !castValues}
                        className="bg-[var(--gold)] px-5 py-2.5 text-sm font-bold text-[var(--ink)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
                        style={{ borderRadius: 6 }}>
                        {busy ? (en ? "Interpreting…" : "解读中…") : status === "done" ? (en ? "Interpret again" : "重新解读") : (en ? "Integrated interpretation" : "综合解读")}
                    </button>
                    {busy && (
                        <button type="button" onClick={() => { abort.current?.abort(); setStatus(text ? "done" : "idle"); }}
                            className="text-xs text-white/60 underline-offset-2 hover:text-white hover:underline">
                            {en ? "Stop" : "停止"}
                        </button>
                    )}
                </div>
                <p className="mt-4 max-w-measure text-[11px] leading-relaxed text-white/45">
                    {en
                        ? "Sends your question and the derived reading (pillars, palaces, hexagrams, cups, scores) to Anthropic's Claude API. Your birth date, time and birthplace are not sent, and nothing is stored."
                        : "将您的问题与推算结果（四柱、宫位、卦象、圣杯、各项分数）发送至 Anthropic Claude API；出生日期、时间与出生地不外传，亦不留存。"}
                </p>
            </div>

            {(status !== "idle" || error) && (
                <div className="border border-[var(--border)] bg-white p-6 sm:p-7" style={{ borderRadius: 10 }} aria-live="polite" aria-busy={busy}>
                    {status === "loading" && !text && (
                        <p className="animate-pulse text-sm text-[var(--muted)]">
                            {en ? "Weighing the six stages against your question… (this can take up to a minute)" : "正在以所问合观六阶……（约需一分钟）"}
                        </p>
                    )}
                    {text && <Markdown text={text} />}
                    {error && <p className="mt-4 text-sm text-red-700">{error}</p>}
                </div>
            )}
        </div>
    );
}
