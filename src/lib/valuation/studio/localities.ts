/**
 * Greater Accra neighbourhood reference table for the valuation studio.
 *
 * Coordinates are APPROXIMATE neighbourhood centres ([longitude, latitude]),
 * suitable for distance bands and the evidence map, never for boundary or title
 * work. Tiers and reputation scores are working market classifications that the
 * valuer can override per case; they are not official land-value zones.
 *
 * Why tiers matter: Accra prices are dominated by neighbourhood class. Hedonic
 * studies of Accra and urban Ghana find location to be the strongest determinant
 * of value, with services, road access and gated-estate status layered on top.
 *
 * Sources (checked Dec 2026): district names follow the 2018 split of Ga South
 * into Weija-Gbawe Municipal and of Ledzokuku-Krowor into Ledzokuku (Teshie) and
 * Krowor (Nungua); flood flags follow the Greater Accra REGSEC flood-watch list and
 * Odaw-basin studies (Kaneshie, Adabraka, Alajo, Abelemkpe); the Prime class follows
 * 2025-26 market reviews naming Cantonments, Airport Residential, Labone, Ridge and
 * Roman Ridge as Accra's highest-priced areas. Reputation scores rank areas only
 * within the same class.
 */

export type MarketTier = 1 | 2 | 3 | 4 | 5 | 6;

export interface Locality {
  id: string;
  name: string;
  /** Lower-case fragments that identify this locality inside an advertised address. */
  aliases: string[];
  coords: [number, number];
  tier: MarketTier;
  /** 1–5 standing within its tier: security, prestige, planning, amenity. */
  reputation: 1 | 2 | 3 | 4 | 5;
  /** Known recurrent flooding in parts of the locality. Confirm on inspection. */
  floodExposure: boolean;
  district: string;
}

export const TIERS: Record<MarketTier, { label: string; short: string; index: number; description: string }> = {
  1: { label: "Prime", short: "Prime", index: 100, description: "Cantonments, Airport Residential, Ridge, Roman Ridge, Labone, Trasacco" },
  2: { label: "Upper", short: "Upper", index: 74, description: "East Legon, Dzorwulu, Osu, West Legon" },
  3: { label: "Upper-middle", short: "Upper-middle", index: 57, description: "Adjiringanor, Spintex, Achimota, McCarthy Hill, Abelemkpe" },
  4: { label: "Middle", short: "Middle", index: 44, description: "Adenta, Dansoman, Kwashieman, Adabraka, Gbawe" },
  5: { label: "Emerging", short: "Emerging", index: 34, description: "Oyarifa, Pokuase, East Legon Hills, Amrahia" },
  6: { label: "Peri-urban", short: "Peri-urban", index: 26, description: "Kasoa, Amasaman, Dodowa, Prampram" },
};

/** Business hubs used for accessibility. Accra's demand is bi-polar: the old CBD and Airport City. */
export const BUSINESS_HUBS = [
  { id: "cbd", name: "Accra CBD (Makola)", coords: [-0.2065, 5.5487] as [number, number] },
  { id: "airport-city", name: "Airport City", coords: [-0.1722, 5.6052] as [number, number] },
];

const L = (id: string, name: string, aliases: string[], lng: number, lat: number, tier: MarketTier, reputation: Locality["reputation"], floodExposure: boolean, district: string): Locality =>
  ({ id, name, aliases: [name.toLowerCase(), ...aliases], coords: [lng, lat], tier, reputation, floodExposure, district });

