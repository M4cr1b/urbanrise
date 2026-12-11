import { TIERS, distanceKm, getLocality, hubAccess } from "./localities";
import type {
  ComparableAnalysis, Condition, FactorGroup, FactorResult, StudioAssumptions, StudioDraft, StudioProperty, StudioResult,
  Specification, TitleKind, BuildForm, RoadAccess, Furnishing,
} from "./types";

/**
 * Greater Accra sales-comparison model.
 *
 * Every comparable is adjusted TOWARDS the subject: when the subject is better,
 * the comparable's price goes up. Adjustments are additive percentages of the
 * comparable's whole price, as in the source report and common Ghanaian
 * practice, so each line can be read and challenged on its own.
 *
 * Default rates are working assumptions drawn from published evidence where it
 * exists, and are deliberately conservative where it does not. Every
 * suggestion can be overridden with a written reason.
 *   - Asking-price discount: Accra homes commonly sell 8–15% below first asking,
 *     with smaller gaps in prime enclaves (market commentary; no public
 *     sale-to-list register exists in Ghana).
 *   - Gated estates: Accra matching studies report 42–48% raw premia for gated
 *     property. Most of that is location, which the neighbourhood factors already
 *     capture, so the residual default is 10%.
 *   - Water supply, road access and site services are significant positive
 *     drivers in urban Ghana hedonic studies; location is the strongest.
 *   - Lease terms use a years'-purchase ratio at 8%, so 70 v. 81 unexpired
 *     years matters far less than 20 v. 50.
 *   - Market movement: 2025-26 reviews put Accra cedi house-price growth at about
 *     8-12% a year, so the default is 0.75% a month (about 9% a year).
 *
 * The method text in FACTORS is developer documentation; the interface shows
 * only plain-language reasons.
 */

export const DEFAULT_ASSUMPTIONS: StudioAssumptions = {
  askingDiscountPrime: 7,
  askingDiscountOther: 10,
  monthlyGrowth: 0.75,
  importance: { location: 35, physical: 25, legal: 15, transaction: 15, services: 10 },
};

export const GROUPS: { id: FactorGroup; label: string; description: string }[] = [
  { id: "transaction", label: "Transaction", description: "Price basis, market movement since the evidence date, and furniture included in the price." },
  { id: "location", label: "Location", description: "Neighbourhood class and reputation, access to Accra's business hubs, and flood exposure." },
  { id: "legal", label: "Legal & tenure", description: "Unexpired lease and the strength of the title documents held at the Lands Commission." },
  { id: "physical", label: "Physical", description: "Building form, floor and plot area, rooms, condition and finish." },
  { id: "services", label: "Services & amenities", description: "Road access, water, power backup, estate security and site amenities." },
];

