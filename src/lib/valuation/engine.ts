import type { CostResultRow, ValuationCase, ValuationIssue, ValuationOptions, ValuationResult, ValuationRow } from "./types";

/** Supported editing limits, not an empirical claim about acceptable market adjustments. */
export const ADJUSTMENT_BOUNDS = { minimum: -100, maximum: 100 } as const;
export const MINIMUM_EVIDENCE = 3;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);
const positive = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value > 0;
const money = (value: number) => Number(value.toFixed(2));

function validDay(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + "T00:00:00Z");
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function validMonth(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value) && validDay(value + "-01");
}

/**
 * Reconstruct the source's additive WHOLE-PRICE comparison, then reconcile using
 * equal weights unless the valuer explicitly supplies positive manual weights.
 * No asking-price substitution, floor-area normalisation, automatic time index,
 * confidence score or automatic quality weighting is performed.
 *
 * Invalid selections retain valid diagnostic rows, but never a market conclusion.
 * Source warnings remain visible on an otherwise exportable historical draft.
 */
export function calculateValuation(caseData: ValuationCase, options: ValuationOptions = {}): ValuationResult {
  const data = (isRecord(caseData) ? caseData : {}) as unknown as ValuationCase;
  const edits = (isRecord(options) ? options : {}) as ValuationOptions;
  const issues: ValuationIssue[] = Array.isArray(data.issues) ? data.issues.map(issue => ({ ...issue })) : [];
  const add = (code: string, message: string, evidenceId?: string, severity: ValuationIssue["severity"] = "blocker") => {
    issues.push({ code, severity, message, ...(evidenceId ? { evidenceId } : {}) });
  };
  if (!isRecord(caseData)) add("INVALID_CASE", "A structured valuation case is required.");
  if (!isRecord(options)) add("INVALID_OPTIONS", "Valuation options must be an object.");

  const valuationDate = edits.valuationDate ?? data.valuationDate ?? "";
  if (!validDay(data.valuationDate)) add("INVALID_REFERENCE_DATE", "The reference valuation date must be a real ISO calendar date.");
  if (!validDay(valuationDate)) add("INVALID_VALUATION_DATE", "The valuation date must be a real ISO calendar date.");
  if (validDay(valuationDate) && valuationDate > new Date().toISOString().slice(0, 10)) {
    add("FUTURE_VALUATION_DATE", "A future valuation date cannot be supported by this historical evidence model.");
  }
  if (edits.valuationDate !== undefined && edits.valuationDate !== data.valuationDate) {
    add("VALUATION_DATE_CHANGED", "Changing the valuation date invalidates the reference time assumptions. Obtain new evidence and a reviewed time basis before forming a new conclusion.");
  }
  const currency = typeof data.currency === "string" ? data.currency : "";
  if (!/^[A-Z]{3}$/.test(currency)) add("INVALID_CURRENCY", "A three-letter valuation currency is required.");
  const roundingIncrement = edits.roundingIncrement === undefined ? 1_000 : edits.roundingIncrement;
  if (!positive(roundingIncrement)) add("INVALID_ROUNDING_INCREMENT", "The rounding increment must be finite and greater than zero.");

  const subject = isRecord(data.subject) ? data.subject : null;
  if (!subject || typeof subject.id !== "string" || !subject.id.trim()) add("MISSING_SUBJECT", "A subject with a stable identity is required.");
  if (!positive(subject?.floorAreaSqm)) add("INVALID_SUBJECT_AREA", "The subject floor area must be finite and greater than zero.");
  if (!positive(subject?.plotAreaSqm)) add("INVALID_SUBJECT_PLOT_AREA", "The subject plot area must be finite and greater than zero.");

  const factors = Array.isArray(data.adjustmentFactors) ? data.adjustmentFactors : [];
  const factorIds = factors.filter(factor => isRecord(factor) && typeof factor.id === "string").map(factor => factor.id);
  const knownFactors = new Set(factorIds);
  if (factorIds.length === 0 || factorIds.length !== factors.length || knownFactors.size !== factorIds.length) {
    add("INVALID_ADJUSTMENT_FACTORS", "Adjustment factors must have unique non-empty identities.");
  }
  const evidence = Array.isArray(data.comparables) ? data.comparables : [];
  if (!Array.isArray(data.comparables)) add("MISSING_EVIDENCE", "The case must provide a comparable-evidence array.");
  const idCounts = new Map<string, number>();
  for (const item of evidence) {
    if (isRecord(item) && typeof item.id === "string" && item.id.trim()) idCounts.set(item.id, (idCounts.get(item.id) ?? 0) + 1);
    else add("INVALID_EVIDENCE_ID", "Every comparable requires a non-empty identity.");
  }
  const knownIds = new Set(idCounts.keys());
  for (const [id, count] of idCounts) if (count > 1) add("DUPLICATE_EVIDENCE_ID", "Comparable identities must be unique; duplicate records cannot receive multiple weights.", id);
  let selectedIds: string[] = Array.from(knownIds);
  if (edits.selectedIds !== undefined) {
    if (!Array.isArray(edits.selectedIds) || edits.selectedIds.some(id => typeof id !== "string" || !id.trim())) {
      add("INVALID_SELECTION", "Selected evidence identities must be non-empty strings.");
      selectedIds = [];
    } else {
      selectedIds = [...new Set(edits.selectedIds)];
      if (selectedIds.length !== edits.selectedIds.length) add("DUPLICATE_SELECTION_ID", "Each comparable can be selected only once.");
    }
  }
  for (const id of selectedIds) if (!knownIds.has(id)) add("UNKNOWN_EVIDENCE_ID", "A selected comparable does not exist in this case.", id);
  const selected = new Set(selectedIds);

  for (const [name, overrides] of [["adjustments", edits.adjustments], ["weights", edits.weights]] as const) {
    if (overrides === undefined) continue;
    if (!isRecord(overrides)) { add("INVALID_OVERRIDES", `Manual ${name} must be keyed by comparable identity.`); continue; }
    for (const [id, override] of Object.entries(overrides)) {
      if (!knownIds.has(id)) add("UNKNOWN_OVERRIDE_ID", `Manual ${name} refer to a comparable outside this case.`, id);
      if (name === "weights" && !positive(override)) add("INVALID_WEIGHT", "Manual weights must be finite and strictly positive.", id);
      if (name === "adjustments") {
        if (!isRecord(override)) add("INVALID_ADJUSTMENTS", "Manual adjustments must be an object of factor percentages.", id);
        else for (const [factorId, percentage] of Object.entries(override)) {
          if (!knownFactors.has(factorId)) add("UNKNOWN_ADJUSTMENT_FACTOR", `Unknown adjustment factor: ${factorId}.`, id);
          if (typeof percentage !== "number" || !Number.isFinite(percentage) || percentage < ADJUSTMENT_BOUNDS.minimum || percentage > ADJUSTMENT_BOUNDS.maximum) {
            add("INVALID_ADJUSTMENT", "Each adjustment must be finite and between -100% and +100%.", id);
          }
        }
      }
    }
  }
  const changedWeights = isRecord(edits.weights) && Object.entries(edits.weights)
    .some(([id, weight]) => knownIds.has(id) && weight !== 1);
  const changedAdjustments = isRecord(edits.adjustments) && Object.entries(edits.adjustments)
    .some(([id, override]) => {
      const reference = evidence.find(item => isRecord(item) && item.id === id);
      return reference && isRecord(reference.adjustments) && isRecord(override) && Object.entries(override)
        .some(([factor, percentage]) => knownFactors.has(factor) && percentage !== reference.adjustments[factor]);
    });
  if (changedWeights) add("MANUAL_WEIGHTS", "Manual reconciliation weights are in use; record the evidence-based reason for changing the equal-weight default.", undefined, "warning");
  if (changedAdjustments) add("MANUAL_ADJUSTMENTS", "Manual adjustments are in use. The result is a scenario rather than an unchanged reproduction of the source opinion; explain every change.", undefined, "warning");

  const rows: ValuationRow[] = [];
  const excluded: ValuationResult["excluded"] = [];
  for (const id of selectedIds) if (!knownIds.has(id)) excluded.push({ id, reasons: ["Unknown comparable identity"] });
  for (const item of evidence) {
    if (!isRecord(item) || typeof item.id !== "string") continue;
    const id = item.id;
    if (!selected.has(id)) { excluded.push({ id, reasons: ["Not selected"] }); continue; }
    const reasons: string[] = [];
    const invalid = (code: string, message: string) => { reasons.push(message); add(code, message, id); };
    if ((idCounts.get(id) ?? 0) > 1) reasons.push("Duplicate comparable identity");
    if (id === subject?.id) invalid("SUBJECT_AS_COMPARABLE", "The subject cannot be evidence for its own valuation.");
    if (!positive(item.price)) invalid("INVALID_PRICE", "The evidence price must be finite and greater than zero.");
    if (!positive(item.floorAreaSqm)) invalid("INVALID_EVIDENCE_AREA", "The comparable floor area must be finite and greater than zero.");
    if (!positive(item.plotAreaSqm)) invalid("INVALID_EVIDENCE_PLOT_AREA", "The comparable plot area must be finite and greater than zero.");
    if (item.currency !== currency) invalid("MIXED_CURRENCY", "Comparable and subject currency must agree; no automatic exchange rate is assumed.");
    if (item.priceType !== "reported-sale") invalid("NOT_SALE_EVIDENCE", "Asking prices and valuation opinions cannot be treated as reported sale transactions in this model.");
    const transactionValid = item.datePrecision === "month" ? validMonth(item.transactionDate) : item.datePrecision === "day" && validDay(item.transactionDate);
    if (!transactionValid) invalid("INVALID_TRANSACTION_DATE", "The transaction date must be valid and retain its declared month/day precision.");
    else if (validDay(valuationDate) && (item.datePrecision === "month" ? item.transactionDate > valuationDate.slice(0, 7) : item.transactionDate > valuationDate)) {
      invalid("FUTURE_TRANSACTION", "Evidence dated after the valuation date cannot support this historical conclusion.");
    }
    const adjustmentOverride = isRecord(edits.adjustments) && isRecord(edits.adjustments[id]) ? edits.adjustments[id] : {};
    if (!isRecord(item.adjustments)) invalid("INVALID_ADJUSTMENTS", "Reference adjustments must be an object of factor percentages.");
    const adjustments: Record<string, number> = {};
    const supplied = { ...(isRecord(item.adjustments) ? item.adjustments : {}), ...adjustmentOverride };
    for (const key of Object.keys(supplied)) if (!knownFactors.has(key)) invalid("UNKNOWN_ADJUSTMENT_FACTOR", `Unknown adjustment factor: ${key}.`);
    for (const factor of factorIds) {
      const percentage = supplied[factor];
      if (percentage === undefined) {
        invalid("MISSING_ADJUSTMENT", `Explicitly provide a percentage, including zero, for ${factor}.`);
        continue;
      }
      if (typeof percentage !== "number" || !Number.isFinite(percentage) || percentage < ADJUSTMENT_BOUNDS.minimum || percentage > ADJUSTMENT_BOUNDS.maximum) {
        invalid("INVALID_ADJUSTMENT", "Each adjustment must be finite and between -100% and +100%.");
      } else adjustments[factor] = percentage;
    }
    const netAdjustmentPct = Object.values(adjustments).reduce((sum, percentage) => sum + percentage, 0);
    if (!Number.isFinite(netAdjustmentPct) || netAdjustmentPct <= -100 || netAdjustmentPct > 100) invalid("INVALID_NET_ADJUSTMENT", "The net whole-price adjustment must be greater than -100% and no more than +100%.");
    const weight = isRecord(edits.weights) && edits.weights[id] !== undefined ? edits.weights[id] : 1;
    if (!positive(weight)) invalid("INVALID_WEIGHT", "Reconciliation weights must be finite and strictly positive.");
    const adjustedPrice = money(item.price * (1 + netAdjustmentPct / 100));
    if (!positive(adjustedPrice)) invalid("INVALID_ADJUSTED_PRICE", "The adjusted price must remain finite and greater than zero.");
    const rate = item.price / item.floorAreaSqm;
    if (!positive(rate)) invalid("INVALID_FLOOR_RATE", "The supplementary floor rate must remain finite and greater than zero.");
    if (reasons.length) { excluded.push({ id, reasons }); continue; }
    rows.push({ id, address: item.address, basePrice: item.price, adjustments, netAdjustmentPct, adjustedPrice, weight, normalisedWeight: 0, pricePerSqm: rate });
  }
  if (rows.length < MINIMUM_EVIDENCE) add("INSUFFICIENT_EVIDENCE", "Select at least three valid reported-sale comparables before forming a market conclusion. Remaining rows are diagnostic only.");
  if (rows.length) {
    // Scaling by the largest weight prevents otherwise finite large weights overflowing their sum.
    const maximumWeight = Math.max(...rows.map(row => row.weight));
    const denominator = rows.reduce((sum, row) => sum + row.weight / maximumWeight, 0);
    for (const row of rows) row.normalisedWeight = (row.weight / maximumWeight) / denominator;
  }

  const costRows: CostResultRow[] = [];
  let improvementsTotal: number | null = null;
  let costTotal: number | null = null;
  const cost = isRecord(data.costApproach) ? data.costApproach : null;
  let costValid = true;
  const costInvalid = (message: string) => { costValid = false; add("INVALID_COST_INPUT", message); };
  if (!cost) costInvalid("A separate source cost-check schedule is required.");
  else {
    if (cost.currency !== currency) costInvalid("The cost schedule currency must match the valuation currency.");
    if (!validDay(cost.date) || cost.date !== data.valuationDate) costInvalid("The source cost-check date must match the reference valuation date.");
    if (!positive(cost.landValue)) costInvalid("The source land value must be finite and greater than zero.");
    if (!Array.isArray(cost.items) || cost.items.length === 0) costInvalid("The cost-check schedule must contain cost items.");
    else {
      const costIds = new Set<string>();
      for (const item of cost.items) {
        if (!isRecord(item) || typeof item.id !== "string" || !item.id.trim() || costIds.has(item.id)) { costInvalid("Cost items require unique non-empty identities."); continue; }
        costIds.add(item.id);
        if (!positive(item.quantity) || !positive(item.rate) || typeof item.depreciationPct !== "number" || !Number.isFinite(item.depreciationPct) || item.depreciationPct < 0 || item.depreciationPct > 100) {
          costInvalid(`Invalid quantity, rate or depreciation for ${item.id}.`); continue;
        }
        const replacementCost = money(item.quantity * item.rate);
        const depreciatedCost = money(replacementCost * (1 - item.depreciationPct / 100));
        if (!positive(replacementCost) || !Number.isFinite(depreciatedCost) || depreciatedCost < 0) { costInvalid(`The cost calculation for ${item.id} is not finite.`); continue; }
        costRows.push({ ...item, replacementCost, depreciatedCost });
      }
    }
    if (costValid) {
      improvementsTotal = money(costRows.reduce((sum, row) => sum + row.depreciatedCost, 0));
      costTotal = money(improvementsTotal + cost.landValue);
      if (!positive(improvementsTotal) || !positive(costTotal)) {
        costInvalid("The cost-check total is not finite and positive."); improvementsTotal = null; costTotal = null;
      }
    }
  }

  let unroundedValue: number | null = null;
  let roundedValue: number | null = null;
  if (!issues.some(issue => issue.severity === "blocker")) {
    const reconciled = rows.reduce((sum, row) => sum + row.adjustedPrice * row.normalisedWeight, 0);
    const rounded = Math.round(reconciled / roundingIncrement) * roundingIncrement;
    if (!positive(reconciled) || !positive(rounded)) add("INVALID_RECONCILIATION", "The reconciled or rounded value is not finite and positive; review the prices and rounding increment.");
    else { unroundedValue = Number(reconciled.toFixed(8)); roundedValue = money(rounded); }
  }
  const canExport = unroundedValue !== null && roundedValue !== null && !issues.some(issue => issue.severity === "blocker");
  return {
    method: "additive-whole-price-weighted-mean", valuationDate, currency, selectedIds, evidenceCount: rows.length,
    roundingIncrement, rows, excluded, unroundedValue, roundedValue,
    minAdjusted: canExport ? Math.min(...rows.map(row => row.adjustedPrice)) : null,
    maxAdjusted: canExport ? Math.max(...rows.map(row => row.adjustedPrice)) : null,
    costRows, improvementsTotal, costTotal,
    costGapPct: canExport && costTotal !== null && unroundedValue !== null ? (unroundedValue - costTotal) / unroundedValue * 100 : null,
    issues, canExport,
  };
}
