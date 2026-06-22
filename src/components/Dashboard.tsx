"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Menu, Activity } from "lucide-react";
import type { CallDTO, StatsDTO } from "@/lib/types";
import { isTerminal } from "@/lib/types";
import { Sidebar } from "./Sidebar";
import { StatsStrip } from "./StatsStrip";
import { StartCallPanel, type StartPayload } from "./StartCallPanel";
import { RecentCalls } from "./RecentCalls";
import { TranscriptModal } from "./TranscriptModal";

const LIVE_POLL_MS = 3000;
const IDLE_POLL_MS = 15000;

export function Dashboard() {
  const [calls, setCalls] = useState<CallDTO[]>([]);
  const [stats, setStats] = useState<StatsDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openCall, setOpenCall] = useState<CallDTO | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Track optimistic (not-yet-persisted) rows so polling doesn't drop them.
  const optimisticIds = useRef<Set<string>>(new Set());

  const live = calls.some((c) => !isTerminal(c.status));

  const fetchCalls = useCallback(async () => {
    try {
      const res = await fetch("/api/calls?limit=50", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: { calls: CallDTO[] } = await res.json();

      setCalls((prev) => {
        // Keep any optimistic rows the server hasn't returned yet.
        const serverIds = new Set(data.calls.map((c) => c.id));
        const pendingOptimistic = prev.filter(
          (c) => optimisticIds.current.has(c.id) && !serverIds.has(c.id),
        );
        return [...pendingOptimistic, ...data.calls];
      });
      setError(null);
    } catch (err) {
      console.error(err);
      setError("Network error while loading calls.");
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchStats = useCallback(async () => {
    try {
      const res = await fetch("/api/stats", { cache: "no-store" });
      if (res.ok) setStats(await res.json());
    } catch {
      /* stats are non-critical; ignore transient errors */
    }
  }, []);

  // Pull fresh state from Vapi for any non-terminal call. This keeps the
  // dashboard live even when Vapi's webhook can't reach this host (local dev).
  const syncFromVapi = useCallback(async () => {
    try {
      await fetch("/api/calls/sync", { method: "POST", cache: "no-store" });
    } catch {
      /* best-effort */
    }
  }, []);

  const refreshAll = useCallback(() => {
    void fetchCalls();
    void fetchStats();
  }, [fetchCalls, fetchStats]);

  // Initial load (sync first, in case calls were left in-flight).
  useEffect(() => {
    (async () => {
      await syncFromVapi();
      refreshAll();
    })();
  }, [syncFromVapi, refreshAll]);

  // Adaptive polling: fast while any call is live, slow otherwise.
  useEffect(() => {
    const interval = live ? LIVE_POLL_MS : IDLE_POLL_MS;
    const id = window.setInterval(async () => {
      if (live) await syncFromVapi();
      refreshAll();
    }, interval);
    return () => window.clearInterval(id);
  }, [live, refreshAll, syncFromVapi]);

  // Keep the open modal in sync with fresh data.
  useEffect(() => {
    if (!openCall) return;
    const fresh = calls.find((c) => c.id === openCall.id);
    if (fresh && fresh.updatedAt !== openCall.updatedAt) setOpenCall(fresh);
  }, [calls, openCall]);

  const handleStart = useCallback(
    async (payload: StartPayload): Promise<{ ok: boolean; error?: string }> => {
      // 1. Optimistic row.
      const tempId = `temp-${payload.phone}-${calls.length}-${performance.now()}`;
      optimisticIds.current.add(tempId);
      const nowIso = new Date().toISOString();
      const optimistic: CallDTO = {
        id: tempId,
        name: payload.name,
        company: payload.company || null,
        email: payload.email || null,
        phone: payload.phone,
        assistantKey: payload.assistantKey,
        vapiCallId: null,
        status: "queued",
        startedAt: null,
        endedAt: null,
        durationSec: null,
        recordingUrl: null,
        transcript: null,
        summary: null,
        outcome: null,
        endedReason: null,
        cost: null,
        interested: null,
        interestLevel: null,
        conclusion: null,
        nextStep: null,
        successScore: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setCalls((prev) => [optimistic, ...prev]);

      // 2. Fire the request.
      try {
        const res = await fetch("/api/calls/start", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
          // Replace optimistic row with the failed real row if present, else drop it.
          optimisticIds.current.delete(tempId);
          setCalls((prev) => {
            const without = prev.filter((c) => c.id !== tempId);
            return data?.call ? [data.call as CallDTO, ...without] : without;
          });
          return { ok: false, error: data?.error ?? "Failed to start the call." };
        }

        // Success: swap optimistic row for the real one.
        optimisticIds.current.delete(tempId);
        if (data?.call) {
          const real = data.call as CallDTO;
          setCalls((prev) => [real, ...prev.filter((c) => c.id !== tempId)]);
        }
        void fetchStats();
        return { ok: true };
      } catch {
        optimisticIds.current.delete(tempId);
        setCalls((prev) => prev.filter((c) => c.id !== tempId));
        return { ok: false, error: "Network error — the call was not started." };
      }
    },
    [calls.length, fetchStats],
  );

  return (
    <div className="flex min-h-screen">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-border bg-bg/80 px-4 py-3 backdrop-blur sm:px-6">
          <button
            onClick={() => setSidebarOpen(true)}
            className="rounded-lg border border-border p-2 text-muted hover:text-text md:hidden"
            aria-label="Open menu"
          >
            <Menu size={18} />
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-lg font-semibold tracking-tight text-text">
              Dispatch console
            </h1>
            <p className="hidden text-xs text-muted sm:block">
              Launch outbound AI calls and monitor results in real time.
            </p>
          </div>
          <div className="ml-auto flex items-center gap-2 rounded-full border border-border bg-panel-2 px-3 py-1.5 text-xs text-muted">
            <Activity size={13} className={live ? "text-accent" : "text-success"} />
            <span className="data">{live ? "Active calls" : "Idle"}</span>
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 space-y-5 p-4 sm:p-6">
          <StatsStrip stats={stats} loading={loading} />

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,400px)_1fr]">
            <div className="lg:sticky lg:top-24 lg:self-start">
              <StartCallPanel onStart={handleStart} />
            </div>

            <div className="min-h-[60vh] lg:h-[calc(100vh-13rem)]">
              <RecentCalls
                calls={calls}
                loading={loading}
                error={error}
                live={live}
                onRefresh={refreshAll}
                onOpenTranscript={setOpenCall}
              />
            </div>
          </div>
        </main>
      </div>

      <TranscriptModal call={openCall} onClose={() => setOpenCall(null)} />
    </div>
  );
}
