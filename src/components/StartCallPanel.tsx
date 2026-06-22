"use client";

import { useEffect, useState } from "react";
import { PhoneOutgoing, Loader2, AlertTriangle, CheckCircle2 } from "lucide-react";
import type { AssistantKey } from "@/lib/assistants";
import { normalizeE164 } from "@/lib/phone";

interface AssistantItem {
  key: AssistantKey;
  label: string;
  lang: string;
}

export interface StartPayload {
  name: string;
  company: string;
  email: string;
  phone: string;
  assistantKey: AssistantKey;
}

export function StartCallPanel({
  onStart,
}: {
  onStart: (payload: StartPayload) => Promise<{ ok: boolean; error?: string }>;
}) {
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [assistants, setAssistants] = useState<AssistantItem[]>([]);
  const [assistantKey, setAssistantKey] = useState<AssistantKey | "">("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  // Load only the assistants that are configured server-side.
  useEffect(() => {
    let active = true;
    fetch("/api/assistants", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { assistants: AssistantItem[] }) => {
        if (!active) return;
        setAssistants(d.assistants);
        setAssistantKey((prev) => prev || d.assistants[0]?.key || "");
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const e164 = normalizeE164(phone);
  const phoneValid = phone.length === 0 || e164 !== null;
  const canSubmit =
    name.trim().length > 0 && e164 !== null && assistantKey !== "" && !submitting;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    if (!name.trim()) return setError("Full name is required.");
    if (!e164) return setError("Enter a valid E.164 phone number, e.g. +14155552671");
    if (!assistantKey) return setError("No assistant is configured.");

    setSubmitting(true);
    const res = await onStart({ name: name.trim(), company, email, phone: e164, assistantKey });
    setSubmitting(false);

    if (res.ok) {
      setSuccess(true);
      setName("");
      setCompany("");
      setEmail("");
      setPhone("");
      window.setTimeout(() => setSuccess(false), 2500);
    } else {
      setError(res.error ?? "Failed to start the call.");
    }
  }

  return (
    <section className="panel relative overflow-hidden p-5 sm:p-6">
      <div className="absolute inset-x-0 top-0 h-px hairline" />

      <header className="mb-5">
        <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight text-text">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent/15 text-accent ring-1 ring-accent/30">
            <PhoneOutgoing size={15} />
          </span>
          Start a call
        </h2>
        <p className="mt-1 text-sm text-muted">
          Enter the lead&rsquo;s details, pick an assistant, then dial.
        </p>
      </header>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="name" className="field-label">
            Full name <span className="text-accent">*</span>
          </label>
          <input
            id="name"
            className="field-input"
            placeholder="John Smith"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="off"
          />
        </div>

        <div>
          <label htmlFor="company" className="field-label">
            Company
          </label>
          <input
            id="company"
            className="field-input"
            placeholder="Acme Logistics"
            value={company}
            onChange={(e) => setCompany(e.target.value)}
            autoComplete="off"
          />
        </div>

        <div>
          <label htmlFor="email" className="field-label">
            Email
          </label>
          <input
            id="email"
            type="email"
            className="field-input"
            placeholder="john@acme.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="off"
          />
        </div>

        <div>
          <label htmlFor="phone" className="field-label">
            Phone number <span className="text-accent">*</span>
          </label>
          <input
            id="phone"
            inputMode="tel"
            className={`field-input data ${
              !phoneValid ? "border-danger/60 focus:border-danger/60 focus:ring-danger/25" : ""
            }`}
            placeholder="+14155552671"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            autoComplete="off"
          />
          <p className={`mt-1.5 text-xs ${!phoneValid ? "text-danger" : "text-muted-2"}`}>
            {!phoneValid
              ? "Not a valid E.164 number."
              : e164 && e164 !== phone
                ? `Will dial: ${e164}`
                : "Include country code, e.g. +1… (E.164 format)."}
          </p>
        </div>

        <div>
          <label htmlFor="assistant" className="field-label">
            Assistant
          </label>
          <div className="relative">
            <select
              id="assistant"
              className="field-input appearance-none pr-9 disabled:opacity-60"
              value={assistantKey}
              onChange={(e) => setAssistantKey(e.target.value as AssistantKey)}
              disabled={assistants.length === 0}
            >
              {assistants.length === 0 ? (
                <option value="" className="bg-panel text-text">
                  No assistant configured
                </option>
              ) : (
                assistants.map((a) => (
                  <option key={a.key} value={a.key} className="bg-panel text-text">
                    {a.label} · {a.lang}
                  </option>
                ))
              )}
            </select>
            <svg
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </div>
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-danger/30 bg-danger/10 px-3 py-2.5 text-sm text-danger animate-fade-in">
            <AlertTriangle size={16} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {success && (
          <div className="flex items-center gap-2 rounded-xl border border-success/30 bg-success/10 px-3 py-2.5 text-sm text-success animate-fade-in">
            <CheckCircle2 size={16} className="shrink-0" />
            Call queued — watch the feed for live status.
          </div>
        )}

        <button
          type="submit"
          disabled={!canSubmit}
          className="group relative flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-black
            transition hover:bg-accent-soft hover:shadow-glow
            disabled:cursor-not-allowed disabled:bg-accent/40 disabled:text-black/50 disabled:shadow-none"
        >
          {submitting ? (
            <>
              <Loader2 size={16} className="animate-spin" />
              Dialing…
            </>
          ) : (
            <>
              <PhoneOutgoing size={16} />
              Call client
            </>
          )}
        </button>
      </form>
    </section>
  );
}
