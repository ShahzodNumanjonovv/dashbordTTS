import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { toCallDTO } from "@/lib/serialize";
import { normalizeE164 } from "@/lib/phone";
import { isAssistantKey, resolveAssistantId } from "@/lib/assistants";
import { createPhoneCall, getVapiConfig, VapiError } from "@/lib/vapi";

export const dynamic = "force-dynamic";

const BodySchema = z.object({
  name: z.string().trim().max(120).optional().nullable(),
  company: z.string().trim().max(160).optional().nullable(),
  // Email is optional and only passed through to the assistant / stored for
  // reference — we don't block a call over a malformed address.
  email: z.string().trim().max(160).optional().nullable(),
  phone: z.string().trim().min(5).max(32),
  assistantKey: z.string(),
});

// POST /api/calls/start
export async function POST(req: NextRequest) {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = BodySchema.safeParse(json);
  if (!parsed.success) {
    const fieldErrors = parsed.error.flatten().fieldErrors;
    const first = Object.entries(fieldErrors)[0];
    const message = first ? `${first[0]}: ${first[1]?.[0] ?? "invalid"}` : "Invalid input";
    return NextResponse.json({ error: message, details: fieldErrors }, { status: 400 });
  }
  const { name, company, email, phone, assistantKey } = parsed.data;

  // 1. Validate assistant key.
  if (!isAssistantKey(assistantKey)) {
    return NextResponse.json({ error: "Unknown assistant" }, { status: 400 });
  }

  // 2. Normalize phone -> E.164.
  const e164 = normalizeE164(phone);
  if (!e164) {
    return NextResponse.json(
      { error: "Phone must be a valid E.164 number, e.g. +14155552671" },
      { status: 400 },
    );
  }

  // 3. Do-Not-Call check.
  const dnc = await prisma.doNotCall.findUnique({ where: { phone: e164 } });
  if (dnc) {
    return NextResponse.json(
      { error: "This number is on the Do-Not-Call list and was not dialed." },
      { status: 409 },
    );
  }

  // 4. Resolve assistant + Vapi config.
  const assistantId = resolveAssistantId(assistantKey);
  const { phoneNumberId, configured } = getVapiConfig();
  if (!configured || !assistantId) {
    return NextResponse.json(
      {
        error:
          "Vapi is not fully configured. Set VAPI_API_KEY, VAPI_PHONE_NUMBER_ID and the assistant id for this key.",
      },
      { status: 503 },
    );
  }

  // 5. Persist a queued row first (so the call is tracked even if Vapi is slow).
  const call = await prisma.call.create({
    data: {
      name: name || null,
      company: company || null,
      email: email || null,
      phone: e164,
      assistantKey,
      status: "queued",
    },
  });

  // 6. Trigger Vapi.
  try {
    const vapiCall = await createPhoneCall({
      assistantId,
      phoneNumberId: phoneNumberId!,
      phone: e164,
      name,
      company,
      email,
    });

    const updated = await prisma.call.update({
      where: { id: call.id },
      data: {
        vapiCallId: vapiCall.id,
        status: "queued",
        // startedAt is set later from Vapi (the real connect time), so that
        // unanswered calls don't report a bogus duration.
      },
    });

    return NextResponse.json({ callId: updated.id, call: toCallDTO(updated) }, { status: 201 });
  } catch (err) {
    // Mark the row failed so the operator sees what happened.
    const message =
      err instanceof VapiError
        ? `Vapi error (${err.status}): ${err.body?.slice(0, 300) || err.message}`
        : "Failed to start the call";
    console.error("POST /api/calls/start failed:", err);

    const failed = await prisma.call.update({
      where: { id: call.id },
      data: { status: "failed", endedReason: "start-failed", outcome: "failed" },
    });

    return NextResponse.json(
      { error: message, callId: failed.id, call: toCallDTO(failed) },
      { status: 502 },
    );
  }
}
