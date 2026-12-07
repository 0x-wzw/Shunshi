import { NextRequest, NextResponse } from "next/server";
import { parseChartRequest } from "@/lib/shunshi/input";
import { chartFromClock } from "@/lib/ziwei";
import { readingsForChart } from "@/lib/readings/for-chart";
import { READING_TOPICS, topicsForQuestion } from "@/lib/readings";
import { BirthInputError } from "@/lib/time/birth-moment";

export const runtime = "nodejs";
// First request for a birth year downloads + indexes it (~8 s); see lib/readings/fetch-year.ts.
export const maxDuration = 60;

/**
 * POST /api/ziwei/reading
 * Interpretation text for a chart from the ziwei-doushu v4.0 dataset (13 topics, ~30k chars/chart).
 * Body: same birth fields as /api/ziwei, plus
 *   readings: "auto" | ["career","wealth",…]   default: all 13 topics
 *   question: used when readings = "auto"
 * Requires the birth year to be indexed locally (npm run readings:fetch -- --years YYYY).
 */
export async function POST(req: NextRequest) {
    let parsed;
    try {
        parsed = parseChartRequest(await req.json());
    } catch (error) {
        const message = error instanceof BirthInputError || error instanceof SyntaxError ? error.message : "Invalid request";
        return NextResponse.json({ success: false, error: message }, { status: 400 });
    }
    try {
        const { chart, moment } = chartFromClock(parsed.moment, parsed.gender, { leapMonth: parsed.leapMonth });
        const topics = parsed.readings === "auto"
            ? topicsForQuestion(parsed.question)
            : parsed.readings ?? [...READING_TOPICS];
        const out = await readingsForChart(chart, moment, topics, { leapMonth: parsed.leapMonth });
        const status = out.status === "ok" ? 200 : out.status === "not-indexed" ? 503 : 404;
        return NextResponse.json({ success: out.status === "ok", data: out }, { status });
    } catch (error) {
        if (error instanceof RangeError) {
            return NextResponse.json({ success: false, error: error.message }, { status: 400 });
        }
        console.error("Reading API error:", error);
        return NextResponse.json({ success: false, error: "Engine failure" }, { status: 500 });
    }
}
