import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { PDFDocument } from "pdf-lib";
import { generateReferenceReport, generateMethodologyPdf, generateAssessmentPdf } from "../src/lib/valuation/pdf.ts";

const directory = path.resolve("reports/valuation");
await mkdir(directory, { recursive: true });
const manifest = { generatedAt: new Date().toISOString(), status: "Historical draft working papers; not professional certification", files: [] };
for (const [filename, generate] of [
  ["reference.pdf", generateReferenceReport],
  ["methodology.pdf", generateMethodologyPdf],
  ["assessment.pdf", generateAssessmentPdf],
]) {
  const bytes = await generate();
  const pdf = await PDFDocument.load(bytes);
  await writeFile(path.join(directory, filename), bytes);
  const item = { filename, bytes: bytes.length, pages: pdf.getPageCount(), sha256: createHash("sha256").update(bytes).digest("hex") };
  manifest.files.push(item); console.log(item);
}
for (const filename of ["valuation-model-literature-and-methodology.md", "valuation-source-assessment.md"]) {
  const bytes = await readFile(path.join("docs", filename));
  manifest.files.push({ filename: "../../docs/" + filename, bytes: bytes.length, sha256: createHash("sha256").update(bytes).digest("hex") });
}
await writeFile(path.join(directory, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
