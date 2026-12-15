"use client";

import Image from "next/image";
import { useMemo, useState, type ReactNode } from "react";
import {
  ArrowDownUp, Bath, BedDouble, Check, ChevronDown, Columns3, Droplets, Fence, Filter, ImageOff, Lock, Map as MapIcon, MapPin,
  Plus, Ruler, Search, ShieldCheck, Sun, Waves, Warehouse, X, Route, CircleAlert,
} from "lucide-react";
import { MobileSheet } from "@/components/ui/MobileSheet";
import { getLocality } from "@/lib/valuation/studio/localities";
import type { ComparableAnalysis, StudioProperty } from "@/lib/valuation/studio/types";
import { formatRecordDate } from "../valuation-format";
import { EvidenceMap } from "./EvidenceMap";
import { ComparabilityMeter, EvidenceBadge, Pct, TierBadge, distanceText, money } from "./studio-ui";
import styles from "./Studio.module.css";

type Sort = "comparability" | "distance" | "price-asc" | "price-desc" | "recent";
type View = "columns" | "map";
interface Filters { sales: boolean; asking: boolean; radius: number | null; tier: "any" | "same" | "near"; beds: "any" | 1 | 2; usableOnly: boolean }
const DEFAULT_FILTERS: Filters = { sales: true, asking: true, radius: null, tier: "any", beds: "any", usableOnly: true };

export interface EvidenceBoardProps {
  subject: StudioProperty;
  pool: StudioProperty[];
  analyses: Map<string, ComparableAnalysis>;
  selectedIds: string[];
  basketOnly: boolean;
  onToggle: (id: string) => void;
  onDetails: (id: string) => void;
  onPhotos: (id: string) => void;
  footer: ReactNode;
}

