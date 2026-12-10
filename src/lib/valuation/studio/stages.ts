/** Rightmove-style valuation workflow, shared by server routes and client components. */
export const STUDIO_STAGES = ["comparables", "shortlist", "analysis", "rationale", "valuation", "submit"] as const;
export type StudioStage = (typeof STUDIO_STAGES)[number];
