import type { Metadata } from "next";
import { ValuationWorkspace } from "@/components/valuation/ValuationWorkspace";
import { ComparablesHub } from "@/components/valuation/ComparablesHub";
import { REFERENCE_CASE } from "@/lib/valuation/reference-case";
import { VALUATION_PROPERTIES } from "@/lib/valuation/property-records";
import type { StageId } from "@/components/workbench/WorkflowTabs";

export const metadata: Metadata = { title: "Comparable Properties" };
const STAGES: StageId[] = ["comparables", "shortlist", "analysis", "rationale", "valuation", "submit"];

export default async function ComparablesPage({ searchParams }: { searchParams: Promise<{ stage?: string }> }) {
  const { stage } = await searchParams;
  if (stage && STAGES.includes(stage as StageId)) {
    return <ValuationWorkspace caseData={REFERENCE_CASE} stage={stage as StageId} />;
  }
  return <ComparablesHub records={VALUATION_PROPERTIES} />;
}
