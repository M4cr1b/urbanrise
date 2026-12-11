"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { PHOTO_CATEGORIES, type PhotoCategory, type ReportPhoto } from "@/lib/valuation/studio/types";

/**
 * Subject photographs, kept on the valuer's device in IndexedDB (localStorage is
 * too small for images). Nothing is uploaded until a report is requested, and the
 * server never stores what it receives.
 */

export interface PhotoRecord {
  id: string;
  caseId: string;
  category: PhotoCategory;
  caption: string;
  cover: boolean;
  order: number;
  width: number;
  height: number;
  blob: Blob;
  createdAt: string;
}
export interface CasePhoto extends PhotoRecord { url: string }

export const MAX_PHOTOS = 12;
const DB_NAME = "urbanrise-studio";
const STORE = "photos";
const VIEW_EDGE = 1600;
const VIEW_QUALITY = 0.82;
const MAX_INPUT_BYTES = 30 * 1024 * 1024;

let dbPromise: Promise<IDBDatabase> | null = null;
function db(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        const store = request.result.createObjectStore(STORE, { keyPath: "id" });
        store.createIndex("caseId", "caseId");
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => { dbPromise = null; reject(request.error); };
    });
  }
  return dbPromise;
}

function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  return db().then(database => new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE, mode);
    const request = work(transaction.objectStore(STORE));
    transaction.oncomplete = () => resolve(request ? request.result : undefined);
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  }));
}

const versions = new Map<string, number>();
const listeners = new Set<() => void>();
function changed(caseId: string) {
  versions.set(caseId, (versions.get(caseId) ?? 0) + 1);
  listeners.forEach(listener => listener());
}

export async function listPhotos(caseId: string): Promise<PhotoRecord[]> {
  const rows = await run<PhotoRecord[]>("readonly", store => store.index("caseId").getAll(caseId));
  return (rows ?? []).sort((a, b) => a.order - b.order);
}

/** Decode with EXIF orientation applied, scale to the long edge and re-encode as JPEG. */
export async function toJpeg(source: Blob, edge: number, quality: number): Promise<{ blob: Blob; width: number; height: number }> {
  const bitmap = await createImageBitmap(source, { imageOrientation: "from-image" });
  const scale = Math.min(1, edge / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot process images.");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/jpeg", quality));
  if (!blob) throw new Error("The image could not be converted.");
  return { blob, width, height };
}

/** Suggest a category from the order photos arrive in: elevations first, as reports present them. */
function nextCategory(existing: PhotoRecord[]): PhotoCategory {
  const used = new Set(existing.map(photo => photo.category));
  return PHOTO_CATEGORIES.find(category => !used.has(category) && category !== "Other") ?? "Other";
}

export async function addPhotos(caseId: string, files: File[]): Promise<{ added: number; rejected: string[] }> {
  const existing = await listPhotos(caseId);
  const rejected: string[] = [];
  let added = 0;
  for (const file of files) {
    if (existing.length + added >= MAX_PHOTOS) { rejected.push(`${file.name}: the limit is ${MAX_PHOTOS} photographs`); continue; }
    if (!file.type.startsWith("image/")) { rejected.push(`${file.name}: not an image`); continue; }
    if (file.size > MAX_INPUT_BYTES) { rejected.push(`${file.name}: larger than 30 MB`); continue; }
    try {
      const { blob, width, height } = await toJpeg(file, VIEW_EDGE, VIEW_QUALITY);
      const all = [...existing];
      const record: PhotoRecord = {
        id: crypto.randomUUID(), caseId, category: nextCategory(all), caption: "", cover: existing.length + added === 0,
        order: existing.length + added, width, height, blob, createdAt: new Date().toISOString(),
      };
      await run("readwrite", store => store.put(record));
      existing.push(record);
      added++;
    } catch {
      rejected.push(`${file.name}: this image format could not be read`);
    }
  }
  if (added) changed(caseId);
  return { added, rejected };
}

export async function updatePhoto(caseId: string, id: string, patch: Partial<Pick<PhotoRecord, "category" | "caption" | "cover">>) {
  const photos = await listPhotos(caseId);
  await run("readwrite", store => {
    for (const photo of photos) {
      if (photo.id === id) store.put({ ...photo, ...patch, caption: (patch.caption ?? photo.caption).slice(0, 140) });
      else if (patch.cover) store.put({ ...photo, cover: false });
    }
  });
  changed(caseId);
}

