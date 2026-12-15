import { test, expect, type Page } from "@playwright/test";
import path from "node:path";
import { PDFDocument, PDFName, PDFDict } from "pdf-lib";

const CASE_ID = "v-e2e-case";
const SALES = ["sale:gbawe-C1", "sale:gbawe-C2", "sale:gbawe-C3"];
const FIXTURES = ["front", "side", "kitchen"].map(name => path.join(__dirname, "fixtures", `${name}.jpg`));
const today = () => new Date().toISOString().slice(0, 10);
const workflow = (page: Page) => page.getByRole("navigation", { name: "Valuation workflow" });
/** Internal or confidential wording that must never reach users. */
const BANNED = /source pp|years'-purchase|elasticity|recalculated on the server|reconstruction|Okyere|Ampofo|Folio|decision-support|negotiation margin|0\.6|squared/i;

async function ready(page: Page) {
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await page.waitForFunction(() => {
    const control = document.querySelector("main button, main a");
    return control && Object.keys(control).some(key => key.startsWith("__react"));
  });
}

/** Seed a saved Adenta valuation with the three reported sales in its basket. */
async function seedCase(page: Page) {
  await page.goto("/comparables");
  await page.evaluate(([id, date, sales]) => {
    const subject = { address: "House 14, Lakeside Road, Adenta", localityId: "adenta", typeLabel: "House", form: "detached", storeys: 1, bedrooms: 4, bathrooms: 4, floorAreaSqm: 240, plotAreaSqm: 650, condition: "new", specification: "standard", furnishing: "unfurnished", tenure: "leasehold", leaseYearsRemaining: 60, title: "registered-deed", road: "tarred", reliableWater: true, powerBackup: null, gated: false, boysQuarters: null, pool: false, perimeterWall: true, floodRisk: null };
    localStorage.setItem("urbanrise.studio.cases.v1", JSON.stringify([{ id, title: subject.address, createdAt: new Date().toISOString(), valuationDate: date, purpose: "Mortgage / loan security", client: "", subject }]));
    localStorage.setItem(`urbanrise.studio.draft.${id}.v1`, JSON.stringify({ version: 1, caseId: id, selectedIds: sales, savedAt: new Date().toISOString() }));
  }, [CASE_ID, today(), SALES] as const);
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
});

test("the source reconstruction and its documents are hidden from users", async ({ page, request }) => {
  await page.goto("/comparables?stage=analysis");
  await expect(page).toHaveURL(/\/comparables$/);
  for (const route of ["report", "methodology", "assessment"]) {
    expect((await request.get(`/api/valuation/${route}`)).status()).toBe(404);
  }
  expect((await request.post("/api/valuation/report", { data: {} })).status()).toBe(404);
  await page.goto("/comparables/gbawe-2024?stage=comparables");
  await expect(page.getByRole("heading", { name: "We can’t find this valuation" })).toBeVisible();
  await page.goto("/search");
  await expect(page.getByRole("navigation", { name: "Valuation workflow" })).toHaveCount(0);
});

