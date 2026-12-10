import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Property } from "@/lib/types";
import { paper } from "../pdf";
import { REFERENCE_CASE } from "../reference-case";
import { TIERS, getLocality } from "./localities";
import { FACTORS, GROUPS, LABELS, reconcile } from "./model";
import { describeLocation } from "./narrative";
import { REFERENCE_STUDIO_CASE, buildPool } from "./pool";
import type { StudioCase, StudioDraft, StudioProperty, StudioResult } from "./types";
import { sanitizeCase, sanitizeDraft } from "./validate";

const isRecord = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const ghs = (value: number | null) => value === null ? "Not concluded" : `GHS ${Math.round(value).toLocaleString("en-GB")}`;
const pct = (value: number) => `${value > 0 ? "+" : ""}${Number(value.toFixed(1))}%`;

export interface StudioSubmission { valuation: StudioCase; draft: StudioDraft; pool: StudioProperty[]; result: StudioResult }

/**
 * Rebuild the case from trusted sources and recompute it. Client totals are
 * never accepted: only the subject description and the valuer's decisions.
 */
export function validateStudioSubmission(body: unknown, listings: Property[]): StudioSubmission {
  if (!isRecord(body)) throw new Error("A valuation case and draft are required.");
  const requested = isRecord(body.case) ? body.case : null;
  const valuation = requested?.id === REFERENCE_STUDIO_CASE.id ? REFERENCE_STUDIO_CASE : sanitizeCase(requested);
  if (!valuation) throw new Error("The subject property is incomplete: an address, bedrooms and floor area are required.");
  if (valuation.valuationDate > new Date().toISOString().slice(0, 10)) throw new Error("The valuation date cannot be in the future.");
  const pool = buildPool(listings);
  const draft = sanitizeDraft(body.draft, valuation.id, new Set(pool.map(item => item.id)));
  const result = reconcile(valuation.subject, pool, valuation.valuationDate, draft);
  if (result.usableCount < 3) throw new Error("At least three usable comparables are required.");
  const missing = result.rows.filter(row => row.factors.some(entry => entry.overridden) && (draft.overrideNotes[row.id] ?? "").trim().length < 20);
  if (missing.length) throw new Error("Explain each overridden comparable in at least 20 characters.");
  if (draft.opinion === null) throw new Error("Enter a positive opinion of market value.");
  if (draft.rationale.trim().length < 80) throw new Error("The rationale must contain at least 80 characters.");
  if (!draft.acknowledged) throw new Error("Confirm that the evidence and flags have been reviewed.");
  return { valuation, draft, pool, result };
}

function particulars(property: StudioProperty): string[][] {
  const locality = getLocality(property.localityId);
  return [
    ["Address", property.address + (property.digitalAddress ? ` (${property.digitalAddress})` : "")],
    ["Location", describeLocation(property) + (locality ? `; ${locality.district}` : "")],
    ["Flood exposure", property.floodRisk === null ? (locality?.floodExposure ? "Area has recurrent flooding (site not confirmed)" : "None recorded for the area") : property.floodRisk ? "Site exposed" : "Site not exposed (inspected)"],
    ["Building", `${LABELS.form[property.form]} ${property.typeLabel.toLowerCase()}${property.storeys ? `, ${property.storeys} storey${property.storeys > 1 ? "s" : ""}` : ""}`],
    ["Accommodation", `${property.bedrooms} bedrooms, ${property.bathrooms ?? "unrecorded"} bathrooms`],
    ["Floor / plot area", `${property.floorAreaSqm ?? "Not recorded"} m2 / ${property.plotAreaSqm ?? "Not recorded"} m2`],
    ["Condition / finish", `${LABELS.condition[property.condition]} / ${LABELS.specification[property.specification]}`],
    ["Tenure", `${LABELS.tenure[property.tenure]}${property.leaseYearsRemaining ? `, ${property.leaseYearsRemaining} years unexpired` : ""}`],
    ["Title documentation", LABELS.title[property.title]],
    ["Services", [`road ${LABELS.road[property.road].toLowerCase()}`, `water ${tri(property.reliableWater)}`, `power backup ${tri(property.powerBackup)}`, `gated ${tri(property.gated)}`, `boys' quarters ${tri(property.boysQuarters)}`, `wall ${tri(property.perimeterWall)}`].join("; ")],
  ];
}
const tri = (value: boolean | null) => value === null ? "not recorded" : value ? "yes" : "no";

