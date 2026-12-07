# Mathematical Specification — GreenDecision (AHP–SAW v1)

This specification documents the deterministic AHP–SAW computation model implemented in `src/lib/` and cross-checked against the Python reference oracle in `reference/`. All monetary computations are in IDR (not millions); percentage metrics are percentage points (e.g., `38` denotes 38%); annual nominal loan rate is a decimal fraction (`0.10`); monthly periods apply unless stated otherwise. All calculations use IEEE 754 `number` double precision, reject `NaN`/`Infinity`, and round only for display/reporting.

## 1. Raw Laundry Inputs and Derived Criteria
The root dataset `Dataset_Simulasi_20_Laundry.csv` uses UTF-8 with BOM and preserves `flags` as a four-character binary string (`records`, `staff readiness`, `maintenance plan`, `documented commitment`). Only raw input fields are ingested; reference output columns are never read as application inputs.

| Field | Unit / Domain |
|---|---|
| `ID` | Unique non-empty string (`A01`–`A20` in research preset) |
| `kg` | Monthly laundry volume (kg/month), `> 0` |
| `e0`, `e1` | Before / after energy intensity (kWh/kg), `e0 > 0`, `e1 >= 0` |
| `w0`, `w1` | Before / after water intensity (L/kg), `w0 > 0`, `w1 >= 0` |
| `invest` | Project investment (IDR), `> 0` |
| `own` | Allocated own capital (IDR), `>= 0` |
| `om` | Incremental operating & maintenance cost (IDR/month), `>= 0` |
| `cfads0` | Pre-project CFADS (IDR/month), finite (may be negative) |
| `existing` | Existing debt service (IDR/month), `>= 0` |
| `flags` | Exactly 4 binary characters (`0` or `1`) |
| `tech` | Technical feasibility (`0` or `1`) |

Default hypothetical parameters: `tE = 1500` IDR/kWh, `tW = 12` IDR/L, `annualRate = 0.10`, `T = 36` months, `minReadiness = 3`, `minDSCR = 1.20`, `maxGrant = 20_000_000` IDR, `sensitivity_delta = 0.20`.

```text
energy_saved_kwh = kg * (e0 - e1)
water_saved_l    = kg * (w0 - w1)
net              = energy_saved_kwh * tE + water_saved_l * tW - om
G                = max(0, invest - own)
a                = annualRate / 12
loan             = G * a / (1 - (1 + a)^(-T))   if a > 0; else G / T
ds               = existing + loan
cfads1           = cfads0 + net
C1               = 100 * (e0 - e1) / e0
C2               = 100 * (w0 - w1) / w0
C3               = 1 + sum(flags bits)
C4               = 100 * 12 * net / invest
C5               = cfads1 / ds                   if ds > 0; else null
C6               = 100 * G / invest
C7               = G
```

`G = 0` yields `loan = 0`. Undefined `C5` (`ds = 0`) does not disqualify CSR (where `C5` is inactive) and disqualifies Investor rather than defaulting to `0`.

## 2. Eligibility Screening Before Ranking
- **Research presets:** Require finite valid inputs, `tech === 1`, `C3 >= 3`, `G > 0`, `net > 0`, `C1 > 0`, and `C2 > 0`. **Investor** additionally requires finite defined `C5 >= 1.20`; **CSR** additionally requires `G <= 20_000_000`. All failing rules are collected per row.
- **Custom projects:** User-defined numeric eligibility rules (`>=`, `<=`, `>`, `<`) apply to active criteria.
- Ineligible or invalid candidates receive `score = null` and `rank = null` and are excluded from ranking.

## 3. Criterion Configuration and Reference Bounds

| ID | Label | Direction | Lower (`L`) | Upper (`U`) | Unit | Active Profiles |
|---|---|---|---:|---:|---|---|
| `C1` | Penghematan energi | `benefit` | `0` | `50` | `%` | Investor, CSR |
| `C2` | Penghematan air | `benefit` | `0` | `50` | `%` | Investor, CSR |
| `C3` | Kesiapan implementasi | `benefit` | `1` | `5` | `score` | Investor, CSR |
| `C4` | ROI proyek | `benefit` | `0` | `60` | `%` | Investor |
| `C5` | DSCR | `benefit` | `1` | `3` | `ratio` | Investor |
| `C6` | Kesenjangan pendanaan | `benefit` | `0` | `100` | `%` | CSR |
| `C7` | Kebutuhan dana bantuan | `cost` | `0` | `20000000` | `IDR` | CSR |

## 4. AHP Pairwise Weighting & Consistency Ratio
Active ordered criterion IDs: Investor `[C1, C2, C3, C4, C5]`; CSR `[C1, C2, C3, C6, C7]`.

```text
Investor = [
  [1,   1,   2,   1/2, 1/2],
  [1,   1,   2,   1/2, 1/2],
  [1/2, 1/2, 1,   1/3, 1/3],
  [2,   2,   3,   1,   1],
  [2,   2,   3,   1,   1]
]
CSR = [
  [1,   1,   2, 2, 3],
  [1,   1,   2, 2, 3],
  [1/2, 1/2, 1, 1, 2],
  [1/2, 1/2, 1, 1, 2],
  [1/3, 1/3, 1/2, 1/2, 1]
]
```

- Pairwise matrices are `n × n` (`1 <= n <= 10`) with finite positive Saaty entries (`1..9` and reciprocals), diagonal `1`, and reciprocity `a_ij * a_ji = 1` within `1e-10`.
- Weights are computed using the **principal right eigenvector** via power iteration until max coordinate delta `<= 1e-13` and eigen residual `max |Aw - lambda*w| <= 1e-10` (max `10,000` iterations).
- `lambda = mean((Aw)_i / w_i)`, `CI = max(0, (lambda - n) / (n - 1))`, `CR = CI / RI` using Saaty `RI` for `n = 1..10`: `[0, 0, 0.58, 0.90, 1.12, 1.24, 1.32, 1.41, 1.45, 1.49]`.
- Evaluations require `CR <= 0.10`; inconsistent matrices (`CR > 0.10`) block ranking and result exports until revised.

## 5. SAW Fixed-Bounds Clipped Normalization & Ranking
For finite `x` and `L < U`:
- `clip(z) = min(1, max(0, z))`
- **Benefit:** `r = clip((x - L) / (U - L))`
- **Cost:** `r = clip((U - x) / (U - L))`
- Weighted score `V_i = sum_j (w_j * r_ij) in [0, 1]`. Out-of-bounds values trigger clipping indicators without altering eligibility checks or bounds.
- Competition ranking: `rank_i = 1 + count(score_other > score_i + 1e-12)`, sorted descending by score and ascending by ID for exact ties.

## 6. Sensitivity Analysis
For the fixed eligible set, scenarios include Baseline, `-delta` / `+delta` single-weight perturbations (default `±20%`, renormalized), equal weights, and CSR ablations (`Tanpa C6`, `Tanpa C7` with remaining weights renormalized). Metrics include top-1 ID, ordered top-3 IDs, top-3 set overlap, maximum rank shift, and tie-aware Spearman correlation (`null` when `< 2` eligible candidates or zero rank variance).

## 7. Methodological Limitations
Normalized bounds, parameters, and pairwise preference matrices represent hypothetical analytical assumptions rather than empirical market benchmarks. Priority scores reflect relative model alignment under configured policies and do not determine actual funding approval, creditworthiness, or portfolio budget optimization. Original CSV fixtures and Python verification scripts in `reference/` remain preserved; the full private manuscript PDF is intentionally omitted from public distribution.
