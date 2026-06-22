import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

// GET /api/calls/:id/recording
// Streams the call recording back to the browser as a download with a clean
// filename (e.g. CitiFuel-Abdulhay-2026-06-19.wav). Proxies Vapi's storage URL
// so the file name and headers are friendly, and so a future local archive can
// be served transparently from the same endpoint.
export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } },
) {
  const call = await prisma.call.findUnique({ where: { id: params.id } });
  if (!call?.recordingUrl) {
    return NextResponse.json({ error: "No recording for this call" }, { status: 404 });
  }

  const upstream = await fetch(call.recordingUrl, { cache: "no-store" });
  if (!upstream.ok || !upstream.body) {
    return NextResponse.json({ error: "Recording is not available" }, { status: 502 });
  }

  const ext = call.recordingUrl.toLowerCase().includes(".mp3") ? "mp3" : "wav";
  const safeName = (call.name || "lead").replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "");
  const date = call.createdAt.toISOString().slice(0, 10);
  const filename = `CitiFuel-${safeName}-${date}.${ext}`;

  return new NextResponse(upstream.body, {
    headers: {
      "Content-Type": upstream.headers.get("content-type") ?? `audio/${ext}`,
      "Content-Disposition": `attachment; filename="${filename}"`,
      ...(upstream.headers.get("content-length")
        ? { "Content-Length": upstream.headers.get("content-length")! }
        : {}),
      "Cache-Control": "private, max-age=3600",
    },
  });
}
