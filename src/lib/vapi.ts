// Thin server-side Vapi client. We only *trigger* an existing assistant
// and read back results — no voice logic lives here.
//
// Docs: https://docs.vapi.ai/api-reference/calls/create
// (append /llms-full.txt to any docs URL for the agent-readable spec)

import type { CallOutcome, CallStatus } from "./types";

const VAPI_BASE = "https://api.vapi.ai";

export interface CreateCallArgs {
  assistantId: string;
  phoneNumberId: string;
  phone: string; // E.164
  name?: string | null;
  company?: string | null;
  email?: string | null;
}

export interface VapiCallResponse {
  id: string;
  status?: string;
  [key: string]: unknown;
}

export class VapiError extends Error {
  status: number;
  body: string;
  constructor(message: string, status: number, body: string) {
    super(message);
    this.name = "VapiError";
    this.status = status;
    this.body = body;
  }
}

// Post-call analysis configuration sent with every call. The conclusion is
// asked for IN THE LANGUAGE the customer spoke, so the operator reads it
// naturally (e.g. Uzbek/Russian/English).
export const ANALYSIS_PLAN = {
  summaryPrompt:
    "Read the ENTIRE conversation and summarize this sales call in 2-3 sentences. ALWAYS write in English, regardless of the language the customer spoke. Focus on what the customer said and whether they want the CitiFuel fuel card.",
  structuredDataPrompt:
    "Analyze the FULL conversation and decide whether the customer is interested in the CitiFuel fuel card offer. ALWAYS write the 'conclusion' and 'next_step' in English, regardless of the language spoken on the call.",
  structuredDataSchema: {
    type: "object",
    properties: {
      interested: {
        type: "boolean",
        description: "true if the customer showed genuine interest in the offer",
      },
      interest_level: {
        type: "string",
        enum: ["high", "medium", "low"],
        description: "how strong the customer's interest was",
      },
      conclusion: {
        type: "string",
        description: "one short sentence verdict of the conversation",
      },
      next_step: {
        type: "string",
        description: "the recommended next action (e.g. send pricing, call back, none)",
      },
    },
    required: ["interested", "interest_level", "conclusion"],
  },
  successEvaluationPrompt:
    "Rate how successful this sales call was at moving the lead toward signing up for the fuel card.",
  successEvaluationRubric: "NumericScale",
} as const;

export function getVapiConfig() {
  const apiKey = process.env.VAPI_API_KEY?.trim();
  const phoneNumberId = process.env.VAPI_PHONE_NUMBER_ID?.trim();
  return { apiKey, phoneNumberId, configured: Boolean(apiKey && phoneNumberId) };
}

/** Create an outbound phone call through Vapi. */
export async function createPhoneCall(args: CreateCallArgs): Promise<VapiCallResponse> {
  const { apiKey } = getVapiConfig();
  if (!apiKey) {
    throw new VapiError("VAPI_API_KEY is not configured", 500, "");
  }

  // Point this call's server (webhook) at our public URL so Vapi streams live
  // events (status, conversation-update, end-of-call-report) back to us. Set
  // per-call so we never have to modify the assistant in the Vapi dashboard.
  const webhookUrl = process.env.VAPI_WEBHOOK_URL?.trim();
  const webhookSecret = process.env.VAPI_WEBHOOK_SECRET?.trim();

  const payload = {
    assistantId: args.assistantId,
    phoneNumberId: args.phoneNumberId,
    customer: {
      number: args.phone,
      ...(args.name ? { name: args.name } : {}),
    },
    assistantOverrides: {
      variableValues: {
        customer_name: args.name ?? "",
        company_name: args.company ?? "",
        email: args.email ?? "",
      },
      // Ask Vapi to analyze the call after it ends — summary + a structured
      // verdict (interested / not) + a 1–10 success score. No Vapi dashboard
      // setup needed; this travels with the call.
      analysisPlan: ANALYSIS_PLAN,
      ...(webhookUrl
        ? {
            server: {
              url: webhookUrl,
              ...(webhookSecret ? { secret: webhookSecret } : {}),
            },
            // Which events Vapi should push to our server. "transcript" gives
            // word-by-word streaming as each side speaks.
            serverMessages: [
              "transcript",
              "status-update",
              "conversation-update",
              "end-of-call-report",
            ],
          }
        : {}),
    },
  };

  const res = await fetch(`${VAPI_BASE}/call`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
    // Never cache outbound calls.
    cache: "no-store",
  });

  const text = await res.text();
  if (!res.ok) {
    throw new VapiError(`Vapi create call failed (${res.status})`, res.status, text);
  }

  let data: VapiCallResponse;
  try {
    data = JSON.parse(text) as VapiCallResponse;
  } catch {
    throw new VapiError("Vapi returned a non-JSON response", res.status, text);
  }
  if (!data.id) {
    throw new VapiError("Vapi response missing call id", res.status, text);
  }
  return data;
}

/** Fetch a single call's current state from Vapi (used for polling sync). */
export async function fetchVapiCall(vapiCallId: string): Promise<VapiWebhookMessage | null> {
  const { apiKey } = getVapiConfig();
  if (!apiKey) throw new VapiError("VAPI_API_KEY is not configured", 500, "");

  const res = await fetch(`${VAPI_BASE}/call/${vapiCallId}`, {
    headers: { Authorization: `Bearer ${apiKey}` },
    cache: "no-store",
  });
  if (res.status === 404) return null;
  const text = await res.text();
  if (!res.ok) throw new VapiError(`Vapi get call failed (${res.status})`, res.status, text);
  try {
    return JSON.parse(text) as VapiWebhookMessage;
  } catch {
    return null;
  }
}

