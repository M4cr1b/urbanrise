import { DEFAULT_ASSUMPTIONS, FACTOR_IDS, OVERRIDE_LIMIT } from "./model";
import { DIGITAL_ADDRESS, getLocality } from "./localities";
import { PHOTO_CATEGORIES } from "./types";
import type { StudioCase, StudioDraft, StudioProperty, FactorGroup, PhotoCategory, ReportPhoto } from "./types";

/**
 * Strict normalisers for anything that crosses a trust boundary: browser
 * storage, imported working papers and report requests. Unknown or malformed
 * values fall back to "not recorded" rather than to a guess.
 */

const isRecord = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const text = (value: unknown, max: number, fallback = "") => typeof value === "string" ? value.trim().slice(0, max) : fallback;
const oneOf = <T extends string>(value: unknown, options: readonly T[], fallback: T): T => options.includes(value as T) ? value as T : fallback;
const bool = (value: unknown) => typeof value === "boolean" ? value : null;
const num = (value: unknown, min: number, max: number) => typeof value === "number" && Number.isFinite(value) && value >= min && value <= max ? value : null;
const isDay = (value: unknown): value is string => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value + "T00:00:00Z"));

export const LIMITS = { bedrooms: 40, bathrooms: 40, floorArea: 20_000, plotArea: 200_000, lease: 999, opinion: 1e12 } as const;

export function sanitizeSubject(value: unknown): StudioProperty | null {
  if (!isRecord(value)) return null;
  const address = text(value.address, 160);
  const bedrooms = num(value.bedrooms, 0, LIMITS.bedrooms);
  const floorAreaSqm = num(value.floorAreaSqm, 1, LIMITS.floorArea);
  if (!address || bedrooms === null || floorAreaSqm === null) return null;
  const locality = getLocality(text(value.localityId, 60));
  const coords = Array.isArray(value.coords) && value.coords.length === 2 && num(value.coords[0], -3.5, 1.5) !== null && num(value.coords[1], 4.5, 11.5) !== null
    ? [value.coords[0] as number, value.coords[1] as number] as [number, number] : null;
  const digital = text(value.digitalAddress, 20).toUpperCase();
  return {
    id: text(value.id, 80) || "subject",
    kind: "subject",
    address,
    localityId: locality?.id ?? null,
    digitalAddress: DIGITAL_ADDRESS.test(digital) ? digital : null,
    coords: coords ?? locality?.coords ?? null,
    coordsApproximate: !coords,
    typeLabel: text(value.typeLabel, 40, "House") || "House",
    form: oneOf(value.form, ["detached", "semi-detached", "terrace", "apartment", "compound", "unknown"] as const, "unknown"),
    storeys: num(value.storeys, 1, 60),
    bedrooms,
    bathrooms: num(value.bathrooms, 0, LIMITS.bathrooms),
    floorAreaSqm,
    plotAreaSqm: num(value.plotAreaSqm, 1, LIMITS.plotArea),
    condition: oneOf(value.condition, ["new", "excellent", "good", "fair", "poor", "uncompleted", "unknown"] as const, "unknown"),
    specification: oneOf(value.specification, ["basic", "standard", "high", "luxury", "unknown"] as const, "unknown"),
    specificationInferred: false,
    furnishing: oneOf(value.furnishing, ["unfurnished", "semi", "furnished", "unknown"] as const, "unknown"),
    tenure: oneOf(value.tenure, ["leasehold", "freehold", "customary", "unknown"] as const, "unknown"),
    leaseYearsRemaining: num(value.leaseYearsRemaining, 1, LIMITS.lease),
    title: oneOf(value.title, ["land-title-certificate", "registered-deed", "indenture", "allocation", "unknown"] as const, "unknown"),
    road: oneOf(value.road, ["tarred", "gravel", "earth", "unknown"] as const, "unknown"),
    reliableWater: bool(value.reliableWater),
    powerBackup: bool(value.powerBackup),
    gated: bool(value.gated),
    boysQuarters: bool(value.boysQuarters),
    pool: bool(value.pool),
    perimeterWall: bool(value.perimeterWall),
    floodRisk: bool(value.floodRisk),
    price: null,
    priceDate: null,
    source: text(value.source, 160, "Valuer's inspection") || "Valuer's inspection",
    agent: text(value.agent, 100) || null,
    verified: false,
    photos: [],
    href: null,
    note: text(value.note, 1200) || null,
  };
}

export const PHOTO_LIMITS = { count: 12, reportBytes: 400_000 } as const;

/**
 * Report photographs: JPEG only (checked by magic bytes), bounded in number and size.
 * Anything malformed is dropped rather than failing the whole report.
 */
