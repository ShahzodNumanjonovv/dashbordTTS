// Shared client/server types.

export type CallStatus =
  | "queued"
  | "ringing"
  | "in-progress"
  | "completed"
  | "failed";

export const TERMINAL_STATUSES: CallStatus[] = ["completed", "failed"];

export function isTerminal(status: string): boolean {
  return TERMINAL_STATUSES.includes(status as CallStatus);
}

export type CallOutcome =
  | "booked"
  | "interested"
  | "not-interested"
  | "no-answer"
  | "voicemail"
  | "failed"
  | "unknown";

// Serialized Call as returned by the API (dates as ISO strings).
export interface CallDTO {
  id: string;
  name: string | null;
  company: string | null;
  email: string | null;
  phone: string;
  assistantKey: string;
  vapiCallId: string | null;
  status: CallStatus;
  startedAt: string | null;
  endedAt: string | null;
  durationSec: number | null;
  recordingUrl: string | null;
  transcript: string | null;
  summary: string | null;
  outcome: CallOutcome | null;
  endedReason: string | null;
  cost: number | null;
  interested: boolean | null;
  interestLevel: string | null;
  conclusion: string | null;
  nextStep: string | null;
  successScore: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface StatsDTO {
  callsToday: number;
  connectRate: number; // 0..100
  meetingsBooked: number;
  avgDurationSec: number;
  credits: number;
}