export const FACTORS: { id: string; group: FactorGroup; label: string; method: string }[] = [
  { id: "basis", group: "transaction", label: "Sale or asking price", method: "Reported sales need none. Asking prices are reduced by the expected negotiation margin: 7% in prime enclaves and 10% elsewhere, by default." },
  { id: "time", group: "transaction", label: "Market movement", method: "Months from the evidence date to the valuation date × the monthly cedi market movement (0.5% by default), capped at 30%." },
  { id: "furnishing", group: "transaction", label: "Furniture & chattels", method: "Market value excludes movable furniture: −3% semi-furnished, −6% furnished, relative to the subject." },
  { id: "tier", group: "location", label: "Neighbourhood class", method: "Ratio of the neighbourhood class value indices, raised to 0.75 to allow for the building's share of value, capped at ±40%." },
  { id: "reputation", group: "location", label: "Area reputation", method: "3% for each point of difference in local standing (security, planning, prestige) on a 1–5 scale." },
  { id: "access", group: "location", label: "Access to CBD / Airport City", method: "0.4% per kilometre of difference in distance to the nearer business hub, capped at ±6%." },
  { id: "flood", group: "location", label: "Flood exposure", method: "7% when one property lies in a recurrently flood-affected area and the other does not." },
  { id: "lease", group: "legal", label: "Tenure & unexpired lease", method: "Ratio of years'-purchase factors at 8%. Freehold is treated as perpetual. No adjustment when either term is unrecorded." },
  { id: "title", group: "legal", label: "Title documentation", method: "Land Title Certificate 100, registered deed 97, unregistered indenture 91, allocation note only 86." },
  { id: "form", group: "physical", label: "Building form", method: "Detached 100, semi-detached 90, terrace 84, apartment 80, compound house 62. 60% of the index gap, capped at ±20%." },
  { id: "floor", group: "physical", label: "Floor area", method: "(Subject ÷ comparable area)^0.6 − 1, capped at ±25%. The 0.6 elasticity avoids double counting with rooms." },
  { id: "plot", group: "physical", label: "Plot size", method: "(Subject ÷ comparable plot)^0.3 − 1, capped at ±15%. Not applied to apartments." },
  { id: "bedrooms", group: "physical", label: "Bedrooms", method: "2% per bedroom of difference after floor area, capped at ±8%." },
  { id: "bathrooms", group: "physical", label: "Bathrooms", method: "1.5% per bathroom of difference, capped at ±6%." },
  { id: "condition", group: "physical", label: "Condition & age", method: "4% per step: new, excellent, good, fair, poor, uncompleted." },
  { id: "specification", group: "physical", label: "Specification & finish", method: "5% per step: basic, standard, high, luxury." },
  { id: "road", group: "services", label: "Road access", method: "4% per step: earth, gravel, tarred." },
  { id: "water", group: "services", label: "Reliable water", method: "3% for a reliable supply (mains with storage, or borehole)." },
  { id: "power", group: "services", label: "Power backup", method: "2% for a generator or solar backup." },
  { id: "gated", group: "services", label: "Gated estate", method: "10% residual premium for a secured, gated estate after location." },
  { id: "bq", group: "services", label: "Boys' quarters", method: "4% for a separate boys' quarters (BQ) outbuilding." },
  { id: "pool", group: "services", label: "Swimming pool", method: "3% for a private or shared estate pool." },
  { id: "wall", group: "services", label: "Perimeter wall & gate", method: "3% for an enclosing wall and gate." },
];

export const FACTOR_IDS = FACTORS.map(factor => factor.id);
export const OVERRIDE_LIMIT = 50;

const CONDITION_SCORE: Record<Condition, number | null> = { new: 6, excellent: 5, good: 4, fair: 3, poor: 2, uncompleted: 1, unknown: null };
const SPEC_SCORE: Record<Specification, number | null> = { basic: 1, standard: 2, high: 3, luxury: 4, unknown: null };
const TITLE_INDEX: Record<TitleKind, number | null> = { "land-title-certificate": 100, "registered-deed": 97, indenture: 91, allocation: 86, unknown: null };
const FORM_INDEX: Record<BuildForm, number | null> = { detached: 100, "semi-detached": 90, terrace: 84, apartment: 80, compound: 62, unknown: null };
const ROAD_SCORE: Record<RoadAccess, number | null> = { tarred: 3, gravel: 2, earth: 1, unknown: null };
const FURNISHING_PCT: Record<Furnishing, number | null> = { unfurnished: 0, semi: 3, furnished: 6, unknown: null };

export const LABELS = {
  condition: { new: "Newly built", excellent: "Excellent", good: "Good", fair: "Fair", poor: "Poor", uncompleted: "Uncompleted", unknown: "Not recorded" } as Record<Condition, string>,
  specification: { basic: "Basic", standard: "Standard", high: "High", luxury: "Luxury", unknown: "Not recorded" } as Record<Specification, string>,
  title: { "land-title-certificate": "Land Title Certificate", "registered-deed": "Registered deed", indenture: "Indenture only", allocation: "Allocation note", unknown: "Not recorded" } as Record<TitleKind, string>,
  form: { detached: "Detached", "semi-detached": "Semi-detached", terrace: "Terrace", apartment: "Apartment", compound: "Compound House", unknown: "Not recorded" } as Record<BuildForm, string>,
  road: { tarred: "Tarred", gravel: "Gravel", earth: "Earth", unknown: "Not recorded" } as Record<RoadAccess, string>,
  furnishing: { unfurnished: "Unfurnished", semi: "Semi-Furnished", furnished: "Furnished", unknown: "Not recorded" } as Record<Furnishing, string>,
  tenure: { leasehold: "Leasehold", freehold: "Freehold", customary: "Customary", unknown: "Not recorded" },
};

