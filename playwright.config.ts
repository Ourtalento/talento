import { defineConfig, devices } from "@playwright/test";
import { E2E } from "./tests/e2e/config.mjs";

export default defineConfig({
  testDir: "./tests/e2e",
  // Specs share one database and one captured inbox, so run them one at a time.
  workers: 1,
  fullyParallel: false,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: "list",
  use: {
    baseURL: `http://localhost:${E2E.appPort}`,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "node tests/e2e/test-server.mjs",
    url: `http://localhost:${E2E.appPort}/silencekeepsitgoingtalentoprecious/login`,
    timeout: 180_000,
    reuseExistingServer: false,
  },
});
