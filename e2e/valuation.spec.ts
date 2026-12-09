import { test, expect, type Locator, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { PDFArray, PDFDocument, PDFRawStream, decodePDFRawStream } from "pdf-lib";

const CASE_ID = "gbawe-capital-2024";
const DRAFT_KEY = `urbanrise.valuation.${CASE_ID}.v1`;
const metric = (page: Page, label: string) => page.getByText(label, { exact: true }).first().locator("..").locator("strong, dd");
const acknowledgement = (page: Page) => page.getByRole("checkbox", { name: /^I have reviewed the source notes/ });
const exportButton = (page: Page) => page.getByRole("button", { name: "Download valuation PDF", exact: true });
const comparison = (page: Page) => page.getByRole("table", { name: "Comparable property comparison", exact: true });
const comparisonRegion = (page: Page) => page.getByRole("region", { name: "Property comparison", exact: true });
const basket = (page: Page) => page.getByRole("navigation", { name: "Valuation workflow" }).getByRole("link", { name: /^Basket/ });

function comparisonRow(page: Page, label: string) {
  const table = comparison(page);
  return table.getByRole("row").filter({ has: page.getByText(label, { exact: true }) });
}

async function expandDetails(page: Page, title: string) {
  const summary = page.locator("summary").filter({ hasText: title }).first();
  await expect(summary).toBeVisible();
  if (!await summary.evaluate(element => element.closest("details")?.open)) await summary.click();
}

async function expectNoPageOverflow(page: Page) {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
  expect(await page.locator("main").evaluate(element => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(1);
}

async function expectLoadedCover(image: Locator) {
  await image.evaluate(async (element: HTMLImageElement) => { await element.decode(); });
  expect(await image.evaluate(element => getComputedStyle(element).objectFit)).toBe("cover");
}

async function openStage(page: Page, stage = "comparables") {
  await page.goto(`/comparables?stage=${stage}`);
  await waitForWorkspace(page);
}

async function openHub(page: Page) {
  await page.goto("/comparables");
  await expect(page.getByRole("heading", { level: 1, name: "Comparable properties", exact: true })).toBeVisible();
  await waitForWorkspace(page);
}

async function waitForWorkspace(page: Page) {
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.waitForFunction(() => {
    const control = document.querySelector("main input") ?? document.querySelector("main button");
    return control && Object.keys(control).some(key => key.startsWith("__reactProps"));
  });
}

async function useCalculation(page: Page) {
  await openStage(page, "valuation");
  await page.getByRole("button", { name: /^Use calculated GHS/ }).click();
}

async function pdfFromBytes(bytes: Uint8Array, minimumPages: number) {
  expect(Buffer.from(bytes).subarray(0, 5).toString("ascii")).toBe("%PDF-");
  const pdf = await PDFDocument.load(bytes);
  expect(pdf.getPageCount()).toBeGreaterThanOrEqual(minimumPages);
  expect(pdf.getAuthor()).toBe("UrbanRise");
  // Check actual page drawing instructions rather than metadata or a filename.
  const watermarkHex = Buffer.from("URBANRISE").toString("hex").toUpperCase();
  for (const [index, page] of pdf.getPages().entries()) {
    const contents = page.node.Contents();
    const streams = contents instanceof PDFArray
      ? Array.from({ length: contents.size() }, (_, item) => pdf.context.lookup(contents.get(item)))
      : [contents];
    const instructions = streams.filter((stream): stream is PDFRawStream => stream instanceof PDFRawStream)
      .map(stream => Buffer.from(decodePDFRawStream(stream).decode()).toString("latin1")).join("\n");
    expect(instructions.toUpperCase(), `UrbanRise watermark on PDF page ${index + 1}`).toContain(watermarkHex);
  }
  return pdf;
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
});

test("property hub shows only the added subject and keeps its record and valuation accessible", async ({ page }) => {
  test.setTimeout(60_000);
  await openHub(page);
  const property = page.getByRole("article", { name: "Plot No. 4475, Block 2, Gbawe, Accra", exact: true });
  await expect(page.getByRole("article")).toHaveCount(1);
  await expect(property).toBeVisible();
  await expect(property).toContainText("GHS 1,212,000");
  await expect(property).toContainText("Mustapha Okyere");
  await expect(property).toContainText(/27 Sept? 2024/);
  await expect(page.getByRole("table")).toHaveCount(0);
  await expect(page.getByRole("article", { name: /\bC[123]\b|Topbase|Ridgeway|Faith Montessori/i })).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Valuation workflow", includeHidden: true })).toBeHidden();
  await expect(page.getByRole("link", { name: /^Basket/ })).toHaveCount(0);

  const search = page.getByRole("textbox", { name: "Search added properties", exact: true });
  for (const term of ["Mustapha", "GS-0234-9143"]) {
    await search.fill(term);
    await expect(property).toBeVisible();
    await expect(page.getByRole("article")).toHaveCount(1);
  }
  await search.fill("Ridgeway");
  await expect(page.getByRole("article")).toHaveCount(0);
  await page.getByRole("button", { name: "Clear filters", exact: true }).click();
  await expect(search).toHaveValue("");
  await expect(property).toBeVisible();
  const status = page.getByRole("combobox", { name: "Record status", exact: true });
  await status.selectOption("sold");
  await expect(page.getByRole("article")).toHaveCount(0);
  await page.getByRole("button", { name: "Clear filters", exact: true }).click();
  await expect(status).toHaveValue("all");
  await expect(property).toBeVisible();
  await status.selectOption("valued");
  await expect(property).toBeVisible();

  const photo = property.getByRole("button", { name: "View property photographs", exact: true });
  await expectLoadedCover(photo.locator("img"));
  await photo.click();
  const photographs = page.getByRole("dialog", { name: "Property photographs", exact: true });
  await expect(photographs).toBeVisible();
  await expect(photographs.locator("img")).toHaveCount(2);
  for (const filename of ["01.jpeg", "02.jpeg"]) {
    await expect(photographs.locator(`a[href="/properties/gbawe-capital-valuation-2024/${filename}"]`).first()).toBeVisible();
  }
  await page.getByRole("button", { name: "Close property photographs", exact: true }).click();
  await property.getByRole("button", { name: "Property details", exact: true }).click();
  const details = page.getByRole("dialog", { name: "Property details", exact: true });
  await expect(details).toBeVisible();
  await expect(details).toContainText("Mustapha Okyere");
  await expect(details.getByRole("link", { name: "Reference valuation PDF", exact: true })).toHaveAttribute("href", "/api/valuation/report");
  await page.getByRole("button", { name: "Close property details", exact: true }).click();
  const valuation = property.getByRole("link", { name: "Open valuation", exact: true });
  await expect(valuation).toHaveAttribute("href", "/comparables?stage=valuation");
  await valuation.click();
  await expect(page).toHaveURL(/\/comparables\?stage=valuation$/);
  const allProperties = page.getByRole("link", { name: "All properties", exact: true });
  await expect(allProperties).toHaveAttribute("href", "/comparables");
  await allProperties.click();
  await expect(page.getByRole("heading", { level: 1, name: "Comparable properties", exact: true })).toBeVisible();
  await expect(property).toBeVisible();
});

test("comparison columns retain dated evidence, source parties and honest photographs", async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await openStage(page);
  await expect(page.getByRole("navigation", { name: "Valuation workflow" }).getByRole("link", { name: "Evidence", exact: true })).toHaveAttribute("href", "/comparables?stage=comparables");
  const table = comparison(page);
  const subject = table.getByRole("columnheader", { name: /Subject property/ });
  await expect(subject).toBeVisible();
  for (const id of ["C1", "C2", "C3"]) {
    const header = table.getByRole("columnheader", { name: new RegExp(`\\b${id}\\b`) });
    await expect(header).toBeVisible();
    await expect(header.locator("img")).toHaveCount(0);
    await expect(table.getByLabel(`No photograph provided for ${id}`, { exact: true })).toBeVisible();
  }
  await expect(table.locator("img")).toHaveCount(1);
  const dates = comparisonRow(page, "Date valued / sold");
  await expect(dates).toContainText(/27 Sept? 2024/);
  await expect(dates).toContainText(/Feb\s*2023/);
  await expect(dates).toContainText(/May\s*2022/);
  await expect(dates).toContainText(/Oct\s*2022/);
  await expect(dates.getByText("Valued", { exact: true })).toBeVisible();
  await expect(dates.getByText("Sold", { exact: true })).toHaveCount(3);
  const parties = comparisonRow(page, "Valuer / agent");
  await expect(parties).toContainText("Mustapha Okyere");
  await expect(parties.getByText(/Pacific Real Estate Property Consult/)).toHaveCount(3);
  await expect(page.getByRole("dialog", { name: "Case details", exact: true })).not.toBeVisible();
  await expect(page.getByText(/Reference report imported · 17 pages/)).not.toBeVisible();
  await page.getByRole("button", { name: "Case details", exact: true }).click();
  const details = page.getByRole("dialog", { name: "Case details", exact: true });
  await expect(details).toBeVisible();
  await expect(details.getByText("Capital Valuation Report -Sample.pdf", { exact: true })).toBeVisible();
  const methodology = details.getByRole("link", { name: /methodology/i });
  await expect(methodology).not.toBeVisible();
  await expandDetails(page, "Documents & working copy");
  await expect(methodology).toBeVisible();
  await expect(methodology).toHaveAttribute("href", "/api/valuation/methodology");
  await page.getByRole("button", { name: "Close case details", exact: true }).click();
  const subjectPhoto = page.getByRole("button", { name: "View subject photographs", exact: true });
  await expectLoadedCover(subjectPhoto.locator("img"));
  const imageBounds = await subjectPhoto.locator("img").boundingBox();
  expect(imageBounds).not.toBeNull();
  expect(imageBounds!.width / imageBounds!.height).toBeCloseTo(4 / 3, 1);
  await subjectPhoto.click();
  const photographs = page.getByRole("dialog", { name: /Subject photographs/i });
  await expect(photographs).toBeVisible();
  await expect(photographs.locator("img")).toHaveCount(2);
  await photographs.locator("img").first().evaluate(async (image: HTMLImageElement) => { await image.decode(); });
  for (const filename of ["01.jpeg", "02.jpeg"]) {
    await expect(photographs.locator(`a[href="/properties/gbawe-capital-valuation-2024/${filename}"]`).first()).toBeVisible();
  }
  await page.getByRole("button", { name: /Close subject photographs/i }).click();

  const search = page.getByRole("textbox", { name: "Search comparable evidence", exact: true });
  await search.fill("Ridgeway");
  await expect(table.getByRole("columnheader", { name: /\bC2\b/ })).toBeVisible();
  await expect(table.getByRole("columnheader", { name: /\bC1\b/ })).toHaveCount(0);
  await expect(table.getByRole("columnheader", { name: /\bC3\b/ })).toHaveCount(0);
  await expect(subject).toBeVisible();
  await search.fill("no-such-comparable-997");
  for (const id of ["C1", "C2", "C3"]) await expect(table.getByRole("columnheader", { name: new RegExp(`\\b${id}\\b`) })).toHaveCount(0);
  await expect(subject).toBeVisible();
  await search.fill("");
  await expect(table.getByRole("button", { name: /^Remove C[123] from basket$/ })).toHaveCount(3);

  // On a desktop-sized narrow workspace the subject stays fixed while evidence scrolls.
  await page.setViewportSize({ width: 1024, height: 1000 });
  const region = comparisonRegion(page);
  await region.evaluate(element => { element.scrollLeft = 0; });
  const initial = await subject.boundingBox();
  expect(initial).not.toBeNull();
  expect(await region.evaluate(element => element.scrollWidth - element.clientWidth)).toBeGreaterThan(0);
  await region.evaluate(element => { element.scrollLeft = element.scrollWidth; });
  expect(await region.evaluate(element => element.scrollLeft)).toBeGreaterThan(0);
  const scrolled = await subject.boundingBox();
  expect(scrolled).not.toBeNull();
  expect(Math.abs(scrolled!.x - initial!.x)).toBeLessThanOrEqual(1);
  await expectNoPageOverflow(page);
});

test("mobile comparison retains the subject while switching to one comparable", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 1000 });
  await openStage(page);
  const select = page.getByRole("combobox", { name: "Compare property", exact: true });
  await expect(select).toBeVisible();
  await select.selectOption("C2");
  const table = comparison(page);
  await expect(table.getByRole("columnheader", { name: /Subject property/ })).toBeVisible();
  await expect(table.getByRole("columnheader", { name: /\bC2\b/ })).toBeVisible();
  await expect(table.getByRole("columnheader", { name: /\bC1\b/ })).not.toBeVisible();
  await expect(table.getByRole("columnheader", { name: /\bC3\b/ })).not.toBeVisible();
  const dates = comparisonRow(page, "Date valued / sold");
  await expect(dates.getByText(/^27 Sept? 2024$/)).toBeVisible();
  await expect(dates.getByText(/May\s*2022/)).toBeVisible();
  await expect(dates.getByRole("rowheader")).toHaveCount(1);
  await expect(dates.getByRole("cell")).toHaveCount(1);
  const subjectBounds = await dates.getByRole("rowheader").boundingBox();
  const comparableBounds = await dates.getByRole("cell").boundingBox();
  expect(subjectBounds).not.toBeNull();
  expect(comparableBounds).not.toBeNull();
  expect(Math.abs(subjectBounds!.y - comparableBounds!.y)).toBeLessThanOrEqual(1);
  await expectNoPageOverflow(page);
});

