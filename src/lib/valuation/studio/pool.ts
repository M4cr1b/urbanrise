import type { Property } from "@/lib/types";
import { REFERENCE_CASE } from "../reference-case";
import { getLocality, matchLocality } from "./localities";
import type { BuildForm, Condition, Furnishing, Specification, StudioCase, StudioProperty } from "./types";

/**
 * Builds the comparable pool from the two kinds of evidence available in Ghana:
 * reported sales transcribed from valuation reports, and live asking prices
 * from the UrbanRise listings catalogue. Listing facts the advert does not
 * state stay `null`, so the model withholds those adjustments.
 */

const has = (facilities: string[], ...needles: string[]) => facilities.some(item => needles.some(needle => item.toLowerCase().includes(needle)));

function formOf(property: Property): BuildForm {
  const style = property.style.toLowerCase();
  if (property.type === "Apartment") return "apartment";
  if (property.type === "Compound House") return "compound";
  if (style.includes("semi")) return "semi-detached";
  if (style.includes("terrace") || property.type === "Townhouse") return "terrace";
  if (style === "detached" || style === "bungalow" || ["Villa", "Mansion", "House", "Bungalow", "Duplex"].includes(property.type)) return "detached";
  return "unknown";
}

function conditionOf(value: string | undefined): Condition {
  const text = (value ?? "").toLowerCase();
  if (/new/.test(text)) return "new";
  if (/renovat|excellent/.test(text)) return "excellent";
  if (/fairly|good/.test(text)) return "good";
  if (/old|fair/.test(text)) return "fair";
  if (/uncomplet|carcass/.test(text)) return "uncompleted";
  return "unknown";
}

function furnishingOf(value: string | undefined): Furnishing {
  const text = (value ?? "").toLowerCase();
  if (text.startsWith("semi")) return "semi";
  if (text.startsWith("unfurn")) return "unfurnished";
  if (text.startsWith("furn")) return "furnished";
  return "unknown";
}

/** Finish quality from advertised fittings. Always marked as inferred in the interface. */
function specificationOf(property: Property, facilities: string[]): Specification {
  const premium = ["pop ceiling", "chandelier", "fitted", "en suite", "en-suite", "air condition", "hot water", "dishwasher", "cctv", "swimming pool", "gym", "smoke detection", "wardrobe"]
    .filter(needle => has(facilities, needle)).length;
  if ((property.type === "Mansion" || property.type === "Villa") && (premium >= 7 || has(facilities, "swimming pool"))) return "luxury";
  if (premium >= 6) return "high";
  if (premium >= 2) return "standard";
  return facilities.length ? "basic" : "unknown";
}

function leaseYears(text: string | null | undefined): number | null {
  const match = /(\d{2,3})\s*(?:yr|year)/i.exec(text ?? "");
  return match ? Number(match[1]) : null;
}

export function listingToComparable(property: Property): StudioProperty {
  const facilities = property.facilities ?? [];
  const locality = matchLocality(property.address, property.district);
  const solar = property.greenFeatures.some(feature => feature.icon === "sun" || feature.icon === "battery-charging");
  return {
    id: `listing:${property.id}`,
    kind: "asking",
    address: property.address,
    localityId: locality?.id ?? null,
    digitalAddress: null,
    coords: locality?.coords ?? null,
    coordsApproximate: true,
    typeLabel: property.type,
    form: formOf(property),
    storeys: property.storey === "Single Storey" ? 1 : property.storey === "Multi Storey" ? 2 : null,
    bedrooms: property.bedrooms,
    bathrooms: property.bathrooms ?? null,
    floorAreaSqm: property.floorAreaSqm && property.floorAreaSqm > 0 ? property.floorAreaSqm : null,
    plotAreaSqm: null,
    condition: conditionOf(property.condition),
    specification: specificationOf(property, facilities),
    specificationInferred: true,
    furnishing: furnishingOf(property.furnishing),
    tenure: property.tenure.startsWith("Leasehold") ? "leasehold" : property.tenure === "Freehold" ? "freehold" : property.tenure === "Customary" ? "customary" : "unknown",
    leaseYearsRemaining: leaseYears(property.remainingLeaseTerm),
    title: "unknown",
    road: "unknown",
    reliableWater: has(facilities, "borehole", "water tank", "poly tank", "polytank") ? true : null,
    powerBackup: has(facilities, "generator", "solar", "inverter") || solar ? true : null,
    gated: has(facilities, "gated") ? true : null,
    boysQuarters: has(facilities, "boys quarters", "boys' quarters", "bq") ? true : null,
    pool: has(facilities, "swimming pool", "pool") ? true : null,
    perimeterWall: has(facilities, "wall", "fence") ? true : null,
    floodRisk: null,
    price: property.askingPrice,
    priceDate: null,
    source: "UrbanRise listing",
    agent: property.agent?.name ?? null,
    verified: false,
    photos: property.images.slice(0, 8).map((src, index) => ({ src, alt: `${property.type} in ${property.address}, photograph ${index + 1}` })),
    href: `/property/${property.id}`,
    note: property.status === "Sold" ? "Marked sold on the listing; the price shown is the asking price." : null,
  };
}

