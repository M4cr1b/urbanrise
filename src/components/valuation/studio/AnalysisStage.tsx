"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { CircleCheck, CircleAlert, CircleX, ImageOff, Images, Info, RotateCcw, SlidersHorizontal, Undo2, X } from "lucide-react";
import { MobileSheet } from "@/components/ui/MobileSheet";
import { DEFAULT_ASSUMPTIONS, FACTORS, GROUPS, OVERRIDE_LIMIT } from "@/lib/valuation/studio/model";
import type { ComparableAnalysis, FactorGroup, StudioDraft, StudioPhoto, StudioProperty, StudioResult, WeightMode } from "@/lib/valuation/studio/types";
import { ComparabilityMeter, ConfidenceBadge, Pct, compactMoney, pctText, money } from "./studio-ui";
import styles from "./Studio.module.css";

export interface AnalysisStageProps {
  pool: Map<string, StudioProperty>;
  subjectPhotos: StudioPhoto[];
  onComparePhotos: (id: string) => void;
  draft: StudioDraft;
  result: StudioResult;
  update: (patch: Partial<StudioDraft>) => void;
}

type Cell = { compId: string; factorId: string } | null;

export function AnalysisStage({ pool, subjectPhotos, onComparePhotos, draft, result, update }: AnalysisStageProps) {
  const [cell, setCell] = useState<Cell>(null);
  const [collapsed, setCollapsed] = useState<Set<FactorGroup>>(new Set());
  const [onlyActive, setOnlyActive] = useState(false);
  const [assumptionsOpen, setAssumptionsOpen] = useState(false);
  const narrow = useNarrow();
  const rows = result.rows;
  const usable = rows.filter(row => row.usable);
  const short = (id: string) => pool.get(id)?.address.split(",")[0] ?? id;

  function setOverride(compId: string, factorId: string, value: number | null) {
    const current = { ...(draft.overrides[compId] ?? {}) };
    if (value === null) delete current[factorId]; else current[factorId] = Math.max(-OVERRIDE_LIMIT, Math.min(OVERRIDE_LIMIT, value));
    const overrides = { ...draft.overrides, [compId]: current };
    if (!Object.keys(current).length) delete overrides[compId];
    update({ overrides });
  }

  if (!rows.length) return <section className={styles.panel}><div className={styles.emptyBoard}><CircleAlert aria-hidden /><h3>Nothing to weigh up yet</h3><p>Shortlist at least three comparables first, and their adjustments will appear here.</p></div></section>;

  const selectedRow = cell ? rows.find(row => row.id === cell.compId) : undefined;
  const selectedFactor = selectedRow?.factors.find(entry => entry.id === cell?.factorId);
  const inspector = selectedRow && selectedFactor ? <Inspector row={selectedRow} factorId={selectedFactor.id} property={pool.get(selectedRow.id)!} subjectPhotos={subjectPhotos} onComparePhotos={() => onComparePhotos(selectedRow.id)} draft={draft} onOverride={value => setOverride(selectedRow.id, selectedFactor.id, value)} onNote={note => update({ overrideNotes: { ...draft.overrideNotes, [selectedRow.id]: note } })} onClose={() => setCell(null)} /> : null;

  return (
    <div className={styles.analysis}>
      <section className={styles.summaryGrid} aria-label="Suggested value">
        <div className={styles.heroCard}>
          <span className={styles.eyebrow}>Suggested market value</span>
          <strong className={styles.heroValue}>{money(result.rounded)}</strong>
          <span className={styles.muted}>Range {compactMoney(result.rangeLow)} – {compactMoney(result.rangeHigh)}{result.perSqm ? ` · ₵${result.perSqm.toLocaleString("en-GH")}/sqm` : ""}</span>
        </div>
        <div className={styles.statCard}><span className={styles.eyebrow}>Confidence</span><ConfidenceBadge confidence={result.confidence} /><span className={styles.muted}>{result.dispersionPct === null ? "Needs at least two comparables" : `Adjusted prices sit within ${result.dispersionPct.toFixed(1)}% of each other`}</span></div>
        <div className={styles.statCard}><span className={styles.eyebrow}>Evidence</span><strong>{result.usableCount} comparable{result.usableCount === 1 ? "" : "s"}</strong><span className={styles.muted}>{result.saleCount} reported sale{result.saleCount === 1 ? "" : "s"} · {result.usableCount - result.saleCount} asking price{result.usableCount - result.saleCount === 1 ? "" : "s"}</span></div>
        <div className={styles.statCard}><span className={styles.eyebrow}>Middle adjusted price</span><strong>{compactMoney(result.median)}</strong><span className={styles.muted}>{compactMoney(result.low)} – {compactMoney(result.high)}</span></div>
      </section>

      <section className={styles.panel} aria-labelledby="range-heading">
        <div className={styles.panelHead}><div><h2 id="range-heading">From listed price to like-for-like</h2><p className={styles.muted}>Each line runs from the price a comparable was listed or sold at (hollow dot) to its price once adjusted to match your home (filled dot).</p></div></div>
        <RangeChart rows={usable} result={result} label={id => pool.get(id)?.address ?? id} />
      </section>

      <div className={styles.analysisLayout}>
        <section className={styles.panel} aria-labelledby="grid-heading">
          <div className={styles.panelHead}>
            <div><h2 id="grid-heading">Adjustments, line by line</h2><p className={styles.muted}>Tap any figure to see why it was suggested, and change it if your knowledge of the area says otherwise.</p></div>
            <div className={styles.panelActions}>
              <label className={styles.switchRow}><input type="checkbox" checked={onlyActive} onChange={event => setOnlyActive(event.target.checked)} /><span>Hide rows with no adjustment</span></label>
              <button type="button" className={styles.secondaryButton} onClick={() => setAssumptionsOpen(true)}><SlidersHorizontal aria-hidden />Market settings</button>
              {Object.keys(draft.overrides).length > 0 && <button type="button" className={styles.textButton} onClick={() => update({ overrides: {}, overrideNotes: {} })}><RotateCcw aria-hidden />Undo my changes</button>}
            </div>
          </div>
          <div className={styles.gridScroller} role="region" aria-label="Adjustment grid" tabIndex={0}>
            <table className={styles.adjustGrid}>
              <caption className="sr-only">Percentage adjustments by factor for each comparable, with totals, adjusted prices and weights</caption>
              <thead><tr><th scope="col">Factor</th>{rows.map(row => <th scope="col" key={row.id} data-usable={row.usable || undefined}><span className={styles.gridComp}>{short(row.id)}</span><span className={styles.gridPrice}>{compactMoney(row.basePrice)}</span></th>)}</tr></thead>
              {GROUPS.map(group => {
                const factors = FACTORS.filter(entry => entry.group === group.id).filter(entry => !onlyActive || rows.some(row => row.factors.find(item => item.id === entry.id)!.pct !== 0));
                const open = !collapsed.has(group.id);
                return <tbody key={group.id} data-group={group.id}>
                  <tr className={styles.groupRow}><th scope="rowgroup"><button type="button" aria-expanded={open} onClick={() => setCollapsed(previous => { const next = new Set(previous); if (next.has(group.id)) next.delete(group.id); else next.add(group.id); return next; })}>{group.label}</button></th>
                    {rows.map(row => { const sum = row.factors.filter(entry => entry.group === group.id).reduce((total, entry) => total + entry.pct, 0); return <td key={row.id}><Pct value={Math.round(sum * 10) / 10} /></td>; })}</tr>
                  {open && factors.map(entry => <tr key={entry.id}>
                    <th scope="row"><span className={styles.factorName}>{entry.label}</span></th>
                    {rows.map(row => {
                      const item = row.factors.find(value => value.id === entry.id)!;
                      const active = cell?.compId === row.id && cell.factorId === entry.id;
                      return <td key={row.id}><button type="button" className={styles.gridCell} data-active={active || undefined} data-overridden={item.overridden || undefined} data-unknown={item.unknown || undefined}
                        onClick={() => setCell(active ? null : { compId: row.id, factorId: entry.id })} aria-label={`${entry.label} for ${short(row.id)}: ${item.pct === 0 ? "no adjustment" : pctText(item.pct)}${item.overridden ? ", overridden" : ""}${item.unknown ? ", not recorded" : ""}`}>
                        <Pct value={item.pct} /><small>{item.unknown ? "Not recorded" : item.comparableValue}</small>
                      </button></td>;
                    })}
                  </tr>)}
                </tbody>;
              })}
              <tfoot>
                <tr><th scope="row" title="The overall change to the comparable’s price.">Net adjustment</th>{rows.map(row => <td key={row.id}><Pct value={row.netPct} /></td>)}</tr>
                <tr><th scope="row" title="The total size of all adjustments, ignoring direction. The lower it is, the closer the match.">Gross adjustment</th>{rows.map(row => <td key={row.id} data-warn={row.grossPct > 25 || undefined}>{row.grossPct}%</td>)}</tr>
                <tr className={styles.adjustedRow}><th scope="row">Adjusted price</th>{rows.map(row => <td key={row.id}>{row.usable ? money(row.adjustedPrice) : <span className={styles.blocked}>{row.blockers[0]}</span>}</td>)}</tr>
                <tr><th scope="row">Comparability</th>{rows.map(row => <td key={row.id}><ComparabilityMeter value={row.comparability} compact /></td>)}</tr>
                <tr><th scope="row">Weight</th>{rows.map(row => <td key={row.id}>{draft.weightMode === "manual" && row.usable
                  ? <input className={styles.weightInput} type="number" min={0} max={100} step={0.5} value={draft.manualWeights[row.id] ?? 1} aria-label={`Manual weight for ${short(row.id)}`} onChange={event => update({ manualWeights: { ...draft.manualWeights, [row.id]: Math.max(0, Math.min(100, Number(event.target.value) || 0)) } })} />
                  : <strong>{row.usable ? `${Math.round(row.share * 100)}%` : "—"}</strong>}</td>)}</tr>
              </tfoot>
            </table>
          </div>
          <div className={styles.weightBar}>
            <span className={styles.eyebrow}>Weight comparables by</span>
            <div className={styles.segmented} role="radiogroup" aria-label="Reconciliation weighting">{([["comparability", "Closeness of match"], ["equal", "Equally"], ["manual", "My own weights"]] as [WeightMode, string][]).map(([mode, label]) => <button key={mode} type="button" role="radio" aria-checked={draft.weightMode === mode} onClick={() => update({ weightMode: mode })}>{label}</button>)}</div>
            {draft.weightMode === "manual" && <p className={styles.muted}>Type your weights into the Weight row of the grid.</p>}
          </div>
        </section>

        <aside className={styles.inspectorColumn} aria-label="Adjustment details">
          {(!narrow && inspector) || <ChecksPanel result={result} />}
        </aside>
      </div>
      <MobileSheet open={narrow && !!inspector} onClose={() => setCell(null)} title="Adjustment details">{narrow && inspector}</MobileSheet>

      <MobileSheet open={assumptionsOpen} onClose={() => setAssumptionsOpen(false)} title="Market settings">
        <AssumptionsPanel draft={draft} update={update} />
      </MobileSheet>
    </div>
  );
}

