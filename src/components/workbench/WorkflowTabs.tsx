"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { Leaf } from "lucide-react";
import { MODULES } from "@/lib/site";
import { useValuationDraft } from "@/components/valuation/valuation-draft";
import { useStudioDraftSummary } from "@/components/valuation/studio/studio-store";
import { STAGE_TITLES, STUDIO_STAGES, parseStage, type StudioStage } from "@/lib/valuation/studio/stages";

/**
 * The valuation workflow across the dark top bar: Compare, Shortlist, Adjust,
 * Explain, Value, Report, with the shortlist count as a badge.
 *
 * Shown only inside a valuation (`/comparables/<case>`). Bare `/comparables?stage=`
 * is the internal source reconstruction, reachable only when that tool is enabled.
 */
export type StageId = StudioStage;

export function WorkflowTabs() {
  const pathname = usePathname();
  const params = useSearchParams();
  const legacy = useValuationDraft();
  const studioMatch = /^\/comparables\/([a-z0-9-]+)$/.exec(pathname);
  const studioCaseId = studioMatch && studioMatch[1] !== "new" ? studioMatch[1] : null;
  const studio = useStudioDraftSummary(studioCaseId);
  const current = parseStage(params.get("stage") ?? undefined);
  const inReconstruction = pathname === "/comparables" && current !== null;
  const visible = !!studioCaseId || inReconstruction;
  const active = current ?? "comparables";
  const count = studioCaseId ? studio.count : legacy.selectedIds.length;
  const tabsRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const tabs = tabsRef.current;
    const selected = tabs?.querySelector<HTMLElement>('[aria-current="page"]');
    if (tabs && selected) tabs.scrollLeft = Math.max(0, selected.offsetLeft - tabs.clientWidth / 2 + selected.offsetWidth / 2);
  }, [active]);

  if (!visible) return null;

  return (
    <nav ref={tabsRef} aria-label="Valuation workflow" className="workflow-nav relative flex min-w-0 basis-full items-center overflow-x-auto overscroll-x-contain scrollbar-slim md:flex-1 md:basis-auto">
      {STUDIO_STAGES.map(stage => {
        const isActive = active === stage;
        const href = studioCaseId ? `/comparables/${studioCaseId}?stage=${stage}` : `/comparables?stage=${stage}`;
        return (
          <Link key={stage} href={href} aria-current={isActive ? "page" : undefined}
            className={`workflow-link flex shrink-0 items-center gap-1.5 transition-colors ${isActive ? "border-inverse-on-surface text-inverse-on-surface" : "border-transparent text-inverse-on-surface/60 hover:text-inverse-on-surface"}`}>
            {STAGE_TITLES[stage]}
            {stage === "shortlist" && count > 0 && (
              <span className="rounded-full bg-secondary-container px-1.5 py-px font-data text-[11px] font-semibold text-on-secondary-container">{count}</span>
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
  // Short names: this sits beside the brand and theme button on a 320px phone.
  const title = pathname.startsWith("/property/") ? "Home details" : pathname.startsWith("/comparables/") ? "Valuation" : ({
    [MODULES.search.href]: "Find a home", [MODULES.valuation.href]: "Valuations", [MODULES.market.href]: "Prices",
    [MODULES.professionals.href]: MODULES.professionals.shortName, [MODULES.greenHub.href]: MODULES.greenHub.shortName,
  } as Record<string, string>)[pathname];
  return <span className="ml-auto min-w-0 text-right text-xs font-medium text-primary-fixed-dim md:hidden">{title}</span>;
}