export const LOCALITIES: Locality[] = [
  L("cantonments", "Cantonments", ["cantoment"], -0.1712, 5.5795, 1, 5, false, "La Dade Kotopon"),
  L("airport-residential", "Airport Residential", ["airport residential", "airport res"], -0.1795, 5.6030, 1, 5, false, "Ayawaso West"),
  L("ridge", "Ridge", ["north ridge", "west ridge"], -0.1995, 5.5655, 1, 4, false, "Korle-Klottey"),
  L("roman-ridge", "Roman Ridge", [], -0.1950, 5.5960, 1, 4, false, "Ayawaso West"),
  L("trasacco", "Trasacco Valley", ["trasacco", "trassaco"], -0.1450, 5.6560, 1, 5, false, "Adentan"),
  L("labone", "Labone", ["au village"], -0.1690, 5.5675, 1, 4, false, "La Dade Kotopon"),
  L("east-legon", "East Legon", ["east-legon", "american house", "shiashie", "okponglo"], -0.1600, 5.6350, 2, 4, false, "Ayawaso West"),
  L("dzorwulu", "Dzorwulu", [], -0.2000, 5.6100, 2, 4, false, "Ayawaso West"),
  L("osu", "Osu", ["osu re", "danquah circle"], -0.1820, 5.5560, 2, 3, false, "Korle-Klottey"),
  L("west-legon", "West Legon", [], -0.2010, 5.6550, 2, 3, false, "Ga East"),
  L("abelemkpe", "Abelemkpe", ["abelenkpe"], -0.2120, 5.6100, 3, 4, true, "Ayawaso West"),
  L("adjiringanor", "Adjiringanor", ["adjiriganor", "adjiringano"], -0.1370, 5.6530, 3, 4, false, "La-Nkwantanang-Madina"),
  L("lakeside", "Lakeside Estate", ["lakeside", "ashaley botwe lakeside"], -0.1190, 5.6930, 3, 4, false, "Adentan"),
  L("spintex", "Spintex", ["baatsona", "spintex road"], -0.1180, 5.6300, 3, 3, true, "Ledzokuku"),
  L("achimota", "Achimota", ["tantra hills", "golf hills", "mile 7", "mill 7", "kingsby", "acp"], -0.2270, 5.6200, 3, 3, false, "Okaikwei North"),
  L("tesano", "Tesano", [], -0.2290, 5.6020, 3, 3, false, "Okaikwei North"),
  L("mccarthy-hill", "McCarthy Hill", ["mccarthy"], -0.3090, 5.5640, 3, 4, false, "Weija-Gbawe"),
  L("sakumono", "Sakumono", ["sakumono estate"], -0.0510, 5.6160, 3, 3, true, "Tema West"),
  L("tema", "Tema", ["community 1", "community 6", "community 11", "community 18", "comm."], -0.0170, 5.6680, 3, 3, false, "Tema Metropolitan"),
  L("east-legon-hills", "East Legon Hills", ["legon hills"], -0.1050, 5.6950, 5, 4, false, "Adentan"),
  L("kanda", "Kanda", [], -0.2025, 5.5830, 4, 3, false, "Ayawaso Central"),
  L("asylum-down", "Asylum Down", [], -0.2060, 5.5690, 4, 3, false, "Korle-Klottey"),
  L("adabraka", "Adabraka", [], -0.2100, 5.5600, 4, 3, true, "Korle-Klottey"),
  L("alajo", "Alajo", [], -0.2190, 5.5960, 4, 2, true, "Ayawaso East"),
  L("kokomlemle", "Kokomlemle", [], -0.2120, 5.5750, 4, 2, true, "Ayawaso Central"),
  L("kaneshie", "Kaneshie", [], -0.2380, 5.5650, 4, 2, true, "Okaikwei South"),
  L("dansoman", "Dansoman", [], -0.2650, 5.5470, 4, 3, true, "Ablekuma West"),
  L("kwashieman", "Kwashieman", ["hong kong"], -0.2700, 5.5900, 4, 3, false, "Ablekuma North"),
  L("lapaz", "Lapaz", ["abeka lapaz"], -0.2500, 5.6060, 4, 2, false, "Okaikwei North"),
  L("darkuman", "Darkuman", [], -0.2550, 5.5800, 4, 2, false, "Ablekuma North"),
  L("odorkor", "Odorkor", [], -0.2680, 5.5700, 4, 2, true, "Ablekuma North"),
  L("dome", "Dome", [], -0.2350, 5.6500, 4, 3, false, "Ga East"),
  L("haatso", "Haatso", [], -0.2050, 5.6620, 4, 3, false, "Ga East"),
  L("madina", "Madina", [], -0.1650, 5.6720, 4, 2, false, "La-Nkwantanang-Madina"),
  L("adenta", "Adenta", ["adentan", "adenta ssnit", "adenta flats"], -0.1600, 5.7050, 4, 3, false, "Adentan"),
  L("ashaley-botwe", "Ashaley Botwe", ["ashale botwe"], -0.1450, 5.6830, 4, 3, false, "Adentan"),
  L("la", "La", ["labadi"], -0.1500, 5.5600, 4, 2, true, "La Dade Kotopon"),
  L("teshie", "Teshie", [], -0.1000, 5.5850, 4, 2, true, "Ledzokuku"),
  L("nungua", "Nungua", [], -0.0730, 5.6010, 4, 2, true, "Krowor"),
  L("gbawe", "Gbawe", ["topbase", "top base"], -0.3012, 5.5718, 4, 3, false, "Weija-Gbawe"),
  L("mallam", "Mallam", [], -0.2850, 5.5700, 4, 2, true, "Ablekuma North"),
  L("weija", "Weija", [], -0.3330, 5.5600, 4, 3, true, "Weija-Gbawe"),
  L("kwabenya", "Kwabenya", ["atomic"], -0.2400, 5.6800, 5, 3, false, "Ga East"),
  L("taifa", "Taifa", [], -0.2480, 5.6630, 5, 2, false, "Ga East"),
  L("ofankor", "Ofankor", [], -0.2600, 5.6800, 5, 2, false, "Ga North"),
  L("pokuase", "Pokuase", [], -0.2800, 5.6950, 5, 3, false, "Ga North"),
  L("oyarifa", "Oyarifa", [], -0.1820, 5.7480, 5, 3, false, "Adentan"),
  L("pantang", "Pantang", ["pantang hospital"], -0.1820, 5.7230, 5, 3, false, "La-Nkwantanang-Madina"),
  L("ashiyie", "Ashiyie", ["ashiaye"], -0.1300, 5.7020, 5, 3, false, "Adentan"),
  L("amrahia", "Amrahia", [], -0.1430, 5.7520, 5, 3, false, "Adentan"),
  L("amanfro", "Amanfro", [], -0.1550, 5.7300, 5, 2, false, "Adentan"),
  L("abokobi", "Abokobi", [], -0.2000, 5.7330, 5, 3, false, "Ga East"),
  L("community-25", "Community 25", ["devtraco", "comm 25"], 0.0050, 5.7300, 5, 3, false, "Tema West"),
  L("oyibi", "Oyibi", [], -0.1200, 5.8000, 6, 3, false, "Kpone-Katamanso"),
  L("amasaman", "Amasaman", [], -0.3000, 5.7020, 6, 2, false, "Ga West"),
  L("kasoa", "Kasoa", ["kasoa new market"], -0.4200, 5.5330, 6, 2, true, "Awutu Senya East (Central Region)"),
  L("dodowa", "Dodowa", [], -0.0980, 5.8830, 6, 2, false, "Shai-Osudoku"),
  L("prampram", "Prampram", [], 0.1100, 5.7100, 6, 3, false, "Ningo-Prampram"),
  L("afienya", "Afienya", [], 0.0000, 5.7900, 6, 2, false, "Kpone-Katamanso"),
];

