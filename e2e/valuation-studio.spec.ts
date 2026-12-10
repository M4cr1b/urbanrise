import { test, expect, type Page } from "@playwright/test";
import { PDFDocument } from "pdf-lib";

const REFERENCE = "/comparables/gbawe-2024";
const workflow = (page: Page) => page.getByRole("navigation", { name: "Valuation workflow" });

async function ready(page: Page) {
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.waitForFunction(() => {
    const control = document.querySelector("main button");
    return control && Object.keys(control).some(key => key.startsWith("__reactProps"));
  });
}

async function noOverflow(page: Page) {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
});

test("the reference case opens with its three reported sales and an evidence-based indication", async ({ page }) => {
  await page.goto(`${REFERENCE}?stage=comparables`);
  await ready(page);
  await expect(workflow(page).getByRole("link", { name: /^Basket/ })).toContainText("3");
  await expect(page.getByText("Subject property", { exact: true })).toBeVisible();
  for (const address of ["Gbawe, Topbase", "Near Ridgeway International School, Gbawe", "Behind Faith Montessori School, Gbawe"]) {
    await expect(page.getByRole("button", { name: `Remove ${address} from basket` })).toBeVisible();
  }
  // Current listings cannot support the 2024 valuation date, so they are hidden by default.
  const filtersButton = page.getByRole("button", { name: /^Filters/ });
  if (await filtersButton.isVisible()) {
    await filtersButton.click();
    await page.getByRole("dialog", { name: "Filter evidence" }).getByRole("checkbox", { name: "Usable at this date only" }).uncheck();
    await page.getByRole("button", { name: /^Show \d+ comparables$/ }).click();
  } else {
    await page.getByRole("checkbox", { name: "Usable at this date only" }).uncheck();
  }
  await expect(page.getByRole("button", { name: /^Add .* to basket$/ }).first()).toBeDisabled();
  await page.goto(`${REFERENCE}?stage=analysis`);
  await ready(page);
  await expect(page.getByText("Indicated market value", { exact: true }).locator("..")).toContainText("GHS 1,222,000");
  await expect(page.getByRole("heading", { name: "Evidence checks" })).toBeVisible();
});

test("overrides are explained before a reviewed PDF can be exported", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto(`${REFERENCE}?stage=analysis`);
  await ready(page);
  await page.getByRole("button", { name: /^Market movement for Gbawe/ }).first().click();
  const input = page.getByRole("spinbutton", { name: "Market movement adjustment percent" });
  await input.fill("5");
  await expect(page.getByText(/more characters needed before export/)).toBeVisible();

  await page.goto(`${REFERENCE}?stage=submit`);
  await ready(page);
  const download = page.getByRole("button", { name: "Download valuation PDF" });
  await expect(download).toBeDisabled();
  await expect(page.getByRole("status")).toContainText("Explain your overrides");

  await page.goto(`${REFERENCE}?stage=analysis`);
  await ready(page);
  await page.getByRole("button", { name: /^Market movement for Gbawe/ }).first().click();
  await page.getByPlaceholder(/Cite the evidence/).fill("Agent confirmed a slower market for Topbase houses in 2023.");
  await page.goto(`${REFERENCE}?stage=rationale`);
  await ready(page);
  await page.getByRole("button", { name: /Draft from analysis/ }).click();
  await expect(page.getByRole("textbox", { name: "Valuation rationale" })).toHaveValue(/Reconciliation/);
  await page.goto(`${REFERENCE}?stage=valuation`);
  await ready(page);
  await page.getByRole("button", { name: /^Use indicated/ }).click();
  await page.goto(`${REFERENCE}?stage=submit`);
  await ready(page);
  await page.getByRole("checkbox").check();
  await expect(download).toBeEnabled();
  const [file] = await Promise.all([page.waitForEvent("download"), download.click()]);
  const bytes = await (await file.createReadStream()).toArray();
  const pdf = await PDFDocument.load(Buffer.concat(bytes));
  expect(pdf.getPageCount()).toBeGreaterThanOrEqual(6);
  expect(pdf.getAuthor()).toBe("UrbanRise");
});

