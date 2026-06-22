import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { applyTranscript, clearLive } from "@/lib/liveStore";
import {
  deriveOutcome,
  extractAnalysis,
  extractRecordingUrl,
  extractTranscript,
  mapVapiStatus,
  type VapiWebhookMessage,
} from "@/lib/vapi";

export const dynamic = "force-dynamic";

// Vapi posts server messages here. Configure this URL as the assistant's
// Server URL (Vapi -> assistant -> Advanced) and set the shared secret as
// the "x-vapi-secret" header value.
export async function POST(req: NextRequest) {
  // 1. Verify shared secret (if one is configured).
  const expected = process.env.VAPI_WEBHOOK_SECRET?.trim();
  if (expected) {
    const provided =
      req.headers.get("x-vapi-secret") ??
      req.headers.get("x-vapi-signature") ??
      "";
    if (provided !== expected) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  let body: { message?: VapiWebhookMessage };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const message = body?.message;
  if (!message?.type) {
    // Ack anything we don't understand so Vapi doesn't retry forever.
    return NextResponse.json({ ok: true, ignored: true });
  }

  const vapiCallId = message.call?.id;
  if (!vapiCallId) {
    return NextResponse.json({ ok: true, ignored: "no call id" });
  }

  const call = await prisma.call.findUnique({ where: { vapiCallId } });
  if (!call) {
    // Call we didn't originate (or not persisted yet) — ack and move on.
    return NextResponse.json({ ok: true, unknownCall: true });
  }

  try {
    if (message.type === "transcript") {
      // Streaming fragment — fires word-by-word as each side speaks.
      const role = String((message as { role?: string }).role ?? "");
      const text = String((message as { transcript?: string }).transcript ?? "");
      const isFinal =
        String((message as { transcriptType?: string }).transcriptType ?? "") === "final";
      const speaker: "agent" | "customer" | null =
        role === "assistant" || role === "bot"
          ? "agent"
          : role === "user"
            ? "customer"
            : null;
      if (speaker) applyTranscript(vapiCallId, speaker, text, isFinal);

      // Promote status to in-progress on first speech if needed.
      if (call.status === "queued" || call.status === "ringing") {
        await prisma.call.update({
          where: { id: call.id },
          data: { status: "in-progress", startedAt: call.startedAt ?? new Date() },
        });
      }
      return NextResponse.json({ ok: true });
    }

    if (message.type === "conversation-update") {
      // Live conversation snapshot — Vapi sends the whole conversation so far.
      const raw =
        (message as { messages?: Array<Record<string, unknown>> }).messages ??
        (message.artifact?.messages as Array<Record<string, unknown>> | undefined) ??
        (message as { conversation?: Array<Record<string, unknown>> }).conversation ??
        [];
      const turns: Array<{ role: "agent" | "customer"; text: string }> = [];
      for (const m of raw) {
        const role = String((m as { role?: string }).role ?? "");
        const text = String(
          (m as { message?: string }).message ?? (m as { content?: string }).content ?? "",
        ).trim();
        if (!text || role === "system" || role === "tool_calls" || role === "tool_call_result")
          continue;
        if (role === "bot" || role === "assistant") turns.push({ role: "agent", text });
        else if (role === "user") turns.push({ role: "customer", text });
      }
      if (turns.length > 0) {
        await prisma.call.update({
          where: { id: call.id },
          data: {
            liveMessages: JSON.stringify(turns),
            ...(call.status === "queued" || call.status === "ringing"
              ? { status: "in-progress" }
              : {}),
          },
        });
      }
      return NextResponse.json({ ok: true });
    }

    if (message.type === "status-update") {
      const mapped = mapVapiStatus(message.status ?? message.call?.status);
      if (mapped) {
        await prisma.call.update({
          where: { id: call.id },
          data: {
            status: mapped,
            ...(mapped === "in-progress" && !call.startedAt
              ? { startedAt: new Date() }
              : {}),
          },
        });
      }
      return NextResponse.json({ ok: true });
    }

    if (message.type === "end-of-call-report") {
      const recordingUrl = extractRecordingUrl(message);
      const transcript = extractTranscript(message);
      const analysis = extractAnalysis(message);
      const endedReason = message.endedReason ?? null;

      const startedAt = message.startedAt ? new Date(message.startedAt) : call.startedAt;
      const durationSec = startedAt
        ? typeof message.durationSeconds === "number"
          ? Math.round(message.durationSeconds)
          : computeDuration(message.startedAt, message.endedAt)
        : 0;

      const failed = /error|failed|invalid|blocked|rejected/i.test(endedReason ?? "");
      const status = failed ? "failed" : "completed";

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
          endedAt: message.endedAt ? new Date(message.endedAt) : new Date(),
          startedAt,
          durationSec: durationSec ?? call.durationSec,
          recordingUrl: recordingUrl ?? call.recordingUrl,
          transcript: transcript ?? call.transcript,
          summary: analysis.summary ?? call.summary,
          cost: typeof message.cost === "number" ? message.cost : call.cost,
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
      clearLive(vapiCallId);
      return NextResponse.json({ ok: true });
    }

    // Other event types (transcript, speech-update, etc.) — acknowledged, not stored.
    return NextResponse.json({ ok: true, handled: false });
  } catch (err) {
    console.error("Webhook processing failed:", err);
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }
}

function computeDuration(start?: string, end?: string): number | null {
  if (!start || !end) return null;
  const ms = new Date(end).getTime() - new Date(start).getTime();
  if (Number.isNaN(ms) || ms < 0) return null;
  return Math.round(ms / 1000);
}
