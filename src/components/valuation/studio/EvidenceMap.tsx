"use client";

import { useMemo, useState } from "react";
import { Check, Plus } from "lucide-react";
import { BUSINESS_HUBS, getLocality } from "@/lib/valuation/studio/localities";
import type { ComparableAnalysis, StudioProperty } from "@/lib/valuation/studio/types";
import { ComparabilityMeter, EvidenceBadge, distanceText, money } from "./studio-ui";
import styles from "./Studio.module.css";

const SIZE = 560;
const CENTRE = SIZE / 2;
const RADIUS = SIZE / 2 - 34;
const RING_STEPS = [1, 2, 5, 10, 15, 20, 30, 50];

/** Kilometre offsets from the subject on a local equirectangular projection (fine at city scale). */
function offset(origin: [number, number], point: [number, number]) {
  const x = (point[0] - origin[0]) * 111.32 * Math.cos(origin[1] * Math.PI / 180);
  const y = (point[1] - origin[1]) * 110.57;
  return { x, y };
}

export function EvidenceMap({ subject, items, analyses, selected, onToggle, onDetails }: { subject: StudioProperty; items: StudioProperty[]; analyses: Map<string, ComparableAnalysis>; selected: Set<string>; onToggle: (id: string) => void; onDetails: (id: string) => void }) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const origin = subject.coords;

  const layout = useMemo(() => {
    if (!origin) return null;
    const located = items.filter(item => item.coords).map(item => ({ item, ...offset(origin, item.coords!) }));
    const furthest = Math.max(2, ...located.map(point => Math.hypot(point.x, point.y)));
    const extent = RING_STEPS.find(step => step >= furthest * 1.08) ?? furthest * 1.1;
    const scale = RADIUS / extent;
    // Listings share neighbourhood centres; fan identical positions out on a small spiral so each stays clickable.
    const seen = new Map<string, number>();
    const points = located.map(point => {
      const key = `${point.x.toFixed(2)},${point.y.toFixed(2)}`;
      const index = seen.get(key) ?? 0;
      seen.set(key, index + 1);
      const angle = index * 2.4; // golden-angle sunflower packing
      const spread = index === 0 ? 0 : 5.5 * Math.sqrt(index);
      return { ...point, px: CENTRE + point.x * scale + Math.cos(angle) * spread, py: CENTRE - point.y * scale + Math.sin(angle) * spread };
    });
    const rings = RING_STEPS.filter(step => step < extent).slice(-3).concat(extent).filter((step, index, all) => all.indexOf(step) === index);
    const hubs = BUSINESS_HUBS.map(hub => { const o = offset(origin, hub.coords); return { ...hub, px: CENTRE + o.x * scale, py: CENTRE - o.y * scale }; })
      .filter(hub => Math.hypot(hub.px - CENTRE, hub.py - CENTRE) <= RADIUS + 6);
    return { points, rings, scale, extent, hubs, unlocated: items.length - located.length };
  }, [items, origin]);

  if (!origin || !layout) return <div className={styles.emptyBoard}><h3>Pin your home to see the map</h3><p>Choose its neighbourhood under The home &amp; brief, and the comparables will gather around it here.</p></div>;
  const active = layout.points.find(point => point.item.id === activeId);
  const activeAnalysis = active ? analyses.get(active.item.id) : undefined;

  return (
    <div className={styles.mapWrap}>
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className={styles.mapSvg} role="img" aria-label={`Map of ${layout.points.length} comparables around your home, up to ${layout.extent} km away`}>
        <defs>
          <radialGradient id="map-glow"><stop offset="0%" stopColor="var(--color-primary-fixed)" stopOpacity=".55" /><stop offset="100%" stopColor="var(--color-primary-fixed)" stopOpacity="0" /></radialGradient>
        </defs>
        <circle cx={CENTRE} cy={CENTRE} r={RADIUS} className={styles.mapDisc} />
        {layout.rings.map(ring => <g key={ring}>
          <circle cx={CENTRE} cy={CENTRE} r={ring * layout.scale} className={styles.mapRing} />
          <text x={CENTRE + 4} y={CENTRE - ring * layout.scale + 13} className={styles.mapRingLabel}>{ring} km</text>
        </g>)}
        <line x1={CENTRE - RADIUS} y1={CENTRE} x2={CENTRE + RADIUS} y2={CENTRE} className={styles.mapAxis} />
        <line x1={CENTRE} y1={CENTRE - RADIUS} x2={CENTRE} y2={CENTRE + RADIUS} className={styles.mapAxis} />
        <text x={CENTRE} y={22} textAnchor="middle" className={styles.mapCompass}>N</text>
        <circle cx={CENTRE} cy={CENTRE} r={46} fill="url(#map-glow)" />
        {layout.points.map(({ item, px, py }) => {
          const analysis = analyses.get(item.id)!;
          const isSelected = selected.has(item.id);
          return <g key={item.id} transform={`translate(${px} ${py})`} className={styles.mapPoint} data-kind={item.kind} data-selected={isSelected || undefined} data-active={item.id === activeId || undefined} data-usable={analysis.usable || undefined}
            tabIndex={0} role="button" aria-label={`${item.address}, ${money(item.price)}, comparability ${analysis.comparability}${isSelected ? ", shortlisted" : ""}`}
            onClick={() => setActiveId(item.id)} onKeyDown={event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setActiveId(item.id); } }}>
            {isSelected && <circle r={13} className={styles.mapSelectedRing} />}
            <circle r={4 + analysis.comparability / 18} />
          </g>;
        })}
        {/* Hubs are drawn above the evidence so their labels stay legible inside dense clusters. */}
        <g className={styles.mapHubLayer}>{layout.hubs.map(hub => <g key={hub.id} transform={`translate(${hub.px} ${hub.py})`}>
          <rect x={-6} y={-6} width={12} height={12} transform="rotate(45)" className={styles.mapHub} />
          <text y={-12} textAnchor="middle" className={styles.mapHubLabel}>{hub.name}</text>
        </g>)}</g>
        <g transform={`translate(${CENTRE} ${CENTRE})`} className={styles.mapSubject}><circle r={11} /><path d="M-4.5 1 0-4 4.5 1v4h-9z" /></g>
      </svg>

      <div className={styles.mapSide}>
        {active && activeAnalysis ? <div className={styles.mapCard}>
          <EvidenceBadge kind={active.item.kind} />
          <h3>{active.item.address}</h3>
          <p className={styles.muted}>{getLocality(active.item.localityId)?.name ?? "Neighbourhood not recognised"} · {distanceText(activeAnalysis.distanceKm, activeAnalysis.sameLocality)} · {active.item.bedrooms} bed</p>
          <dl><div><dt>Price</dt><dd>{money(active.item.price)}</dd></div><div><dt>Adjusted</dt><dd>{money(activeAnalysis.adjustedPrice)}</dd></div></dl>
          <ComparabilityMeter value={activeAnalysis.comparability} />
          {!activeAnalysis.usable && <p className={styles.blocked}>{activeAnalysis.blockers[0]}</p>}
          <div className={styles.mapCardActions}>
            <button type="button" className={styles.secondaryButton} onClick={() => onDetails(active.item.id)}>Details</button>
            <button type="button" className={styles.primaryButton} disabled={!selected.has(active.item.id) && !activeAnalysis.usable} onClick={() => onToggle(active.item.id)}>{selected.has(active.item.id) ? <><Check aria-hidden />Shortlisted</> : <><Plus aria-hidden />Add to shortlist</>}</button>
          </div>
        </div> : <div className={styles.mapCard}><h3>Tap a home on the map</h3><p className={styles.muted}>The bigger the dot, the closer the match to your home.</p></div>}
        <ul className={styles.mapLegend}>
          <li><span data-kind="subject" />Your home</li>
          <li><span data-kind="reported-sale" />Reported sale</li>
          <li><span data-kind="asking" />Asking price</li>
          <li><span data-kind="hub" />Business hub</li>
        </ul>
        {layout.unlocated > 0 && <p className={styles.filterNote}>{layout.unlocated} comparable{layout.unlocated === 1 ? " has" : "s have"} no location and {layout.unlocated === 1 ? "is" : "are"} not shown.</p>}
      </div>
    </div>
  );
}
