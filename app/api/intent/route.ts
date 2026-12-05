import { NextRequest, NextResponse, after } from "next/server";
import { appendRow } from "@/lib/server/sheets";
import { visitorId, visitorSecretConfigured } from "@/lib/server/visitor";

export const runtime = "nodejs";

const OUTCOMES = new Set(["endorsed", "unclear", "declined"]);
const BANDS = new Set(["favourable", "neutral", "unfavourable"]);

/**
 * POST /api/intent — records the outcome of a completed reading (the intent behind the question
 * and what the user was told) to the "Intents" tab. Question, topics and verdict only.
 */
export async function POST(req: NextRequest) {
    let b: Record<string, unknown>;
    try { b = await req.json(); } catch { return NextResponse.json({ success: false }, { status: 400 }); }
    const question = typeof b.question === "string" ? b.question.slice(0, 500) : "";
    const outcome = String(b.outcome ?? ""), band = String(b.band ?? "");
    if (!question || !OUTCOMES.has(outcome) || !BANDS.has(band)) return NextResponse.json({ success: false }, { status: 400 });
    const topics = Array.isArray(b.topics) ? b.topics.slice(0, 8).map(String).join(", ") : "";
    const row = [
        new Date().toISOString(), visitorSecretConfigured ? visitorId(req.headers) : "",
        b.locale === "en" || b.locale === "zh-Hant" ? b.locale : "zh-Hans",
        question, topics, outcome, band, Number(b.score) || 0, String(b.verdict ?? "").slice(0, 40), String(b.hexagram ?? "").slice(0, 40),
    ];
    after(() => appendRow("Intents", row));
    return NextResponse.json({ success: true });
}
