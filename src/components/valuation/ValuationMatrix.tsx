"use client";

import Image from "next/image";
import { Camera, Check, ChevronDown, ImageOff, Plus } from "lucide-react";
import type { ReactNode } from "react";
import type { ValuationCase, ValuationEvidence, ValuationPhoto } from "@/lib/valuation/types";
import { formatMoney, formatRecordDate, recordKind, valuerAgent } from "./valuation-format";
import styles from "./ValuationWorkspace.module.css";

interface MatrixProps {
  caseData: ValuationCase;
  comparables: ValuationEvidence[];
  selectedIds: string[];
  mobileId: string;
  onToggle: (id: string) => void;
  onDetails: (id: string) => void;
  onPhotos: (id: string) => void;
}

export function ValuationMatrix({ caseData, comparables, selectedIds, mobileId, onToggle, onDetails, onPhotos }: MatrixProps) {
  const subject = caseData.subject;
  const rows: { label: string; subject: ReactNode; comparable: (item: ValuationEvidence) => ReactNode; group?: boolean }[] = [
    { label: "Date valued / sold", subject: <DatedRecord date={caseData.source.opinionDate} />, comparable: item => <DatedRecord date={item.transactionDate} evidence={item} /> },
    { label: "Property type", group: true, subject: "House", comparable: () => "House" },
    { label: "Bedrooms", subject: subject.bedrooms, comparable: item => item.bedrooms },
    { label: "Floor area", subject: `${subject.floorAreaSqm} m²`, comparable: item => `${item.floorAreaSqm} m²` },
    { label: "Plot area", subject: `${subject.plotAreaSqm} m²`, comparable: item => `${item.plotAreaSqm} m²` },
    { label: "Unexpired lease", group: true, subject: `${subject.leaseYearsRemaining} years`, comparable: item => `${item.leaseYearsRemaining} years` },
    { label: "Valuer / agent", subject: valuerAgent(caseData), comparable: item => valuerAgent(caseData, item) },
  ];

  return (
    <div className={styles.matrixScroller} role="region" aria-label="Property comparison" tabIndex={0}>
      <table className={styles.matrixTable} aria-label="Comparable property comparison">
        <caption className="sr-only">Subject property and comparable records. The subject column stays fixed when scrolling. Dates identify a valuation or reported sale.</caption>
        <thead>
          <tr>
            <th scope="col" className={`${styles.addressCell} ${styles.subjectColumn}`} data-record-id="subject">
              <span className={styles.columnTag}>Subject property</span><span className={styles.address}>{subject.address}</span><span className={styles.headerPrice}><small>Value / sale price</small><strong>{formatMoney(caseData.source.opinionValue)}</strong></span>
            </th>
            {comparables.map(item => <th scope="col" key={item.id} className={styles.addressCell} data-record-id={item.id} data-mobile-active={item.id === mobileId}>
              <span className={styles.columnTag}>Comparable {item.id}</span><span className={styles.address}>{item.address}</span><span className={styles.headerPrice}><small>Value / sale price</small><strong>{formatMoney(item.price)}</strong></span>
            </th>)}
          </tr>
          <tr className={styles.photoRow}>
            <td className={styles.subjectColumn} data-record-id="subject"><Photo photos={subject.images} id="subject" onPhotos={onPhotos} /></td>
            {comparables.map(item => <td key={item.id} data-record-id={item.id} data-mobile-active={item.id === mobileId}><Photo photos={item.images} id={item.id} onPhotos={onPhotos} /></td>)}
          </tr>
          <tr className={styles.actionRow}>
            <td className={styles.subjectColumn} data-record-id="subject"><button type="button" className={styles.columnDetails} onClick={() => onDetails("subject")} aria-label="Subject property details">Property details<ChevronDown aria-hidden /></button></td>
            {comparables.map(item => {
              const selected = selectedIds.includes(item.id);
              return <td key={item.id} data-record-id={item.id} data-mobile-active={item.id === mobileId}><div className={styles.columnActions}>
                <button type="button" className={styles.columnDetails} aria-label={`${item.id} property details`} onClick={() => onDetails(item.id)}>Details<ChevronDown aria-hidden /></button>
                <button type="button" className={styles.selectButton} data-selected={selected} aria-pressed={selected} aria-label={`${selected ? "Remove" : "Add"} ${item.id} ${selected ? "from" : "to"} basket`} onClick={() => onToggle(item.id)} title={selected ? "Remove from basket" : "Add to basket"}>{selected ? <Check aria-hidden /> : <Plus aria-hidden />}</button>
              </div></td>;
            })}
          </tr>
        </thead>
        <tbody>{rows.map(row => <tr key={row.label} data-group={row.group}>
          <th scope="row" className={styles.subjectColumn} data-record-id="subject"><Fact label={row.label}>{row.subject}</Fact></th>
          {comparables.map(item => <td key={item.id} data-record-id={item.id} data-mobile-active={item.id === mobileId}><Fact label={row.label}>{row.comparable(item)}</Fact></td>)}
        </tr>)}</tbody>
      </table>
    </div>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) { return <div className={styles.fact}><span>{label}</span><span>{children}</span></div>; }
function DatedRecord({ date, evidence }: { date: string; evidence?: ValuationEvidence }) { const kind = recordKind(evidence); return <span className={styles.datedRecord}><span>{formatRecordDate(date)}</span><small data-kind={kind}>{kind}</small></span>; }
function Photo({ photos, id, onPhotos }: { photos: ValuationPhoto[]; id: string; onPhotos: (id: string) => void }) {
  if (!photos.length) return <div className={`${styles.matrixPhoto} ${styles.photoMissing}`} aria-label={`No photograph provided for ${id}`}><ImageOff aria-hidden /><span>Photo unavailable</span></div>;
  return <button type="button" className={styles.matrixPhoto} onClick={() => onPhotos(id)} aria-label={id === "subject" ? "View subject photographs" : `View ${id} photographs`}>
    <Image src={photos[0].src} alt={photos[0].alt} fill quality={90} sizes="(max-width: 767px) 45vw, 25vw" loading={id === "subject" ? "eager" : "lazy"} />
    <span className={styles.photoCount}><Camera aria-hidden />{photos.length}</span>
  </button>;
}
