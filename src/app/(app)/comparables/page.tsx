import type { Metadata } from "next";
import { MODULES } from "@/lib/site";
import { redirect } from "next/navigation";
import { ValuationWorkspace } from "@/components/valuation/ValuationWorkspace";
import { ValuationHub } from "@/components/valuation/studio/ValuationHub";
import { getProperties } from "@/lib/data";
import { referenceToolsEnabled } from "@/lib/valuation/flags";
import { REFERENCE_CASE } from "@/lib/valuation/reference-case";
import { STUDIO_STAGES, type StudioStage } from "@/lib/valuation/studio/stages";

export const metadata: Metadata = { title: MODULES.valuation.name, description: MODULES.valuation.description };

export default async function ComparablesPage({ searchParams }: { searchParams: Promise<{ stage?: string }> }) {
  const { stage } = await searchParams;
  if (stage) {
    // The source-report reconstruction is an internal tool, hidden unless explicitly enabled.
    if (!referenceToolsEnabled() || !STUDIO_STAGES.includes(stage as StudioStage)) redirect("/comparables");
    return <ValuationWorkspace caseData={REFERENCE_CASE} stage={stage as StudioStage} />;
  }
  const listings = await getProperties().catch(() => []);
  return <ValuationHub listingCount={listings.length} />;
}
