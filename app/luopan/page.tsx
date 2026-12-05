"use client";

import { useMemo, useState } from "react";
import { kuaReading } from "@/lib/divination/kua";
import { MOUNTAIN_EN, fengshuiFactor, zuoXiang } from "@/lib/divination/five";
import { useLocale } from "@/components/LocaleProvider";
import { BAZHAI_EN, DIRECTION_EN, ELEMENT_EN, GROUP_EN, trigramEn } from "@/lib/i18n/terms-en";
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
    const en = useLocale().locale === "en";
    const fs = kua && facing !== null ? fengshuiFactor(kua, facing, en ? "en" : "zh") : null;
    const input = "shunshi-input";

    return (
        <main className="mx-auto max-w-3xl px-4 py-8 text-[var(--fg)]">
            <header className="mb-8 border-b border-[var(--border)] pb-4">
                <h1 className={`text-4xl font-bold text-[var(--navy)] ${en ? "font-display" : "font-serif-cn"}`}>{en ? "Compass" : "罗盘"}</h1>
                <p className="mt-2 font-display text-sm text-[var(--gold)]">Luopan</p>
                <p className="mt-2 max-w-measure text-sm text-[var(--muted)]">{en
                    ? "Use your phone’s compass to measure which way a door or desk faces, and pin your location to see local true solar time. Add your birth year to overlay your personal good and bad directions (Eight Mansions)."
                    : "手机罗盘测坐向，定位看此地真太阳时；填出生年可叠加你的八宅吉凶方。"}</p>
            </header>

            <section className="shunshi-panel">
                <Luopan kua={kua} onCapture={setFacing} captured={facing} />
            </section>

            <section className="mt-4 grid gap-4 md:grid-cols-2">
                <div className="shunshi-panel">
                    <h2 className="mb-2 font-serif-cn font-bold text-[var(--navy)]">{en ? "Your kua number" : "命卦"}</h2>
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                        <input className={`${input} w-28`} inputMode="numeric" placeholder={en ? "Birth year" : "出生年"} value={year} onChange={(e) => setYear(e.target.value.replace(/\D/g, "").slice(0, 4))} />
                        <select className={input} value={gender} onChange={(e) => setGender(e.target.value as "male" | "female")}>
                            <option value="male">{en ? "Male" : "男"}</option><option value="female">{en ? "Female" : "女"}</option>
                        </select>
                        <label className="flex items-center gap-1 text-xs text-slate-600">
                            <input type="checkbox" checked={early} onChange={(e) => setEarly(e.target.checked)} className="accent-[#C8A75B]" />{en ? "Born before Lichun (about 4 February)" : "生于立春（约2月4日）前"}
                        </label>
                    </div>
                    {kua && (
                        <div className="mt-3 text-xs text-slate-600">
                            {en ? (
                                <>
                                    <p><b className="text-base text-[#0B1B33]">{kua.kua} · {trigramEn(kua.trigram)}</b> · {GROUP_EN[kua.group] ?? kua.group} · element {ELEMENT_EN[kua.element]}</p>
                                    <p className="mt-1">Good directions: {kua.directions.filter((d) => d.auspicious).map((d) => `${DIRECTION_EN[d.direction]} (${BAZHAI_EN[d.name]?.name ?? d.name})`).join(", ")}</p>
                                </>
                            ) : (
                                <>
                                    <p><b className="font-serif-cn text-base text-[#0B1B33]">{kua.kua} {kua.trigram}</b> · {kua.group} · 五行{kua.element}</p>
                                    <p className="mt-1">吉方：{kua.directions.filter((d) => d.auspicious).map((d) => `${d.name}${d.direction}`).join("、")}</p>
                                </>
                            )}
                        </div>
                    )}
                    {fs && (
                        <div className="mt-3 rounded-lg bg-amber-50 p-3 text-xs text-[#5B4A1E]">
                            <p className="font-semibold">{fs.headline}{en ? ` (${fs.score})` : `（${fs.score}）`}</p>
                            <ul className="mt-1 space-y-0.5">{fs.details.slice(1).map((d) => <li key={d}>· {d}</li>)}</ul>
                        </div>
                    )}
                    {!fs && facing !== null && <p className="mt-3 text-xs text-slate-500">{en
                        ? `Recorded: sits ${MOUNTAIN_EN[zuoXiang(facing).sittingMountain]}, faces ${MOUNTAIN_EN[zuoXiang(facing).facingMountain]}. Enter your birth year to check whether the house suits you.`
                        : `已记录 ${zuoXiang(facing).label}。填出生年以判断宅命相配。`}</p>}
                </div>
                <div className="shunshi-panel">
                    <h2 className="mb-2 font-serif-cn font-bold text-[var(--navy)]">{en ? "Location" : "位置"}</h2>
                    <LocationPin pin={pin} onPin={setPin} />
                </div>
            </section>
            <p className="mt-4 text-[11px] text-[var(--muted)]">{en ? "The compass and location need HTTPS and your permission; the data stays on this device and is never uploaded." : "传感器与定位需在 HTTPS 下、并由你授权；数据只在本机使用，不上传。"}</p>
        </main>
    );
}
