import type { Professional } from "@/lib/types";
import type { ProfessionalFilters } from "./contract";

/**
 * User-supplied directory records travel with their reviewed portrait in both
 * sample and live modes. Missing particulars remain unknown, and supplied
 * membership status never sets the platform's independent-verification flag.
 */
export const suppliedProfessionals: Professional[] = [
  {
    id: "PRO-KENNEDY-ZINALE",
    name: "Surv Kennedy Zinale",
    firm: null,
    discipline: "Estate Surveyor & Valuer",
    licenceNo: "",
    region: null,
    verified: false,
    yearsExperience: 5,
    bio: "Lecturer at UMaT",
    specialisms: [],
    phone: "+233201393480",
    phoneDisplay: "020 139 3480",
    email: "kennedyzinale@gmail.com",
    photoUrl: "/professionals/kennedy-zinale.webp",
    membership: {
      status: "In good Standing (GhIS)",
      provenance: "supplied-document",
    },
  },
];

/** Shared directory matching keeps supplied records aligned with client filters. */
export function matchesProfessionalFilters(professional: Professional, filters: ProfessionalFilters = {}): boolean {
  if (filters.discipline && filters.discipline !== "All" && professional.discipline !== filters.discipline) return false;
  if (filters.region && filters.region !== "All" && professional.region !== filters.region) return false;
  if (filters.verifiedOnly && !professional.verified) return false;
  const query = filters.query?.trim().toLowerCase();
  if (query) {
    const membership = professional.membership;
    const searchable = [professional.name, professional.firm, professional.discipline, professional.bio,
      professional.licenceNo, professional.phone, professional.phoneDisplay,
      professional.phoneDisplay?.replace(/\s/g, ""), professional.email,
      ...professional.specialisms, membership?.status].filter(value => value != null).join(" ").toLowerCase();
    if (!searchable.includes(query)) return false;
  }
  return true;
}

/**
 * A supplied profile takes precedence over a matching older database copy, so
 * incomplete or differently keyed rows cannot duplicate it or invent credentials.
 * Other directory records retain their original data and order.
 */
export function mergeSuppliedProfessionals(existing: readonly Professional[], filters: ProfessionalFilters = {}): Professional[] {
  const suppliedIds = new Set(suppliedProfessionals.map(professional => professional.id));
  const suppliedEmails = new Set(suppliedProfessionals.map(professional => professional.email.trim().toLowerCase()).filter(Boolean));
  const remaining = existing.filter(professional => !suppliedIds.has(professional.id) &&
    !suppliedEmails.has(professional.email.trim().toLowerCase()));
  return [...suppliedProfessionals, ...remaining].filter(professional => matchesProfessionalFilters(professional, filters));
}
