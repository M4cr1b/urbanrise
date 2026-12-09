# UrbanRise valuation model: literature review and methodology

**Document version:** 1.0  
**Reference case:** `gbawe-capital-2024`  
**Prepared:** 9 November 2026  
**Status:** Technical documentation for a historical reference-case calculator and draft reporting workflow. Independent market-performance validation has not been completed.

## 1. Executive statement

UrbanRise uses a supplied capital valuation report to make a historical valuation transparent, reproducible and reviewable. The case concerns an eight-bedroom, single-storey property on Plot 4475, Block 2, Gbawe, Accra. The source expresses a market-value opinion of **GHS 1,212,000** at 27 September 2024, although another part of the same document gives 2023 dates. Three reported comparable sales support its principal market calculation. A depreciated replacement cost calculation provides a separate check.

The reference implementation reconstructs the report's **additive percentage adjustments to whole-property sale prices**. It does not divide those prices by floor area and multiply by the subject's floor area. That distinction is central: a different formula could look plausible while failing to reproduce the valuation actually provided. Equal weighting reproduces the source's arithmetic mean of GHS 1,211,700, rounded to the nearest GHS 1,000 as GHS 1,212,000. The cost check reconstructs GHS 1,075,719.44 before whole-cedi presentation rounding.

This agreement establishes an arithmetic benchmark, not predictive accuracy. The reported sales have not been independently verified; their photographs are absent; the report contains unresolved dates, identifiers, measurement and adjustment questions. The source opinion is a historical benchmark, not a completed sale and not a training label. UrbanRise therefore presents a historical reference case and separately identified browser draft scenarios. It does not turn the report into a current valuation or claim professional certification.

This document explains the conceptual literature, source assessment, data lineage, calculations, reporting design, validation plan and operational boundaries. The companion [source assessment](./valuation-source-assessment.md) records page-specific findings and required follow-up.

## 2. Research purpose and questions

The practical objective is to give a reviewer a traceable route from source evidence to each reported number. A second objective is to prevent attractive presentation from concealing missing information. A third is to establish a defensible path toward a broader valuation system without claiming that this single case has already provided the necessary evidence.

The present work answers four questions:

1. Can the report's market and cost calculations be reproduced from documented inputs?
2. Which facts are direct transcriptions, which are derived quantities, and which remain unresolved?
3. How should source evidence, manual scenarios, images and generated reports be presented without confusing their status?
4. What independent evidence and testing would be needed before using a model to estimate current values across a wider market?

The first three are implementation and audit questions. The fourth is a research and governance programme. No empirical market-accuracy result is asserted here. In particular, a successful software test is different from a successful out-of-sample valuation study.

## 3. Literature review

### 3.1 Valuation as a dated, purpose-dependent judgement

