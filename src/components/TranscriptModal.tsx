"use client";

import { useEffect } from "react";
import { X, FileText } from "lucide-react";
import type { CallDTO } from "@/lib/types";
import { StatusBadge } from "./StatusBadge";
import { ConclusionBlock } from "./ConclusionBlock";
import { assistantLabel } from "@/lib/assistants";
import { formatDuration, formatCost, formatClock } from "@/lib/format";

export function TranscriptModal({
  call,
  onClose,
}: {
  call: CallDTO | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!call) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [call, onClose]);

  if (!call) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Call transcript"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-panel border border-border bg-panel shadow-panel animate-fade-in sm:rounded-panel"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-base font-semibold text-text">
                {call.name || "No name"}
              </h2>
              <StatusBadge status={call.status} />
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
              <span className="data">{call.phone}</span>
              {call.company && <span>· {call.company}</span>}
              <span>· {assistantLabel(call.assistantKey)}</span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted transition hover:bg-panel-2 hover:text-text"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        {/* Meta */}
        <div className="grid grid-cols-3 gap-px border-b border-border bg-border text-center sm:grid-cols-4">
          <Meta label="Duration" value={formatDuration(call.durationSec)} />
          <Meta label="Cost" value={formatCost(call.cost)} />
          <Meta label="Started" value={formatClock(call.startedAt)} />
          <Meta label="Ended" value={formatClock(call.endedAt)} className="hidden sm:block" />
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5">
          <ConclusionBlock call={call} />

          <div>
            <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
              <FileText size={13} /> Transcript
            </h3>
            {call.transcript ? (
              <pre className="whitespace-pre-wrap rounded-xl border border-border bg-panel-2 p-3.5 font-mono text-[13px] leading-relaxed text-text/85">
                {call.transcript}
              </pre>
            ) : (
              <p className="rounded-xl border border-border bg-panel-2 p-3.5 text-sm text-muted">
                No transcript available for this call.
              </p>
            )}
          </div>

          {call.recordingUrl && (
            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
                Recording
              </h3>
              <audio controls preload="none" src={call.recordingUrl}>
                Your browser does not support audio playback.
              </audio>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Meta({
  label,
  value,
  className = "",
}: {
  label: string;
  value: string;
  className?: string;
}) {
  return (
    <div className={`bg-panel px-3 py-3 ${className}`}>
      <div className="text-[10px] uppercase tracking-wide text-muted-2">{label}</div>
      <div className="data mt-0.5 text-sm text-text">{value}</div>
    </div>
  );
}
