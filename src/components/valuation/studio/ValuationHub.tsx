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
  ["Describe the subject", "Location, accommodation, tenure, services and photographs."],
  ["Choose comparables", "Compare sales and current listings side by side."],
  ["Review adjustments", "Check each difference and set your figure."],
  ["Download the report", "A complete valuation report with photographs."],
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
      if (!id) { setNotice("This file is not an UrbanRise valuation working copy."); return; }
      if (Array.isArray(copy.photos)) await importPhotos(id, copy.photos);
      router.push(`/comparables/${id}?stage=analysis`);
    } catch {
      setNotice("The working copy could not be read.");
    } finally {
      if (importRef.current) importRef.current.value = "";
    }
  }

  return (
    <div className={`${panel.workspace} ${styles.hub}`}>
      <CollectionPanel eyebrow="THE VALUATION STUDIO" title={<>Value a <em>property</em></>} count={cases.length} countLabel="valuations"
        description={`Compare a subject with reported sales and ${listingCount} current listings across Greater Accra, review the adjustments and download a complete valuation report.`}>
        <div className={panel.controls}>
          <CollectionSearch label="Search your valuations" placeholder="Address, area or client" value={query} onChange={setQuery} />
          <Link className={styles.primaryButton} href="/comparables/new"><FilePlus2 aria-hidden />New valuation</Link>
          <button type="button" className={styles.secondaryButton} onClick={() => importRef.current?.click()}><FileUp aria-hidden />Open a saved copy</button>
          <input ref={importRef} type="file" accept="application/json,.json" hidden onChange={event => void importCopy(event.target.files?.[0])} aria-label="Open a saved valuation working copy" />
        </div>
      </CollectionPanel>

      {notice && <p className={styles.notice} role="status">{notice}</p>}

      <ol className={styles.howItWorks} aria-label="How it works">{STEPS.map(([title, text], index) => <li key={title}><span>{index + 1}</span><div><strong>{title}</strong><p>{text}</p></div></li>)}</ol>

      {hydrated && cases.length === 0
        ? <EmptyState icon={House} title="No valuations yet" body="Start with the subject property. Your valuations are saved in this browser." action={{ href: "/comparables/new", label: "New valuation" }} />
        : <div className={panel.grid}>{visible.map(item => <CaseCard key={item.id} valuation={item} />)}</div>}
      {hydrated && cases.length > 0 && visible.length === 0 && <p className={panel.empty}>No valuations match “{query}”.</p>}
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
        <div className="property-card-price mb-1 text-primary">{summary.opinion !== null ? formatCedi(summary.opinion) : "Not yet valued"}</div>
        <div className="mb-2 font-data text-data-xs text-on-surface-variant">{summary.opinion !== null ? "Market value" : "Valuation in progress"}</div>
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
          <span className="flex items-center gap-1"><ClipboardList className="size-3.5" aria-hidden />{summary.count} in basket</span>
          <span className="flex items-center gap-1 font-semibold text-primary">{summary.savedAt ? "Continue" : "Open"}<ArrowRight className="size-3.5" aria-hidden /></span>
        </div>
      </div>
    </Link>
  );
}
