import type { PDFImage } from "pdf-lib";
import type { Property } from "@/lib/types";
import { paper } from "../pdf";
import { TIERS, getLocality } from "./localities";
import { GROUPS, LABELS, reconcile } from "./model";
import { describeLocation } from "./narrative";
import { buildPool } from "./pool";
import type { ReportPhoto, StudioCase, StudioDraft, StudioProperty, StudioResult } from "./types";
import { sanitizeCase, sanitizeDraft, sanitizeReportPhotos } from "./validate";

const isRecord = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const ghs = (value: number | null) => value === null ? "Not concluded" : `GHS ${Math.round(value).toLocaleString("en-GB")}`;
const pct = (value: number) => `${value > 0 ? "+" : ""}${Number(value.toFixed(1))}%`;
const tri = (value: boolean | null) => value === null ? "not recorded" : value ? "yes" : "no";
const longDate = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export interface StudioSubmission {
  valuation: StudioCase;
  draft: StudioDraft;
  pool: StudioProperty[];
  result: StudioResult;
  photos: { photo: ReportPhoto; bytes: Uint8Array }[];
}

/**
 * Rebuild the case from trusted sources and recompute it. Client totals are
 * never accepted: only the subject description, the valuer's decisions and
 * their photographs, which are validated and never stored.
 */
export function validateStudioSubmission(body: unknown, listings: Property[]): StudioSubmission {
  if (!isRecord(body)) throw new Error("A valuation and its working draft are required.");
  const valuation = sanitizeCase(isRecord(body.case) ? body.case : null);
  if (!valuation) throw new Error("The subject property is incomplete: an address, bedrooms and floor area are required.");
  if (valuation.valuationDate > new Date().toISOString().slice(0, 10)) throw new Error("The valuation date cannot be in the future.");
  const pool = buildPool(listings);
  const draft = sanitizeDraft(body.draft, valuation.id, new Set(pool.map(item => item.id)));
  const result = reconcile(valuation.subject, pool, valuation.valuationDate, draft);
  if (result.usableCount < 3) throw new Error("At least three usable comparables are required.");
  const missing = result.rows.filter(row => row.factors.some(entry => entry.overridden) && (draft.overrideNotes[row.id] ?? "").trim().length < 20);
  if (missing.length) throw new Error("Explain each changed comparable in at least 20 characters.");
  if (draft.opinion === null) throw new Error("Enter a positive opinion of market value.");
  if (draft.rationale.trim().length < 80) throw new Error("The rationale must contain at least 80 characters.");
  if (!draft.acknowledged) throw new Error("Confirm your review before downloading.");
  return { valuation, draft, pool, result, photos: sanitizeReportPhotos(body.photos) };
}

function particulars(property: StudioProperty): string[][] {
  const locality = getLocality(property.localityId);
  const flood = property.floodRisk === null ? (locality?.floodExposure ? "Parts of the area are flood-prone; site not confirmed" : "None recorded for the area") : property.floodRisk ? "Site exposed to flooding" : "Site not exposed to flooding";
  return [
    ["Address", property.address],
    ["Digital address", property.digitalAddress ?? "Not recorded"],
    ["Location", describeLocation(property)],
    ["Flood exposure", flood],
    ["Property type", `${property.typeLabel} (${LABELS.form[property.form].toLowerCase()})${property.storeys ? `, ${property.storeys > 1 ? "multi" : "single"} storey` : ""}`],
    ["Accommodation", `${property.bedrooms} bedrooms, ${property.bathrooms ?? "unrecorded"} bathrooms`],
    ["Size / plot size", `${property.floorAreaSqm ?? "Not recorded"} sqm / ${property.plotAreaSqm ?? "Not recorded"} sqm`],
    ["Condition / finish", `${LABELS.condition[property.condition]} / ${LABELS.specification[property.specification]}`],
    ["Furnishing", LABELS.furnishing[property.furnishing]],
    ["Tenure", `${LABELS.tenure[property.tenure]}${property.tenure !== "freehold" && property.leaseYearsRemaining ? `, ${property.leaseYearsRemaining} years unexpired` : ""}`],
    ["Title documents", LABELS.title[property.title]],
    ["Facilities & amenities", [`road ${LABELS.road[property.road].toLowerCase()}`, `reliable water ${tri(property.reliableWater)}`, `power backup ${tri(property.powerBackup)}`, `gated estate ${tri(property.gated)}`, `boys' quarters ${tri(property.boysQuarters)}`, `swimming pool ${tri(property.pool)}`, `wall and gate ${tri(property.perimeterWall)}`].join("; ")],
  ];
}

