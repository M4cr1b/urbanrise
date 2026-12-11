"use client";

/* eslint-disable @next/next/no-img-element -- mixes local blob: previews with listing photographs */
import { useState } from "react";
import { ImageOff } from "lucide-react";
import type { StudioPhoto } from "@/lib/valuation/studio/types";
import styles from "./Studio.module.css";

/** One side of the comparison: a large view with a thumbnail strip. */
function Pane({ title, subtitle, photos }: { title: string; subtitle: string; photos: StudioPhoto[] }) {
  const [index, setIndex] = useState(0);
  const current = photos[Math.min(index, photos.length - 1)];
  return (
    <section className={styles.comparePane} aria-label={title}>
      <header><span className={styles.eyebrow}>{title}</span><strong>{subtitle}</strong></header>
      {current ? <figure className={styles.compareMain}>
        <img src={current.src} alt={current.alt} />
        {(current.category || current.caption) && <figcaption>{[current.category, current.caption].filter(Boolean).join(" · ")}</figcaption>}
      </figure> : <div className={`${styles.compareMain} ${styles.noPhoto}`}><ImageOff aria-hidden /><span>No photographs</span></div>}
      {photos.length > 1 && <div className={styles.compareThumbs} role="group" aria-label={`${title} photographs`}>
        {photos.map((photo, position) => <button key={photo.src} type="button" aria-pressed={position === index} aria-label={`Show photograph ${position + 1}`} onClick={() => setIndex(position)}><img src={photo.src} alt="" /></button>)}
      </div>}
    </section>
  );
}

/** Subject and comparable side by side, for judging condition, finish and setting by eye. */
export function PhotoCompare({ subject, subjectLabel, comparable, comparableLabel }: { subject: StudioPhoto[]; subjectLabel: string; comparable: StudioPhoto[]; comparableLabel: string }) {
  return (
    <div className={styles.compare}>
      <Pane title="Subject" subtitle={subjectLabel} photos={subject} />
      <Pane title="Comparable" subtitle={comparableLabel} photos={comparable} />
    </div>
  );
}
