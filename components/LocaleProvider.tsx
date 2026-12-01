"use client";

import { createContext, useContext, useEffect, useState } from "react";

export type Locale = "zh-Hans" | "zh-Hant" | "en";

export const LOCALES: Array<{ id: Locale; label: string }> = [
    { id: "zh-Hans", label: "简体" },
    { id: "zh-Hant", label: "繁體" },
    { id: "en", label: "EN" },
];

interface LocaleCtx {
    locale: Locale;
    setLocale: (l: Locale) => void;
    /** pick a string by locale */
    t: (v: Partial<Record<Locale, string>> & { "zh-Hans"?: string }) => string;
}

const Ctx = createContext<LocaleCtx | null>(null);
const KEY = "shunshi-locale";

export function LocaleProvider({ children }: { children: React.ReactNode }) {
    const [locale, setLocaleState] = useState<Locale>("zh-Hans");

    useEffect(() => {
        try {
            const saved = localStorage.getItem(KEY) as Locale | null;
            if (saved && LOCALES.some((l) => l.id === saved)) setLocaleState(saved);
        } catch { /* storage may be unavailable */ }
    }, []);

    function setLocale(l: Locale) {
        setLocaleState(l);
        try { localStorage.setItem(KEY, l); } catch { /* ignore */ }
        if (typeof document !== "undefined") document.documentElement.lang = l;
    }

    function t(v: Partial<Record<Locale, string>>): string {
        return v[locale] ?? v["zh-Hans"] ?? v.en ?? Object.values(v)[0] ?? "";
    }

    return <Ctx.Provider value={{ locale, setLocale, t }}>{children}</Ctx.Provider>;
}

export function useLocale(): LocaleCtx {
    const c = useContext(Ctx);
    if (!c) throw new Error("useLocale must be used inside LocaleProvider");
    return c;
}
