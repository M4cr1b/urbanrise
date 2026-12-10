import type { Metadata } from "next";
import { ValuationWorkspace } from "@/components/valuation/ValuationWorkspace";
import { ValuationHub } from "@/components/valuation/studio/ValuationHub";
import { getProperties } from "@/lib/data";
import { REFERENCE_CASE } from "@/lib/valuation/reference-case";
import { LOCALITIES } from "@/lib/valuation/studio/localities";
import type { StageId } from "@/components/workbench/WorkflowTabs";

export const metadata: Metadata = { title: "Valuation studio" };
const STAGES: StageId[] = ["comparables", "shortlist", "analysis", "rationale", "valuation", "submit"];

export default async function ComparablesPage({ searchParams }: { searchParams: Promise<{ stage?: string }> }) {
  const { stage } = await searchParams;
  // `?stage=` keeps the unchanged source reconstruction of the Gbawe report for audit.
  if (stage && STAGES.includes(stage as StageId)) {
    return <ValuationWorkspace caseData={REFERENCE_CASE} stage={stage as StageId} />;
  }
  const listings = await getProperties().catch(() => []);
  return <ValuationHub listingCount={listings.length} localityCount={LOCALITIES.length} />;
}
