# GreenDecision v1.0.0

**Model Prioritas Pendanaan Green Economy UMKM Laundry di Jatinangor Menggunakan AHP–SAW**

GreenDecision is an interactive, configurable Decision Support System (DSS) built with Next.js and TypeScript that integrates **Analytic Hierarchy Process (AHP)** weighting with **Simple Additive Weighting (SAW)** evaluation, pre-ranking eligibility screening, and weight-sensitivity analysis for sustainable MSME funding decisions.

---

## Core Capabilities

- **Dual Decision Perspectives & Custom Modeling:**
  - **Investor (`#244B80` Executive Sapphire):** Evaluates return-oriented commercial financing prioritizing ROI (`C4`), DSCR (`C5`), implementation readiness (`C3`), energy efficiency (`C1`), and water efficiency (`C2`), enforcing `DSCR >= 1.20`.
  - **CSR (`#705080` Royal Plum):** Evaluates non-repayable grant allocation prioritizing environmental savings (`C1`, `C2`), readiness (`C3`), funding gap (`C6`), and grant size (`C7` cost criterion), enforcing `grant <= Rp 20,000,000`.
  - **Custom Projects:** Configure 1–10 criteria, benefit/cost directions, reference bounds `[L, U]`, custom numeric eligibility rules, and either Investor or CSR visual styling without altering model math.
  - **Dashboard Brand Identity (`#047857` Deep Emerald):** Unified project portfolio view with status badges and local project management.
- **Interactive AHP Pairwise Matrix:** Upper-triangle Saaty scale (`1/9` to `9`) with automatic lower-triangle reciprocals, exact principal right eigenvector computation via power iteration, `CI`, and Consistency Ratio (`CR <= 0.10`) enforcement that blocks ranking and exports when inconsistent.
- **Eligibility-First SAW Pipeline:** Screens technical feasibility, net financial benefit, readiness, and profile rules prior to fixed-bounds clipped SAW normalization `[L, U] -> [0, 1]`, keeping excluded candidates unranked with explicit reasons.
- **Sensitivity Analysis & Ablations:** Evaluates relative criterion weight perturbations (`±20%` default or custom `0 <= delta < 1`), equal-weight comparison, and CSR ablations (`Tanpa C6`, `Tanpa C7`), reporting rank shifts, top-3 overlap, and tie-aware Spearman correlation.
- **JSON & CSV Import/Export:** Full candidate CSV import preview with validation, formula-injection-safe CSV exports (alternatives, rankings, eligibility, sensitivity summaries & details), HTML calculation reports, and JSON project backup/restore. Includes `Demo_GreenDecision.json` as an importable 6-candidate showcase separate from the 20-candidate research baseline.
- **Browser-Local Storage:** Projects persist locally in `localStorage` on the user's browser origin with explicit error handling and JSON backup export; no external database, server authentication, or real financial transactions exist.

---

## Tech Stack

- **Framework:** Next.js 16.5 (App Router, React 19, TypeScript strict mode)
- **Styling & UI:** Tailwind CSS v4, Lucide React
- **Visualization:** Recharts
- **Testing:** Vitest (unit & golden fixture suite), Playwright (end-to-end browser regression suite)
- **Verification Oracle:** Pure TypeScript engine (`src/lib/`) cross-checked against Python/NumPy (`reference/`)

---

## Installation & Local Startup

Prerequisites: **Node.js 20+** (verified on Node `v24.21.0` and npm `11.19.0`).

```powershell
npm ci
npm run build
npm start
```

Open `http://127.0.0.1:3000` (use `npm run dev` for local development).

---

## Testing & Public Reproducibility

```powershell
npm run check:public-assets   # Verifies SHA-256 hashes of all 10 retained public fixtures & excludes private manuscript PDF
npm test                      # 102 automated tests across 5 Vitest suites
npm run lint                  # ESLint verification
npm run typecheck             # TypeScript strict mode check
npm run build                 # Production Next.js build
npm run test:e2e              # 19 Playwright end-to-end browser checks (uses local Microsoft Edge)
```

> Both `npm run check:public-assets` and `npm run check:research` execute `scripts/check-public-assets.mjs` in this public repository.

### Verified Numerical Benchmarks

- **Investor Baseline (`research-v1`):** `15/20` eligible, top rank **`A14` (`0.977911886157`)**, `CR ≈ 0.00296046`
- **CSR Baseline (`research-v1`):** `15/20` eligible, top rank **`A02` (`0.849878768243`)**, `CR ≈ 0.00296046`
- **Sensitivity Suite:** `26` scenarios (`12` Investor, `14` CSR) matching `390` detailed reference rows
- **Import Showcase (`Demo_GreenDecision.json`):** `3/6` eligible per profile; Investor top **`B03` (`0.970514440806`)**, CSR top **`B02` (`0.873685460276`)**

### Public vs. Private Verification Scope

The private academic repository verifies 11 files including the full unpublished IEEE manuscript PDF (`Makalah IEEE DSS.pdf`). Because publication permission for the complete manuscript and student identification numbers has not been established, that PDF is intentionally excluded from this public repository. All **10 public-safe synthetic datasets, fixtures, and Python reproducibility scripts** (`Dataset_Simulasi_20_Laundry.csv` and `reference/`) are retained with identical SHA-256 hashes in [`tests/public-reproducibility-hashes.json`](tests/public-reproducibility-hashes.json). Optional Python verification (`Python 3 + NumPy`):

```powershell
python -B -X utf8 reference/verify_reference.py
```

Additional technical contracts are located in [`docs/MATHEMATICAL_SPEC.md`](docs/MATHEMATICAL_SPEC.md) and [`docs/ACCEPTANCE_TESTS.md`](docs/ACCEPTANCE_TESTS.md).

---

## Deployment Notes (Next.js / Vercel)

The repository is configured for standard Next.js hosting with zero environment variables or external services required:

- **Framework Preset:** Next.js
- **Root Directory:** `./`
- **Install Command:** `npm ci`
- **Build Command:** `npm run build`
- **Output Directory:** Framework default

---

## Limitations, Disclosures & Publication Notice

- **Synthetic Data & Model Scope:** All included laundry datasets (`Dataset_Simulasi_20_Laundry.csv` and `Demo_GreenDecision.json`), pricing assumptions, reference bounds, and pairwise matrices are hypothetical scenarios designed for academic decision modeling rather than empirical field observations, regulatory thresholds, funding approval guarantees, or portfolio budget optimization.
- **Browser Storage Limits:** Persistence is bound to single-origin browser `localStorage` without server sync or encryption; users should retain JSON backups via **Unduh Laporan**.
- **Academic AI-Use Disclosure:** Software engineering, TypeScript/React implementation, automated regression verification, and UI/UX refinement for this application were developed with AI coding assistant support under human academic specification and verification against the mathematical specification and Python reference fixtures.
- **Rights Notice:** No third-party open-source license or manuscript publication rights are claimed or implied beyond explicit authorization by the project author.
