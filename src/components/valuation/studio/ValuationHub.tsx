"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight, BedDouble, Building2, CalendarDays, ClipboardList, FilePlus2, FileSearch, Landmark, MapPin, Ruler, Scale, Search, ShieldCheck, Sparkles } from "lucide-react";
import { TIERS, getLocality } from "@/lib/valuation/studio/localities";
import { REPORTED_SALES } from "@/lib/valuation/studio/pool";
import type { StudioCase } from "@/lib/valuation/studio/types";
import { formatMoney, formatRecordDate } from "../valuation-format";
import { TierBadge } from "./studio-ui";
import { useStudioCases, useStudioDraftSummary } from "./studio-store";
import styles from "./Studio.module.css";

const STEPS = [
  { title: "Comparables", text: "Browse reported sales and live asking prices side by side with your subject." },
  { title: "Basket", text: "Keep the three or more that best match location, class and size." },
  { title: "Analysis", text: "Review suggested Ghana-specific adjustments, and override them with reasons." },
  { title: "Rationale", text: "Start from a draft written from your analysis, then make it your own." },
  { title: "Valuation", text: "Set market value and forced sale value against the indicated range." },
  { title: "Submit", text: "Export a PDF recalculated on the server, with every assumption shown." },
];

export function ValuationHub({ listingCount, localityCount }: { listingCount: number; localityCount: number }) {
  const { cases } = useStudioCases();
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const visible = cases.filter(item => `${item.title} ${item.subject.address} ${getLocality(item.subject.localityId)?.name ?? ""} ${item.client} ${item.purpose}`.toLowerCase().includes(needle));

  return (
    <div className={styles.hub}>
      <header className={styles.hubHero}>
        <div>
          <p className={styles.heroEyebrow}><Sparkles aria-hidden />Valuation studio · Greater Accra</p>
          <h1>Value with evidence, <em>adjusted for Accra.</em></h1>
          <p className={styles.heroLead}>Compare the subject with reported sales and live listings, apply adjustments built around how Ghanaian property is priced (neighbourhood class, title, lease and services), then reconcile with every step shown.</p>
          <div className={styles.heroActions}>
            <Link className={styles.primaryButton} href="/comparables/new"><FilePlus2 aria-hidden />New valuation</Link>
            <Link className={styles.ghostButton} href={`/comparables/${cases[0]?.id ?? "gbawe-2024"}?stage=comparables`}>Explore the Gbawe example<ArrowRight aria-hidden /></Link>
          </div>
        </div>
        <dl className={styles.heroStats}>
          <div><dt>Reported sales</dt><dd>{REPORTED_SALES.length}</dd></div>
          <div><dt>Live asking prices</dt><dd>{listingCount}</dd></div>
          <div><dt>Mapped neighbourhoods</dt><dd>{localityCount}</dd></div>
          <div><dt>Adjustment factors</dt><dd>23</dd></div>
        </dl>
      </header>

      <ol className={styles.stepStrip} aria-label="How a valuation works">{STEPS.map((step, index) => <li key={step.title}><span>{String(index + 1).padStart(2, "0")}</span><strong>{step.title}</strong><p>{step.text}</p></li>)}</ol>

      <section className={styles.hubSection} aria-labelledby="cases-heading">
        <div className={styles.hubSectionHead}>
          <div><h2 id="cases-heading">Your valuations</h2><p className={styles.muted}>Cases are saved in this browser. Export a working copy to keep a record.</p></div>
          <label className={styles.searchField}><Search aria-hidden /><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search address, area or client" aria-label="Search valuations" /></label>
        </div>
        <div className={styles.caseGrid}>
          <Link href="/comparables/new" className={styles.newCaseCard}><FilePlus2 aria-hidden /><strong>Start a new valuation</strong><span>Describe the subject. We&apos;ll find and rank the evidence.</span></Link>
          {visible.map(item => <CaseCard key={item.id} valuation={item} />)}
        </div>
        {visible.length === 0 && <p className={styles.muted}>No valuations match “{query}”.</p>}
      </section>

      <section className={styles.methodGrid} aria-label="What the model accounts for">
        <article><Building2 aria-hidden /><h3>Neighbourhood class first</h3><p>Six market classes, from Prime enclaves to the peri-urban fringe, plus local standing, distance to the CBD or Airport City, and flood exposure. Location leads the comparability weighting.</p></article>
        <article><Scale aria-hidden /><h3>Asking prices, treated honestly</h3><p>Listings are reduced by an editable negotiation margin (7% prime, 10% elsewhere), weighted below reported sales, and always labelled as asking evidence.</p></article>
        <article><Landmark aria-hidden /><h3>Title & lease</h3><p>Land Title Certificate, registered deed, indenture or allocation note, and unexpired lease valued by years&apos; purchase, so a short lease counts and a long one barely does.</p></article>
        <article><ShieldCheck aria-hidden /><h3>Services that move value</h3><p>Road access, reliable water, power backup, gated estates, boys&apos; quarters and walls. Facts a listing does not state are never assumed.</p></article>
      </section>

      <Link className={styles.linkRow} href="/comparables?stage=comparables"><FileSearch aria-hidden /><span>Gbawe source reconstruction<small>The 2024 report&apos;s original arithmetic, page references and discrepancies, kept unchanged for audit</small></span><ArrowRight aria-hidden /></Link>
    </div>
  );
}

function CaseCard({ valuation }: { valuation: StudioCase }) {
  const summary = useStudioDraftSummary(valuation.id, valuation.builtIn ? REPORTED_SALES.length : 0);
  const subject = valuation.subject;
  const locality = getLocality(subject.localityId);
  const cover = subject.photos[0];
  return (
    <article className={styles.caseCard}>
      <div className={styles.caseCover}>
        {cover ? <Image src={cover.src} alt={cover.alt} fill sizes="(max-width: 767px) 100vw, 360px" quality={90} loading={valuation.builtIn ? "eager" : "lazy"} /> : <div className={styles.casePlaceholder}><MapPin aria-hidden /><span>{locality?.name ?? "Greater Accra"}</span></div>}
        <span className={styles.caseTag}>{valuation.builtIn ? "Reference case" : valuation.purpose}</span>
      </div>
      <div className={styles.caseBody}>
        <h3>{valuation.title}</h3>
        <p className={styles.caseLocation}><TierBadge localityId={subject.localityId} />{locality ? `${locality.name} · ${TIERS[locality.tier].label}` : "Unmapped locality"}</p>
        <ul className={styles.caseFacts}><li><BedDouble aria-hidden />{subject.bedrooms} bed</li>{subject.floorAreaSqm && <li><Ruler aria-hidden />{subject.floorAreaSqm} m²</li>}<li><CalendarDays aria-hidden />{formatRecordDate(valuation.valuationDate)}</li></ul>
        <div className={styles.caseStatus}>
          <span><ClipboardList aria-hidden />{summary.count} in basket</span>
          <strong>{summary.opinion !== null ? formatMoney(summary.opinion) : valuation.builtIn ? "Source: GHS 1,212,000" : "Not yet valued"}</strong>
        </div>
        <Link className={styles.primaryButton} href={`/comparables/${valuation.id}?stage=${summary.count >= 3 ? "analysis" : "comparables"}`}>{summary.savedAt ? "Continue" : "Open valuation"}<ArrowRight aria-hidden /></Link>
      </div>
    </article>
  );
}
