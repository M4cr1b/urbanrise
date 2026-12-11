// Valuation studio model checks, run with the repository's read-only TypeScript loader.
(async () => {
  const { default: test } = await import("node:test");
  const { default: assert } = await import("node:assert/strict");
  const { default: path } = await import("node:path");
  const { localTsLoader } = await import("./lib/load-local-ts.mjs");
  const root = path.resolve(__dirname, "..");
  const load = localTsLoader(root);
  const { matchLocality, distanceKm, hubAccess, getLocality } = load(path.join(root, "src/lib/valuation/studio/localities.ts"));
  const { analyseComparable, reconcile, DEFAULT_ASSUMPTIONS, FACTORS, SPREAD_LIMIT } = load(path.join(root, "src/lib/valuation/studio/model.ts"));
  const { REPORTED_SALES, listingToComparable } = load(path.join(root, "src/lib/valuation/studio/pool.ts"));
  const { sanitizeSubject, sanitizeDraft, sanitizeCase, sanitizeReportPhotos, defaultDraft } = load(path.join(root, "src/lib/valuation/studio/validate.ts"));
  const { draftRationale } = load(path.join(root, "src/lib/valuation/studio/narrative.ts"));
  const { parseStage, STAGE_TITLES } = load(path.join(root, "src/lib/valuation/studio/stages.ts"));

  // A Gbawe subject equivalent to the reported sales' setting.
  const subject = sanitizeSubject({
    id: "subject:test", address: "Plot 12, Gbawe", localityId: "gbawe", typeLabel: "House", form: "detached", storeys: 1,
    bedrooms: 8, bathrooms: 8, floorAreaSqm: 283, plotAreaSqm: 700, condition: "excellent", specification: "standard",
    furnishing: "unfurnished", tenure: "leasehold", leaseYearsRemaining: 70, title: "registered-deed", gated: false, pool: false, perimeterWall: true,
  });
  const historical = "2024-09-27";
  const today = new Date().toISOString().slice(0, 10);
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
    assert.equal(matchLocality("Nungua").id, "nungua");
    assert.equal(matchLocality("Somewhere unmapped", "Adentan Municipal Assembly").id, "adenta");
    // Short names inside longer district names must not match.
    assert.equal(matchLocality("Somewhere unmapped", "La Dade Kotopon Municipal District"), null);
    assert.equal(matchLocality("Somewhere unmapped"), null);
  });

  test("locality data reflects current districts, prime areas and flood watch lists", () => {
    assert.equal(getLocality("gbawe").district, "Weija-Gbawe");
    assert.equal(getLocality("nungua").district, "Krowor");
    assert.equal(getLocality("labone").tier, 1);
    assert.equal(getLocality("abelemkpe").floodExposure, true);
    assert.equal(getLocality("alajo").floodExposure, true);
    const km = distanceKm(matchLocality("Cantonments").coords, matchLocality("Gbawe").coords);
    assert.ok(km > 12 && km < 16, `Cantonments to Gbawe ${km}`);
    assert.ok(hubAccess(matchLocality("Cantonments").coords).km < 4);
  });

  test("reported sales adjust for time, size and lease only where facts exist", () => {
    const c2 = analyseComparable(subject, REPORTED_SALES[1], historical, DEFAULT_ASSUMPTIONS);
    assert.equal(c2.usable, true);
    const factor = id => c2.factors.find(item => item.id === id);
    assert.equal(factor("basis").pct, 0);
    assert.ok(factor("time").pct > 20 && factor("time").pct < 22, "28 months at 0.75%");
    assert.equal(factor("tier").pct, 0);
    assert.equal(factor("bedrooms").pct, 2);
    assert.ok(factor("plot").pct < 0, "C2 has the larger plot");
    assert.ok(Math.abs(factor("lease").pct) < 0.5);
    assert.equal(factor("condition").unknown, true);
    assert.equal(REPORTED_SALES[1].specificationInferred, false);
    assert.equal(REPORTED_SALES[1].agent, null);
    assert.doesNotMatch(JSON.stringify(REPORTED_SALES), /Source pp|source report|Pacific/);
  });

  test("listings are dated, located and matched on whole words", () => {
    const item = listingToComparable(listing({ listedDate: "2026-09-11", coords: [-0.161, 5.706], titleStatus: "Registered", plotAreaSqm: 600,
      facilities: ["Gated Community", "Borehole", "BBQ area", "Wallpaper", "Pop Ceiling", "Chandelier"], greenFeatures: [{ label: "Solar water heater", icon: "sun" }] }));
    assert.equal(item.kind, "asking");
    assert.equal(item.localityId, "adenta");
    assert.equal(item.priceDate, "2026-09-11");
    assert.deepEqual(item.coords, [-0.161, 5.706]);
    assert.equal(item.coordsApproximate, false);
    assert.equal(item.title, "registered-deed");
    assert.equal(item.plotAreaSqm, 600);
    assert.equal(item.gated, true);
    assert.equal(item.reliableWater, true);
    assert.equal(item.boysQuarters, null, "BBQ is not boys' quarters");
    assert.equal(item.perimeterWall, null, "wallpaper is not a wall");
    assert.equal(item.powerBackup, null, "a solar water heater is not backup power");
    // Placeholder coordinates far from the stated neighbourhood fall back to its centre.
    const far = listingToComparable(listing({ coords: [-0.1899, 5.6289] }));
    assert.equal(far.coordsApproximate, true);
    assert.deepEqual(far.coords, getLocality("adenta").coords);
  });

  test("asking evidence is discounted, chattels removed and reasons stay plain", () => {
    const item = listingToComparable(listing());
    const result = analyseComparable({ ...subject, gated: false }, item, today, DEFAULT_ASSUMPTIONS);
    const factor = id => result.factors.find(entry => entry.id === id);
    assert.equal(factor("basis").pct, -10);
    assert.equal(factor("furnishing").pct, -6);
    assert.equal(factor("gated").pct, -10);
    assert.ok(result.flags.includes("Asking price, not a completed sale"));
    const reasons = result.factors.map(entry => entry.reason).join(" ");
    assert.doesNotMatch(reasons, /years'-purchase|yield|elasticity|\d+% a month|negotiation margin/);
  });

  test("unknown subject furnishing withholds the furniture adjustment", () => {
    const result = analyseComparable({ ...subject, furnishing: "unknown" }, listingToComparable(listing()), today, DEFAULT_ASSUMPTIONS);
    const furnishing = result.factors.find(entry => entry.id === "furnishing");
    assert.equal(furnishing.pct, 0);
    assert.equal(furnishing.unknown, true);
  });

  test("area reputation applies only within the same neighbourhood class", () => {
    const prime = listingToComparable(listing({ address: "Cantonments", district: "" }));
    const across = analyseComparable(subject, prime, today, DEFAULT_ASSUMPTIONS);
    assert.equal(across.factors.find(entry => entry.id === "reputation").pct, 0);
    const tier = across.factors.find(entry => entry.id === "tier");
    assert.ok(tier.pct < -35 && tier.pct >= -40, `tier ${tier.pct}`);
    assert.ok(across.flags.includes("Different neighbourhood class"));
    assert.ok(across.comparability < 60);
    const within = analyseComparable(subject, listingToComparable(listing({ address: "Kwashieman", district: "" })), today, DEFAULT_ASSUMPTIONS);
    assert.notEqual(within.factors.find(entry => entry.id === "reputation").pct, undefined);
  });

  test("current listings cannot support a historical valuation date", () => {
    const result = analyseComparable(subject, listingToComparable(listing()), historical, DEFAULT_ASSUMPTIONS);
    assert.equal(result.usable, false);
    const dated = analyseComparable(subject, listingToComparable(listing({ listedDate: "2026-09-11" })), historical, DEFAULT_ASSUMPTIONS);
    assert.equal(dated.usable, false);
    assert.match(dated.blockers.join(" "), /after the valuation date/);
  });

  test("overrides replace suggestions and are bounded", () => {
    const result = analyseComparable(subject, REPORTED_SALES[0], historical, DEFAULT_ASSUMPTIONS, { time: 5, bedrooms: 99 });
    const time = result.factors.find(entry => entry.id === "time");
    assert.equal(time.pct, 5);
    assert.equal(time.overridden, true);
    assert.equal(result.factors.find(entry => entry.id === "bedrooms").pct, 50);
  });

  test("reconciliation, confidence and checks share one spread threshold", () => {
    const draft = { ...defaultDraft("case-1"), selectedIds: REPORTED_SALES.map(item => item.id) };
    const result = reconcile(subject, REPORTED_SALES, historical, draft);
    assert.equal(result.usableCount, 3);
    assert.ok(Math.abs(result.rows.reduce((sum, row) => sum + row.share, 0) - 1) < 1e-9);
    assert.ok(result.indicated >= result.low && result.indicated <= result.high);
    assert.equal(result.rounded % 1000, 0);
    assert.ok(result.rangeLow < result.rounded && result.rangeHigh > result.rounded);
    assert.equal(result.checks.find(check => check.id === "count").status, "pass");
    assert.equal(result.checks.find(check => check.id === "recency").status, "warn");
    const spreadOk = result.dispersionPct <= SPREAD_LIMIT;
    assert.equal(result.checks.find(check => check.id === "dispersion").status === "pass", spreadOk);
    if (!spreadOk) assert.equal(result.confidence, "low");
    const equal = reconcile(subject, REPORTED_SALES, historical, { ...draft, weightMode: "equal" });
    assert.ok(equal.rows.every(row => Math.abs(row.share - 1 / 3) < 1e-9));
    const two = reconcile(subject, REPORTED_SALES, historical, { ...draft, selectedIds: draft.selectedIds.slice(0, 2) });
    assert.equal(two.checks.find(check => check.id === "count").status, "fail");
    const valuation = sanitizeCase({ id: "case-1", valuationDate: historical, purpose: "Sale", subject });
    const text = draftRationale(valuation, REPORTED_SALES, result);
    assert.match(text, /adjusted evidence ranges/);
    assert.doesNotMatch(text, /m²|comparability-weighted|Greater Accra neighbourhood/);
  });

  test("untrusted input is normalised, including report photographs", () => {
    assert.ok(FACTORS.every(factor => factor.method.length > 20));
    assert.equal(sanitizeSubject({ address: "", bedrooms: 3, floorAreaSqm: 100 }), null);
    const clean = sanitizeSubject({ address: "House, Spintex", bedrooms: 3, floorAreaSqm: 150, localityId: "spintex", digitalAddress: "gt-123-4567", gated: "yes", form: "castle" });
    assert.equal(clean.digitalAddress, "GT-123-4567");
    assert.equal(clean.gated, null);
    assert.equal(clean.form, "unknown");
    assert.equal(clean.furnishing, "unknown");
    assert.deepEqual(clean.coords, matchLocality("Spintex").coords);
    const known = new Set(["a", "b"]);
    const draft = sanitizeDraft({ caseId: "x", selectedIds: ["a", "zzz", "a"], overrides: { a: { time: 7, bogus: 3, floor: 900 } }, opinion: -1, rounding: 7 }, "x", known);
    assert.deepEqual(draft.selectedIds, ["a"]);
    assert.deepEqual(draft.overrides, { a: { time: 7 } });
    assert.equal(draft.opinion, null);
    assert.equal(draft.rounding, 1000);
    const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200, 1)]).toString("base64");
    const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.alloc(200, 1)]).toString("base64");
    const photos = sanitizeReportPhotos([
      { category: "Front elevation", caption: "Main gate", cover: true, jpegBase64: jpeg },
      { category: "Not a category", caption: "x".repeat(500), jpegBase64: jpeg },
      { category: "Kitchen", jpegBase64: png },
      "nonsense",
    ]);
    assert.equal(photos.length, 2);
    assert.equal(photos[0].photo.category, "Front elevation");
    assert.equal(photos[1].photo.category, "Other");
    assert.equal(photos[1].photo.caption.length, 140);
    assert.equal(sanitizeReportPhotos(Array.from({ length: 20 }, () => ({ jpegBase64: jpeg }))).length, 12);
  });

  test("stages have one name each and accept the basket alias", () => {
    assert.equal(parseStage("basket"), "shortlist");
    assert.equal(parseStage("analysis"), "analysis");
    assert.equal(parseStage("evil"), null);
    assert.deepEqual(Object.values(STAGE_TITLES), ["Comparables", "Basket", "Analysis", "Rationale", "Valuation", "Report"]);
  });
})();