/** Gross adjustment (%) at which a group counts as fully dissimilar. */
const GROUP_SCALE: Record<FactorGroup, number> = { transaction: 30, location: 30, legal: 15, physical: 40, services: 20 };
const UNKNOWN_PENALTY = 2;
/** Spread of adjusted prices (coefficient of variation, %) above which evidence disagrees: one threshold for both the check and confidence. */
export const SPREAD_LIMIT = 15;

const round1 = (value: number) => Math.round(value * 10) / 10;
const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));
const yes = (value: boolean | null) => value === null ? "Not recorded" : value ? "Yes" : "No";
const sqm = (value: number | null) => value === null ? "Not recorded" : `${value.toLocaleString("en-GB")} sqm`;

/** Parse YYYY-MM (mid-month) or YYYY-MM-DD to a UTC timestamp. */
export function evidenceTime(value: string): number | null {
  const match = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(value);
  if (!match) return null;
  const time = Date.UTC(Number(match[1]), Number(match[2]) - 1, match[3] ? Number(match[3]) : 15);
  return Number.isNaN(time) ? null : time;
}

export function monthsBetween(from: string, to: string): number | null {
  const start = evidenceTime(from);
  const end = evidenceTime(to);
  return start === null || end === null ? null : (end - start) / (1000 * 60 * 60 * 24 * 30.4375);
}

export function floodExposed(property: StudioProperty): boolean | null {
  if (property.floodRisk !== null) return property.floodRisk;
  return getLocality(property.localityId)?.floodExposure ?? null;
}

function leaseFactor(property: StudioProperty): number | null {
  if (property.tenure === "freehold") return 1;
  if (property.leaseYearsRemaining === null || property.leaseYearsRemaining <= 0) return null;
  return 1 - Math.pow(1.08, -property.leaseYearsRemaining);
}

function leaseText(property: StudioProperty) {
  if (property.tenure === "freehold") return "Freehold";
  const tenure = LABELS.tenure[property.tenure];
  return property.leaseYearsRemaining ? `${tenure} · ${property.leaseYearsRemaining} yrs` : `${tenure} · term not recorded`;
}

type Suggestion = { pct: number; unknown?: boolean; reason: string; subjectValue: string; comparableValue: string };

function scoreDifference(subject: number | null, comparable: number | null, step: number, limit: number, label: string, subjectText: string, comparableText: string): Suggestion {
  if (subject === null || comparable === null) return { pct: 0, unknown: true, reason: `${label} is not recorded for both properties.`, subjectValue: subjectText, comparableValue: comparableText };
  const pct = clamp((subject - comparable) * step, limit);
  return { pct, reason: pct === 0 ? `Same ${label.toLowerCase()}.` : `The subject is ${pct > 0 ? "better" : "weaker"} on ${label.toLowerCase()}.`, subjectValue: subjectText, comparableValue: comparableText };
}

function presence(subject: boolean | null, comparable: boolean | null, value: number, label: string): Suggestion {
  if (subject === null || comparable === null) return { pct: 0, unknown: true, reason: `${label} is not recorded for both properties.`, subjectValue: yes(subject), comparableValue: yes(comparable) };
  const pct = (Number(subject) - Number(comparable)) * value;
  return { pct, reason: pct === 0 ? "No difference." : pct > 0 ? `The subject has ${label.toLowerCase()}; the comparable does not.` : `The comparable has ${label.toLowerCase()}; the subject does not.`, subjectValue: yes(subject), comparableValue: yes(comparable) };
}

