import { TIERS, getLocality, hubAccess } from "./localities";
import { LABELS } from "./model";
import type { StudioCase, StudioProperty, StudioResult } from "./types";

const ghs = (value: number | null) => value === null ? "not concluded" : `GHS ${Math.round(value).toLocaleString("en-GB")}`;

export function describeLocation(property: StudioProperty): string {
  const locality = getLocality(property.localityId);
  if (!locality) return "Locality not identified";
  const access = property.coords ? hubAccess(property.coords) : null;
  return `${locality.name} · ${TIERS[locality.tier].label}${access ? ` · ${access.km.toFixed(1)} km to ${access.hub}` : ""}`;
}

/**
 * A first draft of the valuer's reasoning, built only from recorded facts and
 * the analysis. The valuer must review and edit it: it is a starting point that
 * makes the arithmetic legible, not a substitute for professional judgement.
 */
export function draftRationale(valuation: StudioCase, pool: StudioProperty[], result: StudioResult): string {
  const subject = valuation.subject;
  const byId = new Map(pool.map(item => [item.id, item]));
  const usable = result.rows.filter(row => row.usable).sort((a, b) => b.share - a.share);
  const locality = getLocality(subject.localityId);
  const lines: string[] = [];
  lines.push(`Subject: ${subject.address}${subject.digitalAddress ? ` (${subject.digitalAddress})` : ""}, a ${subject.bedrooms}-bedroom ${LABELS.form[subject.form].toLowerCase()} ${subject.typeLabel.toLowerCase()} of ${subject.floorAreaSqm ?? "unrecorded"} m²${subject.plotAreaSqm ? ` on a ${subject.plotAreaSqm} m² plot` : ""}, in ${locality ? `${locality.name}, a ${TIERS[locality.tier].label.toLowerCase()} Greater Accra neighbourhood` : "an unidentified locality"}. Tenure: ${subject.tenure === "freehold" ? "freehold" : `${LABELS.tenure[subject.tenure].toLowerCase()}${subject.leaseYearsRemaining ? ` with ${subject.leaseYearsRemaining} years unexpired` : ""}`}; title: ${LABELS.title[subject.title].toLowerCase()}.`);
  lines.push("");
  if (!usable.length) {
    lines.push("No usable comparable evidence has been selected yet.");
    return lines.join("\n");
  }
  const sales = usable.filter(row => byId.get(row.id)?.kind === "reported-sale").length;
  lines.push(`Evidence: ${usable.length} comparable${usable.length === 1 ? "" : "s"} (${sales} reported sale${sales === 1 ? "" : "s"}, ${usable.length - sales} asking price${usable.length - sales === 1 ? "" : "s"}). Asking prices were reduced by the expected negotiation margin, and every comparable was adjusted to the subject for market movement, location, legal, physical and service differences.`);
  for (const row of usable) {
    const item = byId.get(row.id);
    if (!item) continue;
    const main = row.factors.filter(factor => Math.abs(factor.pct) >= 2).sort((a, b) => Math.abs(b.pct) - Math.abs(a.pct)).slice(0, 3)
      .map(factor => `${factor.label.toLowerCase()} ${factor.pct > 0 ? "+" : ""}${factor.pct}%`);
    lines.push(`• ${item.address}: ${ghs(row.basePrice)} ${item.kind === "asking" ? "asking" : "reported sale"}, adjusted ${row.netPct > 0 ? "+" : ""}${row.netPct}% net (${row.grossPct}% gross) to ${ghs(row.adjustedPrice)}${main.length ? `; main adjustments: ${main.join(", ")}` : ""}. Comparability ${row.comparability}/100, ${Math.round(row.share * 100)}% of the weighting.`);
  }
  lines.push("");
  lines.push(`Reconciliation: the adjusted evidence ranges from ${ghs(result.low)} to ${ghs(result.high)}${result.dispersionPct !== null ? ` (spread ${result.dispersionPct.toFixed(1)}%)` : ""}. The comparability-weighted indication is ${ghs(result.indicated)}, rounded to ${ghs(result.rounded)}${result.perSqm ? ` (GHS ${result.perSqm.toLocaleString("en-GB")}/m² of floor area)` : ""}. Confidence is ${result.confidence ?? "not assessed"}.`);
  const warnings = result.checks.filter(check => check.status !== "pass");
  if (warnings.length) lines.push(`Points requiring judgement: ${warnings.map(check => check.label.toLowerCase()).join("; ")}.`);
  lines.push("");
  lines.push("Limitations: listing facts not stated in the advert were not assumed. Title, lease term and site services should be verified at the Lands Commission and on inspection before reliance.");
  return lines.join("\n");
}
