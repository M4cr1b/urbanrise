/**
 * Valuation studio domain model.
 *
 * One schema describes both the subject and every comparable, so each
 * adjustment compares like with like. `null`/"unknown" always means "not
 * recorded": the model never guesses a missing fact, it withholds the
 * adjustment and lowers the comparability score instead.
 */

export type EvidenceKind = "subject" | "reported-sale" | "asking";
export type BuildForm = "detached" | "semi-detached" | "terrace" | "apartment" | "compound" | "unknown";
export type Condition = "new" | "excellent" | "good" | "fair" | "poor" | "uncompleted" | "unknown";
export type Specification = "basic" | "standard" | "high" | "luxury" | "unknown";
export type Furnishing = "unfurnished" | "semi" | "furnished" | "unknown";
export type TenureKind = "leasehold" | "freehold" | "customary" | "unknown";
/** Lands Commission documentation, from strongest to weakest. */
export type TitleKind = "land-title-certificate" | "registered-deed" | "indenture" | "allocation" | "unknown";
export type RoadAccess = "tarred" | "gravel" | "earth" | "unknown";

export interface StudioPhoto { src: string; alt: string; category?: PhotoCategory; caption?: string }

/** Report photograph categories, in the order a valuation report presents them. */
export const PHOTO_CATEGORIES = [
  "Front elevation", "Side elevation", "Rear elevation", "Approach & road", "Compound & external works",
  "Living area", "Kitchen", "Bedroom", "Bathroom", "Other",
] as const;
export type PhotoCategory = (typeof PHOTO_CATEGORIES)[number];

/** A subject photograph as sent with a report request: JPEG bytes, base64-encoded. */
export interface ReportPhoto { category: PhotoCategory; caption: string; cover: boolean; jpegBase64: string }

export interface StudioProperty {
  id: string;
  kind: EvidenceKind;
  address: string;
  localityId: string | null;
  digitalAddress: string | null;
  /** [longitude, latitude]; falls back to the locality centre. */
  coords: [number, number] | null;
  coordsApproximate: boolean;
  typeLabel: string;
  form: BuildForm;
  storeys: number | null;
  bedrooms: number;
  bathrooms: number | null;
  floorAreaSqm: number | null;
  plotAreaSqm: number | null;
  condition: Condition;
  specification: Specification;
  specificationInferred: boolean;
  furnishing: Furnishing;
  tenure: TenureKind;
  leaseYearsRemaining: number | null;
  title: TitleKind;
  road: RoadAccess;
  reliableWater: boolean | null;
  powerBackup: boolean | null;
  gated: boolean | null;
  boysQuarters: boolean | null;
  pool: boolean | null;
  perimeterWall: boolean | null;
  /** Overrides the locality's general flood exposure when the site has been inspected. */
  floodRisk: boolean | null;
  /** GHS. Null for the subject. */
  price: number | null;
  /** YYYY-MM or YYYY-MM-DD; null when the listing date was not recorded. */
  priceDate: string | null;
  source: string;
  agent: string | null;
  verified: boolean;
  photos: StudioPhoto[];
  href: string | null;
  note: string | null;
}

export interface StudioCase {
  id: string;
  title: string;
  createdAt: string;
  valuationDate: string;
  purpose: string;
  client: string;
  /** Built-in cases are seeded from a source report and cannot be deleted. */
  builtIn: boolean;
  subject: StudioProperty;
}

export type FactorGroup = "transaction" | "location" | "legal" | "physical" | "services";

/** Valuer-controlled market assumptions; defaults are documented in `model.ts`. */
export interface StudioAssumptions {
  /** Expected sale-to-asking discount for prime (tier 1) listings, %. */
  askingDiscountPrime: number;
  /** Expected sale-to-asking discount elsewhere, %. */
  askingDiscountOther: number;
  /** Market movement per month in cedi terms, %. */
  monthlyGrowth: number;
  /** Relative importance of each factor group in the comparability score. Sums are normalised. */
  importance: Record<FactorGroup, number>;
}

export type WeightMode = "comparability" | "equal" | "manual";

export interface StudioDraft {
  version: 1;
  caseId: string;
  selectedIds: string[];
  overrides: Record<string, Record<string, number>>;
  overrideNotes: Record<string, string>;
  weightMode: WeightMode;
  manualWeights: Record<string, number>;
  assumptions: StudioAssumptions;
  rounding: number;
  /** Forced sale value as a % of market value, as Ghanaian lenders require. */
  forcedSalePct: number;
  rationale: string;
  opinion: number | null;
  reviewer: string;
  acknowledged: boolean;
  savedAt: string | null;
}

export interface FactorResult {
  id: string;
  group: FactorGroup;
  label: string;
  subjectValue: string;
  comparableValue: string;
  suggestedPct: number;
  pct: number;
  overridden: boolean;
  /** True when either side is unrecorded, so no adjustment could be supported. */
  unknown: boolean;
  reason: string;
}

export interface ComparableAnalysis {
  id: string;
  usable: boolean;
  blockers: string[];
  flags: string[];
  distanceKm: number | null;
  sameLocality: boolean;
  factors: FactorResult[];
  basePrice: number;
  netPct: number;
  grossPct: number;
  groupGross: Record<FactorGroup, number>;
  adjustedPrice: number;
  adjustedPerSqm: number | null;
  comparability: number;
  weight: number;
  /** 0–1 share of the reconciliation. */
  share: number;
  monthsOld: number | null;
}

export interface StudioResult {
  valuationDate: string;
  rows: ComparableAnalysis[];
  usableCount: number;
  saleCount: number;
  indicated: number | null;
  rounded: number | null;
  median: number | null;
  low: number | null;
  high: number | null;
  /** Coefficient of variation of adjusted prices, %. */
  dispersionPct: number | null;
  confidence: "high" | "medium" | "low" | null;
  rangeLow: number | null;
  rangeHigh: number | null;
  perSqm: number | null;
  checks: { id: string; status: "pass" | "warn" | "fail"; label: string; detail: string }[];
}