const BY_ID = new Map(LOCALITIES.map(locality => [locality.id, locality]));
const ALIASES = LOCALITIES.flatMap(locality => locality.aliases.map(alias => ({ alias, locality })))
  .sort((a, b) => b.alias.length - a.alias.length);

export function getLocality(id: string | null | undefined): Locality | null {
  return id ? BY_ID.get(id) ?? null : null;
}

/** Resolve an advertised address (and optional district) to the most specific known locality. */
export function matchLocality(address: string, district = ""): Locality | null {
  const clean = (value: string) => ` ${value.toLowerCase().replace(/[-–,/().]/g, " ").replace(/\s+/g, " ").trim()} `;
  const text = clean(address);
  const found: { start: number; end: number; locality: Locality }[] = [];
  for (const { alias, locality } of ALIASES) {
    const needle = clean(alias);
    for (let start = text.indexOf(needle); start !== -1; start = text.indexOf(needle, start + 1)) {
      found.push({ start, end: start + needle.length, locality });
    }
  }
  // Drop matches nested inside a longer one ("east legon" inside "east legon hills"), then prefer
  // the place named last: "Adenta – Oyarifa" or "East Legon – West Trasacco" end with the precise place.
  const specific = found.filter(match => !found.some(other => other !== match && other.start <= match.start && other.end >= match.end && other.end - other.start > match.end - match.start));
  if (specific.length) return specific.reduce((last, match) => match.start > last.start ? match : last).locality;
  // District names are a weak fallback: whole words only, and never short names such as "La" or "Osu"
  // that occur inside longer district names ("La Dade Kotopon", "Shai-Osudoku").
  const districtText = clean(district);
  if (!districtText.trim()) return null;
  return LOCALITIES.find(locality => locality.aliases.some(alias => alias.length >= 5 && districtText.includes(clean(alias)))) ?? null;
}

const RADIANS = Math.PI / 180;
/** Great-circle distance in kilometres between two [lng, lat] points. */
export function distanceKm(a: [number, number], b: [number, number]): number {
  const dLat = (b[1] - a[1]) * RADIANS;
  const dLng = (b[0] - a[0]) * RADIANS;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * RADIANS) * Math.cos(b[1] * RADIANS) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Kilometres to the nearer of the two business hubs, with that hub's name. */
export function hubAccess(coords: [number, number]): { km: number; hub: string } {
  return BUSINESS_HUBS.map(hub => ({ km: distanceKm(coords, hub.coords), hub: hub.name }))
    .reduce((nearest, candidate) => candidate.km < nearest.km ? candidate : nearest);
}

/** Ghana Post GPS digital address, e.g. GA-183-8164 or GS-0234-9143. */
export const DIGITAL_ADDRESS = /^[A-Z]{2}-\d{3,4}-\d{4}$/;
