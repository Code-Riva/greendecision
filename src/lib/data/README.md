# Input-only research bundle

`laundry-inputs.json` copies only raw input fields from `reference/laundry_inputs.csv`, preserving binary flags as strings and the original `e1`/`w1` values. `research-preset.json` copies configuration from `reference/preset.json`. Neither file contains expected weights, eligibility, scores, ranks or normalized outputs. The application never imports the expected output fixtures.

Golden tests compare all raw fields against the original CSV, then independently derive every criterion, normalization, eligibility and score. The retained synthetic CSV, Python reference scripts, configuration, and expected numerical fixtures remain read-only, protected by SHA-256 checks in `tests/public-reproducibility-hashes.json` via `npm run check:public-assets` (`npm run check:research`). The full manuscript PDF is maintained in the private repository and intentionally omitted from the public release.