function useWidth<T extends HTMLElement>(fallback: number) {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

/** Drawn at the container's own width so text stays at its true size on every screen. */
function RangeChart({ rows, result, label }: { rows: ComparableAnalysis[]; result: StudioResult; label: (id: string) => string }) {
  const [ref, measured] = useWidth<HTMLDivElement>(760);
  if (!rows.length) return <p className={styles.muted}>No usable comparables yet.</p>;
  const values = rows.flatMap(row => [row.basePrice, row.adjustedPrice]).concat(result.rangeLow ?? [], result.rangeHigh ?? []);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const pad = (max - min) * 0.08 || max * 0.05;
  const lo = min - pad;
  const hi = max + pad;
  const width = Math.max(520, measured);
  const left = Math.min(240, Math.round(width * 0.28));
  const maxChars = Math.floor((left - 16) / 6.6);
  const lane = 38;
  const height = rows.length * lane + 52;
  const x = (value: number) => left + (value - lo) / (hi - lo) * (width - left - 44);
  const ticks = Array.from({ length: 5 }, (_, index) => lo + (hi - lo) * index / 4);
  return (
    <div className={styles.chartWrap} ref={ref}>
      <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} className={styles.rangeChart} role="img" aria-label={`Adjusted comparable prices from ${compactMoney(result.low)} to ${compactMoney(result.high)}, indicating ${compactMoney(result.rounded)}`}>
        {result.rangeLow !== null && result.rangeHigh !== null && <rect x={x(result.rangeLow)} y={8} width={x(result.rangeHigh) - x(result.rangeLow)} height={height - 36} className={styles.chartBand} rx={6} />}
        {ticks.map(tick => <g key={tick}><line x1={x(tick)} x2={x(tick)} y1={8} y2={height - 28} className={styles.chartGrid} /><text x={x(tick)} y={height - 10} textAnchor="middle" className={styles.chartTick}>{compactMoney(tick)}</text></g>)}
        {rows.map((row, index) => {
          const y = 8 + index * lane + lane / 2;
          const from = x(row.basePrice);
          const to = x(row.adjustedPrice);
          return <g key={row.id}>
            <text x={left - 12} y={y + 4} textAnchor="end" className={styles.chartLabel}>{label(row.id).length > maxChars ? `${label(row.id).slice(0, maxChars - 1)}…` : label(row.id)}<title>{label(row.id)}</title></text>
            <line x1={from} x2={to} y1={y} y2={y} className={styles.chartArrow} data-sign={row.netPct >= 0 ? "up" : "down"} />
            <circle cx={from} cy={y} r={5} className={styles.chartFrom} />
            <circle cx={to} cy={y} r={5 + row.share * 14} className={styles.chartTo} />
          </g>;
        })}
        {result.indicated !== null && <g><line x1={x(result.indicated)} x2={x(result.indicated)} y1={2} y2={height - 28} className={styles.chartValue} /><text x={x(result.indicated)} y={height - 30} dy={-2} textAnchor="middle" className={styles.chartValueLabel}>{compactMoney(result.rounded)}</text></g>}
      </svg>
    </div>
  );
}

