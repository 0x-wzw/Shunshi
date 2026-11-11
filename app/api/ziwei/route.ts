import { NextRequest, NextResponse } from "next/server";
import { parseChartRequest } from "@/lib/shunshi/input";
import { chartFromClock } from "@/lib/ziwei";
import { buildZiweiCalibration } from "@/lib/ziwei/calibration";
import { detectPatterns } from "@/lib/ziwei/patterns";
import { BirthInputError } from "@/lib/time/birth-moment";

export const runtime = "nodejs";

/**
 * POST /api/ziwei
 * Full Zi Wei Dou Shu chart (12 palaces, 大限, 四化, 格局) from a clock reading + birthplace.
 * Same body as POST /api/shunshi, minus `question`.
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
        return NextResponse.json({
            success: true,
            data: {
                chart,
                patterns: detectPatterns(chart),
                calibration: buildZiweiCalibration(chart, parsed.targetDate ?? new Date()),
                time: {
                    clock: moment.clock,
                    utcOffsetMinutes: moment.utcOffsetMinutes,
                    offsetSource: moment.offsetSource,
                    trueSolar: { date: moment.solarDate, hour: moment.solarHour, minute: moment.solarMinute },
                    ziweiDate: moment.ziweiDate,
                    shichen: moment.branch,
                    notes: moment.notes,
                },
            },
        });
    } catch (error) {
        if (error instanceof RangeError) {
            return NextResponse.json({ success: false, error: error.message }, { status: 400 });
        }
        console.error("Ziwei API error:", error);
        return NextResponse.json({ success: false, error: "Engine failure" }, { status: 500 });
    }
}
