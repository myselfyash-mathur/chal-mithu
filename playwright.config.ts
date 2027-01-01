import { defineConfig } from "@playwright/test";

const port = 3100;
const origin = `http://localhost:${port}`;
/** Runs the built Worker in workerd, the runtime Cloudflare uses. Run "npm run build:worker" first. */
export default defineConfig({
  testDir: "tests/e2e",
  workers: 2,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: origin, trace: "retain-on-failure",
    // Optional: use a browser that is already installed.
    launchOptions: process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {},
  },
  projects: [
    { name: "phone-360", use: { browserName: "chromium", viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true } },
    { name: "desktop", use: { browserName: "chromium", viewport: { width: 1280, height: 860 } } },
  ],
  webServer: {
    command: `npx wrangler d1 migrations apply chal-mithu --local && npx wrangler dev --port ${port} --var APP_ORIGIN:${origin} --var SESSION_SECRET:e2e-only-secret-e2e-only-secret-e2e`,
    url: `${origin}/api/health`,
    timeout: 90_000,
    env: { CI: "1", WRANGLER_SEND_METRICS: "false" },
  },
});
