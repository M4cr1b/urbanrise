"use client";

import { ArrowDownToLine, CircleAlert, CircleCheck, FileJson, Sparkles, Wand2 } from "lucide-react";
import type { StudioCase, StudioDraft, StudioResult } from "@/lib/valuation/studio/types";
import { formatMoney, formatRecordDate } from "../valuation-format";
import { ConfidenceBadge, compactMoney, pctText } from "./studio-ui";
import styles from "./Studio.module.css";

export interface ReportStageProps {
  stage: "rationale" | "valuation" | "submit";
  valuation: StudioCase;
  draft: StudioDraft;
  result: StudioResult;
  requirements: string[];
  busy: boolean;
  update: (patch: Partial<StudioDraft>) => void;
  onDraftRationale: () => string;
  onDateChange: ((date: string) => void) | null;
  onExport: () => void;
  onSnapshot: () => void;
}

const GUIDANCE = [
  "Why these comparables: location, class and recency",
  "The adjustments with the largest effect, and their evidence",
  "How asking prices were treated, and the reported sales that anchor them",
  "Title, lease and Lands Commission searches relied on or outstanding",
  "Site services: road, water, power and any flood exposure",
  "Why your figure sits where it does in the adjusted range",
];

export function ReportStage(props: ReportStageProps) {
  if (props.stage === "rationale") return <RationaleStage {...props} />;
  if (props.stage === "valuation") return <ValueStage {...props} />;
  return <SubmitStage {...props} />;
}

function RationaleStage({ draft, update, onDraftRationale }: ReportStageProps) {
  const length = draft.rationale.trim().length;
  return (
    <div className={styles.reportLayout}>
      <section className={styles.panel}>
        <div className={styles.panelHead}>
          <div><h2>Your reasoning</h2><p className={styles.muted}>Explain the evidence, adjustments and final figure so that an informed reader can follow them.</p></div>
          <button type="button" className={styles.secondaryButton} onClick={() => update({ rationale: onDraftRationale() })}><Wand2 aria-hidden />{length ? "Replace with draft from analysis" : "Draft from analysis"}</button>
        </div>
        <label className={styles.textareaField}>
          <span className="sr-only">Valuation rationale</span>
          <textarea rows={16} maxLength={15000} value={draft.rationale} onChange={event => update({ rationale: event.target.value })} placeholder="Start with a draft from the analysis, then edit it in your own words." aria-label="Valuation rationale" aria-describedby="rationale-count" />
          <small id="rationale-count" data-warn={length < 80 || undefined}>{length.toLocaleString("en-GB")} characters{length < 80 ? ` · ${80 - length} more needed for export` : ""}</small>
        </label>
        <label className={styles.inlineField}><span>Valuer / reviewer name</span><input maxLength={100} value={draft.reviewer} onChange={event => update({ reviewer: event.target.value })} placeholder="Recorded in the report" /></label>
      </section>
      <aside className={`${styles.panel} ${styles.guidance}`}>
        <h3><Sparkles aria-hidden />A strong Ghanaian report covers</h3>
        <ul>{GUIDANCE.map(item => <li key={item}>{item}</li>)}</ul>
        <p className={styles.filterNote}>The draft is generated from your recorded facts and adjustments. Review every sentence before relying on it.</p>
      </aside>
    </div>
  );
}

