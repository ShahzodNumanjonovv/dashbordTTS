import type { CallStatus } from "@/lib/types";

const CONFIG: Record<
  CallStatus,
  { label: string; dot: string; text: string; ring: string; live?: boolean }
> = {
  queued: {
    label: "Queued",
    dot: "bg-muted",
    text: "text-muted",
    ring: "border-border-strong bg-panel-2",
  },
  ringing: {
    label: "Ringing",
    dot: "bg-warning",
    text: "text-warning",
    ring: "border-warning/30 bg-warning/10",
    live: true,
  },
  "in-progress": {
    label: "In progress",
    dot: "bg-accent",
    text: "text-accent-soft",
    ring: "border-accent/35 bg-accent/10",
    live: true,
  },
  completed: {
    label: "Completed",
    dot: "bg-success",
    text: "text-success",
    ring: "border-success/30 bg-success/10",
  },
  failed: {
    label: "Failed",
    dot: "bg-danger",
    text: "text-danger",
    ring: "border-danger/30 bg-danger/10",
  },
};

export function StatusBadge({ status }: { status: CallStatus }) {
  const cfg = CONFIG[status] ?? CONFIG.queued;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${cfg.ring} ${cfg.text}`}
    >
      <span className="relative flex h-1.5 w-1.5">
        {cfg.live && (
          <span
            className={`absolute inline-flex h-full w-full rounded-full ${cfg.dot} opacity-75 animate-pulse-ring`}
          />
        )}
        <span className={`relative inline-flex h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
      </span>
      {cfg.label}
    </span>
  );
}
