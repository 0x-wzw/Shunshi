"use client";

import { LOCALES, useLocale } from "@/components/LocaleProvider";

export function LocaleSwitcher() {
    const { locale, setLocale } = useLocale();
    return (
        <div className="flex shrink-0 items-center gap-0.5 border border-white/20 p-0.5" style={{ borderRadius: 2 }} aria-label="Language">
            {LOCALES.map((l) => (
                <button key={l.id} type="button" onClick={() => setLocale(l.id)}
                    title={l.id}
                    className={`px-1.5 py-0.5 text-[10px] font-semibold transition-colors ${
                        locale === l.id ? "bg-[var(--gold)] text-[var(--navy)]" : "text-white/65 hover:text-white"}`}
                    style={{ borderRadius: 1 }}>
                    {l.label}
                </button>
            ))}
        </div>
    );
}
