"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, BedDouble, CalendarDays, ExternalLink, FileSearch, MapPin, RotateCcw, Ruler, Settings2, Trash2 } from "lucide-react";
import { MobileSheet } from "@/components/ui/MobileSheet";
import { getLocality } from "@/lib/valuation/studio/localities";
import { LABELS, analyseComparable, reconcile } from "@/lib/valuation/studio/model";
import { draftRationale, describeLocation } from "@/lib/valuation/studio/narrative";
import { REPORTED_SALES } from "@/lib/valuation/studio/pool";
import { STUDIO_STAGES, type StudioStage } from "@/lib/valuation/studio/stages";
import type { ComparableAnalysis, StudioCase, StudioDraft, StudioProperty } from "@/lib/valuation/studio/types";
import { formatMoney, formatRecordDate } from "../valuation-format";
import { AnalysisStage } from "./AnalysisStage";
import { Amenities, EvidenceBoard } from "./EvidenceBoard";
import { ReportStage } from "./ReportStages";
import { ConfidenceBadge, EvidenceBadge, Pct, TierBadge } from "./studio-ui";
import { deleteStudioCase, resetStudioDraft, saveStudioCase, updateStudioDraft, useStudioCases, useStudioDraft } from "./studio-store";
import styles from "./Studio.module.css";

const TITLES: Record<StudioStage, string> = { comparables: "Choose comparables", shortlist: "Your basket", analysis: "Analyse & adjust", rationale: "Explain your valuation", valuation: "Set your valuation", submit: "Review & export" };

type Panel = { kind: "details" | "photos"; id: string } | { kind: "case" } | null;

export function StudioWorkspace({ caseId, stage, pool }: { caseId: string; stage: StudioStage; pool: StudioProperty[] }) {
  const { cases, hydrated } = useStudioCases();
  const valuation = cases.find(item => item.id === caseId);
  if (!valuation) {
    return <div className={styles.page}><div className={styles.emptyBoard}><FileSearch aria-hidden /><h3>{hydrated ? "Valuation not found" : "Opening valuation…"}</h3>{hydrated && <><p>This case is stored in another browser or has been deleted.</p><Link className={styles.primaryButton} href="/comparables">All valuations</Link></>}</div></div>;
  }
  return <StudioCaseView key={valuation.id} valuation={valuation} stage={stage} pool={pool} />;
}

const SALE_IDS = REPORTED_SALES.map(item => item.id);

