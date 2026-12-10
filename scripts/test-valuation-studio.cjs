// Valuation studio model checks, run with the repository's read-only TypeScript loader.
(async () => {
  const { default: test } = await import("node:test");
  const { default: assert } = await import("node:assert/strict");
  const { default: path } = await import("node:path");
  const { localTsLoader } = await import("./lib/load-local-ts.mjs");
  const root = path.resolve(__dirname, "..");
  const load = localTsLoader(root);
  const { matchLocality, distanceKm, hubAccess } = load(path.join(root, "src/lib/valuation/studio/localities.ts"));
  const { analyseComparable, reconcile, DEFAULT_ASSUMPTIONS, FACTORS } = load(path.join(root, "src/lib/valuation/studio/model.ts"));
  const { REPORTED_SALES, REFERENCE_STUDIO_CASE, listingToComparable } = load(path.join(root, "src/lib/valuation/studio/pool.ts"));
  const { sanitizeSubject, sanitizeDraft, defaultDraft } = load(path.join(root, "src/lib/valuation/studio/validate.ts"));
  const { draftRationale } = load(path.join(root, "src/lib/valuation/studio/narrative.ts"));
  const subject = REFERENCE_STUDIO_CASE.subject;
  const date = REFERENCE_STUDIO_CASE.valuationDate;
  const listing = (overrides = {}) => ({
    id: "demo", address: "Adenta, SSNIT", district: "Adentan Municipal Assembly", region: "Greater Accra", type: "House", style: "Detached",
    storey: "Single Storey", bedrooms: 4, bathrooms: 4, floorAreaSqm: 220, askingPrice: 2_000_000, status: "Available", tenure: "Leasehold",
    remainingLeaseTerm: "Not specified", ecoRating: "C", greenFeatures: [], agent: { name: "Agent", phone: "+233000000000" }, images: [], summary: "",
    condition: "Newly Built", furnishing: "Furnished", facilities: ["Gated Community", "Borehole", "Pop Ceiling", "Chandelier"], ...overrides,
  });

  test("addresses resolve to the most specific Greater Accra locality", () => {
    assert.equal(matchLocality("East Legon Hills").id, "east-legon-hills");
    assert.equal(matchLocality("East Legon-West Trasacco").id, "trasacco");
    assert.equal(matchLocality("Adenta - Oyarifa").id, "oyarifa");
    assert.equal(matchLocality("Adenta, Pantang Hospital").id, "pantang");
    assert.equal(matchLocality("Kwashieman-Hong Kong").id, "kwashieman");
    assert.equal(matchLocality("Near Ridgeway International School, Gbawe").id, "gbawe");
    assert.equal(matchLocality("Labone-AU Village").id, "labone");
    assert.equal(matchLocality("Somewhere unmapped", "Adentan Municipal Assembly").id, "adenta");
    assert.equal(matchLocality("Somewhere unmapped"), null);
  });

  test("distances are plausible for Accra", () => {
    const cantonments = matchLocality("Cantonments").coords;
    const gbawe = matchLocality("Gbawe").coords;
    const km = distanceKm(cantonments, gbawe);
    assert.ok(km > 12 && km < 16, `Cantonments to Gbawe ${km}`);
    assert.ok(hubAccess(cantonments).km < 4);
  });

  test("reported Gbawe sales adjust for time and lease only where facts exist", () => {
    const c2 = analyseComparable(subject, REPORTED_SALES[1], date, DEFAULT_ASSUMPTIONS);
    assert.equal(c2.usable, true);
    const factor = id => c2.factors.find(item => item.id === id);
    assert.equal(factor("basis").pct, 0);
    assert.ok(factor("time").pct > 13 && factor("time").pct < 15, "28 months at 0.5%");
    assert.equal(factor("tier").pct, 0);
    assert.equal(factor("bedrooms").pct, 2);
    assert.ok(factor("plot").pct < 0, "C2 has the larger plot");
    assert.ok(Math.abs(factor("lease").pct) < 0.5, "8% years' purchase makes 70 v 78 years immaterial");
    assert.equal(factor("condition").unknown, true);
    assert.ok(c2.flags.some(flag => flag.includes("months old")));
  });

  test("asking evidence is discounted, chattels removed and inferred facts marked", () => {
    const item = listingToComparable(listing());
    assert.equal(item.kind, "asking");
    assert.equal(item.localityId, "adenta");
    assert.equal(item.gated, true);
    assert.equal(item.reliableWater, true);
    assert.equal(item.powerBackup, null, "absence from an advert is not evidence of absence");
    assert.equal(item.specificationInferred, true);
    const today = new Date().toISOString().slice(0, 10);
    const result = analyseComparable({ ...subject, gated: false }, item, today, DEFAULT_ASSUMPTIONS);
    const factor = id => result.factors.find(entry => entry.id === id);
    assert.equal(factor("basis").pct, -10);
    assert.equal(factor("furnishing").pct, -6);
    assert.equal(factor("gated").pct, -10);
    assert.equal(factor("time").pct, 0);
    assert.ok(result.flags.includes("Asking price, not a completed sale"));
  });

  test("current listings cannot support a historical valuation date", () => {
    const result = analyseComparable(subject, listingToComparable(listing()), date, DEFAULT_ASSUMPTIONS);
    assert.equal(result.usable, false);
    assert.match(result.blockers.join(" "), /historical/);
  });

  test("a prime comparable is adjusted down heavily and flagged for a middle-tier subject", () => {
    const prime = listingToComparable(listing({ address: "Cantonments", district: "La Dade Kotopon Municipal District" }));
    const result = analyseComparable(subject, prime, new Date().toISOString().slice(0, 10), DEFAULT_ASSUMPTIONS);
    const tier = result.factors.find(entry => entry.id === "tier");
    assert.ok(tier.pct < -35 && tier.pct >= -40, `tier ${tier.pct}`);
    assert.equal(result.factors.find(entry => entry.id === "basis").pct, -7, "prime negotiation margin");
    assert.ok(result.flags.includes("Different neighbourhood class"));
    assert.ok(result.comparability < 60);
  });

  test("overrides replace suggestions and are bounded", () => {
    const result = analyseComparable(subject, REPORTED_SALES[0], date, DEFAULT_ASSUMPTIONS, { time: 5, bedrooms: 99 });
    const time = result.factors.find(entry => entry.id === "time");
    assert.equal(time.pct, 5);
    assert.equal(time.overridden, true);
    assert.equal(result.factors.find(entry => entry.id === "bedrooms").pct, 50);
  });

  test("reconciliation weights, ranges and checks are coherent", () => {
    const draft = { ...defaultDraft("gbawe-2024"), selectedIds: REPORTED_SALES.map(item => item.id) };
    const result = reconcile(subject, REPORTED_SALES, date, draft);
    assert.equal(result.usableCount, 3);
    assert.ok(Math.abs(result.rows.reduce((sum, row) => sum + row.share, 0) - 1) < 1e-9);
    assert.ok(result.indicated >= result.low && result.indicated <= result.high);
    assert.equal(result.rounded % 1000, 0);
    assert.ok(result.rangeLow < result.rounded && result.rangeHigh > result.rounded);
    assert.equal(result.checks.find(check => check.id === "count").status, "pass");
    assert.equal(result.checks.find(check => check.id === "recency").status, "warn");
    const equal = reconcile(subject, REPORTED_SALES, date, { ...draft, weightMode: "equal" });
    assert.ok(equal.rows.every(row => Math.abs(row.share - 1 / 3) < 1e-9));
    const two = reconcile(subject, REPORTED_SALES, date, { ...draft, selectedIds: draft.selectedIds.slice(0, 2) });
    assert.equal(two.checks.find(check => check.id === "count").status, "fail");
    const text = draftRationale(REFERENCE_STUDIO_CASE, REPORTED_SALES, result);
    assert.match(text, /Reconciliation/);
    assert.match(text, /Gbawe/);
  });

  test("every factor is explained and untrusted input is normalised", () => {
    assert.ok(FACTORS.every(factor => factor.method.length > 20));
    assert.equal(sanitizeSubject({ address: "", bedrooms: 3, floorAreaSqm: 100 }), null);
    const clean = sanitizeSubject({ address: "House, Spintex", bedrooms: 3, floorAreaSqm: 150, localityId: "spintex", digitalAddress: "gt-123-4567", gated: "yes", form: "castle" });
    assert.equal(clean.digitalAddress, "GT-123-4567");
    assert.equal(clean.gated, null);
    assert.equal(clean.form, "unknown");
    assert.deepEqual(clean.coords, matchLocality("Spintex").coords);
    const known = new Set(["a", "b"]);
    const draft = sanitizeDraft({ caseId: "x", selectedIds: ["a", "zzz", "a"], overrides: { a: { time: 7, bogus: 3, floor: 900 } }, opinion: -1, rounding: 7 }, "x", known);
    assert.deepEqual(draft.selectedIds, ["a"]);
    assert.deepEqual(draft.overrides, { a: { time: 7 } });
    assert.equal(draft.opinion, null);
    assert.equal(draft.rounding, 1000);
  });
})();
