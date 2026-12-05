"use client";

import { TRIGRAMS, XIANTIAN_ORDER, hexagram, type Hexagram } from "@/lib/iching";
import { useLocale } from "@/components/LocaleProvider";
import { HEXAGRAMS_EN } from "@/lib/i18n/hexagrams-en";
import { TRIGRAM_EN, hexagramEn } from "@/lib/i18n/terms-en";

export const NAVY = "#0B1B33";
export const GOLD = "#C8A75B";

/** Six lines drawn bottom → top; moving lines marked ○ (old yang) / × (old yin). */
export function HexLines({ hex, moving = [], size = 72, color = NAVY }: { hex: Hexagram; moving?: number[]; size?: number; color?: string }) {
    const w = size, gap = size * 0.09, h = size * 0.085, total = 6 * h + 5 * gap;
    return (
        <svg width={w + 18} height={total} viewBox={`0 0 ${w + 18} ${total}`} role="img" aria-label={`Hexagram ${hex.number}`}>
            {hex.lines.map((yang, i) => {
                const y = total - (i + 1) * h - i * gap;
                const mv = moving.includes(i + 1);
                const fill = mv ? GOLD : color;
                return (
                    <g key={i}>
                        {yang
                            ? <rect x={0} y={y} width={w} height={h} rx={h / 4} fill={fill} />
                            : <>
                                <rect x={0} y={y} width={w * 0.43} height={h} rx={h / 4} fill={fill} />
                                <rect x={w * 0.57} y={y} width={w * 0.43} height={h} rx={h / 4} fill={fill} />
                            </>}
                        {mv && <text x={w + 4} y={y + h * 0.95} fontSize={h * 1.5} fill={GOLD}>{yang ? "○" : "×"}</text>}
                    </g>
                );
            })}
        </svg>
    );
}

export interface GridMarks {
    natal?: number;
    moment?: number;
    primary?: number;
    changed?: number;
}

const MARK_STYLE: Record<keyof GridMarks, { label: string; en: string; cls: string }> = {
    natal: { label: "本命卦", en: "Natal", cls: "ring-2 ring-[#C8A75B]" },
    moment: { label: "当下卦", en: "Moment", cls: "bg-[#0B1B33] text-white" },
    primary: { label: "本卦", en: "Cast (primary)", cls: "outline outline-2 outline-offset-[-3px] outline-rose-600" },
    changed: { label: "变卦", en: "Cast (changed)", cls: "outline outline-2 outline-dashed outline-offset-[-3px] outline-emerald-600" },
};

/** 先天 8×8 方阵: rows = upper trigram, columns = lower trigram. */
export function Grid64({ marks, onPick, selected }: { marks: GridMarks; onPick?: (h: Hexagram) => void; selected?: number }) {
    const en = useLocale().locale === "en";
    return (
        <div>
            <div className="grid grid-cols-[18px_repeat(8,minmax(0,1fr))] gap-[3px] text-center sm:grid-cols-[28px_repeat(8,minmax(0,1fr))]">
                <div className="flex items-end justify-center pb-0.5 text-[9px] text-slate-400" title={en ? "Upper trigram ↓ · lower trigram →" : "上卦 ↓ · 下卦 →"}>{en ? "U\\L" : "上\\下"}</div>
                {XIANTIAN_ORDER.map((l) => (
                    <div key={l} className="text-[10px] text-slate-500 sm:text-xs"><span className="text-sm sm:text-base">{TRIGRAMS[l].symbol}</span><span className="hidden sm:inline"> {en ? TRIGRAM_EN[l]?.pinyin : l}</span></div>
                ))}
                {XIANTIAN_ORDER.map((u) => (
                    <Row key={u} upper={u} marks={marks} onPick={onPick} selected={selected} en={en} />
                ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-3 text-[11px] text-slate-600">
                {(Object.keys(MARK_STYLE) as Array<keyof GridMarks>).filter((k) => marks[k]).map((k) => (
                    <span key={k} className="flex items-center gap-1.5">
                        <span className={`inline-block h-3.5 w-3.5 rounded-sm bg-white ${MARK_STYLE[k].cls}`} />{en ? MARK_STYLE[k].en : MARK_STYLE[k].label}
                    </span>
                ))}
            </div>
        </div>
    );
}

function Row({ upper, marks, onPick, selected, en }: { upper: (typeof XIANTIAN_ORDER)[number]; marks: GridMarks; onPick?: (h: Hexagram) => void; selected?: number; en?: boolean }) {
    return (
        <>
            <div className="flex items-center justify-center text-[10px] text-slate-500 sm:text-xs" title={en ? `Upper trigram ${TRIGRAM_EN[upper]?.image} (${TRIGRAM_EN[upper]?.pinyin})` : `上卦 ${upper}`}>
                <span className="text-sm sm:text-base">{TRIGRAMS[upper].symbol}</span>
            </div>
            {XIANTIAN_ORDER.map((lower) => {
                const h = hexagram(upper, lower);
                const cls = (Object.keys(MARK_STYLE) as Array<keyof GridMarks>)
                    .filter((k) => marks[k] === h.number).map((k) => MARK_STYLE[k].cls).join(" ");
                const isMoment = marks.moment === h.number;
                return (
                    <button key={lower} type="button" onClick={() => onPick?.(h)}
                        title={en ? `${hexagramEn(h.number).title} — ${HEXAGRAMS_EN[h.number]?.divination ?? ""}` : `${h.number}. ${h.fullName} — ${h.divination}`}
                        className={`flex aspect-square flex-col items-center justify-center border text-[var(--navy)] transition hover:border-[var(--gold)] ${isMoment ? "" : "bg-white/80"} ${selected === h.number ? "border-[var(--gold)]" : "border-[var(--border)]"} ${cls}`}
                        style={{ borderRadius: 10 }}>
                        <span className="text-base leading-none sm:text-2xl">{h.glyph}</span>
                        <span className={`mt-0.5 text-[9px] leading-none sm:text-[11px] ${en ? "tabular-nums" : "font-serif-cn"} ${isMoment ? "text-white" : "text-[var(--muted)]"}`}>{en ? h.number : h.name}</span>
                    </button>
                );
            })}
        </>
    );
}