export function sanitizeReportPhotos(value: unknown): { photo: ReportPhoto; bytes: Uint8Array }[] {
  if (!Array.isArray(value)) return [];
  const out: { photo: ReportPhoto; bytes: Uint8Array }[] = [];
  for (const item of value.slice(0, PHOTO_LIMITS.count)) {
    if (!isRecord(item) || typeof item.jpegBase64 !== "string" || item.jpegBase64.length > PHOTO_LIMITS.reportBytes * 1.4) continue;
    let bytes: Uint8Array;
    try { bytes = Uint8Array.from(Buffer.from(item.jpegBase64, "base64")); } catch { continue; }
    if (bytes.length < 100 || bytes.length > PHOTO_LIMITS.reportBytes || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) continue;
    out.push({ bytes, photo: { category: oneOf(item.category, PHOTO_CATEGORIES, "Other" as PhotoCategory), caption: text(item.caption, 140), cover: item.cover === true, jpegBase64: "" } });
  }
  return out;
}

export function sanitizeCase(value: unknown): StudioCase | null {
  if (!isRecord(value)) return null;
  const subject = sanitizeSubject(value.subject);
  const id = text(value.id, 60);
  if (!subject || !/^[a-z0-9-]{4,60}$/.test(id) || !isDay(value.valuationDate)) return null;
  return {
    id, subject: { ...subject, id: `subject:${id}` },
    title: text(value.title, 120) || subject.address,
    createdAt: text(value.createdAt, 40) || new Date().toISOString(),
    valuationDate: value.valuationDate,
    purpose: text(value.purpose, 160, "Market valuation") || "Market valuation",
    client: text(value.client, 120),
    builtIn: false,
  };
}

const GROUP_IDS: FactorGroup[] = ["transaction", "location", "legal", "physical", "services"];

export function defaultDraft(caseId: string, weightMode: StudioDraft["weightMode"] = "comparability"): StudioDraft {
  return {
    version: 1, caseId, selectedIds: [], overrides: {}, overrideNotes: {}, weightMode, manualWeights: {},
    assumptions: structuredClone(DEFAULT_ASSUMPTIONS), rounding: 1000, forcedSalePct: 70, rationale: "", opinion: null,
    reviewer: "", acknowledged: false, savedAt: null,
  };
}

/** Keep only identities in `knownIds`; drop malformed numbers instead of coercing them. */
export function sanitizeDraft(value: unknown, caseId: string, knownIds: ReadonlySet<string>, fallbackMode: StudioDraft["weightMode"] = "comparability"): StudioDraft {
  const base = defaultDraft(caseId, fallbackMode);
  if (!isRecord(value) || value.caseId !== caseId) return base;
  const selectedIds = Array.isArray(value.selectedIds) ? [...new Set(value.selectedIds.filter((id): id is string => typeof id === "string" && knownIds.has(id)))].slice(0, 40) : [];
  const overrides: StudioDraft["overrides"] = {};
  if (isRecord(value.overrides)) for (const [id, row] of Object.entries(value.overrides)) {
    if (!knownIds.has(id) || !isRecord(row)) continue;
    const clean: Record<string, number> = {};
    for (const factor of FACTOR_IDS) { const n = num(row[factor], -OVERRIDE_LIMIT, OVERRIDE_LIMIT); if (n !== null) clean[factor] = n; }
    if (Object.keys(clean).length) overrides[id] = clean;
  }
  const overrideNotes: Record<string, string> = {};
  if (isRecord(value.overrideNotes)) for (const [id, note] of Object.entries(value.overrideNotes)) if (knownIds.has(id) && typeof note === "string") overrideNotes[id] = note.slice(0, 3000);
  const manualWeights: Record<string, number> = {};
  if (isRecord(value.manualWeights)) for (const [id, weight] of Object.entries(value.manualWeights)) { const n = num(weight, 0, 100); if (knownIds.has(id) && n !== null) manualWeights[id] = n; }
  const assumptions = structuredClone(DEFAULT_ASSUMPTIONS);
  if (isRecord(value.assumptions)) {
    const a = value.assumptions;
    assumptions.askingDiscountPrime = num(a.askingDiscountPrime, 0, 40) ?? assumptions.askingDiscountPrime;
    assumptions.askingDiscountOther = num(a.askingDiscountOther, 0, 40) ?? assumptions.askingDiscountOther;
    assumptions.monthlyGrowth = num(a.monthlyGrowth, -5, 5) ?? assumptions.monthlyGrowth;
    if (isRecord(a.importance)) for (const group of GROUP_IDS) assumptions.importance[group] = num(a.importance[group], 0, 100) ?? assumptions.importance[group];
  }
  return {
    ...base, selectedIds, overrides, overrideNotes, manualWeights, assumptions,
    weightMode: oneOf(value.weightMode, ["comparability", "equal", "manual"] as const, fallbackMode),
    rounding: [100, 1000, 5000, 10000, 50000].includes(value.rounding as number) ? value.rounding as number : 1000,
    forcedSalePct: num(value.forcedSalePct, 30, 100) ?? 70,
    rationale: typeof value.rationale === "string" ? value.rationale.slice(0, 15000) : "",
    opinion: num(value.opinion, 0.01, LIMITS.opinion),
    reviewer: text(value.reviewer, 100),
    acknowledged: value.acknowledged === true,
    savedAt: typeof value.savedAt === "string" ? value.savedAt.slice(0, 40) : null,
  };
}
