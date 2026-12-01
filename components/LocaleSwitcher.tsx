"use client";

import { LOCALES, useLocale } from "@/components/LocaleProvider";

export function LocaleSwitcher() {
    const { locale, setLocale } = useLocale();
    return (
        <div className="flex shrink-0 items-center gap-0.5 rounded-md border border-white/20 p-0.5" aria-label="Language">
            {LOCALES.map((l) => (
                <button key={l.id} type="button" onClick={() => setLocale(l.id)}
                    title={l.id}
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold transition-colors ${
                        locale === l.id ? "bg-[#C8A75B] text-[#0B1B33]" : "text-slate-300 hover:text-white"}`}>
                    {l.label}
                </button>
            ))}
        </div>
    );
}
