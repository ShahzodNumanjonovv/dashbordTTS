// E.164 phone helpers. We keep this dependency-free and strict:
// a valid E.164 number is "+" followed by 8–15 digits, first digit 1–9.

const E164_RE = /^\+[1-9]\d{7,14}$/;

export function isE164(value: string): boolean {
  return E164_RE.test(value);
}

/**
 * Normalize loose user input to E.164.
 * - strips spaces, dashes, parentheses, dots
 * - keeps a leading "+"
 * - converts a leading "00" to "+"
 * Returns the normalized string if it ends up valid, otherwise null.
 */
export function normalizeE164(raw: string): string | null {
  if (!raw) return null;
  let s = raw.trim();

  // 00-prefixed international -> +
  if (s.startsWith("00")) s = "+" + s.slice(2);

  const hasPlus = s.startsWith("+");
  const digits = s.replace(/\D/g, "");
  if (!digits) return null;

  const candidate = (hasPlus ? "+" : "+") + digits;
  return isE164(candidate) ? candidate : null;
}
