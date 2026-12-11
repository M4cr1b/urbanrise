import type { Property } from "@/lib/types";
import { REFERENCE_CASE } from "../reference-case";
import { distanceKm, getLocality, matchLocality } from "./localities";
import type { BuildForm, Condition, Furnishing, Specification, StudioProperty } from "./types";

/**
 * Builds the comparable pool from the two kinds of evidence available in Ghana:
 * reported sales transcribed from valuation reports, and live asking prices
 * from the UrbanRise listings catalogue. Listing facts the advert does not
 * state stay `null`, so the model withholds those adjustments.
 */

/** Whole-word match, so "BBQ" is not boys' quarters and "Wallpaper" is not a perimeter wall. */
const has = (facilities: string[], ...needles: string[]) => facilities.some(item => {
  const text = ` ${item.toLowerCase().replace(/[^a-z0-9']+/g, " ")} `;
  return needles.some(needle => text.includes(` ${needle} `));
});

/** Listing coordinates are trusted only near their stated neighbourhood; some database points are placeholders. */
const TRUSTED_COORDS_KM = 2.5;

const TITLE_FROM_STATUS = { Registered: "registered-deed", Pending: "indenture", Unregistered: "indenture", Unknown: "unknown" } as const;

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
  const premium = [["pop ceiling"], ["chandelier"], ["fitted kitchen"], ["en suite", "en suite bathroom"], ["air conditioning", "air conditioners"], ["hot water"], ["dishwasher"], ["cctv"], ["swimming pool"], ["gym"], ["smoke detection"], ["wardrobe"]]
    .filter(needles => has(facilities, ...needles)).length;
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
  // Solar panels or batteries count as backup power; a solar water heater does not.
  const solar = property.greenFeatures.some(feature => feature.icon === "battery-charging" || /solar (power|panel|pv|energy)/i.test(feature.label));
  const own = property.coords && locality && distanceKm(property.coords, locality.coords) <= TRUSTED_COORDS_KM ? property.coords : null;
  return {
    id: `listing:${property.id}`,
    kind: "asking",
    address: property.address,
    localityId: locality?.id ?? null,
    digitalAddress: null,
    coords: own ?? locality?.coords ?? null,
    coordsApproximate: !own,
    typeLabel: property.type,
    form: formOf(property),
    storeys: property.storey === "Single Storey" ? 1 : property.storey === "Multi Storey" ? 2 : null,
    bedrooms: property.bedrooms,
    bathrooms: property.bathrooms ?? null,
    floorAreaSqm: property.floorAreaSqm && property.floorAreaSqm > 0 ? property.floorAreaSqm : null,
    plotAreaSqm: property.plotAreaSqm && property.plotAreaSqm > 0 ? property.plotAreaSqm : null,
    condition: conditionOf(property.condition),
    specification: specificationOf(property, facilities),
    specificationInferred: true,
    furnishing: furnishingOf(property.furnishing),
    tenure: property.tenure.startsWith("Leasehold") ? "leasehold" : property.tenure === "Freehold" ? "freehold" : property.tenure === "Customary" ? "customary" : "unknown",
    leaseYearsRemaining: property.leaseYearsRemaining && property.leaseYearsRemaining > 0 ? property.leaseYearsRemaining : leaseYears(property.remainingLeaseTerm),
    title: TITLE_FROM_STATUS[property.titleStatus ?? "Unknown"] ?? "unknown",
    road: "unknown",
    reliableWater: has(facilities, "borehole", "water tank", "poly tank", "polytank", "reservoir") ? true : null,
    powerBackup: has(facilities, "generator", "backup generator", "standby generator", "inverter", "solar power") || solar ? true : null,
    gated: has(facilities, "gated community", "gated estate", "gated") ? true : null,
    boysQuarters: has(facilities, "boys quarters", "boys' quarters", "bq", "outhouse") ? true : null,
    pool: has(facilities, "swimming pool", "pool") ? true : null,
    perimeterWall: has(facilities, "walled", "wall and gate", "fenced", "perimeter wall", "fence wall") ? true : null,
    floodRisk: null,
    price: property.askingPrice,
    priceDate: property.listedDate && property.listedDate.length === 10 ? property.listedDate : null,
    source: "UrbanRise listing",
    agent: property.agent?.name ?? null,
    verified: false,
    photos: property.images.slice(0, 8).map((src, index) => ({ src, alt: `${property.type} in ${property.address}, photograph ${index + 1}` })),
    href: `/property/${property.id}`,
    note: property.status === "Sold" ? "Marked sold on the listing; the price shown is the asking price." : null,
  };
}

const gbawe = getLocality("gbawe");

/** Three agency-reported Gbawe sales (2022–23), presented as ordinary reported-sale evidence. */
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
  specification: "unknown",
  specificationInferred: false,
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
  source: "Reported sale (agency)",
  agent: null,
  verified: item.independentlyVerified,
  photos: [],
  href: null,
  note: item.description,
}));

export function buildPool(listings: Property[]): StudioProperty[] {
  return [...REPORTED_SALES, ...listings.map(listingToComparable)];
}
