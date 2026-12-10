"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { Leaf } from "lucide-react";
import { useShortlist } from "./shortlist-store";
import { useValuationDraft } from "@/components/valuation/valuation-draft";
import { useStudioDraftSummary } from "@/components/valuation/studio/studio-store";

/**
 * The linear valuation workflow across the dark top bar.
 *
 * Mirrors the reference tool's COMPARABLES → BASKET → ANALYSIS → RATIONALE →
 * VALUATION → SUBMIT, including the count badge that tells you how much
 * evidence you have gathered so far.
 */

export const STAGES = [
  { id: "comparables", label: "Comparables" },
  { id: "shortlist", label: "Basket" },
  { id: "analysis", label: "Analysis" },
  { id: "rationale", label: "Rationale" },
  { id: "valuation", label: "Valuation" },
  { id: "submit", label: "Submit" },
] as const;

export type StageId = (typeof STAGES)[number]["id"];

export function WorkflowTabs() {
  const pathname = usePathname();
  const params = useSearchParams();
  const { count: legacyCount } = useShortlist();
  const draft = useValuationDraft();

  // `/comparables/<case>` is the valuation studio; bare `/comparables?stage=` is the source reconstruction.
  const studioMatch = /^\/comparables\/([a-z0-9-]+)$/.exec(pathname);
  const studioCaseId = studioMatch && studioMatch[1] !== "new" ? studioMatch[1] : null;
  const studio = useStudioDraftSummary(studioCaseId, studioCaseId === "gbawe-2024" ? 3 : 0);
  const inWorkflow = pathname.startsWith("/comparables") && pathname !== "/comparables/new";
  const inPropertyHub = inWorkflow && !studioCaseId && !STAGES.some(stage => stage.id === params.get("stage"));
  const count = studioCaseId ? studio.count : inWorkflow ? draft.selectedIds.length : legacyCount;
  const current = (params.get("stage") ?? "comparables") as StageId;
  const tabsRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const tabs = tabsRef.current;
    const active = tabs?.querySelector<HTMLElement>('[aria-current="page"]');
    if (tabs && active) tabs.scrollLeft = Math.max(0, active.offsetLeft - tabs.clientWidth / 2 + active.offsetWidth / 2);
  }, [current]);

  if (inPropertyHub) return null;

  return (
    <nav ref={tabsRef} aria-label="Valuation workflow" className={`workflow-nav relative min-w-0 basis-full items-center overflow-x-auto overscroll-x-contain scrollbar-slim md:flex md:flex-1 md:basis-auto ${inWorkflow ? "flex" : "hidden"}`}>
      {STAGES.map((stage) => {
        const active = inWorkflow && current === stage.id;
        const href = studioCaseId
          ? `/comparables/${studioCaseId}?stage=${stage.id}`
          : stage.id === "comparables"
            ? inWorkflow ? "/comparables?stage=comparables" : "/comparables"
            : `/comparables?stage=${stage.id}`;

        return (
          <Link
            key={stage.id}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`workflow-link flex shrink-0 items-center gap-1.5 transition-colors ${
              active
                ? "border-inverse-on-surface text-inverse-on-surface"
                : "border-transparent text-inverse-on-surface/60 hover:text-inverse-on-surface"
            }`}
          >
            {inWorkflow && !studioCaseId && stage.id === "comparables" ? "Evidence" : stage.label}
            {stage.id === "shortlist" && count > 0 && (
              <span className="rounded-full bg-secondary-container px-1.5 py-px font-data text-[11px] font-semibold text-on-secondary-container">
                {count}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

export function WorkbenchBrand() {
  return (
    <Link
      href="/"
      className="brand-wordmark flex min-h-14 shrink-0 items-center gap-2 font-headline text-xl text-inverse-on-surface md:pr-4 md:text-headline-md"
    >
      <Leaf className="size-5" aria-hidden />
      UrbanRise
    </Link>
  );
}

export function MobileModuleTitle() {
  const pathname = usePathname();
  const title = pathname.startsWith("/property/") ? "Property details" : pathname.startsWith("/comparables/") ? "Valuation" : ({
    "/search": "Property search", "/comparables": "Comparables", "/market": "Market insights",
    "/professionals": "Professionals", "/green-hub": "Green building",
  } as Record<string, string>)[pathname];
  return <span className="ml-auto min-w-0 text-right text-xs font-medium text-primary-fixed-dim md:hidden">{title}</span>;
}