test("basket selection controls the workflow badge and blocks unsupported aggregate values", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await openStage(page);
  await expect(basket(page).locator("span")).toHaveText("3");
  await page.getByRole("button", { name: "Remove C1 from basket", exact: true }).click();
  await expect(basket(page).locator("span")).toHaveText("2");
  await openStage(page, "shortlist");
  await expect(comparison(page).getByRole("columnheader", { name: /\bC1\b/ })).toHaveCount(0);
  for (const id of ["C2", "C3"]) await expect(comparison(page).getByRole("columnheader", { name: new RegExp(`\\b${id}\\b`) })).toBeVisible();
  await openStage(page, "analysis");
  await expect(metric(page, "Calculated indication")).toHaveText("—");
  await expect(page.getByText("At least 3 usable comparable sales are required.", { exact: true })).toBeVisible();
  await openStage(page, "valuation");
  await expect(page.getByRole("button", { name: /^Use calculated/ })).toBeDisabled();
  await openStage(page);
  await page.getByRole("button", { name: "Add C1 to basket", exact: true }).click();
  await expect(basket(page).locator("span")).toHaveText("3");
  await openStage(page, "analysis");
  await expect(metric(page, "Calculated indication")).toHaveText("GHS 1,212,000");
});

test("source arithmetic and manual scenarios are explicit and require departure notes", async ({ page }) => {
  test.setTimeout(90_000);
  await openStage(page, "analysis");
  await expect(metric(page, "Calculated indication")).toHaveText("GHS 1,212,000");
  await expandDetails(page, "Reconciliation");
  await expect(metric(page, "Before rounding")).toHaveText("GHS 1,211,700");
  await expandDetails(page, "Cost cross-check");
  const costs = page.getByRole("region", { name: "Cost cross-check table", exact: true });
  await expect(costs.getByRole("row").filter({ has: page.getByRole("rowheader", { name: "Total", exact: true }) })).toContainText("GHS 1,075,719.44");
  const table = page.getByRole("region", { name: "Adjustment table", exact: true });
  await expect(table.getByRole("row").filter({ has: page.getByRole("rowheader", { name: /^C2\b/ }) })).toContainText("GHS 1,146,600");
  await page.getByRole("spinbutton", { name: "C1 Date of sale adjustment percent", exact: true }).fill("20");
  await expandDetails(page, "More adjustments");
  await page.getByRole("spinbutton", { name: "C2 reconciliation weight", exact: true }).fill("2");
  await expect(metric(page, "Before rounding")).toHaveText("GHS 1,243,800");
  await useCalculation(page);
  await openStage(page, "submit");
  await acknowledgement(page).check();
  await expect(exportButton(page)).toBeDisabled();

  await openStage(page, "analysis");
  await page.getByRole("textbox", { name: /^C1 · Justification/ }).fill("A review scenario tests the sensitivity of the source time adjustment; new market support remains required.");
  await page.getByRole("textbox", { name: /^C2 · Justification/ }).fill("A manual scenario gives C2 twice the reconciliation weight to demonstrate sensitivity, rather than automatic evidence scoring.");
  await openStage(page, "submit");
  await acknowledgement(page).check();
  await expect(exportButton(page)).toBeEnabled();
  await openStage(page, "analysis");
  await page.getByRole("button", { name: "Restore source assumptions", exact: true }).click();
  await expandDetails(page, "Reconciliation");
  await expandDetails(page, "More adjustments");
  await expect(metric(page, "Before rounding")).toHaveText("GHS 1,211,700");
  await expect(page.getByRole("spinbutton", { name: "C1 Date of sale adjustment percent", exact: true })).toHaveValue("5");
  await expect(page.getByRole("spinbutton", { name: "C2 reconciliation weight", exact: true })).toHaveValue("1");
});

