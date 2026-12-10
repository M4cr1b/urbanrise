import { readFile } from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { PDFDocument, PDFPage, PDFFont, PDFImage, StandardFonts, rgb, degrees } from "pdf-lib";
import { calculateValuation } from "./engine.ts";
import { REFERENCE_CASE } from "./reference-case.ts";
import type { ValuationOptions } from "./types.ts";

export interface ReviewSubmission {
  caseId: string;
  options: ValuationOptions;
  rationale: string;
  opinion: number | null;
  reviewer: string;
  acknowledged: boolean;
  adjustmentNotes: Record<string, string>;
}

const ROOT = process.cwd();
const W = 595.28;
const H = 841.89;
const M = 48;
const CW = W - M * 2;
const BOTTOM = 69;
export const C = {
  green: rgb(0.035, 0.23, 0.16), ink: rgb(0.11, 0.19, 0.15),
  muted: rgb(0.37, 0.43, 0.39), gold: rgb(0.63, 0.50, 0.29),
  cream: rgb(0.98, 0.98, 0.95), line: rgb(0.82, 0.86, 0.81),
  pale: rgb(0.93, 0.95, 0.91), white: rgb(1, 1, 1),
};
const record = (x: unknown): x is Record<string, unknown> => x !== null && typeof x === "object" && !Array.isArray(x);
const currency = (n: number | null, decimals = 2) => n === null ? "Not concluded" : "GHS " + n.toLocaleString("en-GB", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
const pct = (n: number) => (n > 0 ? "+" : "") + Number(n.toFixed(4)) + "%";
const plain = (s: string) => s
  .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1 ($2)")
  .replace(/\*\*|__|`/g, "")
  .replace(/[₵]/g, "GHS ").replace(/GH\s*GHS/g, "GHS")
  .replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
  .replace(/[–—−]/g, "-").replace(/→/g, " -> ").replace(/×/g, " x ")
  .replace(/[²]/g, "2").replace(/[³]/g, "3").replace(/Σ/g, "sum")
  .replace(/ŷ/g, "y_hat").replace(/ᵢ/g, "_i").replace(/ⱼ/g, "_j").replace(/Δ/g, "change ")
  .replace(/[≤]/g, "<=").replace(/[≥]/g, ">=").replace(/≈/g, "approximately ")
  .replace(/[^\x20-\x7E\n]/g, " ").replace(/[\t ]+/g, " ").trim();

/** Validate user decisions; arithmetic and evidence always come from the fixed source case. */
export function validateReportSubmission(value: unknown): ReviewSubmission {
  if (!record(value)) throw new Error("A JSON object is required.");
  const permitted = new Set(["caseId", "options", "rationale", "opinion", "reviewer", "acknowledged", "adjustmentNotes"]);
  if (Object.keys(value).some(key => !permitted.has(key))) throw new Error("Unknown report field. Client totals are not accepted.");
  if (value.caseId !== REFERENCE_CASE.id) throw new Error("This report supports only the supplied reference case.");
  if (typeof value.rationale !== "string" || value.rationale.trim().length < 80 || value.rationale.length > 15_000) throw new Error("Provide a review rationale between 80 and 15,000 characters.");
  if (value.acknowledged !== true) throw new Error("Acknowledge the historical evidence and limitations before exporting a reviewed draft.");
  const opinion = value.opinion;
  if (typeof opinion !== "number" || !Number.isFinite(opinion) || opinion <= 0 || opinion > 1e12) throw new Error("The reviewer opinion must be a positive finite amount no greater than GHS 1 trillion.");
  if (value.reviewer !== undefined && (typeof value.reviewer !== "string" || value.reviewer.length > 100)) throw new Error("Reviewer name must be no longer than 100 characters.");
  const options = value.options === undefined ? {} : value.options;
  if (!record(options)) throw new Error("Valuation options must be an object.");
  const allowedOptions = new Set(["selectedIds", "adjustments", "weights", "roundingIncrement", "valuationDate"]);
  if (Object.keys(options).some(key => !allowedOptions.has(key))) throw new Error("Unknown valuation option.");
  const ids = new Set(REFERENCE_CASE.comparables.map(item => item.id));
  const factors = new Set(REFERENCE_CASE.adjustmentFactors.map(item => item.id));
  if (options.selectedIds !== undefined && (!Array.isArray(options.selectedIds) || options.selectedIds.length > 3 || options.selectedIds.some(id => typeof id !== "string" || !ids.has(id)))) throw new Error("Select known comparable identities only.");
  if (options.valuationDate !== undefined && (typeof options.valuationDate !== "string" || options.valuationDate.length > 10)) throw new Error("Invalid valuation date.");
  if (options.roundingIncrement !== undefined && (typeof options.roundingIncrement !== "number" || !Number.isFinite(options.roundingIncrement) || options.roundingIncrement < 0.01 || options.roundingIncrement > 1e9)) throw new Error("Rounding increment must be between 0.01 and 1 billion.");
  if (options.weights !== undefined) {
    if (!record(options.weights) || Object.keys(options.weights).length > 3) throw new Error("Weights must be keyed by comparable identity.");
    for (const [id, weight] of Object.entries(options.weights)) if (!ids.has(id) || typeof weight !== "number" || !Number.isFinite(weight) || weight <= 0 || weight > 1e6) throw new Error("Use known identities and positive finite weights no greater than one million.");
  }
  if (options.adjustments !== undefined) {
    if (!record(options.adjustments) || Object.keys(options.adjustments).length > 3) throw new Error("Adjustments must be keyed by comparable identity.");
    for (const [id, edits] of Object.entries(options.adjustments)) {
      if (!ids.has(id) || !record(edits) || Object.keys(edits).length > factors.size) throw new Error("Invalid adjustment record.");
      for (const [factor, number] of Object.entries(edits)) if (!factors.has(factor) || typeof number !== "number" || !Number.isFinite(number) || number < -100 || number > 100) throw new Error("Adjustments must be known factors between -100 and +100 percent.");
    }
  }
  const notes = value.adjustmentNotes === undefined ? {} : value.adjustmentNotes;
  if (!record(notes) || Object.keys(notes).length > 3) throw new Error("Adjustment notes must be keyed by comparable identity.");
  for (const [id, note] of Object.entries(notes)) if (!ids.has(id) || typeof note !== "string" || note.length > 5_000) throw new Error("Use known comparable identities and adjustment notes no longer than 5,000 characters.");
  const typedOptions = options as ValuationOptions;
  const result = calculateValuation(REFERENCE_CASE, typedOptions);
  if (!result.canExport) throw new Error(result.issues.filter(issue => issue.severity === "blocker").map(issue => issue.message).join(" "));
  for (const row of result.rows) {
    const source = REFERENCE_CASE.comparables.find(item => item.id === row.id)!;
    const changed = row.weight !== 1 || REFERENCE_CASE.adjustmentFactors.some(factor => row.adjustments[factor.id] !== source.adjustments[factor.id]);
    const note = notes[row.id];
    if (changed && (typeof note !== "string" || note.trim().length < 20)) throw new Error(`Explain adjustment or weight changes for ${row.id} in at least 20 characters.`);
  }
  return {
    caseId: REFERENCE_CASE.id, options: typedOptions, rationale: value.rationale.trim(), opinion: opinion as number | null,
    reviewer: typeof value.reviewer === "string" ? value.reviewer.trim() : "", acknowledged: true, adjustmentNotes: notes as Record<string, string>,
  };
}

type Fonts = { body: PDFFont; bold: PDFFont; italic: PDFFont };
export class Paper {
  pdf: PDFDocument;
  fonts: Fonts;
  page!: PDFPage;
  y = 765;
  title: string;
  status: string;
  toc: { title: string; page: number }[] = [];
  currentHeading = "";
  constructor(pdf: PDFDocument, fonts: Fonts, title: string, status: string) { this.pdf = pdf; this.fonts = fonts; this.title = title; this.status = status; }
  newPage() {
    this.page = this.pdf.addPage([W, H]); this.y = 765;
    this.page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: C.cream });
    return this.page;
  }
  ensure(height: number) { if (this.y - height < BOTTOM) this.newPage(); }
  lines(text: string, width = CW, size = 10, font = this.fonts.body) {
    const words = plain(text).split(/\s+/).filter(Boolean); const lines: string[] = []; let line = "";
    for (let word of words) {
      if (font.widthOfTextAtSize(word, size) > width) {
        if (line) { lines.push(line); line = ""; }
        let part = "";
        for (const character of word) {
          if (font.widthOfTextAtSize(part + character, size) > width && part) { lines.push(part); part = ""; }
          part += character;
        }
        word = part;
      }
      if (line && font.widthOfTextAtSize(line + " " + word, size) > width) { lines.push(line); line = word; }
      else line = line ? line + " " + word : word;
    }
    if (line) lines.push(line); return lines.length ? lines : [""];
  }
  text(text: string, { size = 10.3, lineHeight = 15.8, color = C.ink, font = this.fonts.body, x = M, width = CW, gap = 10 } = {}) {
    for (const paragraph of text.split(/\n\s*\n/)) {
      const lines = paragraph.split("\n").flatMap(line => this.lines(line, width, size, font)); this.ensure(Math.min(lines.length, 2) * lineHeight + 2);
      lines.forEach((line, index) => { this.ensure((lines.length - index <= 2 ? lines.length - index : 1) * lineHeight); this.page.drawText(line, { x, y: this.y, size, font, color }); this.y -= lineHeight; });
      this.y -= gap;
    }
  }
  section(label: string, kicker?: string, start = true) {
    if (start || !this.page) this.newPage(); else this.ensure(90);
    this.currentHeading = label; this.toc.push({ title: label, page: this.pdf.getPageCount() });
    if (kicker) this.text(kicker.toUpperCase(), { size: 8.4, font: this.fonts.bold, color: C.gold, gap: 10 });
    this.text(label, { size: 26, lineHeight: 30, font: this.fonts.bold, color: C.green, gap: 15 });
  }
  subhead(label: string) { this.ensure(104); this.y -= 7; this.text(label, { size: 13, lineHeight: 18, font: this.fonts.bold, color: C.green, gap: 6 }); }
  list(items: string[]) { for (const item of items) this.text("- " + item, { x: M + 3, width: CW - 6, gap: 7 }); }
  rule() { this.ensure(15); this.page.drawLine({ start: { x: M, y: this.y }, end: { x: W - M, y: this.y }, thickness: 0.6, color: C.line }); this.y -= 16; }
  metric(label: string, value: string, note: string) {
    const noteLines = this.lines(note, CW - 28, 9.2); const height = 88 + noteLines.length * 13;
    this.ensure(height + 15); this.page.drawRectangle({ x: M, y: this.y - height + 13, width: CW, height, color: C.pale });
    this.y -= 9; this.text(label.toUpperCase(), { x: M + 14, width: CW - 28, size: 8, font: this.fonts.bold, color: C.muted, gap: 9 });
    this.text(value, { x: M + 14, width: CW - 28, size: 26, lineHeight: 30, font: this.fonts.bold, color: C.green, gap: 8 });
    this.text(note, { x: M + 14, width: CW - 28, size: 9.2, lineHeight: 13, color: C.muted, gap: 20 });
  }
  table(headers: string[], rows: (string | number)[][], proportions?: number[], size = 8.5) {
    // Keep wide source tables legible on portrait A4; repeat their identifying column.
    if (headers.length > 6) {
      for (let start = 1; start < headers.length; start += 4) {
        const columns = [0, ...Array.from({ length: Math.min(4, headers.length - start) }, (_, index) => start + index)];
        if (start > 1) this.subhead("Evidence table - continued");
        this.table(columns.map(index => headers[index]), rows.map(row => columns.map(index => row[index] ?? "")), undefined, size);
      }
      return;
    }
    const weights = proportions ?? headers.map((_, i) => i === 0 ? 1.3 : 1);
    const total = weights.reduce((a, b) => a + b, 0); const widths = weights.map(n => CW * n / total);
    const cellLines = (cells: (string | number)[], font: PDFFont) => cells.map((cell, i) => this.lines(String(cell), widths[i] - 14, size, font));
    const drawRow = (cells: string[][], header: boolean, stripe: boolean) => {
      const height = Math.max(...cells.map(lines => lines.length)) * (size + 3.5) + 15;
      this.page.drawRectangle({ x: M, y: this.y - height + 5, width: CW, height, color: header ? C.green : stripe ? C.pale : C.cream });
      let x = M;
      cells.forEach((lines, i) => { lines.forEach((line, j) => this.page.drawText(line, { x: x + 7, y: this.y - 8 - j * (size + 3.5), size, font: header ? this.fonts.bold : this.fonts.body, color: header ? C.white : C.ink })); x += widths[i]; });
      this.y -= height;
    };
    const head = cellLines(headers, this.fonts.bold);
    const headerHeight = Math.max(...head.map(lines => lines.length)) * (size + 3.5) + 15;
    this.ensure(headerHeight + 60); drawRow(head, true, false);
    rows.forEach((row, index) => {
      const cells = cellLines(row, this.fonts.body); const height = Math.max(...cells.map(lines => lines.length)) * (size + 3.5) + 15;
      if (this.y - height < BOTTOM) { this.newPage(); drawRow(head, true, false); }
      const maxLines = Math.floor((this.y - BOTTOM - 15) / (size + 3.5));
      if (height > this.y - BOTTOM) {
        let remaining = cells;
        while (remaining.some(lines => lines.length)) {
          const slice = remaining.map(lines => lines.slice(0, maxLines)); drawRow(slice, false, index % 2 === 0);
          remaining = remaining.map(lines => lines.slice(maxLines));
          if (remaining.some(lines => lines.length)) { this.newPage(); drawRow(head, true, false); }
        }
      } else drawRow(cells, false, index % 2 === 0);
    }); this.y -= 19;
  }
  image(image: PDFImage, caption: string, maximumHeight = 270) {
    const dimensions = image.scaleToFit(CW, maximumHeight); const height = dimensions.height;
    if (this.y - height - 59 < BOTTOM) { this.newPage(); this.subhead(this.currentHeading + " - continued"); }
    this.page.drawRectangle({ x: M, y: this.y - height, width: CW, height, color: C.pale });
    this.page.drawImage(image, { x: M + (CW - dimensions.width) / 2, y: this.y - height, width: dimensions.width, height });
    this.y -= height + 15; this.text(caption, { size: 8.5, lineHeight: 12, color: C.muted, gap: 15 });
  }
  cover(title: string, subtitle: string, metadata: string[], image?: PDFImage) {
    this.newPage(); this.page.drawRectangle({ x: 0, y: 425, width: W, height: H - 425, color: C.green });
    this.page.drawText("UrbanRise", { x: M, y: 785, size: 23, font: this.fonts.bold, color: C.white });
    this.page.drawText("VALUATION  /  EVIDENCE  /  PERSPECTIVE", { x: M, y: 746, size: 8.5, font: this.fonts.bold, color: C.white, opacity: 0.76 });
    let titleY = 684; for (const line of title.split("\n").flatMap(part => this.lines(part, CW, 36, this.fonts.bold))) { this.page.drawText(line, { x: M, y: titleY, size: 36, font: this.fonts.bold, color: C.white }); titleY -= 43; }
    for (const line of this.lines(subtitle, CW, 13, this.fonts.italic)) { this.page.drawText(line, { x: M, y: titleY - 15, size: 13, font: this.fonts.italic, color: C.white }); titleY -= 19; }
    if (image) {
      const d = image.scaleToFit(CW, 305); this.page.drawRectangle({ x: M - 6, y: 245, width: CW + 12, height: 317, color: C.white });
      this.page.drawImage(image, { x: M + (CW - d.width) / 2, y: 251 + (305 - d.height) / 2, width: d.width, height: d.height });
    } else {
      this.page.drawText("A transparent method.", { x: M, y: 370, size: 27, font: this.fonts.italic, color: C.green });
      this.page.drawText("A traceable conclusion.", { x: M, y: 334, size: 27, font: this.fonts.italic, color: C.green });
    }
    this.y = image ? 213 : 235;
    this.text(metadata.join("\n\n"), { size: 9.3, lineHeight: 13.5, color: C.muted, gap: 7 });
  }
  contents(page: PDFPage) {
    const previous = this.page; const y = this.y; this.page = page; this.y = 765;
    this.text("Inside this report", { size: 27, font: this.fonts.bold, color: C.green, lineHeight: 32, gap: 20 });
    this.text("Page numbers refer to this UrbanRise document. Source citations use physical pages of the seventeen-page supplied PDF.", { color: C.muted, size: 9.5, gap: 18 });
    for (const item of this.toc) {
      this.text(item.title, { size: 10, width: CW - 32, gap: 3 });
      this.page.drawText(String(item.page), { x: W - M - 17, y: this.y + 15.8 + 3, size: 10, font: this.fonts.bold, color: C.green }); this.y -= 9;
    }
    this.page = previous; this.y = y;
  }
  async finish(snapshot?: unknown) {
    const pages = this.pdf.getPages();
    pages.forEach((page, index) => {
      page.drawText("URBANRISE", { x: 87, y: 298, size: 65, font: this.fonts.bold, color: C.green, opacity: 0.045, rotate: degrees(34) });
      if (index > 0) {
        page.drawText("UrbanRise", { x: M, y: 805, size: 13, font: this.fonts.bold, color: C.green });
        const running = plain(this.title).replace(/\s+/g, " ").slice(0, 70); const width = this.fonts.body.widthOfTextAtSize(running, 7.5);
        page.drawText(running, { x: W - M - width, y: 807, size: 7.5, font: this.fonts.body, color: C.muted });
        page.drawLine({ start: { x: M, y: 791 }, end: { x: W - M, y: 791 }, color: C.line, thickness: 0.6 });
      }
      page.drawLine({ start: { x: M, y: 51 }, end: { x: W - M, y: 51 }, color: C.line, thickness: 0.6 });
      page.drawText(plain(this.status), { x: M, y: 36, size: 7.1, font: this.fonts.bold, color: C.muted });
      const counter = `${index + 1} / ${pages.length}`; page.drawText(counter, { x: W - M - this.fonts.body.widthOfTextAtSize(counter, 8), y: 36, size: 8, font: this.fonts.body, color: C.muted });
    });
    if (snapshot) await this.pdf.attach(Buffer.from(JSON.stringify(snapshot, null, 2)), "urbanrise-reproducible-valuation.json", { mimeType: "application/json", description: "Source-derived inputs, review decisions and independently recalculated results. Not the confidential source PDF." });
    return this.pdf.save();
  }
}

export async function paper(title: string, status: string) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(title); pdf.setAuthor("UrbanRise"); pdf.setSubject("Historical valuation evidence and transparent methodology"); pdf.setCreator("UrbanRise valuation working papers");
  const fonts = { body: await pdf.embedFont(StandardFonts.Helvetica), bold: await pdf.embedFont(StandardFonts.HelveticaBold), italic: await pdf.embedFont(StandardFonts.TimesRomanItalic) };
  return new Paper(pdf, fonts, title, status);
}

/** A new UrbanRise working paper using the source structure; it does not impersonate its valuer. */
export async function generateReferenceReport(input?: Partial<Omit<ReviewSubmission, "caseId">>): Promise<Uint8Array> {
  const data = REFERENCE_CASE; const options = input?.options ?? {}; const result = calculateValuation(data, options);
  if (!result.canExport) throw new Error("The valuation does not satisfy the arithmetic and evidence export gate.");
  const historical = calculateValuation(data); const reviewed = input?.acknowledged === true;
  const p = await paper("Gbawe | Historical valuation working paper", reviewed ? "REVIEWED DRAFT - HISTORICAL EVIDENCE - NOT CERTIFIED" : "REFERENCE DRAFT - HISTORICAL RECONSTRUCTION - NOT CERTIFIED");
  const front = await p.pdf.embedJpg(await readFile(path.join(ROOT, "public/properties/gbawe-capital-valuation-2024/01.jpeg")));
  const side = await p.pdf.embedJpg(await readFile(path.join(ROOT, "public/properties/gbawe-capital-valuation-2024/02.jpeg")));
  const manifestBytes = await readFile(path.join(ROOT, "data/valuation/source-manifest.json"));
  const manifest = JSON.parse(manifestBytes.toString("utf8"));
  const generatedAt = new Date().toISOString();
  p.cover("Capital valuation\nworking paper", "Plot 4475, Block 2 - Gbawe, Accra", ["Effective date: 27 September 2024 | Currency: GHS", "Prepared by UrbanRise from the supplied historical report.", "Private working draft. No fresh inspection, transaction verification or professional certification."], front);
  const contents = p.newPage();

  p.section("Letter of transmittal", "01 / Instructions");
  p.text("To the property review team,");
  p.text(`UrbanRise presents this ${reviewed ? "reviewed" : "reference"} working paper concerning ${data.subject.address}. It reconstructs the sales comparison calculation and separate depreciated replacement cost check described in the supplied report. The historical effective date is ${data.valuationDate}; this document is not an opinion of current market value.`);
  p.text(`The original document, ${data.source.filename}, attributes its preparation to ${data.source.author} and was commissioned by ${data.source.client}. Its quoted historical opinion remains attributed to that author. This document does not reproduce the author's signature or adopt their professional certification.`);
  p.text("The source structure has informed the organisation of these working papers: instructions, assumptions, property facts, local context, valuation methods, evidence, adjustments, reconciliation and appendices. Conflicts and missing corroboration are identified explicitly rather than silently corrected.");
  p.text("All editable scenarios are recalculated from the fixed, source-derived case. A reviewer may record a separate professional opinion, but neither that entry nor successful arithmetic validation establishes accuracy, lender acceptance or compliance with every requirement of a professional valuation standard.");
  p.text("UrbanRise\nValuation evidence and methodology working papers", { font: p.fonts.italic, size: 12, lineHeight: 18 });

  p.section("Statement of historical results", "02 / Distinct conclusions");
  p.metric("Source author's quoted opinion", currency(data.source.opinionValue, 0), "27 September 2024. A reported valuation opinion, not a sale transaction. Source: PDF page 3.");
  p.metric("Unchanged calculated reference", currency(historical.unroundedValue), `Rounded to ${currency(historical.roundingIncrement, 0)}: ${currency(historical.roundedValue, 0)}. Equal weights; additive source adjustments.`);
  p.metric("This working-paper scenario", currency(result.unroundedValue), `Rounded result: ${currency(result.roundedValue, 0)}. Selected sales: ${result.selectedIds.join(", ")}. Review decisions appear later.`);
  p.text("These three labels separate attribution, reproducible arithmetic and the active scenario. None should be read as an independently verified current market valuation.", { size: 9.3, color: C.muted });

  p.section("Assumptions and limiting conditions", "03 / Scope of reliance");
  p.subhead("Working assumptions"); p.list(data.assumptions);
  p.subhead("Limits of the work"); p.list(data.limitations);
  p.text("No title authenticity, structural integrity, soil condition, services performance, regulatory approval or environmental condition is certified. The original report describes an accessible-area visual inspection; UrbanRise has undertaken no new site visit. The source report is confidential and its original PDF is retained privately.");

  p.section("Summary of salient data", "04 / Source-derived facts");
  p.table(["Item", "Recorded information"], [
    ["Property", data.subject.address], ["Digital address", data.subject.digitalAddress + " (conflicting alternative remains disclosed)"],
    ["Location", data.subject.district + "; " + data.subject.region], ["Coordinates", "5.571808, -0.3012245 (source claim)"],
    ["Valuation / inspection", data.valuationDate + " / " + data.inspectionDate + "; source Part One also prints 2023 dates"],
    ["Purpose / basis", data.purpose + " / " + data.basis], ["Building", data.subject.type + "; " + data.subject.storey],
    ["Accommodation", `${data.subject.bedrooms} bedrooms; ${data.subject.bathrooms} shower/WC areas reported`],
    ["Main / security floor area", `${data.subject.floorAreaSqm} sqm / ${data.subject.securityAreaSqm} sqm`],
    ["Plot area", "0.07 ha retained as 700 sqm; the source's 0.16 acre equivalent conflicts"],
    ["Interest", `${data.subject.tenure}; ${data.subject.leaseYearsTotal}-year term; ${data.subject.leaseYearsRemaining} years unexpired as reported`],
    ["Evidence", "Three reported sales, month precision, not independently verified"],
  ], [1, 2.6]);

  p.section("Instructions and title", "Part One / The property interest");
  p.subhead("Scope and effective date");
  p.text("The source instruction concerned market value for a proposed sale. This reconstruction adopts 27 September 2024 from the covering letter and certification, while preserving the contradictory September 2023 dates printed in Part One. A changed effective date blocks export because the historical time assumptions would no longer hold.");
  p.subhead("Interest and title claims");
  p.text(`${data.subject.titleClaim}. ${data.subject.titleVerification}. The reported lease has a total term of 99 years and an unexpired term of 70 years. No lease document, registry search or readable title certificate has been independently checked.`);
  p.subhead("Identification caution");
  p.text("The repeated digital address is GS-0234-9143; another paragraph gives GS-0179-9323. Plot identity, extent and boundaries therefore require confirmation from original title and survey material before reliance. Coordinate transcription does not cure that conflict.");
  p.subhead("Basis of value");
  p.text("Market Value is the source's stated basis. This software reconstructs the historical evidence analysis; it does not establish that every legal, inspection, marketing or reporting requirement for a new Market Value instruction has been satisfied.");

  p.section("Location and neighbourhood", "Part Two / Reported context");
  p.text("The source locates the subject in Gbawe in Greater Accra, describes it as within Ga South Municipality, and identifies D'Lore Suites Hotel and Miracle Healing Church as nearby landmarks. These are historical report descriptions, not a newly verified administrative boundary or geolocation survey. Source: PDF pages 6-7.");
  p.text("Its wider Accra discussion describes residential, commercial, institutional and recreational uses, demand associated with the capital's administrative and commercial functions, and established transport and service networks. Such general context cannot establish a property-specific premium or a quantified price trend.");
  p.subhead("Services as reported");
  p.text("Water and electricity are described as connected from public mains; telephone availability is also mentioned. No present-day connection, capacity, reliability or legal service right has been tested by UrbanRise.");
  p.subhead("Information needed for an updated instruction");
  p.list(["Confirm access, local boundaries, current land use and planning position at the subject.", "Inspect the actual building, external works, services and surrounding influences.", "Obtain recent independently checked sales and relevant current cost evidence.", "Measure any location or time adjustment from defensible market evidence rather than a generic national narrative."]);

  p.section("Building and external works", "Part Three / Description and photographs");
  p.text(`${data.subject.construction}. Condition is recorded as '${data.subject.condition}'. The source accommodation schedule totals 283.01 sqm for the main building and 5.41 sqm for the security post. These are reported measurements; no new survey or photo-based room count has been undertaken.`);
  p.text("Reported external works include paving, septic facilities and a fence wall. Air conditioners are listed separately in the cost schedule. The photographs show the subject exterior only and do not verify the reported eight bedrooms, plot dimensions, ownership or transaction evidence.");
  p.image(front, "Subject front exterior - source PDF page 8, image object 69. Native image retained without cropping or artificial detail. Explicit cover selection.", 255);
  p.image(side, "Subject side exterior - source PDF page 8, image object 70. This is not a photograph of C1, C2 or C3.", 255);

  p.section("Valuation approach", "Part Four / Reproducible method");
  p.subhead("Sales comparison: primary reconstruction");
  p.text("For each selected reported sale, apply the sum of the stated percentage adjustments to its original whole transaction price. Percentages are additive rather than compounded. Do not divide by floor area for the valuation calculation; unadjusted price per sqm is a descriptive diagnostic only.");
  p.text("Adjusted price i = original price i x [1 + sum(adjustment percentages i) / 100]\nReconciled value = sum(adjusted price i x normalised manual weight i)\nNormalised weight i = manual weight i / sum(manual weights)", { font: p.fonts.bold, size: 10, lineHeight: 18 });
  p.text("Default weights are equal. At least three valid reported-sale comparables are required. No automatic quality score, asking-price substitution, monthly escalation, floor-area normalisation, confidence score or environmental premium is applied.");
  p.subhead("Cost approach: separate check");
  p.text("For each cost item, replacement cost equals quantity multiplied by its rate. Apply the stated depreciation to that amount, sum the depreciated improvements and add the reported land value. The cost approach is not automatically averaged with the sales comparison result.");
  p.subhead("Income method");
  p.text("The source discusses an income/investment method conceptually, but supplies no defensible rent, vacancy, operating expense or capitalisation-rate dataset for an income calculation. This reconstruction therefore produces no income-approach result.");

  p.section("Comparable sales evidence", "Part Four / Evidence of value");
  p.table(["ID / location", "Reported price", "Sale month", "Floor sqm", "Plot sqm", "Beds / lease"], data.comparables.map(item => [item.id + " / " + item.address, currency(item.price, 0), item.transactionDate, item.floorAreaSqm, item.plotAreaSqm, `${item.bedrooms} / ${item.leaseYearsRemaining} yrs`]), [2, 1.3, 1, 0.8, 0.8, 1]);
  for (const item of data.comparables) {
    p.subhead(item.id + " - " + item.address); p.text(item.description);
    p.text(`Provenance: ${item.source.label}. Source PDF pages ${item.source.pages.join(", ")}. Transaction precision: month. Independent verification: not supplied. Comparable photographs: not supplied.`, { size: 9.3, color: C.muted });
  }
  p.text("These are reported historical sales, not current listings. The subject's source opinion is not a fourth comparable and cannot support its own valuation.");

  p.section("Adjustment analysis", "Part Four / Additive percentage points");
  p.table(["Factor", ...result.rows.map(row => row.id)], data.adjustmentFactors.map(factor => [factor.label, ...result.rows.map(row => pct(row.adjustments[factor.id]))]), [2.2, ...result.rows.map(() => 1)]);
  p.table(["Comparable", "Original price", "Net change", "Adjusted price"], result.rows.map(row => [row.id, currency(row.basePrice, 0), pct(row.netAdjustmentPct), currency(row.adjustedPrice)]), [0.8, 1.5, 1, 1.5]);
  p.subhead("Source rationale and unresolved conflicts");
  p.text("The source adopts time adjustments of 5%, 12% and 8%, plus a 5% bedroom allowance for C2. Its narrative suggests 1% per month but does not reconcile with the sale months and effective date. The software preserves the chosen percentages without inventing a monthly trend or silently repairing the dates.");
  p.text("Location, plot size, construction and unexpired lease adjustments are zero in the source. Zero is a recorded judgement, not proof that these factors have no value effect. C2's larger reported plot and differing unexpired lease terms require an evidence-based explanation before professional reliance.");

  p.section("Reconciliation and sensitivity", "Part Four / Interpreting the result");
  p.table(["Comparable", "Adjusted price", "Manual weight", "Normalised share"], result.rows.map(row => [row.id, currency(row.adjustedPrice), Number(row.weight.toFixed(6)), (row.normalisedWeight * 100).toFixed(4) + "%"]), [1, 1.8, 1.1, 1.4]);
  p.metric("Reconciled unrounded scenario", currency(result.unroundedValue), `Rounded to ${currency(result.roundingIncrement, 0)}: ${currency(result.roundedValue, 0)}. This rounding convention is a presentation choice.`);
  p.text(`Observed adjusted-comparable spread: ${currency(result.minAdjusted)} to ${currency(result.maxAdjusted)}. This is a descriptive minimum-to-maximum range, NOT a statistical confidence interval, prediction interval or guarantee of market value.`);
  p.text(`The unmodified baseline equals (${currency(historical.rows[0].adjustedPrice, 0)} + ${currency(historical.rows[1].adjustedPrice, 0)} + ${currency(historical.rows[2].adjustedPrice, 0)}) / 3 = ${currency(historical.unroundedValue)}. Its rounded figure reproduces the source's ${currency(data.source.opinionValue, 0)} opinion arithmetically.`);
  p.text("Only three observations are available. Equal weighting provides a transparent default; it does not eliminate sampling bias, stale evidence, omitted variables or transaction uncertainty. Changes to adjustments or weights must be justified individually.");

  p.section("Depreciated replacement cost check", "Part Four / Separate cross-check");
  p.table(["Item", "Quantity / unit", "Rate", "Replacement", "Depr.", "Depreciated"], result.costRows.map(row => [row.description, `${row.quantity} ${row.unit}`, currency(row.rate, 0), currency(row.replacementCost), row.depreciationPct + "%", currency(row.depreciatedCost)]), [1.5, 1.1, 1, 1.3, 0.65, 1.3], 8);
  p.table(["Component", "Amount"], [["Depreciated improvements", currency(result.improvementsTotal)], ["Reported land value", currency(data.costApproach.landValue)], ["Total cost check", currency(result.costTotal)]], [2, 1]);
  p.text(data.costApproach.sourceNote);
  p.text(`The exact recomputed total is ${currency(result.costTotal)}; the source narrative prints GHS 1,075,719.00 after dropping the fraction. The difference between the sales reconciliation and cost check is ${result.costGapPct?.toFixed(2)}% of the unrounded sales figure. That divergence requires explanation; the model does not average the two approaches automatically.`);

  p.section("Uncertainty and required verification", "05 / Evidence quality");
  for (const issue of result.issues) { p.subhead(issue.code.replace(/_/g, " ")); p.text(issue.message + (issue.sourcePages?.length ? ` Source PDF pages: ${issue.sourcePages.join(", ")}.` : "")); }

  p.section("Reviewer reasoning and opinion", "06 / Recorded judgement");
  p.text(reviewed ? "A user has acknowledged the historical nature and limitations and supplied the following review decisions. These entries are recorded statements; identity, qualifications and professional authority are not independently verified by this export." : "This reference export contains no user-reviewed professional judgement. The arithmetic is reproducible, but there is no reviewer sign-off or professional certification.");
  p.subhead("Reviewer"); p.text(input?.reviewer?.trim() || "Not supplied. No signature or credential is inferred.");
  p.subhead("Reconciliation rationale"); p.text(input?.rationale?.trim() || "Reference reconstruction only: retain the source percentages and equal weights to explain the historical calculation. All source conflicts remain unresolved. A fresh valuation instruction requires verified evidence and an appropriately qualified valuer's judgement.");
  for (const row of result.rows) if (input?.adjustmentNotes?.[row.id]) { p.subhead(row.id + " - adjustment / weighting explanation"); p.text(input.adjustmentNotes[row.id]); }
  p.subhead("Separate reviewer opinion");
  p.text(input?.opinion ? `${currency(input.opinion)}. This is the reviewer's manually entered opinion, separate from the computed scenario and original source opinion. It has not been certified or independently substantiated by UrbanRise.` : "No separate manual opinion has been entered.");
  p.text("Status: working draft. No source-author signature, GhIS membership representation, newly completed inspection or new professional certification is asserted.", { font: p.fonts.bold, size: 10 });

  p.section("Appendix A - Data definitions", "07 / Reproducibility");
  p.table(["Field", "Meaning and treatment"], [
    ["Reported sale", "A price attributed to a transaction by the supplied report; not independently verified here."], ["Sale date", "YYYY-MM month precision; no day is fabricated."],
    ["Floor / plot area", "Source figures in sqm; hectare values drive plot transcription; acre conflicts disclosed."], ["Adjustment", "Percentage points of original whole transaction price, summed additively."],
    ["Weight", "Positive manual reconciliation weight; default 1. Normalised weights sum to one."], ["Rounding", "Nearest chosen positive currency increment, after reconciliation."],
    ["Scenario", "A recalculation with selected evidence, adjustments and weights; not automatic certification."], ["DRC", "Separate historical depreciated replacement cost cross-check including undepreciated land."],
    ["Spread", "Observed minimum and maximum adjusted sale values; not a confidence interval."], ["Export gate", "Data/arithmetic and documented-review checks; not proof of market accuracy."],
  ], [1, 2.8]);
  p.text("The attached urbanrise-reproducible-valuation.json records the fixed inputs, scenario options, recalculated outputs, source hash, review statements and generation metadata. It excludes the confidential original report and private title/floor-plan files.");

  p.section("Appendix B - Evidence extraction trace", "08 / Source pages");
  p.table(["Information", "Physical source PDF pages"], [["Cover and subject identity", "1"], ["Instruction / covering letter", "2-3"], ["Opinion and attribution", "3"], ["Assumptions, salient facts", "4-5"], ["Dates, interest, title, location", "5-7"], ["Subject photographs and building description", "8-9"], ["Methods and comparable evidence", "10-11"], ["Adjustments and justification", "12-13"], ["Cost schedule and land value", "14"], ["Accommodation schedule / unreadable title appendix", "15"], ["Source floor-plan appendix", "16-17"]], [2.4, 1]);
  p.text("The supplied file contains seventeen physical PDF pages although its table of contents and printed page references indicate a longer report. Citations here use physical PDF pages. No missing pages or certificates are reconstructed.");
  p.text("The title certificate is not readable in the supplied appendix. The source floor plan remains private and is not embedded in this export. Photographs of the three comparables were not supplied. Subject photographs are never substituted for them.");

  p.section("Appendix C - Audit record", "09 / Provenance and controls");
  p.table(["Audit field", "Value"], [["Case ID", data.id], ["Source filename", data.source.filename], ["Source SHA-256", manifest.source.sha256], ["Source page count", data.source.pageCount], ["Effective date", result.valuationDate], ["Generated at (UTC)", generatedAt], ["Selected evidence", result.selectedIds.join(", ")], ["Calculation", result.method], ["Review acknowledgement", reviewed ? "Recorded by user; not professional certification" : "Not applicable to reference reconstruction"], ["Public source PDF", "None; original retained privately"], ["Photo transformation", "Native pixels preserved; display-caption changes confined to registered masks"]], [1, 2.9]);
  p.text("The source file hash identifies the exact supplied document. Hashes prove file identity, not truth of its content. The embedded JSON enables independent arithmetic checks and preserves the distinction between source claims, computed figures and reviewer statements.");

  p.section("Bibliography and further reading", "10 / Primary guidance");
  p.list([
    "Okyere, M. (2024). Valuation report on Plot No. 4475, Block 2, Gbawe, Accra. Supplied private source; 17 PDF pages. Historical facts and numerical inputs are attributed to this document.",
    "International Valuation Standards Council. International Valuation Standards. https://ivsc.org/standards/ (basis, approaches, evidence and reporting context; no blanket compliance assertion).",
    "RICS (2019/2023). Comparable evidence in real estate valuation, first edition, October 2019; reissued April 2023. https://www.rics.org/profession-standards/rics-standards-and-guidance/sector-standards/valuation-standards/comparable-evidence-in-real-estate-valuation",
    "IAAO (2018). Standard on Automated Valuation Models. Journal of Property Tax Assessment and Administration, 15(2), 67-101. https://researchexchange.iaao.org/jptaa/vol15/iss2/5/ (validation context; this reconstruction is not a trained AVM).",
    "UrbanRise. Valuation model literature review and methodology, and source assessment. Companion documents contain the full discussion, implementation description, limitations and bibliography.",
  ]);
  p.text("Guidance is provided as context for critical review. The source adjustments are transcribed judgements; this export does not claim that literature establishes their numerical validity.", { font: p.fonts.italic, size: 11, lineHeight: 16 });
  p.contents(contents);
  return p.finish({ schemaVersion: 1, generatedAt, status: reviewed ? "reviewed-historical-draft" : "reference-historical-draft", sourceSha256: manifest.source.sha256, sourceCase: data, options, result, sourceOpinion: data.source.opinionValue, review: input ?? null });
}

function renderMarkdown(p: Paper, markdown: string) {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  let paragraph: string[] = []; let fenced = false; let code: string[] = [];
  const flush = () => { if (paragraph.length) { p.text(paragraph.join(" "), { gap: 8, lineHeight: 15.4 }); paragraph = []; } };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line.startsWith("```")) { flush(); if (fenced) { p.text(code.join("\n"), { size: 9, lineHeight: 14, font: p.fonts.bold }); code = []; } fenced = !fenced; continue; }
    if (fenced) { code.push(line); continue; }
    if (!line) { flush(); continue; }
    if (/^\|/.test(line)) {
      flush(); const table: string[][] = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) {
        const row = lines[i].trim().replace(/^\||\|$/g, "");
        const cells: string[] = []; let cell = ""; let inlineCode = false;
        for (let position = 0; position < row.length; position++) {
          const character = row[position];
          if (character === "`" && row[position - 1] !== "\\") inlineCode = !inlineCode;
          if (character === "|" && !inlineCode && row[position - 1] !== "\\") { cells.push(cell.trim()); cell = ""; }
          else cell += character;
        }
        cells.push(cell.trim());
        if (!cells.every(cell => /^:?-{2,}:?$/.test(cell))) table.push(cells); i++;
      } i--; if (table.length) p.table(table[0], table.slice(1)); continue;
    }
    const heading = line.match(/^(#{1,6})\s+(.+)$/);
    if (heading) {
      flush(); const level = heading[1].length;
      if (level <= 2) p.section(plain(heading[2]), level === 1 ? "Working paper" : p.title.startsWith("Source") ? "Source assessment" : "Literature and methodology", p.y < 390 || (level === 1 && p.y < 765));
      else p.subhead(plain(heading[2]));
      continue;
    }
    if (/^([-*_])\1\1+$/.test(line)) { flush(); p.rule(); continue; }
    if (/^[-*+]\s+|^\d+\.\s+/.test(line)) { flush(); p.text(line.replace(/^[-*+]\s+/, "- "), { x: M + 4, width: CW - 4, gap: 5, lineHeight: 15.4 }); continue; }
    if (/^>\s?/.test(line)) { flush(); p.text(line.replace(/^>\s?/, ""), { font: p.fonts.italic, size: 11, lineHeight: 16 }); continue; }
    paragraph.push(line);
  }
  flush(); if (code.length) p.text(code.join("\n"), { size: 9, lineHeight: 14 });
}

async function markdownPdf(filename: string, title: string, subtitle: string) {
  const bytes = await readFile(path.join(ROOT, "docs", filename));
  const markdown = bytes.toString("utf8");
  const p = await paper(title, "URBANRISE WORKING PAPER - HISTORICAL CASE - NOT A CERTIFICATION");
  p.cover(title, subtitle, ["Full companion document | Every source section included", "Historical reference case: Gbawe / 27 September 2024", "Independent professional review and evidence verification remain necessary."]);
  p.newPage(); renderMarkdown(p, markdown);
  return p.finish({ schemaVersion: 1, document: filename, markdownSha256: createHash("sha256").update(bytes).digest("hex"), fullMarkdown: markdown, generatedAt: new Date().toISOString() });
}

export async function generateMethodologyPdf(): Promise<Uint8Array> {
  return markdownPdf("valuation-model-literature-and-methodology.md", "Valuation model\nliterature and methodology", "Evidence, design, calculation and critical review");
}
export async function generateAssessmentPdf(): Promise<Uint8Array> {
  return markdownPdf("valuation-source-assessment.md", "Source report\nassessment", "What the evidence supports - and what remains unresolved");
}
