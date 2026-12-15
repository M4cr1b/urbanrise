import type { Metadata } from "next";
import { MODULES } from "@/lib/site";
import { notFound } from "next/navigation";
import { StudioWorkspace } from "@/components/valuation/studio/StudioWorkspace";
import { parseStage } from "@/lib/valuation/studio/stages";
import { getProperties } from "@/lib/data";
import { buildPool } from "@/lib/valuation/studio/pool";

export const metadata: Metadata = { title: "Your valuation", description: MODULES.valuation.description };

export default async function StudioPage({ params, searchParams }: { params: Promise<{ caseId: string }>; searchParams: Promise<{ stage?: string }> }) {
  const [{ caseId }, { stage }] = await Promise.all([params, searchParams]);
  if (!/^[a-z0-9-]{4,60}$/.test(caseId)) notFound();
  const listings = await getProperties().catch(() => []);
  const current = parseStage(stage) ?? "comparables";
  return <StudioWorkspace caseId={caseId} stage={current} pool={buildPool(listings)} />;
}
