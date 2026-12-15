/**
 * One source of truth for how UrbanRise names itself, its modules and its
 * contact details. Navigation, the footer, page metadata and the About page
 * all read from here so a module is never described two different ways.
 */

export const SITE = {
  name: "UrbanRise",
  fullName: "UrbanRise Ghana",
  region: "Greater Accra",
  email: "urbanrisegh@gmail.com",
  /** E.164, for tel: links. */
  phone: "+233204458304",
  phoneDisplay: "020 445 8304",
  /** Shown at the foot of the Legal page. Update whenever terms change. */
  lastUpdated: "December 2026",
} as const;

export const SUPPORT_MAILTO = `mailto:${SITE.email}`;
export const LIST_PROPERTY_MAILTO = `mailto:${SITE.email}?subject=${encodeURIComponent(
  "List a property on UrbanRise",
)}`;

export type ModuleKey = "search" | "valuation" | "market" | "professionals" | "greenHub";

export interface ModuleInfo {
  href: string;
  /** Full name, used in headings, the footer and page titles. */
  name: string;
  /** Compact name for the rail and small screens. */
  shortName: string;
  /** One warm, accurate sentence about what you can actually do there. */
  description: string;
}

export const MODULES: Record<ModuleKey, ModuleInfo> = {
  search: {
    href: "/search",
    name: "Find a home",
    shortName: "Search",
    description:
      "Browse homes advertised across Greater Accra and narrow them by neighbourhood, type, bedrooms, price, tenure and eco rating, with every price shown as the agent's asking price.",
  },
  valuation: {
    href: "/comparables",
    name: "Valuation studio",
    shortName: "Valuation",
    description:
      "Describe a home, line it up against nearby listings and reported sales, weigh the differences and leave with an indicative valuation report you can download.",
  },
  market: {
    href: "/market",
    name: "Neighbourhood prices",
    shortName: "Market",
    description:
      "See what homes typically cost in each Greater Accra neighbourhood: typical asking prices, price ranges and cedi per square metre, drawn from current listings.",
  },
  professionals: {
    href: "/professionals",
    name: "Estate professionals",
    shortName: "Professionals",
    description:
      "Reach the people every property deal needs: surveyors and valuers, agents, lawyers, architects, engineers, quantity surveyors, property managers and mortgage consultants.",
  },
  greenHub: {
    href: "/green-hub",
    name: "Green Building Hub",
    shortName: "Green Hub",
    description:
      "Discover lower-carbon building materials, see how much carbon each one saves and what it costs, and call the Greater Accra suppliers who stock it.",
  },
};
