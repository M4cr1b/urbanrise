import { REFERENCE_CASE } from "./reference-case";
import type { ValuationPhoto } from "./types";

/** A property in the library, distinct from the evidence inside its valuation. */
export interface ValuationPropertyRecord {
  id: string;
  address: string;
  digitalAddress: string;
  type: string;
  storey: string;
  bedrooms: number;
  bathrooms: number;
  floorAreaSqm: number;
  plotAreaSqm: number;
  leaseYearsRemaining: number;
  photos: ValuationPhoto[];
  kind: "valued" | "sold";
  sourceValue: number;
  recordDate: string;
  valuer: string;
  sourceFilename: string;
  inspectionDate: string;
}

const { subject, source, id, inspectionDate } = REFERENCE_CASE;

/** Only the added subject is a library record. C1–C3 stay inside the case. */
export const VALUATION_PROPERTIES: ValuationPropertyRecord[] = [{
  id,
  address: subject.address,
  digitalAddress: subject.digitalAddress,
  type: subject.type,
  storey: subject.storey,
  bedrooms: subject.bedrooms,
  bathrooms: subject.bathrooms,
  floorAreaSqm: subject.floorAreaSqm,
  plotAreaSqm: subject.plotAreaSqm,
  leaseYearsRemaining: subject.leaseYearsRemaining,
  photos: subject.images,
  kind: "valued",
  sourceValue: source.opinionValue,
  recordDate: source.opinionDate,
  valuer: source.author,
  sourceFilename: source.filename,
  inspectionDate,
}];