/** Factors best judged by eye: the inspector shows both properties' photographs for these. */
const VISUAL_FACTORS = new Set(["condition", "specification", "form", "road", "gated", "bq", "pool", "wall"]);

function Inspector({ row, factorId, property, subjectPhotos, onComparePhotos, draft, onOverride, onNote, onClose }: { row: ComparableAnalysis; factorId: string; property: StudioProperty; subjectPhotos: StudioPhoto[]; onComparePhotos: () => void; draft: StudioDraft; onOverride: (value: number | null) => void; onNote: (note: string) => void; onClose: () => void }) {
  const entry = row.factors.find(item => item.id === factorId)!;
  const visual = VISUAL_FACTORS.has(factorId) && (subjectPhotos.length > 0 || property.photos.length > 0);
  const note = draft.overrideNotes[row.id] ?? "";
  const needsNote = row.factors.some(item => item.overridden);
  return (
    <div className={styles.inspector}>
      <div className={styles.inspectorHead}>
        <div><span className={styles.eyebrow}>{GROUPS.find(group => group.id === entry.group)?.label}</span><h3>{entry.label}</h3><p className={styles.muted}>{property.address}</p></div>
        <button type="button" className={styles.iconButton} onClick={onClose} aria-label="Close adjustment details"><X aria-hidden /></button>
      </div>
      <div className={styles.versus}>
        <div><span>Your home</span><strong>{entry.subjectValue}</strong></div>
        <div><span>Comparable</span><strong>{entry.comparableValue}</strong></div>
      </div>
      {visual && <div className={styles.visualCheck}>
        <PhotoThumb photo={subjectPhotos[0]} label="Your home" />
        <PhotoThumb photo={property.photos[0]} label="Comparable" />
        <button type="button" className={styles.textButton} onClick={onComparePhotos}><Images aria-hidden />Compare photographs</button>
      </div>}
      <div className={styles.suggestion}><Info aria-hidden /><p><strong>Suggested {entry.suggestedPct === 0 ? "no adjustment" : pctText(entry.suggestedPct)}.</strong> {entry.reason}</p></div>
      <label className={styles.overrideField}>
        <span>Adjustment applied</span>
        <span className={styles.overrideInputs}>
          <input type="range" min={-30} max={30} step={0.5} value={Math.max(-30, Math.min(30, entry.pct))} onChange={event => onOverride(Number(event.target.value))} aria-label={`${entry.label} adjustment slider`} />
          <span className={styles.percentInput}><input type="number" min={-OVERRIDE_LIMIT} max={OVERRIDE_LIMIT} step={0.5} value={entry.pct} onChange={event => { const value = Number(event.target.value); if (Number.isFinite(value)) onOverride(value); }} aria-label={`${entry.label} adjustment percent`} />%</span>
        </span>
      </label>
      {entry.overridden && <button type="button" className={styles.textButton} onClick={() => onOverride(null)}><Undo2 aria-hidden />Use the suggestion ({pctText(entry.suggestedPct)})</button>}
      {needsNote && <label className={styles.noteField}><span>Why did you change this?</span><textarea rows={4} maxLength={3000} value={note} onChange={event => onNote(event.target.value)} placeholder="A sentence is enough, e.g. what you saw on inspection, or what a local agent confirmed." /><small data-warn={note.trim().length < 20 || undefined}>{note.trim().length < 20 ? `A few more words, please. ${20 - note.trim().length} more characters needed before export` : "Thanks, that’s saved with your valuation"}</small></label>}
    </div>
  );
}

