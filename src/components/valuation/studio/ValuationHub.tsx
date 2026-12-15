"use client";

/* eslint-disable @next/next/no-img-element -- case covers are local blob: photographs */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ArrowRight, Bath, BedDouble, CalendarDays, ClipboardList, FilePlus2, FileUp, House, Ruler } from "lucide-react";
import { CollectionPanel, CollectionSearch } from "@/components/workbench/CollectionPanel";
import panel from "@/components/workbench/CollectionPanel.module.css";
import { EmptyState } from "@/components/ui/States";
import { formatCedi, formatSqm } from "@/lib/format";
import { TIERS, getLocality } from "@/lib/valuation/studio/localities";
import type { StudioCase } from "@/lib/valuation/studio/types";
import { formatRecordDate } from "../valuation-format";
import { importPhotos, useCasePhotos } from "./photo-store";
import { importStudioCase, useStudioCases, useStudioDraftSummary } from "./studio-store";
import { TierBadge } from "./studio-ui";
import styles from "./Studio.module.css";

const STEPS = [
  ["Describe the home", "Where it is, its rooms, size, tenure, title, facilities and your photographs."],
  ["Compare and shortlist", "Line it up against nearby listings and reported sales, then keep the closest three or more."],
  ["Adjust and explain", "See how each comparable is adjusted to match your home, change what you disagree with, and say why."],
  ["Value and download", "Settle on your figure and download a full report, photographs included."],
] as const;

export function ValuationHub({ listingCount }: { listingCount: number }) {
  const router = useRouter();
  const { cases, hydrated } = useStudioCases();
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  const importRef = useRef<HTMLInputElement>(null);
  const needle = query.trim().toLowerCase();
  const visible = cases.filter(item => `${item.title} ${item.subject.address} ${getLocality(item.subject.localityId)?.name ?? ""} ${item.client} ${item.purpose}`.toLowerCase().includes(needle));

  async function importCopy(file: File | undefined) {
    if (!file) return;
    setNotice("");
    try {
      const copy = JSON.parse(await file.text());
      const id = importStudioCase(copy);
      if (!id) { setNotice("That file isn’t a saved UrbanRise valuation. Choose a .json file saved from the valuation studio."); return; }
      if (Array.isArray(copy.photos)) await importPhotos(id, copy.photos);
      router.push(`/comparables/${id}?stage=analysis`);
    } catch {
      setNotice("We couldn’t open that file. It may be damaged, so try saving a fresh copy and opening it again.");
    } finally {
      if (importRef.current) importRef.current.value = "";
    }
  }

  return (
    <div className={`${panel.workspace} ${styles.hub}`}>
      <CollectionPanel eyebrow="Valuation studio" title={<>Value a <em>property</em></>} count={cases.length} countLabel="valuations" singularLabel="valuation" countSuffix="in this browser" sectionLabel="Your valuations"
        description={`Put a home beside ${listingCount} current listings and reported sales across Greater Accra, weigh every difference, and walk away with an indicative valuation report you can download.`}>
        <div className={panel.controls}>
          <CollectionSearch label="Search your valuations" placeholder="Address, area or client" value={query} onChange={setQuery} />
          <Link className={styles.primaryButton} href="/comparables/new"><FilePlus2 aria-hidden />New valuation</Link>
          <button type="button" className={styles.secondaryButton} onClick={() => importRef.current?.click()}><FileUp aria-hidden />Open a saved valuation</button>
          <input ref={importRef} type="file" accept="application/json,.json" hidden onChange={event => void importCopy(event.target.files?.[0])} aria-label="Choose a saved valuation file" />
        </div>
      </CollectionPanel>

      {notice && <p className={styles.notice} role="status">{notice}</p>}

      <ol className={styles.howItWorks} aria-label="How it works">{STEPS.map(([title, text], index) => <li key={title}><span>{index + 1}</span><div><strong>{title}</strong><p>{text}</p></div></li>)}</ol>

      {hydrated && cases.length === 0
        ? <EmptyState icon={House} title="No valuations yet" body="Start by describing the home you want to value. Everything stays private in this browser until you choose to download or save it." action={{ href: "/comparables/new", label: "New valuation" }} />
        : <div className={panel.grid}>{visible.map(item => <CaseCard key={item.id} valuation={item} />)}</div>}
      {hydrated && cases.length > 0 && visible.length === 0 && <p className={panel.empty}>None of your valuations match “{query}”.</p>}
    </div>
  );
}

function CaseCard({ valuation }: { valuation: StudioCase }) {
  const summary = useStudioDraftSummary(valuation.id);
  const { photos } = useCasePhotos(valuation.id);
  const subject = valuation.subject;
  const locality = getLocality(subject.localityId);
  const cover = photos.find(photo => photo.cover) ?? photos[0];
  return (
    <Link href={`/comparables/${valuation.id}?stage=${summary.count >= 3 ? "analysis" : "comparables"}`} className="surface-card group flex flex-col overflow-hidden text-left">
      <div className="relative aspect-4/3 w-full flex-shrink-0 overflow-hidden bg-surface">
        {cover ? <img src={cover.url} alt={`${cover.category} of ${subject.address}`} className="absolute inset-0 h-full w-full object-cover" />
          : <div className={styles.casePlaceholder}><House aria-hidden /><span>{locality?.name ?? "Greater Accra"}</span></div>}
        <span className="absolute left-3 top-3 inline-flex items-center rounded-full bg-black/60 px-2.5 py-1 font-data text-[10px] font-semibold text-white">{valuation.purpose}</span>
      </div>
      <div className="property-card-body relative flex flex-1 flex-col">
        <div className="property-card-price mb-1 text-primary">{summary.opinion !== null ? formatCedi(summary.opinion) : "Not valued yet"}</div>
        <div className="mb-2 font-data text-data-xs text-on-surface-variant">{summary.opinion !== null ? "Your opinion of market value" : "In progress"}</div>
        <div className="property-card-address mb-3 line-clamp-2 text-on-surface">{subject.address}</div>
        <div className="mb-3 flex items-center gap-3 border-t border-outline-variant/20 pt-3 font-data text-data-xs text-on-surface-variant">
          <span className="flex items-center gap-1"><BedDouble className="size-3.5 text-secondary" aria-hidden /> {subject.bedrooms}</span>
          {subject.bathrooms !== null && <span className="flex items-center gap-1"><Bath className="size-3.5 text-secondary" aria-hidden /> {subject.bathrooms}</span>}
          <span className="flex items-center gap-1"><Ruler className="size-3.5 text-secondary" aria-hidden /> {formatSqm(subject.floorAreaSqm)}</span>
        </div>
        <div className="mb-3 flex flex-wrap items-center gap-2 border-t border-outline-variant/20 pt-2 font-data text-data-xs text-on-surface-variant">
          <TierBadge localityId={subject.localityId} />
          <span>{locality ? `${locality.name} • ${TIERS[locality.tier].label}` : "Greater Accra"}</span>
        </div>
        <div className="mt-auto flex items-center justify-between gap-2 border-t border-outline-variant/20 font-data text-data-xs text-on-surface-variant">
          <span className="flex items-center gap-1"><CalendarDays className="size-3.5" aria-hidden />{formatRecordDate(valuation.valuationDate)}</span>
          <span className="flex items-center gap-1"><ClipboardList className="size-3.5" aria-hidden />{summary.count} shortlisted</span>
          <span className="flex items-center gap-1 font-semibold text-primary">{summary.savedAt ? "Continue" : "Open"}<ArrowRight className="size-3.5" aria-hidden /></span>
        </div>
      </div>
    </Link>
  );
}
