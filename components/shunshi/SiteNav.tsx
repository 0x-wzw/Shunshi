"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
    { href: "/", label: "占卜", en: "Divination" },
    { href: "/ziwei", label: "紫微", en: "Zi Wei" },
    { href: "/luopan", label: "罗盘", en: "Compass" },
    { href: "/heming", label: "合盘", en: "Compatibility" },
    { href: "/bazi", label: "八字", en: "Bazi report" },
    { href: "/library", label: "古籍", en: "Classics" },
    { href: "/celestial", label: "天象", en: "Celestial" },
];

export function SiteNav() {
    const path = usePathname();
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
                            <Link key={l.href} href={l.href} title={l.en}
                                className={`shrink-0 rounded-md px-2.5 py-1 ${active ? "bg-[#C8A75B] font-semibold text-[#0B1B33]" : "text-slate-300 hover:text-white"}`}>
                                {l.label}
                            </Link>
                        );
                    })}
                </div>
            </div>
        </nav>
    );
}
