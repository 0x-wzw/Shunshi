import { NextRequest, NextResponse } from "next/server";
import { parseChartRequest } from "@/lib/shunshi/input";
import { chartFromClock } from "@/lib/ziwei";
import { analyzeHeming, type HemingMode } from "@/lib/ziwei/heming";
import { BirthInputError } from "@/lib/time/birth-moment";

export const runtime = "nodejs";

/**
 * POST /api/heming — 合盘 compatibility of two people.
 * Body: { mode: "business" | "marriage", a: {birth fields as /api/ziwei}, b: {…} }
 * business: co-founder / JV / board partner (官禄 · 兄弟/仆役 · 财帛); marriage: 夫妻 · 福德 · 日月.
 * Returns a 1–5 rating with every contributing factor.
 */
export async function POST(req: NextRequest) {
    let a, b, mode: HemingMode;
    try {
        const raw = await req.json();
        mode = raw?.mode === "marriage" ? "marriage" : raw?.mode === "business" || raw?.mode === undefined ? "business" : (() => { throw new BirthInputError('mode must be "business" or "marriage"'); })();
        try { a = parseChartRequest(raw?.a); } catch (e) { throw new BirthInputError(`a: ${(e as Error).message}`); }
        try { b = parseChartRequest(raw?.b); } catch (e) { throw new BirthInputError(`b: ${(e as Error).message}`); }
    } catch (error) {
        const message = error instanceof BirthInputError || error instanceof SyntaxError ? error.message : "Invalid request";
        return NextResponse.json({ success: false, error: message }, { status: 400 });
    }
    try {
        const ca = chartFromClock(a.moment, a.gender, { leapMonth: a.leapMonth }).chart;
        const cb = chartFromClock(b.moment, b.gender, { leapMonth: b.leapMonth }).chart;
        return NextResponse.json({ success: true, data: analyzeHeming(ca, cb, mode) });
    } catch (error) {
        if (error instanceof RangeError) {
            return NextResponse.json({ success: false, error: error.message }, { status: 400 });
        }
        console.error("Heming API error:", error);
        return NextResponse.json({ success: false, error: "Engine failure" }, { status: 500 });
    }
}
