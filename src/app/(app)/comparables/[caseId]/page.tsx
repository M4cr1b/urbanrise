import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StudioWorkspace } from "@/components/valuation/studio/StudioWorkspace";
import { STUDIO_STAGES, type StudioStage } from "@/lib/valuation/studio/stages";
import { getProperties } from "@/lib/data";
import { buildPool } from "@/lib/valuation/studio/pool";

export const metadata: Metadata = { title: "Valuation" };

export default async function StudioPage({ params, searchParams }: { params: Promise<{ caseId: string }>; searchParams: Promise<{ stage?: string }> }) {
  const [{ caseId }, { stage }] = await Promise.all([params, searchParams]);
  if (!/^[a-z0-9-]{4,60}$/.test(caseId)) notFound();
  // A database outage should still leave the reported sales available.
  const listings = await getProperties().catch(() => []);
  const current = STUDIO_STAGES.includes(stage as StudioStage) ? stage as StudioStage : "comparables";
  return <StudioWorkspace caseId={caseId} stage={current} pool={buildPool(listings)} />;
}
