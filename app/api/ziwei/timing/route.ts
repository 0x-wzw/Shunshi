import { NextRequest, NextResponse } from "next/server";
import { parseChartRequest, parseTargetDate } from "@/lib/shunshi/input";
import { chartFromClock } from "@/lib/ziwei";
import { decisionTiming, scoreDecisionTiming } from "@/lib/ziwei/timing";
import { TOPIC_LABELS, type ReadingTopic } from "@/lib/readings/topics";
import { topicsForQuestion } from "@/lib/readings";
import { BirthInputError } from "@/lib/time/birth-moment";

export const runtime = "nodejs";
// First request for a birth year downloads + indexes it (~8 s); see lib/readings/fetch-year.ts.
export const maxDuration = 60;

const MAX_CANDIDATES = 31;

/**
 * POST /api/ziwei/timing — compare candidate dates for a decision (择日).
 * Body: birth fields as /api/ziwei, plus
 *   candidates: ["2026-12-01", "2027-01-15T10", …]   (≤ 31; hour defaults to 12)
 *   question:   routes to the relevant palaces (career → 官禄, deal → 财帛, team → 仆役 …)
 *   topics:     optional explicit topic list instead of the question routing
 * Returns candidates ranked by a transparent heuristic: 禄/权/科 into the decision's palaces
 * or 命宫 add, 忌 subtracts, weighted 流年 3 · 流月 2 · 流日 1 · 流时 0.5. Every factor is listed.
 */
export async function POST(req: NextRequest) {
    let parsed, candidates, topics: ReadingTopic[];
    try {
        const raw = await req.json();
        parsed = parseChartRequest(raw);
        if (!Array.isArray(raw?.candidates) || raw.candidates.length === 0 || raw.candidates.length > MAX_CANDIDATES) {
            throw new BirthInputError(`candidates must be an array of 1–${MAX_CANDIDATES} dates`);
        }
        candidates = raw.candidates.map(parseTargetDate);
        topics = Array.isArray(raw?.topics) && raw.topics.length
            ? raw.topics.filter((t: string): t is ReadingTopic => t in TOPIC_LABELS)
            : topicsForQuestion(parsed.question);
        if (!topics.length) throw new BirthInputError("no valid topics");
    } catch (error) {
        const message = error instanceof BirthInputError || error instanceof SyntaxError ? error.message : "Invalid request";
        return NextResponse.json({ success: false, error: message }, { status: 400 });
    }
    try {
        const { chart } = chartFromClock(parsed.moment, parsed.gender, { leapMonth: parsed.leapMonth });
        const palaces = [...new Set(topics.map((t) => TOPIC_LABELS[t].palace))];
        const ranked = candidates
            .map((c: { year: number; month: number; day: number; hour: number }) => scoreDecisionTiming(decisionTiming(chart, c), palaces))
            .sort((a: { score: number }, b: { score: number }) => b.score - a.score);
        return NextResponse.json({
            success: true,
            data: {
                question: parsed.question,
                topics,
                palaces: ["命宫", ...palaces],
                method: "禄+2 权+1 科+1 忌−3 per transform landing in these palaces; × 流年3 流月2 流日1 流时0.5. Heuristic ranking, not a verdict.",
                ranked,
            },
        });
    } catch (error) {
        if (error instanceof RangeError) {
            return NextResponse.json({ success: false, error: error.message }, { status: 400 });
        }
        console.error("Timing API error:", error);
        return NextResponse.json({ success: false, error: "Engine failure" }, { status: 500 });
    }
}
