// Assistant catalog. The selector in the UI shows `label`; the server
// resolves `key` -> env var -> Vapi assistantId. Keep the keys in sync
// with the .env names below.

export type AssistantKey =
  | "pre_sales_en"
  | "reminder_en"
  | "reminder_ru"
  | "collection_en"
  | "collection_ru"
  | "sales_uz";

export interface AssistantOption {
  key: AssistantKey;
  label: string;
  /** language tag shown as a small chip in the UI */
  lang: string;
  /** name of the server-side env var holding the Vapi assistant id */
  envVar: string;
}

export const ASSISTANTS: AssistantOption[] = [
  { key: "pre_sales_en", label: "Pre-Sales (Alexandra)", lang: "EN", envVar: "VAPI_ASSISTANT_PRESALES_EN" },
  { key: "reminder_en", label: "Reminder", lang: "EN", envVar: "VAPI_ASSISTANT_REMINDER_EN" },
  { key: "reminder_ru", label: "Reminder", lang: "RU", envVar: "VAPI_ASSISTANT_REMINDER_RU" },
  { key: "collection_en", label: "Collection", lang: "EN", envVar: "VAPI_ASSISTANT_COLLECTION_EN" },
  { key: "collection_ru", label: "Collection", lang: "RU", envVar: "VAPI_ASSISTANT_COLLECTION_RU" },
  { key: "sales_uz", label: "Sales", lang: "UZ", envVar: "VAPI_ASSISTANT_SALES_UZ" },
];

const ASSISTANT_KEYS = new Set<string>(ASSISTANTS.map((a) => a.key));

export function isAssistantKey(value: unknown): value is AssistantKey {
  return typeof value === "string" && ASSISTANT_KEYS.has(value);
}

export function getAssistant(key: AssistantKey): AssistantOption | undefined {
  return ASSISTANTS.find((a) => a.key === key);
}

/** Resolve an assistant key to its configured Vapi assistant id (server-side). */
export function resolveAssistantId(key: AssistantKey): string | undefined {
  const opt = getAssistant(key);
  if (!opt) return undefined;
  const id = process.env[opt.envVar];
  return id && id.trim().length > 0 ? id.trim() : undefined;
}

export function assistantLabel(key: string): string {
  const opt = ASSISTANTS.find((a) => a.key === key);
  return opt ? `${opt.label} · ${opt.lang}` : key;
}