const gbawe = getLocality("gbawe");

/** C1–C3 from the supplied Gbawe report, as reported sales. */
export const REPORTED_SALES: StudioProperty[] = REFERENCE_CASE.comparables.map(item => ({
  id: `sale:gbawe-${item.id}`,
  kind: "reported-sale",
  address: item.address,
  localityId: "gbawe",
  digitalAddress: null,
  coords: gbawe?.coords ?? null,
  coordsApproximate: true,
  typeLabel: "House",
  form: "detached",
  storeys: 1,
  bedrooms: item.bedrooms,
  bathrooms: null,
  floorAreaSqm: item.floorAreaSqm,
  plotAreaSqm: item.plotAreaSqm,
  condition: "unknown",
  specification: "standard",
  specificationInferred: true,
  furnishing: "unfurnished",
  tenure: "leasehold",
  leaseYearsRemaining: item.leaseYearsRemaining,
  title: "unknown",
  road: "unknown",
  reliableWater: null,
  powerBackup: null,
  gated: null,
  boysQuarters: null,
  pool: false,
  perimeterWall: null,
  floodRisk: null,
  price: item.price,
  priceDate: item.transactionDate,
  source: item.source.label,
  agent: "Pacific Real Estate Property Consult",
  verified: item.independentlyVerified,
  photos: [],
  href: null,
  note: `${item.description} Source pp. ${item.source.pages.join(", ")}. No photographs were supplied.`,
}));

const subject = REFERENCE_CASE.subject;
export const REFERENCE_STUDIO_CASE: StudioCase = {
  id: "gbawe-2024",
  title: "Plot 4475, Block 2 · Gbawe",
  createdAt: "2024-09-27T00:00:00.000Z",
  valuationDate: REFERENCE_CASE.valuationDate,
  purpose: REFERENCE_CASE.purpose,
  client: REFERENCE_CASE.source.client,
  builtIn: true,
  subject: {
    id: subject.id,
    kind: "subject",
    address: subject.address,
    localityId: "gbawe",
    digitalAddress: subject.digitalAddress,
    coords: subject.coords,
    coordsApproximate: false,
    typeLabel: "House",
    form: "detached",
    storeys: 1,
    bedrooms: subject.bedrooms,
    bathrooms: subject.bathrooms,
    floorAreaSqm: subject.floorAreaSqm,
    plotAreaSqm: subject.plotAreaSqm,
    condition: "excellent",
    specification: "standard",
    specificationInferred: false,
    furnishing: "unfurnished",
    tenure: "leasehold",
    leaseYearsRemaining: subject.leaseYearsRemaining,
    title: "registered-deed",
    road: "unknown",
    reliableWater: null,
    powerBackup: null,
    gated: false,
    boysQuarters: null,
    pool: false,
    perimeterWall: true,
    floodRisk: null,
    price: null,
    priceDate: null,
    source: `Valuation report by ${REFERENCE_CASE.source.author}`,
    agent: REFERENCE_CASE.source.author,
    verified: false,
    photos: subject.images.map(image => ({ src: image.src, alt: image.alt })),
    href: null,
    note: `${subject.storey}; ${subject.construction}. Title reported as ${subject.titleClaim}; ${subject.titleVerification.toLowerCase()}.`,
  },
};

export function buildPool(listings: Property[]): StudioProperty[] {
  return [...REPORTED_SALES, ...listings.map(listingToComparable)];
}
