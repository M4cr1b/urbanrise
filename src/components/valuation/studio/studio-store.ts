"use client";

import { useMemo, useSyncExternalStore } from "react";
import { sanitizeCase, sanitizeDraft } from "@/lib/valuation/studio/validate";
import type { StudioCase, StudioDraft } from "@/lib/valuation/studio/types";

/**
 * Browser persistence for studio cases and their working drafts.
 *
 * Values are cached by their raw JSON so `useSyncExternalStore` receives a
 * stable snapshot. When storage is blocked (private windows, strict settings)
 * writes are kept in memory for the session instead of failing.
 */

const CASES_KEY = "urbanrise.studio.cases.v1";
const draftKey = (caseId: string) => `urbanrise.studio.draft.${caseId}.v1`;
const memory = new Map<string, string | null>();
const parsed = new Map<string, { raw: string | null; value: unknown }>();
const listeners = new Set<() => void>();

function raw(key: string): string | null {
  if (memory.has(key)) return memory.get(key) ?? null;
  try { return window.localStorage.getItem(key); } catch { return null; }
}
function read(key: string): unknown {
  const current = raw(key);
  const cached = parsed.get(key);
  if (cached && cached.raw === current) return cached.value;
  let value: unknown = null;
  try { value = current ? JSON.parse(current) : null; } catch { value = null; }
  parsed.set(key, { raw: current, value });
  return value;
}
function write(key: string, value: unknown) {
  const serialised = value === null ? null : JSON.stringify(value);
  try {
    if (serialised === null) window.localStorage.removeItem(key); else window.localStorage.setItem(key, serialised);
    memory.delete(key);
  } catch { memory.set(key, serialised); }
  listeners.forEach(listener => listener());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  const sync = (event: StorageEvent) => { if (!event.key || event.key.startsWith("urbanrise.studio.")) listener(); };
  window.addEventListener("storage", sync);
  return () => { listeners.delete(listener); window.removeEventListener("storage", sync); };
}
const serverNull = () => null;

function useStored(key: string): unknown {
  return useSyncExternalStore(subscribe, () => read(key), serverNull);
}

/** The valuer's cases in this browser, newest first. */
export function useStudioCases(): { cases: StudioCase[]; hydrated: boolean } {
  const value = useStored(CASES_KEY);
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  const cases = useMemo(() => {
    const own = Array.isArray(value) ? value.map(sanitizeCase).filter((item): item is StudioCase => item !== null) : [];
    return own.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [value]);
  return { cases, hydrated };
}

function ownCases(): StudioCase[] {
  const value = read(CASES_KEY);
  return Array.isArray(value) ? value.map(sanitizeCase).filter((item): item is StudioCase => item !== null) : [];
}

export function saveStudioCase(valuation: StudioCase) {
  const cases = ownCases().filter(item => item.id !== valuation.id);
  write(CASES_KEY, [valuation, ...cases].slice(0, 100));
}

export function deleteStudioCase(id: string) {
  write(CASES_KEY, ownCases().filter(item => item.id !== id));
  write(draftKey(id), null);
}

/** Restore a saved working copy as a new case in this browser. Returns the new case id. */
export function importStudioCase(value: unknown): string | null {
  if (!value || typeof value !== "object") return null;
  const copy = value as { schema?: unknown; case?: unknown; draft?: unknown };
  if (copy.schema !== "urbanrise.studio.v1") return null;
  const id = `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const original = copy.case && typeof copy.case === "object" ? copy.case as Record<string, unknown> : {};
  const valuation = sanitizeCase({ ...original, id, builtIn: false });
  if (!valuation) return null;
  saveStudioCase(valuation);
  if (copy.draft && typeof copy.draft === "object") write(draftKey(id), { ...(copy.draft as object), caseId: id });
  return id;
}

export function useStudioDraft(caseId: string, knownIds: ReadonlySet<string>, fallbackMode: StudioDraft["weightMode"]): StudioDraft {
  const value = useStored(draftKey(caseId));
  return useMemo(() => sanitizeDraft(value, caseId, knownIds, fallbackMode), [value, caseId, knownIds, fallbackMode]);
}

/** Lightweight summary for badges and hub cards, without loading the pool. */
export function useStudioDraftSummary(caseId: string | null, defaultCount = 0): { count: number; opinion: number | null; savedAt: string | null } {
  const value = useStored(caseId ? draftKey(caseId) : "urbanrise.studio.none") as { selectedIds?: unknown; opinion?: unknown; savedAt?: unknown } | null;
  if (!value || typeof value !== "object") return { count: defaultCount, opinion: null, savedAt: null };
  return {
    count: Array.isArray(value.selectedIds) ? value.selectedIds.length : 0,
    opinion: typeof value.opinion === "number" && Number.isFinite(value.opinion) ? value.opinion : null,
    savedAt: typeof value.savedAt === "string" ? value.savedAt : null,
  };
}

export function updateStudioDraft(current: StudioDraft, patch: Partial<StudioDraft>) {
  const changesWork = Object.keys(patch).some(key => key !== "acknowledged" && key !== "savedAt");
  write(draftKey(current.caseId), { ...current, ...patch, ...(changesWork && patch.acknowledged === undefined ? { acknowledged: false } : {}), savedAt: new Date().toISOString() });
}

export function resetStudioDraft(caseId: string) { write(draftKey(caseId), null); }
