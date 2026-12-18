import { defineConfig } from "@playwright/test";

const production = process.env.TEST_PRODUCTION === "1";
const port = production ? 5175 : 5174;
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  metadata: { production },
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 45_000,
  use: {
    baseURL,
    headless: true,
    launchOptions: {
      executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
      // Exercise the mobile Canvas renderer separately from WebGL. This
      // switch only affects the browser under test, never a player's game.
      args: ["--no-sandbox", ...(process.env.TEST_CANVAS === "1" ? ["--disable-webgl"] : [])],
    },
    screenshot: "only-on-failure",
  },
  webServer: {
    command: `npm run ${production ? "preview" : "dev"} -- --port ${port} --strictPort`,
    url: baseURL,
    reuseExistingServer: !production && !process.env.CI,
  },
});