export async function generateStudioReport({ valuation, draft, pool, result, photos }: StudioSubmission): Promise<Uint8Array> {
  const byId = new Map(pool.map(item => [item.id, item]));
  const subject = valuation.subject;
  const p = await paper(`${subject.address} | Valuation report`, "URBANRISE VALUATION REPORT - VALID ONLY WHEN SIGNED BY THE VALUER");
  p.pdf.setSubject("Valuation report");
  p.pdf.setCreator("UrbanRise");

  // Embed every photograph once; anything pdf-lib cannot parse is skipped rather than failing the report.
  const embedded: { photo: ReportPhoto; image: PDFImage }[] = [];
  for (const { photo, bytes } of photos) {
    try { embedded.push({ photo, image: await p.pdf.embedJpg(bytes) }); } catch { /* skip unreadable image */ }
  }
  const cover = embedded.find(item => item.photo.cover) ?? embedded[0];
  const forcedSale = Math.round(draft.opinion! * draft.forcedSalePct / 100 / 1000) * 1000;

  p.cover("Valuation report", subject.address, [
    `Date of valuation: ${longDate(valuation.valuationDate)}`,
    `Purpose: ${valuation.purpose}${valuation.client ? ` | Client: ${valuation.client}` : ""}`,
    `Valuer: ${draft.reviewer || "Not recorded"}`,
  ], cover?.image);

  p.section("Summary of value", "01 / Opinion");
  p.metric("Market value", ghs(draft.opinion), `As at ${longDate(valuation.valuationDate)}, ${valuation.purpose.toLowerCase()}.`);
  p.metric("Forced sale value", ghs(forcedSale), `${draft.forcedSalePct}% of market value, assuming a restricted marketing period.`);
  p.table(["Measure", "Result"], [
    ["Comparables relied on", `${result.usableCount} (${result.saleCount} reported sale${result.saleCount === 1 ? "" : "s"}, ${result.usableCount - result.saleCount} asking price${result.usableCount - result.saleCount === 1 ? "" : "s"})`],
    ["Range of adjusted evidence", `${ghs(result.low)} to ${ghs(result.high)}`],
    ["Value per sqm of floor area", draft.opinion && subject.floorAreaSqm ? `GHS ${Math.round(draft.opinion / subject.floorAreaSqm).toLocaleString("en-GB")}` : "Not assessed"],
    ["Confidence in the evidence", result.confidence ? result.confidence[0].toUpperCase() + result.confidence.slice(1) : "Not assessed"],
  ], [1, 2]);

  p.section("Instructions and basis of value", "02 / Instructions");
  p.table(["Item", "Detail"], [
    ["Client", valuation.client || "Not recorded"],
    ["Purpose", valuation.purpose],
    ["Basis of value", "Market Value"],
    ["Date of valuation", longDate(valuation.valuationDate)],
    ["Approach", "Sales comparison, with adjustment for differences between the subject and each comparable"],
    ["Valuer", draft.reviewer || "Not recorded"],
  ], [1, 2.6]);
  p.text("Market Value is the estimated amount for which an asset should exchange on the valuation date between a willing buyer and a willing seller in an arm's length transaction, after proper marketing and where the parties had each acted knowledgeably, prudently and without compulsion (International Valuation Standards).");

  p.section("The property", "03 / Description");
  p.table(["Item", "Particulars"], particulars(subject), [1, 2.6]);

  if (embedded.length) {
    p.section("Description and photographs", "04 / Photographs");
    embedded.forEach(({ photo, image }, index) => p.image(image, `Photograph ${index + 1}: ${photo.category}${photo.caption ? ` - ${photo.caption}` : ""}`, 250));
  }

  const rows = [...result.rows].filter(row => row.usable).sort((a, b) => b.share - a.share);
  const number = embedded.length ? 5 : 4;
  p.section("Comparable evidence", `0${number} / Evidence`);
  p.table(["Comparable", "Evidence", "Price", "Adjusted", "Weight"], rows.map(row => {
    const item = byId.get(row.id)!;
    const locality = getLocality(item.localityId);
    return [`${item.address}${locality ? ` (${locality.name}, ${TIERS[locality.tier].label})` : ""}; ${item.bedrooms} bed${item.floorAreaSqm ? `, ${item.floorAreaSqm} sqm` : ""}`,
      `${item.kind === "asking" ? "Asking price" : "Reported sale"}${item.priceDate ? `, ${item.priceDate.slice(0, 7)}` : ""}${row.distanceKm !== null ? `; ${row.distanceKm.toFixed(1)} km` : ""}`,
      ghs(row.basePrice), `${ghs(row.adjustedPrice)} (${pct(row.netPct)})`, `${Math.round(row.share * 100)}%`];
  }), [2.4, 1.6, 1.1, 1.4, 0.6], 7.8);

  p.section("Adjustment schedule", `0${number + 1} / Analysis`);
  p.text("Each comparable is adjusted to the subject. A positive figure means the subject is superior in that respect.", { size: 9.5 });
  for (const row of rows) {
    const item = byId.get(row.id)!;
    p.subhead(item.address);
    const lines = row.factors.filter(entry => entry.pct !== 0).map(entry => [entry.label, `${entry.subjectValue} / ${entry.comparableValue}`, pct(entry.pct)]);
    p.table(["Factor", "Subject / comparable", "Adjustment"], [...lines, ["Total adjustment", "", pct(row.netPct)], ["Adjusted price", "", ghs(row.adjustedPrice)]], [1.3, 2.2, 1], 8);
    if (draft.overrideNotes[row.id]?.trim()) p.text(`Valuer's note: ${draft.overrideNotes[row.id].trim()}`, { size: 8.8 });
  }

  p.section("Valuation rationale", `0${number + 2} / Reasoning`);
  p.text(draft.rationale.trim());

  p.section("Assumptions and limiting conditions", `0${number + 3} / Basis`);
  p.list([
    "The particulars of the property are as inspected or as provided by the client, and are assumed to be correct.",
    "Title is assumed to be good and marketable and free from undisclosed encumbrances. A search at the Lands Commission is recommended before reliance.",
    "No structural survey or testing of services has been carried out. The property is assumed to be free from defects not apparent on inspection.",
    "Values exclude furniture, fittings not forming part of the building, VAT and transaction costs.",
    `Asking-price evidence has been adjusted to an expected sale price (${draft.assumptions.askingDiscountPrime}% in prime areas, ${draft.assumptions.askingDiscountOther}% elsewhere), and older evidence brought forward at ${draft.assumptions.monthlyGrowth}% a month.`,
    `Comparables were ranked giving most weight to ${GROUPS.slice().sort((a, b) => draft.assumptions.importance[b.id] - draft.assumptions.importance[a.id]).slice(0, 2).map(group => group.label.toLowerCase()).join(" and ")}.`,
    "This report is for the stated client and purpose only and should not be relied on by any other party.",
  ]);

  p.subhead("Certification");
  p.text("I confirm that I have inspected the property and prepared this valuation in accordance with the instructions above.");
  p.table(["Item", "Entry"], [["Valuer", draft.reviewer || ""], ["Signature", ""], ["GhIS membership no.", ""], ["Date", ""]], [1, 2.6], 9);
  return p.finish();
}
