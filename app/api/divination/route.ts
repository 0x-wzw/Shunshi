import { NextRequest, NextResponse } from "next/server";
import { parseChartRequest } from "@/lib/shunshi/input";
import { divinationReading } from "@/lib/divination/reading";
import { BirthInputError } from "@/lib/time/birth-moment";

export const runtime = "nodejs";

/**
 * POST /api/divination — the Shunshi 顺势 八卦占卜 reading.
 * Body: birth fields as /api/ziwei (year, month, day, clockHour, clockMinute, gender, birthplace…),
 *       question, optional targetDate ("YYYY-MM-DD[THH]", default now in the birth time zone).
 * Returns 八字, 紫微, 八宅命卦, 本命卦, 当下卦, a 时势 score with its components, and the best
 * windows in the next 30 days. 摇卦 and 打圣杯 run in the browser (lib/iching, lib/divination).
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
        return NextResponse.json({ success: true, data: divinationReading(parsed) });
    } catch (error) {
        if (error instanceof RangeError) {
            return NextResponse.json({ success: false, error: error.message }, { status: 400 });
        }
        console.error("Divination API error:", error);
        return NextResponse.json({ success: false, error: "Engine failure" }, { status: 500 });
    }
}