export function EvidenceBoard({ subject, pool, analyses, selectedIds, basketOnly, onToggle, onDetails, onPhotos, footer }: EvidenceBoardProps) {
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("comparability");
  const [view, setView] = useState<View>("columns");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const subjectLocality = getLocality(subject.localityId);
  const selected = useMemo(() => new Set(selectedIds), [selectedIds]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const items = pool.filter(item => {
      const analysis = analyses.get(item.id);
      if (!analysis) return false;
      if (basketOnly) return selected.has(item.id);
      if (!filters.sales && item.kind === "reported-sale") return false;
      if (!filters.asking && item.kind === "asking") return false;
      if (filters.usableOnly && !analysis.usable && !selected.has(item.id)) return false;
      if (filters.radius !== null && (analysis.distanceKm === null || analysis.distanceKm > filters.radius)) return false;
      const locality = getLocality(item.localityId);
      if (filters.tier !== "any" && subjectLocality) {
        if (!locality) return false;
        const gap = Math.abs(locality.tier - subjectLocality.tier);
        if (filters.tier === "same" ? gap !== 0 : gap > 1) return false;
      }
      if (filters.beds !== "any" && Math.abs(item.bedrooms - subject.bedrooms) > filters.beds) return false;
      if (needle && !`${item.address} ${locality?.name ?? ""} ${item.typeLabel} ${item.agent ?? ""}`.toLowerCase().includes(needle)) return false;
      return true;
    });
    const value = (item: StudioProperty) => analyses.get(item.id)!;
    return items.sort((a, b) => {
      switch (sort) {
        case "distance": return (value(a).distanceKm ?? 999) - (value(b).distanceKm ?? 999);
        case "price-asc": return (a.price ?? 0) - (b.price ?? 0);
        case "price-desc": return (b.price ?? 0) - (a.price ?? 0);
        case "recent": return (b.priceDate ?? "9999").localeCompare(a.priceDate ?? "9999");
        default: return value(b).comparability - value(a).comparability || Number(b.kind === "reported-sale") - Number(a.kind === "reported-sale");
      }
    });
  }, [pool, analyses, basketOnly, selected, filters, query, sort, subject.bedrooms, subjectLocality]);

  const activeFilters = (Object.keys(DEFAULT_FILTERS) as (keyof Filters)[]).filter(key => filters[key] !== DEFAULT_FILTERS[key]).length;
  const filterPanel = <FilterPanel filters={filters} setFilters={setFilters} subjectTier={!!subjectLocality} />;

  return (
    <section className={styles.board} aria-label={basketOnly ? "Your shortlist" : "Comparable evidence"}>
      {!basketOnly && <aside className={styles.filterRail} aria-label="Evidence filters">{filterPanel}</aside>}
      <div className={styles.boardMain}>
        <div className={styles.boardToolbar}>
          <label className={styles.searchField}><Search aria-hidden /><input value={query} onChange={event => setQuery(event.target.value)} placeholder={basketOnly ? "Search your shortlist" : "Search address, area or agent"} aria-label="Search comparables" /></label>
          {!basketOnly && <button type="button" className={styles.filterButton} onClick={() => setFiltersOpen(true)}><Filter aria-hidden />Filters{activeFilters > 0 && <span className={styles.countBadge}>{activeFilters}</span>}</button>}
          <label className={styles.sortField}><ArrowDownUp aria-hidden /><span className="sr-only">Sort by</span><select value={sort} onChange={event => setSort(event.target.value as Sort)} aria-label="Sort comparables">
            <option value="comparability">Most comparable</option><option value="distance">Nearest</option><option value="recent">Most recent</option><option value="price-asc">Price: low to high</option><option value="price-desc">Price: high to low</option>
          </select><ChevronDown aria-hidden /></label>
          <div className={styles.viewToggle} role="group" aria-label="Evidence view">
            <button type="button" aria-pressed={view === "columns"} onClick={() => setView("columns")}><Columns3 aria-hidden />Columns</button>
            <button type="button" aria-pressed={view === "map"} onClick={() => setView("map")}><MapIcon aria-hidden />Map</button>
          </div>
          <p className={styles.resultCount} aria-live="polite"><strong>{visible.length}</strong> {basketOnly ? "shortlisted" : `of ${pool.length} shown`}</p>
        </div>

        {visible.length === 0 ? <div className={styles.emptyBoard}><CircleAlert aria-hidden /><h3>{basketOnly ? "Your shortlist is empty" : "No comparables match these filters"}</h3><p>{basketOnly ? "Head back to Compare and add at least three homes that resemble yours." : "Try a wider radius, any neighbourhood class, or include asking prices."}</p>{!basketOnly && <button type="button" className={styles.secondaryButton} onClick={() => { setFilters(DEFAULT_FILTERS); setQuery(""); }}>Reset filters</button>}</div>
          : view === "map" ? <EvidenceMap subject={subject} items={visible} analyses={analyses} selected={selected} onToggle={onToggle} onDetails={onDetails} />
            : <EvidenceColumns subject={subject} items={visible} analyses={analyses} selected={selected} onToggle={onToggle} onDetails={onDetails} onPhotos={onPhotos} />}
        {footer}
      </div>
      <MobileSheet open={filtersOpen} onClose={() => setFiltersOpen(false)} title="Narrow the comparables" footer={<button type="button" className={styles.primaryButton} onClick={() => setFiltersOpen(false)}>Show {visible.length} comparables</button>}>{filterPanel}</MobileSheet>
    </section>
  );
}

