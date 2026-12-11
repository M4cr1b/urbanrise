import { getProperties } from "@/lib/data";
import { generateStudioReport, validateStudioSubmission } from "@/lib/valuation/studio/report";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Room for compressed photographs while staying under typical serverless request limits (4.5 MB).
const MAX_BYTES = 4_200_000;
const errorHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

/** Recalculates the valuer's case from trusted evidence and returns the PDF. */
export async function POST(request: Request) {
  try {
    const origin = request.headers.get("origin");
    if (origin && origin !== new URL(request.url).origin) throw new Error("Report requests must originate from this website.");
    if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type") ?? "")) throw new Error("Use application/json for report requests.");
    const length = request.headers.get("content-length");
    if (length && (!/^\d+$/.test(length) || Number(length) > MAX_BYTES)) throw new Error("The photographs are too large to include. Remove some and try again.");
    const reader = request.body?.getReader();
    if (!reader) throw new Error("A JSON request body is required.");
    const chunks: Uint8Array[] = []; let size = 0;
    try {
      while (true) {
        const { done, value } = await reader.read(); if (done) break;
        size += value.byteLength;
        if (size > MAX_BYTES) { await reader.cancel(); throw new Error("The photographs are too large to include. Remove some and try again."); }
        chunks.push(value);
      }
    } finally { reader.releaseLock(); }
    let body: unknown;
    try { body = JSON.parse(Buffer.concat(chunks).toString("utf8")); }
    catch { throw new Error("The request must contain valid JSON."); }
    const listings = await getProperties().catch(() => []);
    const submission = validateStudioSubmission(body, listings);
    const bytes = await generateStudioReport(submission);
    const name = submission.valuation.id.replace(/[^a-z0-9-]/g, "");
    return new Response(new Uint8Array(bytes), { headers: { ...errorHeaders, "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="urbanrise-valuation-${name}.pdf"` } });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Unable to create the report." }, { status: 400, headers: errorHeaders });
  }
}
