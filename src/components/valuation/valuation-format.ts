import type { ValuationCase, ValuationEvidence } from "@/lib/valuation/types";

export function formatMoney(value: number | null, decimals = 0) {
  if (value === null || !Number.isFinite(value)) return "—";
  return `GHS ${value.toLocaleString("en-GH", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}`;
}

/** Keep month-only evidence month-only. No transaction day is inferred. */
export function formatRecordDate(value: string) {
  if (!/^\d{4}-\d{2}(?:-\d{2})?$/.test(value)) return "Not recorded";
  const monthOnly = value.length === 7;
  const parsed = new Date(`${monthOnly ? `${value}-01` : value}T00:00:00Z`);
  if (!Number.isFinite(parsed.getTime())) return "Not recorded";
  return parsed.toLocaleDateString("en-GB", { ...(monthOnly ? {} : { day: "numeric" as const }), month: "short", year: "numeric", timeZone: "UTC" });
}

export function recordKind(evidence?: ValuationEvidence) {
  if (!evidence || evidence.priceType === "opinion") return "Valued";
  return evidence.priceType === "reported-sale" ? "Sold" : "Asking";
}

/** The source identifies a firm, not an individual comparable valuer or phone. */
export function valuerAgent(caseData: ValuationCase, evidence?: ValuationEvidence) {
  return evidence ? evidence.source.label.replace(/,\s*agency department.*$/i, "") : caseData.source.author;
}
