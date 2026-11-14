"use client";

import { useMemo, useState } from "react";
import { kuaReading } from "@/lib/divination/kua";
import { fengshuiFactor, zuoXiang } from "@/lib/divination/five";
import { LocationPin, Luopan, type Pin } from "@/components/shunshi/Luopan";

/**
 * Standalone 罗盘 for use on site: live phone compass, location pin with local true solar time,
 * and — given a birth year and gender — the 命卦 吉凶 overlay and 宅命相配 of a recorded facing.
 */
export default function LuopanPage() {
    const [pin, setPin] = useState<Pin | null>(null);
    const [year, setYear] = useState<string>("");
    const [gender, setGender] = useState<"male" | "female">("male");
    const [early, setEarly] = useState(false);
    const [facing, setFacing] = useState<number | null>(null);

    const y = Number(year);
    const kua = useMemo(() => (Number.isInteger(y) && y >= 1900 && y <= 2100 ? kuaReading(early ? y - 1 : y, gender) : null), [y, gender, early]);
    const fs = kua && facing !== null ? fengshuiFactor(kua, facing) : null;
    const input = "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#C8A75B] focus:outline-none";

    return (
        <main className="mx-auto max-w-3xl px-4 py-6 text-[#111827]">
            <header className="mb-5 border-b-2 border-[#C8A75B] pb-3">
                <h1 className="font-serif-cn text-3xl font-bold text-[#0B1B33]">罗盘 · Luopan</h1>
                <p className="mt-1 text-sm text-slate-500">手机罗盘测坐向，定位看此地真太阳时；填出生年可叠加你的八宅吉凶方。</p>
            </header>

            <section className="rounded-2xl border border-slate-200 bg-white p-4">
                <Luopan kua={kua} onCapture={setFacing} captured={facing} />
            </section>

            <section className="mt-4 grid gap-4 md:grid-cols-2">
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                    <h2 className="mb-2 font-serif-cn font-bold text-[#0B1B33]">命卦</h2>
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                        <input className={`${input} w-28`} inputMode="numeric" placeholder="出生年" value={year} onChange={(e) => setYear(e.target.value.replace(/\D/g, "").slice(0, 4))} />
                        <select className={input} value={gender} onChange={(e) => setGender(e.target.value as "male" | "female")}>
                            <option value="male">男</option><option value="female">女</option>
                        </select>
                        <label className="flex items-center gap-1 text-xs text-slate-600">
                            <input type="checkbox" checked={early} onChange={(e) => setEarly(e.target.checked)} className="accent-[#C8A75B]" />生于立春（约2月4日）前
                        </label>
                    </div>
                    {kua && (
                        <div className="mt-3 text-xs text-slate-600">
                            <p><b className="font-serif-cn text-base text-[#0B1B33]">{kua.kua} {kua.trigram}</b> · {kua.group} · 五行{kua.element}</p>
                            <p className="mt-1">吉方：{kua.directions.filter((d) => d.auspicious).map((d) => `${d.name}${d.direction}`).join("、")}</p>
                        </div>
                    )}
                    {fs && (
                        <div className="mt-3 rounded-lg bg-amber-50 p-3 text-xs text-[#5B4A1E]">
                            <p className="font-semibold">{fs.headline}（{fs.score}）</p>
                            <ul className="mt-1 space-y-0.5">{fs.details.slice(1).map((d) => <li key={d}>· {d}</li>)}</ul>
                        </div>
                    )}
                    {!fs && facing !== null && <p className="mt-3 text-xs text-slate-500">已记录 {zuoXiang(facing).label}。填出生年以判断宅命相配。</p>}
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                    <h2 className="mb-2 font-serif-cn font-bold text-[#0B1B33]">位置</h2>
                    <LocationPin pin={pin} onPin={setPin} />
                </div>
            </section>
            <p className="mt-4 text-[11px] text-slate-400">传感器与定位需在 HTTPS 下、并由你授权；数据只在本机使用，不上传。</p>
        </main>
    );
}
