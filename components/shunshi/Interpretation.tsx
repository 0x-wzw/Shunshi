"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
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
    badkey: { zh: "Anthropic 拒绝了此 API 密钥，请检查后重新输入。", en: "Anthropic rejected that API key — check it and enter it again." },
    "ownkey-rejected": { zh: "Anthropic 拒绝了此请求（账户额度或模型权限？）。", en: "Anthropic rejected the request on your key (credit balance or model access?)." },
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

interface AccessStatus { ownKey: boolean; subscription: boolean; free: number; subscribeUrl: string | null }
type Mode = "own-key" | "pass" | "free";

const KEY_STORE = "shunshi.anthropic-key";
const PASS_STORE = "shunshi.interpret-pass";
const KEY_RE = /^sk-ant-[A-Za-z0-9_-]{20,250}$/;

function readStore(k: string): { value: string; remembered: boolean } {
    try {
        const l = localStorage.getItem(k); if (l) return { value: l, remembered: true };
        const s = sessionStorage.getItem(k); if (s) return { value: s, remembered: false };
    } catch { /* storage unavailable */ }
    return { value: "", remembered: false };
}
function writeStore(k: string, v: string, remember: boolean) {
    try {
        localStorage.removeItem(k); sessionStorage.removeItem(k);
        if (v) (remember ? localStorage : sessionStorage).setItem(k, v);
    } catch { /* storage unavailable */ }
}

/** Own key or subscription pass, chosen and kept in this browser only. */
function useAccess() {
    const [status, setStatus] = useState<AccessStatus | null>(null);
    const [ownKey, setOwnKey] = useState("");
    const [pass, setPass] = useState("");
    const [passExpires, setPassExpires] = useState<number | null>(null);

    const checkPass = useCallback(async (code: string) => {
        const r = await fetch("/api/divination/interpret", { headers: code ? { "x-shunshi-pass": code } : {}, cache: "no-store" });
        const j = await r.json();
        setStatus({ ownKey: j.ownKey, subscription: j.subscription, free: j.free, subscribeUrl: j.subscribeUrl });
        return j.pass as { valid: boolean; expires?: number; reason?: string } | undefined;
    }, []);

    useEffect(() => {
        const k = readStore(KEY_STORE).value;
        const p = readStore(PASS_STORE).value;
        if (k) setOwnKey(k);
        checkPass(p).then((v) => {
            if (p && v?.valid) { setPass(p); setPassExpires(v.expires ?? null); }
            else if (p) writeStore(PASS_STORE, "", false);
        }).catch(() => setStatus({ ownKey: true, subscription: false, free: 0, subscribeUrl: null }));
    }, [checkPass]);

    const mode: Mode | null = ownKey ? "own-key" : pass ? "pass" : status && status.free > 0 ? "free" : null;
    return {
        status, mode, ownKey, pass, passExpires,
        saveKey(k: string, remember: boolean) { writeStore(KEY_STORE, k, remember); setOwnKey(k); },
        forgetKey() { writeStore(KEY_STORE, "", false); setOwnKey(""); },
        async savePass(code: string) {
            const v = await checkPass(code);
            if (!v?.valid) return v?.reason ?? "invalid";
            writeStore(PASS_STORE, code, true); setPass(code); setPassExpires(v.expires ?? null);
            return null;
        },
        forgetPass() { writeStore(PASS_STORE, "", false); setPass(""); setPassExpires(null); },
        headers(): Record<string, string> {
            if (ownKey) return { "x-shunshi-anthropic-key": ownKey };
            if (pass) return { "x-shunshi-pass": pass };
            return {};
        },
    };
}

const PASS_REASON: Record<string, { zh: string; en: string }> = {
    expired: { zh: "此订阅码已到期。", en: "That pass has expired." },
    revoked: { zh: "此订阅码已停用。", en: "That pass has been revoked." },
    disabled: { zh: "本站未开放订阅。", en: "Subscriptions are not offered here." },
    invalid: { zh: "订阅码无效。", en: "That pass code is not valid." },
    malformed: { zh: "订阅码无效。", en: "That pass code is not valid." },
};

