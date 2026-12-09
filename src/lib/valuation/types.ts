/** Separate working-paper types: report evidence is never a public property listing. */
export interface SourceCitation {
  documentId: string;
  pages: number[];
  label: string;
  note?: string;
}

export interface ValuationPhoto {
  src: string;
  /** Unmodified source photograph for full-size viewing; never replace a listing's cover with it. */
  originalSrc?: string;
  alt: string;
  caption: string;
  /** Physical PDF page, starting at one, rather than the report's printed numbering. */
  sourcePage: number;
}

export interface ValuationIssue {
  code: string;
  severity: "warning" | "blocker";
  message: string;
  evidenceId?: string;
  sourcePages?: number[];
}

export interface ValuationSubject {
  id: string;
  address: string;
  digitalAddress: string;
  district: string;
  region: string;
  /** [longitude, latitude]. No coordinates are inferred for comparables. */
  coords: [number, number] | null;
  floorAreaSqm: number;
  securityAreaSqm: number;
  plotAreaSqm: number;
  bedrooms: number;
  bathrooms: number;
  type: string;
  storey: string;
  construction: string;
  condition: string;
  tenure: string;
  leaseYearsTotal: number;
  leaseYearsRemaining: number;
  titleClaim: string;
  titleVerification: string;
  images: ValuationPhoto[];
}

export interface ValuationEvidence {
  id: string;
  address: string;
  price: number;
  currency: string;
  priceType: "reported-sale" | "asking" | "opinion";
  /** Preserve the source's precision: YYYY-MM or YYYY-MM-DD. */
  transactionDate: string;
  datePrecision: "month" | "day";
  floorAreaSqm: number;
  plotAreaSqm: number;
  bedrooms: number;
  leaseYearsRemaining: number;
  description: string;
  source: SourceCitation;
  independentlyVerified: boolean;
  /** Percentage points of the original whole transaction price, added together. */
  adjustments: Record<string, number>;
  images: ValuationPhoto[];
}

export interface CostItem {
  id: string;
  description: string;
  quantity: number;
  unit: "sqm" | "item" | "lump sum";
  rate: number;
  depreciationPct: number;
  sourcePages: number[];
}

export interface ValuationCase {
  id: string;
  title: string;
  currency: string;
  valuationDate: string;
  inspectionDate: string;
  purpose: string;
  basis: string;
  source: {
    id: string;
    title: string;
    filename: string;
    pageCount: number;
    author: string;
    client: string;
    reportDate: string;
    opinionValue: number;
    opinionDate: string;
  };
  subject: ValuationSubject;
  comparables: ValuationEvidence[];
  adjustmentFactors: { id: string; label: string }[];
  costApproach: {
    currency: string;
    date: string;
    landValue: number;
    items: CostItem[];
    sourceNote: string;
  };
  issues: ValuationIssue[];
  assumptions: string[];
  limitations: string[];
}

export interface ValuationOptions {
  selectedIds?: string[];
  adjustments?: Record<string, Record<string, number>>;
  /** Positive manual reconciliation weights; default one each, with no automatic scoring. */
  weights?: Record<string, number>;
  roundingIncrement?: number;
  valuationDate?: string;
}

export interface ValuationRow {
  id: string;
  address: string;
  basePrice: number;
  adjustments: Record<string, number>;
  netAdjustmentPct: number;
  adjustedPrice: number;
  weight: number;
  normalisedWeight: number;
  /** Supplementary unadjusted price/floor area; never an input into reconciliation. */
  pricePerSqm: number | null;
}

export interface CostResultRow extends CostItem {
  replacementCost: number;
  depreciatedCost: number;
}

export interface ValuationResult {
  method: "additive-whole-price-weighted-mean";
  valuationDate: string;
  currency: string;
  selectedIds: string[];
  evidenceCount: number;
  roundingIncrement: number;
  rows: ValuationRow[];
  excluded: { id: string; reasons: string[] }[];
  unroundedValue: number | null;
  roundedValue: number | null;
  minAdjusted: number | null;
  maxAdjusted: number | null;
  costRows: CostResultRow[];
  improvementsTotal: number | null;
  costTotal: number | null;
  /** (Unrounded market reconciliation minus DRC) / unrounded market reconciliation × 100. */
  costGapPct: number | null;
  issues: ValuationIssue[];
  /** Arithmetic/data gate only; the UI additionally requires a written rationale. */
  canExport: boolean;
}
