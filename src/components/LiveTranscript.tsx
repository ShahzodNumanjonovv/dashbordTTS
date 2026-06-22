"use client";

import { useEffect, useRef, useState } from "react";
import { Radio, Bot, User } from "lucide-react";

interface LiveTurn {
  role: "agent" | "customer";
  text: string;
  final?: boolean;
}

const POLL_MS = 600; // near-real-time without hammering the server

// Polls the live transcript of an active call every 2s and renders it as a
// growing conversation. Shown only while the call is ringing / in-progress.
export function LiveTranscript({ callId }: { callId: string }) {
  const [turns, setTurns] = useState<LiveTurn[]>([]);
  const [fallback, setFallback] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    const tick = async () => {
      try {
        const res = await fetch(`/api/calls/${callId}/live`, { cache: "no-store" });
        if (!res.ok) return;
        const data: { turns: LiveTurn[]; transcript: string } = await res.json();
        if (!active) return;
        setTurns(data.turns ?? []);
        if ((!data.turns || data.turns.length === 0) && data.transcript) {
          setFallback(data.transcript);
        }
      } catch {
        /* ignore transient errors */
      }
    };
    tick();
    const id = window.setInterval(tick, POLL_MS);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, [callId]);

  // Auto-scroll to the newest line.
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [turns, fallback]);

  return (
    <div className="mt-3 rounded-xl border border-accent/25 bg-accent/[0.04] p-3">
      <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-accent-soft">
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-pulse-ring rounded-full bg-accent opacity-75" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-accent" />
        </span>
        <Radio size={12} /> Live transcript
      </div>

      <div ref={scrollRef} className="max-h-56 space-y-2 overflow-y-auto pr-1">
        {turns.length === 0 && !fallback ? (
          <p className="py-3 text-center text-xs text-muted">
            Listening… the conversation will appear here.
          </p>
        ) : turns.length > 0 ? (
          turns.map((t, i) => (
            <div
              key={i}
              className={`flex gap-2 text-[13px] leading-relaxed ${
                t.role === "agent" ? "" : "flex-row-reverse text-right"
              }`}
            >
              <span
                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                  t.role === "agent"
                    ? "bg-accent/15 text-accent"
                    : "bg-info/15 text-info"
                }`}
              >
                {t.role === "agent" ? <Bot size={12} /> : <User size={12} />}
              </span>
              <span
                className={`rounded-xl px-3 py-1.5 ${
                  t.role === "agent"
                    ? "bg-panel text-text/90"
                    : "bg-info/10 text-text/90"
                }`}
              >
                {t.text}
                {t.final === false && (
                  <span className="ml-0.5 inline-block h-3.5 w-[2px] -mb-0.5 animate-pulse bg-accent align-middle" />
                )}
              </span>
            </div>
          ))
        ) : (
          <pre className="whitespace-pre-wrap font-mono text-[12px] leading-relaxed text-text/80">
            {fallback}
          </pre>
        )}
      </div>
    </div>
  );
}