function FilterPanel({ filters, setFilters, subjectTier }: { filters: Filters; setFilters: (value: Filters) => void; subjectTier: boolean }) {
  const set = (patch: Partial<Filters>) => setFilters({ ...filters, ...patch });
  return (
    <div className={styles.filters}>
      <fieldset><legend>Evidence</legend>
        <label className={styles.checkRow}><input type="checkbox" checked={filters.sales} onChange={event => set({ sales: event.target.checked })} /><span>Reported sales</span></label>
        <label className={styles.checkRow}><input type="checkbox" checked={filters.asking} onChange={event => set({ asking: event.target.checked })} /><span>Asking prices</span></label>
        <label className={styles.checkRow}><input type="checkbox" checked={filters.usableOnly} onChange={event => set({ usableOnly: event.target.checked })} /><span>Only those usable for this valuation date</span></label>
      </fieldset>
      <fieldset><legend>Distance from your home</legend>
        <div className={styles.chipGroup}>{([null, 2, 5, 10, 20] as const).map(radius => <button key={String(radius)} type="button" aria-pressed={filters.radius === radius} onClick={() => set({ radius })}>{radius === null ? "Any" : `${radius} km`}</button>)}</div>
      </fieldset>
      <fieldset disabled={!subjectTier}><legend>Neighbourhood class</legend>
        <div className={styles.chipGroup}>{([["any", "Any"], ["same", "Same"], ["near", "± 1 class"]] as const).map(([value, label]) => <button key={value} type="button" aria-pressed={filters.tier === value} onClick={() => set({ tier: value })}>{label}</button>)}</div>
      </fieldset>
      <fieldset><legend>Bedrooms</legend>
        <div className={styles.chipGroup}>{([["any", "Any"], [1, "± 1"], [2, "± 2"]] as const).map(([value, label]) => <button key={String(value)} type="button" aria-pressed={filters.beds === value} onClick={() => set({ beds: value })}>{label}</button>)}</div>
      </fieldset>
    </div>
  );
}

interface ColumnsProps { subject: StudioProperty; items: StudioProperty[]; analyses: Map<string, ComparableAnalysis>; selected: Set<string>; onToggle: (id: string) => void; onDetails: (id: string) => void; onPhotos: (id: string) => void }

type Row = { label: string; section?: string; subject: ReactNode; cell: (item: StudioProperty, analysis: ComparableAnalysis) => ReactNode };

function factor(analysis: ComparableAnalysis, id: string) { return analysis.factors.find(entry => entry.id === id)!; }
function FactorCell({ analysis, id, icon }: { analysis: ComparableAnalysis; id: string; icon?: ReactNode }) {
  const entry = factor(analysis, id);
  return <span className={styles.factValue}>{icon}<span data-unknown={entry.unknown || undefined}>{entry.comparableValue}</span>{entry.pct !== 0 && <Pct value={entry.pct} quiet />}</span>;
}

