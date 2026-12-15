"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type ReactNode, type SyntheticEvent } from "react";
import { ArrowLeft, ArrowRight, Building2, Camera, CircleAlert, Landmark, MapPinned, PlugZap, ScrollText } from "lucide-react";
import { DIGITAL_ADDRESS, LOCALITIES, TIERS, getLocality, hubAccess } from "@/lib/valuation/studio/localities";
import { sanitizeCase } from "@/lib/valuation/studio/validate";
import type { BuildForm, Condition, Furnishing, RoadAccess, Specification, StudioCase, TenureKind, TitleKind } from "@/lib/valuation/studio/types";
import { PhotoUploader } from "./PhotoUploader";
import { saveStudioCase } from "./studio-store";
import styles from "./Studio.module.css";

type Tri = boolean | null;
const PURPOSES = ["Mortgage / loan security", "Sale", "Purchase", "Insurance", "Probate / estate", "Financial reporting", "Market valuation"];
/** Same property types as the listings, so subject and comparables read alike. */
const TYPES = ["House", "Villa", "Townhouse", "Bungalow", "Duplex", "Mansion", "Apartment", "Compound House"];
const newId = () => `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
const text = (value: number | null | undefined) => value === null || value === undefined ? "" : String(value);

function initial(existing?: StudioCase) {
  const s = existing?.subject;
  const today = new Date().toISOString().slice(0, 10);
  return {
    purpose: existing?.purpose ?? PURPOSES[0], client: existing?.client ?? "", valuationDate: existing?.valuationDate ?? today,
    address: s?.address ?? "", localityId: s?.localityId ?? "", digitalAddress: s?.digitalAddress ?? "",
    latitude: s && !s.coordsApproximate && s.coords ? String(s.coords[1]) : "", longitude: s && !s.coordsApproximate && s.coords ? String(s.coords[0]) : "",
    flood: (s?.floodRisk === null || s?.floodRisk === undefined ? "area" : s.floodRisk ? "yes" : "no") as "area" | "yes" | "no",
    typeLabel: s?.typeLabel ?? "House", form: (s?.form ?? "detached") as BuildForm, storeys: text(s?.storeys ?? 1),
    bedrooms: text(s?.bedrooms), bathrooms: text(s?.bathrooms), floorAreaSqm: text(s?.floorAreaSqm), plotAreaSqm: text(s?.plotAreaSqm),
    condition: (s?.condition ?? "good") as Condition, specification: (s?.specification ?? "standard") as Specification, furnishing: (s?.furnishing ?? "unfurnished") as Furnishing,
    tenure: (s?.tenure ?? "leasehold") as TenureKind, leaseYearsRemaining: text(s?.leaseYearsRemaining), title: (s?.title ?? "registered-deed") as TitleKind,
    road: (s?.road ?? "tarred") as RoadAccess, reliableWater: (s?.reliableWater ?? null) as Tri, powerBackup: (s?.powerBackup ?? null) as Tri, gated: (s?.gated ?? null) as Tri,
    boysQuarters: (s?.boysQuarters ?? null) as Tri, pool: (s?.pool ?? null) as Tri, perimeterWall: (s?.perimeterWall ?? null) as Tri,
  };
}

/** Records the subject for a new valuation, or edits an existing one when `existing` is given. */
export function NewValuationForm({ existing, onSaved }: { existing?: StudioCase; onSaved?: () => void }) {
  const router = useRouter();
  const today = new Date().toISOString().slice(0, 10);
  const [caseId] = useState(() => existing?.id ?? newId());
  const [form, setForm] = useState(() => initial(existing));
  const [errors, setErrors] = useState<string[]>([]);
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm(previous => ({ ...previous, [key]: value }));
  const locality = getLocality(form.localityId);
  const grouped = useMemo(() => ([1, 2, 3, 4, 5, 6] as const).map(tier => ({ tier, items: LOCALITIES.filter(item => item.tier === tier).sort((a, b) => a.name.localeCompare(b.name)) })), []);
  const number = (value: string) => value.trim() === "" ? null : Number(value);
  const editing = !!existing;

  function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const problems: string[] = [];
    if (!form.address.trim()) problems.push("Enter the address.");
    if (!locality) problems.push("Choose the neighbourhood.");
    if (form.bedrooms === "" || !(Number(form.bedrooms) >= 0)) problems.push("Enter the number of bedrooms.");
    if (!(Number(form.floorAreaSqm) > 0)) problems.push("Enter the floor area in sqm.");
    if (form.digitalAddress && !DIGITAL_ADDRESS.test(form.digitalAddress.trim().toUpperCase())) problems.push("Enter the digital address in the form GA-183-8164.");
    if (form.tenure === "leasehold" && form.leaseYearsRemaining && !(Number(form.leaseYearsRemaining) > 0)) problems.push("Enter the remaining lease term in years.");
    const lat = number(form.latitude);
    const lng = number(form.longitude);
    if ((lat === null) !== (lng === null) || (lat !== null && (lat < 4.5 || lat > 11.5 || lng! < -3.5 || lng! > 1.5))) problems.push("Enter both coordinates within Ghana, or leave both blank.");
    setErrors(problems);
    if (problems.length) { document.getElementById("workbench-main")?.scrollTo({ top: 0, behavior: "smooth" }); return; }
    const valuation = sanitizeCase({
      id: caseId, title: form.address.trim(), createdAt: existing?.createdAt ?? new Date().toISOString(), valuationDate: form.valuationDate, purpose: form.purpose, client: form.client,
      subject: {
        address: form.address, localityId: form.localityId, digitalAddress: form.digitalAddress, coords: lat !== null && lng !== null ? [lng, lat] : null,
        typeLabel: form.typeLabel, form: form.form, storeys: number(form.storeys), bedrooms: Number(form.bedrooms), bathrooms: number(form.bathrooms),
        floorAreaSqm: Number(form.floorAreaSqm), plotAreaSqm: number(form.plotAreaSqm), condition: form.condition, specification: form.specification,
        furnishing: form.furnishing, tenure: form.tenure, leaseYearsRemaining: form.tenure === "freehold" ? null : number(form.leaseYearsRemaining), title: form.title, road: form.road,
        reliableWater: form.reliableWater, powerBackup: form.powerBackup, gated: form.gated, boysQuarters: form.boysQuarters, pool: form.pool, perimeterWall: form.perimeterWall,
        floodRisk: form.flood === "area" ? null : form.flood === "yes", source: "Valuer's inspection",
      },
    });
    if (!valuation) { setErrors(["We couldn’t save those details. Please check the highlighted values and try again."]); return; }
    saveStudioCase(valuation);
    if (onSaved) onSaved(); else router.push(`/comparables/${valuation.id}?stage=comparables`);
  }

  const access = locality ? hubAccess(locality.coords) : null;
  return (
    <form className={editing ? styles.editForm : styles.newForm} onSubmit={submit} noValidate>
      {!editing && <header className={styles.formHead}>
        <Link className={styles.backLink} href="/comparables"><ArrowLeft aria-hidden />All valuations</Link>
        <h1>New valuation</h1>
        <p className={styles.muted}>Tell us about the home as you found it. If you haven’t confirmed something, choose “Unknown”. Honest gaps make a stronger valuation than guesses.</p>
      </header>}
      {errors.length > 0 && <div className={styles.requirements} role="alert"><p><CircleAlert aria-hidden />Check these details</p><ul>{errors.map(error => <li key={error}>{error}</li>)}</ul></div>}

      <Section icon={<ScrollText aria-hidden />} title="The brief">
        <Field label="Purpose"><select value={form.purpose} onChange={event => set("purpose", event.target.value)}>{PURPOSES.map(item => <option key={item}>{item}</option>)}</select></Field>
        <Field label="Client (optional)"><input value={form.client} maxLength={120} onChange={event => set("client", event.target.value)} placeholder="e.g. lender or owner" /></Field>
        <Field label="Date of valuation"><input type="date" value={form.valuationDate} max={today} onChange={event => set("valuationDate", event.target.value || today)} /></Field>
      </Section>

      <Section icon={<MapPinned aria-hidden />} title="Location" aside={locality && <div className={styles.localityCard}>
        <span className={styles.eyebrow}>{TIERS[locality.tier].label} area</span>
        <strong>{locality.name}</strong>
        {access && <span>{access.km.toFixed(1)} km to {access.hub}</span>}
        {locality.floodExposure && <span data-warn>Parts of this area flood. Confirm the site on inspection.</span>}
      </div>}>
        <Field label="Address" wide><input required value={form.address} maxLength={160} onChange={event => set("address", event.target.value)} placeholder="e.g. House No. 12, Palm Street, Spintex" /></Field>
        <Field label="Neighbourhood"><select required value={form.localityId} onChange={event => set("localityId", event.target.value)}><option value="">Choose a neighbourhood</option>{grouped.map(group => <optgroup key={group.tier} label={TIERS[group.tier].label}>{group.items.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</optgroup>)}</select></Field>
        <Field label="Digital address"><input value={form.digitalAddress} maxLength={14} onChange={event => set("digitalAddress", event.target.value.toUpperCase())} placeholder="GA-183-8164" /></Field>
        <Field label="Latitude (optional)"><input inputMode="decimal" value={form.latitude} onChange={event => set("latitude", event.target.value)} placeholder="5.6350" /></Field>
        <Field label="Longitude (optional)"><input inputMode="decimal" value={form.longitude} onChange={event => set("longitude", event.target.value)} placeholder="-0.1600" /></Field>
        <Field label="Flood exposure at the site" wide group><Segmented value={form.flood} onChange={value => set("flood", value)} options={[["area", "Not inspected"], ["no", "Not exposed"], ["yes", "Exposed"]]} /></Field>
      </Section>

      <Section icon={<Building2 aria-hidden />} title="Property specifications">
        <Field label="Property type"><select value={form.typeLabel} onChange={event => { set("typeLabel", event.target.value); if (event.target.value === "Apartment") set("form", "apartment"); if (event.target.value === "Compound House") set("form", "compound"); }}>{TYPES.map(item => <option key={item}>{item}</option>)}</select></Field>
        <Field label="Style" wide group><Segmented value={form.form} onChange={value => set("form", value)} options={[["detached", "Detached"], ["semi-detached", "Semi-detached"], ["terrace", "Terrace"], ["apartment", "Apartment"], ["compound", "Compound House"]]} /></Field>
        <Field label="Storeys"><input type="number" min={1} max={60} value={form.storeys} onChange={event => set("storeys", event.target.value)} /></Field>
        <Field label="Bedrooms"><input type="number" min={0} max={40} required value={form.bedrooms} onChange={event => set("bedrooms", event.target.value)} /></Field>
        <Field label="Bathrooms"><input type="number" min={0} max={40} value={form.bathrooms} onChange={event => set("bathrooms", event.target.value)} /></Field>
        <Field label="Size (sqm)"><input type="number" min={1} required value={form.floorAreaSqm} onChange={event => set("floorAreaSqm", event.target.value)} /></Field>
        <Field label="Plot size (sqm)" hint={<button type="button" className={styles.inlineLink} onClick={() => set("plotAreaSqm", "650")}>Standard plot (70 × 100 ft) ≈ 650 sqm</button>}><input type="number" min={1} value={form.plotAreaSqm} onChange={event => set("plotAreaSqm", event.target.value)} /></Field>
        <Field label="Condition" wide group><Segmented value={form.condition} onChange={value => set("condition", value)} options={[["new", "Newly built"], ["excellent", "Excellent"], ["good", "Good"], ["fair", "Fair"], ["poor", "Poor"], ["uncompleted", "Uncompleted"]]} /></Field>
        <Field label="Finish" wide group><Segmented value={form.specification} onChange={value => set("specification", value)} options={[["basic", "Basic"], ["standard", "Standard"], ["high", "High"], ["luxury", "Luxury"]]} /></Field>
        <Field label="Furnishing" wide group><Segmented value={form.furnishing} onChange={value => set("furnishing", value)} options={[["unfurnished", "Unfurnished"], ["semi", "Semi-Furnished"], ["furnished", "Furnished"], ["unknown", "Unknown"]]} /></Field>
      </Section>

      <Section icon={<Landmark aria-hidden />} title="Tenure & title">
        <Field label="Tenure" wide group><Segmented value={form.tenure} onChange={value => set("tenure", value)} options={[["leasehold", "Leasehold"], ["freehold", "Freehold"], ["customary", "Customary"], ["unknown", "Unknown"]]} /></Field>
        <Field label="Remaining lease term (years)" hint="Leases to non-citizens are limited to 50 years."><input type="number" min={1} max={999} disabled={form.tenure === "freehold"} value={form.leaseYearsRemaining} onChange={event => set("leaseYearsRemaining", event.target.value)} /></Field>
        <Field label="Title documents" wide group><Segmented value={form.title} onChange={value => set("title", value)} options={[["land-title-certificate", "Land Title Certificate"], ["registered-deed", "Registered deed"], ["indenture", "Indenture only"], ["allocation", "Allocation note"], ["unknown", "Unknown"]]} /></Field>
      </Section>

      <Section icon={<PlugZap aria-hidden />} title="Facilities & amenities">
        <Field label="Road access" wide group><Segmented value={form.road} onChange={value => set("road", value)} options={[["tarred", "Tarred"], ["gravel", "Gravel"], ["earth", "Earth"], ["unknown", "Unknown"]]} /></Field>
        {([["reliableWater", "Reliable water (mains with storage, or borehole)"], ["powerBackup", "Generator or solar backup"], ["gated", "Gated estate"], ["boysQuarters", "Boys' quarters"], ["pool", "Swimming pool"], ["perimeterWall", "Perimeter wall & gate"]] as const).map(([key, label]) =>
          <Field key={key} label={label} group><Segmented value={form[key] === null ? "unknown" : form[key] ? "yes" : "no"} onChange={value => set(key, value === "unknown" ? null : value === "yes")} options={[["yes", "Yes"], ["no", "No"], ["unknown", "Unknown"]]} /></Field>)}
      </Section>

      <section className={styles.formSection}>
        <h2><Camera aria-hidden />Photographs</h2>
        <PhotoUploader caseId={caseId} />
      </section>

      <div className={styles.formActions}>
        {editing ? <button type="button" className={styles.secondaryButton} onClick={onSaved}>Cancel</button> : <Link className={styles.secondaryButton} href="/comparables">Cancel</Link>}
        <button type="submit" className={styles.primaryButton}>{editing ? "Save changes" : "Find comparables"}{!editing && <ArrowRight aria-hidden />}</button>
      </div>
    </form>
  );
}

function Section({ icon, title, children, aside }: { icon: ReactNode; title: string; children: ReactNode; aside?: ReactNode }) {
  return <section className={styles.formSection}><h2>{icon}{title}</h2><div className={styles.formBody}><div className={styles.formGrid}>{children}</div>{aside}</div></section>;
}

/** Single inputs use a wrapping label; segmented choices are a labelled group so clicking the caption selects nothing. */
function Field({ label, children, wide = false, hint, group = false }: { label: string; children: ReactNode; wide?: boolean; hint?: ReactNode; group?: boolean }) {
  if (group) return <div className={styles.formField} data-wide={wide || undefined} role="group" aria-label={label}><span>{label}</span>{children}{hint && <small>{hint}</small>}</div>;
  return <label className={styles.formField} data-wide={wide || undefined}><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}

function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (value: T) => void; options: [T, string][] }) {
  return <span className={styles.segmented} role="radiogroup">{options.map(([option, label]) => <button key={option} type="button" role="radio" aria-checked={value === option} onClick={() => onChange(option)}>{label}</button>)}</span>;
}
