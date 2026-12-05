import { defineConfig } from "@playwright/test";
import { tmpdir } from "node:os";
import { join } from "node:path";

export default defineConfig({
  timeout: 55_000,
  testMatch: "**/*.pw.ts",
  outputDir: join(tmpdir(), `mani-playwright-results-${process.pid}`),
  use: { timezoneId: "UTC" },
  projects: [
    { name: "chromium", use: { browserName: "chromium" } },
    { name: "firefox", use: { browserName: "firefox" } }
  ]
});
