"use client";

import { useEffect } from "react";

const VISITOR_KEY = "shunshi.visitor";
/** Everything this site keeps in the browser. */
const OWNED = (k: string) => k.startsWith("shunshi") || k.startsWith("ziwei-school");

/** Removes every Shunshi key from local and session storage; returns how many were removed. */
export function wipeLocalState(): number {
    let n = 0;
    for (const store of [localStorage, sessionStorage]) {
        const keys: string[] = [];
        for (let i = 0; i < store.length; i++) { const k = store.key(i); if (k && OWNED(k)) keys.push(k); }
        keys.forEach((k) => store.removeItem(k));
        n += keys.length;
    }
    return n;
}

/**
 * When the site is opened from a different IP (a different person, network or shared device),
 * wipe the previous visitor's local state — re-ask seals, merit ledger, language, Zi Wei settings —
 * and reload so nothing of theirs is shown. The id is an opaque server-side HMAC of the IP.
 */
export function VisitorGuard() {
    useEffect(() => {
        let cancelled = false;
        fetch("/api/session", { cache: "no-store" })
            .then((r) => r.json())
            .then(({ visitor }: { visitor?: string }) => {
                if (cancelled || !visitor) return;
                try {
                    const prev = localStorage.getItem(VISITOR_KEY);
                    if (prev === visitor) return;
                    const wiped = prev ? wipeLocalState() : 0;
                    localStorage.setItem(VISITOR_KEY, visitor);
                    if (wiped > 1) window.location.reload();
                } catch { /* storage disabled: nothing persisted anyway */ }
            })
            .catch(() => { /* offline: keep current state */ });
        return () => { cancelled = true; };
    }, []);
    return null;
}
