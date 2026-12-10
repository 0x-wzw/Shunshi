"use client";

import { useEffect, useState } from "react";
import type { Birthplace } from "@/lib/geo/cities";

/**
 * Searchable birthplace select (true-solar-time correction). `value` is a birthplace id;
 * "" means no correction. Shows the selected place by name even when it is outside the
 * current search results.
 */
export default function BirthplacePicker({ value, onChange, inputClassName, placeholder = "Search…" }: {
    value: string;
    onChange: (id: string) => void;
    inputClassName: string;
    placeholder?: string;
}) {
    const [q, setQ] = useState("");
    const [places, setPlaces] = useState<Birthplace[]>([]);
    const [selected, setSelected] = useState<Birthplace | null>(null);

    useEffect(() => {
        const t = setTimeout(() => {
            fetch(`/api/birthplaces?q=${encodeURIComponent(q)}`)
                .then((r) => r.json()).then((j) => setPlaces(j.data ?? [])).catch(() => setPlaces([]));
        }, 150);
        return () => clearTimeout(t);
    }, [q]);

    // Resolve the selected id to a name when it is not in the visible results.
    useEffect(() => {
        if (!value) { setSelected(null); return; }
        const hit = places.find((p) => p.id === value);
        if (hit) { setSelected(hit); return; }
        if (selected?.id === value) return;
        let live = true;
        fetch(`/api/birthplaces?q=${encodeURIComponent(value)}`)
            .then((r) => r.json())
            .then((j) => { if (live) setSelected((j.data ?? []).find((p: Birthplace) => p.id === value) ?? null); })
            .catch(() => {});
        return () => { live = false; };
    }, [value, places, selected]);

    const label = (p: Birthplace) => `${p.name} ${p.nameZh}${p.region ? ` · ${p.region}` : ""}`;
    const showSelected = value && !places.some((p) => p.id === value);

    return (
        <div className="flex gap-2">
            <input aria-label="Search birthplace" placeholder={placeholder} className={`${inputClassName} w-1/3`} value={q} onChange={(e) => setQ(e.target.value)} />
            <select aria-label="Birthplace" className={inputClassName} value={value} onChange={(e) => onChange(e.target.value)}>
                <option value="">— none (no correction) —</option>
                {showSelected && <option value={value}>{selected ? label(selected) : value}</option>}
                {places.map((p) => <option key={p.id} value={p.id}>{label(p)}</option>)}
            </select>
        </div>
    );
}