test("the hub matches the other collections and starts empty", async ({ page }) => {
  await page.goto("/comparables");
  await ready(page);
  await expect(page.getByRole("heading", { level: 1, name: "Value a property" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "No valuations yet" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Valuation workflow" })).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText(BANNED);
});

test("a new valuation with photographs is created, compared and edited", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/comparables/new");
  await ready(page);
  await page.getByRole("button", { name: "Find comparables" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Check these details" })).toContainText("Choose the neighbourhood");
  await page.getByLabel("Address", { exact: true }).fill("House 9, Palm Close, Spintex");
  await page.getByLabel("Neighbourhood").selectOption("spintex");
  await expect(page.getByText("Upper-middle area")).toBeVisible();
  await page.getByLabel("Bedrooms", { exact: true }).fill("4");
  await page.getByLabel("Size (sqm)", { exact: true }).fill("260");
  await page.getByRole("group", { name: "Gated estate" }).getByRole("radio", { name: "Yes", exact: true }).click();
  await page.getByLabel("Choose subject photographs").setInputFiles(FIXTURES);
  await expect(page.getByRole("list", { name: "Subject photographs" }).getByRole("listitem")).toHaveCount(3);
  await expect(page.getByText("Cover", { exact: true })).toBeVisible();
  await page.getByRole("list", { name: "Subject photographs" }).getByRole("listitem").nth(2).getByLabel("Category").selectOption("Kitchen");
  await page.getByRole("button", { name: "Find comparables" }).click();
  await page.waitForURL(/\/comparables\/v-[a-z0-9-]+\?stage=comparables$/);
  await ready(page);
  await expect(page.locator("main img[src^='blob:']").first()).toBeVisible();

  const add = page.getByRole("button", { name: /^Add .* to shortlist$/ });
  for (let index = 0; index < 3; index++) await add.first().click();
  await expect(workflow(page).getByRole("link", { name: /^Shortlist/ })).toContainText("3");
  await expect(workflow(page).getByRole("link", { name: "Report" })).toBeVisible();

  await page.getByRole("button", { name: "The home & brief" }).click();
  await page.getByRole("button", { name: "Edit the home & photographs" }).click();
  await page.getByRole("dialog").getByLabel("Bedrooms", { exact: true }).fill("5");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Your changes to the home are saved.")).toBeVisible();
  await expect(page.getByText("5 bed").first()).toBeVisible();

  await page.reload();
  await ready(page);
  await expect(workflow(page).getByRole("link", { name: /^Shortlist/ })).toContainText("3");
  await page.goto("/comparables");
  await expect(page.getByText("House 9, Palm Close, Spintex")).toBeVisible();
  await expect(page.locator("main img[src^='blob:']").first()).toBeVisible();
});

test("changed adjustments need a reason, and the report carries the photographs", async ({ page }) => {
  test.setTimeout(120_000);
  await seedCase(page);
  await page.goto(`/comparables/${CASE_ID}?stage=comparables`);
  await ready(page);
  await page.getByRole("button", { name: "The home & brief" }).click();
  await page.getByRole("button", { name: "Edit the home & photographs" }).click();
  await page.getByLabel("Choose subject photographs").setInputFiles(FIXTURES);
  await expect(page.getByRole("list", { name: "Subject photographs" }).getByRole("listitem")).toHaveCount(3);
  await page.getByRole("button", { name: "Save changes" }).click();

  await page.goto(`/comparables/${CASE_ID}?stage=analysis`);
  await ready(page);
  await expect(page.locator("main")).not.toContainText(BANNED);
  await page.getByRole("button", { name: /^Condition & age for / }).first().click();
  await page.getByRole("button", { name: "Compare photographs" }).click();
  await expect(page.getByRole("region", { name: "Subject" }).locator("img").first()).toBeVisible();
  // On phones the comparison opens over the adjustment sheet; close every open sheet.
  for (let open = await page.locator("dialog[open]").count(); open > 0; open = await page.locator("dialog[open]").count()) await page.keyboard.press("Escape");
  await page.getByRole("button", { name: /^Market movement for / }).first().click();
  await page.getByRole("spinbutton", { name: "Market movement adjustment percent" }).fill("5");
  await expect(page.getByText(/more characters needed before export/)).toBeVisible();

  await page.goto(`/comparables/${CASE_ID}?stage=submit`);
  await ready(page);
  const download = page.getByRole("button", { name: "Download valuation report" });
  await expect(download).toBeDisabled();
  await expect(page.getByRole("status").filter({ hasText: "Almost there" })).toContainText("why you changed the adjustments");

  await page.goto(`/comparables/${CASE_ID}?stage=analysis`);
  await ready(page);
  await page.getByRole("button", { name: /^Market movement for / }).first().click();
  await page.getByPlaceholder(/A sentence is enough/).fill("Agent confirmed slower price growth for these houses.");
  await page.goto(`/comparables/${CASE_ID}?stage=rationale`);
  await ready(page);
  await page.getByRole("button", { name: /Draft from my analysis/ }).click();
  await expect(page.getByRole("textbox", { name: "Valuation rationale" })).toHaveValue(/adjusted evidence ranges/);
  await page.goto(`/comparables/${CASE_ID}?stage=valuation`);
  await ready(page);
  await page.getByRole("button", { name: /^Use suggested/ }).click();
  await page.goto(`/comparables/${CASE_ID}?stage=submit`);
  await ready(page);
  await expect(page.getByText("3 included")).toBeVisible();
  await page.getByRole("checkbox").check();
  await expect(download).toBeEnabled();
  const [file] = await Promise.all([page.waitForEvent("download"), download.click()]);
  const pdf = await PDFDocument.load(Buffer.concat(await (await file.createReadStream()).toArray()));
  expect(pdf.getPageCount()).toBeGreaterThanOrEqual(8);
  expect(pdf.getAuthor()).toBe("UrbanRise");
  // Count embedded raster images across pages: the three photographs (cover reuses one).
  const images = new Set<string>();
  for (const pdfPage of pdf.getPages()) {
    const xObjects = pdfPage.node.Resources()?.lookup(PDFName.of("XObject"), PDFDict);
    xObjects?.keys().forEach(key => images.add(String(xObjects.get(key))));
  }
  expect(images.size).toBeGreaterThanOrEqual(3);
});

test("the report endpoint recalculates and rejects incomplete cases", async ({ request }) => {
  const post = (data: unknown) => request.post("/api/valuation/studio-report", { data });
  const subject = { address: "House 3, Gbawe", localityId: "gbawe", bedrooms: 6, floorAreaSqm: 260 };
  const incomplete = await post({ case: { id: "v-forged1", valuationDate: today(), subject: { ...subject, address: "" } }, draft: {} });
  expect(incomplete.status()).toBe(400);
  expect((await incomplete.json()).error).toMatch(/subject property is incomplete/);
  const valuation = { id: "v-api-case", valuationDate: today(), purpose: "Sale", subject };
  const thin = await post({ case: valuation, draft: { caseId: "v-api-case", selectedIds: [SALES[0]], opinion: 1, rationale: "x".repeat(90), acknowledged: true } });
  expect(thin.status()).toBe(400);
  expect((await thin.json()).error).toMatch(/three usable comparables/);
  const forged = await post({ case: valuation, draft: { caseId: "v-api-case", selectedIds: [...SALES, "sale:invented"], opinion: 1_500_000, rationale: "x".repeat(90), acknowledged: true }, photos: [{ category: "Kitchen", jpegBase64: "bm90IGEganBlZw==" }] });
  expect(forged.status()).toBe(200);
  expect(forged.headers()["content-type"]).toBe("application/pdf");
});

test("studio stages fit phone and desktop widths in both appearances", async ({ page }) => {
  test.setTimeout(120_000);
  await seedCase(page);
  await page.goto(`/comparables/${CASE_ID}?stage=comparables`);
  await ready(page);
  for (const mode of ["light", "dark"] as const) {
    await page.getByRole("button", { name: /^Appearance:/ }).click();
    await page.getByRole("radio", { name: mode === "light" ? "Light" : "Dark", exact: true }).check();
    await page.keyboard.press("Escape");
    for (const width of [360, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const stage of ["comparables", "analysis", "submit"]) {
        await page.goto(`/comparables/${CASE_ID}?stage=${stage}`);
        await ready(page);
        await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
      }
      await page.goto("/comparables");
      await ready(page);
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
    }
  }
});