function suggest(id: string, subject: StudioProperty, comparable: StudioProperty, valuationDate: string, assumptions: StudioAssumptions): Suggestion {
  const subjectLocality = getLocality(subject.localityId);
  const comparableLocality = getLocality(comparable.localityId);
  switch (id) {
    case "basis": {
      if (comparable.kind !== "asking") return { pct: 0, reason: "Reported sale; no adjustment needed.", subjectValue: "Market value", comparableValue: "Reported sale" };
      const prime = comparableLocality?.tier === 1;
      const discount = prime ? assumptions.askingDiscountPrime : assumptions.askingDiscountOther;
      return { pct: -discount, reason: "Asking price brought to an expected sale price.", subjectValue: "Market value", comparableValue: "Asking price" };
    }
    case "time": {
      if (!comparable.priceDate) return { pct: 0, reason: "Current listing.", subjectValue: valuationDate, comparableValue: "Current listing" };
      const months = monthsBetween(comparable.priceDate, valuationDate);
      if (months === null) return { pct: 0, unknown: true, reason: "The evidence date could not be read.", subjectValue: valuationDate, comparableValue: comparable.priceDate };
      const pct = clamp(Math.max(0, months) * assumptions.monthlyGrowth, 30);
      return { pct, reason: months <= 0.5 ? "Evidence is current." : `Evidence is ${Math.round(months)} months old; brought forward to the valuation date.`, subjectValue: valuationDate, comparableValue: comparable.priceDate };
    }
    case "furnishing": {
      const s = FURNISHING_PCT[subject.furnishing];
      const c = FURNISHING_PCT[comparable.furnishing];
      if (s === null || c === null) return { pct: 0, unknown: true, reason: "Furnishing is not recorded for both properties.", subjectValue: LABELS.furnishing[subject.furnishing], comparableValue: LABELS.furnishing[comparable.furnishing] };
      const pct = s - c;
      return { pct, reason: pct === 0 ? "Same furnishing basis." : pct < 0 ? "The comparable's price includes furniture." : "The subject's value includes more furniture.", subjectValue: LABELS.furnishing[subject.furnishing], comparableValue: LABELS.furnishing[comparable.furnishing] };
    }
    case "tier": {
      if (!subjectLocality || !comparableLocality) return { pct: 0, unknown: true, reason: "Neighbourhood not identified.", subjectValue: subjectLocality ? TIERS[subjectLocality.tier].label : "Unknown", comparableValue: comparableLocality ? TIERS[comparableLocality.tier].label : "Unknown" };
      const ratio = TIERS[subjectLocality.tier].index / TIERS[comparableLocality.tier].index;
      const pct = clamp((Math.pow(ratio, 0.75) - 1) * 100, 40);
      return { pct, reason: pct === 0 ? "Same neighbourhood class." : `${comparableLocality.name} is a ${TIERS[comparableLocality.tier].label.toLowerCase()} area; ${subjectLocality.name} is ${TIERS[subjectLocality.tier].label.toLowerCase()}.`, subjectValue: `${TIERS[subjectLocality.tier].label} · ${subjectLocality.name}`, comparableValue: `${TIERS[comparableLocality.tier].label} · ${comparableLocality.name}` };
    }
    case "reputation": {
      if (!subjectLocality || !comparableLocality) return { pct: 0, unknown: true, reason: "Neighbourhood not identified.", subjectValue: "—", comparableValue: "—" };
      // Standing ranks areas within one class; across classes the neighbourhood-class factor already applies.
      if (subjectLocality.tier !== comparableLocality.tier) return { pct: 0, reason: "Covered by neighbourhood class.", subjectValue: `${subjectLocality.reputation} / 5`, comparableValue: `${comparableLocality.reputation} / 5` };
      return scoreDifference(subjectLocality.reputation, comparableLocality.reputation, 3, 12, "Area reputation", `${subjectLocality.reputation} / 5`, `${comparableLocality.reputation} / 5`);
    }
    case "access": {
      if (!subject.coords || !comparable.coords) return { pct: 0, unknown: true, reason: "Location not available for both properties.", subjectValue: "—", comparableValue: "—" };
      const s = hubAccess(subject.coords);
      const c = hubAccess(comparable.coords);
      const pct = clamp((c.km - s.km) * 0.4, 6);
      return { pct, reason: Math.abs(pct) < 0.5 ? "Similar access to the business hubs." : pct > 0 ? `The subject is ${(c.km - s.km).toFixed(1)} km closer to a business hub.` : `The comparable is ${(s.km - c.km).toFixed(1)} km closer to a business hub.`, subjectValue: `${s.km.toFixed(1)} km · ${s.hub}`, comparableValue: `${c.km.toFixed(1)} km · ${c.hub}` };
    }
    case "flood": {
      const s = floodExposed(subject);
      const c = floodExposed(comparable);
      const text = (value: boolean | null) => value === null ? "Not recorded" : value ? "Flood-exposed area" : "Not exposed";
      const result = presence(flipped(s), flipped(c), 7, "Freedom from flooding");
      return { ...result, subjectValue: text(s), comparableValue: text(c), reason: result.unknown ? result.reason : result.pct === 0 ? "Same flood exposure." : result.pct > 0 ? "The comparable lies in a flood-exposed area; the subject does not." : "The subject lies in a flood-exposed area; the comparable does not." };
    }
    case "lease": {
      const s = leaseFactor(subject);
      const c = leaseFactor(comparable);
      if (s === null || c === null) return { pct: 0, unknown: true, reason: "Remaining lease term is not recorded for both properties.", subjectValue: leaseText(subject), comparableValue: leaseText(comparable) };
      const pct = clamp((s / c - 1) * 100, 25);
      return { pct, reason: Math.abs(pct) < 0.05 ? "No material lease difference." : pct > 0 ? "The subject has the longer lease." : "The comparable has the longer lease.", subjectValue: leaseText(subject), comparableValue: leaseText(comparable) };
    }
    case "title": {
      const s = TITLE_INDEX[subject.title];
      const c = TITLE_INDEX[comparable.title];
      if (s === null || c === null) return { pct: 0, unknown: true, reason: "Title documentation is not recorded for both properties.", subjectValue: LABELS.title[subject.title], comparableValue: LABELS.title[comparable.title] };
      const pct = (s / c - 1) * 100;
      return { pct, reason: pct === 0 ? "Same documentation." : pct > 0 ? "The subject's title is stronger and easier to transfer." : "The comparable's title is stronger.", subjectValue: LABELS.title[subject.title], comparableValue: LABELS.title[comparable.title] };
    }
    case "form": {
      const s = FORM_INDEX[subject.form];
      const c = FORM_INDEX[comparable.form];
      if (s === null || c === null) return { pct: 0, unknown: true, reason: "Building form is not recorded for both properties.", subjectValue: LABELS.form[subject.form], comparableValue: LABELS.form[comparable.form] };
      const pct = clamp((s / c - 1) * 100 * 0.6, 20);
      return { pct, reason: pct === 0 ? "Same building form." : "Different building form.", subjectValue: `${LABELS.form[subject.form]} · ${subject.typeLabel}`, comparableValue: `${LABELS.form[comparable.form]} · ${comparable.typeLabel}` };
    }
    case "floor": {
      if (!subject.floorAreaSqm || !comparable.floorAreaSqm) return { pct: 0, unknown: true, reason: "Floor area is not recorded for both properties.", subjectValue: sqm(subject.floorAreaSqm), comparableValue: sqm(comparable.floorAreaSqm) };
      const pct = clamp((Math.pow(subject.floorAreaSqm / comparable.floorAreaSqm, 0.6) - 1) * 100, 25);
      return { pct, reason: Math.abs(pct) < 0.5 ? "Similar floor area." : pct > 0 ? "The subject is larger." : "The comparable is larger.", subjectValue: sqm(subject.floorAreaSqm), comparableValue: sqm(comparable.floorAreaSqm) };
    }
    case "plot": {
      if (subject.form === "apartment" || comparable.form === "apartment") return { pct: 0, reason: "Not applied to apartments.", subjectValue: sqm(subject.plotAreaSqm), comparableValue: sqm(comparable.plotAreaSqm) };
      if (!subject.plotAreaSqm || !comparable.plotAreaSqm) return { pct: 0, unknown: true, reason: "Plot size is not recorded for both properties.", subjectValue: sqm(subject.plotAreaSqm), comparableValue: sqm(comparable.plotAreaSqm) };
      const pct = clamp((Math.pow(subject.plotAreaSqm / comparable.plotAreaSqm, 0.3) - 1) * 100, 15);
      return { pct, reason: Math.abs(pct) < 0.5 ? "Similar plot size." : pct > 0 ? "The subject's plot is larger." : "The comparable's plot is larger.", subjectValue: sqm(subject.plotAreaSqm), comparableValue: sqm(comparable.plotAreaSqm) };
    }
    case "bedrooms": return scoreDifference(subject.bedrooms, comparable.bedrooms, 2, 8, "Bedrooms", String(subject.bedrooms), String(comparable.bedrooms));
    case "bathrooms": return scoreDifference(subject.bathrooms, comparable.bathrooms, 1.5, 6, "Bathrooms", subject.bathrooms === null ? "Not recorded" : String(subject.bathrooms), comparable.bathrooms === null ? "Not recorded" : String(comparable.bathrooms));
    case "condition": return scoreDifference(CONDITION_SCORE[subject.condition], CONDITION_SCORE[comparable.condition], 4, 20, "Condition", LABELS.condition[subject.condition], LABELS.condition[comparable.condition]);
    case "specification": {
      const result = scoreDifference(SPEC_SCORE[subject.specification], SPEC_SCORE[comparable.specification], 5, 15, "Specification", LABELS.specification[subject.specification], LABELS.specification[comparable.specification] + (comparable.specificationInferred ? " (inferred)" : ""));
      return result;
    }
    case "road": return scoreDifference(ROAD_SCORE[subject.road], ROAD_SCORE[comparable.road], 4, 8, "Road access", LABELS.road[subject.road], LABELS.road[comparable.road]);
    case "water": return presence(subject.reliableWater, comparable.reliableWater, 3, "A reliable water supply");
    case "power": return presence(subject.powerBackup, comparable.powerBackup, 2, "Power backup");
    case "gated": return presence(subject.gated, comparable.gated, 10, "A gated estate");
    case "bq": return presence(subject.boysQuarters, comparable.boysQuarters, 4, "Boys' quarters");
    case "pool": return presence(subject.pool, comparable.pool, 3, "A swimming pool");
    case "wall": return presence(subject.perimeterWall, comparable.perimeterWall, 3, "A perimeter wall and gate");
    default: return { pct: 0, unknown: true, reason: "Unknown factor.", subjectValue: "—", comparableValue: "—" };
  }
}

