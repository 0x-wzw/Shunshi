"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale } from "@/components/LocaleProvider";
import { LocaleSwitcher } from "@/components/LocaleSwitcher";

const LINKS = [
    { href: "/", label: { "zh-Hans": "占卜", "zh-Hant": "占卜", en: "Divination" } },
    { href: "/ziwei", label: { "zh-Hans": "紫微", "zh-Hant": "紫微", en: "Zi Wei" } },
    { href: "/luopan", label: { "zh-Hans": "罗盘", "zh-Hant": "羅盤", en: "Compass" } },
    { href: "/heming", label: { "zh-Hans": "合盘", "zh-Hant": "合盤", en: "Compatibility" } },
    { href: "/bazi", label: { "zh-Hans": "八字", "zh-Hant": "八字", en: "Bazi report" } },
    { href: "/library", label: { "zh-Hans": "古籍", "zh-Hant": "古籍", en: "Classics" } },
    { href: "/celestial", label: { "zh-Hans": "天象", "zh-Hant": "天象", en: "Celestial" } },
];

export function SiteNav() {
    const path = usePathname();
    const { t } = useLocale();
    return (
        <nav className="sticky top-0 z-40 border-b border-[#C8A75B]/40 bg-[#0B1B33] text-white">
            <div className="mx-auto flex max-w-6xl items-center gap-4 overflow-x-auto px-4 py-2.5">
                <Link href="/" className="shrink-0 font-serif-cn text-lg font-bold tracking-wide text-[#C8A75B]">
                    顺势 <span className="font-sans text-sm font-semibold text-white">Shunshi</span>
                </Link>
                <div className="flex gap-1 text-sm">
                    {LINKS.map((l) => {
                        const active = l.href === "/" ? path === "/" : path.startsWith(l.href);
                        return (
                            <Link key={l.href} href={l.href} title={t(l.label)}
                                className={`shrink-0 rounded-md px-2.5 py-1 ${active ? "bg-[#C8A75B] font-semibold text-[#0B1B33]" : "text-slate-300 hover:text-white"}`}>
                                {t(l.label)}
                            </Link>
                        );
                    })}
                </div>
                <div className="ml-auto shrink-0"><LocaleSwitcher /></div>
            </div>
        </nav>
    );
}
