"use client";

import { LOCALES, useLocale } from "@/components/LocaleProvider";

export function LocaleSwitcher() {
    const { locale, setLocale } = useLocale();
    return (
        <div className="flex shrink-0 items-center gap-0.5 rounded-full border border-white/20 bg-white/5 p-0.5" aria-label="Language">
            {LOCALES.map((l) => (
                <button key={l.id} type="button" onClick={() => setLocale(l.id)}
                    aria-pressed={locale === l.id}
                    title={l.id === "en" ? "English" : l.id === "zh-Hant" ? "繁體中文" : "简体中文"}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-wide transition-colors duration-200 ${
                        locale === l.id ? "bg-[var(--gold)] text-[var(--ink)]" : "text-white/70 hover:bg-white/10 hover:text-white"}`}
                    style={{ transitionTimingFunction: "var(--ease)" }}>
                    {l.label}
                </button>
            ))}
        </div>
    );
}