test("date changes and nonpositive opinions cannot pass the reviewed export gate", async ({ page }) => {
  await openStage(page, "valuation");
  const opinion = page.getByRole("spinbutton", { name: "Opinion of value (GHS)", exact: true });
  await opinion.fill("-100");
  await openStage(page, "submit");
  await acknowledgement(page).check();
  await expect(exportButton(page)).toBeDisabled();
  await useCalculation(page);
  const effectiveDate = page.getByLabel("Date valued", { exact: true });
  await effectiveDate.fill("2025-09-27");
  await expect(metric(page, "Calculated indication")).toHaveText("—");
  await expect(effectiveDate).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText("A different date needs reassessed market evidence.", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Use calculated/ })).toBeDisabled();
  await page.getByRole("button", { name: /^Restore 27 Sept? 2024$/ }).click();
  await expect(effectiveDate).toHaveValue("2024-09-27");
  await expect(metric(page, "Calculated indication")).toHaveText("GHS 1,212,000");
});

test("browser drafts persist by case without overwriting legacy or other case records", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await openStage(page);
  const legacy = JSON.stringify({ ids: ["legacy-property"], rationale: "Existing listing workflow", opinion: 777000 });
  const otherCase = JSON.stringify({ caseId: "another-case", opinion: 555000 });
  await page.evaluate(({ legacy, otherCase }) => {
    localStorage.setItem("urbanrise.shortlist.v1", legacy);
    localStorage.setItem("urbanrise.valuation.another-case.v1", otherCase);
  }, { legacy, otherCase });
  await page.getByRole("button", { name: "Remove C3 from basket", exact: true }).click();
  await openStage(page, "rationale");
  const rationale = "This saved case-specific review retains the historical reference date and distinguishes the reported source evidence from independent transaction verification.";
  await page.getByRole("textbox", { name: "Valuation rationale", exact: true }).fill(rationale);
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Valuation rationale", exact: true })).toHaveValue(rationale);
  const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!), DRAFT_KEY);
  expect(saved.caseId).toBe(CASE_ID);
  expect(saved.selectedIds).toEqual(["C1", "C2"]);
  expect(await page.evaluate(() => localStorage.getItem("urbanrise.shortlist.v1"))).toBe(legacy);
  expect(await page.evaluate(() => localStorage.getItem("urbanrise.valuation.another-case.v1"))).toBe(otherCase);
  // A record with a foreign identity under this key must not hydrate into this case.
  await page.evaluate(key => localStorage.setItem(key, JSON.stringify({ version: 1, caseId: "another-case", selectedIds: [], rationale: "Foreign draft", opinion: 555000 })), DRAFT_KEY);
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Valuation rationale", exact: true })).not.toHaveValue("Foreign draft");
  await expect(basket(page).locator("span")).toHaveText("3");
});

