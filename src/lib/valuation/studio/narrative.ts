import { TIERS, getLocality, hubAccess } from "./localities";
import { LABELS } from "./model";
import type { StudioCase, StudioProperty, StudioResult } from "./types";

// Report text uses "GHS": the PDF's standard fonts cannot draw the cedi sign.
const ghs = (value: number | null) => value === null ? "not concluded" : `GHS ${Math.round(value).toLocaleString("en-GB")}`;

export function describeLocation(property: StudioProperty): string {
  const locality = getLocality(property.localityId);
  if (!locality) return "Neighbourhood not identified";
  const access = property.coords ? hubAccess(property.coords) : null;
  return `${locality.name} · ${TIERS[locality.tier].label}${access ? ` · ${access.km.toFixed(1)} km to ${access.hub}` : ""}`;
}

/**
 * A first draft of the valuer's reasoning, written only from recorded facts and
 * the analysis. The valuer edits it before relying on it.
 */
export function draftRationale(valuation: StudioCase, pool: StudioProperty[], result: StudioResult): string {
  const subject = valuation.subject;
  const byId = new Map(pool.map(item => [item.id, item]));
  const usable = result.rows.filter(row => row.usable).sort((a, b) => b.share - a.share);
  const locality = getLocality(subject.localityId);
  const lines: string[] = [];
  const area = locality ? `${locality.name}, a ${TIERS[locality.tier].label.toLowerCase()} area` : "a neighbourhood not yet identified";
  const tenure = subject.tenure === "freehold" ? "freehold" : `${LABELS.tenure[subject.tenure].toLowerCase()}${subject.leaseYearsRemaining ? ` with ${subject.leaseYearsRemaining} years unexpired` : ""}`;
  lines.push(`The subject is a ${subject.bedrooms}-bedroom ${LABELS.form[subject.form].toLowerCase()} ${subject.typeLabel.toLowerCase()}${subject.floorAreaSqm ? ` of ${subject.floorAreaSqm} sqm` : ""}${subject.plotAreaSqm ? ` on a ${subject.plotAreaSqm} sqm plot` : ""} in ${area}. It is held ${tenure}, with title documented by ${LABELS.title[subject.title].toLowerCase()}.`);
  lines.push("");
  if (!usable.length) {
    lines.push("No comparable evidence has been selected yet.");
    return lines.join("\n");
  }
  const sales = usable.filter(row => byId.get(row.id)?.kind === "reported-sale").length;
  const asking = usable.length - sales;
  lines.push(`I have relied on ${usable.length} comparable${usable.length === 1 ? "" : "s"}: ${sales} reported sale${sales === 1 ? "" : "s"} and ${asking} current asking price${asking === 1 ? "" : "s"}. Asking prices were brought to expected sale prices, and each comparable was adjusted for its differences from the subject.`);
  for (const row of usable) {
    const item = byId.get(row.id);
    if (!item) continue;
    const main = row.factors.filter(factor => Math.abs(factor.pct) >= 2).sort((a, b) => Math.abs(b.pct) - Math.abs(a.pct)).slice(0, 3)
      .map(factor => `${factor.label.toLowerCase()} (${factor.pct > 0 ? "+" : ""}${factor.pct}%)`);
    lines.push(`- ${item.address}: ${item.kind === "asking" ? "asking" : "reported sale at"} ${ghs(row.basePrice)}, adjusted to ${ghs(row.adjustedPrice)}${main.length ? `, mainly for ${main.join(", ")}` : ""}.`);
  }
  lines.push("");
  lines.push(`The adjusted evidence ranges from ${ghs(result.low)} to ${ghs(result.high)}, indicating ${ghs(result.rounded)}${result.perSqm ? ` (GHS ${result.perSqm.toLocaleString("en-GB")} per sqm)` : ""}. The closest comparables carry the most weight.`);
  const warnings = result.checks.filter(check => check.status !== "pass");
  if (warnings.length) lines.push(`In reaching this figure I have also taken account of the following: ${warnings.map(check => check.label.charAt(0).toLowerCase() + check.label.slice(1)).join("; ")}.`);
  return lines.join("\n");
}
