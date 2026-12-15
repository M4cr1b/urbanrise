"use client";

/* eslint-disable @next/next/no-img-element -- subject photographs are local blob: URLs */
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, BedDouble, CalendarDays, ExternalLink, FileSearch, Images, MapPin, Pencil, RotateCcw, Ruler, Settings2, Trash2 } from "lucide-react";
import { MobileSheet } from "@/components/ui/MobileSheet";
import { getLocality } from "@/lib/valuation/studio/localities";
import { LABELS, analyseComparable, reconcile } from "@/lib/valuation/studio/model";
import { draftRationale, describeLocation } from "@/lib/valuation/studio/narrative";
import { STUDIO_STAGES, STAGE_HEADINGS, STAGE_TITLES, type StudioStage } from "@/lib/valuation/studio/stages";
import type { ComparableAnalysis, StudioCase, StudioDraft, StudioPhoto, StudioProperty } from "@/lib/valuation/studio/types";
import { formatRecordDate } from "../valuation-format";
import { AnalysisStage } from "./AnalysisStage";
import { Amenities, EvidenceBoard } from "./EvidenceBoard";
import { NewValuationForm } from "./NewValuationForm";
import { PhotoCompare } from "./PhotoCompare";
import { ReportStage } from "./ReportStages";
import { deleteCasePhotos, reportPhotos, useCasePhotos, workingCopyPhotos } from "./photo-store";
import { ConfidenceBadge, EvidenceBadge, Pct, TierBadge, money } from "./studio-ui";
import { deleteStudioCase, resetStudioDraft, saveStudioCase, updateStudioDraft, useStudioCases, useStudioDraft } from "./studio-store";
import styles from "./Studio.module.css";

type Panel = { kind: "details" | "photos" | "compare"; id: string } | { kind: "case" | "edit" } | null;

export function StudioWorkspace({ caseId, stage, pool }: { caseId: string; stage: StudioStage; pool: StudioProperty[] }) {
  const { cases, hydrated } = useStudioCases();
  const valuation = cases.find(item => item.id === caseId);
  if (!valuation) {
    return <div className={styles.page}><div className={styles.emptyBoard}><FileSearch aria-hidden /><h3>{hydrated ? "We can’t find this valuation" : "Opening your valuation…"}</h3>{hydrated && <><p>Valuations live in the browser they were made in. If you saved a copy, open it from All valuations.</p><Link className={styles.primaryButton} href="/comparables">All valuations</Link></>}</div></div>;
  }
  return <StudioCaseView key={valuation.id} valuation={valuation} stage={stage} pool={pool} />;
}

