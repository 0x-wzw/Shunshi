"use client";

import { useEffect, useMemo, useState } from "react";
import type { Element } from "@/lib/iching";
import type { DivinationReading } from "@/lib/divination/reading";
import {
    dushuFactor, FACE_SHAPES, fengshuiFactor, fiveProfile, HAND_SHAPES, MERIT_ITEMS, mingFactor, xiangFactor, yindeFactor,
    type Factor, type ShapeOption,
} from "@/lib/divination/five";
import { Luopan } from "./Luopan";

const LEDGER_KEY = "shunshi.merit-ledger.v1";
const AGENCY_STYLE: Record<Factor["agency"], string> = {
    先天所定: "bg-slate-200 text-slate-700",
    大半先天: "bg-slate-100 text-slate-600",
    可以调整: "bg-amber-100 text-[#7A5C14]",
    全在自己: "bg-emerald-100 text-emerald-800",
};

function useLedger() {
    const [checked, setChecked] = useState<string[]>([]);
    useEffect(() => {
        try { const v = localStorage.getItem(LEDGER_KEY); if (v) setChecked(JSON.parse(v)); } catch { /* storage unavailable */ }
    }, []);
    const toggle = (id: string) => setChecked((c) => {
        const next = c.includes(id) ? c.filter((x) => x !== id) : [...c, id];
        try { localStorage.setItem(LEDGER_KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
        return next;
    });
    return { checked, toggle };
}

export function FiveFactors({ reading }: { reading: DivinationReading }) {
    const [face, setFace] = useState<Element | undefined>();
    const [hand, setHand] = useState<Element | undefined>();
    const [facing, setFacing] = useState<number | null>(null);
    const [hours, setHours] = useState<number | null>(null);
    const { checked, toggle } = useLedger();
    const b = reading.bazi;

    const factors = useMemo(() => [
        mingFactor(reading.five.ming),
        xiangFactor(b.dayMasterElement, b.strength, face, hand),
        fengshuiFactor(reading.kua, facing),
        yindeFactor(checked),
        dushuFactor({ ...reading.five.dushu, hoursPerWeek: hours }),
    ], [reading, b, face, hand, facing, checked, hours]);
    const profile = fiveProfile(factors);
    const [ming, xiang, fengshui, yinde, dushu] = factors;

    return (
        <div className="space-y-5">
            <div className="relative overflow-hidden bg-[var(--ink)] p-6 text-white sm:p-7" style={{ borderRadius: 10 }}>
                <div className="pointer-events-none absolute -right-10 -top-16 h-48 w-48 rounded-full bg-[var(--gold)]/15 blur-3xl" />
                <p className="font-serif-cn text-2xl font-bold tracking-wider text-[var(--gold)] sm:text-3xl">一命 二相 三风水 四积阴德 五读书</p>
                <p className="mt-3 max-w-measure text-sm leading-relaxed text-white/70">
                    按传统，五者依次递减其重。但顺序也是一条由「天定」到「人为」的梯度：命不可改，相大半天生，风水可以调，阴德与读书全在自己。
                </p>
                <div className="mt-5 space-y-2.5">
                    {factors.map((f) => (
                        <div key={f.key} className="flex items-center gap-3 text-xs">
                            <span className="w-16 shrink-0 font-serif-cn text-sm text-white">{f.title}</span>
                            <div className="h-2.5 flex-1 bg-white/10" style={{ borderRadius: 999 }}>
                                {f.score !== null && <div className="h-2.5 bg-[var(--gold)] transition-all" style={{ width: `${f.score}%`, borderRadius: 999 }} />}
                            </div>
                            <span className="w-8 shrink-0 text-right tabular-nums text-[var(--gold)]">{f.score ?? "—"}</span>
                            <span className={`hidden w-16 shrink-0 px-1.5 py-0.5 text-center text-[10px] sm:inline ${AGENCY_STYLE[f.agency]}`} style={{ borderRadius: 10 }}>{f.agency}</span>
                        </div>
                    ))}
                </div>
                <div className="mt-5 grid grid-cols-2 gap-3 text-xs">
                    <div className="bg-white/5 p-3" style={{ borderRadius: 10 }}><p className="text-white/45">五因合参（按 5·4·3·2·1 加权）</p><p className="mt-1 font-serif-cn text-2xl text-[var(--gold)]">{profile.overall ?? "—"}</p></div>
                    <div className="bg-white/5 p-3" style={{ borderRadius: 10 }}><p className="text-white/45">可为之处（风水·阴德·读书）</p><p className="mt-1 font-serif-cn text-2xl text-[var(--gold)]">{profile.agency ?? "—"}</p></div>
                </div>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
                <FactorCard f={ming} />

                <FactorCard f={xiang}>
                    <ShapePicker label="面形" options={FACE_SHAPES} value={face} onChange={setFace} />
                    <ShapePicker label="手形" options={HAND_SHAPES} value={hand} onChange={setHand} />
                </FactorCard>

                <div className="lg:col-span-2">
                    <FactorCard f={fengshui}>
                        <div className="grid gap-4 md:grid-cols-[minmax(0,340px)_1fr]">
                            <Luopan kua={reading.kua} onCapture={setFacing} captured={facing} />
                            <div className="text-xs text-slate-600">
                                <p className="font-semibold text-[#0B1B33]">怎么测</p>
                                <ol className="mt-1 list-decimal space-y-1 pl-4">
                                    <li>站在门内，手机平放，机顶朝门外（向）。</li>
                                    <li>点「启用手机罗盘」，等读数稳定。</li>
                                    <li>点「记录此朝向」。书桌、床头同法测量。</li>
                                </ol>
                                <p className="mt-3">金色扇区为你的四吉方（生气、天医、延年、伏位），灰色为四凶方。罗盘以磁北为准，与传统罗盘一致。</p>
                            </div>
                        </div>
                    </FactorCard>
                </div>

                <FactorCard f={yinde}>
                    <ul className="space-y-1.5">
                        {MERIT_ITEMS.map((m) => (
                            <li key={m.id}>
                                <label className="flex cursor-pointer items-center gap-2 text-sm">
                                    <input type="checkbox" checked={checked.includes(m.id)} onChange={() => toggle(m.id)} className="h-4 w-4 accent-[#C8A75B]" />
                                    {m.text}
                                </label>
                            </li>
                        ))}
                    </ul>
                    <p className="mt-2 text-[11px] text-slate-400">只保存在本机浏览器，不上传。</p>
                </FactorCard>

                <FactorCard f={dushu}>
                    <label className="text-xs font-semibold text-slate-600">每周读书 / 学习时数
                        <input type="number" min={0} max={80} value={hours ?? ""} placeholder="例如 5"
                            onChange={(e) => setHours(e.target.value === "" ? null : Math.max(0, Math.min(80, Number(e.target.value))))}
                            className="ml-2 w-20 rounded-lg border border-slate-300 px-2 py-1 text-sm" />
                    </label>
                </FactorCard>
            </div>
        </div>
    );
}

function FactorCard({ f, children }: { f: Factor; children?: React.ReactNode }) {
    return (
        <div className="shunshi-panel h-full">
            <div className="mb-2 flex items-start justify-between gap-2">
                <div>
                    <h3 className="font-serif-cn text-lg font-bold text-[var(--navy)]">{f.title} <span className="font-sans text-xs font-normal text-[var(--muted)]">{f.english}</span></h3>
                    <p className="text-xs text-[var(--muted)]">{f.headline}</p>
                </div>
                <div className="text-right">
                    <span className="font-serif-cn text-2xl font-bold text-[var(--gold)]">{f.score ?? "—"}</span>
                    <p className={`mt-0.5 px-1.5 py-0.5 text-[10px] ${AGENCY_STYLE[f.agency]}`} style={{ borderRadius: 10 }}>{f.agency}</p>
                </div>
            </div>
            {children && <div className="mb-3 space-y-3">{children}</div>}
            <ul className="space-y-1 border-t border-[var(--border)] pt-2 text-xs text-[var(--muted)]">
                {f.details.map((d) => <li key={d}>· {d}</li>)}
            </ul>
        </div>
    );
}

function ShapePicker({ label, options, value, onChange }: { label: string; options: ShapeOption[]; value?: Element; onChange: (e?: Element) => void }) {
    return (
        <div>
            <p className="mb-1 text-xs font-semibold text-slate-600">{label}</p>
            <div className="grid grid-cols-5 gap-1.5">
                {options.map((o) => (
                    <button key={o.element} type="button" title={o.description} onClick={() => onChange(value === o.element ? undefined : o.element)}
                        className={`border px-1 py-2 text-center ${value === o.element ? "border-[var(--gold)] bg-[color-mix(in_srgb,var(--gold)_16%,transparent)]" : "border-[var(--border)] bg-white"}`}
                        style={{ borderRadius: 10 }}>
                        <span className="block font-serif-cn text-lg font-bold text-[var(--navy)]">{o.element}</span>
                        <span className="block text-[10px] text-[var(--muted)]">{o.name}</span>
                    </button>
                ))}
            </div>
            {value && <p className="mt-1 text-[11px] text-slate-500">{options.find((o) => o.element === value)?.description}</p>}
        </div>
    );
}
