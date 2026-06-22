import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getLiveTurns } from "@/lib/liveStore";
import { fetchVapiCall, getVapiConfig, mapVapiStatus } from "@/lib/vapi";

export const dynamic = "force-dynamic";

interface LiveTurn {
  role: "agent" | "customer";
  text: string;
}

// GET /api/calls/:id/live
// Returns the transcript accumulated so far for an in-progress call, polled by
// the UI to render a near-real-time conversation view. (Vapi pushes true live
// transcript only via webhooks, which can't reach localhost — polling the call
// object gives the same content with a few seconds of lag.)
export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } },
) {
  const call = await prisma.call.findUnique({ where: { id: params.id } });
  if (!call) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Fastest path: streaming fragments held in memory (updated by the webhook
  // on every `transcript` event — word-by-word, no DB round-trip).
  if (call.vapiCallId) {
    const liveTurns = getLiveTurns(call.vapiCallId);
    if (liveTurns.length > 0) {
      return NextResponse.json({ status: call.status, turns: liveTurns, transcript: "" });
    }
  }

  // Next: turns the webhook persisted to the DB (conversation-update fallback).
  if (call.liveMessages) {
    try {
      const turns = JSON.parse(call.liveMessages);
      if (Array.isArray(turns) && turns.length > 0) {
        return NextResponse.json({ status: call.status, turns, transcript: "" });
      }
    } catch {
      /* fall through to Vapi */
    }
  }

  if (!call.vapiCallId || !getVapiConfig().configured) {
    return NextResponse.json({ status: call.status, turns: [], transcript: "" });
  }

  try {
    const data = await fetchVapiCall(call.vapiCallId);
    if (!data) return NextResponse.json({ status: call.status, turns: [], transcript: "" });

    const status = mapVapiStatus(data.status) ?? call.status;

    const rawMessages =
      (data.artifact?.messages as Array<Record<string, unknown>> | undefined) ??
      data.messages ??
      [];

    const turns: LiveTurn[] = [];
    for (const m of rawMessages) {
      const role = String((m as { role?: string }).role ?? "");
      const text = String((m as { message?: string }).message ?? "").trim();
      if (!text) continue;
      if (role === "bot" || role === "assistant") turns.push({ role: "agent", text });
      else if (role === "user") turns.push({ role: "customer", text });
    }

    const transcript = (data.transcript ?? data.artifact?.transcript ?? "").toString();

    return NextResponse.json({ status, turns, transcript });
  } catch (err) {
    console.error("live route failed:", err);
    return NextResponse.json({ status: call.status, turns: [], transcript: "" });
  }
}
