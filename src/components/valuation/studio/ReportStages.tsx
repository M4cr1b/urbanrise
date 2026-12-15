"use client";

import { ArrowDownToLine, CircleAlert, CircleCheck, FileJson, Sparkles, Wand2 } from "lucide-react";
import type { StudioCase, StudioDraft, StudioResult } from "@/lib/valuation/studio/types";
import { formatRecordDate } from "../valuation-format";
import { ConfidenceBadge, compactMoney, pctText, money } from "./studio-ui";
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
  photoCount: number;
}

const GUIDANCE = [
  "Why you chose these comparables: their location, neighbourhood and how recent they are",
  "The adjustments that moved the figure most, and what supports them",
  "How you treated asking prices, and which reported sales anchor your view",
  "What you know about title and lease, and any Lands Commission search still to do",
  "Road access, water, power and whether the site floods",
  "Why your figure sits where it does within the adjusted range",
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
          <div><h2>Your reasoning</h2><p className={styles.muted}>Tell the story behind the number: the comparables you trusted, the adjustments that mattered, and why you landed where you did.</p></div>
          <button type="button" className={styles.secondaryButton} onClick={() => update({ rationale: onDraftRationale() })}><Wand2 aria-hidden />{length ? "Replace with a fresh draft from my analysis" : "Draft from my analysis"}</button>
        </div>
        <label className={styles.textareaField}>
          <span className="sr-only">Valuation rationale</span>
          <textarea rows={16} maxLength={15000} value={draft.rationale} onChange={event => update({ rationale: event.target.value })} placeholder="Start from a draft built on your analysis, then make it your own." aria-label="Valuation rationale" aria-describedby="rationale-count" />
          <small id="rationale-count" data-warn={length < 80 || undefined}>{length.toLocaleString("en-GB")} characters{length < 80 ? ` · a few more sentences needed, ${80 - length} characters to go` : " · looking good"}</small>
        </label>
        <label className={styles.inlineField}><span>Valuer / reviewer name</span><input maxLength={100} value={draft.reviewer} onChange={event => update({ reviewer: event.target.value })} placeholder="Shown on the report (optional)" /></label>
      </section>
      <aside className={`${styles.panel} ${styles.guidance}`}>
        <h3><Sparkles aria-hidden />Worth covering</h3>
        <ul>{GUIDANCE.map(item => <li key={item}>{item}</li>)}</ul>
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
          <span>Market value (₵)</span>
          <input type="number" inputMode="decimal" min={1} step={1000} value={opinion ?? ""} placeholder="Your figure in cedis" aria-label="Opinion of market value (₵)"
            aria-invalid={opinion !== null && !(opinion > 0) ? true : undefined}
            onChange={event => update({ opinion: event.target.value === "" ? null : Number(event.target.value) })} />
        </label>
        <div className={styles.useRow}>
          <button type="button" className={styles.secondaryButton} disabled={result.rounded === null} onClick={() => update({ opinion: result.rounded })}>Use suggested {compactMoney(result.rounded)}</button>
          {difference !== null && <span className={styles.differenceNote} data-warn={Math.abs(difference) > 10 || undefined}>{Math.abs(difference) < 0.05 ? "Matches the suggested value" : `${pctText(difference)} from the suggested value`}{Math.abs(difference) > 10 ? ". It’s worth explaining in your reasoning." : ""}</span>}
        </div>
        <div className={styles.valueFacts}>
          <label className={styles.inlineField}><span>Rounding</span><select value={draft.rounding} onChange={event => update({ rounding: Number(event.target.value) })}>{[100, 1000, 5000, 10000, 50000].map(step => <option key={step} value={step}>Nearest ₵{step.toLocaleString("en-GH")}</option>)}</select></label>
          <label className={styles.inlineField}><span>Date of valuation</span><input type="date" value={valuation.valuationDate} max={new Date().toISOString().slice(0, 10)} disabled={!onDateChange} onChange={event => { if (event.target.value && onDateChange) onDateChange(event.target.value); }} /></label>
        </div>
        <div className={styles.forcedSale}>
          <div><strong>Forced sale value</strong><span className={styles.muted}>What it might fetch if it had to sell quickly, as a share of market value</span></div>
          <label className={styles.percentInput}><input type="number" min={30} max={100} step={1} value={draft.forcedSalePct} onChange={event => update({ forcedSalePct: Math.max(30, Math.min(100, Number(event.target.value) || 70)) })} aria-label="Forced sale value percentage" />%</label>
          <strong className={styles.forcedValue}>{money(forcedSale)}</strong>
        </div>
      </section>
      <aside className={styles.panel}>
        <h3>What the evidence suggests</h3>
        <dl className={styles.factList}>
          <div><dt>Suggested value</dt><dd>{money(result.rounded)}</dd></div>
          <div><dt>Likely range</dt><dd>{compactMoney(result.rangeLow)} – {compactMoney(result.rangeHigh)}</dd></div>
          <div><dt>Adjusted comparables</dt><dd>{compactMoney(result.low)} – {compactMoney(result.high)}</dd></div>
          <div><dt>Value per sqm</dt><dd>{result.perSqm ? `₵${result.perSqm.toLocaleString("en-GH")}/sqm` : "—"}</dd></div>
          <div><dt>Confidence</dt><dd><ConfidenceBadge confidence={result.confidence} /></dd></div>
        </dl>
      </aside>
    </div>
  );
}

