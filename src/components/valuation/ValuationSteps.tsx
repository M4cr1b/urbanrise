"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowDownToLine, ChevronDown, RotateCcw, FileText } from "lucide-react";
import type { StageId } from "@/components/workbench/WorkflowTabs";
import type { ValuationCase, ValuationResult } from "@/lib/valuation/types";
import type { ValuationDraft } from "./valuation-draft";
import { updateValuationDraft } from "./valuation-draft";
import { formatMoney, formatRecordDate } from "./valuation-format";
import styles from "./ValuationSteps.module.css";

export interface ValuationStepsProps {
  caseData: ValuationCase;
  stage: StageId;
  result: ValuationResult;
  draft: ValuationDraft;
  ready: boolean;
  busy: boolean;
  onExport: () => Promise<void>;
  onOpenNotes: () => void;
}

const isFiniteNumber = (value: number | null | undefined): value is number => typeof value === "number" && Number.isFinite(value);
const isAdjustment = (value: number) => isFiniteNumber(value) && value >= -100 && value <= 100;
const isWeight = (value: number) => isFiniteNumber(value) && value > 0 && value <= 1_000_000;
const numericValue = (value: number) => Number.isFinite(value) ? value : "";
const numericInput = (value: string) => value.trim() === "" ? Number.NaN : Number(value);

