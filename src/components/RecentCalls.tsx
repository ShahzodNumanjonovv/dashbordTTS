"use client";

import { RefreshCw, RadioTower, Inbox, AlertTriangle } from "lucide-react";
import type { CallDTO } from "@/lib/types";
import { CallRow } from "./CallRow";

export function RecentCalls({
  calls,
  loading,
  error,
  live,
  onRefresh,
  onOpenTranscript,
}: {
  calls: CallDTO[];
  loading: boolean;
  error: string | null;
  live: boolean;
  onRefresh: () => void;
  onOpenTranscript: (call: CallDTO) => void;
}) {
  return (
    <section className="panel relative flex h-full flex-col overflow-hidden">
      <div className="absolute inset-x-0 top-0 h-px hairline" />

      <header className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
        <div className="flex items-center gap-2.5">
          <h2 className="text-base font-semibold tracking-tight text-text">Recent calls</h2>
          {live && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent/10 px-2 py-0.5 text-[11px] font-medium text-accent-soft">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-pulse-ring rounded-full bg-accent opacity-75" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-accent" />
              </span>
              Live
            </span>
          )}
        </div>
        <button
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-panel-2 px-2.5 py-1.5 text-xs text-muted transition hover:border-border-strong hover:text-text disabled:opacity-60"
        >
          <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </header>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
        {error ? (
          <EmptyState
            icon={<AlertTriangle size={22} className="text-danger" />}
            title="Couldn’t load calls"
            body={error}
            action={
              <button
                onClick={onRefresh}
                className="rounded-lg border border-border bg-panel-2 px-3 py-1.5 text-xs text-text hover:border-border-strong"
              >
                Try again
              </button>
            }
          />
        ) : loading && calls.length === 0 ? (
          <SkeletonList />
        ) : calls.length === 0 ? (
          <EmptyState
            icon={<Inbox size={22} className="text-muted" />}
            title="No calls yet"
            body="Start your first call from the panel on the left. It’ll appear here live."
          />
        ) : (
          calls.map((call) => (
            <CallRow key={call.id} call={call} onOpenTranscript={onOpenTranscript} />
          ))
        )}
      </div>
    </section>
  );
}

function SkeletonList() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="rounded-card border border-border bg-panel-2/50 p-4">
          <div className="flex justify-between">
            <div className="space-y-2">
              <div className="h-3.5 w-32 rounded bg-border" />
              <div className="h-2.5 w-24 rounded bg-border/70" />
            </div>
            <div className="h-5 w-16 rounded-full bg-border" />
          </div>
          <div className="mt-4 h-8 w-full animate-pulse rounded-lg bg-border/40" />
        </div>
      ))}
    </div>
  );
}

function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-16 text-center">
      <div className="mb-1 flex h-12 w-12 items-center justify-center rounded-2xl border border-border bg-panel-2">
        {icon}
      </div>
      <h3 className="text-sm font-medium text-text">{title}</h3>
      <p className="max-w-xs text-xs leading-relaxed text-muted">{body}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
