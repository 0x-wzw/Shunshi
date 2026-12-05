import { NextRequest, NextResponse } from "next/server";
import { visitorId } from "@/lib/server/visitor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/session — opaque per-IP visitor id; the browser wipes local Shunshi state when it changes. */
export function GET(req: NextRequest) {
    return NextResponse.json({ visitor: visitorId(req.headers) }, { headers: { "Cache-Control": "no-store" } });
}
