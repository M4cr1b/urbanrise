// Use the repository's read-only TypeScript loader, with no generated build artifacts.
(async () => {
  const { default: test } = await import("node:test");
  const { default: assert } = await import("node:assert/strict");
  const { default: path } = await import("node:path");
  const { localTsLoader } = await import("./lib/load-local-ts.mjs");
  const root = path.resolve(__dirname, "..");
  const load = localTsLoader(root);
  const { REFERENCE_CASE } = load(path.join(root, "src/lib/valuation/reference-case.ts"));
  const { calculateValuation } = load(path.join(root, "src/lib/valuation/engine.ts"));
  const copy = () => structuredClone(REFERENCE_CASE);
  const has = (result, code) => result.issues.some(issue => issue.code === code);
  const blocked = (result, code) => {
    assert.equal(result.canExport, false);
    assert.equal(result.unroundedValue, null);
    assert.equal(result.roundedValue, null);
    if (code) assert.ok(has(result, code), `Expected ${code}: ${JSON.stringify(result.issues)}`);
  };

  test("the three source transactions reproduce the additive market opinion", () => {
    const result = calculateValuation(REFERENCE_CASE);
    assert.equal(result.canExport, true);
    assert.deepEqual(result.rows.map(row => [row.id, row.basePrice, row.netAdjustmentPct, row.adjustedPrice]), [
      ["C1", 1290000, 5, 1354500], ["C2", 980000, 17, 1146600], ["C3", 1050000, 8, 1134000],
    ]);
    assert.equal(result.unroundedValue, 1211700);
    assert.equal(result.roundedValue, 1212000);
    assert.equal(result.minAdjusted, 1134000);
    assert.equal(result.maxAdjusted, 1354500);
    assert.ok(result.rows.every(row => row.weight === 1 && row.normalisedWeight === 1 / 3));
    assert.equal(REFERENCE_CASE.source.opinionValue, result.roundedValue);
    assert.ok(REFERENCE_CASE.comparables.every(item => item.priceType === "reported-sale" && !item.independentlyVerified));
    assert.ok(result.issues.length >= 10, "source limitations remain disclosed on an exportable draft");
  });

  test("percentage adjustments are additive rather than compounded", () => {
    const result = calculateValuation(REFERENCE_CASE);
    const second = result.rows.find(row => row.id === "C2");
    assert.equal(second.adjustedPrice, 980000 * (1 + (12 + 5) / 100));
    assert.notEqual(second.adjustedPrice, 980000 * 1.12 * 1.05);
  });

  test("floor rates are supplementary and do not normalise whole prices", () => {
    const changed = copy();
    changed.subject.floorAreaSqm = 500;
    changed.comparables[0].floorAreaSqm = 156;
    const result = calculateValuation(changed);
    assert.equal(result.unroundedValue, 1211700);
    assert.equal(result.rows[0].pricePerSqm, 1290000 / 156);
  });

  test("the independent DRC check reproduces every line, land and total", () => {
    const result = calculateValuation(REFERENCE_CASE);
    assert.deepEqual(result.costRows.map(row => row.depreciatedCost), [744882.32, 14239.12, 49632, 17766, 18800, 30400]);
    assert.equal(result.costRows.slice(0, 5).reduce((sum, row) => sum + row.depreciatedCost, 0), 845319.44);
    assert.equal(result.improvementsTotal, 875719.44);
    assert.equal(result.costTotal, 1075719.44);
    assert.equal(result.costGapPct.toFixed(2), "11.22");
    assert.equal(result.roundedValue, 1212000, "DRC is not blended into the primary market result");
  });

  test("explicit manual weights reconcile transparently and normalise to one", () => {
    const result = calculateValuation(REFERENCE_CASE, { weights: { C1: 2, C2: 1, C3: 1 }, roundingIncrement: 100 });
    assert.equal(result.unroundedValue, 1247400);
    assert.equal(result.roundedValue, 1247400);
    assert.deepEqual(result.rows.map(row => row.normalisedWeight), [0.5, 0.25, 0.25]);
    assert.ok(has(result, "MANUAL_WEIGHTS"));
  });

  test("empty overrides and explicit source defaults remain an unchanged reproduction", () => {
    const source = calculateValuation(REFERENCE_CASE);
    const defaultWeights = { C1: 1, C2: 1, C3: 1 };
    const defaultAdjustments = Object.fromEntries(REFERENCE_CASE.comparables.map(item => [item.id, { ...item.adjustments }]));
    for (const options of [
      { adjustments: {}, weights: {} },
      { adjustments: { C1: {}, C2: {}, C3: {} }, weights: defaultWeights },
      { adjustments: defaultAdjustments, weights: defaultWeights },
    ]) {
      const result = calculateValuation(REFERENCE_CASE, options);
      assert.equal(has(result, "MANUAL_ADJUSTMENTS"), false);
      assert.equal(has(result, "MANUAL_WEIGHTS"), false);
      assert.deepEqual(result, source);
    }
  });

  test("adjustment overrides replace individual factors without changing the reference", () => {
    const result = calculateValuation(REFERENCE_CASE, { adjustments: { C2: { time: 20, bedrooms: 10 } } });
    assert.equal(result.rows[1].netAdjustmentPct, 30);
    assert.equal(result.rows[1].adjustedPrice, 1274000);
    assert.equal(result.roundedValue, 1254000);
    assert.equal(REFERENCE_CASE.comparables[1].adjustments.time, 12);
    assert.equal(REFERENCE_CASE.comparables[1].adjustments.bedrooms, 5);
    assert.ok(has(result, "MANUAL_ADJUSTMENTS"));
  });

  test("fewer than three usable sales yields diagnostic rows but no market opinion", () => {
    const result = calculateValuation(REFERENCE_CASE, { selectedIds: ["C1", "C2"] });
    blocked(result, "INSUFFICIENT_EVIDENCE");
    assert.equal(result.rows.length, 2);
    assert.equal(result.minAdjusted, null);
    assert.deepEqual(result.excluded, [{ id: "C3", reasons: ["Not selected"] }]);
    blocked(calculateValuation(REFERENCE_CASE, { selectedIds: [] }), "INSUFFICIENT_EVIDENCE");
  });

  test("unknown selection and override identities cannot silently change the model", () => {
    blocked(calculateValuation(REFERENCE_CASE, { selectedIds: ["C1", "C2", "C3", "missing"] }), "UNKNOWN_EVIDENCE_ID");
    blocked(calculateValuation(REFERENCE_CASE, { adjustments: { missing: { time: 5 } } }), "UNKNOWN_OVERRIDE_ID");
    blocked(calculateValuation(REFERENCE_CASE, { weights: { missing: 1 } }), "UNKNOWN_OVERRIDE_ID");
    blocked(calculateValuation(REFERENCE_CASE, { adjustments: { C1: { invented: 5 } } }), "UNKNOWN_ADJUSTMENT_FACTOR");
  });

  test("duplicate evidence or selections cannot receive extra influence", () => {
    const changed = copy();
    changed.comparables.push(structuredClone(changed.comparables[0]));
    blocked(calculateValuation(changed), "DUPLICATE_EVIDENCE_ID");
    blocked(calculateValuation(REFERENCE_CASE, { selectedIds: ["C1", "C2", "C2", "C3"] }), "DUPLICATE_SELECTION_ID");
  });

  test("the subject and valuation opinions are not sale comparables", () => {
    const changed = copy();
    changed.comparables[0].id = changed.subject.id;
    blocked(calculateValuation(changed), "SUBJECT_AS_COMPARABLE");
    for (const priceType of ["asking", "opinion"]) {
      const changedType = copy();
      changedType.comparables[0].priceType = priceType;
      blocked(calculateValuation(changedType), "NOT_SALE_EVIDENCE");
    }
  });

  test("invalid prices, areas and manual weights are rejected instead of coerced", () => {
    for (const value of [0, -1, NaN, Infinity, -Infinity, "1290000", null]) {
      const changed = copy();
      changed.comparables[0].price = value;
      blocked(calculateValuation(changed), "INVALID_PRICE");
      blocked(calculateValuation(REFERENCE_CASE, { weights: { C1: value } }), "INVALID_WEIGHT");
      changed.comparables[0].price = 1290000;
      changed.comparables[0].floorAreaSqm = value;
      blocked(calculateValuation(changed), "INVALID_EVIDENCE_AREA");
      const subject = copy();
      subject.subject.floorAreaSqm = value;
      blocked(calculateValuation(subject), "INVALID_SUBJECT_AREA");
    }
    const plot = copy();
    plot.comparables[0].plotAreaSqm = 0;
    blocked(calculateValuation(plot), "INVALID_EVIDENCE_PLOT_AREA");
  });

  test("invalid rounding, out-of-range factors and destructive net adjustments block export", () => {
    for (const value of [0, -1000, NaN, Infinity, null]) blocked(calculateValuation(REFERENCE_CASE, { roundingIncrement: value }), "INVALID_ROUNDING_INCREMENT");
    for (const time of [101, -101, NaN, Infinity, "5"]) blocked(calculateValuation(REFERENCE_CASE, { adjustments: { C1: { time } } }), "INVALID_ADJUSTMENT");
    blocked(calculateValuation(REFERENCE_CASE, { adjustments: { C1: { time: -100 } } }), "INVALID_NET_ADJUSTMENT");
    blocked(calculateValuation(REFERENCE_CASE, { adjustments: { C1: { time: 100, bedrooms: 10 } } }), "INVALID_NET_ADJUSTMENT");
  });

  test("month precision is preserved and impossible or post-valuation sales are rejected", () => {
    assert.equal(REFERENCE_CASE.comparables[0].transactionDate, "2023-02");
    for (const transactionDate of ["2023-13", "2023-02-01", "2025-01"]) {
      const changed = copy();
      changed.comparables[0].transactionDate = transactionDate;
      blocked(calculateValuation(changed), transactionDate === "2025-01" ? "FUTURE_TRANSACTION" : "INVALID_TRANSACTION_DATE");
    }
    const precise = copy();
    precise.comparables[0].datePrecision = "day";
    precise.comparables[0].transactionDate = "2024-09-28";
    blocked(calculateValuation(precise), "FUTURE_TRANSACTION");
    precise.comparables[0].transactionDate = "2023-02-29";
    blocked(calculateValuation(precise), "INVALID_TRANSACTION_DATE");
  });

  test("a date override cannot turn historical rates into a present-day valuation", () => {
    blocked(calculateValuation(REFERENCE_CASE, { valuationDate: "2026-11-09" }), "VALUATION_DATE_CHANGED");
    blocked(calculateValuation(REFERENCE_CASE, { valuationDate: "2024-02-30" }), "INVALID_VALUATION_DATE");
    blocked(calculateValuation(REFERENCE_CASE, { valuationDate: "2099-01-01" }), "FUTURE_VALUATION_DATE");
    assert.equal(calculateValuation(REFERENCE_CASE, { valuationDate: "2024-09-27" }).canExport, true);
  });

  test("mixed currencies require a reviewed conversion rather than an assumed exchange rate", () => {
    const changed = copy();
    changed.comparables[0].currency = "USD";
    blocked(calculateValuation(changed), "MIXED_CURRENCY");
  });

  test("invalid or duplicated DRC inputs cannot produce a valid report", () => {
    const changed = copy();
    changed.costApproach.items[0].quantity = -1;
    blocked(calculateValuation(changed), "INVALID_COST_INPUT");
    assert.equal(calculateValuation(changed).costTotal, null);
    const duplicate = copy();
    duplicate.costApproach.items.push(structuredClone(duplicate.costApproach.items[0]));
    blocked(calculateValuation(duplicate), "INVALID_COST_INPUT");
  });

  test("malformed cases and selections return blockers without throwing", () => {
    blocked(calculateValuation(null), "INVALID_CASE");
    blocked(calculateValuation({}), "MISSING_SUBJECT");
    blocked(calculateValuation(REFERENCE_CASE, { selectedIds: [1, null] }), "INVALID_SELECTION");
    blocked(calculateValuation(REFERENCE_CASE, { adjustments: { C1: null } }), "INVALID_ADJUSTMENTS");
    const missing = copy();
    delete missing.comparables[0].adjustments.time;
    blocked(calculateValuation(missing), "MISSING_ADJUSTMENT");
  });

  test("normalisation handles very large finite manual weights without overflow", () => {
    const result = calculateValuation(REFERENCE_CASE, { weights: { C1: 1e308, C2: 1e308, C3: 1e308 } });
    assert.equal(result.canExport, true);
    assert.equal(result.unroundedValue, 1211700);
  });

  test("calculation does not mutate a frozen reference case or options", () => {
    const freeze = value => {
      if (value && typeof value === "object") { Object.values(value).forEach(freeze); Object.freeze(value); }
      return value;
    };
    const reference = freeze(copy());
    const options = freeze({ weights: { C1: 2 }, adjustments: { C2: { bedrooms: 7 } } });
    const first = calculateValuation(reference, options);
    assert.deepEqual(calculateValuation(reference, options), first);
  });
})().catch(error => { console.error(error); process.exitCode = 1; });
