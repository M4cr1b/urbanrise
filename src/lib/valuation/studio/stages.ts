/** The valuation workflow, shared by server routes and client components. */
export const STUDIO_STAGES = ["comparables", "shortlist", "analysis", "rationale", "valuation", "submit"] as const;
export type StudioStage = (typeof STUDIO_STAGES)[number];

/** One name per stage, used by the top tabs, headings and step buttons. */
export const STAGE_TITLES: Record<StudioStage, string> = {
  comparables: "Comparables", shortlist: "Basket", analysis: "Analysis",
  rationale: "Rationale", valuation: "Valuation", submit: "Report",
};

/** Accepts the readable `basket` alias for the `shortlist` stage. */
export function parseStage(value: string | undefined): StudioStage | null {
  const stage = value === "basket" ? "shortlist" : value;
  return STUDIO_STAGES.includes(stage as StudioStage) ? stage as StudioStage : null;
}