function StudioCaseView({ valuation, stage, pool }: { valuation: StudioCase; stage: StudioStage; pool: StudioProperty[] }) {
  const router = useRouter();
  const knownIds = useMemo(() => new Set(pool.map(item => item.id)), [pool]);
  const draft = useStudioDraft(valuation.id, knownIds, "comparability");
  const { photos } = useCasePhotos(valuation.id);
  const [panel, setPanel] = useState<Panel>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const byId = useMemo(() => new Map(pool.map(item => [item.id, item])), [pool]);
  const subjectPhotos: StudioPhoto[] = useMemo(() => [...photos].sort((a, b) => Number(b.cover) - Number(a.cover))
    .map(photo => ({ src: photo.url, alt: `${photo.category} of ${valuation.subject.address}`, category: photo.category, caption: photo.caption })), [photos, valuation.subject.address]);
  // Photographs are display-only; the model never reads them, so analysis is keyed on the stored subject.
  const subject = valuation.subject;
  const displaySubject = useMemo(() => ({ ...subject, photos: subjectPhotos }), [subject, subjectPhotos]);

  const analyses = useMemo(() => new Map<string, ComparableAnalysis>(pool.map(item => [item.id, analyseComparable(subject, item, valuation.valuationDate, draft.assumptions, draft.overrides[item.id])])), [pool, subject, valuation.valuationDate, draft.assumptions, draft.overrides]);
  const result = useMemo(() => reconcile(subject, pool, valuation.valuationDate, draft), [subject, pool, valuation.valuationDate, draft]);
  const update = (patch: Partial<StudioDraft>) => updateStudioDraft(draft, patch);

  const missingNotes = result.rows.filter(row => row.factors.some(entry => entry.overridden) && (draft.overrideNotes[row.id] ?? "").trim().length < 20);
  const requirements: string[] = [];
  if (result.usableCount < 3) requirements.push("Shortlist at least three comparables with a usable price.");
  if (missingNotes.length) requirements.push(`Add a short note (a sentence will do) on why you changed the adjustments for ${missingNotes.map(row => byId.get(row.id)?.address ?? row.id).join("; ")}.`);
  if (!(draft.opinion !== null && draft.opinion > 0 && draft.opinion <= 1e12)) requirements.push("Enter your opinion of market value.");
  if (draft.rationale.trim().length < 80) requirements.push("Write a few sentences explaining your reasoning.");
  if (!draft.acknowledged) requirements.push("Tick the box to confirm you have reviewed the valuation.");

  function toggle(id: string) {
    update({ selectedIds: draft.selectedIds.includes(id) ? draft.selectedIds.filter(value => value !== id) : [...draft.selectedIds, id] });
  }
  async function exportReport() {
    if (requirements.length || busy) return;
    setBusy(true); setNotice("");
    try {
      const attached = await reportPhotos(valuation.id);
      const response = await fetch("/api/valuation/studio-report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ case: valuation, draft, photos: attached }) });
      if (!response.ok) { const error = await response.json().catch(() => ({})); throw new Error(error.error ?? "We couldn’t prepare the report. Please check the details and try again."); }
      download(await response.blob(), `UrbanRise-valuation-${valuation.id}.pdf`);
      setNotice("Your valuation report is downloaded. Nicely done!");
    } catch (error) { setNotice(error instanceof Error ? error.message : "The report didn’t download. Please try again."); }
    finally { setBusy(false); }
  }
  async function snapshot() {
    const copy = { schema: "urbanrise.studio.v1", exportedAt: new Date().toISOString(), case: valuation, draft, photos: await workingCopyPhotos(valuation.id) };
    download(new Blob([JSON.stringify(copy)], { type: "application/json" }), `UrbanRise-valuation-${valuation.id}.json`);
    setNotice("A copy is saved to this device. Open it from All valuations, on this or any other device.");
  }

  const index = STUDIO_STAGES.indexOf(stage);
  const href = (target: StudioStage) => `/comparables/${valuation.id}?stage=${target}`;
  const next = STUDIO_STAGES[index + 1];
  const previous = STUDIO_STAGES[index - 1];
  const nav = <nav className={styles.stageNav} aria-label="Valuation steps">
    {previous ? <Link className={styles.secondaryButton} href={href(previous)}><ArrowLeft aria-hidden />{STAGE_TITLES[previous]}</Link> : <span />}
    {stage === "comparables" && <span className={styles.basketSummary}><strong>{draft.selectedIds.length}</strong> shortlisted{result.rounded !== null && <> · suggesting <strong>{money(result.rounded)}</strong></>}</span>}
    {next && <Link className={styles.primaryButton} href={href(next)}>{STAGE_TITLES[next]}<ArrowRight aria-hidden /></Link>}
  </nav>;

  const locality = getLocality(subject.localityId);
  const detail = panel && "id" in panel ? (panel.id === subject.id ? displaySubject : byId.get(panel.id)) : undefined;
  const detailAnalysis = detail && detail.id !== subject.id ? analyses.get(detail.id) : undefined;
  const panelTitle = !panel ? "" : panel.kind === "case" ? "The home & brief" : panel.kind === "edit" ? "Edit the home" : panel.kind === "photos" ? "Photographs" : panel.kind === "compare" ? "Compare photographs" : "Property details";

  return (
    <div className={styles.page} data-stage={stage}>
      <header className={styles.caseBar}>
        <div className={styles.caseTitle}>
          <Link className={styles.backLink} href="/comparables"><ArrowLeft aria-hidden />All valuations</Link>
          <h1>{STAGE_HEADINGS[stage]}</h1>
          <p className={styles.caseMeta}>
            <span><MapPin aria-hidden />{subject.address}</span>
            {locality && <span><TierBadge localityId={subject.localityId} />{locality.name}</span>}
            <span><BedDouble aria-hidden />{subject.bedrooms} bed</span>
            {subject.floorAreaSqm && <span><Ruler aria-hidden />{subject.floorAreaSqm} sqm</span>}
            <span><CalendarDays aria-hidden />{formatRecordDate(valuation.valuationDate)}</span>
          </p>
        </div>
        <div className={styles.liveValue} aria-live="polite">
          <span>Suggested value</span>
          <strong>{money(result.rounded)}</strong>
          <ConfidenceBadge confidence={result.confidence} />
        </div>
        <button type="button" className={styles.secondaryButton} onClick={() => setPanel({ kind: "case" })}><Settings2 aria-hidden />The home & brief</button>
      </header>

      {notice && <p className={styles.notice} role="status">{notice}</p>}

      {stage === "comparables" || stage === "shortlist"
        ? <EvidenceBoard subject={displaySubject} pool={pool} analyses={analyses} selectedIds={draft.selectedIds} basketOnly={stage === "shortlist"} onToggle={toggle} onDetails={id => setPanel(id === subject.id ? { kind: "case" } : { kind: "details", id })} onPhotos={id => setPanel({ kind: "photos", id })} footer={nav} />
        : <>
          {stage === "analysis"
            ? <AnalysisStage pool={byId} subjectPhotos={subjectPhotos} onComparePhotos={id => setPanel({ kind: "compare", id })} draft={draft} result={result} update={update} />
            : <ReportStage stage={stage} valuation={valuation} draft={draft} result={result} requirements={requirements} busy={busy} update={update} photoCount={photos.length}
              onDraftRationale={() => draftRationale(valuation, pool, result)}
              onDateChange={date => saveStudioCase({ ...valuation, valuationDate: date })}
              onExport={exportReport} onSnapshot={() => void snapshot()} />}
          {nav}
        </>}

      <MobileSheet open={panel !== null} onClose={() => setPanel(null)} title={panelTitle}>
        {panel?.kind === "case" && <div className={styles.sheet}>
          {subjectPhotos[0] && <img className={styles.sheetCover} src={subjectPhotos[0].src} alt={subjectPhotos[0].alt} />}
          <h3>{subject.address}</h3>
          <dl className={styles.factList}>
            <div><dt>Purpose</dt><dd>{valuation.purpose}</dd></div>
            {valuation.client && <div><dt>Client</dt><dd>{valuation.client}</dd></div>}
            <div><dt>Date of valuation</dt><dd>{formatRecordDate(valuation.valuationDate)}</dd></div>
            <div><dt>Digital address</dt><dd>{subject.digitalAddress ?? "Not recorded"}</dd></div>
            <div><dt>Location</dt><dd>{describeLocation(subject)}</dd></div>
          </dl>
          <SubjectFacts property={subject} />
          <div className={styles.sheetActions}>
            <button type="button" className={styles.primaryButton} onClick={() => setPanel({ kind: "edit" })}><Pencil aria-hidden />Edit the home & photographs</button>
            <button type="button" className={styles.secondaryButton} onClick={() => { resetStudioDraft(valuation.id); setPanel(null); setNotice("Fresh start! Your shortlist, adjustments and notes have been cleared."); }}><RotateCcw aria-hidden />Start the analysis again</button>
            <button type="button" className={styles.dangerButton} onClick={() => { if (window.confirm("Delete this valuation? Unless you have saved a copy, it cannot be recovered.")) { void deleteCasePhotos(valuation.id); deleteStudioCase(valuation.id); router.push("/comparables"); } }}><Trash2 aria-hidden />Delete valuation</button>
          </div>
        </div>}
        {panel?.kind === "edit" && <NewValuationForm existing={valuation} onSaved={() => { setPanel(null); setNotice("Your changes to the home are saved."); }} />}
        {panel?.kind === "photos" && detail && (detail.photos.length ? <div className={styles.gallery}>{detail.photos.map(photo => <figure key={photo.src}>
          {photo.src.startsWith("blob:") ? <img src={photo.src} alt={photo.alt} /> : <Image src={photo.src} alt={photo.alt} width={960} height={720} quality={90} sizes="(max-width: 767px) 92vw, 560px" />}
          {(photo.category || photo.caption) && <figcaption>{[photo.category, photo.caption].filter(Boolean).join(" · ")}</figcaption>}
        </figure>)}</div> : <p className={styles.muted}>No photographs were supplied for this property.</p>)}
        {panel?.kind === "compare" && detail && <PhotoCompare subject={subjectPhotos} subjectLabel={subject.address} comparable={detail.photos} comparableLabel={detail.address} />}
        {panel?.kind === "details" && detail && <div className={styles.sheet}>
          <EvidenceBadge kind={detail.kind} />
          <h3>{detail.address}</h3>
          <p className={styles.muted}>{describeLocation(detail)}</p>
          {detailAnalysis && <div className={styles.sheetStats}>
            <div><span>{detail.kind === "asking" ? "Asking price" : "Reported price"}</span><strong>{money(detail.price)}</strong></div>
            <div><span>Adjusted to match your home</span><strong>{money(detailAnalysis.adjustedPrice)}</strong><Pct value={detailAnalysis.netPct} /></div>
          </div>}
          {detailAnalysis && (detailAnalysis.blockers.length > 0 || detailAnalysis.flags.length > 0) && <ul className={styles.flagList}>{[...detailAnalysis.blockers, ...detailAnalysis.flags].map(flag => <li key={flag}>{flag}</li>)}</ul>}
          <div className={styles.sheetActions}>
            <button type="button" className={styles.secondaryButton} onClick={() => setPanel({ kind: "compare", id: detail.id })}><Images aria-hidden />Compare photographs</button>
            {detail.href && <a className={styles.secondaryButton} href={detail.href} target="_blank" rel="noreferrer"><ExternalLink aria-hidden />View listing</a>}
          </div>
          <SubjectFacts property={detail} />
          {detailAnalysis && <details className={styles.method} open><summary>How it was adjusted to match your home</summary>
            <ul className={styles.adjustList}>{detailAnalysis.factors.filter(entry => entry.pct !== 0).map(entry => <li key={entry.id}><span>{entry.label}<small>{entry.reason}</small></span><Pct value={entry.pct} /></li>)}</ul>
          </details>}
          {detail.note && <p className={styles.muted}>{detail.note}</p>}
        </div>}
      </MobileSheet>
    </div>
  );
}

/** Same labels as the property listing pages. */
function SubjectFacts({ property }: { property: StudioProperty }) {
  return <dl className={styles.factList}>
    <div><dt>Property type</dt><dd>{property.typeLabel}</dd></div>
    <div><dt>Style</dt><dd>{LABELS.form[property.form]}</dd></div>
    {property.storeys && <div><dt>Storey</dt><dd>{property.storeys > 1 ? "Multi Storey" : "Single Storey"}</dd></div>}
    <div><dt>Bedrooms</dt><dd>{property.bedrooms}</dd></div>
    <div><dt>Bathrooms</dt><dd>{property.bathrooms ?? "Not recorded"}</dd></div>
    <div><dt>Size</dt><dd>{property.floorAreaSqm ? `${property.floorAreaSqm.toLocaleString("en-GH")} sqm` : "Not recorded"}</dd></div>
    <div><dt>Plot size</dt><dd>{property.plotAreaSqm ? `${property.plotAreaSqm.toLocaleString("en-GH")} sqm` : "Not recorded"}</dd></div>
    <div><dt>Condition</dt><dd>{LABELS.condition[property.condition]}</dd></div>
    <div><dt>Finish</dt><dd>{LABELS.specification[property.specification]}{property.specificationInferred ? " (from advertised fittings)" : ""}</dd></div>
    <div><dt>Furnishing</dt><dd>{LABELS.furnishing[property.furnishing]}</dd></div>
    <div><dt>Tenure</dt><dd>{LABELS.tenure[property.tenure]}</dd></div>
    <div><dt>Remaining lease term</dt><dd>{property.tenure === "freehold" ? "Not applicable" : property.leaseYearsRemaining ? `${property.leaseYearsRemaining} years` : "Not recorded"}</dd></div>
    <div><dt>Title documents</dt><dd>{LABELS.title[property.title]}</dd></div>
    <div><dt>Road access</dt><dd>{LABELS.road[property.road]}</dd></div>
    <div><dt>Facilities & amenities</dt><dd><Amenities property={property} /></dd></div>
  </dl>;
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url; anchor.download = name; anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