function EvidenceColumns({ subject, items, analyses, selected, onToggle, onDetails, onPhotos }: ColumnsProps) {
  const first = analyses.get(items[0].id)!;
  const subjectValue = (id: string) => factor(first, id).subjectValue;
  const rows: Row[] = [
    { section: "Value", label: "Price", subject: <span className={styles.factValue}><strong>Being valued</strong></span>, cell: item => <span className={styles.priceCell}><strong>{money(item.price)}</strong><small>{item.kind === "asking" ? item.priceDate ? `Asking · ${formatRecordDate(item.priceDate)}` : "Asking · current listing" : `Sold · ${item.priceDate ? formatRecordDate(item.priceDate) : "date not recorded"}`}</small></span> },
    { label: "Adjusted to match your home", subject: <span className={styles.muted}>—</span>, cell: (_, analysis) => <span className={styles.priceCell}><strong>{money(analysis.adjustedPrice)}</strong><small title="Net: the overall change to the price. Gross: the total size of all adjustments, ignoring direction. The lower it is, the closer the match."><Pct value={analysis.netPct} /> net · {analysis.grossPct}% gross</small></span> },
    { label: "Comparability", subject: <span className={styles.muted}>—</span>, cell: (_, analysis) => <ComparabilityMeter value={analysis.comparability} /> },
    { section: "Location", label: "Neighbourhood", subject: <span className={styles.factValue}><TierBadge localityId={subject.localityId} />{getLocality(subject.localityId)?.name ?? "Neighbourhood not set"}</span>, cell: (item, analysis) => <span className={styles.factValue}><TierBadge localityId={item.localityId} />{getLocality(item.localityId)?.name ?? "Neighbourhood not recognised"}{factor(analysis, "tier").pct !== 0 && <Pct value={factor(analysis, "tier").pct} quiet />}</span> },
    { label: "Distance to CBD / Airport City", subject: subjectValue("access"), cell: (_, analysis) => <FactorCell analysis={analysis} id="access" /> },
    { label: "Flood exposure", subject: subjectValue("flood"), cell: (_, analysis) => <FactorCell analysis={analysis} id="flood" /> },
    { section: "Specifications", label: "Property type", subject: subjectValue("form"), cell: (_, analysis) => <FactorCell analysis={analysis} id="form" /> },
    { label: "Bedrooms", subject: <span className={styles.factValue}><BedDouble aria-hidden />{subject.bedrooms}</span>, cell: (_, analysis) => <FactorCell analysis={analysis} id="bedrooms" icon={<BedDouble aria-hidden />} /> },
    { label: "Bathrooms", subject: <span className={styles.factValue}><Bath aria-hidden />{subject.bathrooms ?? "Not recorded"}</span>, cell: (_, analysis) => <FactorCell analysis={analysis} id="bathrooms" icon={<Bath aria-hidden />} /> },
    { label: "Size", subject: <span className={styles.factValue}><Ruler aria-hidden />{subjectValue("floor")}</span>, cell: (_, analysis) => <FactorCell analysis={analysis} id="floor" icon={<Ruler aria-hidden />} /> },
    { label: "Plot size", subject: subjectValue("plot"), cell: (_, analysis) => <FactorCell analysis={analysis} id="plot" /> },
    { label: "Condition", subject: subjectValue("condition"), cell: (_, analysis) => <FactorCell analysis={analysis} id="condition" /> },
    { label: "Finish", subject: subjectValue("specification"), cell: (_, analysis) => <FactorCell analysis={analysis} id="specification" /> },
    { section: "Tenure", label: "Tenure", subject: subjectValue("lease"), cell: (_, analysis) => <FactorCell analysis={analysis} id="lease" /> },
    { label: "Title documents", subject: subjectValue("title"), cell: (_, analysis) => <FactorCell analysis={analysis} id="title" /> },
    { section: "Facilities", label: "Facilities & amenities", subject: <Amenities property={subject} />, cell: item => <Amenities property={item} /> },
    { label: "Listed by / source", subject: <span className={styles.muted}>{subject.source}</span>, cell: item => <span className={styles.sourceCell}>{item.agent ?? item.source}<small>{item.verified ? "Verified" : item.kind === "asking" ? "As advertised" : "Reported, not independently verified"}</small></span> },
  ];

  return (
    <div className={styles.columnsScroller} role="region" aria-label="Comparable columns. The subject stays fixed while you scroll." tabIndex={0}>
      <table className={styles.columns}>
        <caption className="sr-only">The subject property and each comparable, with the adjustment each difference implies.</caption>
        <thead>
          <tr>
            <th scope="col" className={styles.subjectCol}><ColumnHead property={subject} label="Subject property" onPhotos={() => onPhotos(subject.id)} onDetails={() => onDetails(subject.id)} /></th>
            {items.map(item => {
              const analysis = analyses.get(item.id)!;
              return <th scope="col" key={item.id} data-selected={selected.has(item.id) || undefined} data-usable={analysis.usable || undefined}>
                <ColumnHead property={item} analysis={analysis} selected={selected.has(item.id)} onToggle={() => onToggle(item.id)} onPhotos={() => onPhotos(item.id)} onDetails={() => onDetails(item.id)} />
              </th>;
            })}
          </tr>
        </thead>
        <tbody>{rows.map(row => <tr key={row.label} data-section={row.section ? true : undefined}>
          <th scope="row" className={styles.subjectCol}>{row.section && <span className={styles.sectionLabel}>{row.section}</span>}<span className={styles.cellLine}><span className={styles.rowLabel}>{row.label}</span><span className={styles.rowValue}>{row.subject}</span></span></th>
          {items.map(item => <td key={item.id} data-selected={selected.has(item.id) || undefined}>{row.section && <span className={styles.sectionSpacer} aria-hidden />}<span className={styles.cellLine}><span className={styles.rowLabel} aria-hidden>{row.label}</span><span className={styles.rowValue}>{row.cell(item, analyses.get(item.id)!)}</span></span></td>)}
        </tr>)}</tbody>
      </table>
    </div>
  );
}

