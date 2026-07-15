import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests run against the real, unmocked stack:
 *   - Spring Boot on the `test` profile (in-memory H2) via `spring-boot:test-run`,
 *     so no PostgreSQL or `.env` is required.
 *   - The production Next.js build (`next build && next start`).
 * A real Chromium browser drives every workflow.
 */
const FRONTEND_PORT = 3000;
const BACKEND_PORT = 8080;
const BASE_URL = `http://localhost:${FRONTEND_PORT}`;
const API_URL = `http://localhost:${BACKEND_PORT}`;

const backendDir = path.join(__dirname, "..", "backend");
const mvnw = process.platform === "win32" ? "mvnw.cmd" : "./mvnw";

export default defineConfig({
  testDir: "./e2e",
  outputDir: "./e2e/.artifacts",
  // A single shared H2 database is mutated by the flows, so run serially.
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: [
    ["list"],
    ["html", { outputFolder: "e2e/playwright-report", open: "never" }],
  ],
  use: {
    baseURL: BASE_URL,
    trace: "on-first-retry",
    video: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: `${mvnw} spring-boot:test-run -Dspring-boot.run.profiles=test -Dspring.jpa.show-sql=false`,
      cwd: backendDir,
      port: BACKEND_PORT,
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
      stdout: "pipe",
      stderr: "pipe",
    },
    {
      command: `npm run build && npm run start -- -p ${FRONTEND_PORT}`,
      url: BASE_URL,
      reuseExistingServer: !process.env.CI,
      timeout: 240_000,
      env: { NEXT_PUBLIC_API_URL: API_URL },
    },
  ],
});