function SubmitStage({ valuation, draft, result, requirements, busy, update, onExport, onSnapshot, photoCount }: ReportStageProps) {
  return (
    <div className={styles.reportLayout}>
      <section className={`${styles.panel} ${styles.reviewPanel}`}>
        <span className={styles.eyebrow}>{valuation.purpose}</span>
        <h2>{valuation.subject.address}</h2>
        <div className={styles.reviewValue}><span>Market value at {formatRecordDate(valuation.valuationDate)}</span><strong>{money(draft.opinion)}</strong><span className={styles.muted}>Forced sale value {money(draft.opinion !== null ? Math.round(draft.opinion * draft.forcedSalePct / 100 / 1000) * 1000 : null)} ({draft.forcedSalePct}%)</span></div>
        <dl className={styles.factList}>
          <div><dt>Suggested value</dt><dd>{money(result.rounded)}</dd></div>
          <div><dt>Evidence</dt><dd>{result.usableCount} comparables · {result.saleCount} reported sale{result.saleCount === 1 ? "" : "s"}</dd></div>
          <div><dt>Confidence</dt><dd><ConfidenceBadge confidence={result.confidence} /></dd></div>
          <div><dt>Photographs</dt><dd>{photoCount ? `${photoCount} included` : "None added"}</dd></div>
          <div><dt>Prepared by</dt><dd>{draft.reviewer || "Not given"}</dd></div>
        </dl>
        <label className={styles.acknowledge}><input type="checkbox" checked={draft.acknowledged} onChange={event => update({ acknowledged: event.target.checked })} /><span>I have reviewed the comparables, adjustments and checks, and this report reflects my own opinion. I understand it is an indicative estimate, not a formal valuation.</span></label>
        {requirements.length > 0 ? <div className={styles.requirements} role="status"><p><CircleAlert aria-hidden />Almost there. Before you download:</p><ul>{requirements.map(item => <li key={item}>{item}</li>)}</ul></div>
          : <p className={styles.readyNote} role="status"><CircleCheck aria-hidden />All set, your report is ready</p>}
        <div className={styles.exportRow}>
          <button type="button" className={styles.primaryButton} disabled={requirements.length > 0 || busy} onClick={onExport}><ArrowDownToLine aria-hidden />{busy ? "Preparing the report…" : "Download valuation report"}</button>
          <button type="button" className={styles.secondaryButton} onClick={onSnapshot}><FileJson aria-hidden />Save a copy to this device</button>
        </div>
      </section>
      <aside className={styles.panel}>
        <h3>Evidence checks</h3>
        <ul className={styles.checkList}>{result.checks.map(check => <li key={check.id} data-status={check.status}>{check.status === "pass" ? <CircleCheck aria-hidden /> : <CircleAlert aria-hidden />}<span>{check.label}</span></li>)}</ul>
      </aside>
    </div>
  );
}
