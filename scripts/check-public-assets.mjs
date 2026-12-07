import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';

const manifestUrl = new URL('../tests/public-reproducibility-hashes.json', import.meta.url);
const expected = JSON.parse(readFileSync(manifestUrl, 'utf8'));

if (Object.keys(expected).length !== 10) {
  throw new Error(`Expected 10 public reproducibility assets, found ${Object.keys(expected).length}`);
}

if (existsSync(new URL('../Makalah IEEE DSS.pdf', import.meta.url))) {
  throw new Error('Private manuscript PDF must not be present in the public repository.');
}

for (const [assetPath, hash] of Object.entries(expected)) {
  const actual = createHash('sha256')
    .update(readFileSync(new URL(`../${assetPath}`, import.meta.url)))
    .digest('hex');
  if (actual !== hash) {
    throw new Error(`Public reproducibility asset changed: ${assetPath}`);
  }
}

console.log(
  `PASS: ${Object.keys(expected).length} public reproducibility assets unchanged (SHA-256). Private manuscript PDF intentionally excluded.`,
);
