import { spawnSync } from 'node:child_process';

const env = { ...process.env, NEXT_TELEMETRY_DISABLED: '1', GREENDECISION_TEST_BUILD: '1' };
// Fixed local paths, no shell interpolation; works with spaces in the Windows root.
const built = spawnSync(process.execPath, ['node_modules/next/dist/bin/next', 'build'], { stdio: 'inherit', env });
if (built.error) throw built.error;
if (built.status !== 0) process.exit(built.status ?? 1);
const tests = spawnSync(process.execPath, ['node_modules/@playwright/test/cli.js', 'test', ...process.argv.slice(2)], { stdio: 'inherit', env });
if (tests.error) throw tests.error;
process.exit(tests.status ?? 1);