test("reviewed and reference downloads contain complete watermarked PDF pages", async ({ page, request }) => {
  test.setTimeout(120_000);
  await useCalculation(page);
  await openStage(page, "submit");
  await expect(exportButton(page)).toBeDisabled();
  await acknowledgement(page).check();
  await expect(exportButton(page)).toBeEnabled();
  const [download] = await Promise.all([page.waitForEvent("download"), exportButton(page).click()]);
  expect(download.suggestedFilename()).toBe(`UrbanRise-${CASE_ID}-valuation-draft.pdf`);
  expect(await download.failure()).toBeNull();
  const downloadedPath = await download.path();
  expect(downloadedPath).not.toBeNull();
  await pdfFromBytes(await readFile(downloadedPath!), 9);
  await expect(page.getByRole("status")).toContainText("valuation draft has been downloaded");
  for (const [route, minimumPages] of [["report", 9], ["methodology", 2], ["assessment", 2]] as const) {
    const response = await request.get(`/api/valuation/${route}`);
    expect(response.status(), route).toBe(200);
    expect(response.headers()["content-type"]).toContain("application/pdf");
    expect(response.headers()["content-disposition"]).toContain("attachment");
    await pdfFromBytes(await response.body(), minimumPages);
  }
});

test("report requests reject forged totals, identities, dates and nonpositive opinions", async ({ request }) => {
  const valid = {
    caseId: CASE_ID, options: { selectedIds: ["C1", "C2", "C3"], valuationDate: "2024-09-27" },
    rationale: "This historical reconstruction uses the three reported transactions and source adjustments, while retaining the unresolved source discrepancies and independent-verification limitations.",
    opinion: 1212000, reviewer: "Browser test reviewer", acknowledged: true, adjustmentNotes: {},
  };
  const invalidRequests = [
    { ...valid, roundedValue: 1 },
    { ...valid, caseId: "unknown-case" },
    { ...valid, options: { ...valid.options, selectedIds: ["C1", "C2", "fabricated"] } },
    { ...valid, options: { ...valid.options, valuationDate: "2025-09-27" } },
    { ...valid, opinion: -1 },
    { ...valid, opinion: 0 },
    { ...valid, opinion: null },
    { ...valid, opinion: undefined },
    { ...valid, acknowledged: false },
    { ...valid, options: { ...valid.options, weights: { C1: 2 } } },
  ];
  for (const payload of invalidRequests) {
    const response = await request.post("/api/valuation/report", { data: payload });
    expect(response.status(), JSON.stringify(payload)).toBe(400);
    const body = await response.json();
    expect(body.error).toEqual(expect.any(String));
    expect(body.error.length).toBeGreaterThan(0);
  }
});

