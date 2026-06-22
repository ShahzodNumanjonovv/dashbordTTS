"use client";

import { FileText, Building2, Clock, Music4, Download } from "lucide-react";
import type { CallDTO, CallOutcome } from "@/lib/types";
import { StatusBadge } from "./StatusBadge";
import { ConclusionBlock } from "./ConclusionBlock";
import { LiveTranscript } from "./LiveTranscript";
import { assistantLabel } from "@/lib/assistants";
import { formatDuration, timeAgo, formatCost } from "@/lib/format";

const OUTCOME: Record<CallOutcome, { label: string; cls: string }> = {
  booked: { label: "Booked", cls: "border-success/30 bg-success/10 text-success" },
  interested: { label: "Interested", cls: "border-info/30 bg-info/10 text-info" },
  "not-interested": { label: "Not interested", cls: "border-border-strong bg-panel-2 text-muted" },
  "no-answer": { label: "No answer", cls: "border-warning/30 bg-warning/10 text-warning" },
  voicemail: { label: "Voicemail", cls: "border-warning/30 bg-warning/10 text-warning" },
  failed: { label: "Failed", cls: "border-danger/30 bg-danger/10 text-danger" },
  unknown: { label: "Unknown", cls: "border-border-strong bg-panel-2 text-muted" },
};

function OutcomeChip({ outcome }: { outcome: CallOutcome }) {
  const o = OUTCOME[outcome] ?? OUTCOME.unknown;
  return (
    <span className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${o.cls}`}>
      {o.label}
    </span>
  );
}

export function CallRow({
  call,
  onOpenTranscript,
}: {
  call: CallDTO;
  onOpenTranscript: (call: CallDTO) => void;
}) {
  const hasTranscript = Boolean(call.transcript || call.summary);
  const isLive = call.status === "ringing" || call.status === "in-progress";

  return (
    <article className="rounded-card border border-border bg-panel-2/60 p-4 transition hover:border-border-strong hover:bg-panel-2 animate-fade-in">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-sm font-semibold text-text">
              {call.name || <span className="text-muted">No name</span>}
            </h3>
            {call.outcome && <OutcomeChip outcome={call.outcome} />}
          </div>

          {call.company && (
            <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
              <Building2 size={12} className="shrink-0 text-muted-2" />
              <span className="truncate">{call.company}</span>
            </div>
          )}

          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            <span className="data text-muted">{call.phone}</span>
            <span className="text-muted-2">·</span>
            <span className="text-muted-2">{assistantLabel(call.assistantKey)}</span>
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-end gap-2">
          <StatusBadge status={call.status} />
          <div className="flex items-center gap-2 text-[11px] text-muted-2">
            <span className="flex items-center gap-1">
              <Clock size={11} />
              <span className="data">{timeAgo(call.createdAt)}</span>
            </span>
          </div>
        </div>
      </div>

      {/* Meta row */}
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted">
        <span>
          Duration <span className="data text-text/80">{formatDuration(call.durationSec)}</span>
        </span>
        {call.cost != null && (
          <span>
            Cost <span className="data text-text/80">{formatCost(call.cost)}</span>
          </span>
        )}
        {call.endedReason && (
          <span className="truncate">
            Ended <span className="text-muted-2">{call.endedReason}</span>
          </span>
        )}
      </div>

      {/* Live transcript while the call is active */}
      {isLive && <LiveTranscript callId={call.id} />}

      {/* AI conclusion (after the call ends) */}
      <ConclusionBlock call={call} />

      {/* Recording */}
      {call.recordingUrl ? (
        <div className="mt-3">
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <audio controls preload="none" src={call.recordingUrl}>
                Your browser does not support audio playback.
              </audio>
            </div>
            <a
              href={`/api/calls/${call.id}/recording`}
              className="flex h-[34px] shrink-0 items-center gap-1.5 rounded-lg border border-border bg-panel-2 px-2.5 text-xs text-muted transition hover:border-accent/40 hover:text-accent-soft"
              title="Download recording (.wav)"
            >
              <Download size={13} />
              <span className="hidden sm:inline">Save</span>
            </a>
          </div>
        </div>
      ) : (
        <div className="mt-3 flex items-center gap-1.5 text-[11px] text-muted-2">
          <Music4 size={12} />
          No recording
        </div>
      )}

      {/* Transcript button */}
      {hasTranscript && (
        <div className="mt-3">
          <button
            onClick={() => onOpenTranscript(call)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-panel px-2.5 py-1.5 text-xs font-medium text-text transition hover:border-accent/40 hover:text-accent-soft"
          >
            <FileText size={13} />
            View full transcript
          </button>
        </div>
      )}
    </article>
  );
}
