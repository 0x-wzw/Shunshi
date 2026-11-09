import { NextRequest, NextResponse } from "next/server";
import { corpusSize, ncContentEnabled, searchTianji, TIANJI_LICENSE } from "@/lib/knowledge/tianji-quotes";

export const runtime = "nodejs";

/**
 * GET /api/knowledge/tianji?q=七杀,命宫&book=01-stars&limit=10
 * Search the 1,848-quote 《天纪 · 紫微斗数》 corpus; each hit links to the second in the source video.
 * CC BY-NC-SA 4.0: disabled unless SHUNSHI_ENABLE_NC_CONTENT=1 (non-commercial deployments only).
 */
export async function GET(req: NextRequest) {
    if (!ncContentEnabled()) {
        return NextResponse.json({
            success: false,
            error: "Tianji corpus is CC BY-NC-SA 4.0 and disabled. Set SHUNSHI_ENABLE_NC_CONTENT=1 for non-commercial use.",
            license: TIANJI_LICENSE,
        }, { status: 403 });
    }
    const sp = new URL(req.url).searchParams;
    const terms = (sp.get("q") ?? "").slice(0, 100).split(/[,，\s]+/).filter(Boolean).slice(0, 8);
    const book = sp.get("book") ?? undefined;
    if (book && !/^\d{2}-[a-z]+$/.test(book)) {
        return NextResponse.json({ success: false, error: "book must look like 01-stars" }, { status: 400 });
    }
    const limit = Math.min(Math.max(Number(sp.get("limit")) || 10, 1), 50);
    return NextResponse.json({
        success: true,
        license: TIANJI_LICENSE,
        corpus: corpusSize(),
        data: searchTianji(terms, { limit, book }),
    });
}
