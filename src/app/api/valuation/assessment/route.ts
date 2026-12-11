import { generateAssessmentPdf } from "@/lib/valuation/pdf";
import { notFoundResponse, referenceToolsEnabled } from "@/lib/valuation/flags";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  if (!referenceToolsEnabled()) return notFoundResponse();
  const bytes = await generateAssessmentPdf();
  return new Response(new Uint8Array(bytes), { headers: {
    "Content-Type": "application/pdf",
    "Content-Disposition": 'attachment; filename="urbanrise-source-report-assessment.pdf"',
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  } });
}
