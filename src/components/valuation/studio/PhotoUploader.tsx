"use client";

/* eslint-disable @next/next/no-img-element -- local blob: previews cannot use the image optimiser */
import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, Camera, ImagePlus, Star, Trash2 } from "lucide-react";
import { PHOTO_CATEGORIES, type PhotoCategory } from "@/lib/valuation/studio/types";
import { MAX_PHOTOS, addPhotos, deletePhoto, movePhoto, updatePhoto, useCasePhotos } from "./photo-store";
import styles from "./Studio.module.css";

/** Add, label and order subject photographs. They appear in the studio and in the report. */
export function PhotoUploader({ caseId }: { caseId: string }) {
  const { photos } = useCasePhotos(caseId);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const full = photos.length >= MAX_PHOTOS;

  async function add(list: FileList | File[] | null) {
    if (!list?.length) return;
    setBusy(true); setMessage("");
    try {
      const { added, rejected } = await addPhotos(caseId, Array.from(list));
      setMessage([added ? `${added} photograph${added === 1 ? "" : "s"} added.` : "", ...rejected].filter(Boolean).join(" "));
    } catch {
      setMessage("Photographs could not be saved in this browser.");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
      if (cameraRef.current) cameraRef.current.value = "";
    }
  }

  return (
    <div className={styles.uploader}>
      <div className={styles.dropZone} data-dragging={dragging || undefined} data-full={full || undefined}
        onDragOver={event => { event.preventDefault(); if (!full) setDragging(true); }} onDragLeave={() => setDragging(false)}
        onDrop={event => { event.preventDefault(); setDragging(false); if (!full) void add(event.dataTransfer.files); }}>
        <ImagePlus aria-hidden />
        <p><strong>{full ? "Photograph limit reached" : "Add photographs of the subject"}</strong><span>Front, side and rear elevations first, then the compound and interiors. Up to {MAX_PHOTOS}.</span></p>
        <div className={styles.dropActions}>
          <button type="button" className={styles.secondaryButton} disabled={busy || full} onClick={() => fileRef.current?.click()}><ImagePlus aria-hidden />{busy ? "Adding…" : "Choose photographs"}</button>
          <button type="button" className={`${styles.secondaryButton} ${styles.cameraButton}`} disabled={busy || full} onClick={() => cameraRef.current?.click()}><Camera aria-hidden />Take photo</button>
        </div>
        <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={event => void add(event.target.files)} aria-label="Choose subject photographs" />
        <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={event => void add(event.target.files)} aria-label="Take a subject photograph" />
      </div>
      {message && <p className={styles.uploadMessage} role="status">{message}</p>}
      {photos.length > 0 && <ol className={styles.photoList} aria-label="Subject photographs">
        {photos.map((photo, index) => <li key={photo.id} className={styles.photoItem} data-cover={photo.cover || undefined}>
          <div className={styles.photoThumb}>
            <img src={photo.url} alt={`${photo.category}${photo.caption ? `: ${photo.caption}` : ""}`} />
            {photo.cover && <span className={styles.coverTag}><Star aria-hidden />Cover</span>}
          </div>
          <div className={styles.photoFields}>
            <label><span>Category</span><select value={photo.category} onChange={event => void updatePhoto(caseId, photo.id, { category: event.target.value as PhotoCategory })}>{PHOTO_CATEGORIES.map(category => <option key={category}>{category}</option>)}</select></label>
            <label><span>Caption</span><input maxLength={140} defaultValue={photo.caption} placeholder="e.g. Main entrance and driveway" onBlur={event => { if (event.target.value !== photo.caption) void updatePhoto(caseId, photo.id, { caption: event.target.value }); }} /></label>
          </div>
          <div className={styles.photoTools}>
            <button type="button" className={styles.iconButton} aria-pressed={photo.cover} disabled={photo.cover} onClick={() => void updatePhoto(caseId, photo.id, { cover: true })} aria-label={`Use photograph ${index + 1} as cover`} title="Use as cover"><Star aria-hidden /></button>
            <button type="button" className={styles.iconButton} disabled={index === 0} onClick={() => void movePhoto(caseId, photo.id, -1)} aria-label={`Move photograph ${index + 1} up`} title="Move up"><ArrowUp aria-hidden /></button>
            <button type="button" className={styles.iconButton} disabled={index === photos.length - 1} onClick={() => void movePhoto(caseId, photo.id, 1)} aria-label={`Move photograph ${index + 1} down`} title="Move down"><ArrowDown aria-hidden /></button>
            <button type="button" className={styles.iconButton} onClick={() => void deletePhoto(caseId, photo.id)} aria-label={`Remove photograph ${index + 1}`} title="Remove"><Trash2 aria-hidden /></button>
          </div>
        </li>)}
      </ol>}
    </div>
  );
}
