import { generateReferenceReport, validateReportSubmission } from "@/lib/valuation/pdf";
import { notFoundResponse, referenceToolsEnabled } from "@/lib/valuation/flags";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BYTES = 64 * 1024;
const responseHeaders = {
  "Content-Type": "application/pdf",
  "Content-Disposition": 'attachment; filename="urbanrise-gbawe-historical-valuation.pdf"',
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};

export async function GET() {
  if (!referenceToolsEnabled()) return notFoundResponse();
  const bytes = await generateReferenceReport();
  return new Response(new Uint8Array(bytes), { headers: responseHeaders });
}

export async function POST(request: Request) {
  if (!referenceToolsEnabled()) return notFoundResponse();
  try {
    const origin = request.headers.get("origin");
    if (origin && origin !== new URL(request.url).origin) throw new Error("Report requests must originate from this website.");
    if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type") ?? "")) throw new Error("Use application/json for report requests.");
    const length = request.headers.get("content-length");
    if (length && (!/^\d+$/.test(length) || Number(length) > MAX_BYTES)) throw new Error("The report request exceeds the 64 KB limit.");
    const reader = request.body?.getReader();
    if (!reader) throw new Error("A JSON request body is required.");
    const chunks: Uint8Array[] = []; let size = 0;
    try {
      while (true) {
        const { done, value } = await reader.read(); if (done) break;
        size += value.byteLength;
        if (size > MAX_BYTES) { await reader.cancel(); throw new Error("The report request exceeds the 64 KB limit."); }
        chunks.push(value);
      }
    } finally { reader.releaseLock(); }
    let body: unknown;
    try { body = JSON.parse(Buffer.concat(chunks).toString("utf8")); }
    catch { throw new Error("The request must contain valid JSON."); }
    const submission = validateReportSubmission(body);
    const bytes = await generateReferenceReport(submission);
    return new Response(new Uint8Array(bytes), { headers: responseHeaders });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Unable to create the report." }, { status: 400, headers: { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
  }
}