function ChecksPanel({ result }: { result: StudioResult }) {
  const icon = { pass: <CircleCheck aria-hidden />, warn: <CircleAlert aria-hidden />, fail: <CircleX aria-hidden /> };
  return (
    <div className={styles.checks}>
      <h3>How the evidence holds up</h3>
      <ul>{result.checks.map(check => <li key={check.id} data-status={check.status}>{icon[check.status]}<div><strong>{check.label}</strong><span>{check.detail}</span></div></li>)}</ul>
      <p className={styles.filterNote}>Tap any figure in the grid to see the reasoning behind it, or to change it.</p>
    </div>
  );
}

function AssumptionsPanel({ draft, update }: { draft: StudioDraft; update: (patch: Partial<StudioDraft>) => void }) {
  const a = draft.assumptions;
  const set = (patch: Partial<StudioDraft["assumptions"]>) => update({ assumptions: { ...a, ...patch } });
  const total = GROUPS.reduce((sum, group) => sum + a.importance[group.id], 0) || 1;
  return (
    <div className={styles.assumptions}>
      <section>
        <h3>The market</h3>
        <NumberRow label="Typical haggle off asking in prime areas" suffix="%" value={a.askingDiscountPrime} min={0} max={40} step={0.5} onChange={value => set({ askingDiscountPrime: value })} />
        <NumberRow label="Typical haggle off asking in other areas" suffix="%" value={a.askingDiscountOther} min={0} max={40} step={0.5} onChange={value => set({ askingDiscountOther: value })} />
        <NumberRow label="Price change per month" suffix="%" value={a.monthlyGrowth} min={-5} max={5} step={0.05} onChange={value => set({ monthlyGrowth: value })} />
      </section>
      <section>
        <h3>What matters most when matching homes</h3>
        {GROUPS.map(group => <div key={group.id} className={styles.importanceRow}>
          <div><strong>{group.label}</strong><span>{Math.round(a.importance[group.id] / total * 100)}%</span></div>
          <input type="range" min={0} max={60} step={1} value={a.importance[group.id]} onChange={event => set({ importance: { ...a.importance, [group.id]: Number(event.target.value) } })} aria-label={`${group.label} importance`} />
        </div>)}
      </section>
      <button type="button" className={styles.secondaryButton} onClick={() => update({ assumptions: structuredClone(DEFAULT_ASSUMPTIONS) })}><RotateCcw aria-hidden />Restore defaults</button>
    </div>
  );
}

