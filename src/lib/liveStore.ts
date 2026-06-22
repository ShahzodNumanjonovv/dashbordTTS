// In-memory live-transcript store, keyed by Vapi call id.
//
// Vapi streams `transcript` events (partial + final) many times per second
// during speech. Writing each one to the DB would be wasteful and add latency,
// so we keep the live state in memory and only persist the final transcript at
// end-of-call. In local dev this is a single Node process, so a module
// singleton (guarded through globalThis to survive HMR) is shared by every
// route handler.

export interface LiveTurn {
  role: "agent" | "customer";
  text: string;
  final: boolean;
}

interface LiveState {
  turns: LiveTurn[];
  updatedAt: number;
}

const globalForLive = globalThis as unknown as {
  __citifuelLive?: Map<string, LiveState>;
};

const store: Map<string, LiveState> =
  globalForLive.__citifuelLive ?? (globalForLive.__citifuelLive = new Map());

/**
 * Apply one transcript fragment. `partial` fragments replace the in-flight turn
 * for that speaker (so the text grows as they talk); `final` fragments lock it.
 */
export function applyTranscript(
  callId: string,
  role: "agent" | "customer",
  text: string,
  isFinal: boolean,
): void {
  const clean = text.trim();
  if (!clean) return;

  const state = store.get(callId) ?? { turns: [], updatedAt: 0 };
  const last = state.turns[state.turns.length - 1];

  if (last && !last.final && last.role === role) {
    // Same speaker still talking — update the in-flight turn.
    last.text = clean;
    last.final = isFinal;
  } else {
    // New utterance (speaker changed or previous turn was finalized).
    state.turns.push({ role, text: clean, final: isFinal });
  }

  state.updatedAt = Date.now();
  store.set(callId, state);
}

export function getLiveTurns(callId: string): LiveTurn[] {
  return store.get(callId)?.turns ?? [];
}

export function clearLive(callId: string): void {
  store.delete(callId);
}
