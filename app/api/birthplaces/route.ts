import { NextRequest, NextResponse } from "next/server";
import { searchBirthplaces } from "@/lib/geo/cities";

/** GET /api/birthplaces?q=kuala — birthplace ids for true-solar-time correction. */
export async function GET(req: NextRequest) {
    const q = (new URL(req.url).searchParams.get("q") ?? "").slice(0, 40);
    return NextResponse.json({ success: true, data: searchBirthplaces(q, 30) });
}
