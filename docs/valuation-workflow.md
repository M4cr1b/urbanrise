# Using the report-based valuation workspace

The imported reference case is `gbawe-capital-2024`. Open `/comparables` for the property hub: it contains the one added Gbawe subject from Mustapha Okyere's report. Search by address, digital address or valuer, review the photographs and details, or open the valuation. The displayed source opinion and date come from the report, independently of any browser draft. C1–C3 remain supporting evidence inside that valuation and are not hub property records. This import is separate from the public property-listing catalogue and is available without a Supabase connection. It does not create a new property advertisement or claim a completed sale of the subject.

## Working through a valuation

1. **Evidence** (`/comparables?stage=comparables`): review the subject, source date and three reported transactions. Search filters only these evidence records. Subject photographs are labelled separately; the report supplies no photographs for C1–C3. The **All properties** link returns to the hub.
2. **Basket:** retain or remove evidence using the check or plus beside each property. The reference calculation needs all three usable records. Removing one suppresses the aggregate rather than producing an unsupported conclusion.
3. **Analysis:** review the additive adjustment table and separate DRC calculation. Changing an adjustment or reconciliation weight creates a scenario. Record at least 20 characters explaining each changed comparable. Equal weights reproduce the reference arithmetic.
4. **Rationale:** review the supplied historical explanation and write the reasoning for your own decisions. A reviewed export requires at least 80 characters. A reviewer name is optional and does not establish professional accreditation.
5. **Valuation:** enter a positive opinion or use the calculated indication. Keep the historical reference date unless new evidence has been assessed: changing the date blocks this model's conclusion. Changing rounding affects presentation, not the underlying reconciliation.
6. **Submit:** review the source discrepancies and acknowledge the limitations. Download the valuation PDF. This action creates a downloadable working record; it does not submit a signed valuation to a central database.

The comparison table keeps the subject beside the selected evidence. On phones, **Compare property** switches the comparable beside the subject. **Date valued / sold** distinguishes the subject opinion from reported sales and preserves month-only sale dates. **Valuer / agent** identifies the source author for the subject and the agency cited for each comparable. **Case details** contains the source notes, documents and working-copy JSON export. Analysis shows the main time and bedroom adjustments first; other factors, weights, reconciliation and the cost cross-check are available in expandable sections.

Browser edits are stored under `urbanrise.valuation.gbawe-capital-2024.v1`, independently of the older listing shortlist. Storage restrictions may limit persistence to the current session. Export a copy to retain a record. Resetting the working paper restores source assumptions and clears the reviewed opinion and acknowledgement.

Under **Case details → Documents & working copy**, **Reference valuation PDF** is available as a historical reconstruction. **Methodology PDF** contains the full literature review and methodology; **Source assessment PDF** records the critical assessment. Reference and reviewed reports remain UrbanRise drafts, requiring professional review before reliance.

## Evidence and output locations

| File or directory | Purpose |
|---|---|
| `src/lib/valuation/reference-case.ts` | Page-referenced transcription of the report and its underlying comparables |
| `src/lib/valuation/engine.ts` | Validated additive whole-price comparison and separate DRC calculations |
| `data/valuation/source-manifest.json` | Source fingerprint, image provenance and reviewed gallery URLs |
| `data/valuation/private/` | Ignored local original PDF and floor-plan copy; not exposed by the report APIs |
| `data/property-photo-galleries/gbawe-capital-valuation-2024.json` | Registered original photograph URLs |
| `docs/valuation-source-assessment.md` | Source assessment, arithmetic and unresolved discrepancies |
| `docs/valuation-model-literature-and-methodology.md` | Complete literature review, methodology and validation plan |
| `reports/valuation/` | Generated reference, methodology and assessment PDFs, plus file hashes |

The source remains unchanged at `C:\Users\Admin\Desktop\AVM DATA\Capital Valuation Report -Sample.pdf`. Its SHA-256 is `bc2d8d5f0e361b3ec0149c08035d3796b70900ce98a8b29673e59398c8a03585`. The private local copy is excluded from Git and API output tracing. Recreating a checkout requires separately supplying any private originals; public derivatives do not contain the source PDF, title documents or floor plan.

## Reproducing the documents and checks

```powershell
npm.cmd run valuation:test
npm.cmd run valuation:documents
npm.cmd run typecheck
npx.cmd playwright test e2e/valuation.spec.ts --workers=2
npm.cmd run photos:check
node scripts/verify-property-watermarks.mjs
npm.cmd run build
```

Browser checks require a local server. The reference case and PDF APIs use local reviewed evidence, so a database connection is not needed for them. Other pages retain their existing live/sample data configuration.

`valuation:documents` regenerates the PDFs and their manifest from the current case, engine and complete Markdown documents. The server endpoints produce the same report structure and calculations. `GET /api/valuation/report` creates the reference draft. `POST /api/valuation/report` validates case identity, options, rationale, positive opinion, acknowledgement and changed-assumption notes, then recalculates on the server. It rejects supplied client totals. `GET /api/valuation/methodology` and `GET /api/valuation/assessment` download the companion PDFs.

The source-extraction utility is `scripts/extract-valuation-source.py`, requiring the optional local tool `PyMuPDF==1.26.7`. It extracts text, renders page previews and preserves embedded photograph bytes; it is not a production dependency. Install it inside the workspace and run it explicitly:

```powershell
& 'C:\Users\Admin\AppData\Local\Programs\Python\Python312\python.exe' -m pip install --target .tools/python 'PyMuPDF==1.26.7' --no-deps
$env:PYTHONPATH = (Join-Path (Get-Location) '.tools/python')
& 'C:\Users\Admin\AppData\Local\Programs\Python\Python312\python.exe' scripts/extract-valuation-source.py 'C:\Users\Admin\Desktop\AVM DATA\Capital Valuation Report -Sample.pdf' '.shots/valuation-source'
```

Do not rerun the photograph apply workflow over the registered gallery: it intentionally rejects duplicate stamping. For different evidence or revised images, follow `docs/adding-property-photos.md`, inspect every preview and preserve the original source. The two supplied subject images are only 737 pixels wide; generative enhancement cannot establish additional factual detail.

## Interpreting the result

The historical source reproduction gives **GHS 1,211,700**, rounded to **GHS 1,212,000** at 27 September 2024. DRC independently gives **GHS 1,075,719.44**. Source disagreements about dates, addresses, units, adjustment explanations and title evidence remain visible. These outputs establish reproducible arithmetic, not current market accuracy, a fresh inspection, title verification or professional certification. The methodology document specifies the independent transaction evidence and validation work required for broader use.