function ValueStage({ valuation, draft, result, update, onDateChange }: ReportStageProps) {
  const opinion = draft.opinion;
  const difference = opinion !== null && result.rounded ? (opinion - result.rounded) / result.rounded * 100 : null;
  const forcedSale = opinion !== null ? Math.round(opinion * draft.forcedSalePct / 100 / 1000) * 1000 : null;
  return (
    <div className={styles.reportLayout}>
      <section className={`${styles.panel} ${styles.valuePanel}`}>
        <h2>Your opinion of market value</h2>
        <label className={styles.opinionField}>
          <span>Market value (GHS)</span>
          <input type="number" inputMode="decimal" min={1} step={1000} value={opinion ?? ""} placeholder="Enter your figure" aria-label="Opinion of market value (GHS)"
            aria-invalid={opinion !== null && !(opinion > 0) ? true : undefined}
            onChange={event => update({ opinion: event.target.value === "" ? null : Number(event.target.value) })} />
        </label>
        <div className={styles.useRow}>
          <button type="button" className={styles.secondaryButton} disabled={result.rounded === null} onClick={() => update({ opinion: result.rounded })}>Use indicated {compactMoney(result.rounded)}</button>
          {difference !== null && <span className={styles.differenceNote} data-warn={Math.abs(difference) > 10 || undefined}>{Math.abs(difference) < 0.05 ? "Matches the indication" : `${pctText(difference)} from the indication`}{Math.abs(difference) > 10 ? ". Explain this departure in your rationale." : ""}</span>}
        </div>
        <div className={styles.valueFacts}>
          <label className={styles.inlineField}><span>Rounding</span><select value={draft.rounding} onChange={event => update({ rounding: Number(event.target.value) })}>{[100, 1000, 5000, 10000, 50000].map(step => <option key={step} value={step}>GHS {step.toLocaleString("en-GB")}</option>)}</select></label>
          <label className={styles.inlineField}><span>Date of valuation</span><input type="date" value={valuation.valuationDate} max={new Date().toISOString().slice(0, 10)} disabled={!onDateChange} onChange={event => { if (event.target.value && onDateChange) onDateChange(event.target.value); }} /></label>
        </div>
        {!onDateChange && <p className={styles.filterNote}>The reference case keeps its source date of {formatRecordDate(valuation.valuationDate)}. Start a new valuation to value at another date.</p>}
        <div className={styles.forcedSale}>
          <div><strong>Forced sale value</strong><span className={styles.muted}>Ghanaian lenders usually require this alongside market value.</span></div>
          <label className={styles.percentInput}><input type="number" min={30} max={100} step={1} value={draft.forcedSalePct} onChange={event => update({ forcedSalePct: Math.max(30, Math.min(100, Number(event.target.value) || 70)) })} aria-label="Forced sale value percentage" />%</label>
          <strong className={styles.forcedValue}>{formatMoney(forcedSale)}</strong>
        </div>
      </section>
      <aside className={styles.panel}>
        <h3>Indication</h3>
        <dl className={styles.factList}>
          <div><dt>Indicated value</dt><dd>{formatMoney(result.rounded)}</dd></div>
          <div><dt>Likely range</dt><dd>{compactMoney(result.rangeLow)} – {compactMoney(result.rangeHigh)}</dd></div>
          <div><dt>Adjusted evidence</dt><dd>{compactMoney(result.low)} – {compactMoney(result.high)}</dd></div>
          <div><dt>Per m² of floor area</dt><dd>{result.perSqm ? `GHS ${result.perSqm.toLocaleString("en-GB")}` : "—"}</dd></div>
          <div><dt>Confidence</dt><dd><ConfidenceBadge confidence={result.confidence} /></dd></div>
        </dl>
      </aside>
    </div>
  );
}

function SubmitStage({ valuation, draft, result, requirements, busy, update, onExport, onSnapshot }: ReportStageProps) {
  return (
    <div className={styles.reportLayout}>
      <section className={`${styles.panel} ${styles.reviewPanel}`}>
        <span className={styles.eyebrow}>{valuation.purpose}</span>
        <h2>{valuation.subject.address}</h2>
        <div className={styles.reviewValue}><span>Market value at {formatRecordDate(valuation.valuationDate)}</span><strong>{formatMoney(draft.opinion)}</strong><span className={styles.muted}>Forced sale value {formatMoney(draft.opinion !== null ? Math.round(draft.opinion * draft.forcedSalePct / 100 / 1000) * 1000 : null)} ({draft.forcedSalePct}%)</span></div>
        <dl className={styles.factList}>
          <div><dt>Indicated value</dt><dd>{formatMoney(result.rounded)}</dd></div>
          <div><dt>Evidence</dt><dd>{result.usableCount} comparables · {result.saleCount} reported sale{result.saleCount === 1 ? "" : "s"}</dd></div>
          <div><dt>Confidence</dt><dd><ConfidenceBadge confidence={result.confidence} /></dd></div>
          <div><dt>Valuer</dt><dd>{draft.reviewer || "Not recorded"}</dd></div>
        </dl>
        <label className={styles.acknowledge}><input type="checkbox" checked={draft.acknowledged} onChange={event => update({ acknowledged: event.target.checked })} /><span>I have reviewed the evidence, every adjustment and the flags. I understand that asking prices are not sales, that unrecorded facts were not assumed, and that title and services need verification before reliance.</span></label>
        {requirements.length > 0 ? <div className={styles.requirements} role="status"><p><CircleAlert aria-hidden />To finish</p><ul>{requirements.map(item => <li key={item}>{item}</li>)}</ul></div>
          : <p className={styles.readyNote} role="status"><CircleCheck aria-hidden />Ready to export</p>}
        <div className={styles.exportRow}>
          <button type="button" className={styles.primaryButton} disabled={requirements.length > 0 || busy} onClick={onExport}><ArrowDownToLine aria-hidden />{busy ? "Preparing the PDF…" : "Download valuation PDF"}</button>
          <button type="button" className={styles.secondaryButton} onClick={onSnapshot}><FileJson aria-hidden />Save working copy</button>
        </div>
      </section>
      <aside className={styles.panel}>
        <h3>Checks</h3>
        <ul className={styles.checkList}>{result.checks.map(check => <li key={check.id} data-status={check.status}>{check.status === "pass" ? <CircleCheck aria-hidden /> : <CircleAlert aria-hidden />}<span>{check.label}</span></li>)}</ul>
        <p className={styles.filterNote}>The PDF is recalculated on the server from the same evidence and your recorded decisions. It is a draft, not a signed GhIS valuation certificate.</p>
      </aside>
    </div>
  );
}
