"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ArrowDownToLine, ArrowRight, Bath, BedDouble, Camera, ChevronDown, FileText, LibraryBig, MapPin, Ruler, Search, SearchX, UserRound } from "lucide-react";
import { MobileSheet } from "@/components/ui/MobileSheet";
import type { ValuationPropertyRecord } from "@/lib/valuation/property-records";
import { formatMoney, formatRecordDate } from "./valuation-format";
import styles from "./ComparablesHub.module.css";

type StatusFilter = "all" | "valued" | "sold";
type PropertyPanel = { kind: "details" | "photos"; record: ValuationPropertyRecord } | null;

export function ComparablesHub({ records }: { records: ValuationPropertyRecord[] }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [panel, setPanel] = useState<PropertyPanel>(null);
  const normalisedQuery = query.trim().toLowerCase();
  const results = records.filter(record => (status === "all" || record.kind === status) &&
    `${record.address} ${record.digitalAddress} ${record.valuer} ${record.type}`.toLowerCase().includes(normalisedQuery));
  const filtered = !!normalisedQuery || status !== "all";
  function clearFilters() { setQuery(""); setStatus("all"); }

  return (
    <div className={styles.workspace}>
      <header className={styles.header}>
        <div><p className={styles.eyebrow}><span aria-hidden />YOUR PROPERTY LIBRARY</p><h1>Comparable <em>properties</em></h1><p className={styles.intro}>Your added properties, ready to review.</p></div>
        <span className={styles.libraryCount}><LibraryBig aria-hidden /><strong>{records.length}</strong>{records.length === 1 ? "property" : "properties"}</span>
      </header>

      <section className={styles.searchPanel} aria-label="Find an added property">
        <label className={styles.search}><Search aria-hidden /><span><span>Search your library</span><input aria-label="Search added properties" value={query} onChange={event => setQuery(event.target.value)} placeholder="Address, digital address or valuer…" enterKeyHint="search" /></span></label>
        <label className={styles.statusFilter}><span>Record status</span><select aria-label="Record status" value={status} onChange={event => setStatus(event.target.value as StatusFilter)}><option value="all">All records</option><option value="valued">Valued</option><option value="sold">Sold</option></select><ChevronDown aria-hidden /></label>
        {filtered && results.length > 0 && <button type="button" className={styles.clearButton} onClick={clearFilters}>Clear filters</button>}
      </section>

      <div className={styles.resultsHeading}><h2>Added properties</h2><p aria-live="polite" aria-atomic="true">{results.length} {results.length === 1 ? "property" : "properties"}{filtered ? " found" : " in your library"}</p></div>

      <div className={styles.records}>{results.map(record => (
        <article key={record.id} className={styles.propertyCard} aria-label={record.address}>
          <div className={styles.visual}>
            <button type="button" className={styles.cover} aria-label="View property photographs" onClick={() => setPanel({ kind: "photos", record })}>
              {record.photos[0] && <Image src={record.photos[0].src} alt={record.photos[0].alt} fill quality={90} sizes="(max-width: 767px) calc(100vw - 32px), (max-width: 1100px) 260px, 320px" loading="eager" />}
              <span className={styles.photoCount}><Camera aria-hidden />{record.photos.length} photos</span>
            </button>
            <button type="button" className={styles.photoLink} onClick={() => setPanel({ kind: "photos", record })}>View photographs<ArrowRight aria-hidden /></button>
          </div>

          <div className={styles.propertyContent}>
            <div className={styles.propertyKicker}><span className={styles.recordStatus}><span aria-hidden />{record.kind === "valued" ? "Valued" : "Sold"}</span><span>{record.storey} house</span></div>
            <h3>{record.address}</h3>
            <p className={styles.location}><MapPin aria-hidden />{record.digitalAddress} · Greater Accra</p>
            <ul className={styles.keyFacts} aria-label="Property highlights"><li><BedDouble aria-hidden /><strong>{record.bedrooms}</strong> beds</li><li><Bath aria-hidden /><strong>{record.bathrooms}</strong> baths</li><li><Ruler aria-hidden /><strong>{record.floorAreaSqm}</strong> m²</li></ul>
            <dl className={styles.propertyFacts}><div><dt>Plot area</dt><dd>{record.plotAreaSqm} m²</dd></div><div><dt>Unexpired lease</dt><dd>{record.leaseYearsRemaining} years</dd></div></dl>
            <button type="button" className={styles.detailsButton} onClick={() => setPanel({ kind: "details", record })}>Property details<ArrowRight aria-hidden /></button>
          </div>

          <aside className={styles.valuePane} aria-label="Recorded valuation">
            <div className={styles.priceBlock}><span>{record.kind === "valued" ? "Source valuation" : "Recorded sale price"}</span><strong>{formatMoney(record.sourceValue)}</strong><small>Historical source {record.kind === "valued" ? "opinion" : "record"}</small></div>
            <dl className={styles.recordMeta}><div><dt>Date valued / sold</dt><dd>{formatRecordDate(record.recordDate)}</dd></div><div><dt>Valuer / agent</dt><dd><UserRound aria-hidden />{record.valuer}</dd></div></dl>
            <div className={styles.actions}><Link href="/comparables?stage=valuation" className={styles.primary}>Open valuation<ArrowRight aria-hidden /></Link><a href="/api/valuation/report" className={styles.reportLink}><FileText aria-hidden />View reference report</a></div>
          </aside>
        </article>
      ))}</div>

      {results.length === 0 && <section className={styles.empty}><span className={styles.emptyIcon}><SearchX aria-hidden /></span><h3>No properties found</h3><p>Try another address or valuer, or clear your filters.</p><button type="button" className={styles.primary} onClick={clearFilters}>Clear filters</button></section>}

      <MobileSheet open={panel !== null} onClose={() => setPanel(null)} title={panel?.kind === "photos" ? "Property photographs" : "Property details"}>
        {panel && <div className={styles.sheetContent}>
          {panel.kind === "photos" ? <div className={styles.gallery}>{panel.record.photos.map(photo => <figure key={photo.src}><Image src={photo.src} alt={photo.alt} width={737} height={523} quality={90} sizes="(max-width:767px) 90vw, 460px" /><figcaption>{photo.caption}<a href={photo.originalSrc ?? photo.src} target="_blank" rel="noreferrer">View full original photograph<ArrowRight aria-hidden /></a></figcaption></figure>)}</div> : <>
            <p className={styles.sheetEyebrow}>ADDED PROPERTY</p><h3>{panel.record.address}</h3><p className={styles.sheetAddress}><MapPin aria-hidden />{panel.record.digitalAddress}</p>
            <dl className={styles.detailRows}><div><dt>Property type</dt><dd>{panel.record.storey} house</dd></div><div><dt>Bedrooms / bathrooms</dt><dd>{panel.record.bedrooms} / {panel.record.bathrooms}</dd></div><div><dt>Main building</dt><dd>{panel.record.floorAreaSqm} m²</dd></div><div><dt>Reported plot area</dt><dd>{panel.record.plotAreaSqm} m²</dd></div><div><dt>Reported unexpired lease</dt><dd>{panel.record.leaseYearsRemaining} years</dd></div><div><dt>Source valuation</dt><dd>{formatMoney(panel.record.sourceValue)}</dd></div><div><dt>Date valued / sold</dt><dd>{formatRecordDate(panel.record.recordDate)} · {panel.record.kind === "valued" ? "Valued" : "Sold"}</dd></div><div><dt>Valuer / agent</dt><dd>{panel.record.valuer}</dd></div><div><dt>Inspection date</dt><dd>{formatRecordDate(panel.record.inspectionDate)}</dd></div></dl>
            <div className={styles.sourceCard}><FileText aria-hidden /><div><strong>Source report</strong><p>{panel.record.sourceFilename}</p><a href="/api/valuation/report">Reference valuation PDF<ArrowDownToLine aria-hidden /></a></div></div><p className={styles.sourceNote}>The report records the historical valuation, its assumptions and source limitations.</p>
          </>}
        </div>}
      </MobileSheet>
    </div>
  );
}
