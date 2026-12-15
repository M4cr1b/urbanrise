/** The valuation workflow, shared by server routes and client components. */
export const STUDIO_STAGES = ["comparables", "shortlist", "analysis", "rationale", "valuation", "submit"] as const;
export type StudioStage = (typeof STUDIO_STAGES)[number];

/** Short names for the top tabs and step buttons. */
export const STAGE_TITLES: Record<StudioStage, string> = {
  comparables: "Compare", shortlist: "Shortlist", analysis: "Adjust",
  rationale: "Explain", valuation: "Value", submit: "Report",
};

/** The page heading for each stage: what you are doing there, in plain words. */
export const STAGE_HEADINGS: Record<StudioStage, string> = {
  comparables: "Find homes to compare",
  shortlist: "Your shortlist",
  analysis: "Weigh the differences",
  rationale: "Explain your reasoning",
  valuation: "Settle on a value",
  submit: "Review and download",
};

/** Accepts the readable `basket` alias for the `shortlist` stage. */
export function parseStage(value: string | undefined): StudioStage | null {
  const stage = value === "basket" ? "shortlist" : value;
  return STUDIO_STAGES.includes(stage as StudioStage) ? stage as StudioStage : null;
}