function flipped(value: boolean | null) { return value === null ? null : !value; }

/** Analyse one comparable against the subject. Used for every pool item, selected or not. */
export function analyseComparable(subject: StudioProperty, comparable: StudioProperty, valuationDate: string, assumptions: StudioAssumptions, overrides: Record<string, number> = {}): ComparableAnalysis {
  const blockers: string[] = [];
  const flags: string[] = [];
  if (comparable.id === subject.id) blockers.push("The subject cannot be its own evidence.");
  if (!comparable.price || !Number.isFinite(comparable.price) || comparable.price <= 0) blockers.push("No usable price.");
  const months = comparable.priceDate ? monthsBetween(comparable.priceDate, valuationDate) : null;
  if (months !== null && months < -0.5) blockers.push("Dated after the valuation date.");
  if (!comparable.priceDate && comparable.kind === "asking" && valuationDate < new Date(Date.now() - 1000 * 60 * 60 * 24 * 365).toISOString().slice(0, 10)) {
    blockers.push("Listed after the valuation date.");
  }

  const factors: FactorResult[] = FACTORS.map(factor => {
    const suggestion = suggest(factor.id, subject, comparable, valuationDate, assumptions);
    const suggestedPct = round1(suggestion.pct) || 0;
    const override = overrides[factor.id];
    const overridden = typeof override === "number" && Number.isFinite(override) && override !== suggestedPct;
    return { id: factor.id, group: factor.group, label: factor.label, subjectValue: suggestion.subjectValue, comparableValue: suggestion.comparableValue, suggestedPct, pct: overridden ? clamp(override, OVERRIDE_LIMIT) : suggestedPct, overridden, unknown: !!suggestion.unknown && !overridden, reason: suggestion.reason };
  });

  const netPct = round1(factors.reduce((sum, factor) => sum + factor.pct, 0));
  const grossPct = round1(factors.reduce((sum, factor) => sum + Math.abs(factor.pct), 0));
  const groupGross = Object.fromEntries(GROUPS.map(group => [group.id, factors.filter(factor => factor.group === group.id).reduce((sum, factor) => sum + Math.abs(factor.pct) + (factor.unknown ? UNKNOWN_PENALTY : 0), 0)])) as Record<FactorGroup, number>;

  const distance = subject.coords && comparable.coords ? distanceKm(subject.coords, comparable.coords) : null;
  const sameLocality = !!subject.localityId && subject.localityId === comparable.localityId;
  if (distance !== null && distance > 5) groupGross.location += (distance - 5) * 0.5;
  // Weighted geometric mean of group similarities: a severe mismatch in any one group (an apartment
  // against a detached house, a prime enclave against the fringe) pulls the whole score down,
  // instead of costing no more than that group's importance share as an additive score would.
  const totalImportance = GROUPS.reduce((sum, group) => sum + Math.max(0, assumptions.importance[group.id] ?? 0), 0) || 1;
  const similarity = GROUPS.reduce((product, group) => {
    const distance = Math.min(0.95, groupGross[group.id] / GROUP_SCALE[group.id]);
    return product * Math.pow(1 - distance, Math.max(0, assumptions.importance[group.id] ?? 0) / totalImportance);
  }, 1);
  const comparability = Math.max(0, Math.min(100, Math.round(100 * similarity)));

  const basePrice = comparable.price ?? 0;
  const adjustedPrice = Math.round(basePrice * (1 + netPct / 100));
  if (netPct <= -100) blockers.push("Adjustments remove the whole price.");

  if (comparable.kind === "asking") flags.push("Asking price, not a completed sale");
  if (comparable.kind === "reported-sale" && !comparable.verified) flags.push("Reported sale, not independently verified");
  if (Math.abs(netPct) > 15) flags.push(`Net adjustment ${netPct > 0 ? "+" : ""}${netPct}% exceeds 15%`);
  if (grossPct > 25) flags.push(`Gross adjustment ${grossPct}% exceeds 25%`);
  const heavy = factors.filter(factor => Math.abs(factor.pct) > 10);
  if (heavy.length) flags.push(`Large single adjustment: ${heavy.map(factor => factor.label.toLowerCase()).join(", ")}`);
  if (months !== null && months > 24) flags.push(`Evidence is ${Math.round(months)} months old`);
  if (distance !== null && distance > 10) flags.push(`${distance.toFixed(1)} km from the subject`);
  const subjectLocality = getLocality(subject.localityId);
  const comparableLocality = getLocality(comparable.localityId);
  if (subjectLocality && comparableLocality && subjectLocality.tier !== comparableLocality.tier) flags.push("Different neighbourhood class");
  if (!comparableLocality) flags.push("Locality not identified");
  if (comparable.floorAreaSqm && comparable.bedrooms >= 2 && comparable.floorAreaSqm / comparable.bedrooms < 14) flags.push("Floor area looks low for the bedroom count; check the listing");
  const unknownCount = factors.filter(factor => factor.unknown).length;
  if (unknownCount >= 4) flags.push(`${unknownCount} facts not recorded; inspect or verify`);

  return {
    id: comparable.id, usable: blockers.length === 0, blockers, flags, distanceKm: distance, sameLocality, factors,
    basePrice, netPct, grossPct, groupGross, adjustedPrice,
    adjustedPerSqm: subject.floorAreaSqm ? Math.round(adjustedPrice / subject.floorAreaSqm) : null,
    comparability, weight: 0, share: 0, monthsOld: months,
  };
}