export async function generateStudioReport({ valuation, draft, pool, result }: StudioSubmission): Promise<Uint8Array> {
  const byId = new Map(pool.map(item => [item.id, item]));
  const subject = valuation.subject;
  const p = await paper(`${subject.address} | Valuation`, "URBANRISE VALUATION STUDIO - DRAFT FOR PROFESSIONAL REVIEW - NOT A SIGNED CERTIFICATE");
  p.pdf.setSubject("Sales comparison valuation with Greater Accra adjustments");
  const cover = valuation.builtIn && REFERENCE_CASE.subject.images[0]?.originalSrc
    ? await p.pdf.embedJpg(await readFile(path.join(process.cwd(), "public", REFERENCE_CASE.subject.images[0].originalSrc))) : undefined;
  const forcedSale = Math.round(draft.opinion! * draft.forcedSalePct / 100 / 1000) * 1000;
  p.cover("Valuation report", subject.address, [
    `Date of valuation: ${valuation.valuationDate} | Purpose: ${valuation.purpose}${valuation.client ? ` | Client: ${valuation.client}` : ""}`,
    `Valuer: ${draft.reviewer || "Not recorded"} | Basis: Market Value, sales comparison approach`,
    "Prepared in the UrbanRise valuation studio. Evidence, adjustments and reconciliation are recalculated on the server from recorded inputs.",
  ], cover);

  p.section("Summary of value", "01 / Opinion");
  p.metric("Opinion of market value", ghs(draft.opinion), `At ${valuation.valuationDate}. Indicated by the evidence: ${ghs(result.rounded)} (likely range ${ghs(result.rangeLow)} to ${ghs(result.rangeHigh)}).`);
  p.metric("Forced sale value", ghs(forcedSale), `${draft.forcedSalePct}% of market value, reflecting a restricted marketing period, as Ghanaian lenders commonly require.`);
  p.table(["Measure", "Result"], [
    ["Usable comparables", `${result.usableCount} (${result.saleCount} reported sales, ${result.usableCount - result.saleCount} asking prices)`],
    ["Adjusted evidence range", `${ghs(result.low)} to ${ghs(result.high)}`],
    ["Median adjusted price", ghs(result.median)],
    ["Spread of adjusted prices", result.dispersionPct === null ? "Not assessed" : `${result.dispersionPct.toFixed(1)}%`],
    ["Confidence", result.confidence ?? "Not assessed"],
    ["Value per m2 of floor area", result.perSqm ? `GHS ${result.perSqm.toLocaleString("en-GB")}` : "Not assessed"],
    ["Weighting", draft.weightMode === "comparability" ? "By comparability score (squared); asking prices at 80%" : draft.weightMode === "equal" ? "Equal weights" : "Manual weights set by the valuer"],
  ], [1, 2]);

  p.section("Subject property", "02 / Particulars");
  p.table(["Item", "Recorded particulars"], particulars(subject), [1, 2.6]);
  if (subject.note) p.text(subject.note, { size: 9.3 });

  p.section("Comparable evidence", "03 / Evidence");
  const rows = [...result.rows].filter(row => row.usable).sort((a, b) => b.share - a.share);
  p.table(["Comparable", "Basis & date", "Price", "Adjusted", "Score", "Weight"], rows.map(row => {
    const item = byId.get(row.id)!;
    const locality = getLocality(item.localityId);
    return [`${item.address}${locality ? ` (${locality.name}, ${TIERS[locality.tier].label})` : ""}`, `${item.kind === "asking" ? "Asking" : "Reported sale"}, ${item.priceDate ?? "current listing"}${row.distanceKm !== null ? `; ${row.distanceKm.toFixed(1)} km` : ""}`, ghs(row.basePrice), `${ghs(row.adjustedPrice)} (${pct(row.netPct)})`, `${row.comparability}/100`, `${Math.round(row.share * 100)}%`];
  }), [2.3, 1.5, 1.1, 1.4, 0.7, 0.7], 7.8);
  p.text("Asking prices are not completed sales. They are reduced by the expected negotiation margin and weighted below reported sales. Listing facts that the advert does not state were not assumed; the corresponding adjustments were withheld.", { size: 9 });

  p.section("Adjustment schedule", "04 / Analysis");
  p.text("Each comparable is adjusted towards the subject: a positive figure means the subject is better in that respect. Adjustments are additive percentages of the comparable's price.", { size: 9.5 });
  for (const row of rows) {
    const item = byId.get(row.id)!;
    p.subhead(item.address);
    const lines = row.factors.filter(entry => entry.pct !== 0 || entry.overridden).map(entry => [entry.label, `${entry.subjectValue} / ${entry.comparableValue}`, `${pct(entry.pct)}${entry.overridden ? ` (suggested ${pct(entry.suggestedPct)})` : ""}`]);
    p.table(["Factor", "Subject / comparable", "Adjustment"], [...lines, ["Net (gross)", "", `${pct(row.netPct)} (${row.grossPct}%)`], ["Adjusted price", "", ghs(row.adjustedPrice)]], [1.3, 2.2, 1.1], 8);
    const unknown = row.factors.filter(entry => entry.unknown).map(entry => entry.label.toLowerCase());
    if (unknown.length) p.text(`Not recorded, so not adjusted: ${unknown.join(", ")}.`, { size: 8.6 });
    if (row.flags.length) p.text(`Flags: ${row.flags.join("; ")}.`, { size: 8.6 });
    if (draft.overrideNotes[row.id]?.trim()) p.text(`Valuer's reason for overrides: ${draft.overrideNotes[row.id].trim()}`, { size: 8.8 });
  }

  p.section("Reasoning & checks", "05 / Rationale");
  p.text(draft.rationale.trim());
  p.subhead("Evidence checks");
  p.table(["Check", "Status", "Detail"], result.checks.map(check => [check.label, check.status === "pass" ? "Pass" : check.status === "warn" ? "Review" : "Fail", check.detail]), [1.6, 0.6, 2]);

  p.section("Assumptions & method", "06 / Basis");
  p.list([
    `Asking-price negotiation margin: ${draft.assumptions.askingDiscountPrime}% in prime areas, ${draft.assumptions.askingDiscountOther}% elsewhere.`,
    `Market movement: ${draft.assumptions.monthlyGrowth}% per month in cedi terms, applied from each evidence date.`,
    `Comparability importance: ${GROUPS.map(group => `${group.label.toLowerCase()} ${draft.assumptions.importance[group.id]}`).join(", ")} (relative weights).`,
    "Neighbourhood classes, reputation scores and coordinates are UrbanRise working classifications for Greater Accra, using approximate neighbourhood centres. They are not official land-value zones.",
    "Title, lease terms and services are as recorded by the valuer or advertised. No Lands Commission search is implied by this report.",
  ]);
  p.subhead("Factor methods");
  p.table(["Factor", "Method"], FACTORS.map(entry => [entry.label, entry.method]), [1, 2.8], 7.8);
  p.subhead("Limitations");
  p.list([
    "This is a draft prepared with decision-support software. It is not a signed valuation by a registered member of the Ghana Institution of Surveyors.",
    "Ghana has no public register of transaction prices. Reported sales are as cited by their source and are verified only where stated.",
    "Distances and flood exposure use approximate neighbourhood data and must be confirmed on inspection.",
  ]);
  return p.finish({ schema: "urbanrise.studio.v1", generatedAt: new Date().toISOString(), case: valuation, draft, result });
}
