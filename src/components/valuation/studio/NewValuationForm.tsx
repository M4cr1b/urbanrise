"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type ReactNode, type SyntheticEvent } from "react";
import { ArrowLeft, ArrowRight, Building2, CircleAlert, Landmark, MapPinned, PlugZap, ScrollText } from "lucide-react";
import { DIGITAL_ADDRESS, LOCALITIES, TIERS, getLocality, hubAccess } from "@/lib/valuation/studio/localities";
import { sanitizeCase } from "@/lib/valuation/studio/validate";
import type { BuildForm, Condition, Furnishing, RoadAccess, Specification, TenureKind, TitleKind } from "@/lib/valuation/studio/types";
import { saveStudioCase } from "./studio-store";
import styles from "./Studio.module.css";

type Tri = boolean | null;
const PURPOSES = ["Mortgage / loan security", "Sale", "Purchase", "Insurance", "Probate / estate", "Financial reporting", "Market valuation"];
const TYPES = ["House", "Villa", "Townhouse", "Bungalow", "Duplex", "Mansion", "Apartment", "Compound house"];

export function NewValuationForm() {
  const router = useRouter();
  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({
    purpose: PURPOSES[0], client: "", valuationDate: today,
    address: "", localityId: "", digitalAddress: "", latitude: "", longitude: "", flood: "area" as "area" | "yes" | "no",
    typeLabel: "House", form: "detached" as BuildForm, storeys: "1", bedrooms: "", bathrooms: "", floorAreaSqm: "", plotAreaSqm: "",
    condition: "good" as Condition, specification: "standard" as Specification, furnishing: "unfurnished" as Furnishing,
    tenure: "leasehold" as TenureKind, leaseYearsRemaining: "", title: "registered-deed" as TitleKind,
    road: "tarred" as RoadAccess, reliableWater: null as Tri, powerBackup: null as Tri, gated: null as Tri, boysQuarters: null as Tri, pool: null as Tri, perimeterWall: null as Tri,
  });
  const [errors, setErrors] = useState<string[]>([]);
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm(previous => ({ ...previous, [key]: value }));
  const locality = getLocality(form.localityId);
  const grouped = useMemo(() => ([1, 2, 3, 4, 5, 6] as const).map(tier => ({ tier, items: LOCALITIES.filter(item => item.tier === tier).sort((a, b) => a.name.localeCompare(b.name)) })), []);
  const number = (value: string) => value.trim() === "" ? null : Number(value);

  function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const problems: string[] = [];
    if (!form.address.trim()) problems.push("Enter the subject's address.");
    if (!locality) problems.push("Choose the neighbourhood, which drives location adjustments.");
    if (!(Number(form.bedrooms) >= 0) || form.bedrooms === "") problems.push("Enter the number of bedrooms.");
    if (!(Number(form.floorAreaSqm) > 0)) problems.push("Enter the gross floor area in m².");
    if (form.digitalAddress && !DIGITAL_ADDRESS.test(form.digitalAddress.trim().toUpperCase())) problems.push("Digital addresses look like GA-183-8164.");
    if (form.tenure === "leasehold" && form.leaseYearsRemaining && !(Number(form.leaseYearsRemaining) > 0)) problems.push("Unexpired lease must be a positive number of years.");
    const lat = number(form.latitude);
    const lng = number(form.longitude);
    if ((lat === null) !== (lng === null) || (lat !== null && (lat < 4.5 || lat > 11.5 || lng! < -3.5 || lng! > 1.5))) problems.push("Enter both coordinates within Ghana, or leave both blank.");
    setErrors(problems);
    if (problems.length) { window.scrollTo({ top: 0, behavior: "smooth" }); return; }
    const id = `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    const valuation = sanitizeCase({
      id, title: form.address.trim(), createdAt: new Date().toISOString(), valuationDate: form.valuationDate, purpose: form.purpose, client: form.client,
      subject: {
        address: form.address, localityId: form.localityId, digitalAddress: form.digitalAddress, coords: lat !== null && lng !== null ? [lng, lat] : null,
        typeLabel: form.typeLabel, form: form.form, storeys: number(form.storeys), bedrooms: Number(form.bedrooms), bathrooms: number(form.bathrooms),
        floorAreaSqm: Number(form.floorAreaSqm), plotAreaSqm: number(form.plotAreaSqm), condition: form.condition, specification: form.specification,
        furnishing: form.furnishing, tenure: form.tenure, leaseYearsRemaining: number(form.leaseYearsRemaining), title: form.title, road: form.road,
        reliableWater: form.reliableWater, powerBackup: form.powerBackup, gated: form.gated, boysQuarters: form.boysQuarters, pool: form.pool, perimeterWall: form.perimeterWall,
        floodRisk: form.flood === "area" ? null : form.flood === "yes", source: "Valuer's inspection",
      },
    });
    if (!valuation) { setErrors(["Some details could not be saved. Check the highlighted values."]); return; }
    saveStudioCase(valuation);
    router.push(`/comparables/${valuation.id}?stage=comparables`);
  }

  const access = locality ? hubAccess(locality.coords) : null;
  return (
    <form className={styles.newForm} onSubmit={submit} noValidate>
      <header className={styles.formHead}>
        <Link className={styles.backLink} href="/comparables"><ArrowLeft aria-hidden />All valuations</Link>
        <h1>New valuation</h1>
        <p className={styles.muted}>Describe the subject as inspected. Every detail you record becomes a like-for-like adjustment against the comparables. Leave a service as “Unknown” rather than guess.</p>
      </header>
      {errors.length > 0 && <div className={styles.requirements} role="alert"><p><CircleAlert aria-hidden />Check these details</p><ul>{errors.map(error => <li key={error}>{error}</li>)}</ul></div>}

      <Section icon={<ScrollText aria-hidden />} title="Instruction">
        <Field label="Purpose"><select value={form.purpose} onChange={event => set("purpose", event.target.value)}>{PURPOSES.map(item => <option key={item}>{item}</option>)}</select></Field>
        <Field label="Client (optional)"><input value={form.client} maxLength={120} onChange={event => set("client", event.target.value)} placeholder="e.g. lender or owner" /></Field>
        <Field label="Date of valuation"><input type="date" value={form.valuationDate} max={today} onChange={event => set("valuationDate", event.target.value || today)} /></Field>
      </Section>

      <Section icon={<MapPinned aria-hidden />} title="Location" aside={locality && <div className={styles.localityCard}>
        <span className={styles.eyebrow}>{TIERS[locality.tier].label} neighbourhood</span>
        <strong>{locality.name}</strong>
        <span>{locality.district} · standing {locality.reputation}/5</span>
        {access && <span>{access.km.toFixed(1)} km to {access.hub}</span>}
        <span data-warn={locality.floodExposure || undefined}>{locality.floodExposure ? "Parts of this area flood. Confirm the site on inspection." : "No recurrent flooding recorded for the area."}</span>
      </div>}>
        <Field label="Address" wide><input required value={form.address} maxLength={160} onChange={event => set("address", event.target.value)} placeholder="e.g. House No. 12, Palm Street, Spintex" /></Field>
        <Field label="Neighbourhood"><select required value={form.localityId} onChange={event => set("localityId", event.target.value)}><option value="">Choose a neighbourhood</option>{grouped.map(group => <optgroup key={group.tier} label={TIERS[group.tier].label}>{group.items.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</optgroup>)}</select></Field>
        <Field label="Ghana Post digital address"><input value={form.digitalAddress} maxLength={14} onChange={event => set("digitalAddress", event.target.value.toUpperCase())} placeholder="GA-183-8164" /></Field>
        <Field label="Latitude (optional)"><input inputMode="decimal" value={form.latitude} onChange={event => set("latitude", event.target.value)} placeholder="5.6350" /></Field>
        <Field label="Longitude (optional)"><input inputMode="decimal" value={form.longitude} onChange={event => set("longitude", event.target.value)} placeholder="-0.1600" /></Field>
        <Field label="Flood exposure at the site" wide group><Segmented value={form.flood} onChange={value => set("flood", value)} options={[["area", "Use area record"], ["no", "Not exposed"], ["yes", "Exposed"]]} /></Field>
      </Section>

      <Section icon={<Building2 aria-hidden />} title="Building">
        <Field label="Property type"><select value={form.typeLabel} onChange={event => { set("typeLabel", event.target.value); if (event.target.value === "Apartment") set("form", "apartment"); if (event.target.value === "Compound house") set("form", "compound"); }}>{TYPES.map(item => <option key={item}>{item}</option>)}</select></Field>
        <Field label="Built form" wide group><Segmented value={form.form} onChange={value => set("form", value)} options={[["detached", "Detached"], ["semi-detached", "Semi"], ["terrace", "Terrace"], ["apartment", "Apartment"], ["compound", "Compound"]]} /></Field>
        <Field label="Storeys"><input type="number" min={1} max={60} value={form.storeys} onChange={event => set("storeys", event.target.value)} /></Field>
        <Field label="Bedrooms"><input type="number" min={0} max={40} required value={form.bedrooms} onChange={event => set("bedrooms", event.target.value)} /></Field>
        <Field label="Bathrooms"><input type="number" min={0} max={40} value={form.bathrooms} onChange={event => set("bathrooms", event.target.value)} /></Field>
        <Field label="Gross floor area (m²)"><input type="number" min={1} required value={form.floorAreaSqm} onChange={event => set("floorAreaSqm", event.target.value)} /></Field>
        <Field label="Plot area (m²)" hint={<button type="button" className={styles.inlineLink} onClick={() => set("plotAreaSqm", "650")}>Standard plot, 70 × 100 ft ≈ 650 m²</button>}><input type="number" min={1} value={form.plotAreaSqm} onChange={event => set("plotAreaSqm", event.target.value)} /></Field>
        <Field label="Condition" wide group><Segmented value={form.condition} onChange={value => set("condition", value)} options={[["new", "New"], ["excellent", "Excellent"], ["good", "Good"], ["fair", "Fair"], ["poor", "Poor"], ["uncompleted", "Uncompleted"]]} /></Field>
        <Field label="Finish" wide group><Segmented value={form.specification} onChange={value => set("specification", value)} options={[["basic", "Basic"], ["standard", "Standard"], ["high", "High"], ["luxury", "Luxury"]]} /></Field>
        <Field label="Furnishing" wide group><Segmented value={form.furnishing} onChange={value => set("furnishing", value)} options={[["unfurnished", "Unfurnished"], ["semi", "Semi-furnished"], ["furnished", "Furnished"]]} /></Field>
      </Section>

      <Section icon={<Landmark aria-hidden />} title="Tenure & title">
        <Field label="Tenure" wide group><Segmented value={form.tenure} onChange={value => set("tenure", value)} options={[["leasehold", "Leasehold"], ["freehold", "Freehold"], ["customary", "Customary"], ["unknown", "Unknown"]]} /></Field>
        <Field label="Unexpired lease (years)" hint="Non-Ghanaians may hold at most 50 years (Land Act 2020)."><input type="number" min={1} max={999} disabled={form.tenure === "freehold"} value={form.leaseYearsRemaining} onChange={event => set("leaseYearsRemaining", event.target.value)} /></Field>
        <Field label="Title documentation" wide group><Segmented value={form.title} onChange={value => set("title", value)} options={[["land-title-certificate", "Land Title Certificate"], ["registered-deed", "Registered deed"], ["indenture", "Indenture only"], ["allocation", "Allocation note"], ["unknown", "Unknown"]]} /></Field>
      </Section>

      <Section icon={<PlugZap aria-hidden />} title="Services & amenities">
        <Field label="Road access" wide group><Segmented value={form.road} onChange={value => set("road", value)} options={[["tarred", "Tarred"], ["gravel", "Gravel"], ["earth", "Earth"], ["unknown", "Unknown"]]} /></Field>
        {([["reliableWater", "Reliable water (mains with storage, or borehole)"], ["powerBackup", "Generator or solar backup"], ["gated", "Gated estate"], ["boysQuarters", "Boys' quarters"], ["pool", "Swimming pool"], ["perimeterWall", "Perimeter wall & gate"]] as const).map(([key, label]) =>
          <Field key={key} label={label} group><Segmented value={form[key] === null ? "unknown" : form[key] ? "yes" : "no"} onChange={value => set(key, value === "unknown" ? null : value === "yes")} options={[["yes", "Yes"], ["no", "No"], ["unknown", "Unknown"]]} /></Field>)}
      </Section>

      <div className={styles.formActions}><Link className={styles.secondaryButton} href="/comparables">Cancel</Link><button type="submit" className={styles.primaryButton}>Find comparables<ArrowRight aria-hidden /></button></div>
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
