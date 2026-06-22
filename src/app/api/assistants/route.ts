import { NextResponse } from "next/server";
import { ASSISTANTS, resolveAssistantId } from "@/lib/assistants";

export const dynamic = "force-dynamic";

// GET /api/assistants -> only the assistants that actually have an id configured
// in the environment. The selector grows automatically as you add more ids to .env.
export async function GET() {
  const configured = ASSISTANTS.filter((a) => resolveAssistantId(a.key)).map((a) => ({
    key: a.key,
    label: a.label,
    lang: a.lang,
  }));
  return NextResponse.json({ assistants: configured });
}
