import { NextRequest, NextResponse } from "next/server";
import { timingActionInterface, type InterfaceInput } from "@/lib/interface";

export const runtime = "nodejs";

/**
 * POST /api/timing-action — 奇门 × 六爻 timing/action interface.
 * All chart facts are computed from frozen inputs supplied by the caller; nothing is
 * re-cast server-side and no AI is involved. Pure computation, safe for a landing page.
 */
export async function POST(req: NextRequest) {
  let body: InterfaceInput;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ success: false, error: "Invalid JSON" }, { status: 400 });
  }
  try {
    return NextResponse.json({ success: true, data: timingActionInterface(body) });
  } catch (error) {
    const message = error instanceof RangeError ? error.message : "Engine failure";
    return NextResponse.json(
      { success: false, error: message },
      { status: error instanceof RangeError ? 400 : 500 },
    );
  }
}