function ColumnHead({ property, analysis, label, selected = false, onToggle, onPhotos, onDetails }: { property: StudioProperty; analysis?: ComparableAnalysis; label?: string; selected?: boolean; onToggle?: () => void; onPhotos: () => void; onDetails: () => void }) {
  const locality = getLocality(property.localityId);
  const cover = property.photos[0];
  return (
    <div className={styles.columnHead}>
      <div className={styles.columnTitle}>
        <span className={styles.columnKicker}>{label ?? <EvidenceBadge kind={property.kind} />}</span>
        <span className={styles.columnAddress}>{property.address}</span>
        <span className={styles.columnMeta}><MapPin aria-hidden />{analysis ? distanceText(analysis.distanceKm, analysis.sameLocality) : locality?.name ?? "Area unknown"}{property.digitalAddress && !analysis ? ` · ${property.digitalAddress}` : ""}</span>
      </div>
      {cover ? <button type="button" className={styles.columnPhoto} onClick={onPhotos} aria-label={`View photographs of ${property.address}`}>
        <Image src={cover.src} alt={cover.alt} fill sizes="(max-width: 767px) 58vw, 252px" quality={90} loading={analysis ? "lazy" : "eager"} unoptimized={cover.src.startsWith("blob:")} />
        <span className={styles.photoCount}>{property.photos.length} photos</span>
      </button> : <div className={`${styles.columnPhoto} ${styles.noPhoto}`}><ImageOff aria-hidden /><span>No photographs</span></div>}
      {analysis && !analysis.usable && <p className={styles.blocked}><Lock aria-hidden />{analysis.blockers[0]}</p>}
      <div className={styles.columnActions}>
        <button type="button" className={styles.menuButton} onClick={onDetails}>Details<ChevronDown aria-hidden /></button>
        {onToggle && <button type="button" className={styles.basketButton} data-selected={selected || undefined} disabled={!selected && !analysis?.usable} aria-pressed={selected} aria-label={`${selected ? "Remove" : "Add"} ${property.address} ${selected ? "from" : "to"} shortlist`} onClick={onToggle}>{selected ? <Check aria-hidden /> : <Plus aria-hidden />}</button>}
      </div>
    </div>
  );
}

const AMENITIES: { key: keyof StudioProperty; label: string; icon: ReactNode }[] = [
  { key: "reliableWater", label: "Reliable water", icon: <Droplets aria-hidden /> },
  { key: "powerBackup", label: "Power backup", icon: <Sun aria-hidden /> },
  { key: "gated", label: "Gated estate", icon: <ShieldCheck aria-hidden /> },
  { key: "boysQuarters", label: "Boys' quarters", icon: <Warehouse aria-hidden /> },
  { key: "pool", label: "Pool", icon: <Waves aria-hidden /> },
  { key: "perimeterWall", label: "Wall & gate", icon: <Fence aria-hidden /> },
];

export function Amenities({ property }: { property: StudioProperty }) {
  return <span className={styles.amenities}>
    {property.road !== "unknown" && <span data-state="yes" title={`${property.road} road`}><Route aria-hidden /><span className="sr-only">{property.road} road</span></span>}
    {AMENITIES.map(({ key, label, icon }) => {
      const value = property[key] as boolean | null;
      const state = value === null ? "unknown" : value ? "yes" : "no";
      return <span key={key} data-state={state} title={`${label}: ${value === null ? "not recorded" : value ? "yes" : "no"}`}>{icon}{state === "no" && <X className={styles.strike} aria-hidden />}<span className="sr-only">{label}: {value === null ? "not recorded" : value ? "yes" : "no"}</span></span>;
    })}
  </span>;
}
