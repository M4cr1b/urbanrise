"use client";

import Image from "next/image";

import { useMemo, useState } from "react";
import { FileBadge, Mail, Phone, ShieldCheck } from "lucide-react";
import type { Discipline, Professional } from "@/lib/types";
import { matchesProfessionalFilters } from "@/lib/data/supplied-professionals";
import { CollectionPanel, CollectionSearch, CollectionReset } from "./CollectionPanel";
import styles from "./CollectionPanel.module.css";

/**
 * The directory of estate professionals.
 *
 * The proposal's point is that a residential transaction needs a whole chain of
 * professionals who currently sit on separate platforms — so the filter is by
 * discipline first, and registration status is surfaced on every card rather
 * than buried in a profile.
 */

const DISCIPLINES: (Discipline | "All")[] = [
  "All",
  "Estate Surveyor & Valuer",
  "Estate Agent",
  "Property Lawyer",
  "Architect",
  "Structural Engineer",
  "Quantity Surveyor",
  "Property Manager",
  "Mortgage Consultant",
];

export function ProfessionalsWorkspace({
  professionals,
}: {
  professionals: Professional[];
}) {
  const [discipline, setDiscipline] = useState<Discipline | "All">("All");
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [q, setQ] = useState("");
  const [brokenPhotos, setBrokenPhotos] = useState<Set<string>>(new Set());

  const results = useMemo(
    () =>
      professionals.filter((p) => matchesProfessionalFilters(p, { discipline, verifiedOnly, query: q })),
    [professionals, discipline, verifiedOnly, q],
  );

  return (
    <div className={styles.workspace}>
      <CollectionPanel eyebrow="Estate professionals" title={<>The people behind a <em>good deal</em></>} description={<>Surveyors and valuers, estate agents, property lawyers, architects, structural engineers, quantity surveyors, property managers and mortgage consultants. Call or email them directly.</>} count={results.length} countLabel="professionals" singularLabel="professional" countSuffix="ready to help" sectionLabel="Estate professionals">
        <div className={styles.controls}>
          <CollectionSearch label="Search professionals" placeholder="Name, firm or specialism…" value={q} onChange={setQ} />
          <label className={styles.verified}>
            <input type="checkbox" checked={verifiedOnly} onChange={event => setVerifiedOnly(event.target.checked)} />
            <ShieldCheck className="size-4" aria-hidden />Registered only
          </label>
          <CollectionReset onClick={() => { setQ(""); setDiscipline("All"); setVerifiedOnly(false); }} />
        </div>
        <label className={styles.mobileSelect}>Discipline
          <select aria-label="Professional discipline" value={discipline} onChange={event => setDiscipline(event.target.value as Discipline | "All")}>
            {DISCIPLINES.map(option => <option key={option} value={option}>{option === "All" ? "All disciplines" : option}</option>)}
          </select>
        </label>
        <div className="hidden md:block"><FilterRow label="Discipline" options={DISCIPLINES} value={discipline} onChange={value => setDiscipline(value as Discipline | "All")} /></div>
      </CollectionPanel>

      {results.length === 0 ? (
        <p className={styles.empty}>
          No professionals match these filters. Try another discipline, or press Reset to see everyone.
        </p>
      ) : (
        <ul className={"grid " + styles.grid}>
          {results.map((p) => (
            <li
              key={p.id}
              className={styles.itemCard + " " + styles.professionalCard}
            >
              {/* Photograph first: engaging a valuer or lawyer is a personal
                  decision, and a wall of names tells you nothing about who you
                  would be dealing with. */}
              <div className={styles.professionalTop}>
                <div className={styles.portrait}>
                  {p.photoUrl && !brokenPhotos.has(p.id) ? (
                    <Image
                      src={p.photoUrl}
                      alt={`${p.name}, ${p.discipline}`}
                      fill
                      quality={90}
                      sizes="96px"
                      className="object-cover"
                      style={p.membership?.provenance === "supplied-document" ? { objectPosition: "center 25%" } : undefined}
                      onError={() =>
                        setBrokenPhotos((prev) => new Set(prev).add(p.id))
                      }
                    />
                  ) : (
                    // Monogram for members who have not uploaded a photograph.
                    // Brand-toned rather than grey, so it reads as a designed
                    // state and not a broken image.
                    <span className="flex size-full items-center justify-center bg-primary-container font-headline text-headline-md text-on-primary-container">
                      {p.name
                        .split(" ")
                        .filter(Boolean)
                        .map((w) => w[0])
                        .slice(0, 2)
                        .join("")}
                    </span>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex min-w-0 flex-col items-start">
                    <div className="min-w-0">
                      <h2 className="wrap-anywhere font-headline text-xl font-semibold text-primary sm:text-headline-md">
                        {p.name}
                      </h2>
                      {p.firm && <p className="wrap-anywhere font-data text-data-sm text-on-surface-variant">
                        {p.firm}
                      </p>}
                    </div>
                    {p.verified && (
                      <span
                        className={"registration-badge " + styles.registration}
                        title="Registration with the professional body is stated in the record supplied to us. Please confirm it with the body before you engage them."
                      >
                        <ShieldCheck className="size-3.5" aria-hidden />
                        Registered
                      </span>
                    )}
                    {p.membership?.provenance === "supplied-document" && (
                      <span className={styles.registration} title="Membership status as shown in the record supplied to us. Please confirm it with the professional body.">
                        <FileBadge className="size-3.5 shrink-0" aria-hidden />
                        {p.membership.status}
                        <span className="sr-only">. Status as supplied. Please confirm with the professional body.</span>
                      </span>
                    )}
                  </div>

                  <p className="mt-2 font-data text-data-sm font-medium text-on-surface">
                    {p.discipline}
                  </p>
                  {(p.yearsExperience !== null || p.licenceNo) && <p className="wrap-anywhere font-data text-data-sm text-on-surface-variant">
                    {[p.yearsExperience !== null ? `${p.yearsExperience} ${p.membership ? "years of experience" : "years"}` : "", p.licenceNo].filter(Boolean).join(" · ")}
                  </p>}
                </div>
              </div>

              <div className={styles.professionalBody}>

              {p.bio && <p className="mb-4 text-on-surface-variant">{p.bio}</p>}

              {p.specialisms.length > 0 && <ul className={styles.specialisms}>
                {p.specialisms.map((s) => (
                  <li
                    key={s}
                  >
                    {s}
                  </li>
                ))}
              </ul>}

              <div className={styles.contactLinks}>
                <a
                  href={`tel:${p.phone.replace(/\s/g, "")}`}
                  className="flex items-center gap-1.5 text-primary hover:underline"
                >
                  <Phone className="size-3.5" aria-hidden />
                  {p.phoneDisplay ?? p.phone}
                </a>
                {p.email && <a
                  href={`mailto:${p.email}`}
                  aria-label={`Email ${p.name} at ${p.email}`}
                  className="flex items-center gap-1.5 text-primary hover:underline"
                >
                  <Mail className="size-3.5" aria-hidden />
                  Email
                </a>}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function FilterRow({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly string[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className={styles.filterRow}>
      <span className={styles.filterLabel}>
        {label}
      </span>
      <div className="flex flex-wrap gap-1.5">
        {options.map((opt) => (
          <button
            key={opt}
            type="button"
            onClick={() => onChange(opt)}
            aria-pressed={value === opt}
            className={styles.chip}
          >
            {opt}
          </button>
        ))}
      </div>
    </div>
  );
}
