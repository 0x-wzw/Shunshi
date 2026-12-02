"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useLocale } from "@/components/LocaleProvider";
import { LocaleSwitcher } from "@/components/LocaleSwitcher";

const PRIMARY = { href: "/", label: { "zh-Hans": "占卜", "zh-Hant": "占卜", en: "Divination" } };

const TOOLS = [
    { href: "/ziwei", label: { "zh-Hans": "紫微", "zh-Hant": "紫微", en: "Zi Wei" } },
    { href: "/luopan", label: { "zh-Hans": "罗盘", "zh-Hant": "羅盤", en: "Compass" } },
    { href: "/heming", label: { "zh-Hans": "合盘", "zh-Hant": "合盤", en: "Compatibility" } },
    { href: "/bazi", label: { "zh-Hans": "八字", "zh-Hant": "八字", en: "Bazi" } },
    { href: "/library", label: { "zh-Hans": "古籍", "zh-Hant": "古籍", en: "Classics" } },
    { href: "/celestial", label: { "zh-Hans": "天象", "zh-Hant": "天象", en: "Celestial" } },
];

function linkClass(active: boolean) {
    return active
        ? "bg-[var(--gold)] font-semibold text-[var(--navy)]"
        : "text-white/70 hover:bg-white/5 hover:text-white";
}

export function SiteNav() {
    const path = usePathname();
    const { t } = useLocale();
    const [open, setOpen] = useState(false);
    const onHome = path === "/";

    return (
        <nav className="sticky top-0 z-40 border-b border-[var(--gold)]/30 bg-[var(--ink)]/95 text-white backdrop-blur-md">
            <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
                <Link href="/" className="group shrink-0 leading-none" onClick={() => setOpen(false)}>
                    <span className="font-serif-cn text-xl font-bold tracking-wide text-[var(--gold)] transition group-hover:brightness-110 sm:text-2xl">
                        顺势
                    </span>
                    <span className="ml-2 font-display text-[11px] font-normal tracking-[0.18em] text-white/80 sm:text-xs">
                        SHUNSHI
                    </span>
                </Link>

                <div className="ml-2 hidden items-center gap-1 md:flex">
                    <Link href={PRIMARY.href} className={`px-3 py-1.5 text-sm transition ${linkClass(onHome)}`} style={{ borderRadius: 2 }}>
                        {t(PRIMARY.label)}
                    </Link>
                    {TOOLS.map((l) => {
                        const active = path.startsWith(l.href);
                        return (
                            <Link key={l.href} href={l.href} title={t(l.label)}
                                className={`px-2.5 py-1.5 text-sm transition ${linkClass(active)}`} style={{ borderRadius: 2 }}>
                                {t(l.label)}
                            </Link>
                        );
                    })}
                </div>

                <div className="ml-auto flex items-center gap-2">
                    <LocaleSwitcher />
                    <button type="button" className="inline-flex h-9 w-9 items-center justify-center border border-white/20 text-white md:hidden"
                        style={{ borderRadius: 2 }} aria-expanded={open} aria-label="Menu"
                        onClick={() => setOpen((v) => !v)}>
                        <span className="sr-only">Menu</span>
                        <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden>
                            {open ? (
                                <path d="M4 4l10 10M14 4L4 14" stroke="currentColor" strokeWidth="1.6" />
                            ) : (
                                <path d="M3 5h12M3 9h12M3 13h12" stroke="currentColor" strokeWidth="1.6" />
                            )}
                        </svg>
                    </button>
                </div>
            </div>

            {open && (
                <div className="border-t border-white/10 px-4 py-3 md:hidden">
                    <div className="flex flex-col gap-1">
                        <Link href="/" onClick={() => setOpen(false)}
                            className={`px-3 py-2.5 text-sm ${linkClass(onHome)}`} style={{ borderRadius: 2 }}>
                            {t(PRIMARY.label)}
                        </Link>
                        {TOOLS.map((l) => {
                            const active = path.startsWith(l.href);
                            return (
                                <Link key={l.href} href={l.href} onClick={() => setOpen(false)}
                                    className={`px-3 py-2.5 text-sm ${linkClass(active)}`} style={{ borderRadius: 2 }}>
                                    {t(l.label)}
                                </Link>
                            );
                        })}
                    </div>
                </div>
            )}
        </nav>
    );
}
