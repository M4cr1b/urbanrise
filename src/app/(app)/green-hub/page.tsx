import type { Metadata } from "next";
import { MODULES } from "@/lib/site";
import { GreenHubWorkspace } from "@/components/workbench/GreenHubWorkspace";
import { getMaterials } from "@/lib/data";


/**
 * Reference data changes on the order of days, not seconds, so the page is
 * rendered once and reused for five minutes rather than querying Supabase on
 * every request. Without this each visit opened a fresh connection, which the
 * database refuses under concurrency.
 */
export const revalidate = 300;

export const metadata: Metadata = {
  title: MODULES.greenHub.name,
  description: MODULES.greenHub.description,
};

export default async function GreenHubPage() {
  const materials = await getMaterials();
  return <GreenHubWorkspace materials={materials} />;
}
