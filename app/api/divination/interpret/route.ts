import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { parseChartRequest } from "@/lib/shunshi/input";
import { divinationReading } from "@/lib/divination/reading";
import { BirthInputError } from "@/lib/time/birth-moment";
import { clientIp } from "@/lib/server/visitor";
import { accessConfig, accessStatus, resolveAccess, verifyPass } from "@/lib/server/interpret-access";
import { LlmError, parseOpenAiConfig, streamOpenAi } from "@/lib/server/llm-openai";
import {
    INTERPRET_SYSTEM, InterpretInputError, buildInterpretPrompt, interpretContext, parseInterpretExtras,
} from "@/lib/divination/interpret";

export const runtime = "nodejs";
export const maxDuration = 300;

const MODEL = process.env.SHUNSHI_INTERPRET_MODEL || "claude-opus-5-5";
const MAX_BODY = 8_000;
/** Marks an in-stream failure after text has started; the client strips and shows it. */
const ERROR_MARK = "\n\n\u2063ERROR:";

/**
 * GET — which ways in are open: own key (always), subscription pass, free quota, subscribe link.
 * With an `x-shunshi-pass` header, also reports whether that pass is valid and when it expires.
 */
export function GET(req: NextRequest) {
    const c = accessConfig();
    const pass = req.headers.get("x-shunshi-pass");
    const check = pass ? verifyPass(pass, c) : null;
    return NextResponse.json({
        ...accessStatus(c),
        ...(check ? { pass: check.ok ? { valid: true, expires: check.payload.exp } : { valid: false, reason: check.reason } } : {}),
    }, { headers: { "Cache-Control": "no-store" } });
}

/**
 * POST /api/divination/interpret — 综合解读.
 * Body: the same birth fields and question as /api/divination, plus the browser-side results:
 *   castValues (six coin line values), throws (the 圣杯 sequence), factors [{key, score, headline}], locale.
 * Headers, one of: `x-shunshi-anthropic-key` (own Anthropic key); `x-shunshi-llm-base`, `-model`, `-protocol`
 * (chat | responses), `-auth` (bearer | api-key | none), `-key` (any OpenAI-protocol endpoint); or
 * `x-shunshi-pass` (subscription).
 * The reading, cast, cup outcome and verdict are recomputed here. Streams the interpretation as
 * plain text. Nothing is logged: no question, no birth data, no model output.
 */
export async function POST(req: NextRequest) {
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

    // Own LLM endpoint, own Anthropic key or subscription pass; keys are used for this call only, never logged.
    const llm = parseOpenAiConfig(req.headers);
    if (llm && "error" in llm) {
        return NextResponse.json({ success: false, code: llm.error, error: accessMessage(llm.error, locale) }, { status: 400 });
    }
    const access = resolveAccess({
        ownLlm: Boolean(llm),
        ownKey: req.headers.get("x-shunshi-anthropic-key"),
        pass: req.headers.get("x-shunshi-pass"),
        client: clientIp(req.headers),
    });
    if (!access.ok) {
        return NextResponse.json({ success: false, code: access.code, error: accessMessage(access.code, locale) }, { status: access.status });
    }

    const encoder = new TextEncoder();
    if (llm) {
        const cfg = llm;
        return new Response(new ReadableStream<Uint8Array>({
            async start(controller) {
                const write = (s: string) => controller.enqueue(encoder.encode(s));
                try {
                    const end = await streamOpenAi(cfg, INTERPRET_SYSTEM, prompt, write, { signal: req.signal });
                    if (end !== "end") write(`${ERROR_MARK}${end}`);
                } catch (error) {
                    const code = error instanceof LlmError ? `llm-${error.code}` : (error as Error)?.name === "AbortError" ? "aborted" : "llm-failed";
                    if (code !== "aborted") console.error("Interpret own-LLM error:", code, error instanceof LlmError ? error.message : "");
                    write(`${ERROR_MARK}${code}`);
                } finally {
                    controller.close();
                }
            },
        }), { headers: STREAM_HEADERS });
    }
    const client = new Anthropic({ apiKey: access.apiKey });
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
                    : error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError ? (access.mode === "own-key" ? "badkey" : "config")
                    : error instanceof Anthropic.BadRequestError && access.mode === "own-key" ? "ownkey-rejected"
                    : error instanceof Anthropic.APIUserAbortError ? "aborted"
                    : "failed";
                if (code !== "aborted") console.error("Interpret API error:", error instanceof Anthropic.APIError ? `${error.status} ${error.name}` : (error as Error)?.name);
                write(`${ERROR_MARK}${code}`);
            } finally {
                controller.close();
            }
        },
    });
    return new Response(stream, { headers: STREAM_HEADERS });
}

const STREAM_HEADERS = { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };

const MESSAGES: Record<string, { zh: string; en: string }> = {
    "badkey": { zh: "API 密钥格式不对（应以 sk-ant- 开头）。", en: "That does not look like an Anthropic API key (it should start with sk-ant-)." },
    "limit": { zh: "本小时使用次数已满，请稍后再试。", en: "Hourly limit reached — try again later." },
    "free-limit": { zh: "本小时免费次数已用完。可使用自己的 API 密钥或订阅。", en: "Free uses for this hour are spent. Use your own API key or subscribe." },
    "pass-limit": { zh: "今日订阅额度已用完，明日恢复。", en: "Today's subscription allowance is used up — it resets within 24 hours." },
    "pass-expired": { zh: "订阅已到期，请续订。", en: "Your subscription pass has expired — please renew." },
    "pass-revoked": { zh: "此订阅码已停用。", en: "This pass has been revoked." },
    "pass-invalid": { zh: "订阅码无效。", en: "That pass code is not valid." },
    "pass-malformed": { zh: "订阅码无效。", en: "That pass code is not valid." },
    "pass-disabled": { zh: "本站未开放订阅。", en: "Subscriptions are not offered on this deployment." },
    "nohouse": { zh: "本站未开放订阅。", en: "Subscriptions are not offered on this deployment." },
    "llm-url": { zh: "接口地址无效：须为 https:// 开头的完整地址。", en: "Invalid endpoint: use a full https:// base URL." },
    "llm-blocked": { zh: "不允许访问内网或本机地址。", en: "Private, local and internal addresses are not allowed." },
    "llm-model": { zh: "请填写模型名称。", en: "Enter the model name." },
    "llm-key": { zh: "请填写 API 密钥（或将认证方式设为「无」）。", en: "Enter the API key (or set authentication to none)." },
    "llm-protocol": { zh: "接口协议无效。", en: "Unknown API protocol." },
    "needs-access": { zh: "请输入自己的 Anthropic API 密钥，或订阅后使用本站密钥。", en: "Add your own Anthropic API key, or subscribe to use ours." },
};
function accessMessage(code: string, locale: "zh" | "en") {
    const m = MESSAGES[code] ?? MESSAGES["needs-access"];
    return locale === "en" ? m.en : m.zh;
}
