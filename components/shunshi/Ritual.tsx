"use client";

import { useState } from "react";
import { coinLine, type LineValue } from "@/lib/iching";
import { useLocale } from "@/components/LocaleProvider";
import { classifyThrow, evaluateShengbei, MAX_THROWS, randomThrow, type CupThrow, type ShengbeiResult } from "@/lib/divination/shengbei";

function randomCoins(): [boolean, boolean, boolean] {
    const b = new Uint8Array(3);
    globalThis.crypto.getRandomValues(b);
    return [(b[0] & 1) === 1, (b[1] & 1) === 1, (b[2] & 1) === 1];
}

const LINE_NAME: Record<LineValue, string> = { 6: "老阴 ×", 7: "少阳", 8: "少阴", 9: "老阳 ○" };
const LINE_NAME_EN: Record<LineValue, string> = { 6: "old yin × (moving)", 7: "young yang", 8: "young yin", 9: "old yang ○ (moving)" };
const LINE_ZH = ["初", "二", "三", "四", "五", "上"];
const LINE_EN = ["1st (bottom)", "2nd", "3rd", "4th", "5th", "6th (top)"];
const THROW_EN: Record<CupThrow, string> = { 圣杯: "Yes", 笑杯: "Laughing", 阴杯: "No" };

/** 三钱摇卦: six throws, bottom line first. 背 counts 3, 字 counts 2 (火珠林). */
export function CoinToss({ onComplete, disabled }: { onComplete: (values: LineValue[]) => void; disabled?: boolean }) {
    const [values, setValues] = useState<LineValue[]>([]);
    const [coins, setCoins] = useState<[boolean, boolean, boolean] | null>(null);
    const [spin, setSpin] = useState(0);
    const en = useLocale().locale === "en";

    function toss() {
        if (values.length >= 6) return;
        const c = randomCoins();
        setSpin((s) => s + 1);
        setCoins(c);
        const next = [...values, coinLine(c)];
        setValues(next);
        if (next.length === 6) onComplete(next);
    }

    return (
        <div>
            <div className="flex flex-wrap items-center gap-3" aria-live="polite">
                {[0, 1, 2].map((i) => (
                    <div key={`${spin}-${i}`} className={`flex h-14 w-14 items-center justify-center border-2 border-[#8A6D2B] font-serif-cn text-lg font-bold shadow-inner ${spin ? "animate-coin" : ""} ${coins ? (coins[i] ? "bg-[var(--gold)] text-[var(--navy)]" : "bg-[var(--gold-soft)] text-[#5B4A1E]") : "bg-[var(--gold-soft)] text-[#8A6D2B]"}`}
                        style={{ borderRadius: 999 }}>
                        {en ? (coins ? (coins[i] ? "3" : "2") : "·") : (coins ? (coins[i] ? "背" : "字") : "钱")}
                    </div>
                ))}
                <button type="button" onClick={toss} disabled={disabled || values.length >= 6}
                    className="shunshi-btn-primary ml-1">
                    {values.length >= 6 ? (en ? "Hexagram complete" : "卦成") : (en ? `Cast line ${values.length + 1} of 6` : `摇第${LINE_ZH[values.length]}爻`)}
                </button>
            </div>
            <ol className="mt-4 flex flex-col-reverse gap-1.5 text-xs text-[var(--muted)]">
                {values.map((v, i) => (
                    <li key={i} className="animate-rise">
                        <span className={`inline-block text-[var(--muted)]/80 ${en ? "w-20" : "w-10"}`}>{en ? LINE_EN[i] : `${LINE_ZH[i]}爻`}</span>
                        <span className={v === 6 || v === 9 ? "font-semibold text-[#8A6D2B]" : ""}>{v} · {en ? LINE_NAME_EN[v] : LINE_NAME[v]}</span>
                    </li>
                ))}
            </ol>
        </div>
    );
}

/** One moon block: flat face (pale wood) or rounded face (red lacquer) up. */
function Block({ flatUp, mirror }: { flatUp: boolean; mirror?: boolean }) {
    return (
        <svg width="70" height="44" viewBox="0 0 70 44" style={{ transform: mirror ? "scaleX(-1)" : undefined }} aria-hidden>
            {flatUp
                ? <path d="M4 10 Q35 2 66 10 L60 34 Q35 42 10 34 Z" fill="#E9D5A1" stroke="#8A6D2B" strokeWidth="2" />
                : <path d="M4 30 Q35 -8 66 30 Q35 40 4 30 Z" fill="#9B1C1C" stroke="#5F0F0F" strokeWidth="2" />}
        </svg>
    );
}

const THROW_STYLE: Record<CupThrow, string> = {
    圣杯: "bg-emerald-50 text-emerald-700 border-emerald-200",
    笑杯: "bg-amber-50 text-amber-800 border-amber-200",
    阴杯: "bg-rose-50 text-rose-700 border-rose-200",
};

/** 打圣杯: up to three throws; stops at the first throw that is not 圣杯. */
export function CupRitual({ onComplete, disabled }: { onComplete: (r: ShengbeiResult) => void; disabled?: boolean }) {
    const [throws, setThrows] = useState<CupThrow[]>([]);
    const [last, setLast] = useState<[boolean, boolean] | null>(null);
    const [n, setN] = useState(0);
    const state = evaluateShengbei(throws);
    const en = useLocale().locale === "en";

    function toss() {
        if (state.complete) return;
        const t = randomThrow();
        setLast(t);
        setN((x) => x + 1);
        const next = [...throws, classifyThrow(t)];
        setThrows(next);
        const r = evaluateShengbei(next);
        if (r.complete) setTimeout(() => onComplete(r), 850);
    }

    return (
        <div>
            <div className="flex flex-wrap items-center gap-4">
                <div key={n} className={`flex h-20 items-end gap-1 ${n ? "animate-cup" : ""}`}>
                    <Block flatUp={last ? last[0] : false} />
                    <Block flatUp={last ? last[1] : true} mirror />
                </div>
                <button type="button" onClick={toss} disabled={disabled || state.complete}
                    className="shunshi-btn-ritual">
                    {state.complete ? (en ? "Done" : "掷毕") : (en ? `Throw ${throws.length + 1}` : `掷第${throws.length + 1}杯`)}
                </button>
                <span className="text-xs text-[var(--muted)]">{throws.length}/{MAX_THROWS} · {en ? "three “yes” throws endorse" : "三圣杯为允"}</span>
            </div>
            <div className="mt-4 flex flex-wrap gap-2" aria-live="polite">
                {throws.map((t, i) => (
                    <span key={i} className={`animate-rise border px-3 py-1 text-sm font-semibold ${THROW_STYLE[t]}`} style={{ borderRadius: 10 }}>{en ? THROW_EN[t] : t}</span>
                ))}
            </div>
        </div>
    );
}
