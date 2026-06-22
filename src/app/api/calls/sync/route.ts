import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  deriveOutcome,
  extractAnalysis,
  extractRecordingUrl,
  extractTranscript,
  fetchVapiCall,
  getVapiConfig,
  mapVapiStatus,
} from "@/lib/vapi";

export const dynamic = "force-dynamic";

// POST /api/calls/sync
// Pulls the current state of every non-terminal call straight from Vapi and
// updates our DB. This keeps the dashboard live during LOCAL development where
// Vapi's webhook can't reach localhost. In production the webhook does this
// instantly; sync is a harmless backstop.
export async function POST() {
  const { configured } = getVapiConfig();
  if (!configured) return NextResponse.json({ synced: 0, skipped: "vapi not configured" });

  const pending = await prisma.call.findMany({
    where: {
      status: { in: ["queued", "ringing", "in-progress"] },
      vapiCallId: { not: null },
    },
    take: 25,
  });

  let synced = 0;

  await Promise.all(
    pending.map(async (call) => {
      try {
        const data = await fetchVapiCall(call.vapiCallId!);
        if (!data) return;

        const mapped = mapVapiStatus(data.status);
        const isEnded = data.status === "ended";

        if (isEnded) {
          const endedReason = data.endedReason ?? null;
          const failed = /error|failed|invalid|blocked|rejected/i.test(endedReason ?? "");
          // Only treat the call as "connected" if Vapi reports a real start time;
          // unanswered calls have no startedAt and therefore zero talk time.
          const startedAt = data.startedAt ? new Date(data.startedAt) : null;
          const endedAt = data.endedAt ? new Date(data.endedAt) : new Date();
          const durationSec = startedAt
            ? Math.max(0, Math.round((endedAt.getTime() - startedAt.getTime()) / 1000))
            : 0;
          const status = failed ? "failed" : "completed";
          const analysis = extractAnalysis(data);
          const outcome = deriveOutcome({
            endedReason,
            summary: analysis.summary,
            durationSec,
            status,
            interested: analysis.interested,
            nextStep: analysis.nextStep,
          });

          await prisma.call.update({
            where: { id: call.id },
            data: {
              status,
              startedAt,
              endedAt,
              durationSec,
              recordingUrl: extractRecordingUrl(data) ?? call.recordingUrl,
              transcript: extractTranscript(data) ?? call.transcript,
              summary: analysis.summary ?? call.summary,
              cost: typeof data.cost === "number" ? data.cost : call.cost,
              endedReason,
              outcome,
              interested: analysis.interested ?? call.interested,
              interestLevel: analysis.interestLevel ?? call.interestLevel,
              conclusion: analysis.conclusion ?? call.conclusion,
              nextStep: analysis.nextStep ?? call.nextStep,
              successScore: analysis.successScore ?? call.successScore,
              structuredData: analysis.structuredData ?? call.structuredData,
            },
          });
          synced++;
        } else if (mapped && mapped !== call.status) {
          await prisma.call.update({
            where: { id: call.id },
            data: {
              status: mapped,
              ...(mapped === "in-progress" && !call.startedAt
                ? { startedAt: data.startedAt ? new Date(data.startedAt) : new Date() }
                : {}),
            },
          });
          synced++;
        }
      } catch (err) {
        console.error(`sync failed for call ${call.id}:`, err);
      }
    }),
  );

  return NextResponse.json({ synced, checked: pending.length });
}
