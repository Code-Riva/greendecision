import type { NextConfig } from 'next';
const config: NextConfig = {
  reactStrictMode: true,
  // Isolate Playwright browser-test build artifacts from standard .next outputs.
  distDir: process.env.GREENDECISION_TEST_BUILD === '1' ? '.next-e2e' : '.next',
};
export default config;
