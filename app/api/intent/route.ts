import { NextRequest, NextResponse, after } from "next/server";
import { appendRow, sheetsConfigured } from "@/lib/server/sheets";
import { checkIntent } from "@/lib/server/intent-token";
import { clientIp, visitorId } from "@/lib/server/visitor";

export const runtime = "nodejs";

const OUTCOMES = new Set(["endorsed", "unclear", "declined"]);
const BANDS = new Set(["favourable", "neutral", "unfavourable"]);

/**
 * POST /api/intent — records the outcome of a completed reading (the intent behind the question
 * and what the user was told) to the "Intents" tab. Question, topics and verdict only.
 * Requires the `intentToken` issued with that reading; one write per token, rate-limited per client.
 */
export async function POST(req: NextRequest) {
    let b: Record<string, unknown>;
    try { b = await req.json(); } catch { return NextResponse.json({ success: false }, { status: 400 }); }
    const question = typeof b.question === "string" ? b.question.slice(0, 500) : "";
    const outcome = String(b.outcome ?? ""), band = String(b.band ?? "");
    if (!question || !OUTCOMES.has(outcome) || !BANDS.has(band)) return NextResponse.json({ success: false }, { status: 400 });
    if (!sheetsConfigured()) return NextResponse.json({ success: true, logged: false });
    const check = checkIntent(b.intentToken, question, visitorId(req.headers) ?? clientIp(req.headers));
    if (check !== "ok") return NextResponse.json({ success: false, error: check }, { status: check === "rate-limited" ? 429 : 403 });
    const topics = Array.isArray(b.topics) ? b.topics.slice(0, 8).map(String).join(", ") : "";
    const row = [
        new Date().toISOString(), visitorId(req.headers) ?? "",
        b.locale === "en" ? "en" : "zh-Hans",
        question, topics, outcome, band, Number(b.score) || 0, String(b.verdict ?? "").slice(0, 40), String(b.hexagram ?? "").slice(0, 40),
    ];
    after(() => appendRow("Intents", row));
    return NextResponse.json({ success: true, logged: true });
}