function StudioCaseView({ valuation, stage, pool }: { valuation: StudioCase; stage: StudioStage; pool: StudioProperty[] }) {
  const router = useRouter();
  const knownIds = useMemo(() => new Set(pool.map(item => item.id)), [pool]);
  const stored = useStudioDraft(valuation.id, knownIds, "comparability");
  // The reference case opens with the report's three sales in the basket.
  const draft: StudioDraft = useMemo(() => valuation.builtIn && stored.savedAt === null ? { ...stored, selectedIds: SALE_IDS.filter(id => knownIds.has(id)) } : stored, [valuation.builtIn, stored, knownIds]);
  const [panel, setPanel] = useState<Panel>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const subject = valuation.subject;
  const byId = useMemo(() => new Map(pool.map(item => [item.id, item])), [pool]);

  const analyses = useMemo(() => new Map<string, ComparableAnalysis>(pool.map(item => [item.id, analyseComparable(subject, item, valuation.valuationDate, draft.assumptions, draft.overrides[item.id])])), [pool, subject, valuation.valuationDate, draft.assumptions, draft.overrides]);
  const result = useMemo(() => reconcile(subject, pool, valuation.valuationDate, draft), [subject, pool, valuation.valuationDate, draft]);
  const update = (patch: Partial<StudioDraft>) => updateStudioDraft(draft, patch);

  const missingNotes = result.rows.filter(row => row.factors.some(entry => entry.overridden) && (draft.overrideNotes[row.id] ?? "").trim().length < 20);
  const requirements: string[] = [];
  if (result.usableCount < 3) requirements.push("Keep at least three usable comparables in the basket.");
  if (missingNotes.length) requirements.push(`Explain your overrides for ${missingNotes.map(row => byId.get(row.id)?.address ?? row.id).join("; ")} (20+ characters each).`);
  if (!(draft.opinion !== null && draft.opinion > 0 && draft.opinion <= 1e12)) requirements.push("Enter your opinion of market value.");
  if (draft.rationale.trim().length < 80) requirements.push("Write at least 80 characters of rationale.");
  if (!draft.acknowledged) requirements.push("Confirm that you have reviewed the evidence and flags.");

  function toggle(id: string) {
    update({ selectedIds: draft.selectedIds.includes(id) ? draft.selectedIds.filter(value => value !== id) : [...draft.selectedIds, id] });
  }
  async function exportReport() {
    if (requirements.length || busy) return;
    setBusy(true); setNotice("");
    try {
      const response = await fetch("/api/valuation/studio-report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ case: valuation, draft }) });
      if (!response.ok) { const error = await response.json().catch(() => ({})); throw new Error(error.error ?? "The report could not be generated."); }
      download(await response.blob(), `UrbanRise-${valuation.id}-valuation.pdf`);
      setNotice("Your valuation PDF has been downloaded.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "The PDF could not be downloaded. Please try again."); }
    finally { setBusy(false); }
  }
  function snapshot() {
    download(new Blob([JSON.stringify({ schema: "urbanrise.studio.v1", exportedAt: new Date().toISOString(), case: valuation, draft, result }, null, 2)], { type: "application/json" }), `UrbanRise-${valuation.id}-working-paper.json`);
  }

  const index = STUDIO_STAGES.indexOf(stage);
  const href = (target: StudioStage) => `/comparables/${valuation.id}?stage=${target}`;
  const next = STUDIO_STAGES[index + 1];
  const previous = STUDIO_STAGES[index - 1];
  const nav = <nav className={styles.stageNav} aria-label="Valuation steps">
    {previous ? <Link className={styles.secondaryButton} href={href(previous)}><ArrowLeft aria-hidden />{TITLES[previous]}</Link> : <span />}
    {stage === "comparables" && <span className={styles.basketSummary}><strong>{draft.selectedIds.length}</strong> in basket{result.rounded !== null && <> · indicating <strong>{formatMoney(result.rounded)}</strong></>}</span>}
    {next && <Link className={styles.primaryButton} href={href(next)}>{TITLES[next]}<ArrowRight aria-hidden /></Link>}
  </nav>;

  const locality = getLocality(subject.localityId);
  const detail = panel && panel.kind !== "case" ? (panel.id === subject.id ? subject : byId.get(panel.id)) : undefined;
  const detailAnalysis = detail && detail.id !== subject.id ? analyses.get(detail.id) : undefined;

  return (
    <div className={styles.page} data-stage={stage}>
      <header className={styles.caseBar}>
        <div className={styles.caseTitle}>
          <Link className={styles.backLink} href="/comparables"><ArrowLeft aria-hidden />All valuations</Link>
          <h1>{TITLES[stage]}</h1>
          <p className={styles.caseMeta}>
            <span><MapPin aria-hidden />{subject.address}</span>
            {locality && <span><TierBadge localityId={subject.localityId} />{locality.name}</span>}
            <span><BedDouble aria-hidden />{subject.bedrooms} bed</span>
            {subject.floorAreaSqm && <span><Ruler aria-hidden />{subject.floorAreaSqm} m²</span>}
            <span><CalendarDays aria-hidden />{formatRecordDate(valuation.valuationDate)}</span>
          </p>
        </div>
        <div className={styles.liveValue} aria-live="polite">
          <span>Indicated value</span>
          <strong>{formatMoney(result.rounded)}</strong>
          <ConfidenceBadge confidence={result.confidence} />
        </div>
        <button type="button" className={styles.secondaryButton} onClick={() => setPanel({ kind: "case" })}><Settings2 aria-hidden />Case & subject</button>
      </header>

      {notice && <p className={styles.notice} role="status">{notice}</p>}

      {stage === "comparables" || stage === "shortlist"
        ? <EvidenceBoard subject={subject} pool={pool} analyses={analyses} selectedIds={draft.selectedIds} basketOnly={stage === "shortlist"} onToggle={toggle} onDetails={id => setPanel({ kind: "details", id })} onPhotos={id => setPanel({ kind: "photos", id })} footer={nav} />
        : <>
          {stage === "analysis"
            ? <AnalysisStage pool={byId} draft={draft} result={result} update={update} />
            : <ReportStage stage={stage} valuation={valuation} draft={draft} result={result} requirements={requirements} busy={busy} update={update}
              onDraftRationale={() => draftRationale(valuation, pool, result)}
              onDateChange={valuation.builtIn ? null : date => saveStudioCase({ ...valuation, valuationDate: date })}
              onExport={exportReport} onSnapshot={snapshot} />}
          {nav}
        </>}

      <MobileSheet open={panel !== null} onClose={() => setPanel(null)} title={panel?.kind === "case" ? "Case & subject" : panel?.kind === "photos" ? "Photographs" : "Property details"}>
        {panel?.kind === "case" && <div className={styles.sheet}>
          <span className={styles.eyebrow}>{valuation.builtIn ? "Reference case · Gbawe report" : "Your valuation"}</span>
          <h3>{subject.address}</h3>
          <dl className={styles.factList}>
            <div><dt>Purpose</dt><dd>{valuation.purpose}</dd></div>
            {valuation.client && <div><dt>Client</dt><dd>{valuation.client}</dd></div>}
            <div><dt>Date of valuation</dt><dd>{formatRecordDate(valuation.valuationDate)}</dd></div>
            <div><dt>Digital address</dt><dd>{subject.digitalAddress ?? "Not recorded"}</dd></div>
            <div><dt>Location</dt><dd>{describeLocation(subject)}</dd></div>
          </dl>
          <SubjectFacts property={subject} />
          {valuation.builtIn && <Link className={styles.linkRow} href="/comparables?stage=comparables"><FileSearch aria-hidden /><span>Open the source reconstruction<small>The report&apos;s original arithmetic, page references and discrepancies</small></span><ArrowRight aria-hidden /></Link>}
          <div className={styles.sheetActions}>
            <button type="button" className={styles.secondaryButton} onClick={() => { resetStudioDraft(valuation.id); setPanel(null); setNotice("Your basket, adjustments and notes for this case have been reset."); }}><RotateCcw aria-hidden />Reset working draft</button>
            {!valuation.builtIn && <button type="button" className={styles.dangerButton} onClick={() => { if (window.confirm("Delete this valuation and its draft from this browser?")) { deleteStudioCase(valuation.id); router.push("/comparables"); } }}><Trash2 aria-hidden />Delete valuation</button>}
          </div>
        </div>}
        {panel?.kind === "photos" && detail && (detail.photos.length ? <div className={styles.gallery}>{detail.photos.map(photo => <figure key={photo.src}><Image src={photo.src} alt={photo.alt} width={960} height={720} quality={90} sizes="(max-width: 767px) 92vw, 560px" /></figure>)}</div> : <p className={styles.muted}>No photographs were supplied for this property.</p>)}
        {panel?.kind === "details" && detail && <div className={styles.sheet}>
          <EvidenceBadge kind={detail.kind} />
          <h3>{detail.address}</h3>
          <p className={styles.muted}>{describeLocation(detail)}</p>
          {detailAnalysis && <div className={styles.sheetStats}>
            <div><span>{detail.kind === "asking" ? "Asking price" : "Reported price"}</span><strong>{formatMoney(detail.price)}</strong></div>
            <div><span>Adjusted to subject</span><strong>{formatMoney(detailAnalysis.adjustedPrice)}</strong><Pct value={detailAnalysis.netPct} /></div>
          </div>}
          {detailAnalysis && detailAnalysis.flags.length > 0 && <ul className={styles.flagList}>{[...detailAnalysis.blockers, ...detailAnalysis.flags].map(flag => <li key={flag}>{flag}</li>)}</ul>}
          <SubjectFacts property={detail} />
          {detailAnalysis && <details className={styles.method} open><summary>Adjustments to the subject</summary>
            <ul className={styles.adjustList}>{detailAnalysis.factors.filter(entry => entry.pct !== 0).map(entry => <li key={entry.id}><span>{entry.label}<small>{entry.reason}</small></span><Pct value={entry.pct} /></li>)}</ul>
          </details>}
          {detail.note && <p className={styles.muted}>{detail.note}</p>}
          <p className={styles.filterNote}>Source: {detail.source}{detail.agent ? ` · ${detail.agent}` : ""}. {detail.specificationInferred ? "Finish is inferred from advertised fittings. " : ""}Facts marked “Not recorded” were not assumed.</p>
          {detail.href && <a className={styles.linkRow} href={detail.href} target="_blank" rel="noreferrer"><ExternalLink aria-hidden /><span>Open the full listing<small>Photographs, agent and description</small></span><ArrowRight aria-hidden /></a>}
        </div>}
      </MobileSheet>
    </div>
  );
}

function SubjectFacts({ property }: { property: StudioProperty }) {
  return <dl className={styles.factList}>
    <div><dt>Type</dt><dd>{LABELS.form[property.form]} · {property.typeLabel}{property.storeys ? ` · ${property.storeys > 1 ? "multi" : "single"} storey` : ""}</dd></div>
    <div><dt>Bedrooms / bathrooms</dt><dd>{property.bedrooms} / {property.bathrooms ?? "—"}</dd></div>
    <div><dt>Floor / plot area</dt><dd>{property.floorAreaSqm ?? "—"} m² / {property.plotAreaSqm ?? "—"} m²</dd></div>
    <div><dt>Condition / finish</dt><dd>{LABELS.condition[property.condition]} / {LABELS.specification[property.specification]}{property.specificationInferred ? " (inferred)" : ""}</dd></div>
    <div><dt>Tenure</dt><dd>{LABELS.tenure[property.tenure]}{property.leaseYearsRemaining ? ` · ${property.leaseYearsRemaining} years unexpired` : ""}</dd></div>
    <div><dt>Title</dt><dd>{LABELS.title[property.title]}</dd></div>
    <div><dt>Road / furnishing</dt><dd>{LABELS.road[property.road]} / {LABELS.furnishing[property.furnishing]}</dd></div>
    <div><dt>Services</dt><dd><Amenities property={property} /></dd></div>
  </dl>;
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url; anchor.download = name; anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
