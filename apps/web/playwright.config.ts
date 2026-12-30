import { defineConfig } from "@playwright/test";

const supabaseKey = process.env.AUTOAPPLY_E2E_SUPABASE_KEY?.trim();
const useRunningApp = process.env.AUTOAPPLY_E2E_USE_RUNNING_APP === "1";
const port = Number(process.env.AUTOAPPLY_E2E_PORT) || (useRunningApp ? 3000 : 3135);
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  expect: { timeout: 10_000 },
  use: { baseURL, channel: process.env.AUTOAPPLY_E2E_BROWSER || undefined },
  webServer: useRunningApp ? undefined : {
    command: `next dev --hostname 127.0.0.1 --port ${port}`,
    url: `${baseURL}/login`,
    timeout: 90_000,
    env: {
      NEXT_PUBLIC_SUPABASE_URL: supabaseKey ? "http://127.0.0.1:54321" : " ",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: supabaseKey || " ",
    },
  },
});