function NumberRow({ label, suffix, value, min, max, step, onChange }: { label: string; suffix: string; value: number; min: number; max: number; step: number; onChange: (value: number) => void }) {
  return <label className={styles.numberRow}><span><strong>{label}</strong></span><span className={styles.percentInput}><input type="number" min={min} max={max} step={step} value={value} onChange={event => { const next = Number(event.target.value); if (Number.isFinite(next)) onChange(Math.max(min, Math.min(max, next))); }} aria-label={label} />{suffix}</span></label>;
}

function subscribeNarrow(listener: () => void) {
  const query = window.matchMedia("(max-width: 1099px)");
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}
/** The inspector docks beside the grid on wide screens and becomes a sheet on narrow ones. */
function useNarrow() {
  return useSyncExternalStore(subscribeNarrow, () => window.matchMedia("(max-width: 1099px)").matches, () => false);
}

function PhotoThumb({ photo, label }: { photo?: StudioPhoto; label: string }) {
  return <figure className={styles.visualThumb}>
    {/* eslint-disable-next-line @next/next/no-img-element -- local blob: or listing photograph */}
    {photo ? <img src={photo.src} alt={photo.alt} /> : <span className={styles.noPhoto}><ImageOff aria-hidden /></span>}
    <figcaption>{label}</figcaption>
  </figure>;
}
