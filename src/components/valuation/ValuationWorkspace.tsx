"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowDownToLine, ArrowLeft, ArrowRight, CheckCheck, ChevronDown, FileText, Info, RotateCcw, Search } from "lucide-react";
import { MobileSheet } from "@/components/ui/MobileSheet";
import type { StageId } from "@/components/workbench/WorkflowTabs";
import { calculateValuation } from "@/lib/valuation/engine";
import type { ValuationCase } from "@/lib/valuation/types";
import { resetValuationDraft, updateValuationDraft, useValuationDraft } from "./valuation-draft";
import { formatMoney, formatRecordDate, recordKind, valuerAgent } from "./valuation-format";
import { ValuationMatrix } from "./ValuationMatrix";
import { ValuationSteps } from "./ValuationSteps";
import styles from "./ValuationWorkspace.module.css";

type DetailPanel = { kind: "case" } | { kind: "property" | "photos"; id: string } | null;

function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export function ValuationWorkspace({ caseData, stage }: { caseData: ValuationCase; stage: StageId }) {
  const draft = useValuationDraft();
  const [query, setQuery] = useState("");
  const [mobileId, setMobileId] = useState(caseData.comparables[0]?.id ?? "");
  const [panel, setPanel] = useState<DetailPanel>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const options = useMemo(() => ({ selectedIds: draft.selectedIds, adjustments: draft.adjustments, weights: draft.weights, roundingIncrement: draft.roundingIncrement, valuationDate: draft.valuationDate }), [draft.selectedIds, draft.adjustments, draft.weights, draft.roundingIncrement, draft.valuationDate]);
  const result = useMemo(() => calculateValuation(caseData, options), [caseData, options]);
  const changed = caseData.comparables.filter(item => draft.selectedIds.includes(item.id) && (
    caseData.adjustmentFactors.some(factor => (draft.adjustments?.[item.id]?.[factor.id] ?? item.adjustments[factor.id]) !== item.adjustments[factor.id]) ||
    (draft.weights?.[item.id] ?? 1) !== 1
  ));
  const missingNotes = changed.some(item => (draft.adjustmentNotes[item.id] ?? "").trim().length < 20);
  const ready = result.canExport && draft.opinion !== null && Number.isFinite(draft.opinion) && draft.opinion > 0 && draft.opinion <= 1e12 && draft.rationale.trim().length >= 80 && draft.acknowledged && !missingNotes;
  const comparing = stage === "comparables" || stage === "shortlist";
  const filtered = caseData.comparables.filter(item => (stage !== "shortlist" || draft.selectedIds.includes(item.id)) && `${item.id} ${item.address} ${item.description}`.toLowerCase().includes(query.trim().toLowerCase()));
  const visibleMobileId = filtered.some(item => item.id === mobileId) ? mobileId : filtered[0]?.id ?? "";
  const evidence = panel && panel.kind !== "case" ? caseData.comparables.find(item => item.id === panel.id) : undefined;
  const photos = panel?.kind === "photos" ? panel.id === "subject" ? caseData.subject.images : evidence?.images ?? [] : [];
  const panelTitle = panel?.kind === "case" ? "Case details" : panel?.kind === "photos" ? panel.id === "subject" ? "Subject photographs" : `${panel.id} photographs` : panel?.kind === "property" ? panel.id === "subject" ? "Subject property details" : `${panel.id} property details` : "Case details";
  const headings: Record<StageId, string> = { comparables: "Compare properties", shortlist: "Your basket", analysis: "Analyse the evidence", rationale: "Explain your valuation", valuation: "Set your valuation", submit: "Review & download" };

  function toggle(id: string) {
    updateValuationDraft({ selectedIds: draft.selectedIds.includes(id) ? draft.selectedIds.filter(value => value !== id) : [...draft.selectedIds, id], acknowledged: false });
  }
  async function exportReport() {
    if (!ready || busy) return;
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch("/api/valuation/report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ caseId: caseData.id, options, rationale: draft.rationale, opinion: draft.opinion, reviewer: draft.reviewer, acknowledged: draft.acknowledged, adjustmentNotes: draft.adjustmentNotes }) });
      if (!response.ok) { const error = await response.json(); throw new Error(error.error ?? "The report could not be generated."); }
      downloadBlob(await response.blob(), `UrbanRise-${caseData.id}-valuation-draft.pdf`);
      setNotice("Your valuation draft has been downloaded, including the calculations, source notes and UrbanRise watermark.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "The PDF could not be downloaded. Please try again."); }
    finally { setBusy(false); }
  }
  function exportSnapshot() {
    downloadBlob(new Blob([JSON.stringify({ schemaVersion: 1, exportedAt: new Date().toISOString(), caseData, draft, result }, null, 2)], { type: "application/json" }), `UrbanRise-${caseData.id}-working-paper.json`);
  }

  return (
    <div className={`${styles.workspace} ${comparing ? styles.comparisonWorkspace : ""}`}>
      <header className={styles.heading}>
        <div><Link className={styles.backLink} href="/comparables"><ArrowLeft aria-hidden />All properties</Link><h1>{headings[stage]}</h1><p>Plot 4475, Block 2 · Gbawe, Accra <span className={styles.headingDate}> / {formatRecordDate(caseData.valuationDate)}</span></p></div>
        <button type="button" className={styles.button} onClick={() => setPanel({ kind: "case" })}><Info aria-hidden />Case details</button>
      </header>

      {notice && <p role="status" className={styles.status}>{notice}</p>}

      {comparing ? <section className={styles.comparisonPanel} aria-label={stage === "shortlist" ? "Basket" : "Comparable evidence"}>
        <div className={styles.toolbar}>
          <label className={styles.search}><Search aria-hidden /><input aria-label="Search comparable evidence" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search comparable properties" /></label>
          <span className={styles.selectionCount} aria-live="polite"><span className={styles.countDot} />{draft.selectedIds.length} in basket</span>
          <button type="button" className={styles.textButton} onClick={() => updateValuationDraft({ selectedIds: caseData.comparables.map(item => item.id), acknowledged: false })}><CheckCheck aria-hidden />Select all</button>
          {filtered.length > 0 && <label className={styles.mobilePicker}><span>Compare with</span><select aria-label="Compare property" value={visibleMobileId} onChange={event => setMobileId(event.target.value)}>{filtered.map(item => <option key={item.id} value={item.id}>{item.id} · {item.address}</option>)}</select><ChevronDown aria-hidden /></label>}
        </div>
        {filtered.length === 0 && <div className={styles.empty}>{query.trim() ? <>No comparable properties match this search. <button type="button" onClick={() => setQuery("")}>Clear search</button></> : <>Your basket is empty. <Link href="/comparables?stage=comparables">Choose comparable properties</Link></>}</div>}
        <ValuationMatrix caseData={caseData} comparables={filtered} selectedIds={draft.selectedIds} mobileId={visibleMobileId} onToggle={toggle} onDetails={id => setPanel({ kind: "property", id })} onPhotos={id => setPanel({ kind: "photos", id })} />
        <footer className={styles.comparisonFooter}>
          <button type="button" className={styles.sourceNote} onClick={() => setPanel({ kind: "case" })}><FileText aria-hidden /><span>Historical evidence · sales unverified</span></button>
          <Link className={styles.primary} href={`/comparables?stage=${stage === "shortlist" ? "analysis" : "shortlist"}`}>{stage === "shortlist" ? "Continue to analysis" : "Review basket"}<ArrowRight aria-hidden /></Link>
        </footer>
      </section> : <ValuationSteps caseData={caseData} stage={stage} result={result} draft={draft} ready={ready} busy={busy} onExport={exportReport} onOpenNotes={() => setPanel({ kind: "case" })} />}

      <MobileSheet open={panel !== null} onClose={() => setPanel(null)} title={panelTitle}>
        <div className={styles.detailContent}>
          {panel?.kind === "case" && <>
            <p className={styles.detailEyebrow}>Historical reference case</p><h3>{caseData.subject.address}</h3>
            <dl className={styles.detailRows}><div><dt>Date valued</dt><dd>{formatRecordDate(caseData.source.opinionDate)}</dd></div><div><dt>Source opinion</dt><dd>{formatMoney(caseData.source.opinionValue)}</dd></div><div><dt>Valuer / agent</dt><dd>{caseData.source.author}</dd></div><div><dt>Source report</dt><dd>{caseData.source.filename}</dd></div></dl>
            <details className={styles.disclosure} open><summary><span>Source notes</span><ChevronDown aria-hidden /></summary><div className={styles.disclosureBody}><p className={styles.detailIntro}>The source contains 3 reported sales. Their transaction documents and photographs were not supplied. The subject’s reported value is a valuation opinion.</p><ul className={styles.issues}>{result.issues.map((issue, index) => <li key={`${issue.code}-${index}`}><p>{issue.message}</p>{issue.sourcePages?.length ? <small>Source pp. {issue.sourcePages.join(", ")}</small> : null}</li>)}</ul></div></details>
            <details className={styles.disclosure}><summary><span>Documents & working copy</span><ChevronDown aria-hidden /></summary><div className={styles.documents}>
              <a href="/api/valuation/report"><FileText aria-hidden /><span>Reference valuation PDF<small>Source data, calculations and photographs</small></span><ArrowDownToLine aria-hidden /></a>
              <a href="/api/valuation/methodology"><FileText aria-hidden /><span>Methodology PDF<small>Literature review and model methodology</small></span><ArrowDownToLine aria-hidden /></a>
              <a href="/api/valuation/assessment"><FileText aria-hidden /><span>Source assessment PDF<small>Extraction checks and report discrepancies</small></span><ArrowDownToLine aria-hidden /></a>
              <button type="button" onClick={exportSnapshot}><ArrowDownToLine aria-hidden />Save working copy (JSON)</button>
              <p className={styles.detailIntro}>Your changes are saved in this browser for this case.</p>
            </div></details>
            <details className={styles.disclosure}><summary><span>Restore this draft</span><ChevronDown aria-hidden /></summary><div className={styles.disclosureBody}><p className={styles.detailIntro}>Return this case to the original source selections and assumptions. Download a working copy first to keep your changes.</p><button type="button" className={styles.button} onClick={() => { resetValuationDraft(); setNotice("This browser draft has been restored to the source assumptions."); setPanel(null); }}><RotateCcw aria-hidden />Restore source draft</button></div></details>
          </>}
          {panel?.kind === "property" && <>
            <p className={styles.detailEyebrow}>{evidence ? `Comparable ${evidence.id}` : "Subject property"}</p><h3>{evidence?.address ?? caseData.subject.address}</h3>
            <dl className={styles.detailRows}>
              <div><dt>Value / sale price</dt><dd>{formatMoney(evidence?.price ?? caseData.source.opinionValue)}</dd></div>
              <div><dt>Date valued / sold</dt><dd>{formatRecordDate(evidence?.transactionDate ?? caseData.source.opinionDate)} · {recordKind(evidence)}</dd></div>
              <div><dt>Bedrooms</dt><dd>{evidence?.bedrooms ?? caseData.subject.bedrooms}</dd></div>
              <div><dt>Floor area</dt><dd>{evidence?.floorAreaSqm ?? caseData.subject.floorAreaSqm} m²</dd></div>
              <div><dt>Plot area</dt><dd>{evidence?.plotAreaSqm ?? caseData.subject.plotAreaSqm} m²</dd></div>
              <div><dt>Unexpired lease</dt><dd>{evidence?.leaseYearsRemaining ?? caseData.subject.leaseYearsRemaining} years, as reported</dd></div>
              <div><dt>Valuer / agent</dt><dd>{valuerAgent(caseData, evidence)}</dd></div>
            </dl>
            <p className={styles.detailIntro}>{evidence?.description ?? `${caseData.subject.storey}, ${caseData.subject.construction}. ${caseData.subject.condition}`}</p>
            <p className={styles.detailIntro}>{evidence ? `Source pp. ${evidence.source.pages.join(", ")}. Agency cited in the report; sale not independently verified. No source photograph or contact number supplied.` : `Digital address: ${caseData.subject.digitalAddress}. Inspection: ${formatRecordDate(caseData.inspectionDate)}. ${caseData.subject.titleVerification}`}</p>
          </>}
          {panel?.kind === "photos" && <div className={styles.gallery}>{photos.map(photo => <figure key={photo.src}><Image src={photo.src} alt={photo.alt} width={737} height={523} quality={90} sizes="(max-width: 767px) 90vw, 460px" /><figcaption>{photo.caption} · source p. {photo.sourcePage}<a href={photo.originalSrc ?? photo.src} target="_blank" rel="noreferrer">View full original photograph<ArrowRight aria-hidden /></a></figcaption></figure>)}</div>}
        </div>
      </MobileSheet>
    </div>
  );
}
