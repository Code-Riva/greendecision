# Verification & Acceptance Contract — GreenDecision

This document summarizes the automated numerical benchmarks, edge cases, end-to-end browser verification gates, and the separation between private manuscript verification and public repository reproducibility checks.

## 1. Private vs. Public Reproducibility Scope
- **Private development verification (11 assets):** Verifies all 10 dataset/Python/fixture assets plus the complete unpublished IEEE manuscript PDF.
- **Public release verification (10 public-safe assets):** Deliberately excludes the full private manuscript PDF (pending publication permission and removal of student ID metadata) while verifying exact SHA-256 immutability across all 10 retained public files (`Dataset_Simulasi_20_Laundry.csv` and 9 files under `reference/`) via `npm run check:public-assets` (`npm run check:research`) and `tests/data-state.test.ts`.

## 2. Numerical Benchmark & Tolerance Contract
Golden verification compares every raw input, derived variable (`C1`–`C7`, `energy_saved_kwh`, `water_saved_l`, `net`, `loan`, `ds`, `cfads1`), clipped normalization (`R1`–`R7`), eligibility flag/reason, baseline score/rank, and sensitivity scenario against `reference/expected_baseline.json`, `reference/Sensitivitas_AHP_SAW.csv`, `reference/Sensitivitas_Detail_AHP_SAW.csv`, and `Dataset_Simulasi_20_Laundry.csv`:

| Quantity | Tolerance |
|---|---|
| Weights, `lambdaMax`, `CI`, `CR` | `1e-9` |
| `C1`–`C6`, normalized values, SAW scores | `1e-8` |
| `C7` and monetary intermediates | `max(1e-5 IDR, abs(expected) * 1e-12)` |
| Other derived fields & Spearman correlation | `max(1e-8, abs(expected) * 1e-12)` |
| Eligibility, IDs, ranks, scenario keys, top-3 overlap, max shift | Exact |

### Baseline Reference Benchmarks
Both baseline AHP matrices satisfy `lambdaMax ≈ 5.01326287843587`, `CI ≈ 0.00331571960896748`, `CR ≈ 0.00296046393657811`:

| Perspective | Eligible | Excluded IDs | Top 1 | Top 1 Score | Top 3 |
|---|---:|---|---|---:|---|
| Investor | `15/20` | `A08, A11, A13, A18, A20` | `A14` | `0.977911886157` | `A14, A07, A19` |
| CSR | `15/20` | `A08, A11, A13, A16, A20` | `A02` | `0.849878768243` | `A02, A14, A10` |

### Sensitivity Fixtures
- **Total scenarios:** `26` (`12` Investor, `14` CSR) covering `390` detailed candidate score/rank evaluations (`15` eligible × `26`).
- **±20% perturbations:** Investor top-1 stability `10/10` (min Spearman `0.978571428571`, max rank shift `3`); CSR top-1 stability `5/10`, top-3 membership stability `10/10` (min Spearman `0.982142857143`, max rank shift `2`).

### Shipped JSON Demonstration (`Demo_GreenDecision.json`)
Separate synthetic 6-candidate showcase (`Seleksi Pendanaan UMKM Laundry Bandung`, modified preset `research-v1`, revision `1`, `CR ≈ 0.002960463937`, `3/6` eligible per perspective):
- **Investor:** `B03 (0.970514440806) > B02 (0.871428281550) > B01 (0.812462705358)`
- **CSR:** `B02 (0.873685460276) > B01 (0.775003087845) > B04 (0.711167380183)`

## 3. Core Unit, Defect, and Browser Regression Coverage
- **AHP (`A01`–`A06`):** `1×1` identity, `2×2` exact ratios, `3×3` consistent matrices, `CR > 0.10` blocking, invalid/non-reciprocal matrix rejection, stable criterion-ID comparison mapping on add/remove/reorder.
- **SAW & Laundry (`S01`–`S06`, `L01`–`L11`):** Benefit/cost clipping, out-of-bounds warning indicators, exact competition rank ties, candidate-addition score invariance, division-by-zero `ds = 0` handling (`C5 = null`), exact threshold boundaries (`DSCR = 1.20`, `G = 20,000,000`), and `1,000`-row import/evaluation limit (`1,001` rejected without truncation).
- **Sensitivity (`T01`–`T03`) & QA Regressions:** Canonical baseline provenance verification (`QA-01`), exact-score tie-aware Spearman (`QA-02`), recoverable schema-valid drafts (`QA-03`), injection-safe collision-free CSV column mapping (`QA-04`), shared CSV preview/storage text validation (`QA-05`), and formula-escaped CSV/HTML exports.
- **End-to-End Browser Suite (`tests/browser/`):** Research creation/scoring/exports, custom Investor/CSR perspective creation/reload/invariance, CR blocking/recovery, modal focus preservation (`Tab`/`Shift+Tab`/`Escape`), stable criterion DOM rows, responsive desktop/tablet/mobile layouts, local storage quota handling, and shipped `Demo_GreenDecision.json` UI import.

## 4. Verification Commands
```powershell
npm run check:public-assets
npm test
npm run lint
npm run typecheck
npm run build
npm run test:e2e
```
Python oracle cross-check (optional, requires Python 3 + NumPy):
```powershell
python -B -X utf8 reference/verify_reference.py
```
