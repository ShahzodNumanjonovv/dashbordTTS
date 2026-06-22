import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { toCallDTO } from "@/lib/serialize";

export const dynamic = "force-dynamic";

// GET /api/calls?limit=50 -> newest first
export async function GET(req: NextRequest) {
  const limitParam = req.nextUrl.searchParams.get("limit");
  const limit = Math.min(Math.max(Number(limitParam) || 50, 1), 200);

  try {
    const calls = await prisma.call.findMany({
      orderBy: { createdAt: "desc" },
      take: limit,
    });
    return NextResponse.json({ calls: calls.map(toCallDTO) });
  } catch (err) {
    console.error("GET /api/calls failed:", err);
    return NextResponse.json(
      { error: "Failed to load calls" },
      { status: 500 },
    );
  }
}