export async function movePhoto(caseId: string, id: string, direction: -1 | 1) {
  const photos = await listPhotos(caseId);
  const index = photos.findIndex(photo => photo.id === id);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= photos.length) return;
  [photos[index], photos[target]] = [photos[target], photos[index]];
  await run("readwrite", store => { photos.forEach((photo, order) => store.put({ ...photo, order })); });
  changed(caseId);
}

export async function deletePhoto(caseId: string, id: string) {
  const photos = await listPhotos(caseId);
  const removed = photos.find(photo => photo.id === id);
  await run("readwrite", store => {
    store.delete(id);
    const rest = photos.filter(photo => photo.id !== id);
    rest.forEach((photo, order) => store.put({ ...photo, order, cover: removed?.cover ? order === 0 : photo.cover }));
  });
  changed(caseId);
}

export async function deleteCasePhotos(caseId: string) {
  const photos = await listPhotos(caseId);
  await run("readwrite", store => { photos.forEach(photo => store.delete(photo.id)); });
  changed(caseId);
}

/** Copy photographs from a working copy (data URLs) into this browser. */
export async function importPhotos(caseId: string, items: { category: string; caption: string; cover: boolean; dataUrl: string }[]) {
  await deleteCasePhotos(caseId);
  let order = 0;
  for (const item of items.slice(0, MAX_PHOTOS)) {
    if (!/^data:image\/jpeg;base64,/.test(item.dataUrl)) continue;
    const blob = await (await fetch(item.dataUrl)).blob();
    const { width, height } = await toJpeg(blob, VIEW_EDGE, VIEW_QUALITY).then(result => ({ width: result.width, height: result.height }));
    const category = (PHOTO_CATEGORIES as readonly string[]).includes(item.category) ? item.category as PhotoCategory : "Other";
    await run("readwrite", store => store.put({ id: crypto.randomUUID(), caseId, category, caption: String(item.caption ?? "").slice(0, 140), cover: !!item.cover, order: order++, width, height, blob, createdAt: new Date().toISOString() } satisfies PhotoRecord));
  }
  changed(caseId);
}

const blobToBase64 = (blob: Blob) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result));
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(blob);
});

/** Report-sized copies (≤1200 px), shrunk further if the set would exceed the request budget. */
export async function reportPhotos(caseId: string): Promise<ReportPhoto[]> {
  const photos = await listPhotos(caseId);
  for (const [edge, quality] of [[1200, 0.72], [1000, 0.62], [800, 0.55]] as const) {
    const encoded = await Promise.all(photos.map(async photo => {
      const { blob } = await toJpeg(photo.blob, edge, quality);
      return { category: photo.category, caption: photo.caption, cover: photo.cover, jpegBase64: (await blobToBase64(blob)).split(",")[1] };
    }));
    const total = encoded.reduce((sum, photo) => sum + photo.jpegBase64.length, 0);
    if (total < 3_200_000 && encoded.every(photo => photo.jpegBase64.length < 500_000)) return encoded;
  }
  throw new Error("The photographs are too large to include. Remove some and try again.");
}

export async function workingCopyPhotos(caseId: string) {
  const photos = await listPhotos(caseId);
  return Promise.all(photos.map(async photo => ({ category: photo.category, caption: photo.caption, cover: photo.cover, dataUrl: await blobToBase64(photo.blob) })));
}

function subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }

/** Live list of a case's photographs with object URLs, revoked when replaced or unmounted. */
export function useCasePhotos(caseId: string | null): { photos: CasePhoto[]; ready: boolean } {
  const version = useSyncExternalStore(subscribe, () => (caseId ? versions.get(caseId) ?? 0 : 0), () => 0);
  const [state, setState] = useState<{ key: string; photos: CasePhoto[] } | null>(null);
  const shown = useRef<string[]>([]);
  const key = `${caseId}:${version}`;
  useEffect(() => {
    if (!caseId || typeof indexedDB === "undefined") return;
    let live = true;
    listPhotos(caseId).then(rows => {
      if (!live) return;
      const photos = rows.map(row => ({ ...row, url: URL.createObjectURL(row.blob) }));
      // Revoke the previous set only once the new one replaces it, so images never flash broken.
      const previous = shown.current;
      shown.current = photos.map(photo => photo.url);
      setState({ key, photos });
      setTimeout(() => previous.forEach(url => URL.revokeObjectURL(url)), 1000);
    }).catch(() => { if (live) setState({ key, photos: [] }); });
    return () => { live = false; };
  }, [caseId, key]);
  useEffect(() => () => { shown.current.forEach(url => URL.revokeObjectURL(url)); }, []);
  if (!caseId) return { photos: [], ready: true };
  return { photos: state?.key === key ? state.photos : state?.photos ?? [], ready: state?.key === key };
}
