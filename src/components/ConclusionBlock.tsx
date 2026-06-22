import { ThumbsUp, ThumbsDown, ArrowRight, Sparkles, Minus } from "lucide-react";
import type { CallDTO } from "@/lib/types";

const LEVEL_LABEL: Record<string, string> = {
  high: "High interest",
  medium: "Medium interest",
  low: "Low interest",
};

export function InterestVerdict({
  interested,
  interestLevel,
}: {
  interested: boolean | null;
  interestLevel: string | null;
}) {
  if (interested === null) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-border-strong bg-panel-2 px-2.5 py-1 text-[11px] font-medium text-muted">
        <Minus size={12} /> No verdict
      </span>
    );
  }
  if (interested) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-success/30 bg-success/10 px-2.5 py-1 text-[11px] font-semibold text-success">
        <ThumbsUp size={12} />
        Interested{interestLevel ? ` · ${LEVEL_LABEL[interestLevel] ?? interestLevel}` : ""}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-danger/30 bg-danger/10 px-2.5 py-1 text-[11px] font-semibold text-danger">
      <ThumbsDown size={12} />
      Not interested
    </span>
  );
}

function ScoreMeter({ score }: { score: number }) {
  const pct = Math.max(0, Math.min(10, score)) * 10;
  const tone =
    score >= 7 ? "bg-success" : score >= 4 ? "bg-warning" : "bg-danger";
  return (
    <div className="flex items-center gap-2">
      <span className="text-[11px] text-muted">Success</span>
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-border">
        <div className={`h-full rounded-full ${tone}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="data text-[11px] text-text/80">{score}/10</span>
    </div>
  );
}

export function ConclusionBlock({ call }: { call: CallDTO }) {
  const hasAnything =
    call.interested !== null ||
    call.conclusion ||
    call.summary ||
    call.successScore !== null;
  if (!hasAnything) return null;

  return (
    <div className="mt-3 rounded-xl border border-accent/15 bg-accent/[0.04] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-accent-soft">
          <Sparkles size={12} /> AI conclusion
        </div>
        <InterestVerdict interested={call.interested} interestLevel={call.interestLevel} />
      </div>

      {(call.conclusion || call.summary) && (
        <p className="mt-2 text-sm leading-relaxed text-text/90">
          {call.conclusion || call.summary}
        </p>
      )}

      <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5">
        {call.successScore !== null && <ScoreMeter score={call.successScore} />}
        {call.nextStep && (
          <span className="inline-flex items-center gap-1.5 text-[11px] text-muted">
            <ArrowRight size={12} className="text-accent-soft" />
            Next: <span className="text-text/80">{call.nextStep}</span>
          </span>
        )}
      </div>
    </div>
  );
}