export function ValuationSteps({ caseData, stage, result, draft, ready, busy, onExport, onOpenNotes }: ValuationStepsProps) {
  if (stage === "comparables" || stage === "shortlist") return null;

  const selected = caseData.comparables.filter(item => draft.selectedIds.includes(item.id));
  const adjustmentValue = (id: string, factor: string, fallback: number) => draft.adjustments?.[id]?.[factor] ?? fallback;
  const changed = selected.filter(item => caseData.adjustmentFactors.some(factor => adjustmentValue(item.id, factor.id, item.adjustments[factor.id]) !== item.adjustments[factor.id]) || (draft.weights?.[item.id] ?? 1) !== 1);
  const missingNotes = changed.filter(item => (draft.adjustmentNotes[item.id] ?? "").trim().length < 20);
  const invalidAdjustments = selected.some(item => caseData.adjustmentFactors.some(factor => !isAdjustment(adjustmentValue(item.id, factor.id, item.adjustments[factor.id]))));
  const invalidWeights = selected.some(item => !isWeight(draft.weights?.[item.id] ?? 1));
  const validOpinion = isFiniteNumber(draft.opinion) && draft.opinion > 0 && draft.opinion <= 1e12;
  const effectiveDate = draft.valuationDate ?? caseData.valuationDate;
  const dateChanged = effectiveDate !== caseData.valuationDate;
  const dateText = effectiveDate ? formatRecordDate(effectiveDate) : "Not set";
  const extraFactors = caseData.adjustmentFactors.filter(factor => factor.id !== "time" && factor.id !== "bedrooms");
  const requirements: string[] = [];
  if (result.evidenceCount < 3) requirements.push("Keep at least 3 usable reported sales in your basket.");
  if (invalidAdjustments) requirements.push("Correct the highlighted adjustment percentages.");
  if (invalidWeights) requirements.push("Enter positive weights no greater than 1,000,000.");
  if (dateChanged) requirements.push("Restore the source date or reassess the evidence.");
  if (!result.canExport && result.evidenceCount >= 3 && !invalidAdjustments && !invalidWeights && !dateChanged) requirements.push("Resolve the calculation inputs before exporting.");
  if (!validOpinion) requirements.push("Enter a positive valuation, up to GHS 1 trillion.");
  if (draft.rationale.trim().length < 80) requirements.push("Write at least 80 characters of rationale.");
  if (missingNotes.length) requirements.push(`Explain your changes to ${missingNotes.map(item => item.id).join(", ")} in at least 20 characters each.`);
  if (!draft.acknowledged) requirements.push("Review and acknowledge the source notes.");

  function setAdjustment(id: string, factor: string, value: string) {
    updateValuationDraft({ adjustments: { ...draft.adjustments, [id]: { ...draft.adjustments?.[id], [factor]: numericInput(value) } }, acknowledged: false });
  }
  function restoreDate() { updateValuationDraft({ valuationDate: caseData.valuationDate, acknowledged: false }); }
  const nextStep = stage === "analysis" ? { href: "rationale", label: "Continue to rationale" }
    : stage === "rationale" ? { href: "valuation", label: "Continue to valuation" }
      : stage === "valuation" ? { href: "submit", label: "Review and export" } : null;
  const previousStep = stage === "analysis" ? { href: "shortlist", label: "Back to basket" }
    : stage === "rationale" ? { href: "analysis", label: "Back to analysis" }
      : stage === "valuation" ? { href: "rationale", label: "Back to rationale" }
        : { href: "valuation", label: "Back to valuation" };

  return (
    <div className={styles.steps}>
      {stage === "analysis" && <>
        <section className={styles.panel}>
          <div className={styles.summary}>
            <div className={styles.indication}><span>Calculated indication</span><strong>{formatMoney(result.roundedValue)}</strong><p>{result.evidenceCount} reported sales · {formatRecordDate(caseData.valuationDate)}</p></div>
            <button type="button" className={styles.quietButton} onClick={onOpenNotes}><FileText aria-hidden />Source notes</button>
          </div>
          <div className={styles.sectionHeading}><h2>Compare the adjustments</h2><button type="button" className={styles.textButton} onClick={() => updateValuationDraft({ adjustments: {}, weights: {}, adjustmentNotes: {}, acknowledged: false })}><RotateCcw aria-hidden />Restore source assumptions</button></div>
          {!result.canExport && <p className={styles.alert} role="status">{dateChanged ? "The date has changed. Reassess the evidence or restore the source date." : result.evidenceCount < 3 ? "At least 3 usable comparable sales are required." : "Review the highlighted inputs and source notes before relying on the calculation."}</p>}
          <div className={styles.tableScroll} role="region" aria-label="Adjustment table" tabIndex={0}>
            <table className={styles.table}>
              <caption className={styles.srOnly}>Whole-price adjustments to the selected reported sales</caption>
              <thead><tr><th scope="col">Comparable</th><th scope="col">Recorded price</th><th scope="col">Time %</th><th scope="col">Bedrooms %</th><th scope="col">Adjusted price</th></tr></thead>
              <tbody>{selected.map(item => {
                const row = result.rows.find(value => value.id === item.id);
                return <tr key={item.id}><th scope="row"><span className={styles.rowId}>{item.id}</span><span className={styles.rowAddress}>{item.address}</span></th><td className={styles.amount}>{formatMoney(item.price)}</td>
                  {([{ id: "time", label: "Date of sale" }, { id: "bedrooms", label: "Bedrooms" }] as const).map(factor => <td key={factor.id}><PercentageInput id={`${item.id}-${factor.id}`} label={`${item.id} ${factor.label} adjustment percent`} value={adjustmentValue(item.id, factor.id, item.adjustments[factor.id])} onChange={value => setAdjustment(item.id, factor.id, value)} /></td>)}
                  <td className={styles.amount}><strong>{row ? formatMoney(row.adjustedPrice) : "—"}</strong></td></tr>;
              })}</tbody>
            </table>
          </div>
          {selected.length === 0 && <p className={styles.empty}>Add reported sales to your basket to begin.</p>}

          <details className={styles.disclosure}>
            <summary><span>More adjustments</span><ChevronDown aria-hidden /></summary>
            <div className={styles.disclosureBody}>
              <div className={styles.tableScroll} role="region" aria-label="Additional adjustments and weights" tabIndex={0}>
                <table className={`${styles.table} ${styles.extraTable}`}><caption className={styles.srOnly}>Additional whole-price percentage adjustments and manual reconciliation weights</caption><thead><tr><th scope="col">Comparable</th>{extraFactors.map(factor => <th key={factor.id} scope="col">{factor.label} %</th>)}<th scope="col">Weight</th></tr></thead><tbody>{selected.map(item => <tr key={item.id}><th scope="row">{item.id}</th>{extraFactors.map(factor => <td key={factor.id}><PercentageInput id={`${item.id}-${factor.id}`} label={`${item.id} ${factor.label} adjustment percent`} value={adjustmentValue(item.id, factor.id, item.adjustments[factor.id])} onChange={value => setAdjustment(item.id, factor.id, value)} /></td>)}<td><WeightInput id={item.id} value={draft.weights?.[item.id] ?? 1} onChange={value => updateValuationDraft({ weights: { ...draft.weights, [item.id]: numericInput(value) }, acknowledged: false })} /></td></tr>)}</tbody></table>
              </div>
              <p className={styles.helper}>Equal weights reproduce the source. Explain any departure below.</p>
            </div>
          </details>
          {changed.map(item => <label className={styles.field} key={item.id}><span>{item.id} · Justification for your changed adjustments or weight</span><textarea rows={3} maxLength={3000} value={draft.adjustmentNotes[item.id] ?? ""} onChange={event => updateValuationDraft({ adjustmentNotes: { ...draft.adjustmentNotes, [item.id]: event.target.value }, acknowledged: false })} placeholder="Explain the evidence for this change." aria-label={`${item.id} · Justification for your changed adjustments or weight`} aria-describedby={`${item.id}-note-help`} /><small id={`${item.id}-note-help`}>{(draft.adjustmentNotes[item.id] ?? "").trim().length < 20 ? "At least 20 characters are needed to export this change." : "Explanation recorded in your draft."}</small></label>)}

          <details className={styles.disclosure}><summary><span>Reconciliation details</span><ChevronDown aria-hidden /></summary><div className={styles.disclosureBody}><dl className={styles.detailRows}><div><dt>Before rounding</dt><dd>{formatMoney(result.unroundedValue)}</dd></div><div><dt>Rounding increment</dt><dd>{formatMoney(result.roundingIncrement)}</dd></div><div><dt>Adjusted evidence range</dt><dd>{formatMoney(result.minAdjusted)} – {formatMoney(result.maxAdjusted)}</dd></div></dl></div></details>
          <details className={styles.disclosure}><summary><span>How this is calculated</span><ChevronDown aria-hidden /></summary><div className={styles.disclosureBody}><p className={styles.helper}>Each reported sale price is multiplied by one plus the sum of its percentage adjustments. The adjusted whole prices are reconciled using the chosen weights, then rounded. Floor-area rates do not drive this calculation. The source dates and adjustments remain historical.</p></div></details>
        </section>
        <details className={`${styles.panel} ${styles.costDisclosure}`}><summary><span>Cost cross-check</span><strong>{formatMoney(result.costTotal, 2)}</strong><ChevronDown aria-hidden /></summary><div className={styles.disclosureBody}><p className={styles.helper}>Historical replacement costs less depreciation, with land added separately.</p><div className={styles.tableScroll} role="region" aria-label="Cost cross-check table" tabIndex={0}><table className={`${styles.table} ${styles.costTable}`}><caption className={styles.srOnly}>Source cost cross-check, kept separate from the sales indication</caption><thead><tr><th scope="col">Item</th><th scope="col">Quantity</th><th scope="col">Rate</th><th scope="col">Depreciation</th><th scope="col">DRC</th></tr></thead><tbody>{result.costRows.map(item => <tr key={item.id}><th scope="row">{item.description}</th><td>{item.quantity} {item.unit}</td><td className={styles.amount}>{formatMoney(item.rate, 2)}</td><td>{item.depreciationPct}%</td><td className={styles.amount}>{formatMoney(item.depreciatedCost, 2)}</td></tr>)}<tr><th scope="row" colSpan={4}>Depreciated improvements</th><td className={styles.amount}>{formatMoney(result.improvementsTotal, 2)}</td></tr><tr><th scope="row" colSpan={4}>Land</th><td className={styles.amount}>{formatMoney(caseData.costApproach.landValue, 2)}</td></tr><tr><th scope="row" colSpan={4}>Total</th><td className={styles.amount}><strong>{formatMoney(result.costTotal, 2)}</strong></td></tr></tbody></table></div>{result.costGapPct !== null && <p className={styles.helper}>{Math.abs(result.costGapPct).toFixed(2)}% {result.costGapPct < 0 ? "above" : "below"} the unrounded sales indication. The two approaches are not averaged.</p>}</div></details>
      </>}

      {stage === "rationale" && <section className={`${styles.panel} ${styles.editorPanel}`}>
        <div className={styles.sectionHeading}><div><h2>Your reasoning</h2><p className={styles.helper}>Record why the evidence, adjustments and final figure are appropriate.</p></div></div>
        <label className={styles.field}><span>Valuation rationale</span><textarea rows={10} maxLength={15000} value={draft.rationale} onChange={event => updateValuationDraft({ rationale: event.target.value, acknowledged: false })} aria-label="Valuation rationale" aria-describedby="rationale-help" /><small id="rationale-help">{draft.rationale.trim().length} characters · Minimum 80 for export</small></label>
        <label className={`${styles.field} ${styles.narrowField}`}><span>Valuer / agent name (optional)</span><input maxLength={100} value={draft.reviewer} onChange={event => updateValuationDraft({ reviewer: event.target.value, acknowledged: false })} placeholder="Name to record in your draft" /></label>
      </section>}

      {stage === "valuation" && <section className={`${styles.panel} ${styles.valuePanel}`}>
        <div className={styles.sectionHeading}><h2>Your valuation</h2><button type="button" className={styles.quietButton} onClick={onOpenNotes}>Source notes</button></div>
        <label className={styles.field}><span>Your valuation (GHS)</span><input className={styles.opinionInput} type="number" inputMode="decimal" min="0.01" max="1000000000000" step="any" aria-label="Opinion of value (GHS)" aria-invalid={draft.opinion !== null && !validOpinion} aria-describedby={draft.opinion !== null && !validOpinion ? "opinion-error" : undefined} value={draft.opinion === null ? "" : numericValue(draft.opinion)} onChange={event => updateValuationDraft({ opinion: event.target.value === "" ? null : numericInput(event.target.value), acknowledged: false })} placeholder="Enter your considered value" />{draft.opinion !== null && !validOpinion && <small id="opinion-error" className={styles.error}>Enter a positive, finite amount up to GHS 1 trillion.</small>}</label>
        <button className={styles.useButton} type="button" disabled={result.roundedValue === null} onClick={() => updateValuationDraft({ opinion: result.roundedValue, acknowledged: false })}>Use calculated {formatMoney(result.roundedValue)}</button>
        <label className={`${styles.field} ${styles.narrowField}`}><span>Date valued</span><input type="date" aria-label="Date valued" value={effectiveDate} onChange={event => updateValuationDraft({ valuationDate: event.target.value, acknowledged: false })} aria-invalid={dateChanged} aria-describedby={dateChanged ? "date-error" : undefined} /></label>
        {dateChanged && <div className={styles.dateAlert}><p id="date-error">A different date needs reassessed market evidence.</p><button type="button" className={styles.textButton} onClick={restoreDate}>Restore {formatRecordDate(caseData.valuationDate)}</button></div>}
        <dl className={styles.valueSummary}><div><dt>Calculated indication</dt><dd>{formatMoney(result.roundedValue)}</dd></div><div><dt>Cost cross-check</dt><dd>{formatMoney(result.costTotal, 2)}</dd></div><div><dt>Usable evidence</dt><dd>{result.evidenceCount} reported sales</dd></div></dl>
        {!result.canExport && !dateChanged && <p className={styles.alert}>{result.evidenceCount < 3 ? "At least 3 usable sales are required. Review your basket and analysis." : "Review the calculation inputs before recording the result."}</p>}
        <details className={styles.disclosure}><summary><span>Rounding options</span><ChevronDown aria-hidden /></summary><div className={styles.disclosureBody}><label className={`${styles.field} ${styles.narrowField}`}><span>Final rounding increment (GHS)</span><select value={draft.roundingIncrement} onChange={event => updateValuationDraft({ roundingIncrement: Number(event.target.value), acknowledged: false })}><option value={100}>100</option><option value={1000}>1,000 · source report</option><option value={10000}>10,000</option></select></label></div></details>
      </section>}

      {stage === "submit" && <section className={`${styles.panel} ${styles.reviewPanel}`}>
        <div className={styles.sectionHeading}><div><h2>Review your valuation</h2><p className={styles.helper}>A historical draft with the calculations and source notes included.</p></div></div>
        <div className={styles.reviewValue}><span>Your valuation</span><strong>{formatMoney(draft.opinion)}</strong></div>
        <dl className={styles.reviewRows}><div><dt>Date valued</dt><dd>{dateText}</dd></div><div><dt>Evidence in basket</dt><dd>{draft.selectedIds.length} comparables</dd></div><div><dt>Calculated indication</dt><dd>{formatMoney(result.roundedValue)}</dd></div></dl>
        <button type="button" className={styles.notesButton} onClick={onOpenNotes}><FileText aria-hidden />Review source notes<ArrowRight aria-hidden /></button>
        <label className={styles.acknowledgement}><input type="checkbox" checked={draft.acknowledged} onChange={event => updateValuationDraft({ acknowledged: event.target.checked })} /><span>I have reviewed the source notes and assumptions, including the unresolved discrepancies.</span></label>
        {requirements.length > 0 && <div className={styles.requirements} role="status"><p>To finish</p><ul>{requirements.map(requirement => <li key={requirement}>{requirement}</li>)}</ul></div>}
        <button type="button" className={`${styles.primaryButton} ${styles.downloadButton}`} disabled={!ready || busy || requirements.length > 0} onClick={() => { if (ready && requirements.length === 0) void onExport(); }}><ArrowDownToLine aria-hidden />{busy ? "Preparing the PDF…" : "Download valuation PDF"}</button>
      </section>}

      <nav className={styles.navigation} aria-label="Valuation step navigation"><Link href={`/comparables?stage=${previousStep.href}`} className={styles.previous}><ArrowLeft aria-hidden />{previousStep.label}</Link>{nextStep && <Link href={`/comparables?stage=${nextStep.href}`} className={styles.primaryButton}>{nextStep.label}<ArrowRight aria-hidden /></Link>}</nav>
    </div>
  );
}

function PercentageInput({ id, label, value, onChange }: { id: string; label: string; value: number; onChange: (value: string) => void }) {
  const invalid = !isAdjustment(value);
  return <div className={styles.numberField}><input type="number" inputMode="decimal" min={-100} max={100} step="0.1" aria-label={label} value={numericValue(value)} onChange={event => onChange(event.target.value)} aria-invalid={invalid} aria-describedby={invalid ? `${id}-error` : undefined} />{invalid && <small id={`${id}-error`} className={styles.error}>Enter −100 to 100.</small>}</div>;
}

function WeightInput({ id, value, onChange }: { id: string; value: number; onChange: (value: string) => void }) {
  const invalid = !isWeight(value);
  return <div className={styles.numberField}><input type="number" inputMode="decimal" min="0.01" max="1000000" step="0.1" aria-label={`${id} reconciliation weight`} value={numericValue(value)} onChange={event => onChange(event.target.value)} aria-invalid={invalid} aria-describedby={invalid ? `${id}-weight-error` : undefined} />{invalid && <small id={`${id}-weight-error`} className={styles.error}>Enter 0–1,000,000, above zero.</small>}</div>;
}
