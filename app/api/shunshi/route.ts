import { NextRequest, NextResponse } from "next/server";
import { parseChartRequest } from "@/lib/shunshi/input";
import { runHexagramToss, runShunshiDecision } from "@/lib/shunshi/python";
import { chartFromClock } from "@/lib/ziwei";
import { buildZiweiCalibration, crossCheckPillars } from "@/lib/ziwei/calibration";
import { BirthInputError } from "@/lib/time/birth-moment";
import { referencePillars } from "@/lib/bazi/reference";
import { readingsForChart } from "@/lib/readings/for-chart";
import { topicsForQuestion } from "@/lib/readings";
import { niFengshui, niHexagramReading, tianjiCitations } from "@/lib/knowledge/enrich";

export const runtime = "nodejs";

/**
 * POST /api/shunshi
 * Four-stage Shunshi decision flow, now calibrated by two independent natal systems.
 *
 * Body (all optional unless marked):
 *   year*, month*, day*         Gregorian birth date      (legacy: birthYear/birthMonth/birthDay)
 *   clockHour, clockMinute      clock reading, default 12:00 (legacy: birthHour)
 *   gender                      "male" | "female", default "male"
 *   question                    ≤ 500 chars
 *   birthplace                  id from GET /api/birthplaces (sets longitude + timeZone)
 *   longitude, timeZone, utcOffsetMinutes   manual overrides
 *   lateZishi, leapMonth        Zi Wei school conventions
 *   includeZiwei                default true
 *   readings                    "auto" (route from question) | topic list — attaches 紫微解读
 *                               from the v4.0 dataset (year must be indexed locally)
 *   targetDate                  "YYYY-MM-DD[THH]" decision date for 流年/流月/流日/流时 (default now)
 *
 * Pipeline:
 *   clock + place → true solar time (lib/time/birth-moment)
 *     → Python engine: Bazi + hexagram + Kua + 圣杯 (unchanged four stages)
 *     → Zi Wei engine: natal + 大限 + 流年 calibration
 *     → cross-check of Bazi pillars between the two engines
 */
export async function POST(req: NextRequest) {
    let parsed;
    let includeZiwei = true;
    try {
        const raw = await req.json();
        includeZiwei = raw?.includeZiwei !== false;
        parsed = parseChartRequest(raw);
    } catch (error) {
        const message = error instanceof BirthInputError || error instanceof SyntaxError ? error.message : "Invalid request";
        return NextResponse.json({ success: false, error: message }, { status: 400 });
    }

    try {
        const { chart, moment } = chartFromClock(parsed.moment, parsed.gender, { leapMonth: parsed.leapMonth });

        const python = await runShunshiDecision({
            year: moment.solarDate.year,
            month: moment.solarDate.month,
            day: moment.solarDate.day,
            hour: moment.solarHour,
            gender: parsed.gender,
            question: parsed.question,
        });

        const p = python.个人校准?.四柱;
        const crossCheck = p
            ? crossCheckPillars(
                [p.年, p.月, p.日, p.时],
                referencePillars(moment.solarDate.year, moment.solarDate.month, moment.solarDate.day, moment.solarHour, moment.solarMinute),
                chart.lunarInfo.fourPillars,
            )
            : null;

        const readings = parsed.readings
            ? await readingsForChart(
                chart, moment,
                parsed.readings === "auto" ? topicsForQuestion(parsed.question) : parsed.readings,
                { leapMonth: parsed.leapMonth },
            )
            : undefined;

        const sim = python.情景模拟 as { 本卦?: { number?: number }; 变卦?: { number?: number } | null } | undefined;
        const calibration = includeZiwei ? buildZiweiCalibration(chart, parsed.targetDate ?? new Date()) : undefined;

        return NextResponse.json({
            success: true,
            data: {
                ...python,
                时间校准: {
                    clock: moment.clock,
                    utcOffsetMinutes: moment.utcOffsetMinutes,
                    offsetSource: moment.offsetSource,
                    trueSolar: { date: moment.solarDate, hour: moment.solarHour, minute: moment.solarMinute },
                    shichen: moment.branch,
                    notes: moment.notes,
                },
                ...(calibration ? { 紫微校准: calibration } : {}),
                八字交叉验证: crossCheck,
                ...(readings ? { 紫微解读: readings } : {}),
                倪师知识: {
                    卦解: niHexagramReading(sim?.本卦?.number, sim?.变卦?.number),
                    风水: niFengshui(),
                    ...(calibration ? { 天纪引文: tianjiCitations(calibration) } : {}),
                },
            },
        });
    } catch (error) {
        if (error instanceof RangeError) {
            return NextResponse.json({ success: false, error: error.message }, { status: 400 });
        }
        console.error("Shunshi API error:", error);
        return NextResponse.json({ success: false, error: "Engine failure" }, { status: 500 });
    }
}

/**
 * GET /api/shunshi?action=hexagram
 * Coin-toss hexagram reading (no birth info needed).
 */
export async function GET(req: NextRequest) {
    const action = new URL(req.url).searchParams.get("action") || "hexagram";
    if (action !== "hexagram") {
        return NextResponse.json(
            { success: false, error: "Use action=hexagram for coin-toss reading" },
            { status: 400 }
        );
    }
    try {
        return NextResponse.json({ success: true, data: await runHexagramToss() });
    } catch (error) {
        console.error("Shunshi hexagram error:", error);
        return NextResponse.json({ success: false, error: "Engine failure" }, { status: 500 });
    }
}