function AccessPanel({ access, en, onDone }: { access: ReturnType<typeof useAccess>; en: boolean; onDone: () => void }) {
    const st = access.status;
    const [tab, setTab] = useState<"key" | "sub">(st?.subscription && !access.ownKey ? "sub" : "key");
    const [key, setKey] = useState("");
    const [remember, setRemember] = useState(false);
    const [code, setCode] = useState("");
    const [msg, setMsg] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const tabBtn = (t: "key" | "sub", label: string) => (
        <button type="button" onClick={() => { setTab(t); setMsg(null); }}
            className={`px-4 py-2 text-sm font-semibold transition ${tab === t ? "bg-[var(--gold)] text-[var(--ink)]" : "bg-white/10 text-white/80 hover:bg-white/15"}`}
            style={{ borderRadius: 6 }} aria-pressed={tab === t}>{label}</button>
    );
    return (
        <div className="mt-5 border border-white/15 bg-white/5 p-4 sm:p-5" style={{ borderRadius: 8 }}>
            <div className="flex flex-wrap gap-2">
                {tabBtn("key", en ? "Use my own API key" : "使用自己的 API 密钥")}
                {st?.subscription && tabBtn("sub", en ? "Subscribe · use our key" : "订阅 · 使用本站密钥")}
            </div>
            {tab === "key" ? (
                <form className="mt-4 space-y-3" onSubmit={(e) => {
                    e.preventDefault();
                    const k = key.trim();
                    if (!KEY_RE.test(k)) { setMsg(en ? "An Anthropic API key starts with sk-ant-." : "Anthropic API 密钥应以 sk-ant- 开头。"); return; }
                    access.saveKey(k, remember); setKey(""); setMsg(null); onDone();
                }}>
                    <label className="block text-xs text-white/70" htmlFor="shunshi-own-key">
                        {en ? "Anthropic API key — you pay Anthropic directly, a few cents per interpretation." : "Anthropic API 密钥——费用直接由您的 Anthropic 账户支付，每次约数美分。"}
                    </label>
                    <input id="shunshi-own-key" type="password" autoComplete="off" spellCheck={false} value={key}
                        onChange={(e) => setKey(e.target.value)} placeholder="sk-ant-…"
                        className="w-full border border-white/20 bg-black/30 px-3 py-2 font-mono text-sm text-white placeholder:text-white/30 focus:border-[var(--gold)] focus:outline-none"
                        style={{ borderRadius: 6 }} />
                    <label className="flex items-center gap-2 text-xs text-white/70">
                        <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="accent-[var(--gold)]" />
                        {en ? "Remember on this device (otherwise forgotten when the tab closes)" : "在此设备上记住（否则关闭标签页即清除）"}
                    </label>
                    <div className="flex flex-wrap items-center gap-3">
                        <button type="submit" className="bg-[var(--gold)] px-4 py-2 text-sm font-bold text-[var(--ink)] hover:brightness-110" style={{ borderRadius: 6 }}>
                            {en ? "Use this key" : "使用此密钥"}
                        </button>
                        <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noopener noreferrer" className="text-xs text-[var(--gold)] underline-offset-2 hover:underline">
                            {en ? "Get a key at console.anthropic.com" : "在 console.anthropic.com 获取密钥"}
                        </a>
                    </div>
                    <p className="text-[11px] leading-relaxed text-white/45">
                        {en
                            ? "Kept only in this browser. Sent with each interpretation request to our server, used for that one call to Anthropic and discarded — never logged or stored."
                            : "密钥只保存在本浏览器。每次解读随请求发送至本站服务器，仅用于该次调用 Anthropic，用后即弃，不记录、不存储。"}
                    </p>
                </form>
            ) : (
                <form className="mt-4 space-y-3" onSubmit={async (e) => {
                    e.preventDefault();
                    setBusy(true); setMsg(null);
                    const reason = await access.savePass(code.trim()).catch(() => "invalid");
                    setBusy(false);
                    if (reason) { const m = PASS_REASON[reason] ?? PASS_REASON.invalid; setMsg(en ? m.en : m.zh); return; }
                    setCode(""); onDone();
                }}>
                    <p className="text-sm text-white/80">
                        {en
                            ? "Subscribers use the Shunshi key — no Anthropic account needed. After subscribing you receive a pass code; enter it below."
                            : "订阅后使用本站密钥，无需 Anthropic 账户。订阅完成后您会收到一个订阅码，在下方输入即可。"}
                    </p>
                    {st?.subscribeUrl && (
                        <a href={st.subscribeUrl} target="_blank" rel="noopener noreferrer"
                            className="inline-block bg-[var(--gold)] px-4 py-2 text-sm font-bold text-[var(--ink)] hover:brightness-110" style={{ borderRadius: 6 }}>
                            {en ? "Subscribe" : "立即订阅"}
                        </a>
                    )}
                    <label className="block text-xs text-white/70" htmlFor="shunshi-pass">{en ? "I have a pass code" : "我已有订阅码"}</label>
                    <div className="flex flex-wrap gap-2">
                        <input id="shunshi-pass" autoComplete="off" spellCheck={false} value={code} onChange={(e) => setCode(e.target.value)} placeholder="SS1.…"
                            className="min-w-0 flex-1 border border-white/20 bg-black/30 px-3 py-2 font-mono text-sm text-white placeholder:text-white/30 focus:border-[var(--gold)] focus:outline-none"
                            style={{ borderRadius: 6 }} />
                        <button type="submit" disabled={busy || !code.trim()} className="bg-white/15 px-4 py-2 text-sm font-semibold text-white hover:bg-white/20 disabled:opacity-50" style={{ borderRadius: 6 }}>
                            {busy ? "…" : en ? "Activate" : "启用"}
                        </button>
                    </div>
                </form>
            )}
            {msg && <p className="mt-3 text-sm text-red-300" role="alert">{msg}</p>}
        </div>
    );
}

