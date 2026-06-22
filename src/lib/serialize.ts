import type { Call } from "@prisma/client";
import type { CallDTO, CallStatus, CallOutcome } from "./types";

// Convert a Prisma Call row into the API DTO (dates -> ISO strings).
export function toCallDTO(c: Call): CallDTO {
  return {
    id: c.id,
    name: c.name,
    company: c.company,
    email: c.email,
    phone: c.phone,
    assistantKey: c.assistantKey,
    vapiCallId: c.vapiCallId,
    status: c.status as CallStatus,
    startedAt: c.startedAt ? c.startedAt.toISOString() : null,
    endedAt: c.endedAt ? c.endedAt.toISOString() : null,
    durationSec: c.durationSec,
    recordingUrl: c.recordingUrl,
    transcript: c.transcript,
    summary: c.summary,
    outcome: (c.outcome as CallOutcome) ?? null,
    endedReason: c.endedReason,
    cost: c.cost,
    interested: c.interested,
    interestLevel: c.interestLevel,
    conclusion: c.conclusion,
    nextStep: c.nextStep,
    successScore: c.successScore,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
  };
}
