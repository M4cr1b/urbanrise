"use client";

import { useSyncExternalStore } from "react";
import { REFERENCE_CASE } from "@/lib/valuation/reference-case";
import type { ValuationOptions } from "@/lib/valuation/types";

export interface ValuationDraft extends ValuationOptions {
  version: 1;
  caseId: string;
  selectedIds: string[];
  rationale: string;
  opinion: number | null;
  acknowledged: boolean;
  reviewer: string;
  adjustmentNotes: Record<string, string>;
  savedAt: string | null;
}

const CASE_IDS = REFERENCE_CASE.comparables.map(item => item.id);
const FACTORS = REFERENCE_CASE.adjustmentFactors.map(item => item.id);
const KEY = `urbanrise.valuation.${REFERENCE_CASE.id}.v1`;
const DEFAULT: ValuationDraft = {
  version: 1, caseId: REFERENCE_CASE.id, selectedIds: CASE_IDS,
  adjustments: {}, weights: {}, adjustmentNotes: {},
  valuationDate: REFERENCE_CASE.valuationDate, roundingIncrement: 1000,
  rationale: "This historical working paper reproduces the supplied report at 27 September 2024. The three reported transactions are reconciled using equal weights and additive adjustments to their whole prices. The sales-comparison indication is primary; depreciated replacement cost is a separate cross-check. The original report's conflicting dates, digital addresses, plot units and time-adjustment explanations remain unresolved. No fresh inspection, title verification or current-market validation has been performed.",
  opinion: null, acknowledged: false, reviewer: "", savedAt: null,
};
let cached = DEFAULT;
let loaded = false;
const listeners = new Set<() => void>();

function read(): ValuationDraft {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw || raw.length > 65000) return DEFAULT;
    const value = JSON.parse(raw);
    if (value.version !== 1 || value.caseId !== REFERENCE_CASE.id) return DEFAULT;
    const adjustments: Record<string, Record<string, number>> = {};
    const weights: Record<string, number> = {};
    const adjustmentNotes: Record<string, string> = {};
    for (const id of CASE_IDS) {
      const row: Record<string, number> = {};
      for (const factor of FACTORS) {
        const n = value.adjustments?.[id]?.[factor];
        if (typeof n === "number" && Number.isFinite(n)) row[factor] = n;
      }
      if (Object.keys(row).length) adjustments[id] = row;
      if (typeof value.weights?.[id] === "number" && Number.isFinite(value.weights[id])) weights[id] = value.weights[id];
      if (typeof value.adjustmentNotes?.[id] === "string") adjustmentNotes[id] = value.adjustmentNotes[id].slice(0, 3000);
    }
    return { ...DEFAULT, adjustments, weights, adjustmentNotes,
      selectedIds: Array.isArray(value.selectedIds) ? CASE_IDS.filter(id => value.selectedIds.includes(id)) : CASE_IDS,
      rationale: typeof value.rationale === "string" ? value.rationale.slice(0, 15000) : DEFAULT.rationale,
      opinion: typeof value.opinion === "number" && Number.isFinite(value.opinion) ? value.opinion : null,
      acknowledged: value.acknowledged === true,
      reviewer: typeof value.reviewer === "string" ? value.reviewer.slice(0, 100) : "",
      valuationDate: typeof value.valuationDate === "string" ? value.valuationDate : DEFAULT.valuationDate,
      roundingIncrement: typeof value.roundingIncrement === "number" ? value.roundingIncrement : 1000,
      savedAt: typeof value.savedAt === "string" ? value.savedAt : null,
    };
  } catch { return DEFAULT; }
}

function getSnapshot() {
  if (!loaded) { cached = read(); loaded = true; }
  return cached;
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  const sync = (event: StorageEvent) => { if (event.key === KEY || event.key === null) { loaded = false; listener(); } };
  window.addEventListener("storage", sync);
  return () => { listeners.delete(listener); window.removeEventListener("storage", sync); };
}
export function updateValuationDraft(patch: Partial<ValuationDraft>) {
  cached = { ...getSnapshot(), ...patch, version: 1, caseId: REFERENCE_CASE.id, savedAt: new Date().toISOString() };
  loaded = true;
  try { window.localStorage.setItem(KEY, JSON.stringify(cached)); } catch { /* Session editing still works. */ }
  listeners.forEach(listener => listener());
}
export function resetValuationDraft() { updateValuationDraft({ ...DEFAULT, selectedIds: [...CASE_IDS] }); }
const serverSnapshot = () => DEFAULT;
export function useValuationDraft() { return useSyncExternalStore(subscribe, getSnapshot, serverSnapshot); }