/**
 * 七 · 综合解读 — sends the question and the completed reading to /api/divination/interpret and
 * streams the integrated recommendation. `request` is the birth body the reading was made from.
 * Paid for by the visitor's own Anthropic key, or by the deployment's key with a subscription pass.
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
    const access = useAccess();
    const [choosing, setChoosing] = useState(false);
    const [status, setStatus] = useState<Status>("idle");
    const [text, setText] = useState("");
    const [error, setError] = useState<string | null>(null);
    const abort = useRef<AbortController | null>(null);

    // A new cast, new cups or a new question invalidates the previous interpretation.
    useEffect(() => {
        abort.current?.abort();
        setStatus("idle"); setText(""); setError(null);
    }, [round]);
    useEffect(() => () => abort.current?.abort(), []);

    async function run() {
        if (!request || !castValues) return;
        if (!access.mode) { setChoosing(true); return; }
        abort.current?.abort();
        const ctrl = new AbortController();
        abort.current = ctrl;
        setStatus("loading"); setText(""); setError(null);
        try {
            const r = await fetch("/api/divination/interpret", {
                method: "POST", headers: { "Content-Type": "application/json", ...access.headers() }, signal: ctrl.signal,
                body: JSON.stringify({ ...request, castValues, throws, factors, locale }),
            });
            if (!r.ok || !r.body) {
                const j = await r.json().catch(() => null);
                if (j?.code === "badkey") access.forgetKey();
                if (typeof j?.code === "string" && /^pass-(expired|revoked|invalid|malformed|disabled)$/.test(j.code)) access.forgetPass();
                if (r.status === 401 || r.status === 402 || j?.code === "badkey") setChoosing(true);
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
                if (code === "badkey") { access.forgetKey(); setChoosing(true); }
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
    const expiry = access.passExpires ? new Date(access.passExpires * 1000).toISOString().slice(0, 10) : "";
    const modeLabel = access.mode === "own-key"
        ? (en ? `Using your API key ····${access.ownKey.slice(-4)}` : `使用您的 API 密钥 ····${access.ownKey.slice(-4)}`)
        : access.mode === "pass" ? (en ? `Subscriber · until ${expiry}` : `订阅中 · 至 ${expiry}`)
        : access.mode === "free" ? (en ? `Free trial · ${access.status?.free}/hour` : `免费试用 · 每小时 ${access.status?.free} 次`)
        : null;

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
                    <button type="button" onClick={run} disabled={busy || !access.status || !castValues}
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
                    {access.status && (
                        <span className="flex flex-wrap items-center gap-2 text-xs text-white/60">
                            {modeLabel && <span className="border border-white/20 px-2 py-1" style={{ borderRadius: 999 }}>{modeLabel}</span>}
                            <button type="button" onClick={() => setChoosing((v) => !v)} className="text-[var(--gold)] underline-offset-2 hover:underline">
                                {modeLabel ? (en ? "Change" : "更改") : (en ? "API key or subscription" : "API 密钥或订阅")}
                            </button>
                            {access.mode === "own-key" && (
                                <button type="button" onClick={access.forgetKey} className="hover:text-white hover:underline">{en ? "Forget key" : "清除密钥"}</button>
                            )}
                            {access.mode === "pass" && (
                                <button type="button" onClick={access.forgetPass} className="hover:text-white hover:underline">{en ? "Remove pass" : "移除订阅码"}</button>
                            )}
                        </span>
                    )}
                </div>
                {access.status && (choosing || !access.mode) && (
                    <AccessPanel access={access} en={en} onDone={() => setChoosing(false)} />
                )}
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