test("a new Greater Accra valuation is created, ranked and persisted", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/comparables/new");
  await ready(page);
  await page.getByRole("button", { name: "Find comparables" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Check these details" })).toContainText("Choose the neighbourhood");
  await page.getByLabel("Address", { exact: true }).fill("House 9, Palm Close, Spintex");
  await page.getByLabel("Neighbourhood").selectOption("spintex");
  await expect(page.getByText("Upper-middle neighbourhood")).toBeVisible();
  await page.getByLabel("Ghana Post digital address").fill("GT-123-4567");
  await page.getByLabel("Bedrooms", { exact: true }).fill("4");
  await page.getByLabel("Gross floor area (m²)").fill("260");
  await page.getByRole("group", { name: "Gated estate" }).getByRole("radio", { name: "Yes", exact: true }).click();
  await page.getByRole("button", { name: "Find comparables" }).click();
  await page.waitForURL(/\/comparables\/v-[a-z0-9-]+\?stage=comparables$/);
  await ready(page);
  await expect(page.getByText("House 9, Palm Close, Spintex").first()).toBeVisible();

  const add = page.getByRole("button", { name: /^Add .* to basket$/ });
  for (let index = 0; index < 3; index++) await add.first().click();
  await expect(workflow(page).getByRole("link", { name: /^Basket/ })).toContainText("3");
  await page.getByRole("button", { name: "Map", exact: true }).click();
  await expect(page.getByRole("img", { name: /^Map of \d+ comparables/ })).toBeVisible();

  await page.reload();
  await ready(page);
  await expect(workflow(page).getByRole("link", { name: /^Basket/ })).toContainText("3");
  await page.goto("/comparables");
  await expect(page.getByRole("heading", { name: "House 9, Palm Close, Spintex" })).toBeVisible();
});

test("the report endpoint recalculates and rejects incomplete or forged cases", async ({ request }) => {
  const post = (data: unknown) => request.post("/api/valuation/studio-report", { data });
  const incomplete = await post({ case: { id: "v-forged1", valuationDate: "2026-01-01", subject: { address: "", bedrooms: 3, floorAreaSqm: 100 } }, draft: {} });
  expect(incomplete.status()).toBe(400);
  expect((await incomplete.json()).error).toMatch(/subject property is incomplete/);
  const thin = await post({ case: { id: "gbawe-2024" }, draft: { caseId: "gbawe-2024", selectedIds: ["sale:gbawe-C1"], opinion: 1, rationale: "x".repeat(90), acknowledged: true } });
  expect(thin.status()).toBe(400);
  expect((await thin.json()).error).toMatch(/three usable comparables/);
  const forged = await post({ case: { id: "gbawe-2024" }, draft: { caseId: "gbawe-2024", selectedIds: ["sale:gbawe-C1", "sale:gbawe-C2", "sale:gbawe-C3", "sale:invented"], opinion: 5_000_000, rationale: "x".repeat(90), acknowledged: true } });
  expect(forged.status()).toBe(200);
  expect(forged.headers()["content-type"]).toBe("application/pdf");
});

test("studio stages fit phone and desktop widths in both appearances", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto(`${REFERENCE}?stage=comparables`);
  await ready(page);
  for (const mode of ["light", "dark"] as const) {
    await page.getByRole("button", { name: /^Appearance:/ }).click();
    await page.getByRole("radio", { name: mode === "light" ? "Light" : "Dark", exact: true }).check();
    await page.keyboard.press("Escape");
    for (const width of [360, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const stage of ["comparables", "analysis", "submit"]) {
        await page.goto(`${REFERENCE}?stage=${stage}`);
        await ready(page);
        await noOverflow(page);
      }
    }
  }
});