International Valuation Standards provide a framework spanning scope, value basis, approaches, inputs, models and reporting, alongside asset-specific requirements. The edition published in January 2024 became effective on 31 January 2025. UrbanRise uses that edition as a contemporary methodological reference; it does not retrospectively certify a report dated 2024 or treat the proposed 2028 exposure draft as operative standards. [IVSC, 2024](https://ivsc.org/new-edition-of-the-international-valuation-standards-ivs-published/)

The RICS Red Book effective January 2025 incorporates IVS. Its general model provisions distinguish a quantitative implementation from the professional valuation process and emphasise purpose, suitable inputs, testing, limitations and documentation. An automated output without a valuer's professional judgement does not itself qualify as a compliant valuation. This supports a clear separation between UrbanRise's calculation, its evidence and any subsequent professional opinion. Reference to the standards is methodological guidance, not a compliance declaration. [RICS, 2024, PS 1 and IVS 105](https://www.rics.org/content/dam/ricsglobal/documents/standards/Red-Book-Global-Standards-incorporating-IVS.pdf)

For this case, the distinction is consequential. A model may exactly reconstruct the source at its stated date yet be unsuitable for a later date, another tenure or another location. A statement of value cannot be interpreted independently of the property interest, purpose, date and assumptions to which it belongs.

### 3.2 Comparative evidence and the substitution concept

The market approach draws information from sufficiently comparable property interests. The practical literature treats evidence selection as an analytical task rather than a search for superficially similar listings. RICS guidance gives verified contemporary transactions an important role, distinguishes indirect and historical data, and calls for source records and reasons for reliance. Its hierarchy is contextual, not a universal weighting formula. Information about lease terms, incentives, measurement and reliability can materially affect apparent comparability. [RICS, 2019/2023](https://www.rics.org/content/dam/ricsglobal/documents/standards/Comparable%20evidence%20in%20real%20estate%20valuation.pdf)

The relevant conceptual sequence is therefore identification, verification, comparison, adjustment and reasoned reconciliation. An asking price does not become a sale because it is held in the same database; a valuation opinion does not become a transaction because it supplies a single number. Historical evidence may remain useful, but its age and contextual differences must remain visible.

For UrbanRise, this literature motivates evidence-type labels, original dates, separate verification status, and an audit trail for every adjustment. It does not validate the source's chosen 5%, 12%, 8% or bedroom adjustments. Those remain source assumptions requiring local evidence. The RICS publication page still identifies the first edition as applicable pending final publication of a second edition; a consultation draft is not treated here as a final replacement. [RICS publication status, accessed 9 November 2026](https://www.rics.org/profession-standards/rics-standards-and-guidance/sector-standards/valuation-standards/comparable-evidence-in-real-estate-valuation)

### 3.3 Market, income and cost approaches

RICS educational material explains the market, income and cost approaches as alternative analytical routes whose relevance depends on property, purpose and evidence. Comparable analysis needs verified evidence and adjustment for differences. Income analysis depends on supportable rent and investment yields. DRC may assist where market evidence is limited or as a check, with explicit depreciation and obsolescence. [Lemen, 2026](https://www.rics.org/content/rics/uk/en/journals/property-journal/apc-5-valuation-methods.html)

The supplied report chooses market comparison as primary and DRC as a check; it discusses income conceptually but supplies no rent, vacancy, operating-cost or yield evidence sufficient to calculate an income value. UrbanRise respects that boundary. Eight bedrooms do not by themselves establish rental income. A cost check likewise does not automatically overrule a market indication: cost, utility, depreciation and exchange value measure related but different things.

RICS DRC guidance provides useful discussion of replacement cost and obsolescence, but the current publication is explicitly UK guidance and includes jurisdiction-specific financial-reporting provisions. Its September 2026 amendments to site assumptions are not imported as Ghana rules. [RICS, 2026](https://www.rics.org/profession-standards/rics-standards-and-guidance/sector-standards/valuation-standards/depreciated-replacement-cost-method-of-valuation-for-financial-reporting)

### 3.4 Automated models, calibration and independent testing

The IAAO AVM standard addresses development, quality assurance, representativeness, holdout testing and documentation. Its holdout concept separates development evidence from evidence used to judge performance; later sales can help test a calibrated model. This is directly relevant to the risk of testing a model on the same report it was built to reproduce. [IAAO, 2018](https://researchexchange.iaao.org/jptaa/vol15/iss2/5/)

Recent MISMO guidance also distinguishes testing the accuracy of outputs from testing the calibration of confidence claims. Its September 2026 announcement highlights appropriate benchmarks, data leakage, temporal matching, dispersion and outliers. The guidance is a US industry candidate recommendation, not Ghana legislation, but the methodological concerns transfer to an evidence-led local validation design. [MISMO/MBA, 2026](https://www.mba.org/news-and-research/newsroom/news/2026/09/29/mismo-publishes-avm-accuracy-testing-guidance-for-lenders)

A fitted model can show excellent agreement with its development sample and still fail on later or different properties. UrbanRise's present calculator is deliberately an explicit rule-based reference calculation, not a trained statistical AVM. Its three comparables provide a worked example. They are not a sufficient sample for selecting general coefficients, estimating coverage or proving accuracy across Accra.

### 3.5 Uncertainty and its communication

IVSC's May 2026 perspectives paper distinguishes avoidable valuation-process risk from inherent value uncertainty. Different reasonable evidence, assumptions and models can produce a range of reasonable outcomes even when processes are careful. Data limitations, model constraints and sensitivity therefore belong in the explanation of a result. The paper is thought leadership, not an amendment to operative standards. [IVSC, 2026](https://ivsc.org/managing-and-communicating-value-uncertainty/)

For this reference case, a scenario band expresses arithmetic consequences of chosen inputs. It is not a statistically calibrated confidence interval. Terms such as “95% confidence” or “perfect accuracy” would need independent statistical and market evidence that the available report does not provide. A narrow range selected by a user is not evidence of a low-risk valuation.

### 3.6 Ghana context and research gap

The Lands Commission identifies the Land Valuation Division's statutory functions, including government property valuations, stamp duty, rating lists and valuation of interests for the public. This places formal valuation within Ghana's institutional setting; it does not supply a universal automated pricing formula. [Ghana Lands Commission, undated](https://www.lc.gov.gh/about-us/organizational-structure/land-valuation-division-lvd/)

The present evidence gap is concrete: one supplied opinion, three agency-reported sales without independent transaction verification, incomplete title attachments, ambiguous dates and no comparable photographs. General international literature cannot fill those gaps with invented facts. UrbanRise's contribution is a transparent case calculation and evidence workflow that can later accommodate verified local records.

The resulting research propositions are testable hypotheses, not findings: closer matches in tenure, location, date and physical characteristics may reduce prediction error; source verification may improve reliability; manual adjustment policies may perform differently across submarkets; and unsupported confidence scores may be poorly calibrated. Each proposition requires a suitably designed independent dataset before acceptance.

## 4. Study design and scope

This is a documentary case study combined with a deterministic calculation reconstruction. The unit of analysis is the specified property interest at the source reference date. The case identifier is `gbawe-capital-2024`. It is not a general Gbawe price index or a transaction registry.

The implementation separates three layers:

| Layer | Function | What it can establish |
|---|---|---|
| Immutable reference evidence | Preserve extracted source facts and provenance | What the supplied report states |
| Reproducible calculation | Apply explicit formulas to identified inputs | Mathematical agreement and scenario consequences |
| Interpretation and review | Display unresolved issues, evidence quality and reporting status | Practical limits and matters requiring judgement |

The reference case remains fixed. Browser draft adjustments are separate working scenarios and should be recognisable as such in the interface and exported PDF. A browser draft is not an authenticated server record. The current PDF workflow accepts the case scenario through `POST /api/valuation/report`; a methodology PDF is available through `GET /api/valuation/methodology`. These routes generate documents; they do not constitute a durable valuation database, case-management system or professional sign-off service.

Dates outside the historical reference case must not silently reuse its calculations as though they were supported current values. Changing an on-screen date cannot create a time index, confirm transactions or update cost rates. A current-value request requires fresh evidence and review rather than an extrapolated result from this case.

## 5. Source acquisition and extraction

The source is a 17-page file named `Capital Valuation Report -Sample.pdf`, supplied in `C:/Users/Admin/Desktop/AVM DATA/`. Its SHA-256 is:

`bc2d8d5f0e361b3ec0149c08035d3796b70900ce98a8b29673e59398c8a03585`

The fingerprint identifies the assessed bytes. It is not proof of authorship, title authenticity, transaction completion or permission to republish. The private original and working copy remain outside publicly served assets. The source's confidentiality and reproduction restrictions on PDF page 4 are preserved as a publication constraint.

Extraction follows a staged audit:

1. Count the physical PDF pages and record the source fingerprint.
2. Extract text for discovery while retaining physical PDF page numbers.
3. Render tables and image-bearing pages for visual inspection; resolve reading-order errors against the rendered page.
4. Transcribe facts separately from assumptions and derived values.
5. Recalculate tables using the source's actual formula.
6. Record unresolved discrepancies explicitly instead of overwriting inconvenient values.
7. Extract native subject images, identify their role, and keep their provenance.
8. Compare generated reports with calculations and source references before release.

This matters because the source's text layer merges columns and splits table rows. It also contains table-of-contents numbers inconsistent with the 17 physical pages. The accommodation schedule's displayed total can be transcribed, but the text extraction alone is not a reliable room-by-room measurement audit. Physical PDF pagination is the citation system throughout these documents.

## 6. Data model and lineage

The following is a conceptual lineage contract. It explains the information required to interpret the reference case; it is not a claim that an authenticated relational database already stores every field.

| Record | Required meaning |
|---|---|
| Source document | Identifier, private filename, hash, page count, access restrictions, extraction date |
| Subject | Plot/location identifiers as reported, interest, reported remaining lease, land and floor areas, accommodation, reference date |
| Evidence item | Distinct identifier, evidence type, reported amount/currency/date, property attributes, source/page, verification status |
| Adjustment | Factor, signed percentage, explanation, source versus manual status, author/reviewer where available |
| Scenario | Reference case, selected evidence, weights, adjustments, calculation version, reference-date constraint |
| Output | Unrounded and rounded results, independent cost check, limitations, export timestamp and draft status |

The evidence-type vocabulary must distinguish a completed sale reported by a source from an independently verified completed sale. It must also distinguish asking prices, rents and valuation opinions. The three entries here are **reported sales, independently unverified**. The subject's GHS 1,212,000 opinion is a separate historical benchmark. It is not the fourth comparable.

Unknown transaction days remain unknown. Month precision is retained for February 2023, May 2022 and October 2022. No first-of-month date is manufactured and then presented as a known completion date. Uncertainty in the main reference year is recorded alongside the working 2024 reference date.

Personal and confidential material needs purpose-limited handling. Reproducing a calculation does not require publishing a client's contact details, signatures or an original restricted report. Public-facing explanatory material can identify the case without exposing the private original.

## 7. Market calculation

### 7.1 Reference inputs

| Input | Comparable 1 | Comparable 2 | Comparable 3 |
|---|---:|---:|---:|
| Reported sale price, GHS | 1,290,000 | 980,000 | 1,050,000 |
| Reported transaction month | February 2023 | May 2022 | October 2022 |
| Reported floor area, m² | 312.00 | 260.00 | 290.46 |
| Reported plot area, hectares | 0.070 | 0.075 | 0.070 |
| Bedrooms | 8 | 7 | 8 |
| Remaining lease, years | 81 | 78 | 74 |
| Source time adjustment | +5% | +12% | +8% |
| Source bedroom adjustment | 0% | +5% | 0% |
| Other source adjustments | 0% | 0% | 0% |
| Default weight | 1/3 | 1/3 | 1/3 |

These inputs come from physical PDF pages 11–13. A dash in the source adjustment table is reproduced as a zero contribution for calculation, not as a finding that the underlying properties are identical. The distinction remains material for plot size, bathroom provision, floor area and lease terms.

### 7.2 Adjustment direction and calculation

Let `Pᵢ` be a reported whole-property sale price, and `aᵢⱼ` the signed percentage adjustment for factor `j`, expressed as a decimal. A positive adjustment raises a comparable's price toward the subject's assumed characteristics; a negative adjustment reduces it. The reference method is:

`netAdjustmentᵢ = Σⱼ aᵢⱼ`

`adjustedPriceᵢ = Pᵢ × (1 + netAdjustmentᵢ)`

The percentages are **additive**, not compounded. Comparable 2 therefore uses `980,000 × (1 + 0.12 + 0.05)`, not `980,000 × 1.12 × 1.05`. The latter gives GHS 1,152,480 and does not reproduce the report.

The source calculations are:

| Comparable | Calculation | Adjusted price, GHS |
|---|---|---:|
| C1 | 1,290,000 × 1.05 | 1,354,500 |
| C2 | 980,000 × 1.17 | 1,146,600 |
| C3 | 1,050,000 × 1.08 | 1,134,000 |

For non-negative weights `wᵢ`, normalised over included evidence:

`normalisedWeightᵢ = wᵢ / Σᵢ wᵢ`

`marketIndication = Σᵢ normalisedWeightᵢ × adjustedPriceᵢ`

Equal weights reproduce `(1,354,500 + 1,146,600 + 1,134,000) / 3 = GHS 1,211,700`. The source conclusion is `round(marketIndication / 1,000) × 1,000 = GHS 1,212,000`.

### 7.3 Manual scenarios and weights

Equal weighting is the source-reproduction default, not an empirically optimal weighting policy. A manual scenario may test a different evidence selection, adjustment or weight only if its distinction from the source is visible. A reviewer should supply reasons based on verification, similarity and date rather than selecting weights merely to reach a preferred value.

Weights must be finite and non-negative, with a positive total. Prices must be finite and positive. Adjustment totals must not produce a negative or meaningless price. A missing value must not silently become zero. Invalid cases should return a clear validation response rather than a PDF containing `NaN`, infinity or an apparently precise valuation.

Zero weight removes an item from the reconciliation but does not erase it from the source record. A single remaining comparable produces a fragile scenario, not the appearance of three independent observations. With no positively weighted evidence, the model has no market result.

### 7.4 Floor area and unmodelled differences

Reported floor areas are retained as evidence, but there is no rate-per-square-metre normalisation in this reconstruction. The subject's 283.01 m² is the reported main-building area, with the security post recorded separately. The source does not demonstrate that the comparable floor areas use an identical measurement basis. Introducing area scaling would change the model, and might double count a bedroom adjustment if both were applied without analysis.

A future size-normalised model would need consistent measurement definitions, verified areas and market analysis of the relationship between size and price. It would require separate validation and a new version. It must not be silently substituted for this report's whole-price procedure.

## 8. Cost reconstruction and reconciliation

For a measured component, replacement cost is `quantity × unitRate`; for a lump-sum component it is the reported lump sum. The reconstruction applies each source depreciation percentage directly:

`componentDRC = replacementCost × (1 − depreciation)`

| Component | Source calculation | DRC, GHS |
|---|---|---:|
| Main building | 283.01 m² × 2,800 × 94% | 744,882.32 |
| Security post | 5.41 m² × 2,800 × 94% | 14,239.12 |
| Pavement | 330 m² × 160 × 94% | 49,632.00 |
| Septic tank | 12.6 × 1,500 × 94% | 17,766.00 |
| Fence | 20,000 × 94% | 18,800.00 |
| Building/external works subtotal | Sum of preceding rows | 845,319.44 |
| Air conditioners | 8 × 4,000 × 95% | 30,400.00 |
| Improvements including fixtures | Subtotal plus fixtures | 875,719.44 |
| Land | Reported adopted amount | 200,000.00 |
| Cost indication | Improvements plus land | **1,075,719.44** |

The source explains the 6% allowance as 2% each for physical, functional and economic depreciation. UrbanRise reproduces that additive allowance; it does not endorse its market adequacy or recalculate depreciation from age. Fixture depreciation is separately 5%. The source attributes cost rates to a Lands Commission schedule but does not provide an identifiable edition or independently checkable rate extract.

The exact cost result differs from the source's whole-cedi presentation only by GHS 0.44. It is GHS 135,980.56 below the unrounded market indication, approximately 11.22% of that market indication. This is a diagnostic difference requiring explanation, not an instruction to average the approaches. The reference case retains the source's market method as primary and its cost calculation as a separate cross-check.

## 9. Precision, rounding and reproducibility

Calculations should retain sufficient internal precision and round only at specified presentation stages. Currency rows display two decimals where useful; the primary reference conclusion rounds to the nearest GHS 1,000. Intermediate percentage or weight display rounding must not alter the underlying result. Default equal weights should therefore use equal contributions, not three truncated 0.33 values.

Every export should identify the case, model/document version, source hash, reference date, scenario assumptions and generation time. A generation date is not a valuation date. The scenario payload must be validated again on the PDF route; trusting values merely because a browser generated them would permit inconsistent reports.

The implementation should recompute results from validated inputs, rather than accept a client-submitted “final value” as authoritative. It should reject unsupported cases and out-of-reference dates. Exported totals, tables and explanatory text must all derive from the same calculation result to avoid contradictory numbers.

## 10. Images and documentary quality

The two extracted photographs on PDF page 8 show the **subject**, not C1, C2 or C3. Their native dimensions are 737 × 523 and 737 × 516 pixels. UrbanRise preserves the underlying image pixels and original evidence, adding only a restrained transparent platform caption where used. No generative reconstruction, invented detail or AI upscaling is used to imply a higher-resolution inspection record.

Comparable cards without actual comparable photographs must say so. A subject photograph must never be substituted as if it depicts a reported sale. Appropriate presentation uses edge-to-edge, 4:3 `object-cover` thumbnails at quality 90 while making full photographs available without truncating their evidence. Cropping for a thumbnail changes framing, not the source record.

Photographs do not verify title, structural soundness, room counts or the completion of a sale. The depicted landscaping and mixed paving also warrant a consistency review against the report's description of the entire compound as mass concrete. This is a documentation question, not evidence of dishonesty.

## 11. Validation completed by design and validation still required

### 11.1 Deterministic benchmark and software checks

The principal regression checks are that the baseline market result is GHS 1,211,700, its stated rounded value is GHS 1,212,000, and the cost result is GHS 1,075,719.44. Tests should distinguish additive from compounded adjustments, confirm weight normalisation and exclusion, and reject invalid or unsupported inputs. Report checks should confirm the date, evidence status, watermark, pagination, visible limitations and agreement between displayed and exported calculations.

These checks establish whether the program implements its declared rules. A test suite passing is not a measurement of how closely estimates match completed transactions. This document specifies the validation contract; actual run outcomes should be recorded with the executed version rather than invented here.

### 11.2 Independent market-validation study

A future study requires verified transaction records independent of this case's development. Define the intended geography, property types, tenure, price range and prediction date before selecting a model. Record the available population and exclusions so the test sample does not become an easy subset selected after seeing errors.

Group repeated observations by property identity, not just database row. Prevent the same property, valuation report, duplicate listing or linked transaction from appearing on both sides of a split. Use time-ordered training/calibration and later evaluation periods, keeping later information out of earlier predictions. Evaluate geography and property segments separately; neighbouring observations can otherwise create optimistic results through spatial dependence.

Evidence adequacy is not established by a universal invented minimum count. Report the number of independent transactions, coverage, missingness and segmentation, then assess whether it supports the intended use and model complexity. Three observations are plainly insufficient to establish broad performance. A small segment should be identified as insufficient rather than merged invisibly into a reassuring overall score.

Let `ŷᵢ` be the estimate and `yᵢ` an independently verified price at the appropriate date. Planned metrics include:

| Metric | Definition | Interpretation |
|---|---|---|
| MAE | mean of `|ŷᵢ − yᵢ|` | Typical absolute currency error |
| RMSE | square root of mean squared error | Emphasises larger errors |
| MdAPE | median of `100 × |ŷᵢ − yᵢ| / yᵢ` | Robust typical percentage error |
| Median signed percentage error | median of `100 × (ŷᵢ − yᵢ) / yᵢ` | Direction of systematic over/underestimation |
| Error percentiles | Selected quantiles of absolute percentage error | Tail risk beyond an average |
| Estimate/price ratios | Distribution of `ŷᵢ / yᵢ` | Level and dispersion diagnostics |

Prices must be positive for percentage metrics. Report confidence in the metrics through suitable resampling or study design only when sample size and dependence permit it. Publish results by date, locality, price band, tenure and property type where adequately represented. Compare against simple predeclared baselines, not only an elaborate model.

If intervals are later introduced, assess empirical coverage and width on independent observations. A 95% claim needs evidence that roughly the claimed share of appropriate future outcomes falls within its stated intervals, alongside a useful width and subgroup assessment. Until then, UrbanRise must use scenario or sensitivity terminology.

### 11.3 Sensitivity and failure analysis

Vary one assumption at a time to show its contribution, then consider coherent combined scenarios. Examine the effect of excluding each comparable, changing a disputed adjustment and using a documented alternative weight. Sensitivity analysis reveals dependence on assumptions; it does not determine which assumption is true.

Record exceptional cases and explain why the model should decline an estimate. These include unsupported dates, unknown tenure, incompatible measurement bases, inadequate comparables and invalid data. Error handling is part of model quality because a refusal can be more informative than an unsupported precise number.

## 12. Governance, reporting and limitations

Every derived report is an **UrbanRise draft**. A clean cover, restrained green palette, readable tables, page numbers and a light UrbanRise watermark support navigation and identity. They must not imitate the original valuer's signature, stamp or certification. The watermark identifies the derivative document, not endorsement by the original author.

The PDF structure should follow the source's useful sequence: assignment and subject, salient data, evidence and assumptions, property description, market comparison, cost check, reconciliation and appendices. It should also add the missing audit clarity: source status, calculations, unresolved issues, photo roles and generation metadata. A comprehensive document is defined by traceability and relevance, not by decorative page count.

Changes to formulas, defaults, rounding, source facts or evidence treatment require a versioned review. Preserve the original extracted value and record any corrected interpretation with its reason. An unresolved date must not be silently “fixed”; a new verified date can be added with an explicit supersession record. Retain privacy restrictions and distinguish locally generated exports from any future authorised publication.

Before using this workflow for a formal purpose, a responsible professional would need to establish the assignment, inspect or justify inspection limits, verify material records, resolve discrepancies, choose appropriate evidence and accept responsibility for the conclusion. UrbanRise's present scope provides no authenticated sign-off, verified title, independently established current market value, trained-model performance claim or guarantee of perfection.

## 13. Reference-case model card

| Item | Description |
|---|---|
| Identifier | `gbawe-capital-2024` |
| Intended use | Historical report reconstruction and explicitly labelled draft sensitivity analysis |
| Primary method | Additive adjustments to whole-property comparable prices; normalised manual weights |
| Default reconciliation | Equal weights over the three source reported sales |
| Benchmark | GHS 1,211,700 unrounded; GHS 1,212,000 rounded |
| Check method | Source DRC plus land; GHS 1,075,719.44 |
| Working reference date | 27 September 2024, with conflicting 2023 dates disclosed |
| Evidence scope | One source opinion and three reported, independently unverified sales |
| Image scope | Two native subject images; no C1–C3 photographs |
| Model class | Deterministic case calculator; not a fitted machine-learning model |
| Known exclusions | Current-date valuation, general market prediction, certification, title verification |
| Validation status | Arithmetic benchmark available; independent market performance not established |
| Storage boundary | Immutable local reference case and browser working draft; PDF generation does not imply durable server storage |

## 14. References and edition notes

- Ghana Lands Commission. Undated. [Land Valuation Division](https://www.lc.gov.gh/about-us/organizational-structure/land-valuation-division-lvd/). Accessed 9 November 2026.
- IAAO. 2018. [Standard on automated valuation models (AVMs)](https://researchexchange.iaao.org/jptaa/vol15/iss2/5/). *Journal of Property Tax Assessment & Administration*, 15(2), 67–101. Revised July 2018. The bibliographic record was accessible; direct download availability was inconsistent during research.
- IVSC. 2024. [New edition of the International Valuation Standards published](https://ivsc.org/new-edition-of-the-international-valuation-standards-ivs-published/). Edition effective 31 January 2025.
- IVSC. 2026. [Managing and Communicating Value Uncertainty](https://ivsc.org/managing-and-communicating-value-uncertainty/). 19 May. Perspectives paper.
- Lemen, J. 2026. [APC: valuation approaches and methods](https://www.rics.org/content/rics/uk/en/journals/property-journal/apc-5-valuation-methods.html). RICS Property Journal, 6 March.
- MISMO/MBA. 2026. [MISMO Publishes AVM Accuracy Testing Guidance for Lenders](https://www.mba.org/news-and-research/newsroom/news/2026/09/29/mismo-publishes-avm-accuracy-testing-guidance-for-lenders). 29 September. Candidate Recommendation status at publication.
- RICS. 2019/2023. [Comparable evidence in real estate valuation](https://www.rics.org/content/dam/ricsglobal/documents/standards/Comparable%20evidence%20in%20real%20estate%20valuation.pdf). First edition, originally October 2019; reissued April 2023. [Edition-status page](https://www.rics.org/profession-standards/rics-standards-and-guidance/sector-standards/valuation-standards/comparable-evidence-in-real-estate-valuation), accessed 9 November 2026.
- RICS. 2024. [RICS Valuation – Global Standards incorporating IVS](https://www.rics.org/content/dam/ricsglobal/documents/standards/Red-Book-Global-Standards-incorporating-IVS.pdf). December; effective 31 January 2025.
- RICS. 2026. [Depreciated replacement cost method of valuation for financial reporting](https://www.rics.org/profession-standards/rics-standards-and-guidance/sector-standards/valuation-standards/depreciated-replacement-cost-method-of-valuation-for-financial-reporting). UK practice guidance, updated April and amended September 2026.
- Okyere, M. 2024 as principally stated, with conflicting internal 2023 dates. *Capital Valuation Report – Sample*, Plot 4475, Block 2, Gbawe. Private user-supplied 17-page PDF; not republished. Source fingerprint and page-specific assessment appear above and in the companion document.

The literature is synthesised and paraphrased. Copyrighted standards are not bundled with this documentation. Applicability is discussed without asserting certification, professional membership verification or standards compliance.
