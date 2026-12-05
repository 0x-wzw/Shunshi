"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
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
        ? "bg-[var(--gold)] font-semibold text-[var(--ink)] shadow-[0_2px_12px_rgba(200,167,91,0.25)]"
        : "text-white/65 hover:bg-white/10 hover:text-white";
}

export function SiteNav() {
    const path = usePathname();
    const { t } = useLocale();
    const [open, setOpen] = useState(false);
    const onHome = path === "/";

    useEffect(() => { setOpen(false); }, [path]);

    return (
        <header className="pointer-events-none sticky top-0 z-40 px-3 pt-3 sm:px-6 sm:pt-4">
            <nav className="pointer-events-auto mx-auto flex max-w-5xl items-center gap-2 rounded-full border border-white/10 px-3 py-2 text-white shadow-[0_16px_44px_-24px_rgba(7,21,38,0.9)] backdrop-blur-xl sm:gap-3 sm:px-4"
                style={{ backgroundColor: "rgba(7,21,38,0.96)" }}
                aria-label="Primary">
                <Link href="/" className="group flex shrink-0 items-baseline gap-2 rounded-full px-2 py-1" onClick={() => setOpen(false)}>
                    <span className="font-serif-cn text-xl font-bold tracking-[0.14em] text-[var(--gold)] transition group-hover:brightness-110 sm:text-2xl" lang="zh">顺势</span>
                    <span className="hidden font-display text-[10px] tracking-[0.22em] text-white/70 sm:inline">SHUNSHI</span>
                </Link>

                <span className="hidden h-5 w-px bg-white/15 sm:block" aria-hidden />

                <div className="hidden items-center gap-0.5 md:flex">
                    <Link href={PRIMARY.href} className={`rounded-full px-3 py-1.5 text-[13px] transition-colors duration-200 ${linkClass(onHome)}`}>
                        {t(PRIMARY.label)}
                    </Link>
                    {TOOLS.map((l) => {
                        const active = path.startsWith(l.href);
                        return (
                            <Link key={l.href} href={l.href} title={t(l.label)} aria-current={active ? "page" : undefined}
                                className={`rounded-full px-2.5 py-1.5 text-[13px] transition-colors duration-200 ${linkClass(active)}`}>
                                {t(l.label)}
                            </Link>
                        );
                    })}
                </div>

                <div className="ml-auto flex shrink-0 items-center gap-1.5">
                    <LocaleSwitcher />
                    <button type="button" className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/20 text-white transition-colors hover:bg-white/10 md:hidden"
                        aria-expanded={open} aria-controls="mobile-menu" aria-label={open ? "Close menu" : "Open menu"}
                        onClick={() => setOpen((v) => !v)}>
                        <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden>
                            {open ? <path d="M4 4l10 10M14 4L4 14" stroke="currentColor" strokeWidth="1.6" />
                                  : <path d="M3 5h12M3 9h12M3 13h12" stroke="currentColor" strokeWidth="1.6" />}
                        </svg>
                    </button>
                </div>
            </nav>

            {open && (
                <nav id="mobile-menu" className="pointer-events-auto mx-auto mt-2 max-w-5xl rounded-2xl border border-white/10 p-3 shadow-2xl backdrop-blur-xl md:hidden"
                    style={{ backgroundColor: "rgba(7,21,38,0.97)" }}
                    aria-label="Mobile">
                    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                        <Link href="/" onClick={() => setOpen(false)} className={`rounded-xl px-3 py-2.5 text-sm ${linkClass(onHome)}`}>{t(PRIMARY.label)}</Link>
                        {TOOLS.map((l) => (
                            <Link key={l.href} href={l.href} onClick={() => setOpen(false)}
                                className={`rounded-xl px-3 py-2.5 text-sm ${linkClass(path.startsWith(l.href))}`}>{t(l.label)}</Link>
                        ))}
                    </div>
                </nav>
            )}
        </header>
    );
}
