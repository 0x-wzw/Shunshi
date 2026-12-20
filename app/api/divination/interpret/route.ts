import { NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";
import Anthropic from "@anthropic-ai/sdk";
import { parseChartRequest } from "@/lib/shunshi/input";
import { divinationReading } from "@/lib/divination/reading";
import { BirthInputError } from "@/lib/time/birth-moment";
import { clientIp } from "@/lib/server/visitor";
import {
    INTERPRET_SYSTEM, InterpretInputError, buildInterpretPrompt, interpretContext, parseInterpretExtras,
} from "@/lib/divination/interpret";

export const runtime = "nodejs";
export const maxDuration = 300;

const MODEL = process.env.SHUNSHI_INTERPRET_MODEL || "claude-opus-5-5";
const HOURLY_LIMIT = Number(process.env.SHUNSHI_INTERPRET_HOURLY_LIMIT) || 6;
const MAX_BODY = 8_000;
/** Marks an in-stream failure after text has started; the client strips and shows it. */
const ERROR_MARK = "\n\n\u2063ERROR:";

const available = () => Boolean(process.env.ANTHROPIC_API_KEY);

// Best-effort per-instance limit, keyed by a hash of the client address (never stored raw).
const hits = new Map<string, number[]>();
function allow(headers: Headers, now = Date.now()): boolean {
    const key = createHash("sha256").update(`interpret:${clientIp(headers)}`).digest("base64url");
    const recent = (hits.get(key) ?? []).filter((t) => now - t < 3_600_000);
    if (recent.length >= HOURLY_LIMIT) { hits.set(key, recent); return false; }
    recent.push(now); hits.set(key, recent);
    if (hits.size > 5_000) for (const [k, v] of hits) if (!v.some((t) => now - t < 3_600_000)) hits.delete(k);
    return true;
}

/** GET — whether the integrated interpretation is switched on (a key is configured). */
export function GET() {
    return NextResponse.json({ available: available() });
}

/**
 * POST /api/divination/interpret — 综合解读.
 * Body: the same birth fields and question as /api/divination, plus the browser-side results:
 *   castValues (six coin line values), throws (the 圣杯 sequence), factors [{key, score, headline}], locale.
 * The reading, cast, cup outcome and verdict are recomputed here. Streams the interpretation as
 * plain text. Nothing is logged: no question, no birth data, no model output.
 */
export async function POST(req: NextRequest) {
    if (!available()) {
        return NextResponse.json({ success: false, error: "Integrated interpretation is not configured on this deployment." }, { status: 503 });
    }
    const text = await req.text();
    if (text.length > MAX_BODY) return NextResponse.json({ success: false, error: "Request too large" }, { status: 413 });

    let prompt: string;
    let locale: "zh" | "en";
    try {
        const body = JSON.parse(text);
        const extras = parseInterpretExtras(body);
        const ctx = interpretContext(divinationReading(parseChartRequest(body)), extras);
        if (!ctx.reading.question) throw new InterpretInputError("A question is required for the integrated interpretation.");
        prompt = buildInterpretPrompt(ctx);
        locale = extras.locale;
    } catch (error) {
        const known = error instanceof BirthInputError || error instanceof InterpretInputError || error instanceof SyntaxError || error instanceof RangeError;
        return NextResponse.json({ success: false, error: known ? (error as Error).message : "Invalid request" }, { status: 400 });
    }

    if (!allow(req.headers)) {
        return NextResponse.json({ success: false, error: locale === "en" ? "Hourly limit reached — try again later." : "本小时解读次数已满，请稍后再试。" }, { status: 429 });
    }

    const client = new Anthropic();
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
        async start(controller) {
            const write = (s: string) => controller.enqueue(encoder.encode(s));
            try {
                const ms = client.beta.messages.stream({
                    model: MODEL,
                    max_tokens: 16_000,
                    betas: ["server-side-fallback-2026-07-01"],
                    fallbacks: "default",
                    output_config: { effort: "high" },
                    system: [{ type: "text", text: INTERPRET_SYSTEM, cache_control: { type: "ephemeral" } }],
                    messages: [{ role: "user", content: prompt }],
                }, { signal: req.signal });
                for await (const event of ms) {
                    if (event.type === "content_block_delta" && event.delta.type === "text_delta") write(event.delta.text);
                }
                const final = await ms.finalMessage();
                if (final.stop_reason === "refusal") write(`${ERROR_MARK}refusal`);
                else if (final.stop_reason === "max_tokens") write(`${ERROR_MARK}truncated`);
            } catch (error) {
                const code = error instanceof Anthropic.RateLimitError ? "busy"
                    : error instanceof Anthropic.AuthenticationError ? "config"
                    : error instanceof Anthropic.APIUserAbortError ? "aborted"
                    : "failed";
                if (code !== "aborted") console.error("Interpret API error:", error instanceof Anthropic.APIError ? `${error.status} ${error.name}` : (error as Error)?.name);
                write(`${ERROR_MARK}${code}`);
            } finally {
                controller.close();
            }
        },
    });
    return new Response(stream, {
        headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
    });
}