/** Full reconciliation of the valuer's basket. */
export function reconcile(subject: StudioProperty, pool: StudioProperty[], valuationDate: string, draft: Pick<StudioDraft, "selectedIds" | "overrides" | "weightMode" | "manualWeights" | "assumptions" | "rounding">): StudioResult {
  const byId = new Map(pool.map(item => [item.id, item]));
  const rows = draft.selectedIds.map(id => byId.get(id)).filter((item): item is StudioProperty => !!item)
    .map(item => analyseComparable(subject, item, valuationDate, draft.assumptions, draft.overrides[item.id]));
  const usable = rows.filter(row => row.usable);
  for (const row of usable) {
    const kind = byId.get(row.id)?.kind;
    row.weight = draft.weightMode === "equal" ? 1
      : draft.weightMode === "manual" ? Math.max(0, draft.manualWeights[row.id] ?? 1)
        : Math.max(0.01, Math.pow(row.comparability / 100, 2) * (kind === "asking" ? 0.8 : 1));
  }
  const totalWeight = usable.reduce((sum, row) => sum + row.weight, 0);
  for (const row of usable) row.share = totalWeight > 0 ? row.weight / totalWeight : 0;

  const prices = usable.map(row => row.adjustedPrice).sort((a, b) => a - b);
  const n = prices.length;
  const indicated = n && totalWeight > 0 ? usable.reduce((sum, row) => sum + row.adjustedPrice * row.share, 0) : null;
  const rounding = draft.rounding > 0 ? draft.rounding : 1000;
  const rounded = indicated === null ? null : Math.round(indicated / rounding) * rounding;
  const mean = n ? prices.reduce((sum, price) => sum + price, 0) / n : 0;
  const dispersionPct = n >= 2 ? Math.sqrt(prices.reduce((sum, price) => sum + (price - mean) ** 2, 0) / (n - 1)) / mean * 100 : null;
  const saleCount = usable.filter(row => byId.get(row.id)?.kind === "reported-sale").length;
  const meanGross = n ? usable.reduce((sum, row) => sum + row.grossPct, 0) / n : 0;
  const confidence = n === 0 ? null
    : n >= 3 && dispersionPct !== null && dispersionPct <= 10 && meanGross <= 25 && saleCount >= 1 ? "high"
      : n >= 3 && dispersionPct !== null && dispersionPct <= SPREAD_LIMIT ? "medium" : "low";
  const band = dispersionPct === null ? 10 : Math.min(20, Math.max(5, dispersionPct));
  const rangeLow = rounded === null ? null : Math.round(rounded * (1 - band / 100) / rounding) * rounding;
  const rangeHigh = rounded === null ? null : Math.round(rounded * (1 + band / 100) / rounding) * rounding;

  const checks: StudioResult["checks"] = [];
  const check = (id: string, ok: boolean, failStatus: "warn" | "fail", label: string, detail: string) => checks.push({ id, status: ok ? "pass" : failStatus, label, detail });
  check("count", n >= 3, "fail", "At least three usable comparables", `${n} usable in the basket.`);
  check("sale", saleCount >= 1, "warn", "At least one reported sale", saleCount ? `${saleCount} reported sale${saleCount === 1 ? "" : "s"} in the basket.` : "Add a reported sale where one is available.");
  check("distance", usable.every(row => row.distanceKm === null || row.distanceKm <= 10), "warn", "All evidence within 10 km", "Prefer evidence from the same area.");
  check("adjustment", usable.every(row => Math.abs(row.netPct) <= 15 && row.grossPct <= 25), "warn", "Adjustments within 15% net / 25% gross", "Explain heavily adjusted comparables in your rationale.");
  check("recency", usable.every(row => row.monthsOld === null || row.monthsOld <= 24), "warn", "Evidence within 24 months", "Prefer recent evidence.");
  check("dispersion", dispersionPct === null || dispersionPct <= SPREAD_LIMIT, "warn", "Adjusted prices agree (spread ≤ 15%)", dispersionPct === null ? "Needs at least two comparables." : `Spread of ${dispersionPct.toFixed(1)}%.`);
  if (rounded !== null) check("bracket", prices.length > 0 && prices[0] <= rounded && prices[n - 1] >= rounded, "warn", "Value is bracketed by the evidence", "Comparables fall both above and below the indicated value.");

  return {
    valuationDate, rows, usableCount: n, saleCount, indicated, rounded,
    median: n ? (n % 2 ? prices[(n - 1) / 2] : (prices[n / 2 - 1] + prices[n / 2]) / 2) : null,
    low: n ? prices[0] : null, high: n ? prices[n - 1] : null,
    dispersionPct, confidence, rangeLow, rangeHigh,
    perSqm: rounded !== null && subject.floorAreaSqm ? Math.round(rounded / subject.floorAreaSqm) : null,
    checks,
  };
}