/** Map a raw Vapi status string to our internal CallStatus. */
export function mapVapiStatus(raw?: string | null): CallStatus | null {
  if (!raw) return null;
  switch (raw) {
    case "scheduled":
    case "queued":
      return "queued";
    case "ringing":
      return "ringing";
    case "in-progress":
    case "forwarding":
      return "in-progress";
    case "ended":
      return "completed";
    default:
      return null;
  }
}

/**
 * Derive a human outcome from the end-of-call report.
 * endedReason taxonomy varies; we bucket the common cases.
 */
export function deriveOutcome(input: {
  endedReason?: string | null;
  summary?: string | null;
  durationSec?: number | null;
  status?: string | null;
  interested?: boolean | null;
  nextStep?: string | null;
}): CallOutcome {
  const reason = (input.endedReason ?? "").toLowerCase();
  const summary = (input.summary ?? "").toLowerCase();
  const nextStep = (input.nextStep ?? "").toLowerCase();

  // Connection-level reasons take priority.
  if (/no-answer|no_answer|noanswer|busy|did-not-answer/.test(reason)) return "no-answer";
  if (/voicemail|machine|answering/.test(reason)) return "voicemail";
  if (/error|failed|fail|invalid|blocked|rejected/.test(reason)) return "failed";

  // Prefer the AI structured verdict when available.
  if (input.interested === true) {
    if (/book|schedule|meeting|demo|appointment|sign up|sign-up/.test(nextStep + " " + summary)) {
      return "booked";
    }
    return "interested";
  }
  if (input.interested === false) return "not-interested";

  // Fall back to summary keywords.
  if (/booked|scheduled a (meeting|call)|set up a (meeting|demo)|appointment/.test(summary)) {
    return "booked";
  }
  if (/interested|wants? (more|to learn)|follow.?up|callback/.test(summary)) return "interested";
  if (/not interested|no thanks|declined|do not call/.test(summary)) return "not-interested";

  if (input.status === "completed" && (input.durationSec ?? 0) > 0) return "interested";
  return "unknown";
}

// ── Webhook payload helpers ──────────────────────────────────────────────

export interface VapiWebhookMessage {
  type?: string;
  status?: string;
  endedReason?: string;
  summary?: string;
  cost?: number;
  durationSeconds?: number;
  startedAt?: string;
  endedAt?: string;
  transcript?: string;
  recordingUrl?: string;
  call?: { id?: string; status?: string; [k: string]: unknown };
  artifact?: {
    transcript?: string;
    recordingUrl?: string;
    recording?: {
      url?: string;
      stereoUrl?: string;
      mono?: { combinedUrl?: string; [k: string]: unknown };
      [k: string]: unknown;
    };
    [k: string]: unknown;
  };
  analysis?: {
    summary?: string;
    structuredData?: Record<string, unknown>;
    successEvaluation?: string | number;
    [k: string]: unknown;
  };
  messages?: Array<{ role?: string; message?: string; [k: string]: unknown }>;
  [key: string]: unknown;
}

export interface CallAnalysis {
  summary: string | null;
  interested: boolean | null;
  interestLevel: string | null;
  conclusion: string | null;
  nextStep: string | null;
  successScore: number | null;
  structuredData: string | null; // raw JSON
}

/** Pull the structured AI analysis out of a webhook message or call object. */
export function extractAnalysis(msg: VapiWebhookMessage): CallAnalysis {
  const sd = msg.analysis?.structuredData ?? undefined;
  const successRaw = msg.analysis?.successEvaluation;
  let successScore: number | null = null;
  if (typeof successRaw === "number") successScore = Math.round(successRaw);
  else if (typeof successRaw === "string") {
    const n = parseInt(successRaw, 10);
    successScore = Number.isNaN(n) ? null : n;
  }

  const get = (k: string): unknown => (sd && typeof sd === "object" ? sd[k] : undefined);

  return {
    summary: extractSummary(msg),
    interested: typeof get("interested") === "boolean" ? (get("interested") as boolean) : null,
    interestLevel: typeof get("interest_level") === "string" ? (get("interest_level") as string) : null,
    conclusion: typeof get("conclusion") === "string" ? (get("conclusion") as string) : null,
    nextStep: typeof get("next_step") === "string" ? (get("next_step") as string) : null,
    successScore,
    structuredData: sd ? JSON.stringify(sd) : null,
  };
}

/** Pull the recording URL out of whichever field Vapi populated. */
export function extractRecordingUrl(msg: VapiWebhookMessage): string | null {
  return (
    msg.recordingUrl ??
    msg.artifact?.recordingUrl ??
    msg.artifact?.recording?.url ??
    msg.artifact?.recording?.stereoUrl ??
    msg.artifact?.recording?.mono?.combinedUrl ??
    null
  );
}

export function extractTranscript(msg: VapiWebhookMessage): string | null {
  return msg.transcript ?? msg.artifact?.transcript ?? null;
}

export function extractSummary(msg: VapiWebhookMessage): string | null {
  return msg.summary ?? msg.analysis?.summary ?? null;
}
