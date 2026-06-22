import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { StatsDTO } from "@/lib/types";

export const dynamic = "force-dynamic";

// GET /api/stats -> dashboard strip metrics (today-scoped where it makes sense).
export async function GET() {
  try {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const [today, completedToday, bookedToday, costAgg] = await Promise.all([
      prisma.call.findMany({
        where: { createdAt: { gte: startOfDay } },
        select: { status: true, durationSec: true },
      }),
      prisma.call.findMany({
        where: {
          createdAt: { gte: startOfDay },
          status: "completed",
          durationSec: { gt: 0 },
        },
        select: { durationSec: true },
      }),
      prisma.call.count({
        where: { createdAt: { gte: startOfDay }, outcome: "booked" },
      }),
      prisma.call.aggregate({ _sum: { cost: true } }),
    ]);

    const callsToday = today.length;
    const connected = completedToday.length;
    const connectRate = callsToday > 0 ? Math.round((connected / callsToday) * 100) : 0;

    const totalDur = completedToday.reduce((acc, c) => acc + (c.durationSec ?? 0), 0);
    const avgDurationSec = connected > 0 ? Math.round(totalDur / connected) : 0;

    const balance = Number(process.env.CITIFUEL_CREDIT_BALANCE ?? 500);
    const spent = costAgg._sum.cost ?? 0;
    const credits = Math.max(0, Math.round((balance - spent) * 100) / 100);

    const stats: StatsDTO = {
      callsToday,
      connectRate,
      meetingsBooked: bookedToday,
      avgDurationSec,
      credits,
    };
    return NextResponse.json(stats);
  } catch (err) {
    console.error("GET /api/stats failed:", err);
    return NextResponse.json({ error: "Failed to load stats" }, { status: 500 });
  }
}
