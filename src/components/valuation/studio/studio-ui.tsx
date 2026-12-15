import { formatCedi, formatCediCompact } from "@/lib/format";
import { TIERS, getLocality } from "@/lib/valuation/studio/localities";
import type { EvidenceKind, StudioResult } from "@/lib/valuation/studio/types";
import styles from "./Studio.module.css";

export const pctText = (value: number) => `${value > 0 ? "+" : value < 0 ? "−" : ""}${Math.abs(value).toFixed(1).replace(/\.0$/, "")}%`;

/** ₵1.22M / ₵450K, matching the listings' compact prices. */
export function compactMoney(value: number | null) {
  return value === null || !Number.isFinite(value) ? "—" : formatCediCompact(Math.round(value));
}

/** ₵1,222,000, matching the listings' prices. */
export function money(value: number | null) {
  return value === null || !Number.isFinite(value) ? "—" : formatCedi(Math.round(value));
}

export function distanceText(km: number | null, sameLocality: boolean) {
  if (km === null) return "Distance unknown";
  if (sameLocality && km < 1.5) return "Same area";
  return km > 10 ? "> 10 km" : `${km.toFixed(1)} km`;
}

export function Pct({ value, quiet = false }: { value: number; quiet?: boolean }) {
  return <span className={styles.pct} data-sign={value > 0 ? "up" : value < 0 ? "down" : "zero"} data-quiet={quiet || undefined}>{value === 0 ? "0%" : pctText(value)}</span>;
}

export function EvidenceBadge({ kind }: { kind: EvidenceKind }) {
  const label = kind === "reported-sale" ? "Reported sale" : kind === "asking" ? "Asking price" : "Your home";
  return <span className={styles.evidenceBadge} data-kind={kind}>{label}</span>;
}

export function TierBadge({ localityId }: { localityId: string | null }) {
  const locality = getLocality(localityId);
  if (!locality) return <span className={styles.tierBadge} data-tier="0">Area unknown</span>;
  return <span className={styles.tierBadge} data-tier={locality.tier}>{TIERS[locality.tier].short}</span>;
}

/** Linear 0–100 comparability meter. */
export function ComparabilityMeter({ value, compact = false }: { value: number; compact?: boolean }) {
  const band = value >= 75 ? "strong" : value >= 55 ? "fair" : "weak";
  return (
    <span className={styles.meter} data-band={band} data-compact={compact || undefined} role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={value} aria-label={`Comparability ${value} out of 100`}>
      <span className={styles.meterTrack}><span style={{ width: `${value}%` }} /></span>
      <strong>{value}</strong>
    </span>
  );
}

export function ConfidenceBadge({ confidence }: { confidence: StudioResult["confidence"] }) {
  if (!confidence) return <span className={styles.confidence} data-level="none">Too little evidence yet</span>;
  return <span className={styles.confidence} data-level={confidence}>{confidence[0].toUpperCase() + confidence.slice(1)} confidence</span>;
}