test("hub, comparison and analysis fit both appearances without page overflow", async ({ page }) => {
  test.setTimeout(120_000);
  await openStage(page, "analysis");
  for (const mode of ["light", "dark"] as const) {
    await page.getByRole("button", { name: /^Appearance:/ }).click();
    await page.getByRole("radio", { name: mode === "light" ? "Light" : "Dark", exact: true }).check();
    await expect(page.locator("html")).toHaveAttribute("data-theme", mode);
    await page.keyboard.press("Escape");
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expectNoPageOverflow(page);
      const table = page.getByRole("region", { name: "Adjustment table", exact: true });
      await table.scrollIntoViewIfNeeded();
      await expect(table).toBeInViewport();
      await table.evaluate(element => { element.scrollLeft = element.scrollWidth; });
      await expect(page.getByRole("spinbutton", { name: "C3 Date of sale adjustment percent", exact: true })).toBeVisible();
      await page.getByRole("button", { name: "Restore source assumptions", exact: true }).scrollIntoViewIfNeeded();
      await expect(page.getByRole("button", { name: "Restore source assumptions", exact: true })).toBeInViewport();
      await openStage(page);
      await expect(comparisonRegion(page)).toBeVisible();
      if (width < 768) {
        await page.getByRole("combobox", { name: "Compare property", exact: true }).selectOption("C2");
        await expect(comparison(page).getByRole("columnheader", { name: /\bC2\b/ })).toBeVisible();
      }
      await expectNoPageOverflow(page);
      await openHub(page);
      await expect(page.getByRole("article")).toHaveCount(1);
      await expect(page.getByRole("button", { name: "View property photographs", exact: true })).toBeVisible();
      await expectNoPageOverflow(page);
      await openStage(page, "analysis");
    }
  }
});
